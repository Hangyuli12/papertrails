// ?stats=1: a small on-screen read-out for slow devices. fps (average and the slowest frame of the last two
// seconds), milliseconds of JavaScript in update and in render (the GPU's own time shows up as the gap between
// those and the frame time), the canvas size in real pixels and the quality level.
export function createStats(renderer, quality) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:30;background:rgba(0,0,0,0.72);color:#fff;font:12px/1.35 ui-monospace,Menlo,monospace;padding:6px 8px;border-radius:8px;pointer-events:none;white-space:pre';
  document.body.appendChild(el);
  const sum = { update: 0, render: 0 };
  let frames = 0; let worst = 0; let last = performance.now(); let since = last;
  return {
    time(name, fn) {
      const t0 = performance.now();
      fn();
      const t1 = performance.now();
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
        + `quality ${quality}`;
      sum.update = 0; sum.render = 0; frames = 0; worst = 0; since = t1;
    },
  };
}
