/* MASSAI PROFESSIONAL CONVERTOR — service worker (reliable updates + offline)
   © 2026 Edwin Brown Massai
   - App code (html/js/css): network first, so new versions show at once when online; cache when offline.
   - Big libraries (pdf, OCR, AI, fonts): cached the first time they are used, then served offline.
   - Install never fails because of one bad download. */
const VERSION = '1.3.3';
const CORE = 'massai-core-' + VERSION;
const LIBS = 'massai-libs-v1';
const CORE_FILES = [
"css/app.css",
"icons/icon-192.png",
"icons/icon-512.png",
"icons/icon-maskable.png",
"img/f_formats.webp",
"img/f_mic.webp",
"img/f_ocr.webp",
"img/f_pdf.webp",
"img/f_scanner.webp",
"img/f_translate.webp",
"img/f_video.webp",
"img/fast.webp",
"img/fmt.webp",
"img/globe.webp",
"img/hero.webp",
"img/intro_m.webp",
"img/intro_title.webp",
"img/laurel.webp",
"img/mic.webp",
"img/ocr.webp",
"img/pdf.webp",
"img/scan.webp",
"img/tr.webp",
"index.html",
"js/ai-worker.js",
"js/ai.js",
"js/app.js",
"js/convert.js",
"js/printer.js",
"js/editor.js",
"js/engine.js",
"js/i18n.js",
"js/intro.js",
"js/library.js",
"js/organize.js",
"js/reader.js",
"js/scanner.js",
"js/tools.js",
"js/transcriber.js",
"js/translator.js",
"js/typeset.js",
"js/util.js",
"manifest.webmanifest"
];
const LIB_FILES = [
"fonts/DejaVuSans-Bold.ttf",
"fonts/DejaVuSans-BoldOblique.ttf",
"fonts/DejaVuSans-Oblique.ttf",
"fonts/DejaVuSans.ttf",
"lib/cmaps/78-EUC-H.bcmap",
"lib/cmaps/78-EUC-V.bcmap",
"lib/cmaps/78-H.bcmap",
"lib/cmaps/78-RKSJ-H.bcmap",
"lib/cmaps/78-RKSJ-V.bcmap",
"lib/cmaps/78-V.bcmap",
"lib/cmaps/78ms-RKSJ-H.bcmap",
"lib/cmaps/78ms-RKSJ-V.bcmap",
"lib/cmaps/83pv-RKSJ-H.bcmap",
"lib/cmaps/90ms-RKSJ-H.bcmap",
"lib/cmaps/90ms-RKSJ-V.bcmap",
"lib/cmaps/90msp-RKSJ-H.bcmap",
"lib/cmaps/90msp-RKSJ-V.bcmap",
"lib/cmaps/90pv-RKSJ-H.bcmap",
"lib/cmaps/90pv-RKSJ-V.bcmap",
"lib/cmaps/Add-H.bcmap",
"lib/cmaps/Add-RKSJ-H.bcmap",
"lib/cmaps/Add-RKSJ-V.bcmap",
"lib/cmaps/Add-V.bcmap",
"lib/cmaps/Adobe-CNS1-0.bcmap",
"lib/cmaps/Adobe-CNS1-1.bcmap",
"lib/cmaps/Adobe-CNS1-2.bcmap",
"lib/cmaps/Adobe-CNS1-3.bcmap",
"lib/cmaps/Adobe-CNS1-4.bcmap",
"lib/cmaps/Adobe-CNS1-5.bcmap",
"lib/cmaps/Adobe-CNS1-6.bcmap",
"lib/cmaps/Adobe-CNS1-UCS2.bcmap",
"lib/cmaps/Adobe-GB1-0.bcmap",
"lib/cmaps/Adobe-GB1-1.bcmap",
"lib/cmaps/Adobe-GB1-2.bcmap",
"lib/cmaps/Adobe-GB1-3.bcmap",
"lib/cmaps/Adobe-GB1-4.bcmap",
"lib/cmaps/Adobe-GB1-5.bcmap",
"lib/cmaps/Adobe-GB1-UCS2.bcmap",
"lib/cmaps/Adobe-Japan1-0.bcmap",
"lib/cmaps/Adobe-Japan1-1.bcmap",
"lib/cmaps/Adobe-Japan1-2.bcmap",
"lib/cmaps/Adobe-Japan1-3.bcmap",
"lib/cmaps/Adobe-Japan1-4.bcmap",
"lib/cmaps/Adobe-Japan1-5.bcmap",
"lib/cmaps/Adobe-Japan1-6.bcmap",
"lib/cmaps/Adobe-Japan1-UCS2.bcmap",
"lib/cmaps/Adobe-Korea1-0.bcmap",
"lib/cmaps/Adobe-Korea1-1.bcmap",
"lib/cmaps/Adobe-Korea1-2.bcmap",
"lib/cmaps/Adobe-Korea1-UCS2.bcmap",
"lib/cmaps/B5-H.bcmap",
"lib/cmaps/B5-V.bcmap",
"lib/cmaps/B5pc-H.bcmap",
"lib/cmaps/B5pc-V.bcmap",
"lib/cmaps/CNS-EUC-H.bcmap",
"lib/cmaps/CNS-EUC-V.bcmap",
"lib/cmaps/CNS1-H.bcmap",
"lib/cmaps/CNS1-V.bcmap",
"lib/cmaps/CNS2-H.bcmap",
"lib/cmaps/CNS2-V.bcmap",
"lib/cmaps/ETHK-B5-H.bcmap",
"lib/cmaps/ETHK-B5-V.bcmap",
"lib/cmaps/ETen-B5-H.bcmap",
"lib/cmaps/ETen-B5-V.bcmap",
"lib/cmaps/ETenms-B5-H.bcmap",
"lib/cmaps/ETenms-B5-V.bcmap",
"lib/cmaps/EUC-H.bcmap",
"lib/cmaps/EUC-V.bcmap",
"lib/cmaps/Ext-H.bcmap",
"lib/cmaps/Ext-RKSJ-H.bcmap",
"lib/cmaps/Ext-RKSJ-V.bcmap",
"lib/cmaps/Ext-V.bcmap",
"lib/cmaps/GB-EUC-H.bcmap",
"lib/cmaps/GB-EUC-V.bcmap",
"lib/cmaps/GB-H.bcmap",
"lib/cmaps/GB-V.bcmap",
"lib/cmaps/GBK-EUC-H.bcmap",
"lib/cmaps/GBK-EUC-V.bcmap",
"lib/cmaps/GBK2K-H.bcmap",
"lib/cmaps/GBK2K-V.bcmap",
"lib/cmaps/GBKp-EUC-H.bcmap",
"lib/cmaps/GBKp-EUC-V.bcmap",
"lib/cmaps/GBT-EUC-H.bcmap",
"lib/cmaps/GBT-EUC-V.bcmap",
"lib/cmaps/GBT-H.bcmap",
"lib/cmaps/GBT-V.bcmap",
"lib/cmaps/GBTpc-EUC-H.bcmap",
"lib/cmaps/GBTpc-EUC-V.bcmap",
"lib/cmaps/GBpc-EUC-H.bcmap",
"lib/cmaps/GBpc-EUC-V.bcmap",
"lib/cmaps/H.bcmap",
"lib/cmaps/HKdla-B5-H.bcmap",
"lib/cmaps/HKdla-B5-V.bcmap",
"lib/cmaps/HKdlb-B5-H.bcmap",
"lib/cmaps/HKdlb-B5-V.bcmap",
"lib/cmaps/HKgccs-B5-H.bcmap",
"lib/cmaps/HKgccs-B5-V.bcmap",
"lib/cmaps/HKm314-B5-H.bcmap",
"lib/cmaps/HKm314-B5-V.bcmap",
"lib/cmaps/HKm471-B5-H.bcmap",
"lib/cmaps/HKm471-B5-V.bcmap",
"lib/cmaps/HKscs-B5-H.bcmap",
"lib/cmaps/HKscs-B5-V.bcmap",
"lib/cmaps/Hankaku.bcmap",
"lib/cmaps/Hiragana.bcmap",
"lib/cmaps/KSC-EUC-H.bcmap",
"lib/cmaps/KSC-EUC-V.bcmap",
"lib/cmaps/KSC-H.bcmap",
"lib/cmaps/KSC-Johab-H.bcmap",
"lib/cmaps/KSC-Johab-V.bcmap",
"lib/cmaps/KSC-V.bcmap",
"lib/cmaps/KSCms-UHC-H.bcmap",
"lib/cmaps/KSCms-UHC-HW-H.bcmap",
"lib/cmaps/KSCms-UHC-HW-V.bcmap",
"lib/cmaps/KSCms-UHC-V.bcmap",
"lib/cmaps/KSCpc-EUC-H.bcmap",
"lib/cmaps/KSCpc-EUC-V.bcmap",
"lib/cmaps/Katakana.bcmap",
"lib/cmaps/LICENSE",
"lib/cmaps/NWP-H.bcmap",
"lib/cmaps/NWP-V.bcmap",
"lib/cmaps/RKSJ-H.bcmap",
"lib/cmaps/RKSJ-V.bcmap",
"lib/cmaps/Roman.bcmap",
"lib/cmaps/UniCNS-UCS2-H.bcmap",
"lib/cmaps/UniCNS-UCS2-V.bcmap",
"lib/cmaps/UniCNS-UTF16-H.bcmap",
"lib/cmaps/UniCNS-UTF16-V.bcmap",
"lib/cmaps/UniCNS-UTF32-H.bcmap",
"lib/cmaps/UniCNS-UTF32-V.bcmap",
"lib/cmaps/UniCNS-UTF8-H.bcmap",
"lib/cmaps/UniCNS-UTF8-V.bcmap",
"lib/cmaps/UniGB-UCS2-H.bcmap",
"lib/cmaps/UniGB-UCS2-V.bcmap",
"lib/cmaps/UniGB-UTF16-H.bcmap",
"lib/cmaps/UniGB-UTF16-V.bcmap",
"lib/cmaps/UniGB-UTF32-H.bcmap",
"lib/cmaps/UniGB-UTF32-V.bcmap",
"lib/cmaps/UniGB-UTF8-H.bcmap",
"lib/cmaps/UniGB-UTF8-V.bcmap",
"lib/cmaps/UniJIS-UCS2-H.bcmap",
"lib/cmaps/UniJIS-UCS2-HW-H.bcmap",
"lib/cmaps/UniJIS-UCS2-HW-V.bcmap",
"lib/cmaps/UniJIS-UCS2-V.bcmap",
"lib/cmaps/UniJIS-UTF16-H.bcmap",
"lib/cmaps/UniJIS-UTF16-V.bcmap",
"lib/cmaps/UniJIS-UTF32-H.bcmap",
"lib/cmaps/UniJIS-UTF32-V.bcmap",
"lib/cmaps/UniJIS-UTF8-H.bcmap",
"lib/cmaps/UniJIS-UTF8-V.bcmap",
"lib/cmaps/UniJIS2004-UTF16-H.bcmap",
"lib/cmaps/UniJIS2004-UTF16-V.bcmap",
"lib/cmaps/UniJIS2004-UTF32-H.bcmap",
"lib/cmaps/UniJIS2004-UTF32-V.bcmap",
"lib/cmaps/UniJIS2004-UTF8-H.bcmap",
"lib/cmaps/UniJIS2004-UTF8-V.bcmap",
"lib/cmaps/UniJISPro-UCS2-HW-V.bcmap",
"lib/cmaps/UniJISPro-UCS2-V.bcmap",
"lib/cmaps/UniJISPro-UTF8-V.bcmap",
"lib/cmaps/UniJISX0213-UTF32-H.bcmap",
"lib/cmaps/UniJISX0213-UTF32-V.bcmap",
"lib/cmaps/UniJISX02132004-UTF32-H.bcmap",
"lib/cmaps/UniJISX02132004-UTF32-V.bcmap",
"lib/cmaps/UniKS-UCS2-H.bcmap",
"lib/cmaps/UniKS-UCS2-V.bcmap",
"lib/cmaps/UniKS-UTF16-H.bcmap",
"lib/cmaps/UniKS-UTF16-V.bcmap",
"lib/cmaps/UniKS-UTF32-H.bcmap",
"lib/cmaps/UniKS-UTF32-V.bcmap",
"lib/cmaps/UniKS-UTF8-H.bcmap",
"lib/cmaps/UniKS-UTF8-V.bcmap",
"lib/cmaps/V.bcmap",
"lib/cmaps/WP-Symbol.bcmap",
"lib/docx.js",
"lib/fontkit.umd.min.js",
"lib/jszip.min.js",
"lib/mammoth.browser.min.js",
"lib/pdf-lib.min.js",
"lib/pdf.min.js",
"lib/pdf.worker.min.js",
"lib/pptxgen.bundle.js",
"lib/standard_fonts/FoxitDingbats.pfb",
"lib/standard_fonts/FoxitFixed.pfb",
"lib/standard_fonts/FoxitFixedBold.pfb",
"lib/standard_fonts/FoxitFixedBoldItalic.pfb",
"lib/standard_fonts/FoxitFixedItalic.pfb",
"lib/standard_fonts/FoxitSerif.pfb",
"lib/standard_fonts/FoxitSerifBold.pfb",
"lib/standard_fonts/FoxitSerifBoldItalic.pfb",
"lib/standard_fonts/FoxitSerifItalic.pfb",
"lib/standard_fonts/FoxitSymbol.pfb",
"lib/standard_fonts/LICENSE_FOXIT",
"lib/standard_fonts/LICENSE_LIBERATION",
"lib/standard_fonts/LiberationSans-Bold.ttf",
"lib/standard_fonts/LiberationSans-BoldItalic.ttf",
"lib/standard_fonts/LiberationSans-Italic.ttf",
"lib/standard_fonts/LiberationSans-Regular.ttf",
"lib/transformers/ort-wasm-simd-threaded.asyncify.mjs",
"lib/transformers/ort-wasm-simd-threaded.asyncify.wasm",
"lib/transformers/transformers.min.js",
"lib/xlsx.full.min.js",
"tess/lang/eng.traineddata.gz",
"tess/lang/swa.traineddata.gz",
"tess/tesseract-core-lstm.wasm.js",
"tess/tesseract-core-simd-lstm.wasm.js",
"tess/tesseract.min.js",
"tess/worker.min.js"
];
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CORE);
    await Promise.allSettled(['./', ...CORE_FILES].map(u => fetch(u, { cache: 'reload' }).then(r => r.ok && c.put(u, r))));
    // fetch heavy libraries in the background, one at a time, without blocking the update
    const l = await caches.open(LIBS);
    (async () => { for (const u of LIB_FILES){ try{ if (!(await l.match(u))){ const r = await fetch(u); if (r.ok) await l.put(u, r); } }catch(err){} } })();
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CORE && k !== LIBS && k !== 'mpc-share' && k !== 'transformers-cache') await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
const isLib = p => /\/(lib|tess|fonts)\//.test(p);
/* GitHub Pages cannot send custom headers, so the service worker adds the
   cross-origin-isolation headers (needed for fast multi-threaded AI/OCR). */
function iso(r){
  if (!r || r.status === 0 || r.type === 'opaque' || r.type === 'opaqueredirect') return r;
  const h = new Headers(r.headers);
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Cross-Origin-Embedder-Policy', 'credentialless');
  h.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.pathname.endsWith('/share-target')){
    e.respondWith((async () => {
      try{ const fd = await e.request.formData(); const f = fd.get('file');
        if (f){ const c = await caches.open('mpc-share'); await c.put('shared-file', new Response(f, { headers: { 'x-name': encodeURIComponent(f.name || 'shared.pdf'), 'content-type': f.type || 'application/pdf' } })); } }catch(err){}
      return Response.redirect('./index.html?shared=1', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (isLib(url.pathname)){
    // libraries: cache first
    e.respondWith((async () => { const c = await caches.open(LIBS); const hit = await c.match(e.request, { ignoreSearch: true }); if (hit) return iso(hit);
      const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return iso(r); })());
    return;
  }
  // app code: network first (4 s timeout), then cache
  e.respondWith((async () => {
    const c = await caches.open(CORE);
    try{
      const r = await Promise.race([ fetch(e.request, { cache: 'no-cache' }), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000)) ]);
      if (r && r.ok) c.put(e.request, r.clone());
      return iso(r);
    }catch(err){
      return iso((await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? await c.match('./index.html') : Response.error()));
    }
  })());
});
