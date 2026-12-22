/* MASSAI PROFESSIONAL CONVERTOR — converters (PDF → Office/images/text, files → PDF)
   © 2026 Edwin Brown Massai */
const Convert = {
  /* analyse selected pages with progress + OCR messages */
  async analyzeAll(doc, opts, prog){
    const pages = parseRanges(opts.pages, doc.pdf.numPages);
    const res = [];
    for (let k=0;k<pages.length;k++){
      const n = pages[k]+1;
      const pre = `${t('analyzing')} ${n} (${k+1}/${pages.length})`;
      prog.set(pre, k/pages.length);
      const a = await Engine.analyzePage(doc.pdf, n, { ...opts, onOcr: (msg, p) => prog.set(msg || `${t('ocr_running')} ${n} — ${Math.round((p||0)*100)}%`, (k + (p||0)*0.95)/pages.length) });
      a.pageNo = n; res.push(a);
      await tick();
    }
    return res;
  },
  async imgBytes(canvas){
    const big = canvas.width*canvas.height > 350000;
    // keep PNG when image has transparency
    let alpha = false;
    if (big){ try{ const d = canvas.getContext('2d').getImageData(0,0,Math.min(canvas.width,200),Math.min(canvas.height,200)).data; for (let i=3;i<d.length;i+=16) if (d[i]<250){ alpha=true; break; } }catch(e){} }
    if (big && !alpha) return { bytes: await canvasToBytes(canvas,'image/jpeg',0.9), type:'jpg', mime:'image/jpeg' };
    return { bytes: await canvasToBytes(canvas,'image/png'), type:'png', mime:'image/png' };
  },

  /* ================= PDF → WORD ================= */
  async toDocx(doc, opts, prog){
    const D = docx;
    const A = await this.analyzeAll(doc, opts, prog);
    prog.set(t('building'), 0.96);
    const sections = [];
    const tw = pt => Math.round(pt*20);
    const hex = c => (c||'#000000').replace('#','').toUpperCase();
    const runOf = (r, extra={}) => {
      const o = { bold: !!r.bold, italics: !!r.italic, size: Math.max(2, Math.round((r.size||11)*2)), font: r.font || 'Calibri', ...extra };
      if (opts.colors !== false && r.color && r.color !== '#000000') o.color = hex(r.color);
      const parts = String(r.text).split('\t');
      if (parts.length === 1) return [new D.TextRun({ ...o, text: r.text })];
      const kids = []; parts.forEach((p,i) => { if (i) kids.push(new D.Tab()); if (p) kids.push(p); });
      return [new D.TextRun({ ...o, children: kids })];
    };
    const AL = { center: D.AlignmentType.CENTER, right: D.AlignmentType.RIGHT, justify: D.AlignmentType.JUSTIFIED, left: D.AlignmentType.LEFT };
    const HL = { 1: D.HeadingLevel.HEADING_1, 2: D.HeadingLevel.HEADING_2, 3: D.HeadingLevel.HEADING_3 };

    if (opts.layout === 'exact'){
      for (const a of A){
        const boxes = []; for (const L of a.lines) for (const s of L.segs) boxes.push(s);
        const bgc = await Engine.renderKnockout(a.page, 2, boxes);
        const bg = await this.imgBytes(bgc);
        const bgRun = new D.ImageRun({ type: bg.type, data: bg.bytes, transformation:{ width: a.W*96/72, height: a.H*96/72 },
          floating:{ horizontalPosition:{ relative: D.HorizontalPositionRelativeFrom.PAGE, offset: 0 }, verticalPosition:{ relative: D.VerticalPositionRelativeFrom.PAGE, offset: 0 }, behindDocument:true, allowOverlap:true } });
        const kids = [];
        let prevBottom = 0;
        const lines = a.lines.filter(L => !L.rotated);
        for (let li=0; li<lines.length; li++){
          const L = lines[li];
          const top = Math.max(prevBottom, L.base - L.size*0.95); const hgt = Math.max(L.size*1.18, 4);
          const kidsR = []; const stops = [];
          L.segs.forEach((sg, si) => { if (si){ kidsR.push(new D.TextRun({ children:[new D.Tab()] })); stops.push({ type: D.TabStopType.LEFT, position: tw(sg.x0) }); } kidsR.push(...sg.runs.flatMap(r => runOf(r))); });
          if (!kids.length) kidsR.unshift(bgRun);
          kids.push(new D.Paragraph({ children: kidsR, tabStops: stops.length ? stops : undefined, indent:{ left: tw(L.segs[0].x0) },
            spacing:{ before: tw(Math.max(0, top - prevBottom)), after:0, line: tw(hgt), lineRule: D.LineRuleType.EXACT } }));
          prevBottom = top + hgt;
        }
        if (!kids.length) kids.push(new D.Paragraph({ children:[bgRun] }));
        sections.push({ properties:{ page:{ size:{ width: tw(a.W), height: tw(a.H) }, margin:{ top:0, right:0, bottom:0, left:0 } } }, children: kids });
        bgc.width = bgc.height = 0;
      }
    } else {
      for (let pi=0; pi<A.length; pi++){
        const a = A[pi]; const kids = [];
        const left = clamp(a.left, 18, 110), right = clamp(a.W - a.right, 18, 110);
        const top = clamp(a.blocks.length ? a.blocks[0].top - 4 : 56, 18, 110);
        const usable = a.W - left - right;
        for (let bi=0; bi<a.blocks.length; bi++){
          const b = a.blocks[bi], nx = a.blocks[bi+1];
          const after = nx ? clamp((nx.top - b.bottom), 0, 40) : 6;
          if (b.type === 'image'){
            const im = await this.imgBytes(b.img.canvas);
            let w = b.img.w, h = b.img.h; const s = Math.min(1, usable / w); w*=s; h*=s;
            const cx = (b.x0 + b.x1)/2;
            const al = Math.abs(cx - a.W/2) < a.W*0.08 ? D.AlignmentType.CENTER : (b.x0 > a.W/2 ? D.AlignmentType.RIGHT : D.AlignmentType.LEFT);
            kids.push(new D.Paragraph({ alignment: al, spacing:{ after: tw(after) }, indent: al === D.AlignmentType.LEFT ? { left: tw(Math.max(0, b.x0 - left)) } : undefined,
              children:[ new D.ImageRun({ type: im.type, data: im.bytes, transformation:{ width: Math.max(4, w*96/72), height: Math.max(4, h*96/72) } }) ] }));
          } else if (b.type === 'table'){
            const cw = b.cols.map((c,i) => tw(Math.max(18, b.bounds[i+1] - b.bounds[i])));
            const total = cw.reduce((x,y)=>x+y,0);
            const shade = c => { const r = c.runs.find(x => x.bg); if (!r || !opts.colors && opts.colors !== undefined) return undefined; const v = hexToRgb(r.bg); if (v.r > 0.97 && v.g > 0.97 && v.b > 0.97) return undefined; return { fill: hex(r.bg), type: D.ShadingType.CLEAR, color:'auto' }; };
            const rows = b.rows.map(r => new D.TableRow({ children: r.map((c,ci) => new D.TableCell({ width:{ size: cw[ci], type: D.WidthType.DXA }, shading: shade(c),
              margins:{ top:40, bottom:40, left:80, right:80 },
              children:[ new D.Paragraph({ spacing:{after:0}, children: c.runs.filter(x=>x.text!=null).flatMap(x => runOf({...x, size: x.size || b.size})) }) ] })) }));
            kids.push(new D.Table({ rows, width:{ size: total, type: D.WidthType.DXA }, columnWidths: cw, indent:{ size: tw(Math.max(0, b.x0 - left)), type: D.WidthType.DXA }, layout: D.TableLayoutType.FIXED }));
            kids.push(new D.Paragraph({ spacing:{after: tw(Math.min(after,12))}, children:[] }));
          } else {
            const line = clamp(Math.round((b.pitch / (b.size*1.17)) * 240), 200, 480);
            const p = { children: b.runs.flatMap(r => runOf(r)), alignment: AL[b.align] || D.AlignmentType.LEFT,
              spacing:{ after: tw(after), line, lineRule: D.LineRuleType.AUTO },
              indent: (b.indent > 3 || b.firstIndent > 3) ? { left: tw(b.indent), firstLine: b.firstIndent > 3 ? tw(b.firstIndent) : undefined } : undefined };
            if (b.type === 'heading' && HL[b.level]) p.heading = HL[b.level];
            kids.push(new D.Paragraph(p));
          }
        }
        if (!kids.length) kids.push(new D.Paragraph({ children:[] }));
        sections.push({ properties:{ page:{ size:{ width: tw(a.W), height: tw(a.H) }, margin:{ top: tw(top), right: tw(right), bottom: tw(36), left: tw(left) } } }, children: kids });
      }
    }
    const wd = new D.Document({ creator:'MASSAI PROFESSIONAL CONVERTOR', title: baseName(doc.name), description:'Converted by MASSAI PROFESSIONAL CONVERTOR — Edwin Brown Massai © 2026',
      styles:{ default:{ document:{ run:{ font:'Calibri', size:22 } } },
        paragraphStyles:[1,2,3].map(n => ({ id:'Heading'+n, name:'Heading '+n, basedOn:'Normal', next:'Normal', quickFormat:true, run:{ color:'000000' }, paragraph:{ spacing:{ before:0, after:0 } } })) },
      sections });
    const blob = await D.Packer.toBlob(wd);
    return [{ name: baseName(doc.name)+'.docx', blob, note: A.some(a=>a.ocrUsed) ? t('scanned_note') : t('text_layer_note') }];
  },

  /* ================= PDF → EXCEL ================= */
  async toXlsx(doc, opts, prog){
    const A = await this.analyzeAll(doc, {...opts, images:false}, prog);
    prog.set(t('building'), 0.96);
    const wb = XLSX.utils.book_new();
    const num = s => { const x = String(s).trim(); if (/^[-+]?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(x)) return parseFloat(x.replace(/,/g,'')); if (/^[-+]?\d+(\.\d+)?%$/.test(x)) return parseFloat(x)/100; return x; };
    const all = [];
    for (const a of A){
      const rows = [];
      for (const b of a.blocks){
        if (b.type === 'table'){ b.rows.forEach(r => rows.push(r.map(c => num(c.text)))); rows.push([]); }
        else if (!opts.tablesOnly && (b.type === 'para' || b.type === 'heading')){
          for (const L of b.lines) rows.push(L.segs.map(s => num(s.text)));
        }
      }
      while (rows.length && !rows[rows.length-1].length) rows.pop();
      if (opts.oneSheet){ if (all.length) all.push([]); all.push([`— ${t('page')} ${a.pageNo} —`]); all.push(...rows); }
      else {
        const ws = XLSX.utils.aoa_to_sheet(rows.length ? rows : [['']]);
        this._colWidths(ws, rows);
        XLSX.utils.book_append_sheet(wb, ws, (LANG==='sw'?'Ukurasa ':'Page ')+a.pageNo);
      }
    }
    if (opts.oneSheet){ const ws = XLSX.utils.aoa_to_sheet(all.length?all:[['']]); this._colWidths(ws, all); XLSX.utils.book_append_sheet(wb, ws, 'MASSAI'); }
    wb.Props = { Title: baseName(doc.name), Author: 'MASSAI PROFESSIONAL CONVERTOR', Company:'Edwin Brown Massai © 2026' };
    const out = XLSX.write(wb, { bookType:'xlsx', type:'array', compression:true });
    return [{ name: baseName(doc.name)+'.xlsx', blob: new Blob([out], {type: MIME.xlsx}) }];
  },
  _colWidths(ws, rows){
    const w = []; for (const r of rows) r.forEach((v,i) => { w[i] = Math.max(w[i]||6, Math.min(60, String(v??'').length+2)); });
    ws['!cols'] = w.map(x => ({ wch: x }));
  },

  /* ================= PDF → POWERPOINT ================= */
  async toPptx(doc, opts, prog){
    const A = await this.analyzeAll(doc, opts, prog);
    prog.set(t('building'), 0.9);
    const P = new PptxGenJS();
    const W = A[0].W, H = A[0].H;
    P.defineLayout({ name:'MPC', width: W/72, height: H/72 }); P.layout = 'MPC';
    P.author = 'MASSAI PROFESSIONAL CONVERTOR'; P.company = 'Edwin Brown Massai © 2026'; P.title = baseName(doc.name);
    const IN = v => v/72;
    for (let i=0;i<A.length;i++){
      const a = A[i]; prog.set(t('building')+` (${i+1}/${A.length})`, 0.9 + 0.08*i/A.length);
      const sx = W / a.W, sy = H / a.H;
      const s = P.addSlide();
      if (opts.bg !== false){
        const boxes = []; for (const L of a.lines) for (const sg of L.segs) boxes.push(sg);
        const c = await Engine.renderKnockout(a.page, 2, a.ocrUsed ? boxes : boxes);
        const url = c.toDataURL('image/jpeg', 0.9); c.width = c.height = 0;
        s.background = { data: url.replace(/^data:/,'') };
      } else {
        for (const im of a.images){ const url = im.canvas.toDataURL('image/png'); s.addImage({ data: url, x: IN(im.x*sx), y: IN(im.y*sy), w: IN(im.w*sx), h: IN(im.h*sy) }); }
      }
      const addRuns = (runs, box, align, pitch, size) => {
        const tr = runs.filter(r=>r.text).map(r => ({ text: r.text.replace(/\t/g,'    '), options:{ bold: !!r.bold, italic: !!r.italic, fontFace: r.font || 'Calibri', fontSize: Math.max(4, Math.round((r.size||size||11)*Math.min(sx,sy)*10)/10), color: (r.color||'#000000').replace('#','') } }));
        if (!tr.length) return;
        s.addText(tr, { x: IN(box.x0*sx), y: IN(box.top*sy), w: IN((box.x1-box.x0)*sx*1.06 + 6), h: IN((box.bottom-box.top)*sy + 2), margin: 0, valign:'top', align: align === 'justify' ? 'justify' : (align||'left'), fit:'none', wrap:true,
          lineSpacing: pitch ? Math.max(4, pitch*sy) : undefined, paraSpaceAfter:0, paraSpaceBefore:0 });
      };
      for (const b of a.blocks){
        if (b.type === 'para' || b.type === 'heading'){
          if (b.lines.length === 1 || b.align === 'left' || b.align === 'justify') addRuns(b.runs, { x0: b.x0, x1: b.x1, top: b.top, bottom: b.bottom }, b.align, b.lines.length>1 ? b.pitch : null, b.size);
          else for (const L of b.lines) for (const sg of L.segs) addRuns(sg.runs, sg, 'left', null, sg.size);
        } else if (b.type === 'table'){
          // keep exact positions of each cell line
          for (const r of b.rows) for (const c of r) {/* handled by lines below */}
        }
      }
      // tables: place each segment exactly
      const tableTops = a.blocks.filter(b=>b.type==='table');
      for (const tb of tableTops) for (const L of a.lines) if (L.base >= tb.top && L.base <= tb.bottom + 2) for (const sg of L.segs) addRuns(sg.runs, sg, 'left', null, sg.size);
      if (opts.notes !== false && a.ocrUsed) s.addNotes('OCR — MASSAI PROFESSIONAL CONVERTOR');
    }
    const blob = await P.write({ outputType:'blob', compression:true });
    return [{ name: baseName(doc.name)+'.pptx', blob }];
  },

  /* ================= PDF → IMAGES ================= */
  async toImages(doc, opts, prog){
    const pages = parseRanges(opts.pages, doc.pdf.numPages);
    const fmt = opts.format || 'jpg'; const mime = fmt === 'png' ? 'image/png' : fmt === 'webp' ? 'image/webp' : 'image/jpeg';
    const scale = (+opts.dpi || 150) / 72; const q = (+opts.quality || 90)/100;
    const out = []; const canv = [];
    for (let k=0;k<pages.length;k++){
      prog.set(`${t('rendering')} ${pages[k]+1} (${k+1}/${pages.length})`, k/pages.length);
      const page = await doc.pdf.getPage(pages[k]+1);
      let sc = scale; const vp = page.getViewport({scale:1}); const maxPx = 14000;
      if (vp.width*sc > maxPx || vp.height*sc > maxPx) sc = maxPx / Math.max(vp.width, vp.height);
      const c = await Engine.render(page, sc, null, { print:true });
      if (opts.long){ canv.push(c); continue; }
      const blob = await canvasToBlob(c, mime, q);
      out.push({ name: `${baseName(doc.name)}_${LANG==='sw'?'ukurasa':'page'}_${String(pages[k]+1).padStart(3,'0')}.${fmt}`, blob, thumb: c.toDataURL('image/jpeg', 0.5) });
      c.width = c.height = 0; await tick();
    }
    if (opts.long && canv.length){
      const w = Math.max(...canv.map(c=>c.width)); let h = canv.reduce((a,c)=>a+c.height,0);
      let s = 1; if (h > 30000) s = 30000/h;
      const big = document.createElement('canvas'); big.width = Math.round(w*s); big.height = Math.round(h*s);
      const g = big.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,big.width,big.height); let y=0;
      for (const c of canv){ g.drawImage(c, (big.width - c.width*s)/2, y, c.width*s, c.height*s); y += c.height*s; c.width=c.height=0; }
      out.push({ name: `${baseName(doc.name)}_${LANG==='sw'?'picha_ndefu':'long'}.${fmt}`, blob: await canvasToBlob(big, mime, q), thumb: big.toDataURL('image/jpeg',0.3) });
    }
    return out;
  },

  /* ================= EXTRACT EMBEDDED IMAGES ================= */
  async extractImages(doc, opts, prog){
    const pages = parseRanges(opts.pages, doc.pdf.numPages);
    const out = []; const seen = new Set();
    for (let k=0;k<pages.length;k++){
      prog.set(`${t('analyzing')} ${pages[k]+1} (${k+1}/${pages.length})`, k/pages.length);
      const page = await doc.pdf.getPage(pages[k]+1);
      const ims = await Engine.extractImages(page, { minSize: +opts.minSize || 40 });
      let j = 0;
      for (const im of ims){
        const key = im.width+'x'+im.height+':'+im.id;
        if (seen.has(key) && String(im.id).startsWith('g_')) continue; seen.add(key);
        j++;
        const fmt = opts.format === 'jpg' ? 'jpg' : 'png';
        const blob = await canvasToBlob(im.canvas, fmt==='jpg'?'image/jpeg':'image/png', 0.95);
        out.push({ name: `${baseName(doc.name)}_p${pages[k]+1}_${LANG==='sw'?'picha':'img'}${j}.${fmt}`, blob, thumb: im.canvas.toDataURL('image/jpeg',0.6), info: `${im.width}×${im.height}px` });
      }
      await tick();
    }
    return out;
  },

  /* ================= PDF → TEXT / HTML / RTF / CSV / MD ================= */
  async toText(doc, opts, prog){
    const A = await this.analyzeAll(doc, {...opts, images:false, colors:false}, prog);
    let txt = '';
    for (const a of A){
      if (opts.layout === 'exact'){
        const cw = a.body * 0.5;
        for (let i=0;i<a.lines.length;i++){
          const L = a.lines[i]; let s = '';
          if (i && (L.base - a.lines[i-1].base) > 2.2*a.body) s = '\n';
          let line = '';
          for (const sg of L.segs){ const col = Math.round((sg.x0 - a.left)/cw); if (line.length < col) line += ' '.repeat(col - line.length); else if (line) line += '  '; line += sg.text; }
          txt += s + line.replace(/\s+$/,'') + '\n';
        }
      } else {
        for (const b of a.blocks){
          if (b.type === 'table') txt += b.rows.map(r => r.map(c=>c.text).join('\t')).join('\n') + '\n\n';
          else txt += b.text.replace(/\t/g,'    ') + '\n\n';
        }
      }
      txt += A.length > 1 ? `\n\f` : '';
    }
    return [{ name: baseName(doc.name)+'.txt', blob: new Blob(['\ufeff'+txt.trim()+'\n'], {type:'text/plain;charset=utf-8'}) }];
  },
  async toHtml(doc, opts, prog){
    const A = await this.analyzeAll(doc, opts, prog);
    const runHtml = r => { let s = esc(r.text).replace(/\t/g,'&emsp;'); const st = [];
      if (r.color && r.color !== '#000000') st.push('color:'+r.color); if (r.size) st.push(`font-size:${(r.size).toFixed(1)}pt`); if (r.font) st.push(`font-family:'${r.font}'`);
      if (r.bold) s = '<b>'+s+'</b>'; if (r.italic) s = '<i>'+s+'</i>'; return st.length ? `<span style="${st.join(';')}">${s}</span>` : s; };
    let body = '';
    for (const a of A){
      body += `<section class="page" style="max-width:${Math.round(a.W*1.333)}px">\n`;
      for (const b of a.blocks){
        if (b.type === 'image'){ const im = await this.imgBytes(b.img.canvas); body += `<p style="text-align:center"><img src="data:${im.mime};base64,${bytesToB64(im.bytes)}" style="max-width:100%;width:${Math.round(b.img.w*1.333)}px"></p>\n`; }
        else if (b.type === 'table') body += '<table>' + b.rows.map(r => '<tr>' + r.map(c => '<td>' + c.runs.map(runHtml).join('') + '</td>').join('') + '</tr>').join('\n') + '</table>\n';
        else { const tag = b.type === 'heading' ? 'h'+Math.min(b.level,4) : 'p'; body += `<${tag} style="text-align:${b.align}${b.indent>3?';margin-left:'+Math.round(b.indent)+'pt':''}">${b.runs.map(runHtml).join('')}</${tag}>\n`; }
      }
      body += '</section>\n';
    }
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(baseName(doc.name))}</title>
<meta name="generator" content="MASSAI PROFESSIONAL CONVERTOR — Edwin Brown Massai © 2026">
<style>body{background:#eef2ef;font-family:Calibri,Arial,sans-serif;margin:0;padding:20px}.page{background:#fff;margin:0 auto 24px;padding:48px;box-shadow:0 2px 12px rgba(0,0,0,.15)}table{border-collapse:collapse;margin:10px 0;width:100%}td{border:1px solid #999;padding:4px 6px;vertical-align:top}h1,h2,h3,h4{margin:.6em 0 .3em}p{margin:0 0 .6em;line-height:1.35}</style></head><body>
${body}</body></html>`;
    return [{ name: baseName(doc.name)+'.html', blob: new Blob([html], {type:'text/html;charset=utf-8'}) }];
  },
  async toRtf(doc, opts, prog){
    const A = await this.analyzeAll(doc, {...opts, images:false}, prog);
    const fonts = ['Calibri']; const colors = ['#000000'];
    const fi = f => { f = f || 'Calibri'; let i = fonts.indexOf(f); if (i<0){ fonts.push(f); i = fonts.length-1; } return i; };
    const ci = c => { c = c || '#000000'; let i = colors.indexOf(c); if (i<0){ colors.push(c); i = colors.length-1; } return i+1; };
    const rtfEsc = s => String(s).replace(/[\\{}]/g, m=>'\\'+m).replace(/\t/g,'\\tab ').replace(/[^\x00-\x7f]/g, ch => { const c = ch.charCodeAt(0); return '\\u'+(c>32767?c-65536:c)+'?'; });
    const run = r => `{\\f${fi(r.font)}\\fs${Math.round((r.size||11)*2)}\\cf${ci(r.color)}${r.bold?'\\b':''}${r.italic?'\\i':''} ${rtfEsc(r.text)}}`;
    let body = '';
    A.forEach((a,ai) => {
      for (const b of a.blocks){
        if (b.type === 'table'){ for (const r of b.rows){ const cw = Math.floor(9000/r.length); body += '\\trowd\\trgaph80' + r.map((c,i)=>`\\clbrdrt\\brdrs\\clbrdrl\\brdrs\\clbrdrb\\brdrs\\clbrdrr\\brdrs\\cellx${cw*(i+1)}`).join('') + ' ' + r.map(c=>'\\pard\\intbl '+c.runs.map(run).join('')+'\\cell').join(' ') + '\\row\n'; } body += '\\pard\\par\n'; }
        else body += `\\pard${b.align==='center'?'\\qc':b.align==='right'?'\\qr':b.align==='justify'?'\\qj':''}\\sa120 ` + b.runs.map(run).join('') + '\\par\n';
      }
      if (ai < A.length-1) body += '\\page\n';
    });
    const rtf = `{\\rtf1\\ansi\\deff0{\\fonttbl${fonts.map((f,i)=>`{\\f${i} ${f};}`).join('')}}{\\colortbl;${colors.map(c=>{const x=hexToRgb(c);return `\\red${Math.round(x.r*255)}\\green${Math.round(x.g*255)}\\blue${Math.round(x.b*255)};`;}).join('')}}{\\info{\\author MASSAI PROFESSIONAL CONVERTOR}}\n${body}}`;
    return [{ name: baseName(doc.name)+'.rtf', blob: new Blob([rtf], {type:'application/rtf'}) }];
  },
  async toCsv(doc, opts, prog){
    const A = await this.analyzeAll(doc, {...opts, images:false, colors:false}, prog);
    const sep = opts.sep || ',';
    const q = v => { v = String(v ?? ''); return /["\n\r,;\t]/.test(v) ? '"'+v.replace(/"/g,'""')+'"' : v; };
    let out = '';
    for (const a of A) for (const b of a.blocks){
      if (b.type === 'table') out += b.rows.map(r => r.map(c=>q(c.text)).join(sep)).join('\r\n') + '\r\n\r\n';
      else if (!opts.tablesOnly) for (const L of b.lines||[]) out += L.segs.map(s=>q(s.text)).join(sep) + '\r\n';
    }
    return [{ name: baseName(doc.name)+'.csv', blob: new Blob(['\ufeff'+out], {type:'text/csv;charset=utf-8'}) }];
  },
  async toMarkdown(doc, opts, prog){
    const A = await this.analyzeAll(doc, {...opts, images:false, colors:false}, prog);
    let md = '';
    for (const a of A) for (const b of a.blocks){
      if (b.type === 'table'){ const r0 = b.rows[0]; md += '| ' + r0.map(c=>c.text.replace(/\|/g,'\\|')).join(' | ') + ' |\n|' + r0.map(()=>' --- |').join('') + '\n' + b.rows.slice(1).map(r=>'| '+r.map(c=>c.text.replace(/\|/g,'\\|')).join(' | ')+' |').join('\n') + '\n\n'; }
      else if (b.type === 'heading') md += '#'.repeat(Math.min(b.level,4)) + ' ' + b.text.trim() + '\n\n';
      else md += b.runs.map(r => { const s = r.text; if (!s.trim()) return s; return r.bold && r.italic ? `***${s.trim()}*** ` : r.bold ? `**${s.trim()}** ` : r.italic ? `*${s.trim()}* ` : s; }).join('').replace(/\t/g,'    ').trim() + '\n\n';
    }
    return [{ name: baseName(doc.name)+'.md', blob: new Blob([md], {type:'text/markdown;charset=utf-8'}) }];
  },

  /* ================= FILES → PDF ================= */
  async imagesToPdf(files, opts, prog){
    const doc = await PDFLib.PDFDocument.create();
    const mm = v => v*72/25.4; const M = mm(+opts.margin || 0);
    for (let i=0;i<files.length;i++){
      prog.set(`${files[i].name} (${i+1}/${files.length})`, i/files.length);
      const url = URL.createObjectURL(files[i]);
      let img; try{ img = await loadImage(url); }catch(e){ toast(files[i].name+': '+t('err'), 'err'); continue; }
      let bytes, embed; const type = files[i].type;
      if (type === 'image/jpeg'){ bytes = new Uint8Array(await files[i].arrayBuffer()); try{ embed = await doc.embedJpg(bytes); }catch(e){} }
      if (!embed && type === 'image/png'){ bytes = new Uint8Array(await files[i].arrayBuffer()); try{ embed = await doc.embedPng(bytes); }catch(e){} }
      if (!embed){ const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(img,0,0); embed = await doc.embedJpg(await canvasToBytes(c,'image/jpeg',0.93)); }
      URL.revokeObjectURL(url);
      const iw = embed.width*0.75, ih = embed.height*0.75;
      let pw, ph;
      if (opts.pageSize === 'fit'){ pw = iw + 2*M; ph = ih + 2*M; }
      else { [pw, ph] = PAGE_SIZES[opts.pageSize] || PAGE_SIZES.A4; const land = opts.orient === 'landscape' || (opts.orient !== 'portrait' && iw > ih); if (land && pw < ph) [pw, ph] = [ph, pw]; }
      const page = doc.addPage([pw, ph]);
      const s = Math.min((pw-2*M)/iw, (ph-2*M)/ih, opts.pageSize === 'fit' ? 1 : 99);
      const w = iw*s, h = ih*s;
      page.drawImage(embed, { x:(pw-w)/2, y:(ph-h)/2, width:w, height:h });
      await tick();
    }
    doc.setCreator('MASSAI PROFESSIONAL CONVERTOR — Edwin Brown Massai © 2026'); doc.setProducer('MASSAI PROFESSIONAL CONVERTOR');
    const name = files.length === 1 ? baseName(files[0].name)+'.pdf' : 'MASSAI_picha_'+files.length+'.pdf';
    return [{ name, blob: new Blob([await doc.save()], {type: MIME.pdf}), pdf:true }];
  },
  async officeToPdf(files, opts, prog){
    const out = [];
    for (let i=0;i<files.length;i++){
      const f = files[i]; const ext = extOf(f.name);
      prog.set(`${f.name} (${i+1}/${files.length})`, i/files.length);
      let blocks = [], landscape = opts.orient === 'landscape';
      if (ext === 'docx'){
        const r = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() }, { includeDefaultStyleMap:true });
        blocks = await Typeset.resolveImages(Typeset.htmlToBlocks(r.value));
      } else if (ext === 'html' || ext === 'htm'){
        blocks = await Typeset.resolveImages(Typeset.htmlToBlocks(await readAsText(f)));
      } else if (ext === 'txt' || ext === 'md' || ext === 'csv' && opts.csvAsText){
        const txt = await readAsText(f);
        blocks = txt.replace(/\r\n?/g,'\n').split(/\n/).map(l => ({ type:'p', runs:[{ text: l || ' ' }], tight:true }));
      } else if (['xlsx','xls','csv','ods','xlsm'].includes(ext)){
        const wb = XLSX.read(await f.arrayBuffer(), { type:'array', cellDates:true });
        let maxC = 0;
        wb.SheetNames.forEach((sn, si) => {
          const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header:1, raw:false, defval:'', blankrows:false });
          let nc = 0; rows.forEach(r => { for (let k=r.length-1;k>=0;k--) if (String(r[k]).trim()){ nc = Math.max(nc, k+1); break; } });
          if (!rows.length || !nc) return;
          maxC = Math.max(maxC, nc);
          if (si) blocks.push({ type:'pagebreak' });
          if (wb.SheetNames.length > 1) blocks.push({ type:'h', level:3, runs:[{ text: sn }] });
          blocks.push({ type:'table', rows: rows.map(r => Array.from({length:nc}, (_,k) => ({ runs:[{ text: String(r[k] ?? '') }], align: /^[-+]?[\d,.]+%?$/.test(String(r[k]??'').trim()) ? 'right' : null }))), head:false });
        });
        if (opts.orient !== 'portrait' && maxC > 6) landscape = true;
      } else if (ext === 'pptx'){
        out.push(await this.pptxToPdf(f, prog)); continue;
      } else { toast(f.name+': '+(LANG==='sw'?'aina hii haitumiki':'unsupported type'), 'err'); continue; }
      const bytes = await Typeset.run(blocks.filter(b=>b.type!=='skip'), { pageSize: PAGE_SIZES[opts.pageSize] || PAGE_SIZES.A4, landscape, margin: (+opts.margin||20)*72/25.4, title: baseName(f.name), onProgress: p => prog.set(null, (i + p)/files.length) });
      out.push({ name: baseName(f.name)+'.pdf', blob: new Blob([bytes], {type: MIME.pdf}), pdf:true });
    }
    return out;
  },

  /* PowerPoint (.pptx) → PDF : shapes, pictures, tables, text */
  async pptxToPdf(file, prog){
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const X = s => new DOMParser().parseFromString(s, 'application/xml');
    const read = async p => { const f = zip.file(p); return f ? await f.async('string') : null; };
    const relsOf = async p => { const dir = p.replace(/[^/]+$/,''), fn = p.replace(/^.*\//,''); const x = await read(dir+'_rels/'+fn+'.rels'); const m = {}; if (x) for (const r of X(x).getElementsByTagName('Relationship')) m[r.getAttribute('Id')] = { target: new URL(r.getAttribute('Target'), 'http://z/'+dir).pathname.slice(1), type: r.getAttribute('Type') }; return m; };
    const pres = X(await read('ppt/presentation.xml'));
    const sz = pres.getElementsByTagName('p:sldSz')[0];
    const EMU = 12700; const PW = (+sz.getAttribute('cx'))/EMU, PH = (+sz.getAttribute('cy'))/EMU;
    const prel = await relsOf('ppt/presentation.xml');
    const ids = Array.from(pres.getElementsByTagName('p:sldId')).map(n => prel[n.getAttribute('r:id')].target);
    const doc = await PDFLib.PDFDocument.create(); const F = await embedUnicodeFonts(doc); const wrap = Typeset.wrapper(F);
    const byTag = (n, tag) => n ? Array.from(n.getElementsByTagName(tag)) : [];
    const first = (n, tag) => n ? n.getElementsByTagName(tag)[0] : null;
    const kid = (n, tag) => n ? Array.from(n.children).find(c => c.tagName === tag) : null;
    const xfrmOf = n => { const x = first(n, 'a:xfrm'); if (!x) return null; const o = first(x,'a:off'), e = first(x,'a:ext'); if (!o || !e) return null; return { x:+o.getAttribute('x')/EMU, y:+o.getAttribute('y')/EMU, w:+e.getAttribute('cx')/EMU, h:+e.getAttribute('cy')/EMU }; };
    const colorOf = n => { if (!n) return null; const c = first(n,'a:srgbClr'); if (c) return '#'+c.getAttribute('val'); const s = first(n,'a:schemeClr'); if (s){ const v = s.getAttribute('val'); return ({bg1:'#FFFFFF',lt1:'#FFFFFF',tx1:'#000000',dk1:'#000000',accent1:'#4472C4',accent2:'#ED7D31',accent3:'#A5A5A5',accent4:'#FFC000',accent5:'#5B9BD5',accent6:'#70AD47',tx2:'#44546A',bg2:'#E7E6E6'})[v] || null; } return null; };
    const phKey = sp => { const ph = first(sp, 'p:ph'); if (!ph) return null; return { type: ph.getAttribute('type') || 'body', idx: ph.getAttribute('idx') }; };
    for (let si=0; si<ids.length; si++){
      prog.set(`${file.name}: slide ${si+1}/${ids.length}`, si/ids.length);
      const sp = ids[si]; const sx = X(await read(sp)); const rels = await relsOf(sp);
      const layoutPath = Object.values(rels).find(r => /slideLayout/.test(r.type))?.target;
      const lx = layoutPath ? X(await read(layoutPath)) : null;
      const lrels = layoutPath ? await relsOf(layoutPath) : {};
      const masterPath = Object.values(lrels).find(r => /slideMaster/.test(r.type))?.target;
      const mx = masterPath ? X(await read(masterPath)) : null;
      const findPh = (key) => { for (const d of [lx, mx]) { if (!d) continue; for (const s of byTag(d,'p:sp')){ const k = phKey(s); if (k && ((key.idx && k.idx === key.idx) || k.type === key.type)){ const xf = xfrmOf(s); if (xf) return { xf, sp:s }; } } } return null; };
      const page = doc.addPage([PW, PH]);
      const bgc = colorOf(first(first(sx,'p:bg'),'a:solidFill')) || colorOf(first(first(lx,'p:bg'),'a:solidFill')) || colorOf(first(first(mx,'p:bg'),'a:solidFill')) || '#FFFFFF';
      page.drawRectangle({ x:0, y:0, width:PW, height:PH, color: pdfColor(bgc) });
      const bgPic = first(first(sx,'p:bg'),'a:blip');
      if (bgPic){ const r = rels[bgPic.getAttribute('r:embed')]; if (r) await this._pptxPic(doc, zip, page, r.target, {x:0,y:0,w:PW,h:PH}, PH); }
      const walk = async (tree) => {
        for (const n of Array.from(tree.children)){
          if (n.tagName === 'p:grpSp'){ await walk(n); continue; }
          if (n.tagName === 'p:pic'){
            const xf = xfrmOf(n); const bl = first(n,'a:blip'); if (!xf || !bl) continue;
            const r = rels[bl.getAttribute('r:embed')]; if (r) await this._pptxPic(doc, zip, page, r.target, xf, PH);
            continue;
          }
          if (n.tagName === 'p:graphicFrame'){
            const tbl = first(n,'a:tbl'); const xf = xfrmOf(first(n,'p:xfrm') ? n : n) || (() => { const x = first(n,'p:xfrm'); if (!x) return null; const o = first(x,'a:off'), e = first(x,'a:ext'); return { x:+o.getAttribute('x')/EMU, y:+o.getAttribute('y')/EMU, w:+e.getAttribute('cx')/EMU, h:+e.getAttribute('cy')/EMU }; })();
            if (!tbl || !xf) continue;
            const cws = byTag(tbl,'a:gridCol').map(g => +g.getAttribute('w')/EMU);
            let yy = xf.y;
            for (const tr of byTag(tbl,'a:tr')){
              const rh = +tr.getAttribute('h')/EMU || 20; let xx = xf.x; let maxH = rh;
              const cells = byTag(tr,'a:tc');
              const laid = cells.map((tc,ci) => { const w = cws[ci] || xf.w/cells.length; const runs = this._pptxRuns(tc, 14); const lines = wrap(runs, w-8, 14); return { w, lines, fill: colorOf(kid(first(tc,'a:tcPr'),'a:solidFill')) }; });
              maxH = Math.max(rh, ...laid.map(l => l.lines.reduce((a,b)=>a+b.size*1.2,0)+8));
              for (const c of laid){
                if (c.fill) page.drawRectangle({ x:xx, y:PH-yy-maxH, width:c.w, height:maxH, color: pdfColor(c.fill) });
                page.drawRectangle({ x:xx, y:PH-yy-maxH, width:c.w, height:maxH, borderColor: PDFLib.rgb(.5,.5,.5), borderWidth:.6 });
                this._pptxDrawLines(page, c.lines, xx+4, yy+4, c.w-8, PH, 'l'); xx += c.w;
              }
              yy += maxH;
            }
            continue;
          }
          if (n.tagName === 'p:sp' || n.tagName === 'p:cxnSp'){
            let xf = xfrmOf(first(n,'p:spPr')); const key = phKey(n); let inh = null;
            if (!xf && key){ inh = findPh(key); if (inh) xf = inh.xf; }
            if (!xf) continue;
            const spPr = first(n,'p:spPr');
            const fill = colorOf(kid(spPr,'a:solidFill'));
            const geom = first(spPr,'a:prstGeom')?.getAttribute('prst') || 'rect';
            const ln = kid(spPr,'a:ln'); const lc = ln ? colorOf(kid(ln,'a:solidFill')) : null; const lw = ln && ln.getAttribute('w') ? +ln.getAttribute('w')/EMU : 1;
            if (n.tagName === 'p:cxnSp' || geom === 'line'){ if (lc) page.drawLine({ start:{x:xf.x, y:PH-xf.y}, end:{x:xf.x+xf.w, y:PH-xf.y-xf.h}, thickness: lw, color: pdfColor(lc) }); continue; }
            if (fill || lc){
              if (geom === 'ellipse') page.drawEllipse({ x: xf.x+xf.w/2, y: PH-xf.y-xf.h/2, xScale: xf.w/2, yScale: xf.h/2, color: fill ? pdfColor(fill) : undefined, borderColor: lc ? pdfColor(lc) : undefined, borderWidth: lc ? lw : 0 });
              else page.drawRectangle({ x:xf.x, y:PH-xf.y-xf.h, width:xf.w, height:xf.h, color: fill ? pdfColor(fill) : undefined, borderColor: lc ? pdfColor(lc) : undefined, borderWidth: lc ? lw : 0 });
            }
            const tx = first(n,'p:txBody'); if (!tx) continue;
            const defSize = key && /title|ctrTitle/.test(key.type) ? 36 : key && key.type === 'subTitle' ? 22 : 18;
            const paras = byTag(tx,'a:p');
            const bodyPr = first(tx,'a:bodyPr'); const anchor = bodyPr?.getAttribute('anchor') || (key && /title/i.test(key.type) ? 'ctr' : 't');
            const auto = first(bodyPr,'a:normAutofit'); const fscale = auto && auto.getAttribute('fontScale') ? +auto.getAttribute('fontScale')/100000 : 1;
            const laid = [];
            for (const p of paras){
              const runs = this._pptxRuns(p, defSize*fscale, true);
              const pPr = first(p,'a:pPr'); const algn = pPr?.getAttribute('algn') || (key && key.type==='ctrTitle' ? 'ctr' : 'l');
              const bu = pPr && first(pPr,'a:buChar'); const isBody = key && key.type === 'body' && !first(pPr,'a:buNone');
              if ((bu || isBody) && runs.length && runs.some(r=>r.text.trim())) runs.unshift({ ...runs[0], text: (bu ? bu.getAttribute('char') : '•') + ' ' });
              if (!runs.length) runs.push({ text:' ', size: defSize*fscale });
              laid.push({ lines: wrap(runs, Math.max(10, xf.w - 14), defSize*fscale), algn });
            }
            const totalH = laid.reduce((a,p)=>a + p.lines.reduce((x,l)=>x+l.size*1.2,0), 0);
            let yy = xf.y + 4; if (anchor === 'ctr') yy = xf.y + (xf.h - totalH)/2; else if (anchor === 'b') yy = xf.y + xf.h - totalH - 4;
            for (const p of laid) yy = this._pptxDrawLines(page, p.lines, xf.x + 7, yy, xf.w - 14, PH, p.algn);
          }
        }
      };
      const tree = first(sx,'p:spTree'); if (tree) await walk(tree);
      await tick();
    }
    doc.setCreator('MASSAI PROFESSIONAL CONVERTOR — Edwin Brown Massai © 2026'); doc.setTitle(baseName(file.name));
    return { name: baseName(file.name)+'.pdf', blob: new Blob([await doc.save()], {type:MIME.pdf}), pdf:true };
  },
  _pptxRuns(p, defSize, single){
    const runs = [];
    const nodes = single ? Array.from(p.children) : Array.from(p.getElementsByTagName('a:p')).flatMap((pp,i) => (i? [{tagName:'BR'}] : []).concat(Array.from(pp.children)));
    for (const r of nodes){
      if (r.tagName === 'BR' || r.tagName === 'a:br'){ runs.push({ text:'\n', size: defSize }); continue; }
      if (r.tagName !== 'a:r' && r.tagName !== 'a:fld') continue;
      const pr = r.getElementsByTagName('a:rPr')[0]; const tEl = r.getElementsByTagName('a:t')[0];
      const sz = pr && pr.getAttribute('sz') ? +pr.getAttribute('sz')/100 : defSize;
      const fillEl = pr && Array.from(pr.children).find(c=>c.tagName==='a:solidFill');
      const clr = fillEl && fillEl.getElementsByTagName('a:srgbClr')[0];
      runs.push({ text: tEl ? tEl.textContent : '', size: sz, bold: pr?.getAttribute('b') === '1', italic: pr?.getAttribute('i') === '1', underline: pr?.getAttribute('u') && pr.getAttribute('u') !== 'none', color: clr ? '#'+clr.getAttribute('val') : undefined });
    }
    return runs;
  },
  _pptxDrawLines(page, lines, x, y, width, PH, algn){
    for (const ln of lines){
      let dx = algn === 'ctr' ? (width - ln.w)/2 : algn === 'r' ? width - ln.w : 0; let cx = x + dx;
      for (const tk of ln.toks){ if (!tk.sp){ try{ page.drawText(tk.text, { x:cx, y: PH - (y + ln.size*0.98), size: tk.size, font: tk.f, color: tk.r.color ? pdfColor(tk.r.color) : PDFLib.rgb(0,0,0) }); }catch(e){} } cx += tk.w; }
      y += ln.size*1.2;
    }
    return y;
  },
  async _pptxPic(doc, zip, page, path, xf, PH){
    const f = zip.file(path); if (!f) return;
    const ext = extOf(path); let bytes = await f.async('uint8array'); let im;
    try{
      if (ext === 'png') im = await doc.embedPng(bytes);
      else if (ext === 'jpg' || ext === 'jpeg') im = await doc.embedJpg(bytes);
      else { const url = URL.createObjectURL(new Blob([bytes])); const img = await loadImage(url); URL.revokeObjectURL(url); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img,0,0); im = await doc.embedPng(await canvasToBytes(c)); }
      page.drawImage(im, { x: xf.x, y: PH - xf.y - xf.h, width: xf.w, height: xf.h });
    }catch(e){ console.warn('pptx pic', path, e); }
  }
};
