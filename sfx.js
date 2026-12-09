/* =========================================================
   TreeLab SFX — âm thanh 8-bit tổng hợp bằng WebAudio
   Không dùng file âm thanh: mọi tiếng đều là sóng vuông / tam giác / nhiễu.
   API: SFX.play(name), SFX.step(nodeStates, statusText), SFX.hush(ms), SFX.toggle()
   ========================================================= */
(() => {
  'use strict';

  const STORE_KEY = 'treelab-sfx';
  const SCALE = [0, 2, 4, 7, 9]; // C major pentatonic: bước đi nghe như leo thang âm
  const C5 = 523.25;
  const N = { C5, E5: 659.25, G5: 783.99, C6: 1046.5, E6: 1318.5 };

  let ctx = null;
  let master = null;
  let on = true;
  let hushUntil = 0;
  let lastStepAt = 0;

  try { on = localStorage.getItem(STORE_KEY) !== 'off'; } catch (_) { /* storage bị chặn: mặc định bật */ }

  // AudioContext chỉ được tạo sau lần tương tác đầu tiên của người dùng (chính sách autoplay của trình duyệt).
  function ensure() {
    if (!on) return false;
    if (!ctx) {
      const ua = navigator.userActivation;
      if (ua && !ua.hasBeenActive) return false;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.2;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function tone(freq, dur, { type = 'square', vol = 0.5, slide = 0, at = 0 } = {}) {
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, { vol = 0.4, from = 2000, to = 400, at = 0 } = {}) {
    const t0 = ctx.currentTime + at;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  const SOUNDS = {
    click: () => tone(1320, 0.04, { vol: 0.3 }),
    toggle: () => tone(660, 0.08, { type: 'triangle', slide: 990 }),
    start: () => tone(300, 0.14, { type: 'triangle', slide: 1200 }),
    // arg = số nút đã đi qua: càng đi sâu, nốt càng cao
    visit: (depth = 0) => {
      const i = Math.min(depth, 14);
      tone(C5 * Math.pow(2, SCALE[i % 5] / 12 + Math.floor(i / 5)), 0.09, { vol: 0.4 });
    },
    found: () => { tone(988, 0.07); tone(1319, 0.22, { at: 0.07 }); },
    insert: () => {
      tone(N.E5, 0.07);
      tone(N.G5, 0.07, { at: 0.07 });
      tone(N.C6, 0.18, { at: 0.14 });
    },
    danger: () => tone(220, 0.2, { type: 'sawtooth', slide: 110, vol: 0.45 }),
    rotate: () => noise(0.26, { from: 300, to: 3200, vol: 0.5 }),
    done: () => {
      [N.C5, N.E5, N.G5].forEach((f, i) => tone(f, 0.1, { at: i * 0.09, vol: 0.4 }));
      tone(N.C6, 0.3, { at: 0.27, vol: 0.4 });
    },
    error: () => {
      tone(150, 0.1, { vol: 0.5 });
      tone(110, 0.18, { at: 0.12, vol: 0.5 });
    }
  };

  function play(name, arg) {
    if (performance.now() < hushUntil) return;
    if (!ensure()) return;
    const fn = SOUNDS[name];
    if (fn) fn(arg);
  }

  // Chọn tiếng theo trạng thái của một bước mô phỏng.
  function step(nodeStates, statusText) {
    const states = Object.values(nodeStates || {});
    if (!states.length) return;
    const now = performance.now();
    if (now - lastStepAt < 45) return; // kéo thanh thời gian không bị "xả" âm thanh
    lastStepAt = now;

    const text = (statusText || '').toLowerCase();
    if (states.includes('found') && /xoay|rotation/.test(text)) return play('rotate');
    if (states.includes('danger')) return play('danger');
    if (states.includes('found')) return play(/chèn|insert/.test(text) ? 'insert' : 'found');
    if (states.includes('active')) return play('visit', states.filter((s) => s === 'visited').length);
  }

  function hush(ms) {
    hushUntil = performance.now() + ms;
  }

  function setOn(value) {
    on = value;
    try { localStorage.setItem(STORE_KEY, on ? 'on' : 'off'); } catch (_) { /* bỏ qua */ }
    const btn = document.getElementById('btn-sfx');
    if (btn) {
      btn.textContent = on ? 'SFX ON' : 'SFX OFF';
      btn.setAttribute('aria-pressed', String(on));
    }
    if (on) play('toggle');
  }

  function toggle() {
    setOn(!on);
  }

  window.SFX = { play, step, hush, toggle, isOn: () => on };

  document.addEventListener('DOMContentLoaded', () => {
    setOn(on);
    // Mọi nút bấm đều có tiếng "tick"; nút nào muốn tiếng khác thì gắn data-sfx.
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || btn.disabled || btn.id === 'btn-sfx') return;
      play(btn.dataset.sfx || 'click');
    });
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyM' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
      toggle();
    });
    document.getElementById('btn-sfx').addEventListener('click', toggle);
  });
})();
