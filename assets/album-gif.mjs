// Local-only GIF89a export. No uploaded images, names, network requests, or external dependencies.
const LIMIT=8,MAX_SIDE=480;
function putWord(bytes,n){bytes.push(n&255,n>>>8&255)}
function encodeLiterals(pixels){
 // Clear at 250 symbols. A decoder never grows beyond the fixed 9-bit code size.
 const data=[];let pack=0,bits=0;
 const put=n=>{pack|=n<<bits;bits+=9;while(bits>=8){data.push(pack&255);pack>>>=8;bits-=8}};
 for(let i=0;i<pixels.length;i++){if(i%250===0)put(256);put(pixels[i])}
 put(257);if(bits)data.push(pack&255);return data;
}
export function encodeGif(width,height,frames,delay=150){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>MAX_SIDE||height>MAX_SIDE||!Array.isArray(frames)||frames.length<1||frames.length>LIMIT)throw Error('GIF 크기 또는 프레임 오류');
 const bytes=[71,73,70,56,57,97];putWord(bytes,width);putWord(bytes,height);bytes.push(0xf7,0,0);
 for(let i=0;i<256;i++)bytes.push(Math.round(((i>>5)&7)*255/7),Math.round(((i>>2)&7)*255/7),Math.round((i&3)*255/3));
 bytes.push(0x21,0xff,0x0b,...[...('NETSCAPE2.0')].map(c=>c.charCodeAt(0)),3,1,0,0,0);
 for(const frame of frames){
  if(!(frame instanceof Uint8ClampedArray)&&!(frame instanceof Uint8Array))throw Error('올바르지 않은 프레임');
  if(frame.length!==width*height*4)throw Error('프레임 길이 불일치');
  const pixels=new Uint8Array(width*height);for(let i=0,j=0;i<frame.length;i+=4,j++){const a=frame[i+3]/255,r=Math.round(frame[i]*a+255*(1-a)),g=Math.round(frame[i+1]*a+255*(1-a)),b=Math.round(frame[i+2]*a+255*(1-a));pixels[j]=(r&0xe0)|((g&0xe0)>>3)|(b>>6)}
  bytes.push(0x21,0xf9,4,0x04);putWord(bytes,Math.max(40,Math.min(1000,Math.floor(Number(delay)||150))));bytes.push(0,0,0x2c,0,0,0,0);putWord(bytes,width);putWord(bytes,height);bytes.push(0,8);
  const packed=encodeLiterals(pixels);for(let i=0;i<packed.length;i+=255){const size=Math.min(255,packed.length-i);bytes.push(size,...packed.slice(i,i+size))}bytes.push(0);
 }bytes.push(0x3b);return Uint8Array.from(bytes);
}
function imageDataURL(v){return typeof v==='string'&&v.length<=1400000&&/^data:image\/(?:jpeg|png);base64,[a-z0-9+/=]+$/i.test(v)}
function decode(v){return new Promise((resolve,reject)=>{if(!imageDataURL(v)){reject(Error('잘못된 그림 형식'));return}const img=new Image(),t=setTimeout(()=>reject(Error('그림 준비 시간 초과')),5000);img.onload=()=>{clearTimeout(t);if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>16000000)reject(Error('그림 크기 오류'));else resolve(img)};img.onerror=()=>{clearTimeout(t);reject(Error('그림을 읽을 수 없음'))};img.src=v})}
function drawText(c,text){
 c.fillStyle='#25324c';c.font='700 24px system-ui,sans-serif';const chars=[...String(text??'(제출하지 않음)').slice(0,120)],lines=[];let line='';
 for(const char of chars){if(char==='\n'||c.measureText(line+char).width>406){lines.push(line);line='';if(char==='\n')continue}line+=char}if(line)lines.push(line);
 if(lines.length>7)lines[6]=lines[6].slice(0,-1)+'…';
 for(let i=0;i<Math.min(lines.length,7);i++)c.fillText(lines[i],36,112+i*31,408);
}
export async function albumGif(items){
 if(!Array.isArray(items)||!items.length||items.length>LIMIT)throw Error('앨범 프레임이 올바르지 않습니다.');
 const cv=document.createElement('canvas');cv.width=480;cv.height=360;const c=cv.getContext('2d',{willReadFrequently:true});if(!c)throw Error('이미지 생성 불가');
 const frames=[];
 for(let i=0;i<items.length;i++){
  const t=items[i];c.fillStyle='#f4f0ff';c.fillRect(0,0,480,360);c.fillStyle='#7952dc';c.fillRect(0,0,480,58);c.fillStyle='#fff';c.font='700 22px system-ui,sans-serif';c.fillText('SCRIBBLE · '+(i+1)+' / '+items.length+' · '+(t?.type==='image'?'그림':'문장'),20,36,440);
  c.fillStyle='#fff';c.fillRect(18,75,444,262);
  if(t?.type==='image'){const img=await decode(t.value);const scale=Math.min(440/img.naturalWidth,258/img.naturalHeight);const w=img.naturalWidth*scale,h=img.naturalHeight*scale;c.drawImage(img,240-w/2,206-h/2,w,h)}
  else drawText(c,t?.value||'(제출하지 않음)');
  frames.push(c.getImageData(0,0,cv.width,cv.height).data);
 }
 return new Blob([encodeGif(cv.width,cv.height,frames)],{type:'image/gif'});
}
export function mountAlbumExport(wrap,items){
 const button=document.createElement('button');button.className='secondary';button.type='button';button.textContent='⬇ 앨범 GIF 저장';
 const status=document.createElement('p');status.className='muted';status.setAttribute('role','status');status.textContent='문장·그림을 이 기기에서 GIF로 만들어 저장합니다.';
 button.onclick=async()=>{button.disabled=true;status.textContent='GIF 만드는 중…';try{const gif=await albumGif(items);const url=URL.createObjectURL(gif),a=document.createElement('a');a.href=url;a.download='scribble-album.gif';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent='GIF 저장을 요청했어요.'}catch(e){status.textContent='GIF 저장 실패: '+e.message}finally{button.disabled=false}};
 wrap.append(button,status);
}
