/* MASSAI PROFESSIONAL CONVERTOR — MASSAI Scanner (document scanner for phones)
   Edge detection, perspective correction, shadow removal, filters, PDF + OCR.
   © 2026 Edwin Brown Massai */
Object.assign(I18N.sw, {
  nav_scan:'Scanner', sc_flash:'Taa', sc_autocrop:'Kata kiotomatiki', sc_syscam:'Kamera ya simu', sc_retake:'Piga tena', sc_detect:'Tambua kingo',
  sc_full:'Picha nzima', sc_next:'Endelea', sc_rotate:'Zungusha', sc_recrop:'Kata upya', sc_apply_all:'Tumia kwa zote', sc_add:'Ongeza ukurasa',
  sc_save_img:'Picha (JPG)', sc_save_pdf:'Hifadhi PDF', sc_f_orig:'Asili', sc_f_magic:'Rangi Bora', sc_f_doc:'Hati Safi', sc_f_gray:'Kijivu', sc_f_bw:'Nyeusi/Nyeupe', sc_f_light:'Angaza',
  sc_no_cam:'Kamera haikupatikana au ruhusa imekataliwa. Tumia "Kamera ya simu" au "Gallery" hapa chini.', sc_starting:'Inawasha kamera…', sc_hint:'Weka karatasi ndani ya fremu, kisha bonyeza kitufe',
  sc_processing:'Inachakata ukurasa…', sc_no_pages:'Bado hujapiga ukurasa wowote.', sc_pdf_title:'Hifadhi kama PDF', sc_name:'Jina la faili', sc_ocr:'Fanya maandishi yatafutike/yanakilike (OCR)',
  sc_quality:'Ubora', sc_q_high:'Juu', sc_q_med:'Wastani', sc_q_low:'Faili ndogo', sc_open_reader:'Fungua kwenye Msomaji baada ya kuhifadhi', sc_del_ask:'Futa ukurasa huu?',
  sc_clear_ask:'Kuna kurasa ambazo hazijahifadhiwa. Anza upya?', sc_saved_lib:'Imehifadhiwa na kuwekwa kwenye Maktaba', sc_new:'Anza scan mpya', sc_detected:'Kingo zimetambuliwa', sc_not_detected:'Kingo hazikuonekana wazi — sogeza vitone vya njano'
});
Object.assign(I18N.en, {
  nav_scan:'Scanner', sc_flash:'Flash', sc_autocrop:'Auto-crop', sc_syscam:'Phone camera', sc_retake:'Retake', sc_detect:'Detect edges',
  sc_full:'Whole photo', sc_next:'Continue', sc_rotate:'Rotate', sc_recrop:'Re-crop', sc_apply_all:'Apply to all', sc_add:'Add page',
  sc_save_img:'Images (JPG)', sc_save_pdf:'Save PDF', sc_f_orig:'Original', sc_f_magic:'Magic Color', sc_f_doc:'Clean Doc', sc_f_gray:'Grayscale', sc_f_bw:'B&W', sc_f_light:'Lighten',
  sc_no_cam:'Camera unavailable or permission denied. Use "Phone camera" or "Gallery" below.', sc_starting:'Starting camera…', sc_hint:'Fit the paper in the frame, then tap the button',
  sc_processing:'Processing page…', sc_no_pages:'No pages scanned yet.', sc_pdf_title:'Save as PDF', sc_name:'File name', sc_ocr:'Make text searchable/copyable (OCR)',
  sc_quality:'Quality', sc_q_high:'High', sc_q_med:'Medium', sc_q_low:'Small file', sc_open_reader:'Open in Reader after saving', sc_del_ask:'Delete this page?',
  sc_clear_ask:'There are unsaved pages. Start again?', sc_saved_lib:'Saved and added to the Library', sc_new:'New scan', sc_detected:'Edges detected', sc_not_detected:'Edges not clear — drag the yellow dots'
});

/* ---------------- image maths ---------------- */
const SImg = {
  /* draw source (img/bitmap/canvas) into a canvas limited to maxSide */
  toCanvas(src, maxSide=3200){
    const w = src.naturalWidth || src.videoWidth || src.width, h = src.naturalHeight || src.videoHeight || src.height;
    const s = Math.min(1, maxSide / Math.max(w, h));
    const c = document.createElement('canvas'); c.width = Math.round(w*s); c.height = Math.round(h*s);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); return c;
  },
  /* find document quadrilateral → [[x,y]x4] (TL,TR,BR,BL) in source px, or null */
  detect(src){
    const W0 = src.width, H0 = src.height; const k = 360 / Math.max(W0, H0);
    const w = Math.max(8, Math.round(W0*k)), h = Math.max(8, Math.round(H0*k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', {willReadFrequently:true}); g.filter = 'blur(2px)'; g.drawImage(src, 0, 0, w, h); g.filter = 'none';
    const d = g.getImageData(0,0,w,h).data; const n = w*h;
    // "paperness" = bright and unsaturated
    const v = new Uint8ClampedArray(n);
    for (let i=0,j=0;i<n;i++,j+=4){ const r=d[j],gg=d[j+1],b=d[j+2]; const mx=Math.max(r,gg,b), mn=Math.min(r,gg,b); v[i] = mx - (mx-mn)*0.7; }
    // Otsu threshold
    const hist = new Float64Array(256); for (let i=0;i<n;i++) hist[v[i]]++;
    let sum=0; for (let i=0;i<256;i++) sum += i*hist[i];
    let sB=0, wB=0, best=0, th=128;
    for (let i=0;i<256;i++){ wB += hist[i]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += i*hist[i]; const mB = sB/wB, mF = (sum-sB)/wF; const bt = wB*wF*(mB-mF)*(mB-mF); if (bt > best){ best = bt; th = i; } }
    const bin = new Uint8Array(n); for (let i=0;i<n;i++) bin[i] = v[i] > th ? 1 : 0;
    // erode once to detach paper from bright surroundings
    const er = new Uint8Array(n);
    for (let y=1;y<h-1;y++) for (let x=1;x<w-1;x++){ const i=y*w+x; er[i] = bin[i] & bin[i-1] & bin[i+1] & bin[i-w] & bin[i+w]; }
    // largest connected component, preferring components near the centre
    const lab = new Int32Array(n); let bestLab = 0, bestScore = 0, cur = 0; const stack = new Int32Array(n);
    const comps = [];
    for (let i=0;i<n;i++){
      if (!er[i] || lab[i]) continue; cur++; let sp = 0, cnt = 0, sx = 0, sy = 0, touch = 0; stack[sp++] = i; lab[i] = cur;
      while (sp){ const p = stack[--sp]; cnt++; const x = p % w, y = (p / w)|0; sx += x; sy += y; if (x<=1||y<=1||x>=w-2||y>=h-2) touch++;
        if (x>0 && er[p-1] && !lab[p-1]){ lab[p-1]=cur; stack[sp++]=p-1; } if (x<w-1 && er[p+1] && !lab[p+1]){ lab[p+1]=cur; stack[sp++]=p+1; }
        if (y>0 && er[p-w] && !lab[p-w]){ lab[p-w]=cur; stack[sp++]=p-w; } if (y<h-1 && er[p+w] && !lab[p+w]){ lab[p+w]=cur; stack[sp++]=p+w; } }
      const cx = sx/cnt/w - .5, cy = sy/cnt/h - .5; const score = cnt * (1 - Math.min(.8, Math.hypot(cx, cy))) * (touch > cnt*0.2 ? 0.5 : 1);
      if (score > bestScore){ bestScore = score; bestLab = cur; }
    }
    if (!bestLab) return null;
    let area = 0; const pts = { tl:[0,0,1e9], tr:[0,0,-1e9], br:[0,0,-1e9], bl:[0,0,1e9] };
    for (let y=0;y<h;y++) for (let x=0;x<w;x++){
      if (lab[y*w+x] !== bestLab) continue; area++;
      const s1 = x + y, s2 = x - y;
      if (s1 < pts.tl[2]) pts.tl = [x,y,s1]; if (s1 > pts.br[2]) pts.br = [x,y,s1];
      if (s2 > pts.tr[2]) pts.tr = [x,y,s2]; if (s2 < pts.bl[2]) pts.bl = [x,y,s2];
    }
    const frac = area / n;
    if (frac < 0.12 || frac > 0.985) return null;
    let q = [pts.tl, pts.tr, pts.br, pts.bl].map(p => [ (p[0]+0.5)/k, (p[1]+0.5)/k ]);
    // compensate for erosion/blur: push corners slightly outwards from the centre
    const cx = q.reduce((a,p)=>a+p[0],0)/4, cy = q.reduce((a,p)=>a+p[1],0)/4;
    q = q.map(p => { const dx = p[0]-cx, dy = p[1]-cy, L = Math.hypot(dx,dy)||1, e = 2.6/k; return [clamp(p[0] + dx/L*e, 0, W0), clamp(p[1] + dy/L*e, 0, H0)]; });
    // polygon area sanity (quad should cover most of the component)
    const qa = Math.abs(q.reduce((a,p,i) => { const nx = q[(i+1)%4]; return a + p[0]*nx[1] - nx[0]*p[1]; }, 0))/2;
    if (qa < 0.6 * area/(k*k)) return null;
    return q;
  },
  defaultQuad(w, h){ const m = 0.04; return [[w*m,h*m],[w*(1-m),h*m],[w*(1-m),h*(1-m)],[w*m,h*(1-m)]]; },
  dist(a,b){ return Math.hypot(a[0]-b[0], a[1]-b[1]); },
  /* homography mapping unit rect (W,H) → quad */
  homography(q, W, H){
    const src = [[0,0],[W,0],[W,H],[0,H]];
    const A = [], B = [];
    for (let i=0;i<4;i++){ const [x,y] = src[i], [u,v] = q[i];
      A.push([x,y,1,0,0,0,-u*x,-u*y]); B.push(u); A.push([0,0,0,x,y,1,-v*x,-v*y]); B.push(v); }
    // gaussian elimination
    for (let c=0;c<8;c++){ let p = c; for (let r=c+1;r<8;r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c],A[p]] = [A[p],A[c]]; [B[c],B[p]] = [B[p],B[c]];
      for (let r=0;r<8;r++){ if (r === c) continue; const f = A[r][c]/A[c][c]; for (let k2=c;k2<8;k2++) A[r][k2] -= f*A[c][k2]; B[r] -= f*B[c]; } }
    const hh = B.map((b,i) => b / A[i][i]); return [hh[0],hh[1],hh[2],hh[3],hh[4],hh[5],hh[6],hh[7],1];
  },
  /* perspective-correct crop of src (canvas) by quad */
  warp(src, q, maxSide=2600){
    let W = Math.max(this.dist(q[0],q[1]), this.dist(q[3],q[2])), H = Math.max(this.dist(q[0],q[3]), this.dist(q[1],q[2]));
    const s = Math.min(1, maxSide / Math.max(W, H)); W = Math.max(16, Math.round(W*s)); H = Math.max(16, Math.round(H*s));
    const m = this.homography(q, W, H);
    const sw = src.width, sh = src.height;
    const sd = src.getContext('2d', {willReadFrequently:true}).getImageData(0,0,sw,sh).data;
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const og = out.getContext('2d'); const od = og.createImageData(W, H); const o = od.data;
    for (let y=0;y<H;y++){
      let X = m[1]*y + m[2], Y = m[4]*y + m[5], Z = m[7]*y + m[8];
      for (let x=0;x<W;x++){
        const zx = 1/Z, fx = X*zx, fy = Y*zx;
        const x0 = fx|0, y0 = fy|0, ax = fx - x0, ay = fy - y0; const k = (y*W+x)*4;
        if (x0 >= 0 && y0 >= 0 && x0 < sw-1 && y0 < sh-1){
          const i00 = (y0*sw+x0)*4, i10 = i00+4, i01 = i00+sw*4, i11 = i01+4;
          const w00 = (1-ax)*(1-ay), w10 = ax*(1-ay), w01 = (1-ax)*ay, w11 = ax*ay;
          o[k] = sd[i00]*w00 + sd[i10]*w10 + sd[i01]*w01 + sd[i11]*w11;
          o[k+1] = sd[i00+1]*w00 + sd[i10+1]*w10 + sd[i01+1]*w01 + sd[i11+1]*w11;
          o[k+2] = sd[i00+2]*w00 + sd[i10+2]*w10 + sd[i01+2]*w01 + sd[i11+2]*w11;
        } else { o[k] = o[k+1] = o[k+2] = 255; }
        o[k+3] = 255;
        X += m[0]; Y += m[3]; Z += m[6];
      }
    }
    og.putImageData(od, 0, 0); return out;
  },
  rotate(c, deg){
    if (!deg) return c; const r = document.createElement('canvas'); const sw = deg % 180 !== 0;
    r.width = sw ? c.height : c.width; r.height = sw ? c.width : c.height; const g = r.getContext('2d');
    g.translate(r.width/2, r.height/2); g.rotate(deg*Math.PI/180); g.drawImage(c, -c.width/2, -c.height/2); return r;
  },
  /* illumination (paper background) estimate: downscale → max filter → blur → upscale */
  background(c){
    const sw = Math.max(8, Math.round(c.width/18)), sh = Math.max(8, Math.round(c.height/18));
    const s = document.createElement('canvas'); s.width = sw; s.height = sh; const g = s.getContext('2d', {willReadFrequently:true});
    g.drawImage(c, 0, 0, sw, sh);
    const id = g.getImageData(0,0,sw,sh); const d = id.data; const cp = new Uint8ClampedArray(d);
    for (let pass=0; pass<2; pass++){
      const src = pass ? new Uint8ClampedArray(d) : cp;
      for (let y=0;y<sh;y++) for (let x=0;x<sw;x++){ const k=(y*sw+x)*4; let r=0,gg=0,b=0;
        for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++){ const xx=clamp(x+dx,0,sw-1), yy=clamp(y+dy,0,sh-1), j=(yy*sw+xx)*4; if (src[j]+src[j+1]+src[j+2] > r+gg+b){ r=src[j]; gg=src[j+1]; b=src[j+2]; } }
        d[k]=r; d[k+1]=gg; d[k+2]=b; }
    }
    g.putImageData(id,0,0);
    const big = document.createElement('canvas'); big.width = c.width; big.height = c.height; const bg = big.getContext('2d', {willReadFrequently:true});
    bg.filter = 'blur(' + Math.max(2, Math.round(c.width/120)) + 'px)'; bg.imageSmoothingQuality = 'high'; bg.drawImage(s, 0, 0, c.width, c.height);
    return bg.getImageData(0,0,c.width,c.height).data;
  },
  filter(c, f){
    const out = document.createElement('canvas'); out.width = c.width; out.height = c.height;
    const g = out.getContext('2d', {willReadFrequently:true}); g.drawImage(c, 0, 0);
    if (f === 'orig') return out;
    const id = g.getImageData(0,0,c.width,c.height), d = id.data, n = d.length;
    if (f === 'light'){ for (let i=0;i<n;i+=4){ for (let k=0;k<3;k++) d[i+k] = clamp((d[i+k]-128)*1.12 + 128 + 22, 0, 255); } g.putImageData(id,0,0); return out; }
    const bg = this.background(c);
    if (f === 'magic'){ // shadow removal, keeps colours vivid
      for (let i=0;i<n;i+=4){ for (let k=0;k<3;k++){ const v = d[i+k] / Math.max(40, bg[i+k]) ; d[i+k] = clamp(255 * Math.pow(Math.min(1.05, v), 1.35), 0, 255); } }
      // saturation boost
      for (let i=0;i<n;i+=4){ const l = (d[i]+d[i+1]+d[i+2])/3; for (let k=0;k<3;k++) d[i+k] = clamp(l + (d[i+k]-l)*1.25, 0, 255); }
    } else if (f === 'doc' || f === 'gray' || f === 'bw'){
      for (let i=0;i<n;i+=4){
        const L = d[i]*.299 + d[i+1]*.587 + d[i+2]*.114, B = bg[i]*.299 + bg[i+1]*.587 + bg[i+2]*.114;
        let v = clamp(L / Math.max(40, B), 0, 1.05);
        let o;
        if (f === 'bw') o = v > 0.72 ? 255 : v < 0.55 ? 0 : (v-0.55)/0.17*255;
        else if (f === 'gray') o = 255 * Math.pow(Math.min(1, v), 1.6);
        else { // doc: white paper, dark text, keep a little colour
          const p = Math.pow(Math.min(1, v), 2.2); o = 255 * p;
          const sat = Math.max(d[i],d[i+1],d[i+2]) - Math.min(d[i],d[i+1],d[i+2]);
          if (sat > 60 && v < 0.85){ for (let k=0;k<3;k++) d[i+k] = clamp(255 * Math.pow(Math.min(1, d[i+k]/Math.max(40,bg[i+k])), 1.6), 0, 255); continue; }
        }
        d[i] = d[i+1] = d[i+2] = o;
      }
    }
    g.putImageData(id,0,0); return out;
  }
};

/* ---------------- scanner UI ---------------- */
const Scan = {
  pages:[], sel:-1, stream:null, track:null, auto:true, liveT:null, editing:null, torch:false,
  FILTERS:['magic','doc','orig','gray','bw','light'],
  init(){
    this.pc = !!(NATIVE && NATIVE.scanList);   // Windows: real scanners (WIA); phone/web: camera
    if (this.pc) this.buildPc();
    $('#scShot').onclick = () => this.shoot();
    $('#scGallery').onchange = e => { const fs = Array.from(e.target.files); e.target.value=''; this.importFiles(fs); };
    $('#scNative').onchange = e => { const fs = Array.from(e.target.files); e.target.value=''; this.importFiles(fs); };
    $('#scToReview').onclick = () => { if (this.pages.length) this.showReview(); else toast(t('sc_no_pages'), 'warn'); };
    $('#scAutoCrop').onclick = () => { this.auto = !this.auto; $('#scAutoTxt').textContent = this.auto ? 'ON' : 'OFF'; $('#scAutoCrop').classList.toggle('on', this.auto); };
    $('#scAutoCrop').classList.add('on');
    $('#scTorch').onclick = () => this.toggleTorch();
    $('#scRetake').onclick = () => { if (this.editing && this.editing.isNew) this.pages.splice(this.pages.indexOf(this.editing), 1); this.editing = null; this.updCount(); this.showCam(); };
    $('#scDetect').onclick = () => { const q = SImg.detect(this.editing.src); if (q){ this.editing.quad = q; toast(t('sc_detected')); } else toast(t('sc_not_detected'), 'warn'); this.drawQuad(); };
    $('#scFull').onclick = () => { const s = this.editing.src; this.editing.quad = [[0,0],[s.width,0],[s.width,s.height],[0,s.height]]; this.drawQuad(); };
    $('#scCropRot').onclick = () => { const p = this.editing; p.rot = ((p.rot||0) + 90) % 360; toast('⟳ ' + p.rot + '°'); };
    $('#scCropOk').onclick = () => this.finishCrop();
    $('#scRot').onclick = () => this.withSel(async p => { p.rot = ((p.rot||0) + 90) % 360; await this.process(p); });
    $('#scRecrop').onclick = () => this.withSel(p => this.showCrop(p));
    $('#scDel').onclick = () => this.withSel(async p => { if (!(await confirmBox(t('sc_del_ask')))) return; this.pages.splice(this.sel, 1); this.sel = Math.min(this.sel, this.pages.length-1); this.updCount(); if (!this.pages.length) return this.showCam(); this.renderReview(); });
    $('#scLeft').onclick = () => this.move(-1); $('#scRight').onclick = () => this.move(1);
    $('#scAllFilter').onclick = () => this.withSel(async p => { Busy.show(t('sc_processing')); for (const q of this.pages){ if (q.filter !== p.filter){ q.filter = p.filter; await this.process(q, true); } } Busy.hide(); this.renderReview(); toast('✔'); });
    $('#scAdd').onclick = () => this.showCam();
    $('#scSavePdf').onclick = () => this.savePdf();
    $('#scSaveImg').onclick = () => this.saveImages();
    this.bindCrop();
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stopCam(); else if (App.view === 'scan' && !$('#scCam').hidden) this.startCam(); });
  },
  onView(v){ if (v === 'scan'){ if (!this.pages.length || !$('#scCam').hidden) this.showCam(); } else this.stopCam(); },
  stage(id){ ['scCam','scCrop','scReview','scPc'].forEach(s => { const e = $('#'+s); if (e) e.hidden = s !== id; }); },
  updCount(){ $('#scCount').textContent = this.pages.length; },

  /* ---------- camera ---------- */
  async showCam(){ if (this.pc){ this.stage('scPc'); this.updCount(); this.pcCount(); if (!this.pcListed) this.pcList(); return; } this.stage('scCam'); this.updCount(); await this.startCam(); },
  async startCam(){
    if (this.stream || this.pc) return;
    const msg = $('#scCamMsg'); msg.textContent = t('sc_starting');
    try{
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera api');
      this.stream = await navigator.mediaDevices.getUserMedia({ audio:false, video:{ facingMode:{ ideal:'environment' }, width:{ ideal:3840 }, height:{ ideal:2160 } } });
      const v = $('#scVideo'); v.srcObject = this.stream; await v.play().catch(()=>{});
      this.track = this.stream.getVideoTracks()[0];
      try{ const cap = this.track.getCapabilities ? this.track.getCapabilities() : {}; $('#scTorch').hidden = !cap.torch;
        if (cap.focusMode && cap.focusMode.includes('continuous')) this.track.applyConstraints({ advanced:[{ focusMode:'continuous' }] }).catch(()=>{}); }catch(e){}
      msg.textContent = '';
      toast(t('sc_hint'));
      this.loopLive();
    }catch(e){ console.warn(e); this.stream = null; msg.textContent = t('sc_no_cam'); }
  },
  stopCam(){
    clearTimeout(this.liveT); this.liveT = null;
    if (this.stream){ this.stream.getTracks().forEach(tr => tr.stop()); this.stream = null; this.track = null; this.torch = false; $('#scTorch').classList.remove('on'); }
    const v = $('#scVideo'); if (v) v.srcObject = null;
  },
  async toggleTorch(){ if (!this.track) return; this.torch = !this.torch; try{ await this.track.applyConstraints({ advanced:[{ torch:this.torch }] }); $('#scTorch').classList.toggle('on', this.torch); }catch(e){ this.torch = false; } },
  /* live edge outline on the preview */
  loopLive(){
    clearTimeout(this.liveT);
    const v = $('#scVideo'), cv = $('#scLive');
    const tick2 = () => {
      if (!this.stream || $('#scCam').hidden) return;
      try{
        const vw = v.videoWidth, vh = v.videoHeight;
        if (vw){
          const small = document.createElement('canvas'); const k = 360/Math.max(vw,vh); small.width = Math.round(vw*k); small.height = Math.round(vh*k);
          small.getContext('2d').drawImage(v, 0, 0, small.width, small.height);
          const q = this.auto ? SImg.detect(small) : null;
          const r = cv.getBoundingClientRect(); cv.width = r.width; cv.height = r.height;
          const g = cv.getContext('2d'); g.clearRect(0,0,cv.width,cv.height);
          if (q){
            const s = Math.min(cv.width / small.width, cv.height / small.height), ox = (cv.width - small.width*s)/2, oy = (cv.height - small.height*s)/2;
            g.beginPath(); q.forEach((p,i) => { const x = ox + p[0]*s, y = oy + p[1]*s; i ? g.lineTo(x,y) : g.moveTo(x,y); }); g.closePath();
            g.fillStyle = 'rgba(30,181,58,.18)'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#FCD116'; g.stroke();
          }
        }
      }catch(e){}
      this.liveT = setTimeout(tick2, 350);
    };
    tick2();
  },
  async shoot(){
    if (!this.stream){ $('#scNative').click(); return; }
    const v = $('#scVideo'); let src = null;
    $('#scShot').disabled = true;
    try{
      if (window.ImageCapture && this.track){
        try{ const ic = new ImageCapture(this.track); const blob = await ic.takePhoto(); const bmp = await createImageBitmap(blob); src = SImg.toCanvas(bmp); bmp.close && bmp.close(); }catch(e){ src = null; }
      }
      if (!src) src = SImg.toCanvas(v);
      // shutter flash
      const f = el('div', {style:{position:'absolute', inset:0, background:'#fff', opacity:.8, transition:'opacity .25s'}}); $('.sc-video-wrap').append(f); setTimeout(()=>f.style.opacity=0, 30); setTimeout(()=>f.remove(), 300);
      await this.addSource(src);
    }catch(e){ toast(e.message, 'err'); }
    $('#scShot').disabled = false;
  },
  async importFiles(fs){
    fs = await snapFiles(fs); if (!fs.length) return;
    for (const f of fs){
      try{ const url = URL.createObjectURL(f); const im = await loadImage(url); const src = SImg.toCanvas(im); URL.revokeObjectURL(url); await this.addSource(src, fs.length > 1); }catch(e){ toast(f.name + ': ' + t('err'), 'err'); }
    }
    if (fs.length > 1) this.showReview();
  },
  async addSource(src, batch){
    const q = SImg.detect(src);
    const p = { src, quad: q || SImg.defaultQuad(src.width, src.height), rot:0, filter: localStorage.getItem('mpc_scan_filter') || 'magic', isNew:true, found: !!q };
    this.pages.push(p); this.updCount();
    if (batch || (this.auto && q)){ p.isNew = false; Busy.show(t('sc_processing')); await this.process(p); Busy.hide(); if (!batch){ this.sel = this.pages.length-1; toast(`✔ ${t('page')} ${this.pages.length}`); } return; }
    this.showCrop(p);
  },


  /* ---------- PC scanner (Windows .exe) ---------- */
  buildPc(){
    const st = el('div', {class:'sc-stage sc-pc', id:'scPc', hidden:true});
    st.innerHTML = `<div class="sc-pc-in">
      <h2>🖨 ${T2('Scanner ya Kompyuta', 'Computer Scanner')}</h2>
      <p class="muted">${T2('Inatambua scanner zilizounganishwa kwenye kompyuta hii (Epson, HP, Canon, Brother na nyingine zenye driver ya Windows).', 'Detects scanners connected to this computer (Epson, HP, Canon, Brother and others with a Windows driver).')}</p>
      <div class="sc-pc-status" id="scPcStatus"></div>
      <div class="opts">
        <div class="opt"><label>${T2('Scanner', 'Scanner')}</label><div class="row"><select id="scPcDev"></select><button class="btn small" id="scPcRefresh" style="flex:0 0 auto">🔄 ${T2('Tafuta tena', 'Search again')}</button></div></div>
        <div class="opt"><div class="row">
          <div><label>${T2('Ubora (DPI)', 'Quality (DPI)')}</label><select id="scPcDpi"><option>150</option><option selected>200</option><option>300</option><option>600</option></select></div>
          <div><label>${T2('Rangi', 'Colour')}</label><select id="scPcColor"><option value="1">${T2('Rangi', 'Colour')}</option><option value="2">${T2('Kijivu', 'Grayscale')}</option><option value="4">${T2('Nyeusi/Nyeupe', 'Black & white')}</option></select></div>
          <div><label>${T2('Chanzo', 'Source')}</label><select id="scPcSrc"><option value="flatbed">${T2('Kioo (flatbed)', 'Glass (flatbed)')}</option><option value="feeder">${T2('Kilisha karatasi (ADF)', 'Document feeder (ADF)')}</option></select></div>
        </div></div>
      </div>
      <div class="res-all" style="margin-top:12px">
        <button class="btn primary" id="scPcGo">▶ ${T2('Scan sasa', 'Scan now')}</button>
        <button class="btn blue" id="scPcDlg">🪟 ${T2('Dirisha la scanner (machaguo zaidi)', 'Scanner window (more options)')}</button>
        <label class="btn"><input type="file" accept="image/*" multiple hidden id="scPcFiles">🖼 ${T2('Picha kutoka kompyuta', 'Images from computer')}</label>
        <button class="btn dark" id="scPcReview">📄 ${T2('Kagua kurasa', 'Review pages')} (<span id="scPcN">0</span>)</button>
      </div></div>`;
    $('#view-scan').prepend(st);
    $('#scPcRefresh').onclick = () => this.pcList();
    $('#scPcGo').onclick = () => this.pcScan(false); $('#scPcDlg').onclick = () => this.pcScan(true);
    $('#scPcFiles').onchange = e => { const fs = Array.from(e.target.files); e.target.value = ''; this.importFiles(fs); };
    $('#scPcReview').onclick = () => { if (this.pages.length) this.showReview(); else toast(t('sc_no_pages'), 'warn'); };
    $('#scAdd').onclick = () => this.showCam();
  },
  pcCount(){ const n = $('#scPcN'); if (n) n.textContent = this.pages.length; },
  pcMsg(kind, html){ const b = $('#scPcStatus'); b.className = 'sc-pc-status ' + kind; b.innerHTML = html; },
  pcErr(r){
    const M = {
      NO_DEVICE: T2('⚠ <b>Scanner haijaunganishwa</b> au <b>software (driver) ya scanner haijasakinishwa</b>.<br>Hakikisha: 1) scanner imewashwa na kuunganishwa (USB au Wi-Fi); 2) driver/software ya Epson, HP, Canon n.k. imesakinishwa; 3) kisha bonyeza 🔄 Tafuta tena.', '⚠ <b>No scanner is connected</b> or <b>the scanner software (driver) is not installed</b>.<br>Check: 1) the scanner is on and connected (USB or Wi-Fi); 2) the Epson/HP/Canon driver is installed; 3) then press 🔄 Search again.'),
      WIA_UNAVAILABLE: T2('⚠ Huduma ya scanner ya Windows (WIA) haipatikani. Washa "Windows Image Acquisition" kwenye Services, au sakinisha upya driver ya scanner.', '⚠ The Windows scanner service (WIA) is unavailable. Start "Windows Image Acquisition" in Services, or reinstall the scanner driver.'),
      PAPER_EMPTY: T2('⚠ Hakuna karatasi kwenye kilisha (ADF). Weka karatasi au chagua "Kioo (flatbed)".', '⚠ No paper in the feeder (ADF). Load paper or choose "Glass (flatbed)".'),
      BUSY: T2('⚠ Scanner inatumika na programu nyingine. Ifunge kisha ujaribu tena.', '⚠ The scanner is busy in another program. Close it and try again.'),
      OFFLINE: T2('⚠ Scanner haipatikani (offline). Iwashe au iunganishe tena, kisha bonyeza 🔄.', '⚠ The scanner is offline. Switch it on or reconnect it, then press 🔄.'),
      PAPER_JAM: T2('⚠ Karatasi imekwama kwenye scanner.', '⚠ Paper jam in the scanner.'),
      CANCELLED: T2('Scan imeghairiwa.', 'Scan cancelled.'),
      NOT_WINDOWS: T2('Scanner ya kompyuta inafanya kazi kwenye Windows tu.', 'Computer scanning works on Windows only.')
    };
    return M[r.err] || (T2('⚠ Hitilafu ya scanner: ', '⚠ Scanner error: ') + esc(r.msg || r.code || r.err || ''));
  },
  async pcList(){
    this.pcListed = true; this.pcMsg('', '⏳ ' + T2('Inatafuta scanner…', 'Looking for scanners…'));
    const sel = $('#scPcDev'); sel.innerHTML = '';
    const r = await NATIVE.scanList();
    const devs = [].concat((r && r.devices) || []);
    if (!r || !r.ok){ this.pcMsg('bad', this.pcErr(r || {})); return; }
    if (!devs.length){ this.pcMsg('bad', this.pcErr({ err:'NO_DEVICE' })); return; }
    devs.forEach(d => sel.append(el('option', { value: d.id }, (d.mfr && !String(d.name).toLowerCase().includes(String(d.mfr).toLowerCase()) ? d.mfr + ' ' : '') + d.name)));
    const last = localStorage.getItem('mpc_pc_scanner'); if (last && devs.some(d => d.id === last)) sel.value = last;
    this.pcMsg('ok', `✔ ${T2('Scanner imeunganishwa', 'Scanner connected')}: <b>${esc(sel.selectedOptions[0].textContent)}</b>` + (devs.length > 1 ? ` (+${devs.length-1})` : ''));
  },
  async pcScan(dialog){
    const id = $('#scPcDev').value;
    if (!dialog && !id){ await this.pcList(); if (!$('#scPcDev').value) return; }
    localStorage.setItem('mpc_pc_scanner', $('#scPcDev').value);
    Busy.show(dialog ? T2('Fungua dirisha la scanner…', 'Opening the scanner window…') : T2('Inascan… subiri scanner imalize', 'Scanning… wait for the scanner to finish'));
    let r;
    try{ r = await NATIVE.scanDo({ id: $('#scPcDev').value, dpi: +$('#scPcDpi').value, color: +$('#scPcColor').value, source: $('#scPcSrc').value, dialog }); }
    catch(e){ r = { ok:false, err:'ERROR', msg:e.message }; }
    Busy.hide();
    const files = [].concat(r.files || []);
    if (!files.length){ if (r.err === 'CANCELLED') toast(this.pcErr(r)); else this.pcMsg('bad', this.pcErr(r)); return; }
    Busy.show(t('sc_processing'));
    for (const f of files){
      try{ const url = URL.createObjectURL(new Blob([f.data], { type:'image/jpeg' })); const im = await loadImage(url); URL.revokeObjectURL(url);
        const src = SImg.toCanvas(im, 3400); const q = this.auto ? SImg.detect(src) : null;
        const p = { src, quad: q || [[0,0],[src.width,0],[src.width,src.height],[0,src.height]], rot:0, filter: localStorage.getItem('mpc_scan_filter') || 'doc', isNew:false, found: !!q };
        await this.process(p); this.pages.push(p);
      }catch(e){ console.warn(e); }
    }
    Busy.hide(); this.updCount(); this.pcCount();
    this.pcMsg('ok', `✔ ${files.length} ${T2('ukurasa/kurasa zimescaniwa', 'page(s) scanned')}`);
    this.sel = this.pages.length - 1; this.showReview();
  },

  /* ---------- crop ---------- */
  showCrop(p){ this.editing = p; this.stopCam(); this.stage('scCrop'); requestAnimationFrame(() => { this.layoutCrop(); this.drawQuad(); }); },
  layoutCrop(){
    const p = this.editing, wrap = $('#scCropWrap'), c = $('#scCropCanvas');
    const W = wrap.clientWidth, H = wrap.clientHeight, pad = 22;
    const s = Math.min((W-2*pad)/p.src.width, (H-2*pad)/p.src.height);
    this.cs = { s, ox:(W - p.src.width*s)/2, oy:(H - p.src.height*s)/2 };
    c.width = Math.round(p.src.width*s); c.height = Math.round(p.src.height*s); c.style.left = this.cs.ox+'px'; c.style.top = this.cs.oy+'px';
    c.getContext('2d').drawImage(p.src, 0, 0, c.width, c.height);
  },
  drawQuad(){
    const p = this.editing, { s, ox, oy } = this.cs; const svg = $('#scQuad');
    const P = p.quad.map(q => [ox + q[0]*s, oy + q[1]*s]);
    svg.innerHTML = `<polygon points="${P.map(q=>q.join(',')).join(' ')}"/>` + P.map((q,i) => `<circle data-i="${i}" cx="${q[0]}" cy="${q[1]}" r="15"/>`).join('')
      + P.map((q,i) => { const n = P[(i+1)%4]; return `<circle class="mid" data-m="${i}" cx="${(q[0]+n[0])/2}" cy="${(q[1]+n[1])/2}" r="9"/>`; }).join('');
  },
  bindCrop(){
    const svg = $('#scQuad'), loupe = $('#scLoupe');
    let drag = null;
    const pos = e => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    svg.addEventListener('pointerdown', e => {
      const p = this.editing; if (!p) return; const [mx, my] = pos(e); const { s, ox, oy } = this.cs;
      // nearest corner / edge handle within reach
      let best = null, bd = 44;
      p.quad.forEach((q,i) => { const d = Math.hypot(ox+q[0]*s - mx, oy+q[1]*s - my); if (d < bd){ bd = d; best = { i }; } });
      if (!best) p.quad.forEach((q,i) => { const n = p.quad[(i+1)%4]; const d = Math.hypot(ox+(q[0]+n[0])/2*s - mx, oy+(q[1]+n[1])/2*s - my); if (d < bd){ bd = d; best = { m:i }; } });
      if (!best) return;
      drag = { ...best, sx:mx, sy:my, orig: p.quad.map(q=>q.slice()) }; svg.setPointerCapture(e.pointerId); e.preventDefault();
    });
    svg.addEventListener('pointermove', e => {
      if (!drag) return; const p = this.editing; const [mx, my] = pos(e); const { s, ox, oy } = this.cs;
      const W = p.src.width, H = p.src.height; const dx = (mx - drag.sx)/s, dy = (my - drag.sy)/s;
      const mv = i => { p.quad[i] = [clamp(drag.orig[i][0] + dx, 0, W), clamp(drag.orig[i][1] + dy, 0, H)]; };
      if (drag.i != null) mv(drag.i); else { mv(drag.m); mv((drag.m+1)%4); }
      this.drawQuad();
      // magnifier
      const k = drag.i != null ? drag.i : drag.m; const q = p.quad[k];
      const lg = loupe.getContext('2d'); const z = 2.5 / s; lg.fillStyle = '#000'; lg.fillRect(0,0,120,120);
      lg.drawImage(p.src, q[0] - 60/ (s*2.5), q[1] - 60/(s*2.5), 120/(s*2.5), 120/(s*2.5), 0, 0, 120, 120);
      lg.strokeStyle = '#FCD116'; lg.lineWidth = 1.5; lg.beginPath(); lg.moveTo(60,48); lg.lineTo(60,72); lg.moveTo(48,60); lg.lineTo(72,60); lg.stroke();
      loupe.style.display = 'block'; loupe.style.left = clamp(mx - 60, 4, svg.clientWidth - 124) + 'px'; loupe.style.top = Math.max(4, my - 150) + 'px';
    });
    const end = () => { drag = null; loupe.style.display = 'none'; };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    window.addEventListener('resize', () => { if (!$('#scCrop').hidden && this.editing){ this.layoutCrop(); this.drawQuad(); } });
  },
  async finishCrop(){
    const p = this.editing; if (!p) return;
    Busy.show(t('sc_processing')); await tick();
    try{ await this.process(p); }catch(e){ toast(e.message, 'err'); }
    Busy.hide();
    const wasNew = p.isNew; p.isNew = false; this.editing = null;
    this.sel = this.pages.indexOf(p);
    if (wasNew){ toast(`✔ ${t('page')} ${this.pages.length}`); this.showCam(); } else this.showReview();
  },

  /* ---------- processing ---------- */
  async process(p, quiet){
    await tick();
    p.warped = SImg.rotate(SImg.warp(p.src, p.quad), p.rot || 0);
    p.out = SImg.filter(p.warped, p.filter);
    p.thumb = SImg.toCanvas(p.out, 220).toDataURL('image/jpeg', 0.7);
    p.view = null;
  },
  withSel(fn){ const p = this.pages[this.sel]; if (!p) return; return Promise.resolve(fn(p)).then(() => { if (!$('#scReview').hidden) this.renderReview(); }); },
  move(d){ const i = this.sel, j = i + d; if (j < 0 || j >= this.pages.length) return; [this.pages[i], this.pages[j]] = [this.pages[j], this.pages[i]]; this.sel = j; this.renderReview(); },

  /* ---------- review ---------- */
  showReview(){ this.stopCam(); this.stage('scReview'); if (this.sel < 0 || this.sel >= this.pages.length) this.sel = 0; this.renderReview(); },
  async renderReview(){
    const p = this.pages[this.sel]; if (!p) return;
    if (!p.view) p.view = SImg.toCanvas(p.out, 1600).toDataURL('image/jpeg', 0.85);
    $('#scBig').src = p.view;
    const strip = $('#scStrip'); strip.innerHTML = '';
    this.pages.forEach((q, i) => strip.append(el('div', {class:'st' + (i === this.sel ? ' on' : ''), onclick: () => { this.sel = i; this.renderReview(); }}, el('img', {src:q.thumb}), String(i+1))));
    // filter previews
    const fb = $('#scFilters'); fb.innerHTML = '';
    const small = SImg.toCanvas(p.warped, 160);
    for (const f of this.FILTERS){
      const b = el('button', {class: f === p.filter ? 'on' : ''}, el('img', {src: SImg.filter(small, f).toDataURL('image/jpeg', 0.7)}), t('sc_f_' + f));
      b.onclick = async () => { $('#scBusy').hidden = false; await tick(); p.filter = f; localStorage.setItem('mpc_scan_filter', f); await this.process(p); $('#scBusy').hidden = true; this.renderReview(); };
      fb.append(b);
    }
  },

  /* ---------- output ---------- */
  stampName(){ const d = new Date(), z = n => String(n).padStart(2,'0'); return `MASSAI_Scan_${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}`; },
  async savePdf(){
    if (!this.pages.length) return toast(t('sc_no_pages'), 'warn');
    const name = el('input', {type:'text', value: this.stampName(), style:{width:'100%', padding:'9px', borderRadius:'9px', border:'1px solid var(--line)'}});
    const size = el('select', {style:{width:'100%', padding:'8px', borderRadius:'9px'}}, ...[['A4','A4'],['fit', t('o_fit')],['Letter','Letter'],['A5','A5']].map(([v,l]) => el('option', {value:v}, l)));
    const qual = el('select', {style:{width:'100%', padding:'8px', borderRadius:'9px'}}, el('option', {value:'high'}, t('sc_q_high')), el('option', {value:'med', selected:true}, t('sc_q_med')), el('option', {value:'low'}, t('sc_q_low')));
    const ocr = el('input', {type:'checkbox'}); ocr.checked = localStorage.getItem('mpc_scan_ocr') !== '0';
    const lang = el('select', {style:{padding:'6px', borderRadius:'8px'}}, ...OCR_LANGS.map(([v,l]) => el('option', {value:v}, l)));
    const openR = el('input', {type:'checkbox', checked:true});
    const row = (l, x) => el('div', {style:{margin:'8px 0'}}, el('div', {style:{fontWeight:600, fontSize:'13.5px', marginBottom:'4px'}}, l), x);
    const body = el('div', {}, row(t('sc_name'), name), row(t('o_pagesize'), size), row(t('sc_quality'), qual),
      el('label', {style:{display:'flex', gap:'8px', alignItems:'center', margin:'10px 0'}}, ocr, t('sc_ocr')), row(t('o_lang'), lang),
      el('label', {style:{display:'flex', gap:'8px', alignItems:'center'}}, openR, t('sc_open_reader')));
    const go = await modal({ title:'📄 ' + t('sc_pdf_title') + ` (${this.pages.length} ${t('pages')})`, body, buttons:[{label:t('cancel'), value:false}, {label:'💾 ' + t('save'), cls:'primary', value:true}] });
    if (!go) return;
    localStorage.setItem('mpc_scan_ocr', ocr.checked ? '1' : '0');
    Busy.show(t('building'));
    try{
      const Q = { high:[2600, 0.92], med:[2000, 0.82], low:[1400, 0.68] }[qual.value];
      const doc = await PDFLib.PDFDocument.create(); const F = ocr.checked ? await embedUnicodeFonts(doc) : null;
      for (let i=0;i<this.pages.length;i++){
        const p = this.pages[i];
        Busy.set(`${t('page')} ${i+1}/${this.pages.length}`, i/this.pages.length);
        const c = SImg.toCanvas(p.out, Q[0]);
        const jpg = await doc.embedJpg(await canvasToBytes(c, 'image/jpeg', Q[1]));
        let pw, ph;
        if (size.value === 'fit'){ pw = 595.28; ph = pw * c.height / c.width; }
        else { [pw, ph] = PAGE_SIZES[size.value]; if (c.width > c.height && pw < ph) [pw, ph] = [ph, pw]; }
        const s = Math.min(pw / c.width, ph / c.height), dw = c.width*s, dh = c.height*s, ox = (pw-dw)/2, oy = (ph-dh)/2;
        const page = doc.addPage([pw, ph]); page.drawImage(jpg, { x:ox, y:ph-oy-dh, width:dw, height:dh });
        if (F){
          const oc = SImg.toCanvas(p.out, 2600);
          const r = await Engine.ocrImage(oc, 1, lang.value, (m, f) => Busy.set(`OCR ${t('page')} ${i+1}/${this.pages.length}${f!=null ? ' — '+Math.round(f*100)+'%' : ''}`, (i + (f||0))/this.pages.length));
          const k = dw / oc.width;
          Tools.drawInvisibleText(page, r.items.map(it => ({ ...it, x: ox + it.x*k, w: it.w*k, base: oy + it.base*k, size: it.size*k })), F.regular);
        }
        await tick();
      }
      doc.setTitle(name.value); doc.setCreator('MASSAI Scanner — MASSAI PROFESSIONAL CONVERTOR, Edwin Brown Massai © 2026'); doc.setProducer('MASSAI PROFESSIONAL CONVERTOR');
      const bytes = await doc.save({ useObjectStreams:true });
      Busy.hide();
      const fname = safeName(name.value.replace(/\.pdf$/i,'')) + '.pdf';
      await saveBlob(new Blob([bytes], {type:MIME.pdf}), fname);
      const d = await Engine.open(bytes, fname); App.setDoc(d);
      try{ const pg1 = await d.pdf.getPage(1); const c = await Engine.render(pg1, 160 / pg1.getViewport({scale:1}).width, null, {}); await Lib.remember(d, c.toDataURL('image/jpeg', 0.7)); App.renderRecent(); }catch(e){}
      toast(t('sc_saved_lib'));
      this.pages = []; this.sel = -1; this.updCount();
      if (openR.checked) App.go('reader'); else this.showCam();
    }catch(e){ Busy.hide(); console.error(e); toast(t('err') + ': ' + e.message, 'err', 6000); }
  },
  async saveImages(){
    if (!this.pages.length) return toast(t('sc_no_pages'), 'warn');
    Busy.show(t('building')); const base = this.stampName(); const files = [];
    for (let i=0;i<this.pages.length;i++){ files.push({ name: `${base}_${i+1}.jpg`, blob: await canvasToBlob(SImg.toCanvas(this.pages[i].out, 2600), 'image/jpeg', 0.9) }); }
    Busy.hide();
    if (files.length === 1) await saveBlob(files[0].blob, files[0].name);
    else if (ANDROID || /Android/i.test(navigator.userAgent)) { for (const f of files){ await saveBlob(f.blob, f.name); await sleep(400); } }
    else await saveMany(files, base + '.zip');
  }
};
