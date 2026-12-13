// game.js — Aurora Ice: state machine, input, fight, shop, log, rendering.

import { SPOTS, BAITS, GEAR, SPECIES, speciesById } from './species.js';
import { Sfx } from './audio.js';
import {
  W, H, ICE_Y, WATER_TOP, drawSky, drawWater, drawIce, drawCamp,
  drawFisher, drawFish, roundRect,
} from './art.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const DEMO = params.has('demo');
const SHOT = params.get('shot');

const NIGHT_SECONDS = 300;
const GOAL_COINS = 500;
const sfx = new Sfx();

const G = {
  t: 0,
  state: 'idle', // idle | waiting | bite | fight | caught | over
  spot: 1,
  bait: 'worm',
  ownedBaits: new Set(['worm']),
  ownedGear: new Set(),
  depth: 0.45,
  coins: 40,
  catches: [],
  totalWorth: 0,
  nightLeft: NIGHT_SECONDS,
  panel: null, // 'shop' | 'log'
  holding: false,
  shake: 0,
  toast: null,
  floaters: [],
  particles: [],
  ambient: [],
  snow: [],
  interested: null,
  waitTimer: 0,
  nibbleTimer: 0,
  biteTimer: 0,
  fight: null,
  caughtCard: null,
  castAnim: 0,
  demoTimer: 0,
  message: 'Pick a hole, then hold SPACE to drop your line.',
};

function rand(a, b) { return a + Math.random() * (b - a); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function spot() { return SPOTS[G.spot]; }
function baitY() { return WATER_TOP + 46 + G.depth * (H - WATER_TOP - 150); }
function dawnMix() { return clamp(1 - G.nightLeft / 55, 0, 1); }

function toast(text, color = '#ffe9a8') {
  G.toast = { text, color, until: G.t + 2.6 };
}
function floater(x, y, text, color = '#ffe9a8', size = 30) {
  G.floaters.push({ x, y, text, color, size, born: G.t });
}
function burst(x, y, n, colors, speed = 260, gravity = 620, size = 5) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const v = rand(speed * 0.25, speed);
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.45,
      life: rand(0.45, 1.05), born: G.t, color: colors[i % colors.length],
      size: rand(size * 0.4, size), gravity,
    });
  }
}

// ------------------------------------------------------------- fish supply

function pickSpecies() {
  const here = spot();
  const pool = [];
  for (const sp of SPECIES) {
    if (!sp.spots.includes(here.id)) continue;
    const mid = (sp.depth[0] + sp.depth[1]) / 2;
    const depthFit = Math.max(0.06, 1 - Math.abs(mid - G.depth) * 1.7);
    let w = sp.rarity * depthFit;
    if (G.bait === 'jig' && mid > 0.55) w *= 2.1;
    if (G.bait === 'spoon' && sp.fight > 0.55) w *= 2.0;
    if (G.bait === 'worm' && sp.fight < 0.4) w *= 1.5;
    pool.push([sp, w]);
  }
  let total = pool.reduce((s, [, w]) => s + w, 0);
  let roll = Math.random() * total;
  for (const [sp, w] of pool) {
    roll -= w;
    if (roll <= 0) return sp;
  }
  return pool[0][0];
}

function spawnAmbient() {
  const pool = SPECIES.filter((f) => f.id !== 'king');
  const sp = pool[Math.floor(Math.random() * pool.length)];
  const dir = Math.random() < 0.5 ? 1 : -1;
  G.ambient.push({
    sp, dir,
    x: dir > 0 ? -90 : W + 90,
    y: WATER_TOP + 60 + ((sp.depth[0] + sp.depth[1]) / 2) * (H - WATER_TOP - 160) + rand(-24, 24),
    speed: rand(26, 58),
    phase: rand(0, 6.28),
    scale: rand(0.55, 0.85),
  });
}

function summonInterested() {
  const sp = pickSpecies();
  const dir = Math.random() < 0.5 ? 1 : -1;
  G.interested = {
    sp, dir,
    x: spot().x + dir * -rand(300, 430),
    y: baitY() + rand(-16, 16),
    phase: rand(0, 6.28),
    mood: 'approach', // approach | circle | nibble | bite
    moodTimer: 0,
    nibblesLeft: Math.floor(rand(0, 3)),
    scale: rand(0.92, 1.12),
  };
}

// ------------------------------------------------------------------- flow

function castLine() {
  if (G.state !== 'idle' || G.panel) return;
  sfx.wake();
  sfx.cast();
  G.state = 'waiting';
  G.castAnim = 0;
  G.waitTimer = rand(2.2, 5.2) * (G.ownedGear.has('lantern') ? 0.5 : 1);
  G.interested = null;
  G.message = 'Watch the shadow. W/S changes depth. Fake nibbles lie.';
  setTimeout(() => sfx.plip(), 260);
}

function reelIn() {
  G.state = 'idle';
  G.interested = null;
  G.message = 'Line up. Pick a hole, then hold SPACE to drop your line.';
}

function startBite() {
  G.state = 'bite';
  G.biteTimer = 0.85 - G.interested.sp.fight * 0.3;
  G.interested.mood = 'bite';
  sfx.bite();
  burst(spot().x, ICE_Y + 2, 16, ['#cfefff', '#ffffff', '#8fd4f2'], 190, 560, 4);
  G.message = 'NOW! SPACE to set the hook!';
}

function setHook() {
  const f = G.interested;
  G.state = 'fight';
  G.fight = {
    sp: f.sp, scale: f.scale, phase: f.phase,
    progress: 0.22, tension: 34,
    surgeState: 'calm', surgeTimer: rand(1.6, 2.8),
    x: f.x, y: f.y, dir: f.dir, clickTimer: 0,
  };
  G.interested = null;
  G.shake = Math.max(G.shake, 7);
  sfx.hook();
  burst(spot().x, ICE_Y + 2, 26, ['#ffffff', '#cfefff', '#ffe9a8'], 280, 640, 5);
  floater(spot().x, ICE_Y - 96, 'HOOKED!', '#ffe9a8', 40);
  G.message = 'Hold SPACE to reel. Let go when it surges or the line snaps.';
}

function loseFish(reason) {
  const sp = G.fight ? G.fight.sp : (G.interested && G.interested.sp);
  G.state = 'idle';
  G.fight = null;
  G.interested = null;
  G.shake = Math.max(G.shake, 5);
  if (reason === 'snap') {
    sfx.snap();
    floater(spot().x, ICE_Y - 90, 'LINE SNAPPED!', '#ff9a8a', 36);
    toast(`The ${sp ? sp.name : 'fish'} took your ${BAITS.find((b) => b.id === G.bait).name} with it.`, '#ffb0a0');
  } else {
    sfx.splash();
    floater(spot().x, ICE_Y - 90, 'IT SLIPPED OFF…', '#bfe3ff', 32);
    toast(`The ${sp ? sp.name : 'fish'} shook the hook. Read the bite, not the nibble.`, '#bfe3ff');
  }
  G.message = 'Shake it off. SPACE to cast again.';
}

function landCatch() {
  const f = G.fight;
  const sp = f.sp;
  const weight = rand(sp.weight[0], sp.weight[1]) * (0.8 + f.scale * 0.35);
  const sizeBonus = 0.75 + (weight - sp.weight[0]) / Math.max(0.1, sp.weight[1] - sp.weight[0]) * 0.7;
  let coins = Math.round(sp.coins * sizeBonus);
  if (G.ownedGear.has('bucket')) coins = Math.round(coins * 1.25);
  const record = { sp: sp.id, name: sp.name, weight, coins, spot: spot().name, at: G.t };
  G.catches.push(record);
  G.totalWorth += coins;
  G.coins += coins;
  G.state = 'caught';
  G.caughtCard = { record, sp, scale: f.scale, born: G.t, leap: 0 };
  G.fight = null;
  G.shake = Math.max(G.shake, sp.fight > 0.8 ? 11 : 7);
  sfx.splash(true);
  sfx.catchFanfare(sp.rarity <= 3);
  setTimeout(() => sfx.coin(), 420);
  burst(spot().x, ICE_Y - 30, 46, ['#ffffff', '#ffe9a8', '#8fe8c8', '#8fd4f2'], 360, 680, 6);
  floater(spot().x, ICE_Y - 170, `+${coins} coins`, '#ffe9a8', 38);
  G.message = 'What a fish. SPACE to cast again, B for the shop, L for the log.';
  if (G.coins >= GOAL_COINS && !G.goalToasted) {
    G.goalToasted = true;
    toast('500 coins! The night is paid for. Keep going for glory.', '#a8ffd8');
  }
}

function endNight() {
  G.state = 'over';
  G.panel = null;
  sfx.dawn();
}

// ------------------------------------------------------------------ update

function update(dt) {
  G.t += dt;
  if (G.state !== 'over' && !SHOT) {
    G.nightLeft -= dt;
    if (G.nightLeft <= 0) {
      G.nightLeft = 0;
      endNight();
    }
  }
  G.shake = Math.max(0, G.shake - dt * 26);
  G.castAnim = Math.min(1, G.castAnim + dt * 2.4);

  // Snow.
  if (G.snow.length < 90 && Math.random() < 0.6) {
    G.snow.push({ x: rand(0, W), y: -6, v: rand(22, 58), sway: rand(0, 6.28), r: rand(1.2, 3) });
  }
  for (const flake of G.snow) {
    flake.y += flake.v * dt;
    flake.x += Math.sin(G.t * 1.4 + flake.sway) * 14 * dt;
  }
  G.snow = G.snow.filter((f) => f.y < ICE_Y + 6);

  // Ambient fish keep the water alive.
  if (G.ambient.length < 7 && Math.random() < dt * 0.8) spawnAmbient();
  for (const f of G.ambient) {
    f.x += f.dir * f.speed * dt;
    f.y += Math.sin(G.t * 1.6 + f.phase) * 7 * dt;
  }
  G.ambient = G.ambient.filter((f) => f.x > -160 && f.x < W + 160);

  G.particles = G.particles.filter((p) => G.t - p.born < p.life);
  for (const p of G.particles) {
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  G.floaters = G.floaters.filter((f) => G.t - f.born < 1.7);

  if (G.panel) return;

  if (G.state === 'waiting') updateWaiting(dt);
  else if (G.state === 'bite') {
    G.biteTimer -= dt;
    if (G.interested) {
      G.interested.x += (spot().x - G.interested.x) * dt * 3;
      G.interested.y += (baitY() - G.interested.y) * dt * 3;
    }
    if (G.biteTimer <= 0) loseFish('slip');
  } else if (G.state === 'fight') updateFight(dt);
  else if (G.state === 'caught') {
    G.caughtCard.leap = Math.min(1, G.caughtCard.leap + dt * 1.5);
    if (G.t - G.caughtCard.born > 3.4) {
      G.state = 'idle';
      G.caughtCard = null;
    }
  }

  if (DEMO) updateDemo(dt);
}

function updateWaiting(dt) {
  if (!G.interested) {
    G.waitTimer -= dt;
    if (G.waitTimer <= 0) summonInterested();
    return;
  }
  const f = G.interested;
  const bx = spot().x;
  const by = baitY();
  f.moodTimer -= dt;
  if (f.mood === 'approach') {
    const tx = bx - f.dir * (f.sp.size * 0.85 + 26);
    f.x += clamp(tx - f.x, -dt * 150, dt * 150);
    f.y += clamp(by - f.y, -dt * 90, dt * 90);
    if (Math.abs(tx - f.x) < 8 && Math.abs(by - f.y) < 8) {
      f.mood = 'circle';
      f.moodTimer = rand(0.9, 2.0);
    }
  } else if (f.mood === 'circle') {
    f.x += Math.sin(G.t * 1.9 + f.phase) * 34 * dt;
    f.y += Math.cos(G.t * 2.3 + f.phase) * 16 * dt;
    if (f.moodTimer <= 0) {
      if (f.nibblesLeft > 0) {
        f.nibblesLeft -= 1;
        f.mood = 'nibble';
        f.moodTimer = 0.42;
        sfx.nibble();
        burst(spot().x, ICE_Y + 2, 5, ['#cfefff', '#ffffff'], 110, 520, 3);
      } else {
        startBite();
      }
    }
  } else if (f.mood === 'nibble') {
    f.x += (bx - f.dir * f.sp.size * 0.4 - f.x) * dt * 7;
    if (f.moodTimer <= 0) {
      f.mood = 'circle';
      f.moodTimer = rand(0.7, 1.6);
    }
  }
}

function updateFight(dt) {
  const f = G.fight;
  const sp = f.sp;
  f.surgeTimer -= dt;
  if (f.surgeState === 'calm' && f.surgeTimer <= 0) {
    f.surgeState = 'warn';
    f.surgeTimer = 0.62;
    sfx.surge();
  } else if (f.surgeState === 'warn' && f.surgeTimer <= 0) {
    f.surgeState = 'surge';
    f.surgeTimer = rand(0.9, 1.5);
    G.shake = Math.max(G.shake, 4);
    burst(spot().x, ICE_Y + 2, 14, ['#ffffff', '#cfefff'], 220, 600, 4);
  } else if (f.surgeState === 'surge' && f.surgeTimer <= 0) {
    f.surgeState = 'calm';
    f.surgeTimer = rand(1.7, 3.1) * (1.15 - sp.fight * 0.5);
  }

  const surging = f.surgeState === 'surge';
  if (G.holding) {
    const reelRate = (G.ownedGear.has('rod') ? 0.175 : 0.13) * (1 - sp.fight * 0.42);
    f.progress += dt * reelRate * (surging ? 0.25 : 1);
    let tensionRate = 24 + sp.fight * 34 + (surging ? 46 : 0);
    if (G.ownedGear.has('line')) tensionRate *= 0.7;
    f.tension += dt * tensionRate;
    f.clickTimer -= dt;
    if (f.clickTimer <= 0) {
      f.clickTimer = 0.09;
      sfx.reelClick();
    }
  } else {
    f.tension -= dt * 40;
    f.progress -= dt * (surging ? 0.055 : 0.02);
  }
  f.tension = clamp(f.tension, 4, 130);
  f.progress = clamp(f.progress, 0.02, 1.05);

  // The fish thrashes under the hole, closer as progress grows.
  const homeX = spot().x + Math.sin(G.t * 2.6 + f.phase) * (1 - f.progress) * 190;
  const homeY = WATER_TOP + 70 + (1 - f.progress) * (H - WATER_TOP - 210) * (0.35 + sp.fight * 0.5);
  f.x += (homeX - f.x) * dt * 3.2;
  f.y += (homeY - f.y) * dt * 3.2;
  f.dir = Math.cos(G.t * 2.6 + f.phase) >= 0 ? 1 : -1;
  if (Math.random() < dt * 6) {
    burst(spot().x + rand(-30, 30), ICE_Y + 2, 3, ['#ffffff', '#cfefff'], 150, 580, 3.4);
  }

  if (f.tension >= 100) loseFish('snap');
  else if (f.progress >= 1) landCatch();
}

function updateDemo(dt) {
  G.demoTimer -= dt;
  if (G.demoTimer > 0) return;
  G.demoTimer = 0.22;
  if (G.panel) { G.panel = null; return; }
  if (G.state === 'idle') {
    G.spot = Math.floor(rand(0, 3));
    G.depth = rand(0.2, 0.9);
    castLine();
  } else if (G.state === 'bite') {
    setHook();
  } else if (G.state === 'fight') {
    G.holding = G.fight.surgeState !== 'surge' && G.fight.tension < 82;
  } else if (G.state === 'caught') {
    G.holding = false;
  }
}

// ------------------------------------------------------------------- input

function pressAction() {
  sfx.wake();
  if (G.panel) return;
  if (G.state === 'idle') castLine();
  else if (G.state === 'bite') setHook();
  else if (G.state === 'waiting' && G.interested && G.interested.mood === 'nibble') {
    // Striking at a fake nibble scares the fish off. Reading matters.
    toast('That was a nibble, not a bite. It bolted.', '#ffb0a0');
    sfx.splash();
    G.interested = null;
    G.waitTimer = rand(1.6, 3.4);
  } else if (G.state === 'caught') {
    G.state = 'idle';
    G.caughtCard = null;
  } else if (G.state === 'over') {
    location.reload();
  }
}

const SHOP_ITEMS = [
  ...BAITS.filter((b) => b.cost > 0).map((b) => ({ ...b, kind: 'bait' })),
  ...GEAR.map((g) => ({ ...g, kind: 'gear' })),
];

function buyItem(item) {
  const owned = item.kind === 'bait' ? G.ownedBaits.has(item.id) : G.ownedGear.has(item.id);
  if (owned) { toast('Already yours.', '#bfe3ff'); return; }
  if (G.coins < item.cost) {
    sfx.denied();
    toast(`Need ${item.cost} coins for the ${item.name}.`, '#ffb0a0');
    return;
  }
  G.coins -= item.cost;
  if (item.kind === 'bait') {
    G.ownedBaits.add(item.id);
    G.bait = item.id;
  } else {
    G.ownedGear.add(item.id);
  }
  sfx.buy();
  toast(`${item.name} bought. ${item.blurb}`, '#a8ffd8');
}

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
  if (e.repeat) return;
  sfx.wake();
  if (key === ' ' || key === 'enter') {
    G.holding = true;
    pressAction();
  } else if (key === 'a' || key === 'arrowleft') {
    if (G.state === 'idle') { G.spot = (G.spot + 2) % 3; sfx.nibble(); }
  } else if (key === 'd' || key === 'arrowright') {
    if (G.state === 'idle') { G.spot = (G.spot + 1) % 3; sfx.nibble(); }
  } else if (key === 'w' || key === 'arrowup') {
    G.depth = clamp(G.depth - 0.09, 0, spot().depthMax);
  } else if (key === 's' || key === 'arrowdown') {
    G.depth = clamp(G.depth + 0.09, 0, spot().depthMax);
  } else if (key === 'b') {
    G.panel = G.panel === 'shop' ? null : 'shop';
  } else if (key === 'l') {
    G.panel = G.panel === 'log' ? null : 'log';
  } else if (key === 'escape') {
    G.panel = null;
  } else if (key === 'm') {
    sfx.muted = !sfx.muted;
    toast(sfx.muted ? 'Sound off.' : 'Sound on.', '#bfe3ff');
  } else if (key === 'r' && G.state === 'waiting') {
    reelIn();
  } else if (['1', '2', '3'].includes(key) && !G.panel) {
    const bait = BAITS[Number(key) - 1];
    if (G.ownedBaits.has(bait.id)) {
      G.bait = bait.id;
      toast(`Bait: ${bait.name}. ${bait.blurb}`, '#bfe3ff');
    } else {
      toast(`${bait.name} costs ${bait.cost} coins in the shop [B].`, '#ffb0a0');
    }
  } else if (G.panel === 'shop' && /^[1-9]$/.test(key)) {
    const item = SHOP_ITEMS[Number(key) - 1];
    if (item) buyItem(item);
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') G.holding = false;
});

canvas.addEventListener('pointerdown', (e) => {
  sfx.wake();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * W;
  const y = (e.clientY - rect.top) / rect.height * H;
  G.holding = true;
  if (G.panel === 'shop') {
    SHOP_ITEMS.forEach((item, i) => {
      const rowY = 196 + i * 58;
      if (x > 390 && x < 890 && y > rowY && y < rowY + 50) buyItem(item);
    });
    return;
  }
  if (x > W - 216 && y < 64) { G.panel = G.panel === 'shop' ? null : 'shop'; return; }
  if (x > W - 112 && y < 64) { G.panel = G.panel === 'log' ? null : 'log'; return; }
  if (G.state === 'idle') {
    for (let i = 0; i < SPOTS.length; i++) {
      if (Math.abs(x - SPOTS[i].x) < 90 && y > ICE_Y - 90 && y < ICE_Y + 60) {
        if (G.spot === i) pressAction();
        else G.spot = i;
        return;
      }
    }
  }
  pressAction();
});
window.addEventListener('pointerup', () => { G.holding = false; });

// ------------------------------------------------------------------ render

function pill(x, y, text, accent = '#ffe9a8') {
  ctx.font = '700 19px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 30;
  ctx.fillStyle = 'rgba(6,20,38,0.72)';
  roundRect(ctx, x, y, w, 38, 19);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,220,255,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + 20);
  return w;
}

function drawHud() {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(4,14,28,0.55)';
  ctx.fillText('AURORA ICE', 27, 35);
  ctx.fillStyle = '#eaf7ff';
  ctx.fillText('AURORA ICE', 25, 33);
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = '#a8d8f2';
  ctx.fillText('one frozen night · read the shadows under the ice', 26, 58);

  let x = 25;
  x += pill(x, 76, `● ${G.coins} coins`) + 10;
  x += pill(x, 76, `fish caught: ${G.catches.length}`, '#a8ffd8') + 10;
  pill(x, 76, `goal ${GOAL_COINS}`, '#bfe3ff');

  // Night clock: moon sliding toward dawn.
  const clockW = 300;
  const clockX = W / 2 - clockW / 2;
  ctx.fillStyle = 'rgba(6,20,38,0.72)';
  roundRect(ctx, clockX, 18, clockW, 40, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,220,255,0.35)';
  ctx.stroke();
  const frac = 1 - G.nightLeft / NIGHT_SECONDS;
  const grad = ctx.createLinearGradient(clockX, 0, clockX + clockW, 0);
  grad.addColorStop(0, '#3d7ab8');
  grad.addColorStop(0.75, '#7fe8c8');
  grad.addColorStop(1, '#ffb36b');
  ctx.fillStyle = grad;
  roundRect(ctx, clockX + 5, 25, (clockW - 10) * clamp(frac, 0.02, 1), 26, 13);
  ctx.fill();
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#eaf7ff';
  ctx.textAlign = 'center';
  const mins = Math.floor(G.nightLeft / 60);
  const secs = Math.floor(G.nightLeft % 60);
  ctx.fillText(`☾ ${mins}:${String(secs).padStart(2, '0')} to dawn`, W / 2, 39);

  pill(W - 216, 18, 'SHOP [B]', '#ffe9a8');
  pill(W - 112, 18, 'LOG [L]', '#a8ffd8');

  // Spot + bait readout.
  const bait = BAITS.find((b) => b.id === G.bait);
  ctx.textAlign = 'left';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillStyle = '#fff3cf';
  ctx.fillText(spot().name, 25, H - 62);
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillStyle = '#bfe3ff';
  ctx.fillText(`${spot().blurb}  ·  Bait: ${bait.name} [1/2/3]`, 25, H - 40);

  // Context hint, centre bottom.
  ctx.font = '700 17px system-ui, sans-serif';
  const hint = G.message;
  const hw = ctx.measureText(hint).width + 36;
  ctx.fillStyle = 'rgba(6,20,38,0.78)';
  roundRect(ctx, 862 - hw / 2, H - 46, hw, 34, 17);
  ctx.fill();
  ctx.fillStyle = '#eaf7ff';
  ctx.textAlign = 'center';
  ctx.fillText(hint, 862, H - 28);
}

function drawLineAndBait(rodTip) {
  const hx = spot().x;
  const fishing = ['waiting', 'bite', 'fight'].includes(G.state);
  if (!fishing) {
    // Line hangs from the tip with the bait swinging gently.
    const swing = Math.sin(G.t * 1.7) * 12;
    ctx.strokeStyle = 'rgba(240,248,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rodTip.tipX, rodTip.tipY);
    ctx.quadraticCurveTo(rodTip.tipX + swing * 0.4, rodTip.tipY + 44, rodTip.tipX + swing, rodTip.tipY + 82);
    ctx.stroke();
    drawBait(rodTip.tipX + swing, rodTip.tipY + 88);
    return;
  }
  const targetY = G.state === 'fight' && G.fight ? G.fight.y : baitY();
  const targetX = G.state === 'fight' && G.fight ? G.fight.x + G.fight.dir * G.fight.sp.size * 0.45 : hx;
  const drop = G.state === 'waiting' ? G.castAnim : 1;
  const endY = ICE_Y + (targetY - ICE_Y) * drop;
  const endX = hx + (targetX - hx) * drop;
  const tension = G.state === 'fight' ? G.fight.tension : 20;
  ctx.strokeStyle = tension > 78 ? 'rgba(255,150,130,0.95)' : 'rgba(240,248,255,0.9)';
  ctx.lineWidth = tension > 78 ? 2.4 : 1.7;
  ctx.beginPath();
  ctx.moveTo(rodTip.tipX, rodTip.tipY);
  const sag = G.state === 'fight' ? 0 : 16;
  ctx.quadraticCurveTo((rodTip.tipX + hx) / 2, Math.max(rodTip.tipY, ICE_Y) + sag, hx, ICE_Y + 4);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  // Bobber at the hole: dips on nibble, plunges on bite.
  let bobY = ICE_Y + 2 + Math.sin(G.t * 2.4) * 1.6;
  if (G.state === 'bite') bobY += 7;
  else if (G.interested && G.interested.mood === 'nibble') bobY += 3.4;
  ctx.fillStyle = '#e84a3d';
  ctx.beginPath();
  ctx.arc(hx, bobY, 7, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(hx, bobY, 7, 0, Math.PI);
  ctx.fill();
  if (G.state !== 'fight') drawBait(endX, endY);
  if (G.state === 'bite') {
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.strokeStyle = '#7a3a10';
    ctx.lineWidth = 7;
    ctx.strokeText('!', hx - 54, ICE_Y - 58);
    ctx.fillText('!', hx - 54, ICE_Y - 58);
  }
}

function drawBait(x, y) {
  if (G.bait === 'jig') {
    const glow = ctx.createRadialGradient(x, y, 1, x, y, 30);
    glow.addColorStop(0, 'rgba(140,255,170,0.85)');
    glow.addColorStop(1, 'rgba(140,255,170,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 30, y - 30, 60, 60);
    ctx.fillStyle = '#a8ffd8';
    ctx.beginPath();
    ctx.ellipse(x, y, 5, 9, 0.3, 0, 6.29);
    ctx.fill();
  } else if (G.bait === 'spoon') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(G.t * 5) * 0.7);
    const grad = ctx.createLinearGradient(-6, 0, 6, 0);
    grad.addColorStop(0, '#9fb4c8');
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(1, '#8fa8bc');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6, 13, 0, 0, 6.29);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.strokeStyle = '#e88aa8';
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const px = x + Math.sin(G.t * 6 + i * 1.4) * 4;
      const py = y - 8 + i * 4.4;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // Hook glint.
  ctx.strokeStyle = 'rgba(230,240,250,0.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x + 3, y + 12, 4.6, -0.4, 2.6);
  ctx.stroke();
}

function drawDepthMeter() {
  if (!['waiting', 'bite', 'idle'].includes(G.state)) return;
  const x = W - 68;
  const top = WATER_TOP + 30;
  const bottom = H - 96;
  ctx.fillStyle = 'rgba(6,20,38,0.66)';
  roundRect(ctx, x - 17, top - 30, 44, bottom - top + 52, 12);
  ctx.fill();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = '#bfe3ff';
  ctx.textAlign = 'center';
  ctx.fillText('DEPTH', x + 5, top - 16);
  const grad = ctx.createLinearGradient(0, top, 0, bottom);
  grad.addColorStop(0, '#7fd4f2');
  grad.addColorStop(1, '#123a6e');
  ctx.fillStyle = grad;
  roundRect(ctx, x, top, 10, bottom - top, 5);
  ctx.fill();
  const markerY = top + G.depth * (bottom - top);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(x - 4, markerY);
  ctx.lineTo(x + 14, markerY - 6);
  ctx.lineTo(x + 14, markerY + 6);
  ctx.closePath();
  ctx.fill();
}

function drawFightMeters() {
  if (G.state !== 'fight') return;
  const f = G.fight;
  const w = 520;
  const x = W / 2 - w / 2;
  const y = H - 128;
  ctx.fillStyle = 'rgba(6,20,38,0.8)';
  roundRect(ctx, x - 18, y - 34, w + 36, 104, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,220,255,0.35)';
  ctx.stroke();
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf7ff';
  ctx.fillText(f.sp.name, x, y - 14);
  if (f.surgeState === 'warn') {
    ctx.fillStyle = '#ffb36b';
    ctx.textAlign = 'right';
    ctx.fillText('⚠ SURGE COMING — LET GO!', x + w, y - 14);
  } else if (f.surgeState === 'surge') {
    ctx.fillStyle = '#ff9a8a';
    ctx.textAlign = 'right';
    ctx.fillText('SURGE! DO NOT REEL', x + w, y - 14);
  }
  // Tension bar with zones.
  ctx.fillStyle = '#1d4a34';
  roundRect(ctx, x, y, w * 0.55, 17, 8);
  ctx.fill();
  ctx.fillStyle = '#7a5a1d';
  ctx.fillRect(x + w * 0.55, y, w * 0.25, 17);
  ctx.fillStyle = '#7a2d22';
  roundRect(ctx, x + w * 0.8, y, w * 0.2, 17, 8);
  ctx.fill();
  const tx = x + clamp(f.tension, 0, 100) / 100 * w;
  ctx.fillStyle = f.tension > 80 ? '#ff6a55' : '#ffffff';
  roundRect(ctx, tx - 4, y - 4, 8, 25, 4);
  ctx.fill();
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = '#bfe3ff';
  ctx.textAlign = 'left';
  ctx.fillText('LINE TENSION', x, y + 32);
  // Progress bar.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y + 40, w, 13, 7);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#3dd8a8');
  grad.addColorStop(1, '#ffe9a8');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y + 40, w * clamp(f.progress, 0, 1), 13, 7);
  ctx.fill();
  ctx.fillStyle = '#eaf7ff';
  ctx.fillText('FISH TO THE HOLE', x, y + 64);
}

function drawCaughtCard() {
  if (G.state !== 'caught' || !G.caughtCard) return;
  const { record, sp, leap } = G.caughtCard;
  // The fish arcs out of the hole toward the fisher, then hangs on the line.
  const hx = spot().x;
  const arc = Math.sin(Math.min(1, leap) * Math.PI);
  const fx = hx - leap * 6;
  const fy = ICE_Y - 14 - arc * 168 - leap * 30;
  drawFish(ctx, sp, fx, fy, 1.35, -1, G.t, { fast: true, angle: -0.5 + leap * 0.9, mouthOpen: true });
  const w = 520;
  const x = W / 2 - w / 2;
  const y = 128;
  ctx.fillStyle = 'rgba(6,24,42,0.88)';
  roundRect(ctx, x, y, w, 128, 18);
  ctx.fill();
  ctx.strokeStyle = sp.rarity <= 3 ? '#ffe9a8' : 'rgba(160,220,255,0.5)';
  ctx.lineWidth = sp.rarity <= 3 ? 3 : 1.6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillStyle = '#fff3cf';
  ctx.fillText(record.name, W / 2, y + 42);
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillStyle = '#a8ffd8';
  ctx.fillText(`${record.weight.toFixed(1)} kg  ·  sold for ${record.coins} coins`, W / 2, y + 76);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#bfe3ff';
  ctx.fillText(`at ${record.spot}  ·  ${G.catches.length} fish tonight  ·  worth ${G.totalWorth} coins`, W / 2, y + 104);
}

function drawLogStrip() {
  if (!G.catches.length) return;
  const rows = G.catches.slice(-4).reverse();
  const w = 252;
  const x = 25;
  const y = H - 118 - rows.length * 24;
  ctx.fillStyle = 'rgba(6,20,38,0.86)';
  roundRect(ctx, x, y - 26, w, rows.length * 24 + 40, 12);
  ctx.fill();
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillStyle = '#a8ffd8';
  ctx.textAlign = 'left';
  ctx.fillText(`TONIGHT'S LOG — worth ${G.totalWorth} coins`, x + 13, y - 10);
  ctx.font = '600 14px system-ui, sans-serif';
  rows.forEach((c, i) => {
    ctx.fillStyle = '#eaf7ff';
    ctx.fillText(`${c.name} ${c.weight.toFixed(1)}kg`, x + 13, y + 16 + i * 24);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'right';
    ctx.fillText(`+${c.coins}`, x + w - 13, y + 16 + i * 24);
    ctx.textAlign = 'left';
  });
}

function drawPanel() {
  if (!G.panel) return;
  ctx.fillStyle = 'rgba(3,10,22,0.62)';
  ctx.fillRect(0, 0, W, H);
  const w = 560;
  const x = W / 2 - w / 2;
  if (G.panel === 'shop') {
    const h = 150 + SHOP_ITEMS.length * 58;
    const y = H / 2 - h / 2;
    ctx.fillStyle = 'rgba(8,28,48,0.96)';
    roundRect(ctx, x, y, w, h, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,233,168,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.fillStyle = '#fff3cf';
    ctx.fillText('THE TACKLE SLED', W / 2, y + 44);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = '#bfe3ff';
    ctx.fillText(`You have ${G.coins} coins. Click or press the number. B closes.`, W / 2, y + 72);
    SHOP_ITEMS.forEach((item, i) => {
      const rowY = y + 92 + i * 58;
      const owned = item.kind === 'bait' ? G.ownedBaits.has(item.id) : G.ownedGear.has(item.id);
      ctx.fillStyle = owned ? 'rgba(61,216,168,0.14)' : 'rgba(255,255,255,0.06)';
      roundRect(ctx, x + 24, rowY, w - 48, 50, 12);
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.font = '800 19px system-ui, sans-serif';
      ctx.fillStyle = owned ? '#a8ffd8' : '#eaf7ff';
      ctx.fillText(`${i + 1}. ${item.name}`, x + 42, rowY + 21);
      ctx.font = '600 13.5px system-ui, sans-serif';
      ctx.fillStyle = '#a8c8de';
      ctx.fillText(item.blurb, x + 42, rowY + 40);
      ctx.textAlign = 'right';
      ctx.font = '900 20px system-ui, sans-serif';
      ctx.fillStyle = owned ? '#a8ffd8' : (G.coins >= item.cost ? '#ffe9a8' : '#ff9a8a');
      ctx.fillText(owned ? 'OWNED' : `${item.cost} ●`, x + w - 42, rowY + 27);
    });
  } else {
    const rows = G.catches.slice(-9).reverse();
    const h = 210 + Math.max(1, rows.length) * 34;
    const y = H / 2 - h / 2;
    ctx.fillStyle = 'rgba(8,28,48,0.96)';
    roundRect(ctx, x, y, w, h, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(168,255,216,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.fillStyle = '#d8ffe9';
    ctx.fillText("TONIGHT'S CATCH LOG", W / 2, y + 44);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = '#bfe3ff';
    ctx.fillText(`${G.catches.length} fish · worth ${G.totalWorth} coins · goal ${GOAL_COINS} by dawn · L closes`, W / 2, y + 72);
    if (!rows.length) {
      ctx.font = '600 17px system-ui, sans-serif';
      ctx.fillStyle = '#eaf7ff';
      ctx.fillText('Nothing yet. The ice is patient; be patient back.', W / 2, y + 124);
    }
    rows.forEach((c, i) => {
      const rowY = y + 108 + i * 34;
      const sp = speciesById(c.sp);
      drawFish(ctx, sp, x + 74, rowY, 0.62, 1, G.t, { phase: i });
      ctx.textAlign = 'left';
      ctx.font = '700 17px system-ui, sans-serif';
      ctx.fillStyle = '#eaf7ff';
      ctx.fillText(`${c.name} — ${c.weight.toFixed(1)} kg at ${c.spot}`, x + 140, rowY + 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(`+${c.coins}`, x + w - 36, rowY + 2);
    });
  }
}

function drawOver() {
  if (G.state !== 'over') return;
  ctx.fillStyle = 'rgba(10,16,34,0.55)';
  ctx.fillRect(0, 0, W, H);
  const w = 600;
  const x = W / 2 - w / 2;
  const y = 150;
  ctx.fillStyle = 'rgba(8,28,48,0.95)';
  roundRect(ctx, x, y, w, 360, 22);
  ctx.fill();
  ctx.strokeStyle = '#ffb36b';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.textAlign = 'center';
  const won = G.coins >= GOAL_COINS;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillStyle = won ? '#ffe9a8' : '#eaf7ff';
  ctx.fillText(won ? 'DAWN, AND RICH' : 'DAWN BREAKS', W / 2, y + 62);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = '#bfe3ff';
  ctx.fillText(won
    ? 'The sled groans, the bucket steams, the aurora bows out.'
    : 'The aurora fades. The lake keeps its secrets one more night.', W / 2, y + 98);
  const best = G.catches.reduce((a, c) => (c.coins > (a ? a.coins : 0) ? c : a), null);
  const lines = [
    `Fish caught: ${G.catches.length}`,
    `The night was worth: ${G.totalWorth} coins`,
    `Coins in pocket: ${G.coins} of ${GOAL_COINS}`,
    best ? `Best fish: ${best.name}, ${best.weight.toFixed(1)} kg (+${best.coins})` : 'Best fish: the one that got away',
  ];
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillStyle = '#eaf7ff';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 152 + i * 40));
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillStyle = '#a8ffd8';
  ctx.fillText('Press SPACE for another night', W / 2, y + 330);
}

function render() {
  ctx.save();
  if (G.shake > 0.2) {
    ctx.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake) * 0.7);
  }
  drawSky(ctx, G.t, dawnMix());
  drawWater(ctx, G.t);

  for (const f of G.ambient) {
    drawFish(ctx, f.sp, f.x, f.y, f.scale, f.dir, G.t, { phase: f.phase, alpha: 0.82 });
  }
  if (G.interested) {
    const f = G.interested;
    drawFish(ctx, f.sp, f.x, f.y, f.scale, f.dir, G.t, {
      phase: f.phase, fast: f.mood === 'bite', mouthOpen: f.mood === 'nibble' || f.mood === 'bite',
    });
  }
  if (G.state === 'fight' && G.fight) {
    const f = G.fight;
    drawFish(ctx, f.sp, f.x, f.y, f.scale * 1.08, f.dir, G.t, {
      phase: f.phase, fast: true, mouthOpen: true,
      angle: Math.sin(G.t * 7) * 0.22,
    });
  }

  drawIce(ctx, SPOTS, G.spot, G.t);
  drawCamp(ctx, G.t, G.ownedGear.has('lantern'));

  const fisherX = spot().x - 96;
  const fighting = G.state === 'fight';
  const rodTip = drawFisher(ctx, fisherX, G.t, {
    lean: fighting ? 0.14 + G.fight.tension / 100 * 0.2 : (G.holding ? 0.05 : 0),
    rodAngle: fighting ? -0.62 : -0.78,
    rodBend: fighting ? 0.35 + G.fight.tension / 100 * 0.75 : 0.08,
    reeling: fighting && G.holding,
  });
  drawLineAndBait(rodTip);

  // Particles and snow.
  for (const p of G.particles) {
    const lifeFrac = 1 - (G.t - p.born) / p.life;
    ctx.globalAlpha = clamp(lifeFrac, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * lifeFrac + 0.6, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const flake of G.snow) {
    ctx.beginPath();
    ctx.arc(flake.x, flake.y, flake.r, 0, 6.29);
    ctx.fill();
  }

  drawHud();
  drawLogStrip();
  drawDepthMeter();
  drawFightMeters();
  drawCaughtCard();
  drawPanel();
  drawOver();

  for (const f of G.floaters) {
    const age = G.t - f.born;
    ctx.globalAlpha = clamp(1.6 - age, 0, 1);
    ctx.font = `900 ${f.size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(4,16,30,0.8)';
    ctx.lineWidth = 6;
    const y = f.y - age * 46;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, y);
  }
  ctx.globalAlpha = 1;

  if (G.toast && G.t < G.toast.until && !G.panel) {
    ctx.font = '700 17px system-ui, sans-serif';
    const w = ctx.measureText(G.toast.text).width + 38;
    ctx.fillStyle = 'rgba(6,20,38,0.85)';
    roundRect(ctx, W / 2 - w / 2, 66, w, 36, 18);
    ctx.fill();
    ctx.fillStyle = G.toast.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(G.toast.text, W / 2, 85);
  }
  ctx.restore();
}

// --------------------------------------------------------- screenshot sets

function seedCatch(spId, weight, coins, spotName) {
  const sp = speciesById(spId);
  G.catches.push({ sp: spId, name: sp.name, weight, coins, spot: spotName, at: 0 });
  G.totalWorth += coins;
}

function setupShot(n) {
  G.t = 14.2;
  G.coins = 386;
  G.nightLeft = 168;
  seedCatch('perch', 0.7, 9, 'The Shallows');
  seedCatch('trout', 2.1, 27, 'Pine Shadow');
  seedCatch('pike', 4.2, 52, 'Pine Shadow');
  seedCatch('salmon', 5.4, 84, 'The Deep Crack');
  seedCatch('trout', 1.6, 19, 'Pine Shadow');
  seedCatch('eel', 3.1, 71, 'The Deep Crack');
  seedCatch('perch', 0.5, 7, 'The Shallows');
  for (let i = 0; i < 8; i++) {
    spawnAmbient();
    const f = G.ambient[G.ambient.length - 1];
    f.x = 120 + i * 150;
  }
  for (let i = 0; i < 70; i++) {
    G.snow.push({ x: rand(0, W), y: rand(0, ICE_Y), v: 30, sway: rand(0, 6.28), r: rand(1.2, 3) });
  }
  if (n === '1') {
    // Cover: the King on the line, rod bent double, ice exploding.
    G.spot = 2;
    G.bait = 'spoon';
    G.ownedBaits.add('spoon');
    G.ownedGear.add('lantern');
    G.state = 'fight';
    G.holding = true;
    const king = speciesById('king');
    G.fight = {
      sp: king, scale: 1.12, phase: 1.3, progress: 0.58, tension: 74,
      surgeState: 'warn', surgeTimer: 0.5, x: 905, y: 478, dir: -1, clickTimer: 0,
    };
    G.message = 'Hold SPACE to reel. Let go when it surges or the line snaps.';
    burst(950, ICE_Y - 6, 40, ['#ffffff', '#cfefff', '#ffe9a8'], 330, 640, 5.5);
    for (const p of G.particles) { p.x += p.vx * 0.16; p.y += p.vy * 0.16; }
    floater(950, ICE_Y - 120, 'THE KING!', '#ffe9a8', 42);
  } else if (n === '2') {
    // The bite: bobber plunged, Moon Pike at the glow jig.
    G.spot = 1;
    G.bait = 'jig';
    G.ownedBaits.add('jig');
    G.depth = 0.52;
    G.state = 'bite';
    G.biteTimer = 0.7;
    G.interested = {
      sp: speciesById('pike'), dir: 1, x: 585, y: baitY(), phase: 2.2,
      mood: 'bite', moodTimer: 0, nibblesLeft: 0, scale: 1.1,
    };
    G.message = 'NOW! SPACE to set the hook!';
    burst(640, ICE_Y - 4, 22, ['#ffffff', '#cfefff'], 240, 600, 4.5);
    for (const p of G.particles) { p.x += p.vx * 0.12; p.y += p.vy * 0.12; }
  } else if (n === '3') {
    // Aurora Salmon landed, card + log strip telling the night's worth.
    G.spot = 2;
    G.bait = 'jig';
    G.ownedBaits.add('jig');
    G.ownedGear.add('lantern');
    seedCatch('salmon', 6.1, 96, 'The Deep Crack');
    G.coins = 482;
    G.state = 'caught';
    G.caughtCard = {
      record: G.catches[G.catches.length - 1], sp: speciesById('salmon'),
      scale: 1.1, born: G.t - 0.55, leap: 0.82,
    };
    G.message = 'What a fish. SPACE to cast again, B for the shop, L for the log.';
    burst(950, ICE_Y - 40, 44, ['#ffffff', '#ffe9a8', '#8fe8c8'], 350, 660, 5.5);
    for (const p of G.particles) { p.x += p.vx * 0.14; p.y += p.vy * 0.14; }
    floater(950, ICE_Y - 185, '+96 coins', '#ffe9a8', 38);
  } else if (n === '4') {
    // The tackle sled shop over the dawn-approaching lake.
    G.spot = 0;
    G.state = 'idle';
    G.panel = 'shop';
    G.coins = 482;
    G.nightLeft = 74;
    G.ownedBaits.add('jig');
    G.ownedGear.add('lantern');
    G.bait = 'jig';
    G.message = 'Pick a hole, then hold SPACE to drop your line.';
  }
}

// -------------------------------------------------------------------- main

if (SHOT) setupShot(SHOT);
for (let i = 0; i < 6; i++) {
  spawnAmbient();
  G.ambient[i].x = rand(60, W - 60);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) update(dt);
  else G.t += dt * 0.12; // near-frozen, still breathing, for screenshots
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
