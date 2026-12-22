/* MASSAI PROFESSIONAL CONVERTOR — PDF engine: load, render, text analysis, OCR, images
   © 2026 Edwin Brown Massai */
pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
const PDFJS_OPTS = { cMapUrl:'lib/cmaps/', cMapPacked:true, standardFontDataUrl:'lib/standard_fonts/', fontExtraProperties:true, isEvalSupported:false };

const Engine = {
  /* Open PDF bytes with pdf.js. Asks for password if needed. Returns {pdf, bytes, password} */
  async open(bytes, name){
    bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let password, tries = 0;
    while (true){
      try{
        const task = pdfjsLib.getDocument({ ...PDFJS_OPTS, data: bytes.slice(), password });
        const pdf = await task.promise;
        return { pdf, bytes, password: password || '', name };
      }catch(e){
        if (e && e.name === 'PasswordException'){
          if (tries++ > 0) toast(t('password_wrong'), 'err');
          const pw = await askPassword(t('password_req') + (name ? ' ('+name+')' : ''));
          if (pw == null) throw new Error(t('password_req'));
          password = pw; continue;
        }
        throw new Error(t('err_pdf') + (e && e.message ? ' ['+e.message+']' : ''));
      }
    }
  },

  /* Load bytes into pdf-lib (decrypting if needed) */
  async libDoc(bytes, password){
    const opts = { updateMetadata:false };
    try{ return await PDFLib.PDFDocument.load(bytes, password ? {...opts, password} : opts); }
    catch(e){
      if (/encrypt/i.test(e.message||'')){
        try{ return await PDFLib.PDFDocument.load(bytes, {...opts, password: password || ''}); }catch(e2){}
        const pw = await askPassword(); if (pw == null) throw e;
        return await PDFLib.PDFDocument.load(bytes, {...opts, password: pw});
      }
      return await PDFLib.PDFDocument.load(bytes, {...opts, ignoreEncryption:true});
    }
  },

  async render(page, scale, canvas, opts={}){
    const vp = page.getViewport({scale, rotation: opts.rotation != null ? (page.rotate + opts.rotation) % 360 : undefined});
    canvas = canvas || document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(vp.width)); canvas.height = Math.max(1, Math.floor(vp.height));
    const ctx = canvas.getContext('2d', {willReadFrequently: !!opts.read});
    ctx.fillStyle = opts.bg || '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
    await page.render({ canvasContext:ctx, viewport:vp, annotationMode: opts.noAnnots ? pdfjsLib.AnnotationMode.DISABLE : pdfjsLib.AnnotationMode.ENABLE_FORMS, intent: opts.print ? 'print':'display' }).promise;
    return canvas;
  },

  /* Text items in viewport (scale 1) units with font info */
  async textItems(page){
    const vp = page.getViewport({scale:1});
    const tc = await page.getTextContent({ includeMarkedContent:false, disableNormalization:false });
    try{ await page.getOperatorList(); }catch(e){}
    const fontInfo = {};
    const items = [];
    for (const it of tc.items){
      if (!it.str) continue;
      const tx = pdfjsLib.Util.transform(vp.transform, it.transform);
      const fh = Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]);
      if (!fh || fh < 1) continue;
      const angle = Math.atan2(tx[1], tx[0]);
      const st = tc.styles[it.fontName] || {};
      if (!fontInfo[it.fontName]){
        let nm = st.fontFamily || '', bold=false, italic=false;
        try{ if (page.commonObjs.has(it.fontName)){ const f = page.commonObjs.get(it.fontName); nm = f.name || nm; bold = !!(f.bold || f.black); italic = !!f.italic; } }catch(e){}
        const clean = String(nm).replace(/^[A-Z]{6}\+/, '');
        if (/bold|black|heavy|semibold|demi/i.test(clean)) bold = true;
        if (/italic|oblique/i.test(clean)) italic = true;
        fontInfo[it.fontName] = { name: clean, family: Engine.familyOf(clean, st.fontFamily), bold, italic };
      }
      const fi = fontInfo[it.fontName];
      const asc = st.ascent && st.ascent > 0.3 ? st.ascent : 0.8;
      const desc = st.descent && st.descent < 0 ? st.descent : -0.2;
      const w = it.width * vp.scale * (Math.abs(angle) > 0.01 ? 1 : 1);
      const x = tx[4], base = tx[5];
      items.push({ str: it.str, x, base, top: base - fh*asc, bottom: base - fh*desc, w: Math.abs(angle) < 0.05 ? w : w, size: fh,
                   angle, bold: fi.bold, italic: fi.italic, font: fi.family, fontRaw: fi.name, eol: it.hasEOL });
    }
    return { items, vp };
  },

  familyOf(name, generic){
    const n = String(name||'').toLowerCase();
    if (/times|serif(?!.*sans)|roman|georgia|garamond|cambria|book ?antiqua|palatino|minion/.test(n) && !/sans/.test(n)) return /cambria/.test(n) ? 'Cambria' : /georgia/.test(n) ? 'Georgia' : 'Times New Roman';
    if (/courier|mono|consol/.test(n)) return 'Courier New';
    if (/calibri/.test(n)) return 'Calibri';
    if (/arial|helvetica|liberationsans|arimo/.test(n)) return 'Arial';
    if (/verdana/.test(n)) return 'Verdana';
    if (/tahoma/.test(n)) return 'Tahoma';
    if (/century/.test(n)) return 'Century Gothic';
    if (/bookman/.test(n)) return 'Bookman Old Style';
    if (/comic/.test(n)) return 'Comic Sans MS';
    if (/segoe/.test(n)) return 'Segoe UI';
    if (/trebuchet/.test(n)) return 'Trebuchet MS';
    if (generic === 'serif') return 'Times New Roman';
    if (generic === 'monospace') return 'Courier New';
    const clean = String(name||'').replace(/[-,](Bold|Italic|Oblique|Regular|BoldItalic|BoldOblique|MT|PS|PSMT|Roman).*$/i,'').replace(/MT$|PSMT$/,'');
    return clean && /^[A-Za-z][A-Za-z ]{2,30}$/.test(clean) ? clean : 'Calibri';
  },

  /* ---------- OCR ---------- */
  _ocr: null, _ocrLang: null,
  async ocrWorker(langs, onStatus){
    langs = langs || 'eng+swa';
    if (this._ocr && this._ocrLang === langs) return this._ocr;
    if (this._ocr){ try{ await this._ocr.terminate(); }catch(e){} this._ocr = null; }
    onStatus && onStatus(t('ocr_loading'));
    const abs = p => new URL(p, location.href).href;
    const w = await Tesseract.createWorker(langs.split('+'), 1, {
      workerPath: abs('tess/worker.min.js'), corePath: abs('tess/'), langPath: abs('tess/lang'),
      gzip: true, cacheMethod: 'none', workerBlobURL: false,
      logger: m => { if (Engine._ocrLogger) Engine._ocrLogger(m); }
    });
    await w.setParameters({ preserve_interword_spaces:'1', tessedit_pageseg_mode: '3' });
    this._ocr = w; this._ocrLang = langs;
    return w;
  },
  /* Prepare a high-resolution, contrast-enhanced canvas for OCR */
  async ocrCanvas(page){
    const vp1 = page.getViewport({scale:1});
    const scale = clamp(2550 / Math.max(vp1.width, 1), 2, 4.2);
    const c = await this.render(page, scale, null, {read:true, noAnnots:true});
    const ctx = c.getContext('2d', {willReadFrequently:true});
    const img = ctx.getImageData(0,0,c.width,c.height), d = img.data;
    // grayscale + contrast stretch (1%..99%)
    const hist = new Uint32Array(256);
    for (let i=0;i<d.length;i+=4){ const g = (d[i]*0.299 + d[i+1]*0.587 + d[i+2]*0.114)|0; d[i]=g; hist[g]++; }
    const n = d.length/4; let lo=0, hi=255, acc=0;
    for (let i=0;i<256;i++){ acc+=hist[i]; if (acc > n*0.001){ lo=i; break; } }
    acc=0; for (let i=255;i>=0;i--){ acc+=hist[i]; if (acc > n*0.001){ hi=i; break; } }
    if (hi - lo < 40){ lo = 0; hi = 255; }
    const span = Math.max(1, hi-lo);
    for (let i=0;i<d.length;i+=4){ const v = clamp(((d[i]-lo)*255/span)|0, 0, 255); d[i]=d[i+1]=d[i+2]=v; d[i+3]=255; }
    ctx.putImageData(img,0,0);
    return { canvas:c, scale };
  },
  /* OCR a page → items in viewport (scale 1) units */
  async ocrPage(page, langs, onProgress){
    const { canvas, scale } = await this.ocrCanvas(page);
    return this.ocrImage(canvas, scale, langs, onProgress);
  },
  /* OCR any canvas; returned items are in (canvas px / scale) units */
  async ocrImage(canvas, scale, langs, onProgress){
    const w = await this.ocrWorker(langs, onProgress);
    Engine._ocrLogger = m => { if (m.status === 'recognizing text' && onProgress) onProgress(null, m.progress); };
    const { data } = await w.recognize(canvas, {}, { blocks:true, text:true });
    Engine._ocrLogger = null;
    const items = [];
    for (const b of (data.blocks||[])) for (const p of (b.paragraphs||[])) for (const ln of (p.lines||[])){
      const lb = ln.bbox; const lh = (lb.y1 - lb.y0) / scale;
      const base = ln.baseline && ln.baseline.y0 ? ((ln.baseline.y0 + ln.baseline.y1)/2)/scale : (lb.y1/scale - lh*0.18);
      const words = (ln.words||[]).filter(wd => wd.text && wd.text.trim() && wd.confidence > 12 && !/^[|¦\[\]{}_]+$/.test(wd.text.trim()));
      if (!words.length) continue;
      // estimate font size from median word height (x-height/cap-height aware)
      const hs = words.map(wd => (wd.bbox.y1 - wd.bbox.y0)/scale).sort((a,b)=>a-b);
      const size = Math.max(5, Math.min(lh, hs[Math.floor(hs.length/2)]) * 1.02);
      for (const wd of words){
        const x0 = wd.bbox.x0/scale, x1 = wd.bbox.x1/scale;
        items.push({ str: wd.text, x:x0, w:x1-x0, base, top: base - size*0.8, bottom: base + size*0.2, size, angle:0,
                     bold: !!wd.is_bold, italic: !!wd.is_italic, font:'Calibri', fontRaw:'OCR', ocr:true, conf: wd.confidence });
      }
    }
    return { items, text: data.text || '', confidence: data.confidence };
  },

  /* ---------- layout analysis ---------- */
  groupLines(items, rules){
    const vr = (rules && rules.v) || [];
    const its = items.filter(i => Math.abs(i.angle) < 0.2).slice().sort((a,b)=> a.base - b.base || a.x - b.x);
    const lines = [];
    for (const it of its){
      let L = null;
      for (let k = lines.length-1; k >= Math.max(0, lines.length-4); k--){
        const c = lines[k];
        const tol = 0.42 * Math.min(c.size, it.size);
        if (Math.abs(c.base - it.base) <= tol){ L = c; break; }
      }
      if (!L){ L = { base: it.base, size: it.size, items: [] }; lines.push(L); }
      L.items.push(it); if (it.str.trim()) L.size = Math.max(L.size, it.size);
    }
    // rotated text: one line per item
    for (const it of items.filter(i => Math.abs(i.angle) >= 0.2)) lines.push({ base: it.base, size: it.size, items:[it], rotated:true });
    for (const L of lines){
      L.items.sort((a,b)=>a.x-b.x);
      const segs = []; let S = null, prev = null, sp = false;
      for (const it of L.items){
        const sz = Math.max(it.size, 1);
        if (!it.str.trim()){ sp = true; continue; }          // whitespace items carry no geometry we trust
        const gap = prev ? it.x - (prev.x + prev.w) : 0;
        const ruled = prev && vr.some(r => r.x > prev.x + prev.w - 1 && r.x < it.x + 1 && r.y0 <= it.base && r.y1 >= it.top);
        if (!S || gap > Math.max(1.6*sz, 12) || ruled){
          S = { x0: it.x, x1: it.x + it.w, top: it.top, bottom: it.bottom, size: it.size, runs: [] }; segs.push(S);
        } else if ((gap > 0.17*sz || sp) && prev && !/\s$/.test(prev.str) && !/^\s/.test(it.str)){
          Engine._pushRun(S, ' ', prev);
        }
        sp = false;
        Engine._pushRun(S, it.str, it);
        S.x1 = Math.max(S.x1, it.x + it.w); S.top = Math.min(S.top, it.top); S.bottom = Math.max(S.bottom, it.bottom);
        if (it.str.trim()) S.size = Math.max(S.size, it.size);
        prev = it;
      }
      for (const s of segs){ s.text = s.runs.map(r=>r.text).join('').replace(/\s+$/,''); }
      L.segs = segs.filter(s => s.text.trim());
      if (!L.segs.length){ L.empty = true; continue; }
      L.x0 = Math.min(...L.segs.map(s=>s.x0)); L.x1 = Math.max(...L.segs.map(s=>s.x1));
      L.top = Math.min(...L.segs.map(s=>s.top)); L.bottom = Math.max(...L.segs.map(s=>s.bottom));
      L.text = L.segs.map(s=>s.text).join('\t');
    }
    return lines.filter(l => !l.empty).sort((a,b)=> a.base - b.base || a.x0 - b.x0);
  },
  _pushRun(S, text, it){
    const r = S.runs[S.runs.length-1];
    const st = { bold: !!it.bold, italic: !!it.italic, font: it.font, size: Math.round(it.size*2)/2 };
    if (r && r.bold === st.bold && r.italic === st.italic && r.font === st.font && Math.abs(r.size - st.size) < 0.6) { r.text += text; r.x1 = it.x + it.w; return; }
    if (!text.trim() && r){ r.text += text; return; }
    S.runs.push({ text, ...st, x0: it.x, x1: it.x + it.w, top: it.top, bottom: it.bottom });
  },

  median(arr){ if (!arr.length) return 0; const a = arr.slice().sort((x,y)=>x-y); return a[Math.floor(a.length/2)]; },

  /* Build ordered blocks (heading/para/table) from lines */
  buildBlocks(lines, W, H, rules){
    const sizes = []; for (const l of lines) for (let i=0;i<Math.min(l.text.length,200);i++) sizes.push(l.size);
    const body = this.median(sizes) || 11;
    const left = lines.length ? Math.min(...lines.map(l=>l.x0)) : 50;
    const right = lines.length ? Math.max(...lines.map(l=>l.x1)) : W-50;
    // --- table detection ---
    const used = new Set(); const tables = [];
    let i = 0;
    while (i < lines.length){
      if (lines[i].segs.length >= 2 && !lines[i].rotated){
        let j = i; const grp = [lines[i]];
        while (j+1 < lines.length){
          const a = lines[j], b = lines[j+1];
          const gap = b.base - a.base;
          if (b.segs.length >= 2 && gap < Math.max(4*body, 4*a.size) && !b.rotated) { grp.push(b); j++; }
          else if (b.segs.length === 1 && j+2 < lines.length && lines[j+2].segs.length >= 2 && (lines[j+2].base - a.base) < 5*body && b.segs[0].x0 > a.x0 + 2*body){ grp.push(b); j++; }
          else break;
        }
        if (grp.filter(g=>g.segs.length>=2).length >= 2){
          const tb = this.makeTable(grp, body, rules);
          if (tb){ tables.push(tb); grp.forEach(g=>used.add(g)); }
        }
        i = j+1;
      } else i++;
    }
    // --- paragraphs ---
    const blocks = [...tables];
    let P = null;
    const isBullet = s => /^\s*([•●▪■◦○\-–—*►✓➢]|\(?[0-9]{1,3}[.)]|\(?[a-zA-Z][.)]|\(?[ivxIVX]{1,4}[.)])\s+/.test(s);
    const flush = () => { if (P){ blocks.push(this.finishPara(P, body, left, right, W)); P = null; } };
    for (const L of lines){
      if (used.has(L)) { flush(); continue; }
      const text = L.segs.map(s=>s.text).join('    ');
      if (P){
        const last = P.lines[P.lines.length-1];
        const gap = L.base - last.base;
        const sameSize = Math.abs(L.size - last.size) <= Math.max(1, 0.12*last.size);
        const lastShort = last.x1 < (right - Math.max(5*body, (right-left)*0.12));
        const tooFar = gap > 1.85*Math.max(last.size, L.size) || gap <= 0;
        const indentJump = L.x0 > P.x0 + 2.5*body && P.lines.length > 1;
        const styleJump = (P.allBold !== !!L.segs.every(s=>s.runs.every(r=>r.bold || !r.text.trim())));
        if (tooFar || !sameSize || lastShort || isBullet(text) || indentJump || (styleJump && P.lines.length===1 && P.allBold) || L.rotated || last.rotated) flush();
      }
      if (!P) P = { lines: [], x0: L.x0, allBold: true };
      P.lines.push(L); P.x0 = Math.min(P.x0, L.x0);
      if (!L.segs.every(s=>s.runs.every(r=>r.bold || !r.text.trim()))) P.allBold = false;
    }
    flush();
    blocks.sort((a,b)=> a.top - b.top || a.x0 - b.x0);
    return { blocks, body, left, right };
  },

  finishPara(P, body, left, right, W){
    const runs = [];
    P.lines.forEach((L, li) => {
      L.segs.forEach((s, si) => {
        if (si > 0) runs.push({ text:'\t', bold:false, italic:false, font:s.runs[0].font, size:s.size });
        s.runs.forEach(r => runs.push({...r}));
      });
      if (li < P.lines.length-1){
        const lr = runs[runs.length-1];
        if (lr && /[A-Za-z]-$/.test(lr.text) && /^[a-z]/.test(P.lines[li+1].text)) lr.text = lr.text.slice(0,-1);
        else if (lr) lr.text = lr.text.replace(/\s*$/, ' ');
      }
    });
    // merge adjacent runs of same style
    const merged = [];
    for (const r of runs){ const m = merged[merged.length-1];
      if (m && m.bold===r.bold && m.italic===r.italic && m.font===r.font && Math.abs(m.size-r.size)<0.6 && m.color===r.color) m.text += r.text; else merged.push(r); }
    const size = this.median(P.lines.map(l=>l.size));
    const first = P.lines[0];
    const text = merged.map(r=>r.text).join('');
    const ratio = size / body;
    let level = 0;
    if (ratio >= 1.55) level = 1; else if (ratio >= 1.28) level = 2; else if (ratio >= 1.1 && text.length < 160) level = 3;
    else if (P.allBold && P.lines.length <= 2 && text.length < 110 && !/[.,;]$/.test(text.trim())) level = 4;
    const x1 = Math.max(...P.lines.map(l=>l.x1));
    const cx = (first.x0 + first.x1)/2, mid = W/2;
    const centered = P.lines.every(l => Math.abs((l.x0+l.x1)/2 - mid) < Math.max(0.05*W, 2*body)) && first.x0 > left + 2*body;
    const rightAl = !centered && P.lines.every(l => Math.abs(l.x1 - right) < 1.5*body) && first.x0 > left + 0.35*(right-left);
    const justify = !centered && P.lines.length > 2 && P.lines.slice(0,-1).every(l => Math.abs(l.x1 - x1) < 1.2*body);
    const pitch = P.lines.length > 1 ? this.median(P.lines.slice(1).map((l,i)=> l.base - P.lines[i].base)) : size*1.2;
    return { type: level ? 'heading' : 'para', level, runs: merged, text, size, top: first.top, bottom: P.lines[P.lines.length-1].bottom,
             x0: P.x0, x1, indent: Math.max(0, P.x0 - left), firstIndent: first.x0 - P.x0, align: centered ? 'center' : rightAl ? 'right' : justify ? 'justify' : 'left',
             pitch, lines: P.lines, bullet: /^\s*[•●▪■◦○►✓➢]/.test(text) };
  },

  makeTable(rows, body, rules){
    // merge column intervals
    const ivs = [];
    for (const r of rows) for (const s of r.segs) ivs.push([s.x0, s.x1]);
    ivs.sort((a,b)=>a[0]-b[0]);
    const cols = [];
    for (const iv of ivs){ const c = cols[cols.length-1]; if (c && iv[0] <= c[1] + 0.6*body) c[1] = Math.max(c[1], iv[1]); else cols.push(iv.slice()); }
    if (cols.length < 2) return null;
    // avoid big-paragraph two-column layouts being called tables
    const avgLen = rows.reduce((a,r)=>a + r.segs.reduce((x,s)=>x+s.text.length,0)/r.segs.length, 0) / rows.length;
    if (avgLen > 70) return null;
    const grid = [];
    for (const r of rows){
      const cells = cols.map(()=>({ text:'', runs:[] }));
      for (const s of r.segs){
        const cx = (s.x0 + s.x1)/2;
        let k = cols.findIndex(c => cx >= c[0]-1 && cx <= c[1]+1);
        if (k < 0) k = cols.reduce((bi, c, i) => Math.abs((c[0]+c[1])/2 - cx) < Math.abs((cols[bi][0]+cols[bi][1])/2 - cx) ? i : bi, 0);
        const cell = cells[k];
        if (cell.text) { cell.text += ' '; cell.runs.push({ text:' ', ...s.runs[0] }); }
        cell.text += s.text; cell.runs.push(...s.runs.map(x=>({...x})));
      }
      // continuation line (single segment not in first column) → append to previous row
      if (r.segs.length === 1 && grid.length){
        const k = cells.findIndex(c=>c.text);
        if (k > 0){ const pc = grid[grid.length-1][k]; pc.text += (pc.text?' ':'') + cells[k].text; pc.runs.push({text:' '}, ...cells[k].runs); continue; }
      }
      grid.push(cells);
    }
    const top = Math.min(...rows.map(r=>r.top)), bottom = Math.max(...rows.map(r=>r.bottom));
    // column boundaries: prefer real ruling lines
    const vr = ((rules && rules.v) || []).filter(r => r.y0 <= bottom + 4 && r.y1 >= top - 4).map(r => r.x).sort((a,b)=>a-b);
    const xs = []; for (const x of vr){ if (!xs.length || x - xs[xs.length-1] > 2) xs.push(x); }
    const bounds = [];
    const leftR = xs.filter(x => x <= cols[0][0] + 1); bounds.push(leftR.length ? leftR[leftR.length-1] : cols[0][0] - 4);
    for (let i=0;i<cols.length-1;i++){ const between = xs.filter(x => x >= cols[i][1] - 1 && x <= cols[i+1][0] + 1); bounds.push(between.length ? between[0] : (cols[i][1] + cols[i+1][0]) / 2); }
    const rightR = xs.filter(x => x >= cols[cols.length-1][1] - 1); bounds.push(rightR.length ? rightR[0] : cols[cols.length-1][1] + Math.max(6, body));
    return { type:'table', rows: grid, cols, bounds, top, bottom, x0: bounds[0], x1: bounds[bounds.length-1], size: this.median(rows.map(r=>r.size)) };
  },


  /* vertical / horizontal ruling lines (table borders) in viewport units */
  async vectorRules(page){
    const vp = page.getViewport({scale:1}); const OPS = pdfjsLib.OPS;
    let ops; try{ ops = await page.getOperatorList(); }catch(e){ return { v:[], h:[] }; }
    let ctm = vp.transform.slice(); const stack = []; const v = [], h = [];
    const T = (x,y) => pdfjsLib.Util.applyTransform([x,y], ctm);
    const addSeg = (a, b) => {
      const dx = Math.abs(a[0]-b[0]), dy = Math.abs(a[1]-b[1]);
      if (dx < 1.5 && dy > 4) v.push({ x:(a[0]+b[0])/2, y0:Math.min(a[1],b[1]), y1:Math.max(a[1],b[1]) });
      else if (dy < 1.5 && dx > 4) h.push({ y:(a[1]+b[1])/2, x0:Math.min(a[0],b[0]), x1:Math.max(a[0],b[0]) });
    };
    for (let i=0;i<ops.fnArray.length;i++){
      const fn = ops.fnArray[i], args = ops.argsArray[i];
      if (fn === OPS.save) stack.push(ctm.slice());
      else if (fn === OPS.restore) ctm = stack.pop() || ctm;
      else if (fn === OPS.transform) ctm = pdfjsLib.Util.transform(ctm, args);
      else if (fn === OPS.paintFormXObjectBegin){ stack.push(ctm.slice()); if (Array.isArray(args[0]) && args[0].length===6) ctm = pdfjsLib.Util.transform(ctm, args[0]); }
      else if (fn === OPS.paintFormXObjectEnd) ctm = stack.pop() || ctm;
      else if (fn === OPS.constructPath){
        const sub = args[0], co = args[1]; let k = 0, cur = null, start = null;
        for (const op of sub){
          if (op === OPS.moveTo){ cur = T(co[k], co[k+1]); start = cur; k += 2; }
          else if (op === OPS.lineTo){ const nx = T(co[k], co[k+1]); if (cur) addSeg(cur, nx); cur = nx; k += 2; }
          else if (op === OPS.rectangle){
            const x = co[k], y = co[k+1], w = co[k+2], hh = co[k+3]; k += 4;
            const p1 = T(x,y), p2 = T(x+w,y), p3 = T(x+w,y+hh), p4 = T(x,y+hh);
            const W = Math.abs(p3[0]-p1[0]), H = Math.abs(p3[1]-p1[1]);
            if (W < 3 && H > 4) addSeg([(p1[0]+p3[0])/2, p1[1]], [(p1[0]+p3[0])/2, p3[1]]);
            else if (H < 3 && W > 4) addSeg([p1[0], (p1[1]+p3[1])/2], [p3[0], (p1[1]+p3[1])/2]);
            else if (W > 4 && H > 4 && W < vp.width*0.98){ addSeg(p1,p2); addSeg(p2,p3); addSeg(p3,p4); addSeg(p4,p1); }
          }
          else if (op === OPS.curveTo) k += 6; else if (op === OPS.curveTo2 || op === OPS.curveTo3) k += 4;
          else if (op === OPS.closePath){ if (cur && start) addSeg(cur, start); cur = start; }
        }
      }
    }
    return { v, h };
  },

  /* ---------- embedded images ---------- */
  async extractImages(page, opts={}){
    const minSize = opts.minSize ?? 24;
    const vp = page.getViewport({scale:1});
    const ops = await page.getOperatorList();
    const OPS = pdfjsLib.OPS;
    let ctm = vp.transform.slice(); const stack = [];
    const out = []; const seen = new Map();
    const getObj = (id) => new Promise(res => {
      const objs = String(id).startsWith('g_') ? page.commonObjs : page.objs;
      let done = false; const tm = setTimeout(()=>{ if(!done){ done=true; res(null);} }, 3000);
      try{ objs.get(id, v => { if(!done){ done=true; clearTimeout(tm); res(v);} }); }catch(e){ try{ const v = objs.get(id); done=true; clearTimeout(tm); res(v); }catch(e2){ done=true; clearTimeout(tm); res(null); } }
    });
    for (let i=0;i<ops.fnArray.length;i++){
      const fn = ops.fnArray[i], args = ops.argsArray[i];
      if (fn === OPS.save) stack.push(ctm.slice());
      else if (fn === OPS.restore) ctm = stack.pop() || ctm;
      else if (fn === OPS.transform) ctm = pdfjsLib.Util.transform(ctm, args);
      else if (fn === OPS.paintFormXObjectBegin){ stack.push(ctm.slice()); if (Array.isArray(args[0]) && args[0].length===6) ctm = pdfjsLib.Util.transform(ctm, args[0]); }
      else if (fn === OPS.paintFormXObjectEnd) ctm = stack.pop() || ctm;
      else if (fn === OPS.paintImageXObject || fn === OPS.paintJpegXObject || fn === OPS.paintImageXObjectRepeat || fn === OPS.paintInlineImageXObject){
        const pts = [[0,0],[1,0],[0,1],[1,1]].map(p => pdfjsLib.Util.applyTransform(p, ctm));
        const xs = pts.map(p=>p[0]), ys = pts.map(p=>p[1]);
        const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs)-Math.min(...xs), h: Math.max(...ys)-Math.min(...ys) };
        let data, id;
        if (fn === OPS.paintInlineImageXObject){ data = args[0]; id = 'inline_'+i; }
        else { id = args[0]; if (seen.has(id) && !opts.allInstances) { seen.get(id).boxes.push(box); continue; } data = await getObj(id); }
        if (!data) continue;
        const iw = data.width || (data.bitmap && data.bitmap.width), ih = data.height || (data.bitmap && data.bitmap.height);
        if (!iw || !ih || (iw < minSize && ih < minSize)) continue;
        const c = this.imageDataToCanvas(data); if (!c) continue;
        // flip detection (mirrored images in CTM)
        const fx = ctm[0] < 0, fy = ctm[3] > 0;
        let canvas = c;
        if (fx || fy){ const c2 = document.createElement('canvas'); c2.width=c.width; c2.height=c.height; const g=c2.getContext('2d'); g.translate(fx?c.width:0, fy?c.height:0); g.scale(fx?-1:1, fy?-1:1); g.drawImage(c,0,0); canvas = c2; }
        const rec = { id, canvas, width: iw, height: ih, ...box, boxes:[box] };
        seen.set(id, rec); out.push(rec);
      }
    }
    return out;
  },
  imageDataToCanvas(img){
    const c = document.createElement('canvas');
    if (img.bitmap){ c.width = img.bitmap.width; c.height = img.bitmap.height; c.getContext('2d').drawImage(img.bitmap,0,0); return c; }
    const { width:w, height:h, data, kind } = img; if (!data) return null;
    c.width = w; c.height = h; const ctx = c.getContext('2d'); const id = ctx.createImageData(w, h); const o = id.data;
    if (kind === 3 || data.length === w*h*4){ o.set(data.subarray ? data.subarray(0, w*h*4) : data); }
    else if (kind === 2 || data.length === w*h*3){ for (let i=0,j=0;i<w*h;i++,j+=3){ o[i*4]=data[j]; o[i*4+1]=data[j+1]; o[i*4+2]=data[j+2]; o[i*4+3]=255; } }
    else if (kind === 1){ const rb = (w+7)>>3; for (let y=0;y<h;y++) for (let x=0;x<w;x++){ const bit = (data[y*rb + (x>>3)] >> (7-(x&7))) & 1; const v = bit ? 255 : 0; const k=(y*w+x)*4; o[k]=o[k+1]=o[k+2]=v; o[k+3]=255; } }
    else return null;
    ctx.putImageData(id,0,0); return c;
  },

  /* ---------- colours ---------- */
  sampleColors(canvas, scale, boxes){
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    const W = canvas.width, H = canvas.height;
    let img; try{ img = ctx.getImageData(0,0,W,H).data; }catch(e){ return; }
    const px = (x,y) => { x = clamp(x|0,0,W-1); y = clamp(y|0,0,H-1); const k=(y*W+x)*4; return [img[k],img[k+1],img[k+2]]; };
    for (const b of boxes){
      const x0 = b.x0*scale, x1 = b.x1*scale, y0 = b.top*scale, y1 = b.bottom*scale;
      const bg = this._ringMedian(px, x0, y0, x1, y1);
      let best = null, bd = 0, acc=[0,0,0], n=0;
      const sx = Math.max(1, (x1-x0)/40), sy = Math.max(1, (y1-y0)/10);
      for (let y=y0; y<y1; y+=sy) for (let x=x0; x<x1; x+=sx){
        const p = px(x,y); const d = Math.abs(p[0]-bg[0])+Math.abs(p[1]-bg[1])+Math.abs(p[2]-bg[2]);
        if (d > bd){ bd = d; best = p; }
        if (d > 120){ acc[0]+=p[0]; acc[1]+=p[1]; acc[2]+=p[2]; n++; }
      }
      let col = best || (n ? [acc[0]/n, acc[1]/n, acc[2]/n] : [0,0,0]);
      // snap near-black to black (anti-aliasing makes it greyish)
      if (col[0]<85 && col[1]<85 && col[2]<85 && Math.max(...col)-Math.min(...col) < 40) col = [0,0,0];
      b.color = rgbToHex(...col); b.bg = rgbToHex(...bg);
    }
  },
  _ringMedian(px, x0, y0, x1, y1){
    const pad = 2, pts = [];
    const stepx = Math.max(1,(x1-x0)/12), stepy = Math.max(1,(y1-y0)/6);
    for (let x=x0-pad; x<=x1+pad; x+=stepx){ pts.push(px(x,y0-pad)); pts.push(px(x,y1+pad)); }
    for (let y=y0; y<=y1; y+=stepy){ pts.push(px(x0-pad,y)); pts.push(px(x1+pad,y)); }
    const ch = i => this.median(pts.map(p=>p[i]));
    return [ch(0), ch(1), ch(2)];
  },
  /* Render page and paint over text boxes with the surrounding background colour */
  async renderKnockout(page, scale, boxes){
    const c = await this.render(page, scale, null, {read:true});
    const ctx = c.getContext('2d', {willReadFrequently:true});
    const W=c.width, H=c.height; const data = ctx.getImageData(0,0,W,H).data;
    const px = (x,y) => { x = clamp(x|0,0,W-1); y = clamp(y|0,0,H-1); const k=(y*W+x)*4; return [data[k],data[k+1],data[k+2]]; };
    for (const b of boxes){
      const x0=b.x0*scale-1.5, x1=b.x1*scale+1.5, y0=b.top*scale-1, y1=b.bottom*scale+1;
      const bg = this._ringMedian(px, x0, y0, x1, y1);
      ctx.fillStyle = `rgb(${bg[0]|0},${bg[1]|0},${bg[2]|0})`; ctx.fillRect(x0, y0, x1-x0, y1-y0);
    }
    return c;
  },

  /* Full page analysis used by converters */
  async analyzePage(pdf, pageNo, opts={}){
    const page = await pdf.getPage(pageNo);
    const vp = page.getViewport({scale:1});
    let { items } = await this.textItems(page);
    const chars = items.reduce((a,i)=>a + i.str.replace(/\s/g,'').length, 0);
    let ocrUsed = false;
    const wantOcr = opts.ocr === 'force' || (opts.ocr !== 'off' && chars < 12);
    let images = [];
    if (opts.images !== false || wantOcr){ try{ images = await this.extractImages(page, {minSize: opts.minImg || 24}); }catch(e){ console.warn('img', e); } }
    if (wantOcr && (opts.ocr === 'force' || images.length || chars < 12)){
      try{
        const r = await this.ocrPage(page, opts.lang || 'eng+swa', opts.onOcr);
        if (r.items.length){ items = r.items; ocrUsed = true; }
      }catch(e){ console.error('OCR', e); toast('OCR: '+e.message, 'err'); }
      // drop the scanned background image(s)
      if (ocrUsed) images = images.filter(im => (im.w*im.h) < 0.55*vp.width*vp.height);
    }
    const rules = ocrUsed ? null : await this.vectorRules(page);
    const lines = this.groupLines(items, rules);
    if (opts.colors !== false && !ocrUsed && lines.length){
      try{
        const sc = 1.5; const c = await this.render(page, sc, null, {read:true, noAnnots:true});
        const runs = []; for (const L of lines) for (const s of L.segs) for (const r of s.runs) if (r.text.trim()) runs.push(r);
        this.sampleColors(c, sc, runs);
        c.width = c.height = 0;
      }catch(e){ console.warn(e); }
    }
    const { blocks, body, left, right } = this.buildBlocks(lines, vp.width, vp.height, rules);
    if (opts.images !== false) for (const im of images) blocks.push({ type:'image', top: im.y, bottom: im.y+im.h, x0: im.x, x1: im.x+im.w, img: im });
    blocks.sort((a,b)=> a.top - b.top || a.x0 - b.x0);
    return { page, vp, W: vp.width, H: vp.height, items, lines, blocks, images, body, left, right, ocrUsed, chars };
  }
};
