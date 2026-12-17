// Animation loop with a capped variable timestep.

export function createLoop({ update, render, maxDt = 1 / 20 }) {
  let raf = 0;
  let running = false;
  let last = 0;
  let time = 0;
  let frame = 0;
  let stride = 1; // 2 = every other screen refresh (a steady 30 on a 60 Hz screen)
  let tickN = 0;

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (stride > 1 && tickN++ % stride) return;
    const raw = last ? now - last : 1000 / 60;
    last = now;
    const dt = Math.min(raw / 1000, maxDt);
    time += dt;
    frame++;
    update(dt);
    render(dt);
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(tick);
    },
    /** Run update + render on every n-th screen refresh only. */
    setStride(n) { stride = Math.max(1, n | 0); },
    get stride() { return stride; },
    stop() { running = false; cancelAnimationFrame(raf); },
    get time() { return time; },
    get frame() { return frame; },
  };
}
