document.addEventListener('DOMContentLoaded',()=>{
const form=document.getElementById('tool-form'),input=document.getElementById('pin-url'),btn=document.getElementById('btn-go');
const errBox=document.getElementById('url-error'),errText=document.getElementById('error-text');
const loading=document.getElementById('loading-state'),preview=document.getElementById('preview-section');
const media=document.getElementById('media-content'),title=document.getElementById('pin-title'),desc=document.getElementById('pin-description'),btns=document.getElementById('download-buttons-container');
function showError(m){errText.textContent=m;errBox.classList.remove('hidden');}
form.addEventListener('submit',async e=>{e.preventDefault();const url=input.value.trim();
if(window.TOOL_MODE!=='profile'&&!url.includes('pinterest.')&&!url.includes('pin.it')){showError('Please enter a valid Pinterest link.');return;}
errBox.classList.add('hidden');preview.classList.add('hidden');loading.classList.remove('hidden');btn.disabled=true;
try{const apiUrl=window.TOOL_MODE==='profile'?`/api/profile?username=${encodeURIComponent(url)}`:`/api/extract?mode=${window.TOOL_MODE}&url=${encodeURIComponent(url)}`;const r=await fetch(apiUrl);const j=await r.json();
loading.classList.add('hidden');btn.disabled=false;
if(!j.success){showError(j.error||'Could not fetch this pin.');return;}
const d=j.data,m=d.media[0];title.textContent=d.title||'Pinterest Pin';desc.textContent=d.description||'';
media.innerHTML='';const img=document.createElement('img');img.className='preview-image';img.src=m.url;img.alt=d.title||'Pin image';media.appendChild(img);
btns.innerHTML='';const formats=(m.allFormats&&m.allFormats.length)?m.allFormats:[m];
const seen=new Set();
formats.forEach(f=>{const key=f.width+'x'+f.height;if(seen.has(key))return;seen.add(key);
const ext=(f.url.split('.').pop().split('?')[0]||'jpg').toLowerCase();
const a=document.createElement('a');a.className='btn-download';
a.href=`/api/download?url=${encodeURIComponent(f.url)}&filename=${encodeURIComponent('pinterest_'+window.TOOL_LABEL.toLowerCase()+'_'+(f.width||'')+'x'+(f.height||'')+'.'+ext)}`;
a.innerHTML=`<div class="btn-download-title"><i class="fa-solid fa-image"></i><span>Download ${window.TOOL_LABEL} (${f.width||'?'}x${f.height||'?'})</span></div><span class="btn-download-meta">${ext.toUpperCase()}</span>`;
btns.appendChild(a);});
if(window.TOOL_MODE==='info'){const rows=[['Author',d.author?('@'+d.author.username+(d.author.fullName?' ('+d.author.fullName+')':'')):null],['Board',d.board?d.board.name:null],['Created',d.createdAt],['Saves',d.saves],['Comments',d.comments],['Source',d.sourceLink],['Media type',d.mediaType]];
const tbl=document.createElement('div');tbl.style.marginTop='1rem';
rows.filter(r=>r[1]!==null&&r[1]!==undefined&&r[1]!=='').forEach(r=>{const div=document.createElement('p');div.innerHTML='<strong>'+r[0]+':</strong> ';div.appendChild(document.createTextNode(String(r[1])));tbl.appendChild(div);});
btns.appendChild(tbl);}
if(window.TOOL_MODE==='audio'){btns.innerHTML='';const v=(d.media||[]).find(x=>x.type==='video');
if(!v){showError('This pin has no video audio to extract.');}else{
const a=document.createElement('a');a.className='btn-download';a.href='#';
a.innerHTML='<div class="btn-download-title"><i class="fa-solid fa-music"></i><span>Extract Audio (WAV)</span></div><span class="btn-download-meta">WAV</span>';
a.addEventListener('click',async ev=>{ev.preventDefault();a.querySelector('span').textContent='Extracting...';
try{const resp=await fetch(`/api/download?url=${encodeURIComponent(v.url)}&filename=audio.mp4`);const buf=await resp.arrayBuffer();
const ctx=new (window.AudioContext||window.webkitAudioContext)();const audio=await ctx.decodeAudioData(buf);
const wav=audioBufferToWav(audio);const blob=new Blob([wav],{type:'audio/wav'});
const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='pinterest-audio.wav';link.click();
a.querySelector('span').textContent='Extract Audio (WAV)';}catch(e){showError('Audio extraction failed for this pin.');a.querySelector('span').textContent='Extract Audio (WAV)';}});
btns.appendChild(a);}}
preview.classList.remove('hidden');preview.scrollIntoView({behavior:'smooth'});
}catch(err){loading.classList.add('hidden');btn.disabled=false;showError('A network error occurred. Please try again.');}});
});

function audioBufferToWav(buffer){const numCh=Math.min(2,buffer.numberOfChannels),len=buffer.length*numCh*2+44;const out=new ArrayBuffer(len),v=new DataView(out);
function wstr(o,s){for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));}
wstr(0,'RIFF');v.setUint32(4,len-8,true);wstr(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,numCh,true);
v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*numCh*2,true);v.setUint16(32,numCh*2,true);v.setUint16(34,16,true);
wstr(36,'data');v.setUint32(40,len-44,true);let off=44;const chans=[];for(let c=0;c<numCh;c++)chans.push(buffer.getChannelData(c));
for(let i=0;i<buffer.length;i++)for(let c=0;c<numCh;c++){let sm=Math.max(-1,Math.min(1,chans[c][i]));v.setInt16(off,sm<0?sm*0x8000:sm*0x7FFF,true);off+=2;}
return out;}
