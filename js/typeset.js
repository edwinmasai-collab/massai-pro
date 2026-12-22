/* MASSAI PROFESSIONAL CONVERTOR — typesetter: structured blocks → real (selectable-text) PDF
   © 2026 Edwin Brown Massai */
const PAGE_SIZES = { A4:[595.28,841.89], A3:[841.89,1190.55], A5:[419.53,595.28], Letter:[612,792], Legal:[612,1008] };

const Typeset = {
  async run(blocks, o={}){
    const { PDFDocument, rgb } = PDFLib;
    const doc = await PDFDocument.create();
    const F = await embedUnicodeFonts(doc);
    let [PW, PH] = o.pageSize || PAGE_SIZES.A4;
    if (o.landscape && PW < PH) [PW, PH] = [PH, PW];
    const M = o.margin ?? 56, base = o.baseSize || 11;
    const maxW = PW - 2*M;
    let page = null, y = 0;
    const self = this;
    const newPage = () => { page = doc.addPage([PW, PH]); y = M; if (o.onPage) o.onPage(page, doc.getPageCount()); };
    const ensure = h => { if (!page || y + h > PH - M) newPage(); };
    const fontOf = r => F[r.bold && r.italic ? 'bolditalic' : r.bold ? 'bold' : r.italic ? 'italic' : 'regular'];
    const clean = s => String(s).replace(/\t/g,'    ').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u00AD\u200B-\u200F\uFEFF]/g,'');

    const wrap = Typeset.wrapper(F);
    function drawLines(lines, x, width, align, lh=1.32){
      lines.forEach((ln, i) => {
        const h = ln.size*lh; ensure(h);
        let dx = 0, extra = 0;
        const gaps = ln.toks.filter(t=>t.sp).length;
        if (align === 'center') dx = (width - ln.w)/2; else if (align === 'right') dx = width - ln.w;
        else if (align === 'justify' && !ln.forced && gaps) extra = (width - ln.w)/gaps;
        let cx = x + dx; const baseY = PH - (y + ln.size*1.02);
        for (const tk of ln.toks){
          if (tk.sp){ cx += tk.w + extra; continue; }
          const c = tk.r.color ? pdfColor(tk.r.color) : rgb(0,0,0);
          try{ page.drawText(tk.text, { x:cx, y:baseY, size:tk.size, font:tk.f, color:c }); }catch(e){ /* unsupported glyph */ }
          if (tk.r.underline) page.drawLine({ start:{x:cx, y:baseY-tk.size*0.12}, end:{x:cx+tk.w, y:baseY-tk.size*0.12}, thickness: Math.max(0.5, tk.size/18), color:c });
          if (tk.r.strike) page.drawLine({ start:{x:cx, y:baseY+tk.size*0.3}, end:{x:cx+tk.w, y:baseY+tk.size*0.3}, thickness: Math.max(0.5, tk.size/18), color:c });
          cx += tk.w;
        }
        y += h;
      });
    }
    newPage();
    let bi = 0;
    for (const b of blocks){
      if (o.onProgress && (bi++ % 20 === 0)) { o.onProgress(bi / blocks.length); await tick(); }
      if (b.type === 'pagebreak'){ newPage(); continue; }
      if (b.type === 'hr'){ ensure(12); page.drawLine({start:{x:M, y:PH-y-6}, end:{x:PW-M, y:PH-y-6}, thickness:0.8, color:rgb(.6,.6,.6)}); y += 12; continue; }
      if (b.type === 'h' || b.type === 'p'){
        const isH = b.type === 'h';
        const mult = isH ? ({1:2,2:1.6,3:1.35,4:1.15,5:1.05,6:1}[b.level] || 1.2) : 1;
        const size = (b.size || base) * mult;
        const runs = b.runs.map(r => ({ ...r, size: r.size ? r.size*(isH?mult:1) : size, bold: isH ? true : r.bold }));
        const indent = (b.indent || 0) + (b.list ? 18*(b.list.level||0) : 0);
        let x = M + indent, width = maxW - indent;
        if (isH) y += size*0.5;
        let lines;
        if (b.list){
          const marker = b.list.type === 'ol' ? (b.list.n + '.') : (['•','◦','▪'][(b.list.level||0)%3]);
          const mw = 16;
          lines = wrap(runs, width - mw, size);
          ensure(size*1.32);
          try{ page.drawText(marker, { x, y: PH - (y + size*1.02), size, font: F.regular, color: rgb(0,0,0) }); }catch(e){}
          drawLines(lines, x + mw, width - mw, b.align);
        } else {
          lines = wrap(runs, width, size);
          drawLines(lines, x, width, b.align);
        }
        y += isH ? size*0.35 : (b.tight ? size*0.1 : size*0.55);
        continue;
      }
      if (b.type === 'img'){
        try{
          const im = b.mime === 'image/png' ? await doc.embedPng(b.bytes) : await doc.embedJpg(b.bytes);
          let w = b.w || im.width*0.75, h = b.h || im.height*0.75;
          const s = Math.min(1, maxW / w, (PH - 2*M) / h); w *= s; h *= s;
          ensure(h + 6);
          const x = b.align === 'left' ? M : M + (maxW - w)/2;
          page.drawImage(im, { x, y: PH - y - h, width:w, height:h }); y += h + 8;
        }catch(e){ console.warn('img', e); }
        continue;
      }
      if (b.type === 'table'){
        const rows = b.rows.filter(r => r.length);
        if (!rows.length) continue;
        const nc = Math.max(...rows.map(r=>r.reduce((a,c)=>a+(c.colspan||1),0)));
        const ts = (b.size || base) * (nc > 6 ? Math.max(0.55, 6/nc) : 0.95);
        const pad = 3;
        // column widths from content
        const lens = Array(nc).fill(3);
        for (const r of rows){ let k=0; for (const c of r){ const txt = c.runs.map(x=>x.text).join(''); const L = Math.min(45, Math.max(...txt.split('\n').map(s=>s.length), 2)); if ((c.colspan||1)===1) lens[k] = Math.max(lens[k], L); k += c.colspan||1; } }
        const tot = lens.reduce((a,v)=>a+v,0); const cw = lens.map(v => v/tot*maxW);
        const drawRow = (r, isHead) => {
          let k = 0; const cells = [];
          for (const c of r){ const span = c.colspan||1; const w = cw.slice(k,k+span).reduce((a,v)=>a+v,0); cells.push({c, x: M + cw.slice(0,k).reduce((a,v)=>a+v,0), w, lines: wrap(c.runs.map(x=>({...x, size:ts, bold: x.bold || isHead || c.head})), w - 2*pad, ts)}); k += span; }
          const rh = Math.max(...cells.map(cl => cl.lines.reduce((a,l)=>a+l.size*1.25,0))) + 2*pad;
          if (y + rh > PH - M){ newPage(); if (b.head && !isHead && rows[0] !== r) drawRow(rows[0], true); }
          for (const cl of cells){
            if (isHead || cl.c.head) page.drawRectangle({ x: cl.x, y: PH - y - rh, width: cl.w, height: rh, color: rgb(0.88,0.96,0.9) });
            if (cl.c.fill) page.drawRectangle({ x: cl.x, y: PH - y - rh, width: cl.w, height: rh, color: pdfColor(cl.c.fill) });
            page.drawRectangle({ x: cl.x, y: PH - y - rh, width: cl.w, height: rh, borderColor: rgb(0.55,0.6,0.58), borderWidth: 0.6 });
            let yy = y + pad;
            for (const ln of cl.lines){
              let cx = cl.x + pad; if (cl.c.align === 'right') cx = cl.x + cl.w - pad - ln.w; else if (cl.c.align === 'center') cx = cl.x + (cl.w - ln.w)/2;
              for (const tk of ln.toks){ if (!tk.sp){ try{ page.drawText(tk.text, { x:cx, y: PH - (yy + ln.size*0.98), size: ln.size, font: tk.f, color: tk.r.color ? pdfColor(tk.r.color) : rgb(0,0,0) }); }catch(e){} } cx += tk.w; }
              yy += ln.size*1.25;
            }
          }
          y += rh;
        };
        y += 4;
        rows.forEach((r,i) => drawRow(r, b.head && i === 0));
        y += 10;
        continue;
      }
    }
    if (o.title) doc.setTitle(o.title);
    doc.setCreator('MASSAI PROFESSIONAL CONVERTOR — Edwin Brown Massai © 2026');
    doc.setProducer('MASSAI PROFESSIONAL CONVERTOR');
    return await doc.save();
  },

  wrapper(F){
    const fontOf = r => F[r.bold && r.italic ? 'bolditalic' : r.bold ? 'bold' : r.italic ? 'italic' : 'regular'];
    const clean = s => String(s).replace(/\t/g,'    ').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u00AD\u200B-\u200F\uFEFF]/g,'');
    return function wrap(runs, width, defSize){
      const toks = [];
      for (const r of runs){
        const size = r.size || defSize; const f = fontOf(r);
        const parts = clean(r.text).split(/(\n| +)/);
        for (const p of parts){
          if (p === '') continue;
          if (p === '\n'){ toks.push({br:true, size}); continue; }
          const isSp = /^ +$/.test(p);
          let w; try{ w = f.widthOfTextAtSize(p, size); }catch(e){ w = p.length*size*0.5; }
          toks.push({ text:p, sp:isSp, w, size, f, r });
        }
      }
      const lines = []; let cur = { toks:[], w:0, size:defSize };
      const push = (forced) => { while (cur.toks.length && cur.toks[cur.toks.length-1].sp) { cur.w -= cur.toks.pop().w; } cur.forced = forced; lines.push(cur); cur = { toks:[], w:0, size:defSize }; };
      for (const tk of toks){
        if (tk.br){ cur.size = Math.max(cur.size, tk.size); push(true); continue; }
        if (tk.sp && !cur.toks.length) continue;
        if (cur.w + tk.w > width && cur.toks.length && !tk.sp){ push(false); }
        if (tk.w > width && !tk.sp){ // hard-break very long word
          let s = tk.text; while (s.length){
            let n = s.length; while (n > 1 && tk.f.widthOfTextAtSize(s.slice(0,n), tk.size) > width - cur.w) n--;
            const part = s.slice(0,n); const pw = tk.f.widthOfTextAtSize(part, tk.size);
            cur.toks.push({...tk, text:part, w:pw}); cur.w += pw; cur.size = Math.max(cur.size, tk.size); s = s.slice(n); if (s.length) push(false);
          } continue;
        }
        cur.toks.push(tk); cur.w += tk.w; cur.size = Math.max(cur.size, tk.size);
      }
      if (cur.toks.length || !lines.length) push(true);
      return lines;
    }
  },

  /* HTML (e.g. from Word via mammoth) → blocks */
  htmlToBlocks(html){
    const dom = new DOMParser().parseFromString(html, 'text/html');
    const blocks = [];
    const blockTags = /^(P|DIV|H[1-6]|UL|OL|LI|TABLE|PRE|BLOCKQUOTE|HR|SECTION|ARTICLE|HEADER|FOOTER|MAIN|NAV|FIGURE|ASIDE|DL|DT|DD|ADDRESS|CENTER|BODY)$/;
    const styleOf = (node, st) => {
      const s = {...st}; const tg = node.tagName;
      if (/^(B|STRONG|TH)$/.test(tg)) s.bold = true;
      if (/^(I|EM|CITE|VAR)$/.test(tg)) s.italic = true;
      if (/^(U|INS)$/.test(tg)) s.underline = true;
      if (/^(S|STRIKE|DEL)$/.test(tg)) s.strike = true;
      if (tg === 'A' && node.getAttribute('href')) { s.color = '#0563c1'; s.underline = true; }
      if (/^(SUP|SUB|SMALL)$/.test(tg)) s.scale = 0.75;
      const css = node.getAttribute && node.getAttribute('style') || '';
      const cm = css.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i); if (cm) { const c = Typeset.cssColor(cm[1]); if (c) s.color = c; }
      if (/font-weight\s*:\s*(bold|[6-9]00)/i.test(css)) s.bold = true;
      if (/font-style\s*:\s*italic/i.test(css)) s.italic = true;
      if (/text-decoration[^;]*underline/i.test(css)) s.underline = true;
      const fs = css.match(/font-size\s*:\s*([\d.]+)(pt|px)/i); if (fs) s.size = +fs[1] * (fs[2]==='px'?0.75:1);
      return s;
    };
    const imgsPending = [];
    const inline = (node, st, out, pre) => {
      for (const ch of node.childNodes){
        if (ch.nodeType === 3){ let tx = ch.nodeValue; if (!pre) tx = tx.replace(/\s+/g,' '); if (tx) out.push({ text: tx, ...st, size: st.size ? st.size*(st.scale||1) : (st.scale ? 11*st.scale : undefined) }); }
        else if (ch.nodeType === 1){
          if (ch.tagName === 'BR') out.push({ text:'\n', ...st });
          else if (ch.tagName === 'IMG') imgsPending.push(ch);
          else if (/^(SCRIPT|STYLE|HEAD|TITLE|META)$/.test(ch.tagName)) continue;
          else if (blockTags.test(ch.tagName) && ch.tagName !== 'BODY'){ out.push({ text:'\n', ...st }); inline(ch, styleOf(ch, st), out, pre || ch.tagName==='PRE'); out.push({ text:'\n', ...st }); }
          else inline(ch, styleOf(ch, st), out, pre);
        }
      }
      return out;
    };
    const trimRuns = runs => {
      while (runs.length && !runs[0].text.trim() ) runs.shift();
      while (runs.length && !runs[runs.length-1].text.trim()) runs.pop();
      if (runs.length){ runs[0].text = runs[0].text.replace(/^[ \n]+/,''); runs[runs.length-1].text = runs[runs.length-1].text.replace(/[ \n]+$/,''); }
      // collapse duplicate newlines
      for (const r of runs) r.text = r.text.replace(/\n{3,}/g,'\n\n');
      return runs;
    };
    const alignOf = n => { const css = (n.getAttribute && (n.getAttribute('style')||'')) + ' ' + (n.getAttribute && (n.getAttribute('align')||'')); const m = css.match(/text-align\s*:\s*(\w+)/i) || css.match(/\b(center|right|justify)\b/i); return m ? m[1].toLowerCase() : (n.tagName==='CENTER' ? 'center' : 'left'); };
    const flushImgs = () => { while (imgsPending.length){ const im = imgsPending.shift(); const src = im.getAttribute('src')||''; if (src.startsWith('data:image/')){ blocks.push({ type:'imgsrc', src, w: +im.getAttribute('width')||0, h: +im.getAttribute('height')||0 }); } } };
    const walk = (node, st, ctx) => {
      for (const ch of node.childNodes){
        if (ch.nodeType === 3){ if (ch.nodeValue.trim()) blocks.push({ type:'p', runs: trimRuns([{ text: ch.nodeValue.replace(/\s+/g,' '), ...st }]) }); continue; }
        if (ch.nodeType !== 1) continue;
        const tg = ch.tagName;
        if (/^(SCRIPT|STYLE|HEAD|TITLE|META|LINK|NOSCRIPT)$/.test(tg)) continue;
        if (/^H[1-6]$/.test(tg)){ const r = trimRuns(inline(ch, styleOf(ch, st), [])); if (r.length) blocks.push({ type:'h', level:+tg[1], runs:r, align: alignOf(ch) }); flushImgs(); continue; }
        if (tg === 'HR'){ blocks.push({type:'hr'}); continue; }
        if (tg === 'IMG'){ imgsPending.push(ch); flushImgs(); continue; }
        if (tg === 'UL' || tg === 'OL'){
          let n = parseInt(ch.getAttribute('start')||'1',10);
          for (const li of ch.children){ if (li.tagName !== 'LI') continue;
            const sub = Array.from(li.children).filter(c => c.tagName==='UL'||c.tagName==='OL');
            const clone = li.cloneNode(true); clone.querySelectorAll('ul,ol').forEach(x=>x.remove());
            const r = trimRuns(inline(clone, styleOf(li, st), []));
            if (r.length) blocks.push({ type:'p', runs:r, list:{ type: tg==='OL'?'ol':'ul', n: n++, level: ctx.level||0 }, tight:true });
            flushImgs();
            for (const s of sub) walk({childNodes:[s]}, st, {...ctx, level:(ctx.level||0)+1});
          }
          continue;
        }
        if (tg === 'TABLE'){
          const rows = [];
          for (const tr of ch.querySelectorAll('tr')){
            if (tr.closest('table') !== ch) continue;
            const cells = [];
            for (const td of tr.children){ if (!/^(TD|TH)$/.test(td.tagName)) continue;
              cells.push({ runs: trimRuns(inline(td, styleOf(td, st), [])), colspan: Math.min(20, +td.getAttribute('colspan')||1), head: td.tagName==='TH', align: alignOf(td)==='left'?null:alignOf(td) }); }
            if (cells.length) rows.push(cells);
          }
          if (rows.length) blocks.push({ type:'table', rows, head: rows[0].every(c=>c.head) });
          flushImgs(); continue;
        }
        if (tg === 'PRE'){ const r = inline(ch, styleOf(ch, st), [], true); if (r.length) blocks.push({ type:'p', runs:r }); continue; }
        // container with block children → recurse; else paragraph
        const hasBlockKids = Array.from(ch.children).some(c => blockTags.test(c.tagName));
        if (hasBlockKids && /^(DIV|SECTION|ARTICLE|HEADER|FOOTER|MAIN|NAV|FIGURE|ASIDE|BODY|CENTER|BLOCKQUOTE|DL|DD|ADDRESS|LI|FORM)$/.test(tg)) { walk(ch, styleOf(ch, st), ctx); continue; }
        if (blockTags.test(tg) || tg === 'SPAN' || tg === 'A' || tg === 'B' || tg === 'STRONG' || tg === 'I' || tg === 'EM' || tg === 'FONT' || tg === 'LABEL'){
          const r = trimRuns(inline(ch, styleOf(ch, st), []));
          if (r.length) blocks.push({ type:'p', runs:r, align: alignOf(ch), indent: tg==='BLOCKQUOTE' ? 30 : 0 });
          else if (tg === 'P' && !imgsPending.length) blocks.push({ type:'p', runs:[{text:' '}] , tight:true});
          flushImgs(); continue;
        }
        walk(ch, styleOf(ch, st), ctx);
      }
    };
    walk(dom.body, {}, {});
    flushImgs();
    return blocks;
  },
  cssColor(v){
    v = String(v).trim();
    if (/^#[0-9a-f]{3,6}$/i.test(v)) return v;
    const m = v.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i); if (m) return rgbToHex(+m[1],+m[2],+m[3]);
    const named = { red:'#ff0000', blue:'#0000ff', green:'#008000', black:'#000000', white:'#ffffff', gray:'#808080', grey:'#808080', navy:'#000080', maroon:'#800000', orange:'#ffa500', purple:'#800080' };
    return named[v.toLowerCase()] || null;
  },
  /* resolve data: URL images to bytes (PNG/JPEG) */
  async resolveImages(blocks){
    for (const b of blocks){
      if (b.type !== 'imgsrc') continue;
      try{
        let mime = b.src.slice(5, b.src.indexOf(';'));
        let bytes = dataURLToBytes(b.src);
        const im = await loadImage(b.src);
        if (mime !== 'image/png' && mime !== 'image/jpeg'){
          const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im,0,0);
          bytes = await canvasToBytes(c, 'image/png'); mime = 'image/png';
        }
        b.type = 'img'; b.bytes = bytes; b.mime = mime;
        b.w = b.w ? b.w*0.75 : im.naturalWidth*0.75; b.h = b.h ? b.h*0.75 : im.naturalHeight*0.75;
      }catch(e){ b.type = 'skip'; }
    }
    return blocks;
  }
};
