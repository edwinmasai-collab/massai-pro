/* MASSAI PROFESSIONAL CONVERTOR — animated intro with synthesized sound (SFX)
   © 2026 Edwin Brown Massai */
const Intro = {
  start(){
    const sp = document.getElementById('splash'); if (!sp) return;
    let done = false;
    const end = () => { if (done) return; done = true; sp.classList.add('out'); setTimeout(() => sp.remove(), 650); try{ this.ctx && this.ctx.close(); }catch(e){} };
    const tag = document.getElementById('inTag');
    if (tag && (localStorage.getItem('mpc_lang') || 'sw') === 'en') tag.textContent = 'Convert • Extract • Transcribe • Translate • More…';
    document.getElementById('inSkip').onclick = end; sp.addEventListener('click', end);
    if (localStorage.getItem('mpc_sfx') !== '0') this.sfx();
    setTimeout(end, 3900);
  },
  /* whoosh + impact + rising chime, generated live (no audio files) */
  sfx(){
    try{
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC(); if (c.state === 'suspended') c.resume().catch(()=>{});
      const t0 = c.currentTime + 0.05, out = c.createGain(); out.gain.value = 0.55; out.connect(c.destination);
      // whoosh: filtered noise sweep
      const n = c.createBuffer(1, c.sampleRate * 1.2, c.sampleRate), d = n.getChannelData(0); for (let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
      const ns = c.createBufferSource(); ns.buffer = n; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(300, t0); bp.frequency.exponentialRampToValueAtTime(4000, t0 + 0.6);
      const ng = c.createGain(); ng.gain.setValueAtTime(0.0001, t0); ng.gain.exponentialRampToValueAtTime(0.5, t0 + 0.45); ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
      ns.connect(bp).connect(ng).connect(out); ns.start(t0); ns.stop(t0 + 1.2);
      // impact when the M lands
      const ti = t0 + 0.55, o = c.createOscillator(), og = c.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(140, ti); o.frequency.exponentialRampToValueAtTime(40, ti + 0.5);
      og.gain.setValueAtTime(0.0001, ti); og.gain.exponentialRampToValueAtTime(0.9, ti + 0.02); og.gain.exponentialRampToValueAtTime(0.0001, ti + 0.6);
      o.connect(og).connect(out); o.start(ti); o.stop(ti + 0.7);
      // sparkle chime for each feature bubble (pentatonic) + final chord
      const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
      notes.forEach((f, i) => this.bell(c, out, f, t0 + 0.6 + i * 0.12, 0.18));
      [523.25, 659.25, 783.99, 1046.5].forEach(f => this.bell(c, out, f, t0 + 1.55, 0.14, 1.6));
    }catch(e){}
  },
  bell(c, out, f, t, vol, dur=0.7){
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.01;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); o2.connect(g); g.connect(out); o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
};
Intro.start();
