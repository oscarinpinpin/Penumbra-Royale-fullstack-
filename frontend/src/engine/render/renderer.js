// ============================================================================
//  Render del canvas. Funcion pura de dibujo: recibe contexto 2D, estado y la
//  "vista" (dimensiones + helpers de conversion arena->pantalla). No muta estado.
// ============================================================================
import { ARENA, RULES } from '../config/settings.js';
import { CARDS } from '../config/cards.js';

/**
 * @param {CanvasRenderingContext2D} g
 * @param {object} state
 * @param {{W:number,H:number,arenaTop:number,arenaH:number,sx:Function,sy:Function}} view
 */
let lastDrawT = 0;

export function draw(g, state, view) {
  const { W, H } = view;
  const nowMs = performance.now();
  const dt = lastDrawT ? Math.min((nowMs - lastDrawT) / 1000, 0.1) : 0;
  lastDrawT = nowMs;

  g.clearRect(0, 0, W, H);

  // Sacudida de cámara (solo el lienzo; el HUD es HTML y no tiembla).
  const sh = state.shake || 0;
  g.save();
  if (sh) g.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);

  drawGround(g, view);
  drawBackdrop(g, view);
  drawLanes(g, view);
  drawDecor(g, view);
  drawFog(g, view);
  drawRiverAndBridges(g, view);
  drawMidLine(g, view);
  drawArenaBorder(g, view);

  drawHazards(g, state, view);
  drawTowers(g, state.etowers, view, 'e');
  drawTowers(g, state.ptowers, view, 'p');
  drawUnits(g, state, view);
  drawProjectiles(g, state);
  updateSmoke(g, dt);
  drawParticles(g, state);
  drawFloaters(g, state.floaters);
  updateEmbers(g, view, dt);
  drawCrows(g, view, dt);
  drawWeather(g, view, dt, state.sanity);
  drawHallucinations(g, state, view);
  drawDeployZone(g, state, view);

  g.restore();
}

// --- Zonas de veneno (charcos borboteantes que dañan) ---
function drawHazards(g, state, view) {
  const haz = state.hazards;
  if (!haz || !haz.length) return;
  const t = performance.now() / 1000;
  for (const h of haz) {
    const cx = view.sx(h.x), cy = view.sy(h.y);
    const rx = h.radius * view.W, ry = h.radius * view.arenaH * 0.6;
    const fade = h.life != null && h.life < 1 ? Math.max(0, h.life) : 1; // se desvanece al morir
    const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rx);
    grd.addColorStop(0, `rgba(120,210,70,${0.34 * fade})`);
    grd.addColorStop(0.7, `rgba(80,170,50,${0.22 * fade})`);
    grd.addColorStop(1, 'rgba(60,130,40,0)');
    g.fillStyle = grd;
    g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
    // burbujas que suben y estallan
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.8 + i * 0.37) % 1;
      const ang = i * 2.39;
      const bx = cx + Math.cos(ang) * rx * 0.55 * (0.4 + i / 10);
      const by = cy + ry * 0.4 - ph * ry * 0.9;
      const r = (1 - ph) * 2.6 + 0.6;
      g.fillStyle = `rgba(170,230,110,${0.5 * (1 - ph) * fade})`;
      g.beginPath(); g.arc(bx, by, r, 0, Math.PI * 2); g.fill();
    }
  }
}

// --- Niebla animada (blobs que derivan) ---
function drawFog(g, view) {
  const { W, arenaTop: aT, arenaH: aH } = view;
  const t = performance.now() / 1000;
  for (let i = 0; i < 3; i++) {
    const y = aT + aH * (0.22 + 0.28 * i);
    const x = ((t * (7 + i * 5) + i * 200) % (W + 320)) - 160;
    const r = 130 + i * 45;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(150,150,180,0.05)');
    grd.addColorStop(1, 'transparent');
    g.fillStyle = grd;
    g.beginPath(); g.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2); g.fill();
  }
}

// --- Cuervos que cruzan la arena ---
const crows = [];
let crowTimer = 2;
function drawCrows(g, view, dt) {
  const { W, arenaTop: aT, arenaH: aH } = view;
  crowTimer -= dt;
  if (crowTimer <= 0 && crows.length < 2) {
    crowTimer = 6 + Math.random() * 8;
    const dir = Math.random() < 0.5 ? 1 : -1;
    crows.push({ x: dir > 0 ? -20 : W + 20, y: aT + aH * (0.08 + Math.random() * 0.5), vx: dir * (55 + Math.random() * 35), ph: Math.random() * 10 });
  }
  const t = performance.now() / 1000;
  g.strokeStyle = 'rgba(8,6,12,0.85)'; g.lineWidth = 2; g.lineCap = 'round';
  for (let i = crows.length - 1; i >= 0; i--) {
    const c = crows[i];
    c.x += c.vx * dt;
    if (c.x < -30 || c.x > W + 30) { crows.splice(i, 1); continue; }
    const f = Math.sin(t * 13 + c.ph) * 4;
    g.beginPath();
    g.moveTo(c.x - 7, c.y + 1);
    g.quadraticCurveTo(c.x - 2, c.y - 5 - f, c.x, c.y);
    g.quadraticCurveTo(c.x + 2, c.y - 5 - f, c.x + 7, c.y + 1);
    g.stroke();
  }
}

// --- Humo (despliegue/muerte) y brasas ambientales, propiedad del render ---
const smoke = [];
const embers = [];

function spawnSmoke(x, y, col, n = 6, up = false) {
  for (let i = 0; i < n; i++) {
    smoke.push({
      x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 4,
      r: 2 + Math.random() * 3, vr: 9 + Math.random() * 10,
      vx: (Math.random() - 0.5) * 16, vy: up ? -(8 + Math.random() * 12) : -(2 + Math.random() * 6),
      life: 0.4 + Math.random() * 0.3, maxLife: 0.7, col,
    });
  }
}
function updateSmoke(g, dt) {
  for (let i = smoke.length - 1; i >= 0; i--) {
    const p = smoke[i];
    p.life -= dt; if (p.life <= 0) { smoke.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.vy += 6 * dt;
    g.globalAlpha = (p.life / p.maxLife) * 0.5;
    g.fillStyle = p.col;
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}
function updateEmbers(g, view, dt) {
  const { W, arenaTop: aT, arenaH: aH } = view;
  while (embers.length < 18) embers.push({ x: Math.random() * W, y: aT + Math.random() * aH, vy: -(4 + Math.random() * 8), vx: (Math.random() - 0.5) * 6, r: 0.6 + Math.random() * 1.2, tw: Math.random() * 10 });
  const t = performance.now() / 1000;
  for (const e of embers) {
    e.y += e.vy * dt; e.x += e.vx * dt;
    if (e.y < aT - 5) { e.y = aT + aH + 5; e.x = Math.random() * W; }
    g.fillStyle = `rgba(210,150,90,${0.12 + 0.16 * Math.abs(Math.sin(t * 2 + e.tw))})`;
    g.beginPath(); g.arc(e.x, e.y, e.r, 0, Math.PI * 2); g.fill();
  }
}

/** Llama de antorcha (dos capas que titilan). */
function flame(g, x, y, s, t) {
  const f = Math.sin(t * 12 + x) * 0.18;
  g.fillStyle = 'rgba(255,130,30,0.9)';
  g.beginPath();
  g.moveTo(x, y - 7 * s * (1 + f)); g.quadraticCurveTo(x - 3 * s, y - 2 * s, x - 2 * s, y);
  g.quadraticCurveTo(x, y + 1.5 * s, x + 2 * s, y); g.quadraticCurveTo(x + 3 * s, y - 2 * s, x, y - 7 * s * (1 + f));
  g.fill();
  g.fillStyle = 'rgba(255,225,110,0.95)';
  g.beginPath();
  g.moveTo(x, y - 4 * s * (1 + f)); g.quadraticCurveTo(x - 1.5 * s, y - 1 * s, x, y);
  g.quadraticCurveTo(x + 1.5 * s, y - 1 * s, x, y - 4 * s * (1 + f));
  g.fill();
}

// --- Fondo lejano: silueta de horizonte gótico arriba y abajo ---
function drawBackdrop(g, view) {
  g.fillStyle = 'rgba(18,14,26,0.55)';
  skyline(g, view, view.arenaTop + 2, 1);
  skyline(g, view, view.arenaTop + view.arenaH - 2, -1);
}
function skyline(g, view, baseY, dir) {
  const { W } = view;
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x = W * (i + 0.5) / n;
    const w = 24 + (i % 3) * 9;
    const h = (dir > 0 ? 20 : 16) + (i % 2) * 11;
    g.beginPath();
    g.moveTo(x - w / 2, baseY);
    g.lineTo(x - w / 2, baseY + dir * h * 0.5);
    g.lineTo(x, baseY + dir * h);            // techo puntiagudo
    g.lineTo(x + w / 2, baseY + dir * h * 0.5);
    g.lineTo(x + w / 2, baseY);
    g.closePath(); g.fill();
  }
}

// --- Clima: lluvia constante + relámpagos (más frecuentes con poca cordura) ---
const rain = [];
let lightning = 0;
let lightTimer = 4;
function drawWeather(g, view, dt, sanity) {
  const { W, arenaTop: aT, arenaH: aH } = view;
  const aB = aT + aH;

  while (rain.length < 55) rain.push({ x: Math.random() * W, y: aT + Math.random() * aH, s: 260 + Math.random() * 160, len: 8 + Math.random() * 8 });
  g.strokeStyle = 'rgba(150,170,210,0.16)'; g.lineWidth = 1;
  g.beginPath();
  for (const d of rain) {
    d.y += d.s * dt; d.x += d.s * 0.25 * dt;
    if (d.y > aB) { d.y = aT - 10; d.x = Math.random() * W; }
    g.moveTo(d.x, d.y); g.lineTo(d.x - d.len * 0.25, d.y - d.len);
  }
  g.stroke();

  const madness = 1 - (sanity ?? 100) / 100;
  lightTimer -= dt;
  if (lightTimer <= 0) { lightning = 1; lightTimer = 4 + Math.random() * 7 - madness * 5; }
  if (lightning > 0) {
    g.fillStyle = `rgba(200,210,255,${(lightning * 0.22).toFixed(3)})`;
    g.fillRect(0, aT, W, aH);
    if (lightning > 0.7) {
      g.strokeStyle = 'rgba(230,240,255,0.9)'; g.lineWidth = 2;
      let lx = W * (0.2 + Math.random() * 0.6), ly = aT;
      g.beginPath(); g.moveTo(lx, ly);
      while (ly < aB) { ly += 20 + Math.random() * 22; lx += (Math.random() - 0.5) * 30; g.lineTo(lx, ly); }
      g.stroke();
    }
    lightning = Math.max(0, lightning - dt * 4);
  }
}

// --- Números de daño flotantes ---
function drawFloaters(g, floaters) {
  if (!floaters || !floaters.length) return;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const f of floaters) {
    g.globalAlpha = Math.max(0, f.life / f.maxLife);
    g.font = 'bold ' + (f.size || 10) + 'px Arial';
    g.fillStyle = f.color;
    g.fillText(f.text, f.x, f.y);
  }
  g.globalAlpha = 1;
}

// --- Suelo de baldosas (estilo arena) + tinte por bando + vineta ---
function drawGround(g, view) {
  const { W, H, arenaTop: aT, arenaH: aH } = view;
  const aB = aT + aH;

  g.fillStyle = '#05030a';
  g.fillRect(0, 0, W, H);

  // Tablero de baldosas de piedra/musgo.
  const cols = 9;
  const tw = W / cols;
  const rows = Math.ceil(aH / tw);
  for (let r = 0; r < rows; r++) {
    const y = aT + r * tw;
    const hgt = Math.min(tw, aB - y);
    if (hgt <= 0) break;
    for (let cI = 0; cI < cols; cI++) {
      g.fillStyle = (r + cI) % 2 ? '#111610' : '#0c100b';
      g.fillRect(cI * tw, y, tw + 0.5, hgt + 0.5);
    }
  }

  // Tinte por mitad (enemigo frío arriba, tú cálido abajo).
  const half = g.createLinearGradient(0, aT, 0, aB);
  half.addColorStop(0, 'rgba(70,45,110,0.14)');
  half.addColorStop(0.5, 'rgba(0,0,0,0)');
  half.addColorStop(1, 'rgba(110,55,45,0.14)');
  g.fillStyle = half;
  g.fillRect(0, aT, W, aH);

  // Vineta radial (profundidad).
  const rg = g.createRadialGradient(W / 2, aT + aH * 0.5, aH * 0.15, W / 2, aT + aH * 0.5, aH * 0.72);
  rg.addColorStop(0, 'transparent');
  rg.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = rg;
  g.fillRect(0, aT, W, aH);
}

// --- Carriles (senderos de cada lado hacia los puentes) ---
function drawLanes(g, view) {
  const { W, arenaTop: aT, arenaH: aH } = view;
  const laneW = W * 0.17;
  for (const bx of ARENA.bridgeXs) {
    const x = W * bx - laneW / 2;
    const grd = g.createLinearGradient(x, 0, x + laneW, 0);
    grd.addColorStop(0, 'rgba(150,140,110,0.02)');
    grd.addColorStop(0.5, 'rgba(150,140,110,0.07)');
    grd.addColorStop(1, 'rgba(150,140,110,0.02)');
    g.fillStyle = grd;
    g.fillRect(x, aT, laneW, aH);
  }
}

// --- Marco de piedra de la arena + calaveras en las esquinas ---
function drawArenaBorder(g, view) {
  const { W, arenaTop: aT, arenaH: aH } = view;
  g.strokeStyle = '#2a2732'; g.lineWidth = 6; g.strokeRect(3, aT + 3, W - 6, aH - 6);
  g.strokeStyle = '#4a4552'; g.lineWidth = 1.5; g.strokeRect(6, aT + 6, W - 12, aH - 12);
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2; g.strokeRect(8.5, aT + 8.5, W - 17, aH - 17);
  const aB = aT + aH;
  for (const [cx, cy] of [[6, aT + 6], [W - 6, aT + 6], [6, aB - 6], [W - 6, aB - 6]]) cornerSkull(g, cx, cy);
}
function cornerSkull(g, x, y) {
  // Resplandor espectral tenue y parpadeante (refuerza el tono de horror de la arena).
  const flick = 0.5 + 0.5 * Math.abs(Math.sin(performance.now() / 1000 * 1.6 + x * 0.02 + y * 0.03));
  const glow = g.createRadialGradient(x, y, 0, x, y, 12);
  glow.addColorStop(0, `rgba(140,220,150,${0.16 * flick})`);
  glow.addColorStop(1, 'transparent');
  g.fillStyle = glow;
  g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.fill();

  g.fillStyle = '#3a3644';
  g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#15121a';
  g.beginPath(); g.arc(x - 1.4, y - 0.5, 1, 0, 7); g.arc(x + 1.4, y - 0.5, 1, 0, 7); g.fill();
  g.fillStyle = `rgba(140,220,150,${0.55 * flick})`;
  g.beginPath(); g.arc(x - 1.4, y - 0.5, 0.5, 0, 7); g.arc(x + 1.4, y - 0.5, 0.5, 0, 7); g.fill();
}

// Decoración ambiental fija (lápidas y árboles secos) en los bordes.
const DECOR = [
  { t: 'tree', x: 0.06, y: 0.17 }, { t: 'tree', x: 0.94, y: 0.19 },
  { t: 'tree', x: 0.05, y: 0.83 }, { t: 'tree', x: 0.95, y: 0.81 },
  { t: 'tomb', x: 0.1, y: 0.37 }, { t: 'tomb', x: 0.9, y: 0.41 },
  { t: 'tomb', x: 0.08, y: 0.6 }, { t: 'tomb', x: 0.92, y: 0.63 },
  { t: 'tomb', x: 0.14, y: 0.5 }, { t: 'tomb', x: 0.86, y: 0.5 },
];
function drawDecor(g, view) {
  for (const d of DECOR) {
    const x = view.sx(d.x), y = view.sy(d.y);
    if (d.t === 'tomb') tombstone(g, x, y); else deadTree(g, x, y);
  }
}
function tombstone(g, x, y) {
  g.save(); g.translate(x, y); g.rotate(-0.04);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(0, 9, 8, 2.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#26242e';
  g.beginPath(); g.moveTo(-6, 8); g.lineTo(-6, -4); g.arc(0, -4, 6, Math.PI, 0); g.lineTo(6, 8); g.closePath(); g.fill();
  g.strokeStyle = '#38343f'; g.lineWidth = 1; g.stroke();
  g.strokeStyle = '#423e49'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(0, -6); g.lineTo(0, 1); g.moveTo(-2.5, -3); g.lineTo(2.5, -3); g.stroke();
  g.restore();
}
function deadTree(g, x, y) {
  g.save(); g.translate(x, y);
  g.strokeStyle = '#1a1620'; g.lineWidth = 2.4; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, 11); g.lineTo(0, -11);
  g.moveTo(0, -2); g.lineTo(-6, -9);
  g.moveTo(0, -5); g.lineTo(6, -12);
  g.moveTo(0, -8); g.lineTo(-4, -15);
  g.stroke();
  g.restore();
}

// --- Río (agua con brillos animados) + puentes de piedra con tablones ---
function drawRiverAndBridges(g, view) {
  const { W, arenaTop: aT, arenaH: aH } = view;
  const ry = aT + aH * ARENA.riverY, rh = aH * ARENA.riverH;
  const t = performance.now() / 1000;

  const wg = g.createLinearGradient(0, ry, 0, ry + rh);
  wg.addColorStop(0, '#0a1626'); wg.addColorStop(0.5, '#123a5a'); wg.addColorStop(1, '#0a1626');
  g.fillStyle = wg; g.fillRect(0, ry, W, rh);

  // Brillos que se desplazan (agua en movimiento).
  g.save();
  g.beginPath(); g.rect(0, ry, W, rh); g.clip();
  g.strokeStyle = 'rgba(120,180,230,0.16)'; g.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const y = ry + rh * (0.2 + 0.2 * i);
    const off = ((t * (18 + i * 6) + i * 90) % (W + 120)) - 60;
    g.beginPath();
    for (let x = -60; x < W + 60; x += 24) g.lineTo(x, y + Math.sin((x + off) * 0.05) * 2);
    g.stroke();
  }
  g.restore();

  // Orillas.
  g.strokeStyle = '#20304a'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, ry); g.lineTo(W, ry); g.moveTo(0, ry + rh); g.lineTo(W, ry + rh); g.stroke();

  // Puentes de piedra con tablones y pilares.
  const bw = W * ARENA.bridgeW;
  for (const bx of ARENA.bridgeXs) {
    const x0 = W * bx - bw / 2, by = aT + aH * 0.44, bh = aH * 0.12;
    // pilares
    g.fillStyle = '#1c1822';
    g.fillRect(x0 - 2, by, 4, bh); g.fillRect(x0 + bw - 2, by, 4, bh);
    // tablero
    const bg = g.createLinearGradient(0, by, 0, by + bh);
    bg.addColorStop(0, '#4a4150'); bg.addColorStop(0.5, '#2a2430'); bg.addColorStop(1, '#4a4150');
    g.fillStyle = bg; g.fillRect(x0, by, bw, bh);
    // tablones
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1;
    for (let i = 1; i < 6; i++) { const y = by + bh * i / 6; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + bw, y); g.stroke(); }
    // barandas
    g.strokeStyle = '#5a5460'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(x0, by); g.lineTo(x0, by + bh); g.moveTo(x0 + bw, by); g.lineTo(x0 + bw, by + bh); g.stroke();
  }
}

function drawMidLine(g, view) {
  const { W, arenaTop: aT, arenaH: aH } = view;
  g.setLineDash([5, 6]); g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1;
  const y = aT + aH * ARENA.midY;
  g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
  g.setLineDash([]);
}

const animMap = new Map(); // id -> {px, py, mv} para detectar caminar

function drawUnits(g, state, view) {
  const now = performance.now() / 1000;
  const seen = new Set();

  for (const u of state.units) {
    if (u.dead) continue;

    const ux = view.sx(u.x);
    const groundY = view.sy(u.y);
    const flying = u.card.flying;
    const owner = u.owner;
    const face = owner === 'p' ? -1 : 1; // hacia dónde ataca (arriba = enemigo)

    // Detección de movimiento (para el ciclo de caminar).
    const id = u.id != null ? u.id : 'x' + Math.round(u.x * 900) + '_' + Math.round(u.y * 900);
    seen.add(id);
    const isNew = !animMap.has(id);
    const a = animMap.get(id) || { px: u.x, py: u.y, mv: 0, vx: 0, born: now };
    const moved = Math.hypot(u.x - a.px, u.y - a.py);
    a.mv = a.mv * 0.6 + moved * 0.4;
    a.vx = a.vx * 0.8 + (u.x - a.px) * 0.2; // velocidad horizontal (para inclinarse)
    a.px = u.x; a.py = u.y; a.sx = ux; a.sy = groundY; a.t = now;
    animMap.set(id, a);
    if (isNew) spawnSmoke(ux, groundY + 4, '#c8bca8', 7); // humo de despliegue
    const walking = a.mv > 0.0006;

    const phase = (u.id != null ? u.id : Math.floor(u.x * 97)) % 1000;
    const cadence = 6 + (u.card.spd || 0.6) * 6;      // ritmo de paso según velocidad
    const wp = now * cadence + phase;
    const lift = Math.abs(Math.sin(wp)) * (walking ? 1 : 0.25);
    const atk = u.atkAnim || 0;
    const lunge = face * Math.sin(Math.min(1, atk / 0.18) * Math.PI) * 5; // golpe con snap
    const cy = groundY - (flying ? 8 : 2) + lunge;
    const pop = now - a.born < 0.2 ? easeOutBack((now - a.born) / 0.2) : 1; // "pop" al aparecer
    const lean = Math.max(-0.14, Math.min(0.14, a.vx * 45)); // se inclina hacia el movimiento

    const col = u.card.color;
    const stroke = owner === 'p' ? '#6aa8f0' : '#f07070';
    const light = shade(col, 35), dark = shade(col, -35);

    // Sombra que se estira/encoge con el rebote.
    g.fillStyle = '#00000055';
    g.beginPath();
    g.ellipse(ux, groundY + 12, (flying ? 7 : 10) * (1 - lift * 0.18), (flying ? 2.5 : 4) * (1 - lift * 0.1), 0, 0, Math.PI * 2);
    g.fill();

    // Halo de equipo bajo los terrestres.
    if (!flying) {
      g.fillStyle = owner === 'p' ? 'rgba(60,130,220,0.4)' : 'rgba(210,60,60,0.4)';
      g.beginPath(); g.ellipse(ux, groundY + 11, 11, 3.5, 0, 0, Math.PI * 2); g.fill();
    }

    // Aura de estado bajo la unidad (soporta SP: stunT/slowT/shield y MP: st/sl/sh).
    const slowed = u.slowT > 0 || u.sl;
    const shielded = (u.shield || 0) > 0 || (u.sh || 0) > 0;
    if (slowed) {
      g.fillStyle = 'rgba(70,200,220,0.22)';
      g.beginPath(); g.ellipse(ux, cy, 13, 16, 0, 0, Math.PI * 2); g.fill();
    }
    if (shielded) {
      g.lineWidth = 3.5; g.strokeStyle = 'rgba(150,185,255,0.30)';
      g.beginPath(); g.arc(ux, cy, 14, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 1.6; g.strokeStyle = 'rgba(190,215,255,0.9)';
      g.beginPath(); g.arc(ux, cy, 14, 0, Math.PI * 2); g.stroke();
    }

    // Aura de rareza: las cartas épicas/legendarias destacan con un resplandor propio,
    // igual que en la vista de colección (refuerza la lectura de "poder" en combate).
    const rarity = u.card.rarity;
    const glowCol = rarity === 'legendary' ? 'rgba(255,208,110,0.9)'
      : rarity === 'epic' ? 'rgba(196,110,255,0.75)'
      : rarity === 'rare' ? 'rgba(110,180,255,0.5)'
      : null;
    if (glowCol) {
      g.save();
      g.shadowColor = glowCol;
      g.shadowBlur = rarity === 'legendary' ? 16 : rarity === 'epic' ? 11 : 7;
    }

    // Silueta propia de cada carta: se inclina hacia el movimiento y hace "pop".
    const ctx = { ux, cy, groundY, col, light, dark, stroke, now, phase, walking, atk, face, cadence, flying };
    const needT = pop !== 1 || Math.abs(lean) > 0.01;
    if (needT) { g.save(); g.translate(ux, groundY); g.rotate(lean); g.scale(pop, pop); g.translate(-ux, -groundY); }
    (BODY[u.card.id] || bodyCloak)(g, u, ctx);
    if (needT) g.restore();
    if (glowCol) g.restore();

    // Barra de vida: fina y solo si está dañada.
    const pct = Math.max(0, u.hp / u.maxHp);
    if (pct < 0.999) {
      g.fillStyle = '#000a'; g.fillRect(ux - 10, groundY + 16, 20, 2.5);
      g.fillStyle = owner === 'p' ? '#3f9bff' : '#ff4040';
      g.fillRect(ux - 10, groundY + 16, 20 * pct, 2.5);
    }

    // Estrellas de aturdimiento girando sobre la cabeza.
    if (u.stunT > 0 || u.st) {
      g.fillStyle = '#ffe14a'; g.font = '8px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let s = 0; s < 3; s++) {
        const a2 = now * 5 + s * (Math.PI * 2 / 3);
        g.fillText('✦', ux + Math.cos(a2) * 8, cy - 17 + Math.sin(a2) * 2.2);
      }
    }
  }

  // Unidades desaparecidas: humo de muerte (si murieron recién) y limpieza.
  for (const [key, a] of animMap) {
    if (!seen.has(key)) {
      if (a.sx != null && now - a.t < 0.25) { spawnSmoke(a.sx, a.sy, '#8a8a8a', 7); spawnSmoke(a.sx, a.sy - 4, '#5a5a5a', 4); }
      animMap.delete(key);
    }
  }
}

// --- Siluetas por carta (dibujan el cuerpo centrado en ctx.ux, ctx.cy) ---
const eyes = (g, x, y, col = '#ffe08a') => { g.fillStyle = col; g.beginPath(); g.arc(x - 2.4, y, 1.1, 0, 7); g.arc(x + 2.4, y, 1.1, 0, 7); g.fill(); };

/** Curva de aparición con rebote (overshoot) para el "pop" al desplegar. */
function easeOutBack(t) {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/** Pierna de 2 segmentos (muslo + espinilla con rodilla) que oscila 'sw' rad. */
function leg(g, hx, hy, sw, col) {
  const t = 5, s = 5;
  const kx = hx + Math.sin(sw) * t, ky = hy + Math.cos(sw) * t;
  const sh = sw * 0.4 + Math.max(0, sw) * 0.6; // rodilla dobla al llevar la pierna
  const fx = kx + Math.sin(sh) * s, fy = ky + Math.cos(sh) * s;
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(hx, hy); g.lineTo(kx, ky); g.lineTo(fx, fy);
  g.strokeStyle = '#0a0810'; g.lineWidth = 4; g.stroke();   // contorno
  g.strokeStyle = col; g.lineWidth = 2.4; g.stroke();        // relleno
}

/** Brazo de 2 segmentos (hombro + codo) que oscila 'sw' rad. */
function arm(g, sx, sy, sw, col) {
  const u = 4, f = 4;
  const ex = sx + Math.sin(sw) * u, ey = sy + Math.cos(sw) * u;
  const fa = sw + 0.4;
  const hx = ex + Math.sin(fa) * f, hy = ey + Math.cos(fa) * f;
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.lineTo(hx, hy);
  g.strokeStyle = '#0a0810'; g.lineWidth = 3.4; g.stroke();
  g.strokeStyle = col; g.lineWidth = 2; g.stroke();
}

/**
 * Bípedo animado: piernas caminan (alternadas), brazos se balancean, cabeza se
 * mece, y rebota al pisar. Devuelve puntos útiles (cabeza) para añadir extras.
 */
function humanoid(g, c, o = {}) {
  const amt = c.walking ? 1 : 0.25;
  const wp = c.now * c.cadence + c.phase;
  const swing = Math.sin(wp) * 0.6 * amt;
  const bob = -Math.abs(Math.sin(wp)) * 2 * amt;
  const cy = c.cy + bob;
  const hipY = cy + 7, shY = cy - 3, midY = (hipY + shY) / 2;
  const legC = o.legColor || c.dark;

  leg(g, c.ux - 2.5, hipY, swing, legC);
  leg(g, c.ux + 2.5, hipY, -swing, legC);

  const grad = g.createLinearGradient(c.ux - 6, 0, c.ux + 6, 0);
  grad.addColorStop(0, c.dark); grad.addColorStop(0.45, c.light); grad.addColorStop(1, c.dark);
  g.fillStyle = grad;
  g.beginPath(); g.ellipse(c.ux, midY + 1, o.wide ? 6.5 : 5, (hipY - shY) / 2 + 3.5, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = c.stroke; g.lineWidth = 1.2; g.stroke();

  const strike = c.atk > 0 ? c.atk / 0.18 : 0;
  if (o.armFwd) {
    const s2 = Math.sin(wp) * 0.25 * amt;
    arm(g, c.ux - 3, shY + 1, 1.25 + s2, c.col);
    arm(g, c.ux + 3, shY + 1, 1.25 - s2 - strike * 0.6, c.col);
  } else {
    arm(g, c.ux - 3, shY + 1, -swing * 0.7, c.col);
    arm(g, c.ux + 3, shY + 1, swing * 0.7 - strike, c.col);
  }

  const hox = Math.sin(wp) * 0.6 * amt;
  const headY = shY - 5;
  g.fillStyle = o.headColor || c.light;
  g.beginPath(); g.arc(c.ux + hox, headY, o.headR || 4.3, 0, Math.PI * 2); g.fill();
  g.strokeStyle = c.stroke; g.lineWidth = 1; g.stroke();
  eyes(g, c.ux + hox, headY, o.eyeColor || '#ffe08a');

  return { hx: c.ux + hox, headY, shY, cyBob: cy };
}

function bodyCloak(g, u, c) {
  const grad = g.createLinearGradient(0, c.cy - 12, 0, c.cy + 12);
  grad.addColorStop(0, c.light); grad.addColorStop(1, c.dark);
  g.fillStyle = grad; cloak(g, c.ux, c.cy, 18, 26); g.fill();
  g.strokeStyle = c.stroke; g.lineWidth = 1.4; g.stroke();
  g.font = '13px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(u.card.icon, c.ux, c.cy - 6);
}

function bodyZombie(g, u, c) {
  humanoid(g, c, { armFwd: true, headColor: '#7fae6a', eyeColor: '#a8ff90', legColor: c.dark });
}

function bodyGolem(g, u, c) {
  const amt = c.walking ? 1 : 0.2;
  const wp = c.now * (c.cadence * 0.8) + c.phase;
  const st = Math.sin(wp) * 0.35 * amt;
  const cy = c.cy - Math.abs(Math.sin(wp)) * 1.6 * amt;
  // piernas gruesas que pisan
  g.strokeStyle = c.dark; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(c.ux - 4, cy + 6); g.lineTo(c.ux - 4 + Math.sin(st) * 3, cy + 13); g.stroke();
  g.beginPath(); g.moveTo(c.ux + 4, cy + 6); g.lineTo(c.ux + 4 - Math.sin(st) * 3, cy + 13); g.stroke();
  // cuerpo rocoso
  const gx = g.createLinearGradient(c.ux - 12, 0, c.ux + 12, 0);
  gx.addColorStop(0, c.dark); gx.addColorStop(0.5, c.light); gx.addColorStop(1, c.dark);
  g.fillStyle = gx;
  g.beginPath();
  g.moveTo(c.ux - 11, cy + 7); g.lineTo(c.ux - 12, cy - 5); g.lineTo(c.ux - 6, cy - 13);
  g.lineTo(c.ux + 6, cy - 13); g.lineTo(c.ux + 12, cy - 5); g.lineTo(c.ux + 11, cy + 7);
  g.closePath(); g.fill();
  g.strokeStyle = c.stroke; g.lineWidth = 1.5; g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(c.ux - 3, cy - 11); g.lineTo(c.ux, cy - 3); g.lineTo(c.ux + 4, cy + 3); g.stroke();
  eyes(g, c.ux, cy - 6, '#ff9040');
  // brazos y puños que se balancean
  const asw = Math.sin(wp + Math.PI) * 0.3 * amt + (c.atk > 0 ? 0.5 * (c.atk / 0.18) : 0);
  const l1 = cy + 3 + Math.sin(asw) * 3, r1 = cy + 3 - Math.sin(asw) * 3;
  g.strokeStyle = c.light; g.lineWidth = 4.5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(c.ux - 9, cy - 6); g.lineTo(c.ux - 13, l1); g.stroke();
  g.beginPath(); g.moveTo(c.ux + 9, cy - 6); g.lineTo(c.ux + 13, r1); g.stroke();
  g.fillStyle = c.light;
  g.beginPath(); g.arc(c.ux - 13, l1, 3.8, 0, 7); g.arc(c.ux + 13, r1, 3.8, 0, 7); g.fill();
}

function bodyVampire(g, u, c) {
  // capa extendida detrás (ondea un poco)
  const sw = Math.sin(c.now * 6 + c.phase) * 1.5 * (c.walking ? 1 : 0.4);
  g.fillStyle = c.dark;
  g.beginPath();
  g.moveTo(c.ux, c.cy - 4);
  g.quadraticCurveTo(c.ux - 13 - sw, c.cy, c.ux - 9, c.cy + 12);
  g.lineTo(c.ux, c.cy + 6);
  g.lineTo(c.ux + 9, c.cy + 12);
  g.quadraticCurveTo(c.ux + 13 + sw, c.cy, c.ux, c.cy - 4);
  g.closePath(); g.fill();
  const r = humanoid(g, c, { headColor: '#e8e0e8', eyeColor: '#ff4040' });
  // colmillos
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(r.hx - 2, r.headY + 2); g.lineTo(r.hx - 1, r.headY + 4); g.lineTo(r.hx, r.headY + 2);
  g.moveTo(r.hx + 2, r.headY + 2); g.lineTo(r.hx + 1, r.headY + 4); g.lineTo(r.hx, r.headY + 2);
  g.fill();
}

function bodyWitch(g, u, c) {
  const r = humanoid(g, c, { wide: true, headColor: c.light, eyeColor: '#c8ff40' });
  // sombrero puntiagudo sobre la cabeza
  g.fillStyle = c.dark;
  g.beginPath(); g.moveTo(r.hx, r.headY - 15); g.lineTo(r.hx - 7, r.headY - 3); g.lineTo(r.hx + 7, r.headY - 3); g.closePath(); g.fill();
  g.strokeStyle = c.stroke; g.lineWidth = 1; g.stroke();
  g.fillStyle = c.dark; g.beginPath(); g.ellipse(r.hx, r.headY - 3, 9, 2.3, 0, 0, Math.PI * 2); g.fill();
}

function bodyRat(g, u, c) {
  const amt = c.walking ? 1 : 0.3;
  const wp = c.now * (c.cadence * 1.5) + c.phase;
  const cy = c.cy + 4 - Math.abs(Math.sin(wp)) * amt;
  const f = c.face; // mira hacia el enemigo
  // 4 patas alternadas
  g.strokeStyle = c.dark; g.lineWidth = 1.7; g.lineCap = 'round';
  for (const [lx, ph] of [[-5, wp], [-1, wp + Math.PI], [4, wp + Math.PI], [7, wp]]) {
    const s = Math.sin(ph) * 2.2 * amt;
    const bx = c.ux + lx * -f;
    g.beginPath(); g.moveTo(bx, cy + 1); g.lineTo(bx + s, cy + 6); g.stroke();
  }
  // cuerpo
  g.fillStyle = c.col; g.beginPath(); g.ellipse(c.ux, cy, 8, 4.5, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = c.stroke; g.lineWidth = 1; g.stroke();
  // cabeza con hocico
  const hx = c.ux - 6 * f;
  g.fillStyle = c.light; g.beginPath(); g.arc(hx, cy - 1, 3.6, 0, 7); g.fill(); g.stroke();
  g.fillStyle = c.light; g.beginPath(); g.moveTo(hx, cy - 1); g.lineTo(hx - 4 * f, cy + 0.5); g.lineTo(hx, cy + 2.5); g.fill();
  // orejas
  g.fillStyle = c.dark; g.beginPath(); g.arc(hx - 1 * f, cy - 4, 1.9, 0, 7); g.arc(hx + 2.5 * f, cy - 4, 1.9, 0, 7); g.fill();
  // cola ondulante
  const ts = Math.sin(wp) * 3;
  g.strokeStyle = c.dark; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(c.ux + 7 * f, cy); g.quadraticCurveTo(c.ux + 12 * f, cy - 2, c.ux + 14 * f, cy + 2 + ts); g.stroke();
  eyes(g, hx, cy - 1, '#ff6060');
}

function bodySkeleton(g, u, c) {
  const r = humanoid(g, c, { headColor: '#e8e6e0', eyeColor: '#151015', legColor: '#c8c6c0', headR: 4 });
  // costillas sobre el torso
  g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1;
  for (let i = 0; i < 3; i++) { const yy = r.cyBob + i * 3; g.beginPath(); g.moveTo(c.ux - 3.5, yy); g.quadraticCurveTo(c.ux, yy + 2, c.ux + 3.5, yy); g.stroke(); }
}

function bodyNecro(g, u, c) {
  const r = humanoid(g, c, { headColor: c.dark, eyeColor: '#a060ff' });
  // capucha sobre la cabeza
  g.fillStyle = c.dark;
  g.beginPath(); g.arc(r.hx, r.headY, 5.5, Math.PI, 0); g.lineTo(r.hx + 5, r.headY + 4); g.lineTo(r.hx - 5, r.headY + 4); g.closePath(); g.fill();
  eyes(g, r.hx, r.headY + 1, '#a060ff');
  // guadaña en la mano
  const gx = c.ux + 9 * c.face;
  g.strokeStyle = '#6a5a4a'; g.lineWidth = 1.8; g.lineCap = 'round';
  g.beginPath(); g.moveTo(gx, r.headY - 6); g.lineTo(gx, c.cy + 12); g.stroke();
  g.strokeStyle = '#c8c8d0'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(gx, r.headY - 6); g.quadraticCurveTo(gx - 9 * c.face, r.headY - 10, gx - 12 * c.face, r.headY - 3); g.stroke();
}

function bodyBat(g, u, c) {
  const cy = c.cy + Math.sin(c.now * 3 + c.phase) * 2.6; // flota
  const flap = Math.abs(Math.sin(c.now * 13 + c.phase)) * 5;
  g.fillStyle = c.dark;
  wing(g, c.ux - 5, cy, -1, flap); g.fill();
  wing(g, c.ux + 5, cy, 1, flap); g.fill();
  g.fillStyle = c.col;
  g.beginPath(); g.arc(c.ux, cy, 5, 0, 7); g.fill();
  g.strokeStyle = c.stroke; g.lineWidth = 1; g.stroke();
  g.fillStyle = c.dark;
  g.beginPath(); g.moveTo(c.ux - 3, cy - 4); g.lineTo(c.ux - 4, cy - 8); g.lineTo(c.ux - 1, cy - 5);
  g.moveTo(c.ux + 3, cy - 4); g.lineTo(c.ux + 4, cy - 8); g.lineTo(c.ux + 1, cy - 5); g.fill();
  eyes(g, c.ux, cy, '#ff5050');
}

function bodySpecter(g, u, c) {
  const cy = c.cy + Math.sin(c.now * 3 + c.phase) * 2.6; // flota
  const wob = Math.sin(c.now * 4 + c.phase) * 2;
  g.globalAlpha = 0.85;
  g.fillStyle = c.light;
  g.beginPath();
  g.arc(c.ux, cy - 3, 7, Math.PI, 0);
  g.lineTo(c.ux + 7, cy + 8);
  g.quadraticCurveTo(c.ux + 3.5, cy + 5 + wob, c.ux, cy + 9);
  g.quadraticCurveTo(c.ux - 3.5, cy + 5 - wob, c.ux - 7, cy + 8);
  g.closePath(); g.fill();
  g.strokeStyle = c.stroke; g.lineWidth = 1; g.stroke();
  g.globalAlpha = 1;
  g.fillStyle = '#0a0a12';
  g.beginPath(); g.arc(c.ux - 2.4, cy - 3, 1.4, 0, 7); g.arc(c.ux + 2.4, cy - 3, 1.4, 0, 7); g.fill();
}

/** Cañón: base de piedra + tubo que apunta al frente del bando. */
function bodyCannon(g, u, c) {
  const y = c.groundY + 2;
  // base de piedra
  g.fillStyle = '#3a3a42'; g.strokeStyle = '#15151c'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(c.ux - 10, y); g.lineTo(c.ux + 10, y); g.lineTo(c.ux + 7, y - 9); g.lineTo(c.ux - 7, y - 9); g.closePath();
  g.fill(); g.stroke();
  // ruedas
  g.fillStyle = '#1a1a20';
  g.beginPath(); g.arc(c.ux - 7, y - 1, 3, 0, 7); g.arc(c.ux + 7, y - 1, 3, 0, 7); g.fill();
  // tubo (apunta hacia el enemigo)
  const dir = c.face; // -1 jugador (arriba), +1 enemigo (abajo)
  g.save(); g.translate(c.ux, y - 9); g.rotate(dir * -0.5);
  const grad = g.createLinearGradient(-3, 0, 3, 0);
  grad.addColorStop(0, '#55555e'); grad.addColorStop(0.5, '#8a8a95'); grad.addColorStop(1, '#42424a');
  g.fillStyle = grad; g.strokeStyle = '#15151c'; g.lineWidth = 1.2;
  g.beginPath(); g.rect(-3.2, -16, 6.4, 16); g.fill(); g.stroke();
  g.fillStyle = '#0a0a10'; g.beginPath(); g.ellipse(0, -16, 3.2, 1.8, 0, 0, 7); g.fill();
  g.restore();
}

/** Trampa: barril de pólvora semienterrado con mecha encendida titilante. */
function bodyTrap(g, u, c) {
  const y = c.groundY + 3;
  // barril
  g.fillStyle = '#5a2f18'; g.strokeStyle = '#120a06'; g.lineWidth = 1.4;
  g.beginPath(); g.ellipse(c.ux, y, 9, 6.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  // aro metálico
  g.strokeStyle = '#241208'; g.lineWidth = 1.1;
  g.beginPath(); g.ellipse(c.ux, y, 9, 6.5, 0, 0.25, Math.PI - 0.25); g.stroke();
  g.fillStyle = '#3a1e0e';
  g.beginPath(); g.ellipse(c.ux, y - 2, 6, 3.4, 0, 0, Math.PI * 2); g.fill();
  // mecha curva desde el borde superior
  const fx0 = c.ux + 5, fy0 = y - 4;
  const tipX = fx0 + 2, tipY = fy0 - 11;
  g.strokeStyle = '#2a2a2a'; g.lineWidth = 1.6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(fx0, fy0); g.quadraticCurveTo(fx0 + 5, fy0 - 6, tipX, tipY); g.stroke();
  // chispa encendida (parpadeo rápido) + minisparks
  const sp = 0.5 + 0.5 * Math.sin(c.now * 14 + c.phase);
  const gr = g.createRadialGradient(tipX, tipY, 0, tipX, tipY, 4 + sp * 3);
  gr.addColorStop(0, 'rgba(255,244,190,0.95)');
  gr.addColorStop(0.4, `rgba(255,${140 + (sp * 90) | 0},40,0.8)`);
  gr.addColorStop(1, 'rgba(255,80,20,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(tipX, tipY, 4 + sp * 3, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,220,120,0.9)';
  g.beginPath(); g.arc(tipX + Math.sin(c.now * 20) * 1.5, tipY - sp * 2, 0.8, 0, 7); g.fill();
}

const BODY = {
  zombie: bodyZombie, golem: bodyGolem, vampire: bodyVampire, witch: bodyWitch,
  rats: bodyRat, skeletons: bodySkeleton, necro: bodyNecro, bat: bodyBat, specter: bodySpecter,
  cannon: bodyCannon, bomb: bodyTrap,
};

/** Silueta de figura encapuchada (cabeza redonda + falda festoneada). */
function cloak(g, x, y, w, h) {
  const hw = w / 2;
  const headCy = y - h / 2 + hw;
  const bot = y + h / 2;
  g.beginPath();
  g.arc(x, headCy, hw, Math.PI, 0, false);          // cabeza (media circunferencia)
  g.lineTo(x + hw, bot - 4);                          // lado derecho
  g.quadraticCurveTo(x + hw * 0.5, bot, x, bot - 3);  // festón inferior
  g.quadraticCurveTo(x - hw * 0.5, bot, x - hw, bot - 4);
  g.closePath();
}

/** Ala membranosa para los voladores. */
function wing(g, x, y, dir, flap) {
  g.beginPath();
  g.moveTo(x, y - 2);
  g.quadraticCurveTo(x + dir * 9, y - 8 - flap, x + dir * 13, y + 2);
  g.quadraticCurveTo(x + dir * 7, y + 3, x, y + 3);
  g.closePath();
}

/** Aclara/oscurece un color hex ('#rrggbb') sumando amt a cada canal. */
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const b = (v) => Math.max(0, Math.min(255, v | 0));
  return `rgb(${b(((n >> 16) & 255) + amt)},${b(((n >> 8) & 255) + amt)},${b((n & 255) + amt)})`;
}

function drawProjectiles(g, state) {
  const list = state.projectiles;
  if (!list || !list.length) return;
  for (const p of list) {
    const k = p.dur > 0 ? Math.min(1, p.t / p.dur) : 1;
    const x = p.x + (p.tx - p.x) * k;
    const y = p.y + (p.ty - p.y) * k;
    const k0 = Math.max(0, k - 0.3);
    const bx = p.x + (p.tx - p.x) * k0;
    const by = p.y + (p.ty - p.y) * k0;
    // estela
    g.strokeStyle = p.color; g.lineWidth = 2; g.globalAlpha = 0.7;
    g.beginPath(); g.moveTo(bx, by); g.lineTo(x, y); g.stroke();
    g.globalAlpha = 1;
    // cabeza brillante
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill();
  }
}

function drawParticles(g, state) {
  for (const p of state.particles) {
    g.globalAlpha = p.life / p.maxLife;
    g.fillStyle = p.color;
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

function drawHallucinations(g, state, view) {
  // Alucinaciones aleatorias cuando la cordura es baja.
  if (state.sanity < 40 && Math.random() < ((40 - state.sanity) / 40) * 0.015) {
    const fx = view.sx(0.1 + Math.random() * 0.8);
    const fy = view.sy(0.2 + Math.random() * 0.6);
    g.globalAlpha = 0.35 + Math.random() * 0.3;
    g.font = '16px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('👁', fx, fy);
    g.globalAlpha = 1;
  }
}

function drawDeployZone(g, state, view) {
  if (state.selCard < 0) return;
  const card = state.hand ? CARDS[state.hand[state.selCard]] : null;
  const spell = card && card.isSpell;
  const { W, arenaTop: aT, arenaH: aH } = view;

  if (spell) {
    // Hechizo: toda la arena es objetivo válido (resaltado ámbar).
    g.fillStyle = '#ffaa2016'; g.fillRect(0, aT, W, aH);
    g.strokeStyle = '#ffaa2055'; g.lineWidth = 2; g.strokeRect(1, aT + 1, W - 2, aH - 2);
  } else {
    // Unidad: solo tu mitad inferior.
    const y = aT + aH * RULES.deployZoneY;
    g.fillStyle = '#4080ff14'; g.fillRect(0, y, W, aH * (1 - RULES.deployZoneY));
    g.strokeStyle = '#4080ff44'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
  }

  // Aro indicador en el punto de mira (verde válido / rojo inválido).
  if (state.aim) {
    const ax = view.sx(state.aim.x), ay = view.sy(state.aim.y);
    const valid = spell || state.aim.y >= RULES.deployZoneY;
    g.strokeStyle = valid ? 'rgba(90,220,120,0.9)' : 'rgba(230,80,80,0.9)';
    g.lineWidth = 2;
    g.beginPath(); g.ellipse(ax, ay, 17, 8, 0, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 0.5;
    g.beginPath(); g.ellipse(ax, ay, 11, 5, 0, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
    g.beginPath(); g.moveTo(ax - 6, ay); g.lineTo(ax + 6, ay); g.moveTo(ax, ay - 4); g.lineTo(ax, ay + 4); g.stroke();
  }
}

function drawTowers(g, towers, view, owner) {
  const ids = owner === 'p' ? ['p1', 'p2', 'pk'] : ['e1', 'e2', 'ek'];
  for (const id of ids) {
    const t = towers.find((x) => x.id === id);
    if (t) drawTower(g, t, view, owner);
  }
}

/** Torre gótica de piedra: cuerpo cónico, almenas, aguja, ventana y grietas. */
function drawTower(g, t, view, owner) {
  const tx = view.sx(t.x);
  const ty = view.sy(t.y);
  const king = t.type === 'king';
  const sz = king ? 21 : 15;
  const pct = t.hp / t.max;

  const accent = owner === 'p' ? '#3f7fd8' : '#c83a3a';
  const accentLight = owner === 'p' ? '#7fbaff' : '#ff7a7a';
  const auraCol = owner === 'p' ? 'rgba(60,130,220,0.22)' : 'rgba(210,60,60,0.22)';

  const bw = sz * 1.5, tw = sz * 1.15, h = sz * 2.7;
  const top = ty - h;

  // Aura de equipo.
  const aura = g.createRadialGradient(tx, top + h * 0.3, sz * 0.4, tx, top + h * 0.3, sz * 2.6);
  aura.addColorStop(0, auraCol); aura.addColorStop(1, 'transparent');
  g.fillStyle = aura;
  g.fillRect(tx - sz * 2.6, top - sz, sz * 5.2, h + sz * 2);

  // Sombra.
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath(); g.ellipse(tx, ty + sz * 0.5, sz * 1.35, sz * 0.4, 0, 0, Math.PI * 2); g.fill();

  // Plataforma de piedra (base de la torre, estilo arena).
  g.fillStyle = '#2c2836';
  g.beginPath(); g.ellipse(tx, ty + sz * 0.3, sz * 1.35, sz * 0.5, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#403a4a'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = '#1a1722';
  g.beginPath(); g.ellipse(tx, ty + sz * 0.28, sz * 1.05, sz * 0.38, 0, 0, Math.PI * 2); g.fill();

  // Cuerpo cónico de piedra (degradado lateral).
  const body = g.createLinearGradient(tx - bw / 2, 0, tx + bw / 2, 0);
  body.addColorStop(0, '#211e28'); body.addColorStop(0.4, '#454150'); body.addColorStop(1, '#211e28');
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(tx - bw / 2, ty); g.lineTo(tx - tw / 2, top); g.lineTo(tx + tw / 2, top); g.lineTo(tx + bw / 2, ty); g.closePath();
  g.fill();
  g.strokeStyle = '#14111a'; g.lineWidth = 1.5; g.stroke();

  // Hiladas de piedra.
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const wI = tw / 2 + (bw - tw) / 2 * (i / 5);
    const y = ty - h * i / 5;
    g.beginPath(); g.moveTo(tx - wI, y); g.lineTo(tx + wI, y); g.stroke();
  }

  // Almenas.
  g.fillStyle = '#3a3644';
  const merlons = king ? 4 : 3;
  const mW = tw / (merlons * 2 - 1);
  for (let i = 0; i < merlons; i++) g.fillRect(tx - tw / 2 + i * mW * 2, top - 6, mW, 6);

  // Ventana ojival iluminada (color de equipo) con parpadeo.
  const wW = sz * 0.32, wy = ty - h * 0.52, wH = sz * 0.5;
  const flick = 0.55 + 0.45 * Math.abs(Math.sin(performance.now() / 1000 * 2.3 + tx * 0.05));
  const glow = g.createRadialGradient(tx, wy + wH * 0.3, 1, tx, wy + wH * 0.3, sz);
  glow.addColorStop(0, (owner === 'p' ? 'rgba(90,160,240,' : 'rgba(240,90,90,') + (0.5 * flick).toFixed(2) + ')');
  glow.addColorStop(1, 'transparent');
  g.fillStyle = glow; g.beginPath(); g.arc(tx, wy + wH * 0.3, sz, 0, Math.PI * 2); g.fill();
  g.fillStyle = accent;
  g.beginPath();
  g.moveTo(tx - wW, wy + wH); g.lineTo(tx - wW, wy); g.arc(tx, wy, wW, Math.PI, 0); g.lineTo(tx + wW, wy + wH); g.closePath();
  g.fill();
  g.globalAlpha = flick;
  g.fillStyle = accentLight;
  g.fillRect(tx - 1, wy - wW * 0.4, 2, wH + wW * 0.4);
  g.globalAlpha = 1;

  // Aguja (spire) inclinada al color de equipo + remate.
  const spireBase = tw * 0.72, spireH = king ? sz * 1.8 : sz * 1.4, apexY = top - 6 - spireH;
  g.fillStyle = shade(accent, -45);
  g.beginPath(); g.moveTo(tx, apexY); g.lineTo(tx - spireBase / 2, top - 6); g.lineTo(tx + spireBase / 2, top - 6); g.closePath();
  g.fill();
  g.strokeStyle = accent; g.lineWidth = 1; g.stroke();

  if (king) {
    g.font = '12px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('👑', tx, apexY - 2);
  } else {
    // banderín
    g.strokeStyle = accentLight; g.lineWidth = 1;
    g.beginPath(); g.moveTo(tx, apexY); g.lineTo(tx, apexY - 7); g.stroke();
    g.fillStyle = accentLight;
    g.beginPath(); g.moveTo(tx, apexY - 7); g.lineTo(tx + 7, apexY - 5); g.lineTo(tx, apexY - 3); g.closePath(); g.fill();
  }

  // Antorchas encendidas flanqueando la torre.
  const tt = performance.now() / 1000;
  flame(g, tx - sz * 1.05, ty + sz * 0.12, king ? 1.3 : 1, tt);
  flame(g, tx + sz * 1.05, ty + sz * 0.12, king ? 1.3 : 1, tt + 1.3);

  // Grietas de daño.
  if (pct < 0.6) drawCracks(g, tx, ty, tw, h, pct);

  // Barra de vida (con aviso pulsante cuando la torre está crítica).
  const barW = sz * 1.7, barY = ty + sz * 0.65;
  g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(tx - barW / 2, barY, barW, 4);
  const critical = pct <= 0.25;
  if (critical) {
    const p2 = 0.5 + 0.5 * Math.sin(performance.now() / 1000 * 5);
    g.fillStyle = `rgba(216,48,48,${0.25 + 0.25 * p2})`;
    g.fillRect(tx - barW / 2 - 2, barY - 2, barW + 4, 8);
  }
  g.fillStyle = pct > 0.5 ? '#40c060' : pct > 0.25 ? '#c0a020' : '#d83030';
  g.fillRect(tx - barW / 2, barY, barW * pct, 4);

  // Etiqueta del rey.
  if (king) {
    g.font = '8px Arial'; g.fillStyle = accentLight;
    g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillText(owner === 'p' ? 'REY' : 'ENEMIGO', tx, ty + sz * 0.65 + 6);
  }
}

function drawCracks(g, tx, ty, tw, h, pct) {
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(tx - tw * 0.1, ty - h * 0.8); g.lineTo(tx - tw * 0.25, ty - h * 0.5); g.lineTo(tx - tw * 0.12, ty - h * 0.25);
  if (pct < 0.3) {
    g.moveTo(tx + tw * 0.2, ty - h * 0.7); g.lineTo(tx + tw * 0.08, ty - h * 0.45); g.lineTo(tx + tw * 0.28, ty - h * 0.2);
  }
  g.stroke();
}
