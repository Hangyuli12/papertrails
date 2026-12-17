// ?stats=1: a small on-screen read-out for slow devices. fps (average and the slowest frame of the last two
// seconds), milliseconds of JavaScript in update and in render (the GPU's own time shows up as the gap between
// those and the frame time), the canvas size in real pixels and the quality level.
//
// "Run test" switches one part of the picture off at a time for a few seconds each and lists the frame rate of
// every variant, so a single screenshot from a slow phone says which part costs the time. The second number is
// the time of a frame when the GPU is made to finish it before the next one starts (not rounded to the screen's
// refresh, so it also tells variants apart that all reach 60).
import { QUALITY } from '../core/config.js';

export function createStats(renderer, quality, parts = null) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:30;background:rgba(0,0,0,0.78);color:#fff;font:12px/1.35 ui-monospace,Menlo,monospace;padding:6px 8px;border-radius:8px;white-space:pre;pointer-events:none';
  const el = document.createElement('div');
  const out = document.createElement('div'); // the test's table: stays up after the test
  box.appendChild(out);
  box.appendChild(el);
  document.body.appendChild(box);
  const sum = { update: 0, render: 0 };
  let frames = 0; let worst = 0; let last = performance.now(); let since = last;

  // ---- the test ---------------------------------------------------------------------------------
  let test = null; // { i, phase, t0, frames, finishMs, finishN, undo, rows }
  let skipRender = false;
  const gl = renderer.getContext();
  const q = QUALITY[quality];

  function hide(match) {
    const hidden = [];
    parts.scene.traverse((o) => { if (o.visible && match(o)) hidden.push(o); });
    for (const o of hidden) o.visible = false;
    return () => { for (const o of hidden) o.visible = true; };
  }
  function ratio(r) {
    const was = q.maxDpr;
    q.maxDpr = r; window.dispatchEvent(new Event('resize'));
    return () => { q.maxDpr = was; window.dispatchEvent(new Event('resize')); };
  }
  const VARIANTS = parts ? [
    ['as it is now', () => () => {}],
    ['nothing drawn', () => { skipRender = true; return () => { skipRender = false; }; }],
    ['empty scene', () => hide((o) => o.parent === parts.scene && !o.isLight)],
    ['no shadows', () => { const k = parts.lights.key; const was = k.castShadow; k.castShadow = false; return () => { k.castShadow = was; }; }],
    ['shadows not redrawn', () => { const s = renderer.shadowMap; const was = s.autoUpdate; s.autoUpdate = false; window.__ptFreezeShadows = true; return () => { window.__ptFreezeShadows = false; s.autoUpdate = was; s.needsUpdate = true; }; }],
    ['no blur / grading', () => { parts.post.enabled = false; return () => { parts.post.enabled = true; }; }],
    ['no ground tiles', () => hide((o) => o.name === 'tile-batches')],
    ['no leaves / animals', () => hide((o) => o.name === 'life' || o.name === 'life_animals')],
    ['no paper cards', () => hide((o) => o.name.startsWith('card:') || o.name === 'valley-rim')],
    ['half the pixels', () => ratio(Math.max(0.5, renderer.getPixelRatio() * 0.7))],
    ['sharp (ratio 2)', () => ratio(2)],
  ] : [];
  const SETTLE = 1000; const COUNT = 2000; const FINISH = 0;

  function begin(i) {
    const undo = VARIANTS[i][1]();
    Object.assign(test, { i, phase: 'settle', t0: performance.now(), frames: 0, finishMs: 0, finishN: 0, undo });
  }
  function show(running) {
    const lines = test.rows.map((r) => `${r.name.padEnd(20)} ${String(r.fps).padStart(3)} fps  ${String(r.calls).padStart(4)} draws ${String(Math.round(r.tris / 1000)).padStart(4)}k`);
    if (running) lines.push(`testing: ${VARIANTS[test.i][0]} (${test.i + 1}/${VARIANTS.length})\nplease do not touch the screen`);
    else lines.push(`${renderer.domElement.width} x ${renderer.domElement.height} px  quality ${quality}\ndone - please send a screenshot`);
    out.textContent = lines.join('\n') + '\n';
    if (running) el.textContent = '';
  }
  function step(now) { // once per frame, after render
    const t = test;
    if (t.phase === 'settle') {
      if (now - t.t0 >= SETTLE) { t.phase = 'count'; t.t0 = now; t.frames = 0; }
    } else if (t.phase === 'count') {
      t.frames++;
      if (now - t.t0 >= COUNT) { t.fps = Math.round(t.frames / ((now - t.t0) / 1000)); t.phase = 'finish'; }
    } else if (t.finishN >= FINISH) {
      t.rows.push({ name: VARIANTS[t.i][0], fps: t.fps, ms: (t.finishMs / t.finishN).toFixed(1), calls: t.calls, tris: t.tris });
      t.undo();
      if (t.i + 1 < VARIANTS.length) { begin(t.i + 1); show(true); } else { show(false); test = null; window.__ptTesting = false; parts.stride(t.stride); last = since = now; frames = 0; worst = 0; sum.update = sum.render = 0; button.style.display = ''; window.__ptBench = t.rows; }
    }
  }

  let button = null;
  if (parts) {
    button = document.createElement('button');
    button.textContent = 'Run test';
    button.style.cssText = 'pointer-events:auto;margin-top:6px;font:600 13px system-ui;padding:7px 12px;border-radius:8px;border:0;background:#ffd166;color:#222';
    button.addEventListener('click', () => {
      if (test) return;
      button.style.display = 'none';
      test = { rows: [] };
      window.__ptTesting = true;
      test.stride = parts.stride(); parts.stride(1); // measure unpaced
      begin(0); show(true);
    });
    box.appendChild(button);
  }

  return {
    time(name, fn) {
      const t0 = performance.now();
      if (name === 'render' && test) {
        renderer.info.autoReset = false; renderer.info.reset();
        if (!skipRender) fn();
        test.calls = renderer.info.render.calls; test.tris = renderer.info.render.triangles;
        renderer.info.autoReset = true;
        if (test.phase === 'finish') { // frame time with the GPU made to finish: update + render + finish
          gl.finish();
          const t1 = performance.now();
          test.finishMs += t1 - test.tUpdate; test.finishN++;
        }
        step(performance.now());
        return;
      }
      if (name === 'update' && test) test.tUpdate = t0;
      fn();
      const t1 = performance.now();
      if (test) return;
      sum[name] += t1 - t0;
      if (name !== 'render') return;
      frames++;
      worst = Math.max(worst, t1 - last);
      last = t1;
      if (t1 - since < 2000) return;
      const sec = (t1 - since) / 1000;
      const c = renderer.domElement;
      el.textContent = `${(frames / sec).toFixed(0)} fps  (slowest frame ${worst.toFixed(0)} ms)\n`
        + `update ${(sum.update / frames).toFixed(1)} ms   render ${(sum.render / frames).toFixed(1)} ms\n`
        + `${c.width} x ${c.height} px  ratio ${renderer.getPixelRatio().toFixed(2)} of ${window.devicePixelRatio}\n`
        + `quality ${quality}${parts && parts.stride() > 1 ? '  steady 30' : ''}`;
      sum.update = 0; sum.render = 0; frames = 0; worst = 0; since = t1;
    },
  };
}
