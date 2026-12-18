// Overlay UI (plain DOM over the canvas): title page, story dialogue, goal banner, the big action button,
// a target marker, WHOOSH lettering, sky tints and the end page. Large, touch-first controls for small hands.
import { BASE, BOOK_BASE, book } from './book.js';

const IMG = (card) => BOOK_BASE + card + '.webp';

const CSS = `
@font-face { font-family: 'NiloRound'; src: url('${BASE}kit/fonts/Nunito-Bold.ttf') format('truetype'); font-display: swap; }
@font-face { font-family: 'NiloTitle'; src: url('${BASE}kit/fonts/Fraunces-Bold.ttf') format('truetype'); font-display: swap; }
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

/* action button */
.nilo-act { position: fixed; right: calc(22px + env(safe-area-inset-right)); bottom: calc(22px + env(safe-area-inset-bottom)); width: 112px; height: 112px; border-radius: 50%;
  border: 4px solid #fff; background: #8fd0ef; box-shadow: 0 5px 0 #5ea8cc, 0 10px 24px rgba(30,70,110,0.3); display: flex; flex-direction: column; align-items: center; justify-content: center;
  font-size: 17px; color: #fff; text-shadow: 0 1px 2px rgba(0,60,100,0.4); touch-action: none; transition: transform 0.1s, opacity 0.3s; }
.nilo-act img { width: 64px; height: 56px; object-fit: contain; margin-top: -6px; pointer-events: none; }
.nilo-act.down { transform: scale(0.94) translateY(3px); box-shadow: 0 2px 0 #5ea8cc; }
.nilo-act.hide { opacity: 0; pointer-events: none; }
.nilo-act.glow { animation: niloGlow 1.2s ease-in-out infinite; }
.nilo-act svg { position: absolute; inset: -8px; width: calc(100% + 16px); height: calc(100% + 16px); pointer-events: none; }
@keyframes niloGlow { 50% { box-shadow: 0 5px 0 #5ea8cc, 0 0 0 12px rgba(255,255,255,0.55), 0 10px 24px rgba(30,70,110,0.3); } }

/* small round buttons top-right */
.nilo-hud { position: fixed; top: calc(12px + env(safe-area-inset-top)); right: calc(12px + env(safe-area-inset-right)); display: flex; gap: 8px; }
.nilo-hud button { width: 48px; height: 48px; border-radius: 50%; border: 3px solid #fff; background: rgba(255,250,240,0.92); font-size: 22px; box-shadow: 0 4px 14px rgba(40,60,90,0.2); }
.nilo-hud.hide, .nilo-hud .hide { display: none; }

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

/* zoom buttons (right side, above the action button) */
.nilo-hud, .nilo-zoom { z-index: 3; }
.nilo-coach, .nilo-hand { z-index: 4; }
.nilo-menu { z-index: 6; }
.nilo-zoom { position: fixed; right: calc(14px + env(safe-area-inset-right)); top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; gap: 10px; }
.nilo-zoom button { width: 52px; height: 52px; border-radius: 50%; border: 3px solid #fff; background: rgba(255,250,240,0.92); font-size: 30px; line-height: 1; color: #3d6b3a;
  box-shadow: 0 4px 14px rgba(40,60,90,0.2); display: flex; align-items: center; justify-content: center; padding: 0; }
.nilo-zoom button:disabled { opacity: 0.45; }
.nilo-zoom.hide { display: none; }
.nilo-stickers { position: fixed; top: calc(12px + env(safe-area-inset-top)); left: calc(12px + env(safe-area-inset-left)); background: rgba(255,250,240,0.92); border: 3px solid #fff;
  border-radius: 999px; padding: 4px 14px 4px 6px; display: flex; align-items: center; gap: 6px; font-size: 18px; box-shadow: 0 4px 14px rgba(40,60,90,0.2); transition: transform 0.2s; }
.nilo-stickers img { width: 34px; height: 30px; object-fit: contain; }
.nilo-stickers.hide { display: none; }
.nilo-stickers.pop { transform: scale(1.18); }

/* coach marks: a speech-bubble tip pointing at a control, and a tapping hand */
.nilo-coach { position: fixed; max-width: min(330px, 80vw); background: #2f6b3a; color: #fff; border-radius: 18px; padding: 12px 16px; font-size: clamp(16px, 2.6vw, 19px); line-height: 1.3;
  box-shadow: 0 8px 24px rgba(20,50,30,0.3); opacity: 0; transition: opacity 0.35s, transform 0.35s; pointer-events: none; }
.nilo-coach.on { opacity: 1; }
.nilo-coach::after { content: ''; position: absolute; width: 16px; height: 16px; background: #2f6b3a; transform: rotate(45deg); }
.nilo-coach.at-action { right: calc(150px + env(safe-area-inset-right)); bottom: calc(46px + env(safe-area-inset-bottom)); }
.nilo-coach.at-action::after { right: -7px; bottom: 30px; }
.nilo-coach.at-zoom { right: calc(84px + env(safe-area-inset-right)); top: 50%; transform: translateY(-50%); }
.nilo-coach.at-zoom::after { right: -7px; top: calc(50% - 8px); }
.nilo-coach.at-top { left: 50%; top: calc(74px + env(safe-area-inset-top)); transform: translateX(-50%); text-align: center; }
.nilo-coach.at-top::after { left: calc(50% - 8px); top: -7px; }
.nilo-coach.at-mid { left: 50%; bottom: 30%; transform: translateX(-50%); text-align: center; }
.nilo-coach.at-mid::after { display: none; }
.nilo-coach kbd { display: inline-block; background: #fff; color: #2f6b3a; border-radius: 6px; padding: 0 7px; margin: 0 2px; font-family: inherit; font-size: 0.9em; box-shadow: 0 2px 0 #b9d8b4; }
.nilo-hand { position: fixed; left: 0; top: 0; font-size: 46px; pointer-events: none; opacity: 0; transition: opacity 0.3s; filter: drop-shadow(0 4px 4px rgba(0,0,0,0.25)); }
.nilo-hand.on { opacity: 1; }
.nilo-hand span { display: block; animation: niloTap 1.3s ease-in-out infinite; transform-origin: 30% 10%; }
.nilo-hand.hold span { animation: niloHold 2.2s ease-in-out infinite; }
@keyframes niloTap { 0%, 100% { transform: translate(8px, 14px) scale(1); } 40% { transform: translate(0, 0) scale(0.88); } 55% { transform: translate(0, 0) scale(0.88); } }
@keyframes niloHold { 0%, 100% { transform: translate(8px, 14px) scale(1); } 20%, 80% { transform: translate(0, 0) scale(0.86); } }
.nilo-marker.nudge i { animation: niloBob 0.5s ease-in-out infinite; }
.nilo-marker.nudge::before { content: ''; position: absolute; left: 50%; top: 50%; width: 90px; height: 90px; margin: -45px; border-radius: 50%; border: 4px solid #ffd84d;
  animation: niloRipple 1.2s ease-out infinite; }
@keyframes niloRipple { from { transform: scale(0.3); opacity: 1; } to { transform: scale(1.3); opacity: 0; } }

/* subtitles off: the bubble keeps the speaker and the arrow, not the words */
.nilo-bubble.nosubs { min-height: 0; width: auto; padding: 12px 56px 12px 120px; }
.nilo-bubble.nosubs .line { display: none; }
.nilo-bubble.nosubs.narrator { padding-left: 24px; }
.nilo-bubble.nosubs.narrator .who::before { content: '📖'; font-size: 22px; letter-spacing: 0; }
.nilo-bubble .speaking { position: absolute; right: 18px; top: 12px; font-size: 15px; opacity: 0; }
.nilo-bubble.voiced .speaking { opacity: 0.7; animation: niloPulse 0.9s ease-in-out infinite; }
@keyframes niloPulse { 50% { opacity: 0.25; } }

@media (max-width: 640px) {
  .nilo-goal { left: calc(10px + env(safe-area-inset-left)); transform: none; max-width: calc(100vw - 136px); padding: 8px 14px 8px 10px; }
  .nilo-goal.hide { transform: translateY(-20px); }
  .nilo-coach.at-top { top: auto; bottom: calc(160px + env(safe-area-inset-bottom)); }
  .nilo-coach.at-top::after { display: none; }
  .nilo-coach.at-action { right: calc(16px + env(safe-area-inset-right)); bottom: calc(150px + env(safe-area-inset-bottom)); }
  .nilo-coach.at-action::after { right: 46px; bottom: -7px; }
}

/* menu / settings */
.nilo-menu { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: auto; background: rgba(60,80,110,0.35); padding: 14px; }
.nilo-menu.hide { display: none; }
.nilo-menu .nilo-card { width: min(520px, 100%); max-height: calc(100vh - 28px); max-height: calc(100dvh - 28px); overflow-y: auto; text-align: left; padding: 22px clamp(18px, 4vw, 34px); }
.nilo-menu h2 { font-family: 'NiloTitle', Georgia, serif; color: #2f6b3a; margin: 0 0 6px; font-size: 30px; text-align: center; }
.nilo-menu h3 { font-size: 15px; letter-spacing: 0.08em; text-transform: uppercase; color: #9a8366; margin: 18px 0 8px; }
.nilo-menu .row { display: flex; align-items: center; gap: 12px; margin: 8px 0; font-size: 18px; }
.nilo-menu .row label { flex: 0 0 96px; }
.nilo-menu input[type=range] { flex: 1; accent-color: #5fae4e; height: 28px; pointer-events: auto; }
.nilo-menu .toggle { margin-left: auto; width: 62px; height: 34px; border-radius: 999px; border: none; background: #d9cdb8; position: relative; transition: background 0.2s; flex: 0 0 auto; }
.nilo-menu .toggle::after { content: ''; position: absolute; left: 4px; top: 4px; width: 26px; height: 26px; border-radius: 50%; background: #fff; transition: left 0.2s; box-shadow: 0 2px 4px rgba(0,0,0,0.2); }
.nilo-menu .toggle.on { background: #5fae4e; }
.nilo-menu .toggle.on::after { left: 32px; }
.nilo-menu .seg { display: flex; gap: 6px; flex-wrap: wrap; }
.nilo-menu .seg button, .nilo-menu .chapters button { border: 2px solid #e5d8c0; background: #fff; border-radius: 14px; padding: 8px 12px; font-size: 16px; color: #5b4632; }
.nilo-menu .seg button.on { background: #5fae4e; border-color: #5fae4e; color: #fff; }
.nilo-menu .chapters { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.nilo-menu .chapters button { text-align: left; }
.nilo-menu .chapters button:disabled { opacity: 0.4; }
.nilo-menu .chapters b { color: #2f6b3a; }
.nilo-menu .note { font-size: 14px; color: #9a8366; margin: 4px 0 0; }
.nilo-menu .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 18px; }
.nilo-menu .actions .nilo-btn { padding: 11px 22px; font-size: 18px; margin: 0; }
.nilo-menu .actions .nilo-btn.plain { background: #fff; color: #8b6f52; box-shadow: 0 3px 0 #e5d8c0; border: 2px solid #e5d8c0; }
.nilo-menu .nilo-card { width: min(400px, 100%); }
.nilo-menu .list { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
.nilo-menu .list .nilo-btn { margin: 0 0 6px; }
.nilo-menu .item { display: flex; align-items: center; gap: 12px; width: 100%; border: 2px solid #e5d8c0; background: #fff; border-radius: 16px; padding: 11px 14px; font-size: 19px; color: #5b4632; text-align: left; }
.nilo-menu .item i { font-style: normal; width: 28px; text-align: center; }
.nilo-menu .item u { text-decoration: none; margin-left: auto; color: #b9a98e; font-size: 24px; line-height: 1; }
.nilo-menu .nilo-btn.wide { display: block; width: 100%; margin: 10px 0 14px; }
.nilo-menu .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 16px; }
.nilo-menu .grid .item { padding: 10px 10px; font-size: 17px; gap: 8px; }
.nilo-menu .row { margin: 12px 0; }
.nilo-menu .row label { flex: 0 0 112px; white-space: nowrap; }
.nilo-menu .note.ver { text-align: center; margin-top: 12px; font-size: 12px; opacity: 0.7; }
.nilo-menu .back { position: absolute; left: 12px; top: 10px; width: 40px; height: 40px; border-radius: 50%; border: none; background: #f3ead9; font-size: 26px; line-height: 1; color: #8b6f52; }
.nilo-menu .note.big { font-size: 17px; text-align: center; margin: 14px 0; }
.nilo-menu .row { margin: 16px 0; }
@media (max-height: 520px) { .nilo-menu .list { display: grid; grid-template-columns: 1fr 1fr; } .nilo-menu .list .nilo-btn { grid-column: 1 / -1; } .nilo-menu .nilo-card { width: min(560px, 100%); padding-top: 14px; padding-bottom: 14px; } }
.nilo-menu .close { position: absolute; right: 12px; top: 10px; width: 40px; height: 40px; border-radius: 50%; border: none; background: #f3ead9; font-size: 20px; color: #8b6f52; }
`;


export function createUI() {
  const SPEAKERS = book.speakers; // id -> { name, color }
  const ACT = book.action; // { label, card, loud }
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.className = 'nilo-ui';
  root.innerHTML = `
    <div class="nilo-sky"></div>
    <div class="nilo-marker hide"><i></i></div>
    <div class="nilo-goal hide"><span class="star">⭐</span><span class="text"></span></div>
    <div class="nilo-hud hide"><button class="sun hide" aria-label="Day or night">🌙</button><button class="sound" aria-label="Sound">🔊</button><button class="menu" aria-label="Menu and settings">⚙️</button></div>
    <div class="nilo-zoom hide"><button class="in" aria-label="Zoom in">+</button><button class="out" aria-label="Zoom out">−</button></div>
    <div class="nilo-stickers hide"><img src="${book.stickers ? IMG(book.stickers.cards[0]) : ''}" alt=""><span></span></div>
    <div class="nilo-coach"></div>
    <div class="nilo-hand"><span>👆</span></div>
    <button class="nilo-act hide" aria-label="${ACT.label}"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-dasharray="289" stroke-dashoffset="289" transform="rotate(-90 50 50)"/></svg><img src="${IMG(ACT.card)}" alt="">${ACT.label}</button>
    <div class="nilo-whoosh"></div>
    <div class="nilo-toast"></div>
    <div class="nilo-talk hide"><div class="nilo-bubble"><img alt=""><div class="who"></div><div class="line"></div><div class="next">▶</div></div></div>
    <div class="nilo-fade"></div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const talk = $('.nilo-talk'); const bubble = $('.nilo-bubble'); const who = $('.who'); const line = $('.line'); const portrait = $('.nilo-bubble img');
  const goalEl = $('.nilo-goal'); const marker = $('.nilo-marker');
  const actBtn = $('.nilo-act'); const ring = actBtn.querySelector('circle');
  const whoosh = $('.nilo-whoosh'); const sky = $('.nilo-sky'); const fade = $('.nilo-fade'); const toastEl = $('.nilo-toast');
  const hud = $('.nilo-hud'); const zoomEl = $('.nilo-zoom'); const stickerEl = $('.nilo-stickers'); const coachEl = $('.nilo-coach'); const handEl = $('.nilo-hand');

  // ---- dialogue: tap anywhere / Enter / Space to go on ----
  let advance = null;
  talk.addEventListener('pointerdown', (e) => { e.preventDefault(); if (advance) advance(); });
  window.addEventListener('keydown', (e) => {
    if (advance && (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')) { e.preventDefault(); e.stopPropagation(); advance(); }
  }, true);

  // ---- action button: press / release, also Space ----
  const actHandlers = { down: null, up: null };
  let pressed = false;
  const press = () => { if (pressed || actBtn.classList.contains('hide')) return; pressed = true; actBtn.classList.add('down'); if (actHandlers.down) actHandlers.down(); };
  const release = () => { if (!pressed) return; pressed = false; actBtn.classList.remove('down'); if (actHandlers.up) actHandlers.up(); };
  actBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); actBtn.setPointerCapture(e.pointerId); press(); });
  actBtn.addEventListener('pointerup', (e) => { e.preventDefault(); release(); });
  actBtn.addEventListener('pointercancel', release);
  actBtn.addEventListener('contextmenu', (e) => e.preventDefault());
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
          ${link ? `<a class="link" href="${book.readUrl || 'https://talepine.com'}" target="_blank" rel="noopener">Read the story at <b>talepine.com</b></a>` : ''}</div>`;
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
    /** One line of dialogue; resolves when the reader taps on. speaker: an id from the book's `speakers`, or 'narrator' */
    say(speaker, text, card, { voiced = false, subtitles = true } = {}) {
      return new Promise((resolve) => {
        talk.classList.remove('hide');
        bubble.classList.toggle('narrator', speaker === 'narrator');
        bubble.classList.toggle('voiced', voiced);
        bubble.classList.toggle('nosubs', voiced && !subtitles);
        const sp = SPEAKERS[speaker] || {};
        who.className = 'who ' + speaker;
        who.style.color = sp.color || '';
        who.innerHTML = (sp.name || '') + '<span class="speaking">🔊</span>';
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
    /** The voice has finished: the little speaker icon stops pulsing. */
    spoken() { bubble.classList.remove('voiced'); },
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
    action: {
      on(down, up) { actHandlers.down = down; actHandlers.up = up; },
      show(v) { actBtn.classList.toggle('hide', !v); if (!v) release(); },
      glow(v) { actBtn.classList.toggle('glow', !!v); },
      /** progress ring 0..1 (holding) */
      ring(u) { ring.style.strokeDashoffset = String(289 * (1 - Math.max(0, Math.min(1, u)))); },
      get pressed() { return pressed; },
    },
    whoosh(text = ACT.loud || '') { whoosh.textContent = text; whoosh.classList.remove('go'); void whoosh.offsetWidth; whoosh.classList.add('go'); },
    /** Colour wash over the scene: css background + opacity. */
    sky(background, opacity) { if (background) sky.style.background = background; sky.style.opacity = String(opacity); },
    flash(on) { fade.style.opacity = on ? '1' : '0'; },
    toast(text, ms = 2200) {
      toastEl.innerHTML = text; toastEl.classList.add('on');
      clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), ms);
    },
    /** The corner buttons. free = free play (the day / night button too). */
    hud(show, { free = false } = {}) {
      hud.classList.toggle('hide', !show);
      zoomEl.classList.toggle('hide', !show);
      hud.querySelector('.sun').classList.toggle('hide', !free);
    },
    onHud({ onSound, onSun, onMenu, onZoom }) {
      if (onSound) hud.querySelector('.sound').onclick = () => { ui.soundIcon(onSound()); };
      if (onSun) hud.querySelector('.sun').onclick = () => { hud.querySelector('.sun').textContent = onSun() ? '☀️' : '🌙'; };
      if (onMenu) hud.querySelector('.menu').onclick = onMenu;
      if (onZoom) { zoomEl.querySelector('.in').onclick = () => onZoom(-1); zoomEl.querySelector('.out').onclick = () => onZoom(1); }
    },
    soundIcon(on) { hud.querySelector('.sound').textContent = on ? '🔊' : '🔈'; },
    /** Grey out a zoom button at the end of the range. */
    zoomLimits(atIn, atOut) { zoomEl.querySelector('.in').disabled = atIn; zoomEl.querySelector('.out').disabled = atOut; },
    /** Stickers found (null hides the counter). */
    stickers(n, total) {
      if (n == null) { stickerEl.classList.add('hide'); return; }
      stickerEl.classList.remove('hide');
      const t = stickerEl.querySelector('span');
      if (t.textContent !== `${n} / ${total}`) { t.textContent = `${n} / ${total}`; stickerEl.classList.add('pop'); setTimeout(() => stickerEl.classList.remove('pop'), 250); }
    },
    /** A tip bubble pointing at a control: at = action | zoom | top | mid. null hides it. */
    coach(html, at = 'top') {
      if (!html) { coachEl.classList.remove('on'); return; }
      coachEl.className = 'nilo-coach at-' + at;
      coachEl.innerHTML = html;
      void coachEl.offsetWidth;
      coachEl.classList.add('on');
    },
    /** The tapping hand at a screen point (px), or null to hide it. hold = press-and-hold animation. */
    hand(x, y, { hold = false } = {}) {
      if (x == null) { handEl.classList.remove('on'); return; }
      handEl.classList.add('on');
      handEl.classList.toggle('hold', hold);
      handEl.style.transform = `translate(${x - 14}px, ${y - 4}px)`;
    },
    /** The hand over the action button. */
    handOnAction(hold = false) { const r = actBtn.getBoundingClientRect(); ui.hand(r.left + r.width * 0.5, r.top + r.height * 0.55, { hold }); },
    nudgeMarker(on) { marker.classList.toggle('nudge', !!on); },
    /** Open a panel (an element with .nilo-card inside) as a modal over the game; returns a close function. */
    panel(el) {
      el.classList.add('nilo-menu');
      root.appendChild(el);
      return () => el.remove();
    },
  };
  return ui;
}
