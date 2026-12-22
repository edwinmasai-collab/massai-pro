/* MASSAI PROFESSIONAL CONVERTOR — PDF tools (merge, split, compress, OCR, watermark, numbers, protect, unlock, forms, metadata)
   © 2026 Edwin Brown Massai */
const Geo = {
  /* Map "view" coordinates (top-left origin, as the page is displayed) to PDF user space for a pdf-lib page */
  of(page){
    const rot = ((page.getRotation().angle % 360) + 360) % 360;
    const mb = page.getMediaBox(); const w = mb.width, h = mb.height, x0 = mb.x, y0 = mb.y;
    const W = (rot === 90 || rot === 270) ? h : w, H = (rot === 90 || rot === 270) ? w : h;
    const pt = (vx, vy) => {
      if (rot === 90) return { x: x0 + vy, y: y0 + vx };
      if (rot === 180) return { x: x0 + w - vx, y: y0 + vy };
      if (rot === 270) return { x: x0 + w - vy, y: y0 + h - vx };
      return { x: x0 + vx, y: y0 + h - vy };
    };
    return { rot, W, H, pt, deg: PDFLib.degrees(rot) };
  }
};

const Tools = {
  stamp(doc){ doc.setProducer('MASSAI PROFESSIONAL CONVERTOR'); doc.setCreator('MASSAI PROFESSIONAL CONVERTOR — Edwin Brown Massai © 2026'); doc.setModificationDate(new Date()); },
  async out(doc, name, extra={}){ this.stamp(doc); const bytes = await doc.save({ useObjectStreams:true }); return { name, blob: new Blob([bytes], {type: MIME.pdf}), pdf:true, ...extra }; },

  async merge(files, opts, prog){
    const out = await PDFLib.PDFDocument.create();
    for (let i=0;i<files.length;i++){
      const f = files[i]; prog.set(`${f.name} (${i+1}/${files.length})`, i/files.length);
      if (/^image\//.test(f.type)){
        const r = await Convert.imagesToPdf([f], { pageSize:'A4', margin:10 }, { set(){} });
        const d = await PDFLib.PDFDocument.load(await r[0].blob.arrayBuffer());
        (await out.copyPages(d, d.getPageIndices())).forEach(p => out.addPage(p));
      } else {
        const bytes = new Uint8Array(await f.arrayBuffer());
        const d = await Engine.libDoc(bytes, f._pw);
        const idx = f._range ? parseRanges(f._range, d.getPageCount()) : d.getPageIndices();
        (await out.copyPages(d, idx)).forEach(p => out.addPage(p));
      }
      await tick();
    }
    return [await this.out(out, opts.name || ('MASSAI_merged_'+files.length+'.pdf'))];
  },

  async split(doc, opts, prog){
    const src = await Engine.libDoc(doc.bytes, doc.password);
    const n = src.getPageCount(); let groups = [];
    if (opts.mode === 'every') groups = [...Array(n).keys()].map(i=>[i]);
    else if (opts.mode === 'everyn'){ const k = Math.max(1, +opts.n||2); for (let i=0;i<n;i+=k) groups.push([...Array(Math.min(k, n-i)).keys()].map(j=>i+j)); }
    else groups = parseRangeGroups(opts.ranges, n);
    if (!groups.length) throw new Error(t('o_rangetext'));
    const outs = [];
    for (let g=0; g<groups.length; g++){
      prog.set(`${g+1}/${groups.length}`, g/groups.length);
      const d = await PDFLib.PDFDocument.create();
      (await d.copyPages(src, groups[g])).forEach(p => d.addPage(p));
      const label = groups[g].length === 1 ? `${groups[g][0]+1}` : `${groups[g][0]+1}-${groups[g][groups[g].length-1]+1}`;
      outs.push(await this.out(d, `${baseName(doc.name)}_${LANG==='sw'?'kurasa':'pages'}_${label}.pdf`));
      await tick();
    }
    return outs;
  },

  /* invisible (searchable) text on a page using view-space items */
  drawInvisibleText(page, items, font, scaleView=1){
    const G = Geo.of(page);
    for (const it of items){
      const s = it.str.replace(/[\u0000-\u001F]/g,''); if (!s.trim()) continue;
      let size = it.size / scaleView;
      try{
        const w0 = font.widthOfTextAtSize(s, size); const target = it.w / scaleView;
        if (w0 > 0 && target > 0) size = clamp(size * target / w0, size*0.4, size*2.5);
        const p = G.pt(it.x/scaleView, it.base/scaleView);
        page.drawText(s, { x:p.x, y:p.y, size, font, opacity:0, rotate: G.deg });
      }catch(e){}
    }
  },

  async compress(doc, opts, prog){
    const orig = doc.bytes.length;
    const level = opts.level || 'med';
    // Step 1: lossless re-save (object streams, drop unused objects)
    prog.set('…', 0.05);
    const d0 = await Engine.libDoc(doc.bytes, doc.password);
    this.stamp(d0);
    let best = await d0.save({ useObjectStreams:true });
    if (level !== 'low'){
      const dpi = level === 'high' ? 96 : level === 'gray' ? 170 : 144, q = level === 'high' ? 0.5 : level === 'gray' ? 0.8 : 0.7;
      const nd = await PDFLib.PDFDocument.create(); const F = opts.keepText !== false ? await embedUnicodeFonts(nd) : null;
      for (let i=1;i<=doc.pdf.numPages;i++){
        prog.set(`${t('rendering')} ${i}/${doc.pdf.numPages}`, 0.1 + 0.85*(i-1)/doc.pdf.numPages);
        const page = await doc.pdf.getPage(i); const vp = page.getViewport({scale:1});
        const c = await Engine.render(page, dpi/72, null, { print:true });
        if (opts.gray){ const g = c.getContext('2d'); const id = g.getImageData(0,0,c.width,c.height); const dd = id.data; for (let k=0;k<dd.length;k+=4){ const v = dd[k]*.299+dd[k+1]*.587+dd[k+2]*.114; dd[k]=dd[k+1]=dd[k+2]=v; } g.putImageData(id,0,0); }
        const jpg = await nd.embedJpg(await canvasToBytes(c, 'image/jpeg', q)); c.width = c.height = 0;
        const p = nd.addPage([vp.width, vp.height]); p.drawImage(jpg, { x:0, y:0, width: vp.width, height: vp.height });
        if (F){ const { items } = await Engine.textItems(page); this.drawInvisibleText(p, items, F.regular); }
        await tick();
      }
      this.stamp(nd); nd.setTitle(baseName(doc.name));
      const r = await nd.save({ useObjectStreams:true });
      if (r.length < best.length || opts.gray) best = r;
    }
    if (best.length >= orig && !opts.gray) best = doc.bytes;
    const p = Math.max(0, Math.round((1 - best.length/orig)*100));
    return [{ name: baseName(doc.name)+'_compressed.pdf', blob: new Blob([best], {type:MIME.pdf}), pdf:true,
      note: t('compress_result').replace('{a}', fmtSize(orig)).replace('{b}', fmtSize(best.length)).replace('{p}', p) }];
  },

  async ocrPdf(doc, opts, prog){
    const d = await Engine.libDoc(doc.bytes, doc.password);
    const F = await embedUnicodeFonts(d);
    const pages = parseRanges(opts.pages, doc.pdf.numPages);
    let done = 0, txt = '';
    for (let k=0;k<pages.length;k++){
      const n = pages[k]+1; const page = await doc.pdf.getPage(n);
      prog.set(`${t('ocr_running')} ${n} (${k+1}/${pages.length})`, k/pages.length);
      const { items } = await Engine.textItems(page);
      const chars = items.reduce((a,i)=>a + i.str.replace(/\s/g,'').length, 0);
      if (chars > 20 && opts.ocr !== 'force') continue;
      const r = await Engine.ocrPage(page, opts.lang || 'eng+swa', (msg, p) => prog.set(msg || `${t('ocr_running')} ${n} — ${Math.round((p||0)*100)}%`, (k + (p||0))/pages.length));
      this.drawInvisibleText(d.getPage(pages[k]), r.items, F.regular);
      txt += r.text + '\n\f'; done++;
      await tick();
    }
    const res = [await this.out(d, baseName(doc.name)+'_OCR.pdf', { note: `${t('ocr_done_note')}: ${done} ${t('pages')}` })];
    if (opts.alsoTxt && txt) res.push({ name: baseName(doc.name)+'_OCR.txt', blob: new Blob(['\ufeff'+txt], {type:'text/plain;charset=utf-8'}) });
    return res;
  },

  async watermark(doc, opts, prog){
    const d = await Engine.libDoc(doc.bytes, doc.password);
    const F = await embedUnicodeFonts(d);
    const pages = parseRanges(opts.pages, d.getPageCount());
    let img = null;
    if (opts.image){ const b = new Uint8Array(await opts.image.arrayBuffer()); img = opts.image.type === 'image/png' ? await d.embedPng(b) : await d.embedJpg(b).catch(async()=>{ const u = URL.createObjectURL(opts.image); const im = await loadImage(u); const c = el('canvas',{width:im.naturalWidth,height:im.naturalHeight}); c.getContext('2d').drawImage(im,0,0); return d.embedPng(await canvasToBytes(c)); }); }
    const text = opts.text || 'MASSAI'; const size = +opts.size || 60; const color = pdfColor(opts.color || '#1EB53A'); const opacity = (+opts.opacity || 25)/100; const ang = +opts.rotation || 45;
    for (const i of pages){
      const p = d.getPage(i); const G = Geo.of(p);
      const put = (cx, cy) => {
        if (img){
          const w = G.W * 0.5, h = w * img.height / img.width; const a = (ang) * Math.PI/180;
          const ox = cx - (w/2*Math.cos(a) - h/2*Math.sin(a)), oy = cy - (w/2*Math.sin(a) + h/2*Math.cos(a));
          const o = G.pt(ox, G.H - oy);
          p.drawImage(img, { x:o.x, y:o.y, width:w, height:h, opacity, rotate: PDFLib.degrees(ang + G.rot) });
        } else {
          const w = F.bold.widthOfTextAtSize(text, size); const a = ang*Math.PI/180;
          // centre the text block on (cx, cy) in view-space with y up
          const ox = cx - (w/2*Math.cos(a) - size*0.35*Math.sin(a)), oy = cy - (w/2*Math.sin(a) + size*0.35*Math.cos(a));
          const o = G.pt(ox, G.H - oy);
          p.drawText(text, { x:o.x, y:o.y, size, font: F.bold, color, opacity, rotate: PDFLib.degrees(ang + G.rot) });
        }
      };
      if (opts.tiled){ const stepX = Math.max(160, size*6), stepY = Math.max(140, size*3.5); for (let y=stepY/2; y<G.H; y+=stepY) for (let x=stepX/2; x<G.W+stepX; x+=stepX) put(x, y); }
      else { const pos = opts.position || 'center'; const m = 60;
        const cx = /left/.test(pos) ? G.W*0.25 : /right/.test(pos) ? G.W*0.75 : G.W/2; const cy = /top/.test(pos) ? G.H - m - size : /bottom/.test(pos) ? m + size : G.H/2; put(cx, cy); }
    }
    return [await this.out(d, baseName(doc.name)+'_watermark.pdf')];
  },

  async pageNumbers(doc, opts, prog){
    const d = await Engine.libDoc(doc.bytes, doc.password);
    const F = await embedUnicodeFonts(d);
    const total = d.getPageCount(); const pages = parseRanges(opts.pages, total);
    const size = +opts.size || 11; const color = pdfColor(opts.color || '#000000'); const M = 28;
    const start = +opts.start || 1; const date = new Date().toLocaleDateString(LANG==='sw'?'sw-TZ':'en-GB');
    const fmt = (s, n) => String(s||'').replace(/\{n\}/g, n).replace(/\{N\}/g, total + start - 1).replace(/\{date\}/g, date);
    const styles = { n:'{n}', page:(LANG==='sw'?'Ukurasa {n}':'Page {n}'), pageof:(LANG==='sw'?'Ukurasa {n} kati ya {N}':'Page {n} of {N}'), dash:'- {n} -', slash:'{n} / {N}' };
    pages.forEach((i, k) => {
      const p = d.getPage(i); const G = Geo.of(p); const n = i + start;
      const put = (txt, pos) => {
        if (!txt) return;
        const w = F.regular.widthOfTextAtSize(txt, size);
        const vx = /left/.test(pos) ? M : /right/.test(pos) ? G.W - M - w : (G.W - w)/2;
        const vy = /top/.test(pos) ? M + size : G.H - M + size*0.2;
        const o = G.pt(vx, vy);
        p.drawText(txt, { x:o.x, y:o.y, size, font: F.regular, color, rotate: G.deg });
      };
      let npos = opts.position || 'bottom-center';
      if (opts.footer && npos === 'bottom-center') npos = 'bottom-right';
      if (opts.header && npos === 'top-center') npos = 'top-right';
      if (opts.style !== 'none') put(fmt(styles[opts.style || 'pageof'], n), npos);
      if (opts.header) put(fmt(opts.header, n), 'top-' + (opts.hAlign || 'center'));
      if (opts.footer) put(fmt(opts.footer, n), 'bottom-' + (opts.fAlign || 'left'));
    });
    return [await this.out(d, baseName(doc.name)+'_numbered.pdf')];
  },

  async protect(doc, opts){
    if (!opts.userpw) throw new Error(t('o_userpw') + '?');
    const d = await Engine.libDoc(doc.bytes, doc.password);
    this.stamp(d);
    d.encrypt({ userPassword: opts.userpw, ownerPassword: opts.ownerpw || (opts.userpw + '#MASSAI' + Date.now()),
      permissions: { printing: opts.allowPrint ? 'highResolution' : false, copying: !!opts.allowCopy, modifying: !!opts.allowEdit, annotating: !!opts.allowEdit, fillingForms: true, contentAccessibility: true, documentAssembly: !!opts.allowEdit } });
    const bytes = await d.save();
    return [{ name: baseName(doc.name)+'_protected.pdf', blob: new Blob([bytes], {type:MIME.pdf}), pdf:true }];
  },
  async unlock(doc, opts){
    let d;
    try{ d = await PDFLib.PDFDocument.load(doc.bytes, { password: opts.pw || doc.password || '' }); }
    catch(e){ throw new Error(t('password_wrong')); }
    return [await this.out(d, baseName(doc.name)+'_unlocked.pdf')];
  },
  async metadata(doc, opts){
    const d = await Engine.libDoc(doc.bytes, doc.password);
    d.setTitle(opts.title||''); d.setAuthor(opts.author||''); d.setSubject(opts.subject||''); d.setKeywords(String(opts.keywords||'').split(/[,;]/).map(s=>s.trim()).filter(Boolean));
    const bytes = await d.save({ useObjectStreams:true });
    return [{ name: baseName(doc.name)+'.pdf', blob: new Blob([bytes],{type:MIME.pdf}), pdf:true }];
  },
  async readMeta(doc){
    const d = await Engine.libDoc(doc.bytes, doc.password);
    return { title: d.getTitle()||'', author: d.getAuthor()||'', subject: d.getSubject()||'', keywords: d.getKeywords()||'' };
  },
  async rotate(doc, opts){
    const d = await Engine.libDoc(doc.bytes, doc.password);
    for (const i of parseRanges(opts.pages, d.getPageCount())){ const p = d.getPage(i); p.setRotation(PDFLib.degrees((p.getRotation().angle + (+opts.angle||90)) % 360)); }
    return [await this.out(d, baseName(doc.name)+'_rotated.pdf')];
  },
  async formFields(doc){
    const d = await Engine.libDoc(doc.bytes, doc.password);
    const form = d.getForm(); const out = [];
    for (const f of form.getFields()){
      const type = f.constructor.name; const name = f.getName();
      const rec = { name, type };
      try{
        if (f instanceof PDFLib.PDFTextField) { rec.kind = 'text'; rec.value = f.getText() || ''; rec.multi = f.isMultiline(); }
        else if (f instanceof PDFLib.PDFCheckBox) { rec.kind = 'check'; rec.value = f.isChecked(); }
        else if (f instanceof PDFLib.PDFRadioGroup) { rec.kind = 'radio'; rec.options = f.getOptions(); rec.value = f.getSelected() || ''; }
        else if (f instanceof PDFLib.PDFDropdown) { rec.kind = 'select'; rec.options = f.getOptions(); rec.value = (f.getSelected()||[])[0] || ''; }
        else if (f instanceof PDFLib.PDFOptionList) { rec.kind = 'select'; rec.options = f.getOptions(); rec.value = (f.getSelected()||[])[0] || ''; }
        else continue;
      }catch(e){ continue; }
      out.push(rec);
    }
    return out;
  },
  async fillForm(doc, opts){
    const d = await Engine.libDoc(doc.bytes, doc.password);
    const form = d.getForm(); const F = await embedUnicodeFonts(d);
    for (const [name, val] of Object.entries(opts.values || {})){
      try{
        const f = form.getField(name);
        if (f instanceof PDFLib.PDFTextField) f.setText(String(val));
        else if (f instanceof PDFLib.PDFCheckBox) val ? f.check() : f.uncheck();
        else if (f instanceof PDFLib.PDFRadioGroup) { if (val) f.select(val); }
        else if (f instanceof PDFLib.PDFDropdown || f instanceof PDFLib.PDFOptionList) { if (val) f.select(val); }
      }catch(e){ console.warn(name, e); }
    }
    try{ form.updateFieldAppearances(F.regular); }catch(e){ console.warn(e); }
    if (opts.flatten) form.flatten();
    return [await this.out(d, baseName(doc.name)+(opts.flatten?'_filled_flat.pdf':'_filled.pdf'))];
  },
  async flatten(doc){
    const d = await Engine.libDoc(doc.bytes, doc.password);
    try{ const F = await embedUnicodeFonts(d); d.getForm().updateFieldAppearances(F.regular); d.getForm().flatten(); }catch(e){ console.warn(e); }
    return [await this.out(d, baseName(doc.name)+'_flat.pdf')];
  },
  async grayscale(doc, opts, prog){ const r = await this.compress(doc, { level:'gray', gray:true, keepText:true }, prog); r[0].name = baseName(doc.name)+'_gray.pdf'; r[0].note = ''; return r; },
  async repair(doc, opts, prog){
    // rebuild by copying all pages into a fresh document
    const src = await Engine.libDoc(doc.bytes, doc.password);
    const d = await PDFLib.PDFDocument.create();
    (await d.copyPages(src, src.getPageIndices())).forEach(p => d.addPage(p));
    return [await this.out(d, baseName(doc.name)+'_repaired.pdf')];
  },
  async crop(doc, opts){
    const d = await Engine.libDoc(doc.bytes, doc.password); const mm = v => (+v||0)*72/25.4;
    for (const i of parseRanges(opts.pages, d.getPageCount())){ const p = d.getPage(i); const mb = p.getMediaBox();
      p.setCropBox(mb.x + mm(opts.l), mb.y + mm(opts.b), mb.width - mm(opts.l) - mm(opts.r), mb.height - mm(opts.t) - mm(opts.b)); }
    return [await this.out(d, baseName(doc.name)+'_cropped.pdf')];
  }
};
