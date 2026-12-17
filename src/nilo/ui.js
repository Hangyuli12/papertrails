// Cloud Valley overlay UI (plain DOM over the canvas): title page, story dialogue, goal banner, the big Puff button,
// a target marker, WHOOSH lettering, sky tints and the end page. Large, touch-first controls for small hands.
const BASE = import.meta.env.BASE_URL;
const IMG = (card) => BASE + 'nilo/' + card + '.webp';

const CSS = `
@font-face { font-family: 'NiloRound'; src: url('${BASE}nilo/fonts/Nunito-Bold.ttf') format('truetype'); font-display: swap; }
@font-face { font-family: 'NiloTitle'; src: url('${BASE}nilo/fonts/Fraunces-Bold.ttf') format('truetype'); font-display: swap; }
.nilo-ui { position: fixed; inset: 0; pointer-events: none; z-index: 10; font-family: 'NiloRound', 'Nunito', system-ui, sans-serif; color: #3d2c1e;
  -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
.nilo-ui * { box-sizing: border-box; }
.nilo-ui button { font-family: inherit; cursor: pointer; pointer-events: auto; }
html, body, canvas#atlas { cursor: auto !important; }

/* title + end pages */
.nilo-page { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: auto;
  background: radial-gradient(ellipse at 50% 40%, rgba(255,250,238,0.55), rgba(140,180,225,0.55)); transition: opacity 0.8s ease; }
.nilo-page.hide { opacity: 0; pointer-events: none; }
.nilo-card { background: #fffaf0; border-radius: 28px; padding: clamp(22px, 4vw, 40px) clamp(24px, 5vw, 56px); text-align: center; max-width: min(560px, 92vw);
  box-shadow: 0 2px 0 #e9dcc4, 0 18px 50px rgba(40,60,90,0.28); border: 3px solid #fff; position: relative; }
.nilo-card h1 { font-family: 'NiloTitle', Georgia, serif; font-size: clamp(30px, 6vw, 50px); line-height: 1.05; margin: 8px 0 6px; color: #2f6b3a; }
.nilo-card p { font-size: clamp(16px, 2.6vw, 20px); margin: 6px 0 18px; color: #6b5640; }
.nilo-card .art { display: flex; justify-content: center; align-items: flex-end; gap: 6px; margin-top: -86px; }
.nilo-card .art img { height: clamp(90px, 18vw, 130px); filter: drop-shadow(0 6px 6px rgba(0,0,0,0.18)); }
.nilo-card .art img.small { height: clamp(60px, 11vw, 80px); margin-bottom: 30px; }
.nilo-btn { display: inline-block; border: none; border-radius: 999px; padding: 14px 34px; margin: 6px; font-size: clamp(19px, 3vw, 24px);
  background: #5fae4e; color: #fff; box-shadow: 0 4px 0 #3f8a37, 0 8px 18px rgba(40,80,40,0.25); transition: transform 0.1s; }
.nilo-btn:active { transform: translateY(3px); box-shadow: 0 1px 0 #3f8a37; }
.nilo-btn.alt { background: #f1a7b8; box-shadow: 0 4px 0 #d07f93, 0 8px 18px rgba(120,40,60,0.2); }
.nilo-card .link { display: block; margin-top: 14px; font-size: 16px; color: #2f6b3a; text-decoration: none; pointer-events: auto; }
.nilo-card .link b { text-decoration: underline; }

/* dialogue */
.nilo-talk { position: fixed; inset: 0; pointer-events: auto; display: flex; align-items: flex-end; justify-content: center; padding: 0 12px calc(18px + env(safe-area-inset-bottom)); }
.nilo-talk.hide { display: none; }
.nilo-bubble { position: relative; width: min(720px, 100%); background: #fffaf0; border-radius: 26px; padding: 18px 22px 18px 132px; min-height: 118px;
  box-shadow: 0 2px 0 #e9dcc4, 0 14px 40px rgba(40,60,90,0.25); border: 3px solid #fff; animation: niloIn 0.25s ease-out; }
.nilo-bubble.narrator { padding-left: 26px; background: #fdf6e3; font-style: italic; }
.nilo-bubble img { position: absolute; left: 10px; bottom: 8px; width: 116px; height: 130px; object-fit: contain; filter: drop-shadow(0 5px 5px rgba(0,0,0,0.18)); }
.nilo-bubble .who { font-size: 15px; letter-spacing: 0.08em; text-transform: uppercase; color: #5fae4e; margin-bottom: 4px; }
.nilo-bubble .who.cloud { color: #e07a97; } .nilo-bubble .who.baker { color: #c46a3a; }
.nilo-bubble .line { font-size: clamp(19px, 3.2vw, 25px); line-height: 1.3; }
.nilo-bubble .next { position: absolute; right: 16px; bottom: 10px; font-size: 22px; color: #5fae4e; animation: niloNudge 1s ease-in-out infinite; }
@keyframes niloIn { from { transform: translateY(16px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes niloNudge { 50% { transform: translateX(5px); } }
@media (max-width: 560px) { .nilo-bubble { padding-left: 96px; } .nilo-bubble img { width: 84px; height: 100px; } }

/* goal banner */
.nilo-goal { position: fixed; top: calc(12px + env(safe-area-inset-top)); left: 50%; transform: translateX(-50%); background: rgba(255,250,240,0.95); border-radius: 999px;
  padding: 10px 22px 10px 16px; font-size: clamp(16px, 2.6vw, 20px); box-shadow: 0 6px 20px rgba(40,60,90,0.2); display: flex; gap: 10px; align-items: center; max-width: 92vw;
  transition: opacity 0.4s, transform 0.4s; }
.nilo-goal.hide { opacity: 0; transform: translate(-50%, -20px); }
.nilo-goal .star { font-size: 22px; }

/* puff button */
.nilo-puff { position: fixed; right: calc(22px + env(safe-area-inset-right)); bottom: calc(22px + env(safe-area-inset-bottom)); width: 112px; height: 112px; border-radius: 50%;
  border: 4px solid #fff; background: #8fd0ef; box-shadow: 0 5px 0 #5ea8cc, 0 10px 24px rgba(30,70,110,0.3); display: flex; flex-direction: column; align-items: center; justify-content: center;
  font-size: 17px; color: #fff; text-shadow: 0 1px 2px rgba(0,60,100,0.4); touch-action: none; transition: transform 0.1s, opacity 0.3s; }
.nilo-puff img { width: 64px; height: 56px; object-fit: contain; margin-top: -6px; pointer-events: none; }
.nilo-puff.down { transform: scale(0.94) translateY(3px); box-shadow: 0 2px 0 #5ea8cc; }
.nilo-puff.hide { opacity: 0; pointer-events: none; }
.nilo-puff.glow { animation: niloGlow 1.2s ease-in-out infinite; }
.nilo-puff svg { position: absolute; inset: -8px; width: calc(100% + 16px); height: calc(100% + 16px); pointer-events: none; }
@keyframes niloGlow { 50% { box-shadow: 0 5px 0 #5ea8cc, 0 0 0 12px rgba(255,255,255,0.55), 0 10px 24px rgba(30,70,110,0.3); } }

/* small round buttons top-right */
.nilo-hud { position: fixed; top: calc(12px + env(safe-area-inset-top)); right: calc(12px + env(safe-area-inset-right)); display: flex; gap: 8px; }
.nilo-hud button { width: 48px; height: 48px; border-radius: 50%; border: 3px solid #fff; background: rgba(255,250,240,0.92); font-size: 22px; box-shadow: 0 4px 14px rgba(40,60,90,0.2); }
.nilo-hud.hide { display: none; }

/* marker */
.nilo-marker { position: fixed; left: 0; top: 0; width: 46px; height: 46px; margin: -46px 0 0 -23px; pointer-events: none; transition: opacity 0.3s; }
.nilo-marker.hide { opacity: 0; }
.nilo-marker i { display: block; width: 100%; height: 100%; background: #ffd84d; border: 3px solid #fff; border-radius: 50% 50% 50% 0; transform: rotate(-45deg);
  box-shadow: 0 4px 10px rgba(0,0,0,0.25); animation: niloBob 1s ease-in-out infinite; }
.nilo-marker i::after { content: '★'; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; transform: rotate(45deg); color: #fff; font-style: normal; font-size: 20px; }
@keyframes niloBob { 50% { translate: 0 -8px; } }

/* WHOOSH lettering + sky */
.nilo-whoosh { position: fixed; left: 50%; top: 38%; transform: translate(-50%, -50%); font-family: 'NiloTitle', Georgia, serif; font-size: clamp(48px, 12vw, 120px); color: #fff;
  -webkit-text-stroke: 4px #7fb3dc; paint-order: stroke fill; letter-spacing: 0.06em; opacity: 0; pointer-events: none; white-space: nowrap; }
.nilo-whoosh.go { animation: niloWhoosh 1.4s ease-out; }
@keyframes niloWhoosh { 0% { opacity: 0; transform: translate(-80%, -50%) scale(0.6) rotate(-6deg); } 20% { opacity: 1; } 70% { opacity: 1; } 100% { opacity: 0; transform: translate(-20%, -55%) scale(1.1) rotate(3deg); } }
.nilo-sky { position: fixed; inset: 0; pointer-events: none; opacity: 0; transition: opacity 2.5s ease; mix-blend-mode: multiply; }
.nilo-fade { position: fixed; inset: 0; pointer-events: none; opacity: 0; background: #fffaf0; transition: opacity 0.6s ease; }
.nilo-toast { position: fixed; left: 50%; top: 22%; transform: translateX(-50%); background: rgba(255,250,240,0.95); border-radius: 18px; padding: 10px 20px; font-size: clamp(17px, 2.8vw, 22px);
  box-shadow: 0 6px 20px rgba(40,60,90,0.2); opacity: 0; transition: opacity 0.3s; pointer-events: none; white-space: nowrap; }
.nilo-toast.on { opacity: 1; }
`;

const NAMES = { nilo: 'Nilo', cloud: 'Little Cloud', baker: 'Baker', narrator: '' };

export function createUI() {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.className = 'nilo-ui';
  root.innerHTML = `
    <div class="nilo-sky"></div>
    <div class="nilo-marker hide"><i></i></div>
    <div class="nilo-goal hide"><span class="star">⭐</span><span class="text"></span></div>
    <div class="nilo-hud hide"><button class="sound" aria-label="Sound">🔊</button><button class="sun" aria-label="Day or night">🌙</button></div>
    <button class="nilo-puff hide" aria-label="Puff"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-dasharray="289" stroke-dashoffset="289" transform="rotate(-90 50 50)"/></svg><img src="${IMG('nilo_blow')}" alt="">Puff</button>
    <div class="nilo-whoosh">WHOOOOSH!</div>
    <div class="nilo-toast"></div>
    <div class="nilo-talk hide"><div class="nilo-bubble"><img alt=""><div class="who"></div><div class="line"></div><div class="next">▶</div></div></div>
    <div class="nilo-fade"></div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const talk = $('.nilo-talk'); const bubble = $('.nilo-bubble'); const who = $('.who'); const line = $('.line'); const portrait = $('.nilo-bubble img');
  const goalEl = $('.nilo-goal'); const marker = $('.nilo-marker');
  const puffBtn = $('.nilo-puff'); const ring = puffBtn.querySelector('circle');
  const whoosh = $('.nilo-whoosh'); const sky = $('.nilo-sky'); const fade = $('.nilo-fade'); const toastEl = $('.nilo-toast');
  const hud = $('.nilo-hud');

  // ---- dialogue: tap anywhere / Enter / Space to go on ----
  let advance = null;
  talk.addEventListener('pointerdown', (e) => { e.preventDefault(); if (advance) advance(); });
  window.addEventListener('keydown', (e) => {
    if (advance && (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')) { e.preventDefault(); e.stopPropagation(); advance(); }
  }, true);

  // ---- puff button: press / release, also Space ----
  const puffHandlers = { down: null, up: null };
  let pressed = false;
  const press = () => { if (pressed || puffBtn.classList.contains('hide')) return; pressed = true; puffBtn.classList.add('down'); if (puffHandlers.down) puffHandlers.down(); };
  const release = () => { if (!pressed) return; pressed = false; puffBtn.classList.remove('down'); if (puffHandlers.up) puffHandlers.up(); };
  puffBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); puffBtn.setPointerCapture(e.pointerId); press(); });
  puffBtn.addEventListener('pointerup', (e) => { e.preventDefault(); release(); });
  puffBtn.addEventListener('pointercancel', release);
  puffBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => { if (e.code === 'Space' && !advance && !e.repeat) { e.preventDefault(); press(); } });
  window.addEventListener('keyup', (e) => { if (e.code === 'Space') { e.preventDefault(); release(); } });

  let toastTimer = 0;
  const ui = {
    root,
    /** Title page. buttons = [{ label, value, alt }]; resolves with the value of the button pressed. */
    page({ title, text, art = [], buttons, link = false }) {
      return new Promise((resolve) => {
        const el = document.createElement('div');
        el.className = 'nilo-page';
        el.innerHTML = `<div class="nilo-card"><div class="art">${art.map((a) => `<img class="${a.small ? 'small' : ''}" src="${IMG(a.card)}" alt="">`).join('')}</div>
          <h1>${title}</h1><p>${text}</p><div class="btns"></div>
          ${link ? '<a class="link" href="https://talepine.com" target="_blank" rel="noopener">Read the story at <b>talepine.com</b></a>' : ''}</div>`;
        const btns = el.querySelector('.btns');
        for (const b of buttons) {
          const btn = document.createElement('button');
          btn.className = 'nilo-btn' + (b.alt ? ' alt' : '');
          btn.textContent = b.label;
          btn.addEventListener('click', () => { el.classList.add('hide'); setTimeout(() => el.remove(), 900); resolve(b.value); });
          btns.appendChild(btn);
        }
        root.appendChild(el);
      });
    },
    /** One line of dialogue; resolves when the reader taps on. speaker: nilo | cloud | baker | narrator */
    say(speaker, text, card) {
      return new Promise((resolve) => {
        talk.classList.remove('hide');
        bubble.classList.toggle('narrator', speaker === 'narrator');
        who.className = 'who ' + speaker;
        who.textContent = NAMES[speaker] || '';
        line.innerHTML = text;
        if (card && speaker !== 'narrator') { portrait.src = IMG(card); portrait.style.display = ''; } else portrait.style.display = 'none';
        bubble.style.animation = 'none'; void bubble.offsetWidth; bubble.style.animation = '';
        const t0 = performance.now();
        advance = () => {
          if (performance.now() - t0 < 350) return; // no accidental double taps
          advance = null;
          talk.classList.add('hide');
          resolve();
        };
        advance.resolve = resolve;
      });
    },
    get talking() { return !!advance; },
    /** Go on without a tap (tests / ?autotalk=1). */
    skip() { if (advance) { const a = advance; advance = null; talk.classList.add('hide'); a.resolve && a.resolve(); } },
    goal(text) {
      if (!text) { goalEl.classList.add('hide'); return; }
      goalEl.querySelector('.text').innerHTML = text;
      goalEl.classList.remove('hide');
    },
    /** Screen position (px) of the marker, or null to hide it. */
    marker(x, y, show) {
      if (!show) { marker.classList.add('hide'); return; }
      marker.classList.remove('hide');
      marker.style.transform = `translate(${x}px, ${y}px)`;
    },
    puff: {
      on(down, up) { puffHandlers.down = down; puffHandlers.up = up; },
      show(v) { puffBtn.classList.toggle('hide', !v); if (!v) release(); },
      glow(v) { puffBtn.classList.toggle('glow', !!v); },
      /** progress ring 0..1 (holding) */
      ring(u) { ring.style.strokeDashoffset = String(289 * (1 - Math.max(0, Math.min(1, u)))); },
      get pressed() { return pressed; },
    },
    whoosh(text = 'WHOOOOSH!') { whoosh.textContent = text; whoosh.classList.remove('go'); void whoosh.offsetWidth; whoosh.classList.add('go'); },
    /** Colour wash over the scene: css background + opacity. */
    sky(background, opacity) { if (background) sky.style.background = background; sky.style.opacity = String(opacity); },
    flash(on) { fade.style.opacity = on ? '1' : '0'; },
    toast(text, ms = 2200) {
      toastEl.innerHTML = text; toastEl.classList.add('on');
      clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), ms);
    },
    hud(show, { onSound, onSun } = {}) {
      hud.classList.toggle('hide', !show);
      if (onSound) hud.querySelector('.sound').onclick = () => { hud.querySelector('.sound').textContent = onSound() ? '🔊' : '🔈'; };
      if (onSun) hud.querySelector('.sun').onclick = () => { hud.querySelector('.sun').textContent = onSun() ? '☀️' : '🌙'; };
    },
  };
  return ui;
}
