/* MASSAI PROFESSIONAL CONVERTOR — application shell, tool registry and runner
   © 2026 Edwin Brown Massai */
const OCR_LANGS = [['eng+swa','English + Kiswahili'],['eng','English'],['swa','Kiswahili']];
const O = {
  pages: () => ({ k:'pages', type:'text', label:'o_pages', ph:'1-3, 5' }),
  ocr: (def='auto') => ({ k:'ocr', type:'seg', label:'o_ocr', def, options:[['auto','o_ocr_auto'],['force','o_ocr_force'],['off','o_ocr_off']] }),
  lang: () => ({ k:'lang', type:'select', label:'o_lang', def:'eng+swa', options: OCR_LANGS, raw:true }),
};
const TOOLS = [
  // ---------- PDF → ----------
  { id:'pdf2word', g:'from', ic:'W', cls:'c-word', name:{sw:'PDF kwenda Word',en:'PDF to Word'}, desc:{sw:'DOCX inayoharirika, majedwali, picha na OCR',en:'Editable DOCX with tables, images & OCR'}, input:'pdf',
    opts:[O.pages(), { k:'layout', type:'seg', label:'o_layout', def:'flow', options:[['flow','o_flow'],['exact','o_exact']] }, O.ocr(), O.lang(), { k:'images', type:'check', label:'o_images', def:true }, { k:'colors', type:'check', label:'o_colors', def:true }],
    run: (d,o,p) => Convert.toDocx(d,o,p) },
  { id:'pdf2excel', g:'from', ic:'X', cls:'c-excel', name:{sw:'PDF kwenda Excel',en:'PDF to Excel'}, desc:{sw:'Majedwali kwenda XLSX, namba zinabaki namba',en:'Tables to XLSX, numbers stay numbers'}, input:'pdf',
    opts:[O.pages(), O.ocr(), O.lang(), { k:'tablesOnly', type:'check', label:'o_tables_only', def:false }, { k:'oneSheet', type:'check', label:'o_one_sheet', def:false }],
    run: (d,o,p) => Convert.toXlsx(d,o,p) },
  { id:'pdf2ppt', g:'from', ic:'P', cls:'c-ppt', name:{sw:'PDF kwenda PowerPoint',en:'PDF to PowerPoint'}, desc:{sw:'Kila ukurasa slaidi yenye maandishi yanayoharirika',en:'Each page a slide with editable text'}, input:'pdf',
    opts:[O.pages(), O.ocr(), O.lang(), { k:'bg', type:'check', label:'o_bg', def:true }],
    run: (d,o,p) => Convert.toPptx(d,o,p) },
  { id:'pdf2img', g:'from', ic:'JPG', cls:'c-img', name:{sw:'PDF kwenda Picha',en:'PDF to Images'}, desc:{sw:'JPG, PNG au WEBP kwa ubora wa juu',en:'JPG, PNG or WEBP in high quality'}, input:'pdf',
    opts:[O.pages(), { k:'format', type:'seg', label:'o_format', def:'jpg', options:[['jpg','JPG'],['png','PNG'],['webp','WEBP']], raw:true },
      { k:'dpi', type:'select', label:'o_dpi', def:'150', options:[['72','72'],['96','96'],['150','150'],['200','200'],['300','300'],['600','600']], raw:true },
      { k:'quality', type:'number', label:'o_quality', def:90, min:10, max:100 }, { k:'long', type:'check', label:{sw:'Unganisha kurasa zote kuwa picha moja ndefu',en:'Join all pages into one long image'}, def:false }],
    run: (d,o,p) => Convert.toImages(d,o,p) },
  { id:'extractimg', g:'from', ic:'🖼', cls:'c-blue', name:{sw:'Toa Picha Zilizomo',en:'Extract Images'}, desc:{sw:'Hifadhi picha zilizo ndani ya PDF kwenye simu/kompyuta',en:'Save the pictures inside a PDF to your storage'}, input:'pdf',
    opts:[O.pages(), { k:'minSize', type:'number', label:'o_minsize', def:40, min:1, max:2000 }, { k:'format', type:'seg', label:'o_format', def:'png', options:[['png','PNG'],['jpg','JPG']], raw:true }],
    run: (d,o,p) => Convert.extractImages(d,o,p) },
  { id:'pdf2txt', g:'from', ic:'TXT', cls:'c-black', name:{sw:'PDF kwenda Maandishi',en:'PDF to Text'}, desc:{sw:'TXT safi; OCR kwa PDF zilizoskaniwa',en:'Clean TXT; OCR for scanned PDFs'}, input:'pdf',
    opts:[O.pages(), { k:'layout', type:'seg', label:'o_layout', def:'flow', options:[['flow',{sw:'Aya',en:'Paragraphs'}],['exact',{sw:'Mpangilio wa ukurasa',en:'Keep page layout'}]] }, O.ocr(), O.lang()],
    run: (d,o,p) => Convert.toText(d,o,p) },
  { id:'pdf2html', g:'from', ic:'</>', cls:'c-green', name:{sw:'PDF kwenda HTML',en:'PDF to HTML'}, desc:{sw:'Ukurasa wa wavuti wenye picha na majedwali',en:'Web page with images and tables'}, input:'pdf',
    opts:[O.pages(), O.ocr(), O.lang(), { k:'images', type:'check', label:'o_images', def:true }], run: (d,o,p) => Convert.toHtml(d,o,p) },
  { id:'pdf2rtf', g:'from', ic:'RTF', cls:'c-word', name:{sw:'PDF kwenda RTF',en:'PDF to RTF'}, desc:{sw:'Hufunguka kwenye WordPad na Word',en:'Opens in WordPad and Word'}, input:'pdf', opts:[O.pages(), O.ocr(), O.lang()], run: (d,o,p) => Convert.toRtf(d,o,p) },
  { id:'pdf2csv', g:'from', ic:'CSV', cls:'c-excel', name:{sw:'PDF kwenda CSV',en:'PDF to CSV'}, desc:{sw:'Data ya majedwali kwa programu yoyote',en:'Table data for any program'}, input:'pdf',
    opts:[O.pages(), O.ocr(), O.lang(), { k:'sep', type:'seg', label:'o_separator', def:',', options:[[',','Comma ,'],[';','Semicolon ;'],['\t','Tab']], raw:true }, { k:'tablesOnly', type:'check', label:'o_tables_only', def:false }], run: (d,o,p) => Convert.toCsv(d,o,p) },
  { id:'pdf2md', g:'from', ic:'MD', cls:'c-black', name:{sw:'PDF kwenda Markdown',en:'PDF to Markdown'}, desc:{sw:'Vichwa, aya na majedwali kwa Markdown',en:'Headings, paragraphs and tables as Markdown'}, input:'pdf', opts:[O.pages(), O.ocr(), O.lang()], run: (d,o,p) => Convert.toMarkdown(d,o,p) },
  // ---------- → PDF ----------
  { id:'img2pdf', g:'to', ic:'IMG', cls:'c-img', name:{sw:'Picha kwenda PDF',en:'Images to PDF'}, desc:{sw:'JPG, PNG, WEBP, GIF, BMP kuwa PDF moja',en:'JPG, PNG, WEBP, GIF, BMP into one PDF'}, input:'images', multiple:true, accept:'image/*',
    opts:[{ k:'pageSize', type:'select', label:'o_pagesize', def:'A4', options:[['fit','o_fit'],['A4','A4'],['Letter','Letter'],['A3','A3'],['A5','A5'],['Legal','Legal']] },
      { k:'orient', type:'seg', label:'o_orient', def:'auto', options:[['auto','o_auto'],['portrait','o_portrait'],['landscape','o_landscape']] }, { k:'margin', type:'number', label:'o_margin', def:10, min:0, max:60 }],
    run: (f,o,p) => Convert.imagesToPdf(f,o,p) },
  { id:'word2pdf', g:'to', ic:'W', cls:'c-word', name:{sw:'Word kwenda PDF',en:'Word to PDF'}, desc:{sw:'DOCX kuwa PDF yenye maandishi halisi',en:'DOCX to PDF with real text'}, input:'files', multiple:true, accept:'.docx',
    opts:[{ k:'pageSize', type:'select', label:'o_pagesize', def:'A4', options:[['A4','A4'],['Letter','Letter'],['A5','A5'],['Legal','Legal']] }, { k:'margin', type:'number', label:'o_margin', def:22, min:5, max:50 }],
    run: (f,o,p) => Convert.officeToPdf(f,o,p) },
  { id:'excel2pdf', g:'to', ic:'X', cls:'c-excel', name:{sw:'Excel kwenda PDF',en:'Excel to PDF'}, desc:{sw:'XLSX, XLS, ODS, CSV kuwa majedwali ya PDF',en:'XLSX, XLS, ODS, CSV into PDF tables'}, input:'files', multiple:true, accept:'.xlsx,.xls,.xlsm,.ods,.csv',
    opts:[{ k:'pageSize', type:'select', label:'o_pagesize', def:'A4', options:[['A4','A4'],['A3','A3'],['Letter','Letter']] }, { k:'orient', type:'seg', label:'o_orient', def:'auto', options:[['auto','o_auto'],['portrait','o_portrait'],['landscape','o_landscape']] }, { k:'margin', type:'number', label:'o_margin', def:12, min:5, max:40 }],
    run: (f,o,p) => Convert.officeToPdf(f,o,p) },
  { id:'ppt2pdf', g:'to', ic:'P', cls:'c-ppt', name:{sw:'PowerPoint kwenda PDF',en:'PowerPoint to PDF'}, desc:{sw:'PPTX: maandishi, picha, maumbo na majedwali',en:'PPTX: text, pictures, shapes and tables'}, input:'files', multiple:true, accept:'.pptx', opts:[], run: (f,o,p) => Convert.officeToPdf(f,o,p) },
  { id:'txt2pdf', g:'to', ic:'TXT', cls:'c-black', name:{sw:'Maandishi/HTML kwenda PDF',en:'Text/HTML to PDF'}, desc:{sw:'TXT, MD, HTML kuwa PDF',en:'TXT, MD, HTML into PDF'}, input:'files', multiple:true, accept:'.txt,.md,.html,.htm',
    opts:[{ k:'pageSize', type:'select', label:'o_pagesize', def:'A4', options:[['A4','A4'],['Letter','Letter'],['A5','A5']] }, { k:'margin', type:'number', label:'o_margin', def:20, min:5, max:50 }], run: (f,o,p) => Convert.officeToPdf(f,o,p) },
  { id:'any2pdf', g:'to', ic:'ALL', cls:'c-green', name:{sw:'Faili Lolote kwenda PDF',en:'Any File to PDF'}, desc:{sw:'Word, Excel, PowerPoint, picha, TXT, HTML kwa pamoja',en:'Word, Excel, PowerPoint, images, TXT, HTML at once'}, input:'files', multiple:true, accept:'.docx,.xlsx,.xls,.ods,.csv,.pptx,.txt,.md,.html,.htm,image/*',
    opts:[{ k:'pageSize', type:'select', label:'o_pagesize', def:'A4', options:[['A4','A4'],['Letter','Letter'],['A3','A3']] }, { k:'margin', type:'number', label:'o_margin', def:18, min:5, max:50 }, { k:'mergeAll', type:'check', label:{sw:'Unganisha yote kuwa PDF moja',en:'Merge all into one PDF'}, def:false }],
    run: async (f,o,p) => { const imgs = f.filter(x=>/^image\//.test(x.type)), rest = f.filter(x=>!/^image\//.test(x.type));
      let out = rest.length ? await Convert.officeToPdf(rest,o,p) : []; if (imgs.length) out = out.concat(await Convert.imagesToPdf(imgs, {pageSize:o.pageSize, margin:10}, p));
      if (o.mergeAll && out.length > 1){ const files = out.map(r => new File([r.blob], r.name, {type:MIME.pdf})); return Tools.merge(files, {name:'MASSAI_all.pdf'}, p); } return out; } },
  // ---------- tools ----------
  { id:'scan', g:'tools', ic:'📷', cls:'c-green', name:{sw:'Scanner ya Nyaraka',en:'Document Scanner'}, desc:{sw:'Piga picha karatasi → PDF safi, kingo zinanyooshwa, OCR',en:'Photo of paper → clean PDF, auto edges, OCR'}, go:'scan' },
  { id:'transcribe', g:'tools', ic:'🎙', cls:'c-green', name:{sw:'Transcriber (Sauti → Maandishi)',en:'Transcriber (Speech → Text)'}, desc:{sw:'Faili la sauti/video au rekodi → Word/PDF; AI ndani ya kifaa',en:'Audio/video file or recording → Word/PDF; on-device AI'}, go:'tx' },
  { id:'translate', g:'tools', ic:'🌍', cls:'c-blue', name:{sw:'Mtafsiri (Kiswahili ↔ Lugha)',en:'Translator (Swahili ↔ Languages)'}, desc:{sw:'Online ubora wa juu au offline; maandishi, PDF, Word',en:'High-quality online or offline; text, PDF, Word'}, go:'tr' },
  { id:'img2txt', g:'from', ic:'OCR', cls:'c-green', name:{sw:'Picha kwenda Maandishi (OCR)',en:'Image to Text (OCR)'}, desc:{sw:'Toa maandishi kwenye picha/screenshot → Word, TXT',en:'Extract text from photos/screenshots → Word, TXT'}, input:'images', multiple:true, accept:'image/*',
    opts:[O.lang(), { k:'out', type:'seg', label:'o_format', def:'docx', options:[['docx','Word'],['txt','TXT'],['pdf','PDF']], raw:true }, { k:'join', type:'check', label:{sw:'Unganisha picha zote kuwa faili moja',en:'Combine all images into one file'}, def:true }],
    run: async (files, o, prog) => {
      const res = []; const parts = [];
      for (let i=0;i<files.length;i++){
        prog.set(`OCR ${i+1}/${files.length}: ${files[i].name}`, i/files.length);
        const url = URL.createObjectURL(files[i]); const im = await loadImage(url); URL.revokeObjectURL(url);
        let c = el('canvas', {width: im.naturalWidth, height: im.naturalHeight}); c.getContext('2d').drawImage(im, 0, 0);
        let sc = 1; const W = Math.max(c.width, c.height); if (W < 1600){ sc = 1600 / W; const c2 = el('canvas', {width: Math.round(c.width*sc), height: Math.round(c.height*sc)}); const g = c2.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, c2.width, c2.height); c = c2; }
        const r = await Engine.ocrImage(c, sc, o.lang || 'eng+swa', (m, f) => prog.set(null, (i + (f||0)) / files.length));
        const text = r.text.replace(/\n{3,}/g, '\n\n').trim(); parts.push({ name: files[i].name, text });
      }
      const make = async (title, text, base) => {
        const paras = DocOut.parse(text.replace(/([^\n])\n(?!\n)/g, '$1 '));
        if (o.out === 'txt') return { name: base + '.txt', blob: new Blob(['\ufeff' + text], {type:'text/plain;charset=utf-8'}) };
        if (o.out === 'pdf') return { name: base + '.pdf', blob: await DocOut.pdf(title, paras), pdf:true };
        return { name: base + '.docx', blob: await DocOut.docx(title, paras) };
      };
      if (o.join !== false || files.length === 1){ const text = parts.map(p => (files.length > 1 ? '# ' + p.name + '\n\n' : '') + p.text).join('\n\n'); res.push(await make(LANG==='sw'?'Maandishi kutoka kwenye picha':'Text from images', text, files.length === 1 ? baseName(files[0].name) + '_maandishi' : 'MASSAI_OCR_' + files.length)); }
      else for (const p of parts) res.push(await make(p.name, p.text, baseName(p.name) + '_maandishi'));
      return res;
    } },
  { id:'read', g:'tools', ic:'📖', cls:'c-blue', name:{sw:'Soma PDF (Reader)',en:'Read PDF (Reader)'}, desc:{sw:'Msomaji kamili: yaliyomo, alamisho, utafutaji, usiku, kusoma kwa sauti',en:'Full reader: contents, bookmarks, search, night mode, read aloud'}, go:'reader' },
  { id:'edit', g:'tools', ic:'✎', cls:'c-green', name:{sw:'Hariri PDF',en:'Edit PDF'}, desc:{sw:'Badilisha maandishi, ongeza picha, maumbo, angazia',en:'Change text, add images, shapes, highlight'}, go:'editor' },
  { id:'organize', g:'tools', ic:'▦', cls:'c-blue', name:{sw:'Panga Kurasa',en:'Organize Pages'}, desc:{sw:'Panga, zungusha, futa, ongeza au toa kurasa',en:'Reorder, rotate, delete, insert or extract'}, go:'organize' },
  { id:'merge', g:'tools', ic:'⊕', cls:'c-green', name:{sw:'Unganisha PDF',en:'Merge PDF'}, desc:{sw:'PDF nyingi (na picha) kuwa moja',en:'Many PDFs (and images) into one'}, input:'pdfs', multiple:true, accept:'application/pdf,.pdf,image/*', sortable:true,
    opts:[{ k:'name', type:'text', label:{sw:'Jina la faili jipya',en:'New file name'}, def:'MASSAI_merged.pdf' }], run: (f,o,p) => Tools.merge(f,o,p) },
  { id:'split', g:'tools', ic:'✂', cls:'c-yellow', name:{sw:'Gawanya PDF',en:'Split PDF'}, desc:{sw:'Kila ukurasa, kila N, au masafa maalum',en:'Every page, every N, or custom ranges'}, input:'pdf',
    opts:[{ k:'mode', type:'seg', label:'o_mode', def:'every', options:[['every','o_every'],['everyn','o_everyn'],['ranges','o_ranges']] }, { k:'n', type:'number', label:'o_n', def:2, min:1, max:999 }, { k:'ranges', type:'text', label:'o_rangetext', ph:'1-3, 4-6, 7' }],
    run: (d,o,p) => Tools.split(d,o,p) },
  { id:'compress', g:'tools', ic:'⇲', cls:'c-black', name:{sw:'Bana PDF',en:'Compress PDF'}, desc:{sw:'Punguza ukubwa wa faili',en:'Reduce file size'}, input:'pdf',
    opts:[{ k:'level', type:'seg', label:'o_level', def:'med', options:[['low','o_low'],['med','o_med'],['high','o_high']] }, { k:'keepText', type:'check', label:'o_keepsearch', def:true }, { k:'gray', type:'check', label:{sw:'Rangi nyeusi na nyeupe',en:'Black & white'}, def:false }],
    run: (d,o,p) => Tools.compress(d,o,p) },
  { id:'ocr', g:'tools', ic:'OCR', cls:'c-blue', name:{sw:'OCR — PDF Inayotafutika',en:'OCR — Searchable PDF'}, desc:{sw:'Soma maandishi kwenye picha/skani, yanakiliwe na kutafutwa',en:'Read text in scans/images so it can be copied & searched'}, input:'pdf',
    opts:[O.pages(), O.lang(), { k:'ocr', type:'seg', label:'o_ocr', def:'auto', options:[['auto','o_ocr_auto'],['force','o_ocr_force']] }, { k:'alsoTxt', type:'check', label:{sw:'Toa pia faili la maandishi (TXT)',en:'Also give a text file (TXT)'}, def:true }],
    run: (d,o,p) => Tools.ocrPdf(d,o,p) },
  { id:'watermark', g:'tools', ic:'WM', cls:'c-green', name:{sw:'Watermark',en:'Watermark'}, desc:{sw:'Weka maandishi au picha juu ya kurasa',en:'Stamp text or an image over pages'}, input:'pdf',
    opts:[{ k:'text', type:'text', label:'o_text', def:'MWAMAGEMBE SEC' }, { k:'image', type:'file', label:'o_wm_image', accept:'image/png,image/jpeg' }, O.pages(), { k:'size', type:'number', label:'o_size', def:54, min:6, max:300 },
      { k:'color', type:'color', label:'o_color', def:'#1EB53A' }, { k:'opacity', type:'number', label:'o_opacity', def:25, min:3, max:100 }, { k:'rotation', type:'number', label:'o_rotation', def:45, min:-180, max:180 },
      { k:'position', type:'select', label:'o_position', def:'center', options:[['center',{sw:'Katikati',en:'Centre'}],['top-center',{sw:'Juu',en:'Top'}],['bottom-center',{sw:'Chini',en:'Bottom'}],['top-left','↖'],['top-right','↗'],['bottom-left','↙'],['bottom-right','↘']] }, { k:'tiled', type:'check', label:'o_tiled', def:false }],
    run: (d,o,p) => Tools.watermark(d,o,p) },
  { id:'pagenum', g:'tools', ic:'#', cls:'c-yellow', name:{sw:'Namba za Kurasa & Header/Footer',en:'Page Numbers & Header/Footer'}, desc:{sw:'Ongeza namba, kichwa na kijachini',en:'Add numbers, header and footer'}, input:'pdf',
    opts:[{ k:'style', type:'select', label:'o_format_num', def:'pageof', options:[['pageof',{sw:'Ukurasa 1 kati ya N',en:'Page 1 of N'}],['page',{sw:'Ukurasa 1',en:'Page 1'}],['n','1'],['dash','- 1 -'],['slash','1 / N'],['none',{sw:'Bila namba',en:'No numbers'}]] },
      { k:'position', type:'select', label:'o_position', def:'bottom-center', options:[['bottom-center','⬇ ●'],['bottom-right','⬇ ▶'],['bottom-left','⬇ ◀'],['top-center','⬆ ●'],['top-right','⬆ ▶'],['top-left','⬆ ◀']], raw:true },
      { k:'start', type:'number', label:'o_start', def:1, min:0, max:99999 }, O.pages(), { k:'size', type:'number', label:'o_size', def:10, min:5, max:40 }, { k:'color', type:'color', label:'o_color', def:'#000000' },
      { k:'header', type:'text', label:'o_header', ph:'SHULE YA SEKONDARI MWAMAGEMBE' }, { k:'footer', type:'text', label:'o_footer', ph:'Edwin Brown Massai © 2026 — {date}' }],
    run: (d,o,p) => Tools.pageNumbers(d,o,p) },
  { id:'protect', g:'tools', ic:'🔒', cls:'c-red', name:{sw:'Linda kwa Nenosiri',en:'Protect with Password'}, desc:{sw:'Usimbaji fiche wa AES-256 na ruhusa',en:'AES-256 encryption with permissions'}, input:'pdf',
    opts:[{ k:'userpw', type:'password', label:'o_userpw' }, { k:'ownerpw', type:'password', label:'o_ownerpw' }, { k:'allowPrint', type:'check', label:'o_allow_print', def:true }, { k:'allowCopy', type:'check', label:'o_allow_copy', def:false }, { k:'allowEdit', type:'check', label:'o_allow_edit', def:false }],
    run: (d,o,p) => Tools.protect(d,o,p) },
  { id:'unlock', g:'tools', ic:'🔓', cls:'c-yellow', name:{sw:'Ondoa Nenosiri',en:'Unlock PDF'}, desc:{sw:'Ondoa nenosiri unalolijua',en:'Remove a password you know'}, input:'pdf', opts:[{ k:'pw', type:'password', label:'o_pw' }], run: (d,o,p) => Tools.unlock(d,o,p) },
  { id:'sign', g:'tools', ic:'✒', cls:'c-blue', name:{sw:'Weka Sahihi',en:'Sign PDF'}, desc:{sw:'Chora, andika au pakia sahihi yako',en:'Draw, type or upload your signature'}, go:'editor', tool:'sign' },
  { id:'redact', g:'tools', ic:'■', cls:'c-black', name:{sw:'Ficha Taarifa (Redact)',en:'Redact'}, desc:{sw:'Ondoa kabisa maandishi ya siri',en:'Permanently remove sensitive content'}, go:'editor', tool:'redact' },
  { id:'fillform', g:'tools', ic:'☑', cls:'c-green', name:{sw:'Jaza Fomu',en:'Fill Form'}, desc:{sw:'Jaza sehemu za fomu za PDF na hifadhi',en:'Fill PDF form fields and save'}, input:'pdf', prepare: d => App.prepareForm(d),
    opts:[{ k:'flatten', type:'check', label:'o_flatten', def:false }], run: (d,o,p) => Tools.fillForm(d,o,p) },
  { id:'flatten', g:'tools', ic:'▤', cls:'c-black', name:{sw:'Funga Fomu (Flatten)',en:'Flatten Form'}, desc:{sw:'Fomu isiweze kubadilishwa tena',en:'Make form fields permanent'}, input:'pdf', opts:[], run: (d,o,p) => Tools.flatten(d,o,p) },
  { id:'rotate', g:'tools', ic:'⟳', cls:'c-blue', name:{sw:'Zungusha Kurasa',en:'Rotate Pages'}, desc:{sw:'90°, 180°, 270° kwa kurasa ulizochagua',en:'90°, 180°, 270° for chosen pages'}, input:'pdf',
    opts:[{ k:'angle', type:'seg', label:'o_rotation', def:'90', options:[['90','90° ⟳'],['180','180°'],['270','90° ⟲']], raw:true }, O.pages()], run: (d,o,p) => Tools.rotate(d,o,p) },
  { id:'metadata', g:'tools', ic:'ℹ', cls:'c-yellow', name:{sw:'Taarifa za Faili (Metadata)',en:'Edit Metadata'}, desc:{sw:'Kichwa, mwandishi, somo, maneno muhimu',en:'Title, author, subject, keywords'}, input:'pdf', prepare: d => App.prepareMeta(d),
    opts:[{ k:'title', type:'text', label:'o_title' }, { k:'author', type:'text', label:'o_author', def:'Edwin Brown Massai' }, { k:'subject', type:'text', label:'o_subject' }, { k:'keywords', type:'text', label:'o_keywords' }], run: (d,o,p) => Tools.metadata(d,o,p) },
  { id:'grayscale', g:'tools', ic:'◐', cls:'c-black', name:{sw:'Nyeusi na Nyeupe',en:'Grayscale PDF'}, desc:{sw:'Badilisha rangi zote kuwa kijivu (kuokoa wino)',en:'Convert colours to grey (save ink)'}, input:'pdf', opts:[], run: (d,o,p) => Tools.grayscale(d,o,p) },
  { id:'crop', g:'tools', ic:'⌗', cls:'c-green', name:{sw:'Kata Pambizo (Crop)',en:'Crop Margins'}, desc:{sw:'Punguza pambizo za kurasa (mm)',en:'Trim page margins (mm)'}, input:'pdf',
    opts:[{ k:'t', type:'number', label:{sw:'Juu (mm)',en:'Top (mm)'}, def:10, min:0, max:200 }, { k:'b', type:'number', label:{sw:'Chini (mm)',en:'Bottom (mm)'}, def:10, min:0, max:200 }, { k:'l', type:'number', label:{sw:'Kushoto (mm)',en:'Left (mm)'}, def:10, min:0, max:200 }, { k:'r', type:'number', label:{sw:'Kulia (mm)',en:'Right (mm)'}, def:10, min:0, max:200 }, O.pages()],
    run: (d,o,p) => Tools.crop(d,o,p) },
  { id:'repair', g:'tools', ic:'🛠', cls:'c-red', name:{sw:'Rekebisha PDF',en:'Repair PDF'}, desc:{sw:'Jenga upya PDF iliyoharibika kidogo',en:'Rebuild a slightly damaged PDF'}, input:'pdf', opts:[], run: (d,o,p) => Tools.repair(d,o,p) },
];
const HOME_IDS = ['scan','transcribe','translate','read','pdf2word','pdf2excel','pdf2ppt','pdf2img','edit','ocr','extractimg','merge','split','compress','img2pdf','word2pdf','excel2pdf','protect','sign','organize'];

const App = {
  doc:null, view:'home',
  init(){
    applyI18n();
    if (localStorage.getItem('mpc_theme') === 'dark') document.body.classList.add('dark');
    $$('[data-lang]').forEach(b => { b.classList.toggle('on', b.dataset.lang === LANG); b.onclick = () => this.setLang(b.dataset.lang); });
    $('#btnTheme').onclick = () => { document.body.classList.toggle('dark'); localStorage.setItem('mpc_theme', document.body.classList.contains('dark') ? 'dark' : 'light'); };
    $('#btnMenu').onclick = () => $('#sidenav').classList.toggle('open');
    document.addEventListener('click', e => { const tl = e.target.closest('[data-tool]'); if (tl && !tl.closest('#edTools')) { this.openTool(tl.dataset.tool); return; } });
    $('#libAll').onclick = () => { const b = el('div', {style:{maxHeight:'70vh', overflow:'auto'}}); Lib.render(b); modal({ title:'📚 ' + t('rd_lib'), body:b }); };
    $('#sbLang').onclick = () => this.setLang(LANG === 'sw' ? 'en' : 'sw');
    if (!localStorage.getItem('mpc_theme') && window.matchMedia('(max-width:860px)').matches) document.body.classList.add('dark');
    document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g && !g.closest('#edTools')) { this.go(g.dataset.go); $('#sidenav').classList.remove('open'); } });
    this.renderCards();
    // home drop
    const hd = $('#homeDrop');
    $('#homeFile').onchange = e => { const fs = Array.from(e.target.files); e.target.value=''; this.openFiles(fs); };
    ['dragover','dragenter'].forEach(ev => hd.addEventListener(ev, e => { e.preventDefault(); hd.classList.add('over'); }));
    ['dragleave','drop'].forEach(ev => hd.addEventListener(ev, e => { e.preventDefault(); hd.classList.remove('over'); }));
    hd.addEventListener('drop', e => this.openFiles(Array.from(e.dataTransfer.files)));
    Ed.init(); Org.init(); Run.init(); Rd.init(); Scan.init(); Tx.init(); Tr.init();
    this.renderRecent();
    if (NATIVE && NATIVE.onOpenFile) NATIVE.onOpenFile(f => this.openFile(new File([f.data], f.name, {type: f.name.toLowerCase().endsWith('.pdf') ? MIME.pdf : ''})));
    window.MassaiAndroidOpen = (name, b64) => this.openFile(new File([dataURLToBytes('data:;base64,'+b64)], name, {type: /\.pdf$/i.test(name) ? MIME.pdf : ''}));
    if (/[?&]shared=1/.test(location.search) && 'caches' in window){
      caches.open('mpc-share').then(async c => { const r = await c.match('shared-file'); if (!r) return; const name = decodeURIComponent(r.headers.get('x-name') || 'shared.pdf'); const b = await r.blob(); await c.delete('shared-file'); history.replaceState(null, '', location.pathname); this.openFiles([new File([b], name, {type: b.type || (/\.pdf$/i.test(name) ? MIME.pdf : '')})]); }).catch(()=>{});
    }
    if (location.hash === '#reader') setTimeout(() => this.go('reader'), 50);
    if ('launchQueue' in window) window.launchQueue.setConsumer(async p => { const fs = []; for (const h of (p.files||[])) fs.push(await h.getFile()); if (fs.length) this.openFiles(fs); });
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol) && !NATIVE) Upd.init();
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); const b = el('button', {class:'iconbtn', title:t('install_app'), onclick: async () => { e.prompt(); b.remove(); }}, '⤓'); $('.top-actions').prepend(b); });
    window.addEventListener('beforeunload', e => { if (Ed.dirty && Ed.hasObjs() && !NATIVE) { e.preventDefault(); e.returnValue = ''; } });
  },
  setLang(l){
    LANG = l; localStorage.setItem('mpc_lang', l);
    $$('[data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === l));
    applyI18n(); this.renderCards(); this.renderRecent(); Ed.renderProps(); try{ Tx.render(); Tr.render(); }catch(e){}
    if (this.view === 'run' && Run.tool) Run.refreshLabels();
  },
  go(v){
    if (v === 'organize' && this.doc && Org.name !== this.doc.name + this.doc.bytes.length){ (Ed.hasObjs() ? Ed.bake() : Promise.resolve()).then(() => { Org.load(this.doc); Org.name = this.doc.name + this.doc.bytes.length; }); }
    if (v === 'organize' && !this.doc) Org.render();
    this.view = v;
    try{ Scan.onView(v); }catch(e){}
    document.body.classList.toggle('in-scan', v === 'scan');
    $$('.view').forEach(s => s.classList.toggle('on', s.id === 'view-'+v));
    $$('.nav').forEach(n => n.classList.toggle('on', n.dataset.go === v || (v === 'run' && Run.tool && n.dataset.go === Run.tool.g)));
    $$('#bnav button').forEach(n => n.classList.toggle('on', n.dataset.go === v || (v === 'run' && n.dataset.go === 'tools')));
    if (v === 'editor' && this.doc && Ed.doc !== this.doc) Ed.load(this.doc);
    else if (v === 'editor' && this.doc && Ed.fit) setTimeout(() => Ed.setZoom('fit'), 30);
    if (v === 'reader' && this.doc && Rd.doc !== this.doc) Rd.load(this.doc);
    else if (v === 'reader' && Rd.doc && Rd.fitMode) setTimeout(() => Rd.setZoom(Rd.fitMode, true), 30);
    $('#main').scrollTop = 0;
  },
  card(tl){
    return el('button', {class:'card', onclick: () => this.openTool(tl.id)},
      el('div', {class:'ci '+tl.cls}, tl.ic), el('div', {}, el('b', {}, L(tl.name)), el('small', {}, L(tl.desc))));
  },
  renderCards(){
    const fill = (sel, list) => { const b = $(sel); b.innerHTML = ''; list.forEach(tl => b.append(this.card(tl))); };
    const ok = x => !!x;
    fill('#homeCards', HOME_IDS.map(id => TOOLS.find(x=>x.id===id)).filter(ok));
    fill('#fromCards', TOOLS.filter(x=>x.g==='from'));
    fill('#toCards', TOOLS.filter(x=>x.g==='to'));
    fill('#toolCards', TOOLS.filter(x=>x.g==='tools' && ok(x)));
  },
  renderRecent(){ Lib.render($('#recentList')); },
  openTool(id){
    const tl = TOOLS.find(x => x.id === id); if (!tl) return;
    if (tl.go){
      this.go(tl.go);
      if (tl.tool){ if (this.doc) setTimeout(() => Ed.setTool(tl.tool), 50); else toast(t('need_pdf'), 'warn'); }
      return;
    }
    Run.open(tl); this.go('run');
  },
  setDoc(doc, fromEditor){ this.doc = doc; addRecent(doc.name, doc.bytes.length); this.renderRecent(); },
  async openFile(file, target){
    const ext = extOf(file.name);
    if (ext === 'pdf' || file.type === 'application/pdf'){
      Busy.show(t('loading'));
      try{
        let bytes;
        try{ bytes = new Uint8Array(await readAsArrayBuffer(file)); if (!bytes.length) throw new Error('NotReadable'); }
        catch(e){ throw new Error(fileProblem(file, e) + ' — ' + friendlyErr({name:'NotReadableError'})); }
        const doc = await Engine.open(bytes, file.name);
        this.setDoc(doc);
        if (target === 'organize'){ await Org.load(doc); Org.name = doc.name + doc.bytes.length; this.go('organize'); }
        else if (target === 'editor'){ this.go('editor'); }
        else { this.go('reader'); }
      }catch(e){ toast(e.message, 'err', 6000); }
      Busy.hide(); return;
    }
    return this.openFiles([file]);
  },
  async openFiles(files){
    if (!files.length) return;
    files = await snapFiles(files); if (!files.length) return;
    const pdfs = files.filter(f => extOf(f.name) === 'pdf' || f.type === 'application/pdf');
    if (pdfs.length === files.length){ if (pdfs.length === 1) return this.openFile(pdfs[0]); Run.open(TOOLS.find(x=>x.id==='merge'), files); return this.go('run'); }
    const imgs = files.filter(f => /^image\//.test(f.type));
    let id = 'any2pdf';
    if (imgs.length === files.length) id = 'img2pdf';
    else if (files.every(f => extOf(f.name) === 'docx')) id = 'word2pdf';
    else if (files.every(f => ['xlsx','xls','csv','ods','xlsm'].includes(extOf(f.name)))) id = 'excel2pdf';
    else if (files.every(f => extOf(f.name) === 'pptx')) id = 'ppt2pdf';
    else if (files.every(f => ['txt','md','html','htm'].includes(extOf(f.name)))) id = 'txt2pdf';
    Run.open(TOOLS.find(x=>x.id===id), files); this.go('run');
  },
  async prepareForm(doc){
    const fields = await Tools.formFields(doc);
    const box = $('#runOpts .dyn') || el('div', {class:'dyn formfields'}); box.innerHTML = '';
    if (!fields.length){ box.append(el('p', {class:'muted'}, t('no_fields'))); }
    else {
      box.append(el('p', {class:'muted'}, t('fill_fields')));
      for (const f of fields){
        let inp;
        if (f.kind === 'text') inp = f.multi ? el('textarea', {'data-field':f.name, rows:2}) : el('input', {type:'text', 'data-field':f.name, value:f.value});
        else if (f.kind === 'check') { inp = el('input', {type:'checkbox', 'data-field':f.name}); inp.checked = f.value; }
        else inp = el('select', {'data-field':f.name}, el('option', {value:''}, '—'), ...f.options.map(o => el('option', {value:o, selected: o===f.value}, o)));
        if (f.kind === 'text' && f.multi) inp.value = f.value;
        box.append(el('div', {class:'ff'}, el('span', {}, f.name), inp));
      }
    }
    $('#runOpts').prepend(box);
  },
  async prepareMeta(doc){
    const m = await Tools.readMeta(doc);
    for (const k of ['title','author','subject','keywords']){ const i = $(`#runOpts [data-k="${k}"]`); if (i && m[k]) i.value = m[k]; }
  }
};

/* ---------- tool runner ---------- */
const Run = {
  tool:null, files:[], useCur:false, results:[],
  init(){
    $('#runBack').onclick = () => App.go(this.tool ? this.tool.g : 'home');
    const dz = $('#runDrop');
    $('#runFile').onchange = e => { this.addFiles(Array.from(e.target.files)); e.target.value=''; };
    ['dragover','dragenter'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
    ['dragleave','drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('over'); }));
    dz.addEventListener('drop', e => this.addFiles(Array.from(e.dataTransfer.files)));
    $('#runUseCurrent').onclick = () => { this.useCur = true; this.files = []; this.renderFiles(); this.prepare(); };
    $('#runGo').onclick = () => this.go();
    this.prog = makeProgress($('#runProg'));
  },
  open(tl, files){
    this.tool = tl; this.files = []; this.results = [];
    this.useCur = !!(tl.input === 'pdf' && App.doc && !files);
    $('#runTitle').textContent = L(tl.name); $('#runDesc').textContent = L(tl.desc);
    $('#runIcon').className = 'run-icon ' + tl.cls; $('#runIcon').textContent = tl.ic;
    const acc = tl.accept || (tl.input === 'pdf' ? 'application/pdf,.pdf' : '*/*');
    $('#runFile').accept = acc; $('#runFile').multiple = !!tl.multiple;
    $('#runAccept').textContent = acc.replace(/application\/pdf,?/,'').replace(/image\/\*/,'JPG/PNG/WEBP').replace(/,/g,' ') || 'PDF';
    $('#runUseCurrent').hidden = !(tl.input === 'pdf' && App.doc);
    this.renderOpts(); this.renderFiles();
    $('#runResults').innerHTML = `<p class="muted">${t('no_results')}</p>`; this.prog.hide();
    if (files) this.addFiles(files); else if (this.useCur) this.prepare();
  },
  refreshLabels(){ const vals = this.readOpts(); this.renderOpts(vals); $('#runTitle').textContent = L(this.tool.name); $('#runDesc').textContent = L(this.tool.desc); this.renderFiles(); },
  async addFiles(fs){
    if (!fs.length) return;
    fs = await snapFiles(fs); if (!fs.length) return;
    this.useCur = false;
    if (this.tool.multiple) this.files.push(...fs); else this.files = [fs[0]];
    this.renderFiles(); this.prepare();
  },
  async prepare(){
    if (!this.tool.prepare) return;
    try{ const d = await this.getDoc(); if (d) await this.tool.prepare(d); }catch(e){ toast(e.message, 'err'); }
  },
  renderFiles(){
    const ul = $('#runFiles'); ul.innerHTML = '';
    if (this.useCur && App.doc) ul.append(el('li', {}, '📄', el('span', {class:'fn'}, App.doc.name + ` (${App.doc.pdf.numPages} ${t('pages')})`), el('small', {}, fmtSize(App.doc.bytes.length))));
    this.files.forEach((f, i) => {
      const li = el('li', {}, /^image\//.test(f.type) ? '🖼' : '📄', el('span', {class:'fn'}, f.name), el('small', {}, fmtSize(f.size)));
      if (this.tool.multiple && this.files.length > 1){
        li.append(el('button', {title:'▲', onclick:()=>{ if (i>0){ [this.files[i-1],this.files[i]]=[this.files[i],this.files[i-1]]; this.renderFiles(); } }}, '▲'),
                  el('button', {title:'▼', onclick:()=>{ if (i<this.files.length-1){ [this.files[i+1],this.files[i]]=[this.files[i],this.files[i+1]]; this.renderFiles(); } }}, '▼'));
      }
      li.append(el('button', {title:'✕', onclick:()=>{ this.files.splice(i,1); this.renderFiles(); }}, '✕'));
      ul.append(li);
    });
  },
  renderOpts(vals){
    const box = $('#runOpts'); box.innerHTML = '';
    for (const o of this.tool.opts || []){
      const lab = typeof o.label === 'object' ? L(o.label) : t(o.label);
      const v = vals && vals[o.k] !== undefined ? vals[o.k] : o.def;
      const optLabel = x => o.raw ? x : (typeof x === 'object' ? L(x) : t(x));
      let w;
      if (o.type === 'check'){ const i = el('input', {type:'checkbox', 'data-k':o.k}); i.checked = !!v; w = el('div', {class:'opt check'}, el('label', {}, i, lab)); }
      else if (o.type === 'seg'){
        const s = el('div', {class:'seg', 'data-k':o.k, 'data-v':v});
        o.options.forEach(([val, l]) => { const b = el('button', {class: String(val)===String(v) ? 'on' : ''}, optLabel(l)); b.onclick = () => { s.dataset.v = val; $$('button', s).forEach(x=>x.classList.remove('on')); b.classList.add('on'); }; s.append(b); });
        w = el('div', {class:'opt'}, el('label', {}, lab), s);
      }
      else if (o.type === 'select'){ const s = el('select', {'data-k':o.k}, ...o.options.map(([val,l]) => el('option', {value:val, selected: String(val)===String(v)}, optLabel(l)))); w = el('div', {class:'opt'}, el('label', {}, lab), s); }
      else if (o.type === 'file'){ const i = el('input', {type:'file', 'data-k':o.k, accept:o.accept||'*/*'}); w = el('div', {class:'opt'}, el('label', {}, lab), i); }
      else { const i = el('input', {type: o.type === 'password' ? 'password' : o.type === 'number' ? 'number' : o.type === 'color' ? 'color' : 'text', 'data-k':o.k, placeholder:o.ph||'', min:o.min, max:o.max}); if (v != null) i.value = v; w = el('div', {class:'opt'}, el('label', {}, lab), i); }
      box.append(w);
    }
  },
  readOpts(){
    const o = {};
    $$('#runOpts [data-k]').forEach(e => {
      const k = e.dataset.k;
      if (e.classList.contains('seg')) o[k] = e.dataset.v;
      else if (e.type === 'checkbox') o[k] = e.checked;
      else if (e.type === 'file') o[k] = e.files[0] || null;
      else if (e.type === 'number') o[k] = e.value === '' ? undefined : +e.value;
      else o[k] = e.value;
    });
    const vals = {}; $$('#runOpts [data-field]').forEach(e => vals[e.dataset.field] = e.type === 'checkbox' ? e.checked : e.value);
    if (Object.keys(vals).length) o.values = vals;
    return o;
  },
  async getDoc(){
    if (this.useCur && App.doc){ if (Ed.hasObjs()) await Ed.bake(); return App.doc; }
    const f = this.files[0]; if (!f) return null;
    if (this._docFor === f && this._doc) return this._doc;
    let u8; try{ u8 = new Uint8Array(await f.arrayBuffer()); }catch(e){ throw new Error(fileProblem(f, e)); }
    const d = await Engine.open(u8, f.name);
    this._docFor = f; this._doc = d; return d;
  },
  async go(){
    const tl = this.tool; if (!tl) return;
    const opts = this.readOpts();
    const btn = $('#runGo'); btn.disabled = true; this.prog.show(); this.prog.set(t('loading'), 0.02);
    const t0 = performance.now();
    try{
      let res;
      if (tl.input === 'pdf'){
        const d = await this.getDoc(); if (!d) throw new Error(t('err_nofile'));
        res = await tl.run(d, opts, this.prog);
      } else {
        if (!this.files.length) throw new Error(t('err_nofile'));
        res = await tl.run(this.files, opts, this.prog);
      }
      this.prog.set(`${t('done')} (${((performance.now()-t0)/1000).toFixed(1)}s)`, 1);
      this.results = res || []; this.showResults();
      if (this.results.length === 1 && !/image/.test(this.results[0].blob.type)) toast(t('done') + ' ' + this.results[0].name);
    }catch(e){ console.error(e); this.prog.set(t('err')+': '+friendlyErr(e), 0); toast(t('err')+': '+friendlyErr(e), 'err', 7000); }
    btn.disabled = false;
  },
  showResults(){
    const box = $('#runResults'); box.innerHTML = '';
    const R = this.results;
    if (!R.length){ box.append(el('p', {class:'muted'}, this.tool.id === 'extractimg' ? t('no_images') : '—')); return; }
    if (R.length > 1){
      box.append(el('div', {class:'res-all'},
        el('button', {class:'btn primary', onclick:()=>saveMany(this.pickSel())}, '💾 ' + t('save_folder')),
        el('button', {class:'btn blue', onclick:()=>saveMany(this.pickSel(), baseName(R[0].name).replace(/_(p\d+_)?(ukurasa|page|picha|img|kurasa|pages)?_?\d*$/,'')+'_MASSAI.zip', true)}, '🗜 ' + t('save_all')),
        el('button', {class:'btn', onclick: async ()=>{ for (const r of this.pickSel()){ await saveBlob(r.blob, r.name); await sleep(350); } }}, '⇣ ' + t('save_each')),
        el('label', {style:{display:'flex',alignItems:'center',gap:'6px'}}, el('input', {type:'checkbox', checked:true, id:'resAll', onchange:e=>$$('.rsel').forEach(c=>c.checked=e.target.checked)}), t('select_all'))));
    }
    const grid = R.length > 3 && R.every(r => r.thumb);
    const wrap = grid ? el('div', {class:'imggrid'}) : el('div', {class:'results'});
    R.forEach((r, i) => {
      const cb = el('input', {type:'checkbox', class:'rsel', 'data-i':i, checked:true});
      if (grid){
        wrap.append(el('div', {class:'imgcell'}, R.length>1?cb:'', el('img', {src:r.thumb, onclick:()=>this.preview(r)}), el('div', {}, r.info || fmtSize(r.blob.size)),
          el('button', {class:'btn small', onclick:()=>saveBlob(r.blob, r.name)}, '💾')));
        return;
      }
      const acts = el('div', {class:'acts'}, el('button', {class:'btn primary small', onclick:()=>saveBlob(r.blob, r.name)}, '💾 ' + t('download')));
      if (r.pdf){ const openIn = v => async () => { const d = await Engine.open(new Uint8Array(await r.blob.arrayBuffer()), r.name); App.setDoc(d); App.go(v); };
        acts.append(el('button', {class:'btn small', onclick: openIn('reader')}, '📖 ' + t('nav_reader')), el('button', {class:'btn small', onclick: openIn('editor')}, '✎ ' + t('open_editor'))); }
      if (/^image\/|^text\//.test(r.blob.type) || /\.(txt|md|csv|html)$/.test(r.name)) acts.append(el('button', {class:'btn small', onclick:()=>this.preview(r)}, '👁 ' + t('preview')));
      if (navigator.canShare) acts.append(el('button', {class:'btn small', onclick:()=>shareBlob(r.blob, r.name)}, '↗ ' + t('share')));
      wrap.append(el('div', {class:'res'}, R.length>1?cb:'', r.thumb ? el('img', {class:'thumb', src:r.thumb}) : el('div', {class:'ci '+this.tool.cls, style:{width:'46px',height:'46px',borderRadius:'10px',display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',fontWeight:800}}, extOf(r.name).toUpperCase()),
        el('div', {class:'rt'}, el('b', {}, r.name), el('small', {}, `${t('res_size')}: ${fmtSize(r.blob.size)}${r.note ? ' — ' + r.note : ''}`)), acts));
    });
    box.append(wrap);
  },
  pickSel(){ const s = $$('.rsel').filter(c=>c.checked).map(c=>this.results[+c.dataset.i]); return s.length ? s : (this.results.length && !$$('.rsel').length ? this.results : s); },
  async preview(r){
    let body;
    if (/^image\//.test(r.blob.type)) body = el('img', {src: URL.createObjectURL(r.blob), style:{maxWidth:'100%'}});
    else if (/html/.test(r.blob.type)) body = el('iframe', {srcdoc: await r.blob.text(), style:{width:'100%', height:'60vh', border:'1px solid var(--line)'}});
    else { const tx = await r.blob.text(); body = el('pre', {style:{whiteSpace:'pre-wrap', maxHeight:'60vh', overflow:'auto', background:'var(--bg)', padding:'10px', borderRadius:'8px', fontSize:'13px'}}, tx.slice(0, 200000));
      body = el('div', {}, el('button', {class:'btn small', style:{marginBottom:'8px'}, onclick:()=>{ navigator.clipboard && navigator.clipboard.writeText(tx).then(()=>toast(t('copied'))); }}, '⧉ Copy'), body); }
    modal({ title: r.name, body, buttons:[{label:t('close'), value:null}, {label:'💾 '+t('download'), cls:'primary', value:()=>{ saveBlob(r.blob, r.name); return null; }}] });
  }
};

window.addEventListener('DOMContentLoaded', () => App.init());

/* ---------- updates (web / APK) ---------- */
const Upd = {
  async init(){
    try{
      const had = !!navigator.serviceWorker.controller;
      this.reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!had || reloaded) return; reloaded = true;
        toast(LANG === 'sw' ? '✔ Toleo jipya limewekwa — inapakia upya…' : '✔ New version installed — reloading…');
        setTimeout(() => location.reload(), 1200);
      });
      /* GitHub Pages: isolation headers come from the service worker → reload once when needed */
      if (!window.crossOriginIsolated && !window.massaiNative){
        const go = () => { try{ if (sessionStorage.getItem('mpc_coi')) return; sessionStorage.setItem('mpc_coi', '1'); }catch(e){ return; } location.reload(); };
        if (navigator.serviceWorker.controller) go();
        else navigator.serviceWorker.addEventListener('controllerchange', go, { once:true });
      }
      this.reg.update().catch(() => {});
      setInterval(() => this.reg && this.reg.update().catch(() => {}), 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && this.reg) this.reg.update().catch(() => {}); });
    }catch(e){ console.warn('sw', e); }
    this.ui();
  },
  ui(){
    const box = document.querySelector('.about .ver'); if (!box || document.getElementById('updBtns')) return;
    const w = el('div', {id:'updBtns', class:'res-all', style:{justifyContent:'center', margin:'8px 0'}},
      el('button', {class:'btn small', onclick: () => this.check()}, LANG === 'sw' ? '🔄 Angalia masasisho' : '🔄 Check for updates'),
      el('button', {class:'btn small ghost', onclick: () => this.reset()}, LANG === 'sw' ? '♻ Lazimisha toleo jipya' : '♻ Force latest version'));
    box.after(w);
  },
  async check(){
    if (!navigator.onLine) return toast(LANG === 'sw' ? 'Hakuna intaneti.' : 'No internet.', 'warn');
    try{ const r = await fetch('sw.js', { cache: 'no-store' }); const txt = await r.text(); const v = (txt.match(/VERSION = '([^']+)'/) || [])[1];
      if (this.reg) await this.reg.update();
      toast((LANG === 'sw' ? 'Toleo lililopo mtandaoni: ' : 'Latest version online: ') + (v || '?') + (LANG === 'sw' ? ' · lako: 1.3.1' : ' · yours: 1.3.1'));
    }catch(e){ toast(e.message, 'err'); }
  },
  /* emergency: drop cached app files (keeps library, bookmarks and settings) and reload from the internet */
  async reset(){
    if (!(await confirmBox(LANG === 'sw' ? 'Futa nakala ya zamani ya app na upakue toleo jipya? (Maktaba, alamisho na mipangilio havitaguswa.)' : 'Remove the old cached app and download the latest? (Library, bookmarks and settings are kept.)'))) return;
    try{ for (const k of await caches.keys()) if (k !== 'transformers-cache' && k !== 'mpc-share') await caches.delete(k);
      for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); }catch(e){}
    location.reload();
  }
};
