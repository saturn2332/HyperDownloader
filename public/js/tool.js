document.addEventListener('DOMContentLoaded',()=>{
const form=document.getElementById('tool-form'),input=document.getElementById('pin-url'),btn=document.getElementById('btn-go');
const errBox=document.getElementById('url-error'),errText=document.getElementById('error-text');
const loading=document.getElementById('loading-state'),preview=document.getElementById('preview-section');
const media=document.getElementById('media-content'),title=document.getElementById('pin-title'),desc=document.getElementById('pin-description'),btns=document.getElementById('download-buttons-container');
function showError(m){errText.textContent=m;errBox.classList.remove('hidden');}
form.addEventListener('submit',async e=>{e.preventDefault();const url=input.value.trim();
if(!url.includes('pinterest.')&&!url.includes('pin.it')){showError('Please enter a valid Pinterest link.');return;}
errBox.classList.add('hidden');preview.classList.add('hidden');loading.classList.remove('hidden');btn.disabled=true;
try{const r=await fetch(`/api/extract?mode=${window.TOOL_MODE}&url=${encodeURIComponent(url)}`);const j=await r.json();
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
preview.classList.remove('hidden');preview.scrollIntoView({behavior:'smooth'});
}catch(err){loading.classList.add('hidden');btn.disabled=false;showError('A network error occurred. Please try again.');}});
});
