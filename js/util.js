/* MASSAI PROFESSIONAL CONVERTOR — utilities  © 2026 Edwin Brown Massai */
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NATIVE = window.massaiNative || null;          // Electron bridge (Windows .exe)
const ANDROID = window.MassaiAndroid || null;         // Android WebView bridge (.apk)

function el(tag, attrs={}, ...kids){
  const e = document.createElement(tag);
  for (const [k,v] of Object.entries(attrs||{})){
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k instanceof Node ? k : document.createTextNode(k));
  return e;
}
function esc(s){ return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function fmtSize(n){ if (n < 1024) return n+' B'; if (n < 1048576) return (n/1024).toFixed(1)+' KB'; return (n/1048576).toFixed(2)+' MB'; }
function baseName(n){ return String(n||'file').replace(/\.[^.]+$/,''); }
function extOf(n){ const m = String(n||'').match(/\.([^.]+)$/); return m ? m[1].toLowerCase() : ''; }
function safeName(n){ return String(n).replace(/[\\/:*?"<>|#&']/g,'_').replace(/\s+/g,' ').trim() || 'file'; }
function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }

function toast(msg, type='ok', ms=3200){
  if (type === 'err' && typeof msg === 'string' && /could not be read|permission problems|NotReadableError/i.test(msg)){ msg = friendlyErr({message:msg}); ms = Math.max(ms, 12000); }
  const d = el('div', {class:'toast '+(type==='ok'?'':type)}, msg);
  $('#toasts').append(d); setTimeout(()=>d.remove(), ms);
}

/* ---------- modal ---------- */
function modal({title, body, buttons=[{label:t('close'), value:null}], onOpen}){
  return new Promise(res=>{
    const m = $('#modal'); $('#modalTitle').textContent = title || '';
    const b = $('#modalBody'); b.innerHTML = ''; if (typeof body === 'string') b.innerHTML = body; else if (body) b.append(body);
    const f = $('#modalFoot'); f.innerHTML = '';
    const close = v => { m.hidden = true; document.removeEventListener('keydown', key); res(v); };
    buttons.forEach(bt => f.append(el('button', {class:'btn '+(bt.cls||''), onclick: async ()=>{
      const v = typeof bt.value === 'function' ? await bt.value() : bt.value;
      if (v === undefined && bt.keepOpen) return; close(v);
    }}, bt.label)));
    $('#modalX').onclick = () => close(null);
    const key = e => { if (e.key === 'Escape') close(null); };
    document.addEventListener('keydown', key);
    m.hidden = false; if (onOpen) onOpen(b);
  });
}
async function askPassword(msg){
  const inp = el('input', {type:'password', class:'pw', style:'width:100%;padding:10px;border-radius:9px;border:1px solid var(--line)'});
  const box = el('div', {}, el('p', {}, msg || t('password_req')), inp);
  setTimeout(()=>inp.focus(), 50);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') $('#modalFoot .primary').click(); });
  return modal({title:'🔒', body:box, buttons:[{label:t('cancel'), value:null}, {label:t('ok'), cls:'primary', value:()=>inp.value}]});
}
async function confirmBox(msg){
  return modal({title:'MASSAI PRO', body:el('p',{},msg), buttons:[{label:t('cancel'), value:false},{label:t('ok'), cls:'primary', value:true}]});
}

/* ---------- busy / progress ---------- */
const Busy = {
  show(text){ $('#busyText').textContent = text || t('loading'); $('#busyBar').style.width = '0%'; $('#busy').hidden = false; },
  set(text, frac){ if (text != null) $('#busyText').textContent = text; if (frac != null) $('#busyBar').style.width = Math.round(frac*100)+'%'; },
  hide(){ $('#busy').hidden = true; }
};
function makeProgress(box){
  const bar = $('.bar i', box), txt = $('.ptext', box);
  return { show(){ box.hidden = false; bar.style.width='0%'; txt.textContent=''; },
           set(text, frac){ if (text!=null) txt.textContent = text; if (frac!=null) bar.style.width = Math.round(clamp(frac,0,1)*100)+'%'; },
           hide(){ box.hidden = true; } };
}
const tick = () => new Promise(r => requestAnimationFrame(()=>r()));

/* ---------- files ---------- */
function readAsArrayBuffer(file){ return file.arrayBuffer ? file.arrayBuffer() : new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsArrayBuffer(file); }); }
function readAsText(file){ return file.text ? file.text() : new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsText(file); }); }
function blobToDataURL(b){ return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(b); }); }
function dataURLToBytes(d){ const b64 = d.split(',')[1]; const s = atob(b64); const u = new Uint8Array(s.length); for (let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u; }
function bytesToB64(u8){ let s=''; const CH=0x8000; for (let i=0;i<u8.length;i+=CH) s += String.fromCharCode.apply(null, u8.subarray(i,i+CH)); return btoa(s); }
function canvasToBlob(c, type='image/png', q=0.92){ return new Promise(res => c.toBlob(res, type, q)); }
async function canvasToBytes(c, type='image/png', q=0.92){ const b = await canvasToBlob(c, type, q); return new Uint8Array(await b.arrayBuffer()); }
function loadImage(src){ return new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=src; }); }
const MIME = { pdf:'application/pdf', docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp', txt:'text/plain', html:'text/html', csv:'text/csv', rtf:'application/rtf', zip:'application/zip', json:'application/json', md:'text/markdown' };

function pickFiles(accept, multiple=false){
  return new Promise(res=>{
    const i = el('input', {type:'file', accept, multiple});
    i.onchange = () => res(Array.from(i.files||[]));
    i.click();
  });
}

/* Save a blob to the user's storage. Uses the Windows/Android native bridge when available. */
async function saveBlob(blob, name){
  name = safeName(name);
  try{
    if (NATIVE && NATIVE.saveFile){
      const buf = await blob.arrayBuffer();
      const p = await NATIVE.saveFile(name, buf);
      if (p){ toast(t('saved_to')+' '+p); return p; }
      return null;
    }
    if (ANDROID && ANDROID.saveBegin){
      const u8 = new Uint8Array(await blob.arrayBuffer());
      const id = ANDROID.saveBegin(name, blob.type || MIME[extOf(name)] || 'application/octet-stream');
      const CH = 512*1024;
      for (let i=0;i<u8.length;i+=CH) ANDROID.saveChunk(id, bytesToB64(u8.subarray(i, i+CH)));
      const p = ANDROID.saveEnd(id);
      toast(t('saved_to')+' '+p); return p;
    }
  }catch(e){ console.error(e); toast((LANG==='sw'?'Inahifadhi kwa njia mbadala… ':'Saving another way… ') + (e.message||'').replace(/^Error invoking remote method '[^']+': (Error: )?/,'').slice(0,160), 'warn', 6000); }
  const a = el('a', {href: URL.createObjectURL(blob), download: name});
  document.body.append(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  toast(t('saved')+': '+name);
  return name;
}
/* Save many files: native folder picker → File System Access API → ZIP */
async function saveMany(files, zipName='MASSAI_PDF.zip', forceZip=false){
  if (!files.length) return;
  if (!forceZip){
    if (NATIVE && NATIVE.saveMany){
      const arr = []; for (const f of files) arr.push({name:safeName(f.name), data: await f.blob.arrayBuffer()});
      const dir = await NATIVE.saveMany(arr); if (dir) toast(t('saved_to')+' '+dir); return;
    }
    if (window.showDirectoryPicker && !ANDROID){
      try{
        const dir = await window.showDirectoryPicker({mode:'readwrite'});
        for (const f of files){ const fh = await dir.getFileHandle(safeName(f.name), {create:true}); const w = await fh.createWritable(); await w.write(f.blob); await w.close(); }
        toast(t('saved_to')+' '+dir.name+' ('+files.length+')'); return;
      }catch(e){ if (e.name === 'AbortError') return; }
    }
  }
  const zip = new JSZip(); const used = new Set();
  for (const f of files){ let n = safeName(f.name), k=1; while (used.has(n)) n = baseName(f.name)+'_'+(k++)+'.'+extOf(f.name); used.add(n); zip.file(n, f.blob); }
  const z = await zip.generateAsync({type:'blob', compression:'DEFLATE', compressionOptions:{level:6}});
  return saveBlob(z, zipName);
}
async function shareBlob(blob, name){
  try{
    const f = new File([blob], name, {type: blob.type});
    if (navigator.canShare && navigator.canShare({files:[f]})){ await navigator.share({files:[f], title:name}); return true; }
  }catch(e){ if (e.name !== 'AbortError') console.warn(e); return false; }
  toast('Share not supported here', 'warn'); return false;
}

/* "1-3,5,8-" → [0,1,2,4,7,8,...] (0-based); empty → all */
function parseRanges(str, total){
  str = String(str||'').trim(); if (!str) return [...Array(total).keys()];
  const out = [];
  for (const part of str.split(/[,;\s]+/).filter(Boolean)){
    const m = part.match(/^(\d*)\s*-\s*(\d*)$/);
    if (m){ let a = m[1] ? +m[1] : 1, b = m[2] ? +m[2] : total; if (a>b) [a,b]=[b,a]; for (let i=a;i<=b;i++) if (i>=1 && i<=total) out.push(i-1); }
    else if (/^\d+$/.test(part)){ const n=+part; if (n>=1 && n<=total) out.push(n-1); }
  }
  return out;
}
function parseRangeGroups(str, total){
  return String(str||'').split(/[,;]+/).map(s=>s.trim()).filter(Boolean).map(g => parseRanges(g, total)).filter(g=>g.length);
}

/* ---------- fonts for pdf-lib (Unicode) ---------- */
const FontCache = {};
async function fetchBytes(url){ const r = await fetch(url); if (!r.ok) throw new Error('fetch '+url); return new Uint8Array(await r.arrayBuffer()); }
async function getFontBytes(key){
  const files = { regular:'fonts/DejaVuSans.ttf', bold:'fonts/DejaVuSans-Bold.ttf', italic:'fonts/DejaVuSans-Oblique.ttf', bolditalic:'fonts/DejaVuSans-BoldOblique.ttf' };
  if (!FontCache[key]) FontCache[key] = await fetchBytes(files[key]);
  return FontCache[key];
}
async function embedUnicodeFonts(doc){
  doc.registerFontkit(fontkit);
  const f = {};
  for (const k of ['regular','bold','italic','bolditalic']) f[k] = await doc.embedFont(await getFontBytes(k), {subset:true});
  return f;
}
function hexToRgb(h){ h = String(h||'#000').replace('#',''); if (h.length===3) h = h.split('').map(c=>c+c).join(''); const n = parseInt(h,16)||0; return {r:(n>>16&255)/255, g:(n>>8&255)/255, b:(n&255)/255}; }
function rgbToHex(r,g,b){ return '#'+[r,g,b].map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join(''); }
function pdfColor(h){ const c = hexToRgb(h); return PDFLib.rgb(c.r, c.g, c.b); }

/* ---------- recent files & settings ---------- */
function addRecent(name, size){
  try{ const r = JSON.parse(localStorage.getItem('mpc_recent')||'[]').filter(x=>x.name!==name);
       r.unshift({name, size, when: Date.now()}); localStorage.setItem('mpc_recent', JSON.stringify(r.slice(0,12))); }catch(e){}
}
function getRecent(){ try{ return JSON.parse(localStorage.getItem('mpc_recent')||'[]'); }catch(e){ return []; } }

/* ---------- file snapshot: read each chosen file into memory at once ----------
   Windows/Chrome only keeps a *reference* to a picked file. If the file sits inside a ZIP opened
   in Explorer, is an online-only OneDrive/Google Drive file, is open/locked in Word, or was moved
   or renamed after picking, reading it later fails with "NotReadableError ... permission problems".
   We read every file immediately, keep an in-memory copy, and explain clearly what went wrong. */
const SNAP_MAX = 400 * 1024 * 1024;   // bigger files (videos) are only probed, not copied
function fileProblem(f, e){
  const zero = f && f.size === 0;
  const why = zero
    ? L({sw:'faili lina ukubwa 0 B (halijapakuliwa kwenye kompyuta au ni tupu)', en:'file is 0 B (not downloaded to this computer, or empty)'})
    : L({sw:'faili halisomeki (huenda liko ndani ya ZIP, OneDrive "online-only", limefunguliwa kwenye Word, au limehamishwa)', en:'file cannot be read (maybe inside a ZIP, OneDrive "online-only", open in Word, or moved)'});
  return `${f ? f.name : ''}: ${why}`;
}
async function snapFiles(fs, quiet){
  const ok = [], bad = [];
  for (const f of fs || []){
    try{
      if (!f) continue;
      if (f.size === 0) throw new Error('empty');
      if (f.size > SNAP_MAX){ await f.slice(0, 1024).arrayBuffer(); ok.push(f); continue; }
      const buf = await readAsArrayBuffer(f);
      if (!buf || !buf.byteLength) throw new Error('empty');
      ok.push(new File([buf], f.name, {type: f.type || '', lastModified: f.lastModified || Date.now()}));
    }catch(e){ bad.push(fileProblem(f, e)); }
  }
  if (bad.length && !quiet){
    const tip = L({sw:'👉 Suluhisho: Fungua/Extract ZIP kwanza (Extract All), au nakili faili kwenda Desktop, funga Word, kisha chagua upya.',
                   en:'👉 Fix: Extract the ZIP first (Extract All), or copy the files to Desktop, close Word, then choose again.'});
    toast('⚠ ' + bad.slice(0, 4).join(' • ') + (bad.length > 4 ? ` (+${bad.length-4})` : '') + '  ' + tip, 'err', 12000);
  }
  return ok;
}
/* friendly text for read errors that still happen during a job */
function friendlyErr(e){
  const m = (e && (e.message || e.name)) || String(e);
  if (/NotReadable|could not be read|permission problems|NotFoundError|ENOENT/i.test(m) || (e && /NotReadable|NotFound/.test(e.name)))
    return L({sw:'Faili halisomeki tena. Huenda liko ndani ya ZIP, ni la OneDrive (online-only), limefunguliwa kwenye Word, au limehamishwa/kubadilishwa jina baada ya kulichagua. Extract ZIP au nakili faili Desktop, funga Word, kisha chagua faili upya.',
              en:'The file can no longer be read. It may be inside a ZIP, OneDrive online-only, open in Word, or moved/renamed after choosing. Extract the ZIP or copy it to Desktop, close Word, then choose it again.'});
  return m;
}
