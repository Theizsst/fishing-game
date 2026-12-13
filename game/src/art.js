// art.js — all painting: aurora sky, ice, underwater, fisher, fish bodies.

export const W = 1280;
export const H = 720;
export const ICE_Y = 318;
export const WATER_TOP = 332;

function seeded(n) {
  let s = n * 2654435761 % 4294967296;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const STARS = (() => {
  const rnd = seeded(77);
  return Array.from({ length: 170 }, () => ({
    x: rnd() * W, y: rnd() * 260, r: 0.6 + rnd() * 1.6, tw: rnd() * 6.28,
  }));
})();

const PINES = (() => {
  const rnd = seeded(31);
  const trees = [];
  for (let x = -20; x < W + 20; x += 26 + rnd() * 30) {
    trees.push({ x, h: 52 + rnd() * 78, w: 15 + rnd() * 13 });
  }
  return trees;
})();

const CRACKS = (() => {
  const rnd = seeded(9);
  return Array.from({ length: 26 }, () => {
    const pts = [];
    let x = rnd() * W;
    let y = ICE_Y + 4 + rnd() * 10;
    for (let i = 0; i < 5; i++) {
      pts.push([x, y]);
      x += (rnd() - 0.5) * 130;
      y += rnd() * 7;
    }
    return pts;
  });
})();

export function drawSky(ctx, t, dawnMix) {
  const g = ctx.createLinearGradient(0, 0, 0, ICE_Y);
  g.addColorStop(0, dawnMix > 0.5 ? '#2a3a66' : '#060d24');
  g.addColorStop(0.55, dawnMix > 0.5 ? '#5a5a8c' : '#0d2148');
  g.addColorStop(1, dawnMix > 0.5 ? '#e8a06a' : '#173a63');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, ICE_Y + 2);

  for (const s of STARS) {
    const a = (0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + s.tw))) * (1 - dawnMix * 0.85);
    ctx.fillStyle = `rgba(230,242,255,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, 6.29);
    ctx.fill();
  }

  // Moon with a soft halo.
  const mx = 1046;
  const my = 98;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 90);
  halo.addColorStop(0, 'rgba(240,246,255,0.5)');
  halo.addColorStop(1, 'rgba(240,246,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 95, my - 95, 190, 190);
  ctx.fillStyle = '#f2f6ff';
  ctx.beginPath();
  ctx.arc(mx, my, 27, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,196,224,0.55)';
  ctx.beginPath();
  ctx.arc(mx - 9, my - 6, 5, 0, 6.29);
  ctx.arc(mx + 11, my + 9, 4, 0, 6.29);
  ctx.arc(mx + 4, my - 14, 3, 0, 6.29);
  ctx.fill();

  drawAurora(ctx, t, dawnMix);
  drawMountains(ctx, dawnMix);
  drawPines(ctx);
}

function drawAurora(ctx, t, dawnMix) {
  const fade = 1 - dawnMix * 0.9;
  if (fade <= 0.03) return;
  const ribbons = [
    { base: 62, amp: 34, hue: '80,255,170', width: 74, speed: 0.16, phase: 0 },
    { base: 104, amp: 46, hue: '64,220,255', width: 56, speed: 0.11, phase: 2.1 },
    { base: 42, amp: 26, hue: '190,120,255', width: 40, speed: 0.2, phase: 4.4 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const r of ribbons) {
    for (let pass = 0; pass < 3; pass++) {
      const wdt = r.width * (1 - pass * 0.26);
      const alpha = (0.05 + pass * 0.045) * fade;
      ctx.beginPath();
      for (let x = -40; x <= W + 40; x += 32) {
        const y = r.base
          + Math.sin(x * 0.0042 + t * r.speed + r.phase) * r.amp
          + Math.sin(x * 0.011 - t * r.speed * 1.7 + r.phase) * r.amp * 0.35;
        if (x === -40) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = W + 40; x >= -40; x -= 32) {
        const y = r.base + wdt
          + Math.sin(x * 0.0042 + t * r.speed + r.phase) * r.amp
          + Math.sin(x * 0.011 - t * r.speed * 1.7 + r.phase) * r.amp * 0.35
          + Math.sin(x * 0.05 + t * 1.4) * 7;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, r.base - 30, 0, r.base + wdt + 40);
      grad.addColorStop(0, `rgba(${r.hue},0)`);
      grad.addColorStop(0.35, `rgba(${r.hue},${alpha.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${r.hue},0)`);
      ctx.fillStyle = grad;
      ctx.fill();
    }
    // Vertical rays shimmering inside the main ribbon.
    if (r.phase === 0) {
      for (let x = 30; x < W; x += 46) {
        const sway = Math.sin(x * 0.0042 + t * r.speed) * r.amp;
        const a = (0.05 + 0.05 * Math.sin(t * 1.3 + x * 0.05)) * fade;
        ctx.fillStyle = `rgba(140,255,205,${Math.max(0, a).toFixed(3)})`;
        ctx.fillRect(x, r.base + sway - 6, 7, 92 + Math.sin(x * 0.03 + t) * 22);
      }
    }
  }
  ctx.restore();
}

function drawMountains(ctx, dawnMix) {
  ctx.fillStyle = dawnMix > 0.5 ? '#3d4470' : '#12264a';
  ctx.beginPath();
  ctx.moveTo(0, ICE_Y);
  const peaks = [[0, 238], [150, 168], [300, 232], [470, 142], [640, 224],
    [800, 158], [960, 230], [1120, 176], [1280, 240]];
  for (const [x, y] of peaks) ctx.lineTo(x, y);
  ctx.lineTo(W, ICE_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(230,240,255,0.8)';
  for (const [x, y] of peaks.slice(1, -1)) {
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 30);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 26, y + 30);
    ctx.lineTo(x + 9, y + 22);
    ctx.lineTo(x, y + 31);
    ctx.lineTo(x - 11, y + 21);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPines(ctx) {
  for (const tree of PINES) {
    const base = ICE_Y + 4;
    ctx.fillStyle = '#0a1c30';
    for (let tier = 0; tier < 3; tier++) {
      const tw = tree.w * (1.25 - tier * 0.3);
      const ty = base - tree.h * (0.32 + tier * 0.3);
      ctx.beginPath();
      ctx.moveTo(tree.x - tw, ty);
      ctx.lineTo(tree.x, ty - tree.h * 0.42);
      ctx.lineTo(tree.x + tw, ty);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(220,238,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(tree.x - 4, base - tree.h * 1.04);
    ctx.lineTo(tree.x, base - tree.h * 1.16);
    ctx.lineTo(tree.x + 4, base - tree.h * 1.04);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawWater(ctx, t) {
  const g = ctx.createLinearGradient(0, WATER_TOP, 0, H);
  g.addColorStop(0, '#14506e');
  g.addColorStop(0.35, '#0d3a5c');
  g.addColorStop(1, '#051a30');
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_TOP, W, H - WATER_TOP);

  // Light shafts slanting down from the ice.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const x = 120 + i * 205 + Math.sin(t * 0.24 + i * 1.7) * 26;
    const grad = ctx.createLinearGradient(0, WATER_TOP, 0, H);
    grad.addColorStop(0, 'rgba(120,220,255,0.13)');
    grad.addColorStop(1, 'rgba(120,220,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x, WATER_TOP);
    ctx.lineTo(x + 64, WATER_TOP);
    ctx.lineTo(x + 150, H);
    ctx.lineTo(x + 30, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Lake bed: rocks and weed silhouettes.
  ctx.fillStyle = '#04101f';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 80) {
    ctx.lineTo(x, H - 26 - Math.sin(x * 0.011) * 14 - ((x * 37) % 23));
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(46,140,110,0.5)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const x = 40 + i * 58 + ((i * 53) % 29);
    const sway = Math.sin(t * 0.9 + i * 1.3) * 9;
    ctx.beginPath();
    ctx.moveTo(x, H - 18);
    ctx.quadraticCurveTo(x + sway, H - 62, x + sway * 1.7, H - 96 - ((i * 31) % 40));
    ctx.stroke();
  }
}

export function drawIce(ctx, spots, activeSpot, t) {
  // The ice slab itself.
  const g = ctx.createLinearGradient(0, ICE_Y - 6, 0, WATER_TOP + 16);
  g.addColorStop(0, '#eaf6ff');
  g.addColorStop(0.45, '#bfe0f2');
  g.addColorStop(1, '#6fa8c8');
  ctx.fillStyle = g;
  ctx.fillRect(0, ICE_Y - 4, W, WATER_TOP - ICE_Y + 20);

  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.6;
  for (const pts of CRACKS) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  }

  // Snow drifts.
  ctx.fillStyle = '#f4faff';
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * 148;
    ctx.beginPath();
    ctx.ellipse(x, ICE_Y - 2, 74, 10 + ((i * 29) % 7), 0, Math.PI, 0);
    ctx.fill();
  }

  // The three fishing holes: dark water with a bright rim.
  for (let i = 0; i < spots.length; i++) {
    const spot = spots[i];
    const active = i === activeSpot;
    ctx.fillStyle = active ? '#0a3a56' : '#0d2c44';
    ctx.beginPath();
    ctx.ellipse(spot.x, ICE_Y + 3, 46, 11, 0, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = active ? '#ffe9a8' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = active ? 3.4 : 2.2;
    ctx.beginPath();
    ctx.ellipse(spot.x, ICE_Y + 3, 46, 11, 0, 0, 6.29);
    ctx.stroke();
    const shimmer = 0.25 + 0.2 * Math.sin(t * 2.2 + i * 2.4);
    ctx.strokeStyle = `rgba(160,230,255,${shimmer.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(spot.x, ICE_Y + 3, 30 + Math.sin(t * 1.6 + i) * 4, 7, 0, 0.3, 2.6);
    ctx.stroke();
    // Signpost naming the spot.
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(spot.x + 56, ICE_Y - 34, 5, 36);
    ctx.fillStyle = active ? '#8a5c34' : '#6e4c2e';
    const label = spot.name.toUpperCase();
    ctx.font = '700 12px system-ui, sans-serif';
    const tw = ctx.measureText(label).width + 16;
    roundRect(ctx, spot.x + 58 - tw / 2, ICE_Y - 56, tw, 24, 5);
    ctx.fill();
    ctx.fillStyle = active ? '#fff3cf' : '#e8dcc4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, spot.x + 58, ICE_Y - 43);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawCamp(ctx, t, hasLantern) {
  // Tent, left.
  const tx = 96;
  const ty = ICE_Y;
  ctx.fillStyle = '#c65a35';
  ctx.beginPath();
  ctx.moveTo(tx - 74, ty);
  ctx.lineTo(tx, ty - 86);
  ctx.lineTo(tx + 74, ty);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a84828';
  ctx.beginPath();
  ctx.moveTo(tx, ty - 86);
  ctx.lineTo(tx + 74, ty);
  ctx.lineTo(tx + 18, ty);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.moveTo(tx - 19, ty);
  ctx.lineTo(tx, ty - 52);
  ctx.lineTo(tx + 19, ty);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4faff';
  ctx.beginPath();
  ctx.moveTo(tx - 30, ty - 52);
  ctx.lineTo(tx, ty - 88);
  ctx.lineTo(tx + 30, ty - 52);
  ctx.lineTo(tx + 12, ty - 60);
  ctx.lineTo(tx, ty - 50);
  ctx.lineTo(tx - 13, ty - 61);
  ctx.closePath();
  ctx.fill();

  // Sled with the catch bucket, right.
  const sx = 1168;
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx - 52, ICE_Y - 4);
  ctx.lineTo(sx + 44, ICE_Y - 4);
  ctx.quadraticCurveTo(sx + 62, ICE_Y - 4, sx + 60, ICE_Y - 18);
  ctx.stroke();
  ctx.fillStyle = '#8a5c34';
  ctx.fillRect(sx - 46, ICE_Y - 26, 92, 9);
  ctx.fillStyle = '#3d6b8c';
  ctx.beginPath();
  ctx.moveTo(sx - 30, ICE_Y - 26);
  ctx.lineTo(sx - 24, ICE_Y - 64);
  ctx.lineTo(sx + 22, ICE_Y - 64);
  ctx.lineTo(sx + 28, ICE_Y - 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5b93b8';
  ctx.fillRect(sx - 26, ICE_Y - 68, 52, 7);

  // Lantern on a pole between camp and holes.
  const lx = 212;
  ctx.strokeStyle = '#4a3826';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(lx, ICE_Y);
  ctx.lineTo(lx, ICE_Y - 92);
  ctx.lineTo(lx + 26, ICE_Y - 92);
  ctx.stroke();
  const flicker = 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 3.7);
  const glowR = (hasLantern ? 150 : 105) * flicker;
  const glow = ctx.createRadialGradient(lx + 26, ICE_Y - 74, 4, lx + 26, ICE_Y - 74, glowR);
  glow.addColorStop(0, hasLantern ? 'rgba(140,255,205,0.5)' : 'rgba(255,196,96,0.55)');
  glow.addColorStop(1, 'rgba(255,196,96,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx + 26 - glowR, ICE_Y - 74 - glowR, glowR * 2, glowR * 2);
  ctx.fillStyle = '#2c2c34';
  roundRect(ctx, lx + 16, ICE_Y - 90, 20, 30, 4);
  ctx.fill();
  ctx.fillStyle = hasLantern ? '#a8ffd8' : '#ffcf7a';
  roundRect(ctx, lx + 19, ICE_Y - 86, 14, 21, 3);
  ctx.fill();
}

export function drawFisher(ctx, x, t, pose) {
  // pose: { lean, rodAngle, rodBend, reeling }
  const baseY = ICE_Y + 2;
  const bob = Math.sin(t * 1.8) * 1.4;
  ctx.save();
  ctx.translate(x, baseY);
  // Shadow.
  ctx.fillStyle = 'rgba(20,50,80,0.35)';
  ctx.beginPath();
  ctx.ellipse(4, 3, 44, 7, 0, 0, 6.29);
  ctx.fill();
  // Stool.
  ctx.fillStyle = '#6e4c2e';
  ctx.fillRect(-26, -26, 40, 7);
  ctx.fillRect(-22, -19, 6, 19);
  ctx.fillRect(6, -19, 6, 19);
  // Legs in snow pants and boots.
  ctx.strokeStyle = '#33506e';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -30 + bob * 0.3);
  ctx.lineTo(16, -22);
  ctx.lineTo(18, -3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-14, -30 + bob * 0.3);
  ctx.lineTo(-2, -18);
  ctx.lineTo(-4, -3);
  ctx.stroke();
  ctx.fillStyle = '#26262e';
  roundRect(ctx, 10, -8, 24, 9, 4);
  ctx.fill();
  roundRect(ctx, -12, -8, 24, 9, 4);
  ctx.fill();
  // Parka body, leaning with the fight.
  ctx.save();
  ctx.translate(-6, -34 + bob * 0.4);
  ctx.rotate(pose.lean);
  const parka = ctx.createLinearGradient(0, -66, 0, 6);
  parka.addColorStop(0, '#d94f3d');
  parka.addColorStop(1, '#a83a2c');
  ctx.fillStyle = parka;
  ctx.beginPath();
  ctx.moveTo(-21, 4);
  ctx.quadraticCurveTo(-26, -40, -12, -58);
  ctx.quadraticCurveTo(2, -68, 15, -58);
  ctx.quadraticCurveTo(27, -38, 21, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2e3c8';
  ctx.fillRect(-3, -60, 6, 62);
  // Head: hood, face, hat.
  ctx.fillStyle = '#f2e3c8';
  ctx.beginPath();
  ctx.arc(3, -72, 19, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#f0c49c';
  ctx.beginPath();
  ctx.arc(6, -71, 13.5, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#2e6b6b';
  ctx.beginPath();
  ctx.arc(5, -78, 14.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2e3c8';
  ctx.beginPath();
  ctx.arc(5, -93, 6, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#26262e';
  ctx.beginPath();
  ctx.arc(13, -72, 2.1, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#b87a52';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(12, -65, 4.5, 0.2, 1.7);
  ctx.stroke();
  // Scarf.
  ctx.fillStyle = '#2e6b6b';
  roundRect(ctx, -9, -60, 30, 10, 5);
  ctx.fill();
  ctx.fillRect(12, -52, 9, 26 + Math.sin(t * 2.4) * 3);
  // Arms reaching to the rod handle.
  const handX = 40;
  const handY = -44 + (pose.reeling ? Math.sin(t * 14) * 3 : 0);
  ctx.strokeStyle = '#c04534';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(12, -50);
  ctx.quadraticCurveTo(30, -46, handX, handY);
  ctx.stroke();
  ctx.strokeStyle = '#a83a2c';
  ctx.beginPath();
  ctx.moveTo(8, -42);
  ctx.quadraticCurveTo(26, -34, handX - 7, handY + 9);
  ctx.stroke();
  ctx.fillStyle = '#2e6b6b';
  ctx.beginPath();
  ctx.arc(handX, handY, 7.5, 0, 6.29);
  ctx.arc(handX - 7, handY + 9, 7.5, 0, 6.29);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // Rod: a bent quadratic from the hands; returns the tip position.
  const hx = x + 34;
  const hy = baseY - 78 + bob * 0.4;
  const len = 168;
  const tipX = hx + Math.cos(pose.rodAngle) * len;
  const tipY = hy + Math.sin(pose.rodAngle) * len + pose.rodBend * 46;
  const midX = hx + Math.cos(pose.rodAngle) * len * 0.55;
  const midY = hy + Math.sin(pose.rodAngle) * len * 0.55 + pose.rodBend * 12;
  ctx.strokeStyle = '#3a2c20';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - 16, hy + 12);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.strokeStyle = '#54402c';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = '#8c97a8';
  ctx.beginPath();
  ctx.arc(hx + 3, hy + 11, 8, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#39424f';
  ctx.beginPath();
  ctx.arc(hx + 3, hy + 11, 3.4, 0, 6.29);
  ctx.fill();
  return { tipX, tipY, handX: hx, handY: hy };
}

export function drawFish(ctx, sp, x, y, scale, dir, t, opts = {}) {
  const s = sp.size * scale;
  const wiggle = Math.sin(t * (opts.fast ? 16 : 6) + (opts.phase || 0));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  if (opts.angle) ctx.rotate(opts.angle);
  const alpha = opts.alpha !== undefined ? opts.alpha : 1;
  ctx.globalAlpha = alpha;

  const slim = sp.shape === 'slim' || sp.shape === 'eel' || sp.shape === 'pike';
  const bodyH = s * (slim ? 0.2 : 0.34);
  const bodyL = s;

  // Tail, wagging.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-bodyL * 0.42, 0);
  ctx.quadraticCurveTo(-bodyL * 0.72, -bodyH * 0.9 + wiggle * bodyH * 0.35, -bodyL * 0.78, -bodyH * 1.05 + wiggle * bodyH * 0.5);
  ctx.quadraticCurveTo(-bodyL * 0.6, wiggle * bodyH * 0.2, -bodyL * 0.78, bodyH * 1.05 + wiggle * bodyH * 0.5);
  ctx.quadraticCurveTo(-bodyL * 0.72, bodyH * 0.9 + wiggle * bodyH * 0.35, -bodyL * 0.42, 0);
  ctx.closePath();
  ctx.fill();

  // Body.
  const grad = ctx.createLinearGradient(0, -bodyH, 0, bodyH);
  grad.addColorStop(0, sp.body);
  grad.addColorStop(0.62, sp.body);
  grad.addColorStop(1, sp.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-bodyL * 0.46, 0);
  ctx.quadraticCurveTo(-bodyL * 0.1, -bodyH * 1.25, bodyL * 0.3, -bodyH * 0.72);
  ctx.quadraticCurveTo(bodyL * 0.52, -bodyH * 0.3, bodyL * 0.52, 0);
  ctx.quadraticCurveTo(bodyL * 0.52, bodyH * 0.3, bodyL * 0.3, bodyH * 0.72);
  ctx.quadraticCurveTo(-bodyL * 0.1, bodyH * 1.25, -bodyL * 0.46, 0);
  ctx.closePath();
  ctx.fill();

  // Stripes / spots clipped to the body.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = sp.stripe;
  if (sp.shape === 'trout' || sp.shape === 'salmon' || sp.shape === 'king') {
    for (let i = 0; i < 14; i++) {
      const px = -bodyL * 0.4 + ((i * 37) % 80) / 100 * bodyL;
      const py = -bodyH * 0.7 + ((i * 53) % 70) / 100 * bodyH * 1.4;
      ctx.globalAlpha = alpha * 0.75;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.6, s * 0.028), 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = alpha;
  } else {
    for (let i = 0; i < 4; i++) {
      const px = -bodyL * 0.3 + i * bodyL * 0.19;
      ctx.globalAlpha = alpha * 0.55;
      ctx.beginPath();
      ctx.ellipse(px, 0, bodyL * 0.045, bodyH * 1.05, 0.18, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = alpha;
  }
  // Shine along the back.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(bodyL * 0.02, -bodyH * 0.62, bodyL * 0.36, bodyH * 0.3, -0.06, 0, 6.29);
  ctx.fill();
  ctx.restore();

  // Dorsal + pectoral fins.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-bodyL * 0.12, -bodyH * 0.92);
  ctx.quadraticCurveTo(bodyL * 0.08, -bodyH * 1.55, bodyL * 0.24, -bodyH * 0.78);
  ctx.quadraticCurveTo(bodyL * 0.04, -bodyH * 0.66, -bodyL * 0.12, -bodyH * 0.92);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(bodyL * 0.16, bodyH * 0.4);
  ctx.quadraticCurveTo(bodyL * 0.02, bodyH * 1.05 + wiggle * 2, -bodyL * 0.08, bodyH * 0.55);
  ctx.closePath();
  ctx.fill();

  // Crown ridge for the King.
  if (sp.shape === 'king') {
    ctx.fillStyle = '#e8c85a';
    for (let i = 0; i < 5; i++) {
      const px = -bodyL * 0.16 + i * bodyL * 0.13;
      ctx.beginPath();
      ctx.moveTo(px - s * 0.045, -bodyH * 0.95);
      ctx.lineTo(px, -bodyH * 1.7);
      ctx.lineTo(px + s * 0.045, -bodyH * 0.95);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Catfish whiskers.
  if (sp.shape === 'catfish') {
    ctx.strokeStyle = sp.stripe;
    ctx.lineWidth = Math.max(1.6, s * 0.02);
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(bodyL * 0.48, side * bodyH * 0.18);
      ctx.quadraticCurveTo(bodyL * 0.72, side * bodyH * 0.7, bodyL * 0.86, side * bodyH * 0.35 + wiggle * 3);
      ctx.stroke();
    }
  }

  // Gill curve, eye, mouth.
  ctx.strokeStyle = 'rgba(10,30,45,0.4)';
  ctx.lineWidth = Math.max(1.4, s * 0.018);
  ctx.beginPath();
  ctx.arc(bodyL * 0.3, 0, bodyH * 0.78, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bodyL * 0.38, -bodyH * 0.28, Math.max(2.4, s * 0.045), 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#101820';
  ctx.beginPath();
  ctx.arc(bodyL * 0.4, -bodyH * 0.28, Math.max(1.3, s * 0.026), 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,30,45,0.65)';
  ctx.lineWidth = Math.max(1.6, s * 0.02);
  ctx.beginPath();
  if (opts.mouthOpen) {
    ctx.ellipse(bodyL * 0.5, bodyH * 0.08, s * 0.045, s * 0.06, 0, 0, 6.29);
  } else {
    ctx.arc(bodyL * 0.47, bodyH * 0.12, s * 0.05, 0.4, 2.2);
  }
  ctx.stroke();

  ctx.restore();
}
