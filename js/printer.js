/* MASSAI PROFESSIONAL CONVERTOR — Printer: own print preview + clean printing
   - Default paper A4 (portrait/landscape follows each page automatically)
   - Exact page boxes: no extra blank sheet at the end
   - Preview inside the app (works the same on PC .exe, browser and phone)
   - .exe prints through a real hidden window (system dialog gets a correct preview) */
const PAPER_MM = { A4:[210,297], A3:[297,420], A5:[148,210], Letter:[215.9,279.4], Legal:[215.9,355.6] };
const Printer = {
  prefs(){ try{ return Object.assign({paper:'A4', orient:'auto', margin:0, fit:'fit', dpi:150}, JSON.parse(localStorage.getItem('mpc_print')||'{}')); }catch(e){ return {paper:'A4', orient:'auto', margin:0, fit:'fit', dpi:150}; } },
  save(p){ try{ localStorage.setItem('mpc_print', JSON.stringify(p)); }catch(e){} },
  parseRange(str, n){
    str = (str||'').trim(); if (!str) return Array.from({length:n}, (_, i) => i+1);
    const out = [];
    for (const part of str.split(/[,;\s]+/)){
      const m = part.match(/^(\d+)(?:-(\d+))?$/); if (!m) continue;
      let a = +m[1], b = m[2] ? +m[2] : a; if (a > b) [a,b] = [b,a];
      for (let i = Math.max(1,a); i <= Math.min(n,b); i++) if (!out.includes(i)) out.push(i);
    }
    return out.length ? out : Array.from({length:n}, (_, i) => i+1);
  },
  /* opens the preview; pdf = pdf.js document */
  async open(pdf, name){
    if (!pdf){ toast(t('need_pdf'), 'warn'); return; }
    const P = this.prefs(), n = pdf.numPages;
    const sel = (k, opts) => { const s = el('select', {'data-k':k}, ...opts.map(([v,l]) => el('option', {value:v, selected: String(P[k])===String(v)}, l))); return s; };
    const paper = sel('paper', [['A4','A4 (210×297 mm)'],['A3','A3'],['A5','A5'],['Letter','Letter'],['Legal','Legal']]);
    const orient = sel('orient', [['auto', L({sw:'Otomatiki',en:'Automatic'})],['portrait', L({sw:'Wima',en:'Portrait'})],['landscape', L({sw:'Mlalo',en:'Landscape'})]]);
    const margin = sel('margin', [['0', L({sw:'Bila pambizo',en:'No margin'})],['5','5 mm'],['10','10 mm'],['15','15 mm']]);
    const fit = sel('fit', [['fit', L({sw:'Ingiza kwenye karatasi',en:'Fit to paper'})],['actual', L({sw:'Ukubwa halisi',en:'Actual size'})]]);
    const dpi = sel('dpi', [['100', L({sw:'Kawaida (haraka)',en:'Normal (fast)'})],['150', L({sw:'Nzuri',en:'Good'})],['220', L({sw:'Bora sana',en:'Best'})]]);
    const range = el('input', {type:'text', placeholder: L({sw:'Zote — au mfano 1-3, 5',en:'All — or e.g. 1-3, 5'})});
    const info = el('div', {class:'pp-info'});
    const sheets = el('div', {class:'pp-sheets'});
    const row = (lab, w) => el('label', {class:'pp-opt'}, el('span', {}, lab), w);
    const side = el('div', {class:'pp-side'},
      row(L({sw:'Karatasi',en:'Paper'}), paper), row(L({sw:'Mkao',en:'Orientation'}), orient),
      row(L({sw:'Pambizo',en:'Margin'}), margin), row(L({sw:'Ukubwa',en:'Scale'}), fit),
      row(L({sw:'Ubora',en:'Quality'}), dpi), row(L({sw:'Kurasa',en:'Pages'}), range), info);
    const body = el('div', {class:'pp-wrap'}, side, sheets);
    const cur = () => ({ paper:paper.value, orient:orient.value, margin:+margin.value, fit:fit.value, dpi:+dpi.value });
    let thumbs = {}, token = 0;
    const draw = async () => {
      const my = ++token, o = cur(), pages = this.parseRange(range.value, n);
      sheets.innerHTML = '';
      info.textContent = `${pages.length} ${L({sw:'karatasi',en:'sheet(s)'})} • ${o.paper}`;
      for (const i of pages){
        if (my !== token) return;
        const pg = await pdf.getPage(i), vp = pg.getViewport({scale:1});
        const [W, H] = this.sheetMM(o, vp.width, vp.height);
        const box = el('div', {class:'pp-sheet', style:{aspectRatio: `${W} / ${H}`, padding: `${o.margin / W * 100}%`}});
        const im = el('img', {alt: 'p'+i});
        if (o.fit === 'actual'){ im.style.width = Math.min(100, (vp.width*25.4/72) / (W - 2*o.margin) * 100) + '%'; im.style.maxHeight = 'none'; }
        box.append(im, el('small', {}, i + ' / ' + n));
        sheets.append(box);
        if (!thumbs[i]){ const c = await Engine.render(pg, 0.45, null, {print:true}); thumbs[i] = c.toDataURL('image/jpeg', 0.8); c.width = c.height = 0; }
        im.src = thumbs[i];
      }
    };
    [paper, orient, margin, fit].forEach(s => s.onchange = draw); range.oninput = () => { clearTimeout(this._rt); this._rt = setTimeout(draw, 350); };
    const go = await modal({ title: '🖨 ' + L({sw:'Hakiki kabla ya kuchapisha',en:'Print preview'}) + ' — ' + (name||''), body,
      onOpen: () => { $('#modal').classList.add('wide'); draw(); },
      buttons:[{label:t('cancel'), value:null}, {label:'🖨 ' + L({sw:'Chapisha',en:'Print'}), cls:'primary', value:() => ({ ...cur(), pages: this.parseRange(range.value, n) })}] });
    $('#modal').classList.remove('wide'); token++;
    if (!go) return;
    this.save({paper:go.paper, orient:go.orient, margin:go.margin, fit:go.fit, dpi:go.dpi});
    return this.print(pdf, name, go);
  },
  /* paper size (mm) for one PDF page, honouring orientation */
  sheetMM(o, pw, ph){
    let [W, H] = PAPER_MM[o.paper] || PAPER_MM.A4;
    const land = o.orient === 'landscape' || (o.orient === 'auto' && pw > ph);
    return land ? [H, W] : [W, H];
  },
  async print(pdf, name, o){
    Busy.show(t('printing'));
    try{
      const parts = [], sizes = new Set();
      let k = 0;
      for (const i of o.pages){
        Busy.set(`${t('rendering')} ${++k}/${o.pages.length}`, k / o.pages.length);
        const pg = await pdf.getPage(i), vp = pg.getViewport({scale:1});
        const [W, H] = this.sheetMM(o, vp.width, vp.height);
        const land = W > H; sizes.add(land ? 'L' : 'P');
        const c = await Engine.render(pg, o.dpi / 72, null, {print:true});
        const url = c.toDataURL('image/jpeg', 0.9); c.width = c.height = 0;
        const iw = (W - 2*o.margin), ih = (H - 2*o.margin) - 0.8;   // 0.8 mm safety: never spills onto a new sheet
        const imgStyle = o.fit === 'actual'
          ? `width:${Math.min(iw, vp.width*25.4/72).toFixed(2)}mm;height:auto;max-height:${ih.toFixed(2)}mm`
          : `max-width:${iw.toFixed(2)}mm;max-height:${ih.toFixed(2)}mm;width:auto;height:auto`;
        parts.push(`<div class="pg ${land?'L':'P'}" style="width:${W.toFixed(2)}mm;height:${(H-0.8).toFixed(2)}mm;padding:${o.margin}mm"><img src="${url}" style="${imgStyle}"></div>`);
        await tick();
      }
      const [pw, ph] = PAPER_MM[o.paper] || PAPER_MM.A4;
      const mm = v => v.toFixed(2) + 'mm';
      const css = `@page{size:${mm(pw)} ${mm(ph)};margin:0}
@page land{size:${mm(ph)} ${mm(pw)};margin:0}
html,body{margin:0;padding:0;background:#fff}
.pg{box-sizing:border-box;display:flex;align-items:center;justify-content:center;overflow:hidden;break-after:page;page-break-after:always;break-inside:avoid}
.pg.L{page:land}
.pg:last-child{break-after:auto;page-break-after:auto}
img{display:block}`;
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(name||'MASSAI PRINT')}</title><style>${css}</style></head><body>${parts.join('')}</body></html>`;
      Busy.hide();
      const N = window.massaiNative;
      if (N && N.printHtml){
        const r = await N.printHtml(html, { paper:o.paper, landscape: sizes.size === 1 && sizes.has('L'), margin:o.margin });
        if (r && r.error) toast(r.error, 'err', 7000);
        return;
      }
      /* browser / phone: a full-size off-screen frame (a 0×0 frame gives an empty preview) */
      const fr = el('iframe', {style:{position:'fixed', left:'-12000px', top:0, width:'210mm', height:'297mm', border:0, visibility:'hidden'}});
      document.body.append(fr);
      const w = fr.contentWindow; w.document.open(); w.document.write(html); w.document.close();
      await Promise.all(Array.from(w.document.images).map(im => im.decode ? im.decode().catch(()=>{}) : new Promise(r => im.complete ? r() : (im.onload = im.onerror = r))));
      await new Promise(r => setTimeout(r, 250));
      w.focus(); w.print();
      setTimeout(() => fr.remove(), 120000);
    }catch(e){ Busy.hide(); toast(e.message || String(e), 'err'); }
  }
};
