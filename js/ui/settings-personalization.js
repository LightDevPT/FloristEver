/* ==========================================================================
   FloristEver — Personalização da roupa do boneco principal
   Uso:
     import { mountSettingsPersonalization } from './js/ui/settings-personalization.js';
     const ctrl = mountSettingsPersonalization(container, {
       isUnlocked: (item) => progresso.desbloqueou(item.id), // opcional
       onSave: ({ items, outfits }) => sincronizarConta(items, outfits), // opcional
       storage: null, // null = não usar localStorage (usa só o onSave)
     });
   O boneco é desenhado em canvas (vista de cima, 4 direções), sem imagens.
   ========================================================================== */

import { assetManager } from '../assets.js';
import { getIcon } from '../icons.js';

const STORAGE_KEY = 'floristever.personalization.v1';
const TAU = Math.PI * 2;
const INK = '#2a3b31';
const SKIN = '#f1c9a5';
const UNDER = '#e9e2cf';
const HAIR = '#6b4630';

/* ---------- Dados ---------- */

const PALETTE = [
  { id: 'musgo', name: 'Verde-musgo', hex: '#4f7a5e' },
  { id: 'petala', name: 'Rosa-pétala', hex: '#e58fa6' },
  { id: 'girassol', name: 'Amarelo-girassol', hex: '#f2c14e' },
  { id: 'ceu', name: 'Azul-céu', hex: '#7fb3d5' },
  { id: 'lilas', name: 'Lilás', hex: '#a98ad1' },
  { id: 'outono', name: 'Laranja-outono', hex: '#e0864a' },
  { id: 'papoila', name: 'Vermelho-papoila', hex: '#d6483f' },
  { id: 'creme', name: 'Creme', hex: '#f5ecd7' },
  { id: 'terra', name: 'Castanho-terra', hex: '#8a5a3b' },
  { id: 'carvao', name: 'Carvão', hex: '#3b4540' },
];
const PALETTE_BY_ID = new Map(PALETTE.map((c) => [c.id, c]));

const SKIN_TONES = [
  { id: 'claro', name: 'Claro', hex: '#FFEBD1' },
  { id: 'medio', name: 'Médio', hex: '#E8B98F' },
  { id: 'escuro', name: 'Escuro', hex: '#9B6440' },
  { id: 'profundo', name: 'Profundo', hex: '#6E4430' },
];
const HAIR_TONES = [
  { id: 'castanho', name: 'Castanho', hex: '#6B4630' },
  { id: 'preto', name: 'Preto', hex: '#2F241F' },
  { id: 'louro', name: 'Louro', hex: '#D9A441' },
  { id: 'ruivo', name: 'Ruivo', hex: '#B5523B' },
  { id: 'cinza', name: 'Cinza', hex: '#C9C5BD' },
];

const SLOTS = [
  { id: 'hat', label: 'Chapéu', icon: 'hat', focus: { x: 120, y: 68, size: 150 }, none: 'Sem chapéu' },
  { id: 'top', label: 'Parte de cima', icon: 'top', focus: { x: 120, y: 172, size: 140 }, none: 'Básica' },
  { id: 'bottom', label: 'Parte de baixo', icon: 'bottom', focus: { x: 120, y: 228, size: 130 }, none: 'Básica' },
  { id: 'shoes', label: 'Calçado', icon: 'shoes', focus: { x: 120, y: 244, size: 120 }, none: 'Descalço' },
  { id: 'apron', label: 'Avental', icon: 'apron', focus: { x: 120, y: 192, size: 140 }, none: 'Sem avental' },
  { id: 'accessory', label: 'Acessórios', icon: 'accessory', focus: { x: 120, y: 175, size: 190 }, none: 'Sem acessório' },
];
const SLOT_ORDER = SLOTS.map((s) => s.id);

// As condições de desbloqueio (lock.hint) são exemplos: troca-as pelas regras reais do jogo.
const PIECES = [
  { slot: 'hat', id: 'palha', name: 'Chapéu de palha', desc: 'Sombra para as tardes nos canteiros.' },
  { slot: 'hat', id: 'boina', name: 'Boina', desc: 'Para os dias de mercado.' },
  { slot: 'hat', id: 'lenco', name: 'Lenço na cabeça', desc: 'Prende o cabelo enquanto colhes.' },
  { slot: 'hat', id: 'coroa', name: 'Coroa de flores', desc: 'Para quem já tem flores a mais.', lock: { hint: 'Chega ao nível 5' } },
  { slot: 'top', id: 'tshirt', name: 'T-shirt', desc: 'Leve e fresca para o verão.' },
  { slot: 'top', id: 'camisola', name: 'Camisola de gola', desc: 'Quente para as manhãs de outono.' },
  { slot: 'top', id: 'xadrez', name: 'Camisa aos quadrados', desc: 'Com as mangas dobradas, pronta para o trabalho.' },
  { slot: 'top', id: 'colete', name: 'Colete', desc: 'Aberto à frente, com botões.' },
  { slot: 'bottom', id: 'calcas', name: 'Calças', desc: 'Resistentes à terra e à lama.' },
  { slot: 'bottom', id: 'calcoes', name: 'Calções', desc: 'Para os dias de sol.' },
  { slot: 'bottom', id: 'saia', name: 'Saia', desc: 'Roda ao andar entre os canteiros.' },
  { slot: 'bottom', id: 'macacao', name: 'Jardineiras', desc: 'Calças com peitilho e alças.' },
  { slot: 'shoes', id: 'botas', name: 'Botas de borracha', desc: 'À prova de rega.' },
  { slot: 'shoes', id: 'sapatilhas', name: 'Sapatilhas', desc: 'Para andar depressa pela loja.' },
  { slot: 'shoes', id: 'sandalias', name: 'Sandálias', desc: 'Abertas e frescas.' },
  { slot: 'apron', id: 'avental-florista', name: 'Avental de florista', desc: 'Com bolso para a tesoura e as fitas.' },
  { slot: 'apron', id: 'avental-jardineiro', name: 'Avental de jardineiro', desc: 'Mais comprido, com bolso grande.', lock: { hint: '10 encomendas entregues' } },
  { slot: 'accessory', id: 'lenco-pescoco', name: 'Lenço ao pescoço', desc: 'Um toque de cor junto à cara.' },
  { slot: 'accessory', id: 'luvas', name: 'Luvas de jardim', desc: 'Protegem as mãos dos espinhos.' },
  { slot: 'accessory', id: 'cesto', name: 'Cesto de flores', desc: 'Leva as flores acabadas de colher.', lock: { hint: 'Loja no nível 3' } },
];

const CATALOG = [];
for (const slot of SLOTS) {
  CATALOG.push({ slot: slot.id, id: 'none', name: slot.none, desc: 'Sem peça por cima da roupa base.', colorable: false });
  for (const p of PIECES.filter((x) => x.slot === slot.id)) CATALOG.push({ colorable: true, ...p });
}
const CATALOG_BY_KEY = new Map(CATALOG.map((i) => [`${i.slot}:${i.id}`, i]));

const DEFAULT_ITEMS = {
  hat: { id: 'palha', color: 'creme' },
  top: { id: 'tshirt', color: 'musgo' },
  bottom: { id: 'macacao', color: 'petala' },
  shoes: { id: 'botas', color: 'girassol' },
  apron: { id: 'none', color: 'petala' },
  accessory: { id: 'none', color: 'petala' },
};

const DIRECTIONS = [
  ['down', 'Frente'],
  ['left', 'Esquerda'],
  ['up', 'Costas'],
  ['right', 'Direita'],
];

/* ---------- Utilitários de cor e desenho ---------- */

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const lighten = (hex, t) => mix(hex, '#ffffff', t);
const darken = (hex, t) => mix(hex, '#000000', t);

function fillStroke(ctx, fill, stroke = true) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) ctx.stroke();
}
function rrectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
function rrect(ctx, x, y, w, h, r, fill, stroke = true) {
  rrectPath(ctx, x, y, w, h, r);
  fillStroke(ctx, fill, stroke);
}
function ellipse(ctx, x, y, rx, ry, fill, stroke = true) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  fillStroke(ctx, fill, stroke);
}
function poly(ctx, pts, fill, stroke = true) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  fillStroke(ctx, fill, stroke);
}

/* ---------- Boneco (vista de cima, 240 x 300) ---------- */

function geometry(dir) {
  const side = dir === 'left' || dir === 'right';
  const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const cx = 120 + dx * 4;
  const tw = side ? 50 : 74;
  return {
    dir, side, dx, cx, tw,
    back: dir === 'up',
    tx: cx - tw / 2, ty: 132, th: 84,
    hx: cx + dx * 2, hy: 92,
    legX: side ? [cx - 7, cx + 7] : [cx - 15, cx + 15],
    legW: 24, legTop: 206, legBottom: 250,
    armX: side ? [cx] : [cx - tw / 2 - 9, cx + tw / 2 + 9],
    armW: 18, armTop: 142, armBottom: 198, handY: 204,
  };
}

function resolveItems(items) {
  const out = {};
  for (const slot of SLOT_ORDER) {
    const e = items && items[slot];
    out[slot] = e && e.id !== 'none' ? { id: e.id, hex: (PALETTE_BY_ID.get(e.color) || PALETTE[0]).hex } : null;
  }
  return out;
}

function drawLegs(ctx, g, it) {
  const b = it.bottom;
  for (const x of g.legX) rrect(ctx, x - g.legW / 2, g.legTop, g.legW, g.legBottom - g.legTop, 9, SKIN);
  if (!b) {
    for (const x of g.legX) rrect(ctx, x - g.legW / 2, g.legTop, g.legW, 20, 8, UNDER);
    return;
  }
  const c = b.hex;
  if (b.id === 'calcas' || b.id === 'macacao') {
    for (const x of g.legX) {
      rrect(ctx, x - g.legW / 2 - 1, g.legTop, g.legW + 2, g.legBottom - g.legTop, 9, c);
      rrect(ctx, x - g.legW / 2 - 1, g.legBottom - 12, g.legW + 2, 12, 5, darken(c, 0.18));
    }
  } else if (b.id === 'calcoes') {
    for (const x of g.legX) rrect(ctx, x - g.legW / 2 - 1, g.legTop, g.legW + 2, 28, 9, c);
  } else if (b.id === 'saia') {
    const w = g.tw / 2;
    ctx.beginPath();
    ctx.moveTo(g.cx - w + 2, 198);
    ctx.lineTo(g.cx + w - 2, 198);
    ctx.lineTo(g.cx + w + 14, 236);
    ctx.quadraticCurveTo(g.cx, 246, g.cx - w - 14, 236);
    ctx.closePath();
    fillStroke(ctx, c);
    ctx.beginPath();
    ctx.moveTo(g.cx - w - 12, 230);
    ctx.quadraticCurveTo(g.cx, 240, g.cx + w + 12, 230);
    ctx.lineTo(g.cx + w + 14, 236);
    ctx.quadraticCurveTo(g.cx, 246, g.cx - w - 14, 236);
    ctx.closePath();
    ctx.fillStyle = darken(c, 0.15);
    ctx.fill();
  }
}

function drawShoes(ctx, g, it) {
  const s = it.shoes;
  g.legX.forEach((x) => {
    const fx = x + g.dx * (g.side ? 7 : 0);
    const fy = 252;
    const rx = g.side ? 19 : 15;
    const ry = g.back ? 8 : 10;
    if (!s) return ellipse(ctx, fx, fy, rx, ry, SKIN);
    const c = s.hex;
    if (s.id === 'botas') {
      rrect(ctx, x - g.legW / 2 - 1, g.legBottom - 28, g.legW + 2, 26, 7, c);
      ellipse(ctx, fx, fy, rx + 1, ry + 1, c);
      rrect(ctx, x - g.legW / 2 - 1, g.legBottom - 28, g.legW + 2, 6, 3, darken(c, 0.2));
    } else if (s.id === 'sapatilhas') {
      ellipse(ctx, fx, fy, rx + 1, ry + 1, c);
      ctx.beginPath();
      ctx.ellipse(fx, fy + ry - 2, rx, 3, 0, 0, TAU);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      if (!g.back) {
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 2; i++) {
          ctx.beginPath();
          ctx.arc(fx - 4 + i * 8, fy - 3, 1.8, 0, TAU);
          ctx.fill();
        }
      }
    } else if (s.id === 'sandalias') {
      ellipse(ctx, fx, fy, rx, ry, SKIN);
      rrect(ctx, fx - rx + 2, fy - 3, rx * 2 - 4, 5, 2, c);
      rrect(ctx, x - g.legW / 2, g.legBottom - 6, g.legW, 5, 2, c);
    }
  });
}

function torsoPath(ctx, g) {
  rrectPath(ctx, g.tx, g.ty, g.tw, g.th, 16);
}

function drawTorso(ctx, g, it) {
  torsoPath(ctx, g);
  fillStroke(ctx, UNDER);
  const t = it.top;
  if (!t) return;
  const c = t.hex;
  ctx.save();
  torsoPath(ctx, g);
  ctx.clip();
  if (t.id === 'colete' && !g.back && !g.side) {
    poly(ctx, [[g.tx, g.ty], [g.cx - 12, g.ty], [g.cx - 5, g.ty + g.th], [g.tx, g.ty + g.th]], c);
    poly(ctx, [[g.cx + 12, g.ty], [g.tx + g.tw, g.ty], [g.tx + g.tw, g.ty + g.th], [g.cx + 5, g.ty + g.th]], c);
  } else {
    ctx.fillStyle = c;
    ctx.fillRect(g.tx, g.ty, g.tw, g.th);
  }
  if (t.id === 'tshirt') {
    ctx.fillStyle = darken(c, 0.1);
    ctx.fillRect(g.tx, g.ty + g.th - 8, g.tw, 8);
  } else if (t.id === 'camisola') {
    ctx.fillStyle = darken(c, 0.16);
    ctx.fillRect(g.tx, g.ty + g.th - 12, g.tw, 12);
    ctx.strokeStyle = 'rgba(0,0,0,.1)';
    ctx.lineWidth = 2;
    for (let x = g.tx + 8; x < g.tx + g.tw; x += 9) {
      ctx.beginPath();
      ctx.moveTo(x, g.ty + g.th - 12);
      ctx.lineTo(x, g.ty + g.th);
      ctx.stroke();
    }
  } else if (t.id === 'xadrez') {
    ctx.strokeStyle = 'rgba(255,255,255,.42)';
    ctx.lineWidth = 5;
    for (let x = g.tx + 6; x < g.tx + g.tw; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, g.ty);
      ctx.lineTo(x, g.ty + g.th);
      ctx.stroke();
    }
    for (let y = g.ty + 8; y < g.ty + g.th; y += 14) {
      ctx.beginPath();
      ctx.moveTo(g.tx, y);
      ctx.lineTo(g.tx + g.tw, y);
      ctx.stroke();
    }
  }
  ctx.restore();
  torsoPath(ctx, g);
  ctx.stroke();

  if (t.id === 'camisola') {
    rrect(ctx, g.cx - 22, g.ty + 4, 44, 13, 6, darken(c, 0.15));
  } else if (t.id === 'xadrez' && !g.back) {
    poly(ctx, [[g.cx - 22, g.ty + 2], [g.cx - 2, g.ty + 20], [g.cx - 2, g.ty + 2]], lighten(c, 0.4));
    poly(ctx, [[g.cx + 22, g.ty + 2], [g.cx + 2, g.ty + 20], [g.cx + 2, g.ty + 2]], lighten(c, 0.4));
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(g.cx, g.ty + 32 + i * 17, 2.6, 0, TAU);
      ctx.fill();
    }
  } else if (t.id === 'colete' && !g.back && !g.side) {
    ctx.fillStyle = darken(c, 0.3);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(g.cx - 8, g.ty + 34 + i * 16, 2.6, 0, TAU);
      ctx.fill();
    }
  }
}

function drawBottomOver(ctx, g, it) {
  const b = it.bottom;
  if (!b || b.id !== 'macacao') return;
  const c = b.hex;
  if (g.back) {
    rrect(ctx, g.tx, g.ty + 58, g.tw, 26, 5, c);
    rrect(ctx, g.cx - 20, g.ty - 2, 9, 62, 3, c);
    rrect(ctx, g.cx + 11, g.ty - 2, 9, 62, 3, c);
    return;
  }
  const w = g.side ? 28 : 42;
  rrect(ctx, g.cx - w / 2, g.ty + 24, w, 40, 6, c);
  rrect(ctx, g.cx - w / 2, g.ty - 2, 9, 30, 3, c);
  if (!g.side) rrect(ctx, g.cx + w / 2 - 9, g.ty - 2, 9, 30, 3, c);
  ctx.fillStyle = '#f2c14e';
  for (const bx of g.side ? [g.cx - w / 2 + 4.5] : [g.cx - w / 2 + 4.5, g.cx + w / 2 - 4.5]) {
    ctx.beginPath();
    ctx.arc(bx, g.ty + 26, 3, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
}

function drawApron(ctx, g, it) {
  const a = it.apron;
  if (!a) return;
  const c = a.hex;
  const garden = a.id === 'avental-jardineiro';
  const trim = darken(c, 0.18);
  ctx.save();
  if (g.back) {
    rrect(ctx, g.tx - 1, g.ty + 44, g.tw + 2, 9, 3, c);
    ellipse(ctx, g.cx - 9, g.ty + 49, 8, 5, c);
    ellipse(ctx, g.cx + 9, g.ty + 49, 8, 5, c);
    poly(ctx, [[g.cx - 2, g.ty + 52], [g.cx - 8, g.ty + 72], [g.cx, g.ty + 66]], trim);
    poly(ctx, [[g.cx + 2, g.ty + 52], [g.cx + 8, g.ty + 72], [g.cx, g.ty + 66]], trim);
    ellipse(ctx, g.cx, g.ty + 49, 4, 4, trim);
    ctx.restore();
    return;
  }
  const w = (g.side ? 40 : 58) + (garden ? 4 : 0);
  const x = g.cx - w / 2;
  const top = garden ? 146 : 152;
  const h = garden ? 100 : 88;
  // alças ao pescoço
  for (const [sx, ex] of [[x + 8, g.cx - 12], [x + w - 8, g.cx + 12]]) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(sx, top + 2);
    ctx.lineTo(ex, g.ty + 2);
    ctx.stroke();
    ctx.strokeStyle = c;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, top + 2);
    ctx.lineTo(ex, g.ty + 2);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  rrect(ctx, x, top, w, h, 12, c);
  rrect(ctx, x + 1, top + h - 9, w - 2, 8, 4, trim, false);
  if (garden) {
    rrect(ctx, g.cx - 8, top + 40, 5, 14, 2, '#b98a4e');
    rrect(ctx, g.cx + 4, top + 42, 5, 12, 2, '#6c7f8a');
    rrect(ctx, g.cx - 19, top + 50, 38, 30, 5, trim);
  } else {
    rrect(ctx, g.cx - 15, top + 44, 30, 22, 6, lighten(c, 0.28));
    ellipse(ctx, g.cx, top + 54, 4, 4, '#f2c14e', false);
  }
  if (!g.side) {
    ellipse(ctx, x - 2, top + 30, 5, 5, trim);
    ellipse(ctx, x + w + 2, top + 30, 5, 5, trim);
  }
  ctx.restore();
}

const SLEEVE = {
  base: { len: 26 },
  tshirt: { len: 30 },
  camisola: { len: 58, cuff: true },
  xadrez: { len: 44, cuff: true },
  colete: { len: 26, base: true },
};

function drawArms(ctx, g, it) {
  const t = it.top;
  const sl = t ? SLEEVE[t.id] : SLEEVE.base;
  const col = !t || sl.base ? UNDER : t.hex;
  for (const x of g.armX) {
    rrect(ctx, x - g.armW / 2, g.armTop, g.armW, g.armBottom - g.armTop, 9, SKIN);
    rrect(ctx, x - g.armW / 2 - 1, g.armTop - 2, g.armW + 2, sl.len, 9, col);
    if (sl.cuff) rrect(ctx, x - g.armW / 2 - 1, g.armTop - 2 + sl.len - 8, g.armW + 2, 8, 4, darken(col, 0.18));
    ellipse(ctx, x, g.handY, 9, 9, SKIN);
  }
}

function drawAccessory(ctx, g, it) {
  const a = it.accessory;
  if (!a) return;
  const c = a.hex;
  if (a.id === 'lenco-pescoco') {
    if (g.back) return rrect(ctx, g.cx - 22, g.ty + 2, 44, 9, 4, c);
    poly(ctx, [[g.cx - 26, g.ty + 2], [g.cx + 26, g.ty + 2], [g.cx, g.ty + 34]], c);
    ctx.fillStyle = lighten(c, 0.55);
    for (const [px, py] of [[-9, 10], [8, 12], [0, 21]]) {
      ctx.beginPath();
      ctx.arc(g.cx + px, g.ty + py, 2.4, 0, TAU);
      ctx.fill();
    }
  } else if (a.id === 'luvas') {
    for (const x of g.armX) {
      rrect(ctx, x - 10, g.armBottom - 10, 20, 11, 4, darken(c, 0.15));
      ellipse(ctx, x, g.handY + 1, 11, 11, c);
    }
  } else if (a.id === 'cesto') {
    const bx = g.side ? g.cx + g.dx * 6 : g.back ? g.cx + g.tw / 2 + 14 : g.cx - g.tw / 2 - 14;
    const by = 214;
    ctx.save();
    ctx.lineWidth = 3;
    for (const [dxf, dyf, col] of [[-9, -22, c], [0, -27, lighten(c, 0.25)], [9, -21, darken(c, 0.12)]]) {
      ctx.beginPath();
      ctx.moveTo(bx + dxf * 0.5, by - 8);
      ctx.lineTo(bx + dxf, by + dyf + 4);
      ctx.strokeStyle = '#5f8f55';
      ctx.stroke();
      ctx.strokeStyle = INK;
      ellipse(ctx, bx + dxf, by + dyf, 7, 7, col);
    }
    ctx.beginPath();
    ctx.arc(bx, by - 8, 17, Math.PI, TAU);
    ctx.stroke();
    rrect(ctx, bx - 19, by - 8, 38, 28, 7, '#c9a15f');
    ctx.strokeStyle = 'rgba(0,0,0,.18)';
    ctx.lineWidth = 2;
    for (let y = by - 1; y < by + 18; y += 7) {
      ctx.beginPath();
      ctx.moveTo(bx - 17, y);
      ctx.lineTo(bx + 17, y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawHead(ctx, g, gender = 'male', skin = SKIN, hair = HAIR) {
  const { hx, hy, dx } = g;
  if (g.back) {
    ellipse(ctx, hx - 44, hy + 8, 7, 8, skin);
    ellipse(ctx, hx + 44, hy + 8, 7, 8, skin);
    ellipse(ctx, hx, hy - 2, 47, 46, hair);
    ellipse(ctx, hx - 14, hy - 26, 12, 6, lighten(hair, 0.22), false);
    return;
  }
  const faceDx = dx * 8;
  ellipse(ctx, hx - dx * 4, hy - 2, 47, 46, hair);
  if (!g.side) {
    ellipse(ctx, hx - 41, hy + 8, 7, 8, skin);
    ellipse(ctx, hx + 41, hy + 8, 7, 8, skin);
  }
  const frx = g.side ? 34 : 38;
  ellipse(ctx, hx + faceDx, hy + 8, frx, 36, skin);
  if (g.side) ellipse(ctx, hx - dx * 6, hy + 10, 8, 9, darken(skin, 0.06));
  // franja
  ctx.beginPath();
  ctx.ellipse(hx + faceDx, hy - 18, frx + 2, 20, 0, 0, TAU);
  ctx.fillStyle = hair;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(hx + faceDx, hy - 18, frx + 2, 20, 0, 0.18, Math.PI - 0.18);
  ctx.stroke();
  // olhos, bochechas e boca
  const eyes = g.side ? [hx + faceDx + dx * 4, hx + faceDx + dx * 22] : [hx - 14, hx + 14];
  eyes.forEach((ex, i) => {
    const small = g.side && i === 1;
    ellipse(ctx, ex, hy + 10, small ? 3 : 3.6, 4.6, INK, false);
    ellipse(ctx, ex + 1, hy + 8.5, 1.1, 1.3, '#ffffff', false);
  });
  const cheeks = g.side ? [hx + faceDx + dx * 14] : [hx - 24, hx + 24];
  for (const cx of cheeks) {
    ctx.beginPath();
    ctx.ellipse(cx, hy + 22, 5, 3, 0, 0, TAU);
    ctx.fillStyle = 'rgba(230,120,130,.35)';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(hx + faceDx + dx * 6, hy + 22, 5, 0.2, Math.PI - 0.2);
  ctx.stroke();
}

const HATS = {
  palha(ctx, g, c) {
    const x = g.hx + g.dx * 3;
    const y = g.hy - 24;
    ellipse(ctx, x, y + 4, 68, 20, c);
    ctx.beginPath();
    ctx.moveTo(x - 35, y + 2);
    ctx.bezierCurveTo(x - 38, y - 40, x + 38, y - 40, x + 35, y + 2);
    ctx.closePath();
    fillStroke(ctx, lighten(c, 0.12));
    ctx.beginPath();
    ctx.moveTo(x - 35, y + 2);
    ctx.quadraticCurveTo(x, y + 12, x + 35, y + 2);
    ctx.lineTo(x + 34, y - 9);
    ctx.quadraticCurveTo(x, y + 1, x - 34, y - 9);
    ctx.closePath();
    fillStroke(ctx, darken(c, 0.35));
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,.14)';
    ctx.lineWidth = 2;
    for (const off of [-44, -22, 22, 44]) {
      ctx.beginPath();
      ctx.moveTo(x + off, y + 14);
      ctx.quadraticCurveTo(x + off * 1.1, y + 8, x + off * 1.2, y + 2);
      ctx.stroke();
    }
    ctx.restore();
  },
  boina(ctx, g, c) {
    ctx.save();
    ctx.translate(g.hx + g.dx * 4, g.hy - 32);
    ctx.rotate(g.side ? g.dx * 0.08 : -0.1);
    ellipse(ctx, 0, 0, 52, 24, c);
    ellipse(ctx, -14, -8, 16, 6, lighten(c, 0.3), false);
    rrect(ctx, -3, -30, 6, 10, 3, darken(c, 0.25));
    ctx.restore();
  },
  lenco(ctx, g, c) {
    const { hx, hy } = g;
    const cy = hy - 4;
    const rx = 49;
    const ry = 47;
    const a = 0.12;
    const sx = hx + rx * Math.cos(Math.PI + a);
    const sy = cy + ry * Math.sin(Math.PI + a);
    ctx.beginPath();
    ctx.ellipse(hx, cy, rx, ry, 0, Math.PI + a, TAU - a);
    ctx.quadraticCurveTo(hx, hy - 8, sx, sy);
    ctx.closePath();
    fillStroke(ctx, c);
    ctx.fillStyle = lighten(c, 0.55);
    for (let i = 0; i < 6; i++) {
      const t = Math.PI + 0.4 + i * 0.44;
      ctx.beginPath();
      ctx.arc(hx + 36 * Math.cos(t), cy + 34 * Math.sin(t), 3, 0, TAU);
      ctx.fill();
    }
    const kx = g.back ? hx : hx + (g.side ? -g.dx * 46 : 44);
    const ky = hy - 12;
    const o = g.back ? 0 : g.side ? -g.dx : 1;
    if (g.back) {
      poly(ctx, [[kx - 3, ky + 3], [kx - 14, ky + 20], [kx - 2, ky + 14]], darken(c, 0.1));
      poly(ctx, [[kx + 3, ky + 3], [kx + 14, ky + 20], [kx + 2, ky + 14]], darken(c, 0.1));
    } else {
      poly(ctx, [[kx, ky], [kx + o * 16, ky + 12], [kx + o * 6, ky + 16]], darken(c, 0.1));
      poly(ctx, [[kx, ky], [kx + o * 18, ky + 2], [kx + o * 10, ky + 10]], darken(c, 0.1));
    }
    ellipse(ctx, kx, ky + (g.back ? 3 : 0), 5, 5, c);
  },
  coroa(ctx, g, c) {
    const cy = g.hy - 30;
    const rx = g.side ? 38 : 46;
    const flowers = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.3;
      flowers.push({ a, x: g.hx + rx * Math.cos(a), y: cy + 14 * Math.sin(a) });
    }
    flowers.sort((p, q) => Math.sin(p.a) - Math.sin(q.a));
    ctx.save();
    ctx.lineWidth = 2;
    for (const f of flowers) {
      ellipse(ctx, f.x + 7, f.y - 3, 8, 4, '#7fae6e');
      for (let k = 0; k < 5; k++) {
        const t = (k / 5) * TAU;
        ellipse(ctx, f.x + Math.cos(t) * 6.5, f.y + Math.sin(t) * 6.5, 5, 5, c);
      }
      ellipse(ctx, f.x, f.y, 4, 4, '#f2c14e');
    }
    ctx.restore();
  },
};

function renderCharacter(ctx, items, dir, lineWidth = 3, gender = 'male', skinId = 'claro', hairId = 'castanho') {
  const g = geometry(dir);
  const it = resolveItems(items);
  const skin = SKIN_TONES.find((tone) => tone.id === skinId)?.hex || SKIN;
  const hair = HAIR_TONES.find((tone) => tone.id === hairId)?.hex || HAIR;
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.ellipse(g.cx, 262, 56, 13, 0, 0, TAU);
  ctx.fillStyle = 'rgba(42,59,49,.14)';
  ctx.fill();

  drawLegs(ctx, g, it);
  drawShoes(ctx, g, it);
  drawTorso(ctx, g, it);
  drawBottomOver(ctx, g, it);
  drawApron(ctx, g, it);
  drawArms(ctx, g, it);
  drawAccessory(ctx, g, it);
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = INK;
  drawHead(ctx, g, gender, skin, hair);
  if (it.hat && HATS[it.hat.id]) HATS[it.hat.id](ctx, g, it.hat.hex);
}

function dpr() {
  return Math.min((typeof globalThis !== 'undefined' && globalThis.devicePixelRatio) || 1, 3);
}

function paint(canvas, w, h, items, dir, focus, gender = 'male', skin = 'claro', hair = 'castanho', useOriginal = false) {
  const ratio = dpr();
  const pw = Math.round(w * ratio);
  const ph = Math.round(h * ratio);
  if (canvas.width !== pw) canvas.width = pw;
  if (canvas.height !== ph) canvas.height = ph;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  let s = 1;
  let tx = 0;
  let ty = 0;
  if (focus) {
    s = Math.min(w, h) / focus.size;
    tx = w / 2 - focus.x * s;
    ty = h / 2 - focus.y * s;
  }
  ctx.setTransform(ratio * s, 0, 0, ratio * s, ratio * tx, ratio * ty);
  if (useOriginal) {
    ctx.save();
    ctx.scale(4, 4);
    assetManager.drawPlayer(ctx, 30, 38, 1, false, 0, 0, 10, false, 0, null);
    ctx.restore();
    return;
  }
  renderCharacter(ctx, items, dir, Math.max(3, 1.7 / s), gender, skin, hair);
}

/* ---------- Estado e persistência ---------- */

const cloneItems = (items) => JSON.parse(JSON.stringify(items));

function sanitizeItems(raw, isUnlocked) {
  const out = {};
  for (const slot of SLOT_ORDER) {
    const def = DEFAULT_ITEMS[slot];
    const e = raw && raw[slot];
    const item = e && CATALOG_BY_KEY.get(`${slot}:${e.id}`);
    const id = item && isUnlocked(item) ? item.id : def.id;
    const color = e && PALETTE_BY_ID.has(e.color) ? e.color : def.color;
    out[slot] = { id, color };
  }
  return out;
}

function resolveStorage(option) {
  if (option === null) return null;
  if (option) return option;
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

function loadPersisted(store, isUnlocked, initialPersonalization) {
  let data = null;
  try {
    data = store ? JSON.parse(store.getItem(STORAGE_KEY) || 'null') : null;
  } catch {
    data = null;
  }
  if (!data && initialPersonalization) data = initialPersonalization;
  const outfits = [0, 1, 2].map((i) => (data && data.outfits && data.outfits[i] ? sanitizeItems(data.outfits[i], isUnlocked) : null));
  return {
    items: sanitizeItems(data && data.items, isUnlocked),
    outfits,
    gender: data?.gender === 'female' ? 'female' : 'male',
    skin: SKIN_TONES.some((tone) => tone.id === data?.skin) ? data.skin : 'claro',
    hair: HAIR_TONES.some((tone) => tone.id === data?.hair) ? data.hair : 'castanho'
  };
}

/* ---------- DOM ---------- */

function el(doc, tag, props = {}, ...children) {
  const node = doc.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'vars') for (const [k, v] of Object.entries(value)) node.style.setProperty(k, v);
    else if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

function lockLabel(doc, text) {
  const label = el(doc, 'span', { class: 'sp-item-lock' });
  const icon = el(doc, 'span', { class: 'sp-item-lock-icon', 'aria-hidden': 'true' });
  icon.innerHTML = getIcon('lock');
  label.append(icon, el(doc, 'span', { text }));
  return label;
}

function slotIconSvg(slotId) {
  const icons = {
    hat: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 16C6 13 9 12 12 12C15 12 18 13 21 16H3Z" fill="#F5ECD7" stroke="currentColor" stroke-width="2"/><path d="M7 12C7 7 9 4 12 4C15 4 17 7 17 12" fill="#F5ECD7" stroke="currentColor" stroke-width="2"/><path d="M7 12H17" stroke="#E58FA6" stroke-width="2"/></svg>',
    top: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 5L12 7L16 5L20 7L18 12H15V21H9V12H6L4 7L8 5Z" fill="#FFFDF8" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 5C9 7 15 7 15 5" stroke="currentColor" stroke-width="1.5"/></svg>',
    bottom: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 3H17L16 21H13L12 10L11 21H8L7 3Z" fill="#C99A6B" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M7 7H17" stroke="currentColor" stroke-width="1.5"/></svg>',
    shoes: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 8H11V15C11 17 13 19 16 19H20V21H4V16C4 13 5 11 5 8Z" fill="#C99A6B" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M11 15H20" stroke="currentColor" stroke-width="1.5"/></svg>',
    apron: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 5C8 3.9 8.9 3 10 3H14C15.1 3 16 3.9 16 5V8L19 20H5L8 8V5Z" fill="#F4A6B8" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 8H16M10 13H14V17H10V13Z" stroke="currentColor" stroke-width="1.5"/></svg>',
    accessory: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 10C5 6 8 3 12 3C16 3 19 6 19 10V19H5V10Z" fill="#FFFDF8" stroke="currentColor" stroke-width="2"/><path d="M8 10C8 7.8 9.8 6 12 6C14.2 6 16 7.8 16 10" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="14" r="2" fill="#F7C948" stroke="currentColor" stroke-width="1.5"/></svg>'
  };
  return icons[slotId] || '';
}

export function mountSettingsPersonalization(container, options = {}) {
  if (!container) return null;
  const doc = container.ownerDocument;
  const uid = `sp-${Math.random().toString(36).slice(2, 7)}`;
  const isUnlocked = options.isUnlocked || ((item) => !item.lock);
  const store = resolveStorage(options.storage);

  const persisted = loadPersisted(store, isUnlocked, options.initialPersonalization);
  let saved = persisted.items;
  let working = cloneItems(saved);
  let outfits = persisted.outfits;
  let gender = persisted.gender;
  let skinTone = persisted.skin;
  let hairTone = persisted.hair;
  let savedGender = gender;
  let savedSkinTone = skinTone;
  let savedHairTone = hairTone;
  let dir = 'down';
  let activeSlot = SLOT_ORDER[0];
  let hintOverride = '';
  let statusMessage = '';
  let itemThumbs = [];

  const slotById = (id) => SLOTS.find((s) => s.id === id);
  const currentItem = (slot) => CATALOG_BY_KEY.get(`${slot}:${working[slot].id}`);
  const isDirty = () => (
    JSON.stringify(working) !== JSON.stringify(saved)
    || gender !== savedGender
    || skinTone !== savedSkinTone
    || hairTone !== savedHairTone
  );

  /* --- Cabeçalho (mantém as classes do painel de definições) --- */
  const icon = el(doc, 'span', { class: 'settings-panel-icon', 'aria-hidden': 'true' });
  icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5L14.2 9.8L20.5 12L14.2 14.2L12 20.5L9.8 14.2L3.5 12L9.8 9.8L12 3.5Z"/><path d="M19 3V7M17 5H21M5 17V21M3 19H7"/></svg>';
  const heading = el(
    doc, 'div', { class: 'settings-panel-heading settings-personalization-heading' },
    icon,
    el(doc, 'div', {},
      el(doc, 'h3', { text: 'Personalização' }),
      el(doc, 'p', { text: 'Escolhe a roupa do teu florista. As alterações só ficam no jogo quando guardares.' }))
  );

  /* --- Palco --- */
  const canvas = el(doc, 'canvas', {
    class: 'sp-canvas', role: 'img',
    'aria-label': 'Pré-visualização do teu boneco com a roupa escolhida',
  });
  const floor = el(doc, 'div', { class: 'sp-floor' }, canvas);

  const turnButtons = DIRECTIONS.map(([id, label]) =>
    el(doc, 'button', {
      type: 'button', class: 'sp-turn-btn', 'aria-pressed': id === dir ? 'true' : 'false', text: label,
      onClick: () => {
        dir = id;
        turnButtons.forEach((b, i) => b.setAttribute('aria-pressed', DIRECTIONS[i][0] === dir ? 'true' : 'false'));
        floor.classList.remove('is-turning');
        void floor.offsetWidth;
        floor.classList.add('is-turning');
        drawStage();
      },
    })
  );
  const turn = el(doc, 'div', { class: 'sp-turn', role: 'group', 'aria-label': 'Direção do boneco' }, turnButtons);

  const chipButtons = SLOTS.map((slot) => {
    const dot = el(doc, 'span', { class: 'sp-chip-dot', 'aria-hidden': 'true' });
    const label = el(doc, 'span', { class: 'sp-chip-text' });
    const btn = el(doc, 'button', { type: 'button', class: 'sp-chip', onClick: () => selectSlot(slot.id, true) }, dot, label);
    return { slot, btn, dot, label };
  });
  const summary = el(doc, 'ul', { class: 'sp-summary', 'aria-label': 'Peças vestidas' },
    chipButtons.map((c) => el(doc, 'li', {}, c.btn)));

  const status = el(doc, 'p', { class: 'sp-status', role: 'status', 'aria-live': 'polite' });
  const randomBtn = el(doc, 'button', { type: 'button', class: 'sp-btn', text: 'Sortear roupa', onClick: randomize });
  const revertBtn = el(doc, 'button', { type: 'button', class: 'sp-btn', text: 'Desfazer alterações', onClick: revert });
  const saveBtn = el(doc, 'button', { type: 'button', class: 'sp-btn sp-btn--primary', text: 'Guardar roupa', onClick: save });
  const actions = el(doc, 'div', { class: 'sp-actions' }, saveBtn, randomBtn, revertBtn);

  const genderButtons = [
    el(doc, 'button', { type: 'button', class: 'sp-gender-btn', 'data-gender': 'male', text: 'Masculino', onClick: () => chooseGender('male') }),
    el(doc, 'button', { type: 'button', class: 'sp-gender-btn', 'data-gender': 'female', text: 'Feminino', onClick: () => chooseGender('female') })
  ];
  const genderRow = el(doc, 'div', { class: 'sp-gender', role: 'group', 'aria-label': 'Género do personagem' }, genderButtons);
  const skinButtons = SKIN_TONES.map((tone) => el(doc, 'button', {
    type: 'button', class: 'sp-persona-swatch', 'aria-label': tone.name, title: tone.name,
    vars: { '--sw': tone.hex }, onClick: () => chooseSkin(tone.id)
  }));
  const hairButtons = HAIR_TONES.map((tone) => el(doc, 'button', {
    type: 'button', class: 'sp-persona-swatch', 'aria-label': tone.name, title: tone.name,
    vars: { '--sw': tone.hex }, onClick: () => chooseHair(tone.id)
  }));
  const appearance = el(doc, 'section', { class: 'sp-appearance', 'aria-label': 'Caracteres do personagem' },
    el(doc, 'h4', { class: 'sp-section-title', text: 'Género' }),
    genderRow,
    el(doc, 'h4', { class: 'sp-section-title', text: 'Tom de pele' }),
    el(doc, 'div', { class: 'sp-persona-colors', role: 'group', 'aria-label': 'Tom de pele' }, skinButtons),
    el(doc, 'h4', { class: 'sp-section-title', text: 'Cor do cabelo' }),
    el(doc, 'div', { class: 'sp-persona-colors', role: 'group', 'aria-label': 'Cor do cabelo' }, hairButtons));

  const stage = el(doc, 'section', { class: 'sp-card sp-stage', 'aria-label': 'Pré-visualização' }, floor, turn, appearance, summary, status, actions);

  /* --- Roupeiro --- */
  const tabs = SLOTS.map((slot) =>
    (() => {
      const tabIcon = el(doc, 'span', { class: 'sp-tab-icon', 'aria-hidden': 'true' });
      tabIcon.innerHTML = slotIconSvg(slot.id);
      return el(doc, 'button', {
        type: 'button', role: 'tab', class: 'sp-tab', id: `${uid}-tab-${slot.id}`,
        'aria-controls': `${uid}-panel`, onClick: () => selectSlot(slot.id, false),
        onKeydown: (e) => onTabKey(e, slot.id),
      }, tabIcon, el(doc, 'span', { text: slot.label }));
    })()
  );
  const tabList = el(doc, 'div', { class: 'sp-tabs', role: 'tablist', 'aria-label': 'Tipo de peça' }, tabs);

  const itemsList = el(doc, 'ul', { class: 'sp-items' });
  const hint = el(doc, 'p', { class: 'sp-hint', role: 'status', 'aria-live': 'polite' });
  const swatches = PALETTE.map((color) =>
    el(doc, 'button', {
      type: 'button', class: 'sp-swatch', 'aria-label': color.name, title: color.name,
      vars: { '--sw': color.hex }, onClick: () => chooseColor(color.id),
    })
  );
  const colorsRow = el(doc, 'div', { class: 'sp-colors', role: 'group', 'aria-label': 'Cor da peça' }, swatches);

  const panel = el(doc, 'div', {
    class: 'sp-panel', role: 'tabpanel', id: `${uid}-panel`, tabindex: '0',
  },
    itemsList,
    el(doc, 'h4', { class: 'sp-section-title', text: 'Cor' }),
    colorsRow,
    hint);

  const outfitCards = [0, 1, 2].map((i) => {
    const thumb = el(doc, 'canvas', { class: 'sp-outfit-thumb', 'aria-hidden': 'true' });
    const state = el(doc, 'span', { class: 'sp-outfit-state' });
    const wear = el(doc, 'button', { type: 'button', class: 'sp-btn sp-btn--small', text: 'Vestir', onClick: () => wearOutfit(i) });
    const keep = el(doc, 'button', { type: 'button', class: 'sp-btn sp-btn--small', text: 'Guardar aqui', onClick: () => saveOutfit(i) });
    const card = el(doc, 'li', { class: 'sp-outfit' },
      thumb,
      el(doc, 'strong', { text: `Conjunto ${i + 1}` }),
      state,
      el(doc, 'div', { class: 'sp-outfit-actions' }, wear, keep));
    return { card, thumb, state, wear, keep };
  });
  const outfitSection = el(doc, 'div', { class: 'sp-outfits' },
    el(doc, 'h4', { class: 'sp-section-title', text: 'Conjuntos' }),
    el(doc, 'p', { class: 'setting-help', text: 'Guarda até três combinações para trocares de roupa rapidamente.' }),
    el(doc, 'ul', { class: 'sp-outfit-list' }, outfitCards.map((o) => o.card)));

  const wardrobe = el(doc, 'section', { class: 'sp-card sp-wardrobe', 'aria-label': 'Roupeiro' }, tabList, panel, outfitSection);

  const layout = el(doc, 'div', { class: 'sp-layout' }, stage, wardrobe);
  const root = el(doc, 'div', { class: 'settings-personalization' }, layout);

  /* --- Comportamento --- */
  function selectSlot(slotId, focusTab) {
    activeSlot = slotId;
    hintOverride = '';
    buildItems();
    syncTabs();
    syncColors();
    syncHint();
    if (focusTab) {
      tabs[SLOT_ORDER.indexOf(slotId)].focus();
      tabList.scrollIntoView?.({ block: 'nearest' });
    }
  }

  function onTabKey(e, slotId) {
    const i = SLOT_ORDER.indexOf(slotId);
    let next = null;
    if (e.key === 'ArrowRight') next = (i + 1) % SLOT_ORDER.length;
    else if (e.key === 'ArrowLeft') next = (i - 1 + SLOT_ORDER.length) % SLOT_ORDER.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = SLOT_ORDER.length - 1;
    if (next == null) return;
    e.preventDefault();
    selectSlot(SLOT_ORDER[next], false);
    tabs[next].focus();
  }

  function chooseItem(item) {
    if (!isUnlocked(item)) {
      hintOverride = `${item.name} ainda está bloqueado: ${item.lock.hint}.`;
      syncHint();
      return;
    }
    hintOverride = '';
    working[activeSlot].id = item.id;
    update();
  }

  function chooseColor(colorId) {
    if (working[activeSlot].id === 'none') return;
    hintOverride = '';
    working[activeSlot].color = colorId;
    update();
  }

  function randomize() {
    for (const slot of SLOT_ORDER) {
      const pool = CATALOG.filter((i) => i.slot === slot && isUnlocked(i) && (i.id !== 'none' || Math.random() < 0.25));
      const item = pool[Math.floor(Math.random() * pool.length)];
      working[slot] = { id: item.id, color: PALETTE[Math.floor(Math.random() * PALETTE.length)].id };
    }
    update('Roupa sorteada. Guarda se gostares do resultado.');
  }

  function revert() {
    working = cloneItems(saved);
    gender = savedGender;
    skinTone = savedSkinTone;
    hairTone = savedHairTone;
    update('Alterações desfeitas.');
  }

  function chooseGender(nextGender) {
    gender = nextGender;
    update();
  }

  function chooseSkin(nextSkin) {
    skinTone = nextSkin;
    update();
  }

  function chooseHair(nextHair) {
    hairTone = nextHair;
    update();
  }

  function emit() {
    const personalization = {
      gender,
      skin: skinTone,
      hair: hairTone,
      items: cloneItems(saved),
      outfits: cloneItems(outfits)
    };
    try {
      if (store) store.setItem(STORAGE_KEY, JSON.stringify(personalization));
    } catch {
      /* armazenamento indisponível: o onSave continua a funcionar */
    }
    try {
      options.onSave?.(personalization);
    } catch (err) {
      console.error('[personalização] erro em onSave', err);
    }
  }

  function save() {
    saved = cloneItems(working);
    savedGender = gender;
    savedSkinTone = skinTone;
    savedHairTone = hairTone;
    emit();
    update('Roupa guardada.');
  }

  function saveOutfit(i) {
    outfits[i] = cloneItems(working);
    emit();
    syncOutfits();
    update(`Conjunto ${i + 1} guardado.`);
  }

  function wearOutfit(i) {
    if (!outfits[i]) return;
    working = sanitizeItems(outfits[i], isUnlocked);
    update(`Conjunto ${i + 1} vestido. Guarda para o manteres no jogo.`);
  }

  /* --- Sincronização visual --- */
  function drawStage() {
    const isOriginalLook = gender === 'male'
      && skinTone === 'claro'
      && hairTone === 'castanho'
      && JSON.stringify(working) === JSON.stringify(DEFAULT_ITEMS);
    paint(canvas, 240, 300, working, dir, null, gender, skinTone, hairTone, isOriginalLook);
  }

  function syncSummary() {
    for (const { slot, dot, label, btn } of chipButtons) {
      const item = currentItem(slot.id);
      const color = PALETTE_BY_ID.get(working[slot.id].color);
      label.textContent = `${slot.label}: ${item.name}`;
      dot.style.setProperty('--sw', item.id === 'none' ? 'transparent' : color.hex);
      dot.classList.toggle('is-empty', item.id === 'none');
      btn.setAttribute('aria-label', `${slot.label}: ${item.name}${item.id === 'none' ? '' : ', ' + color.name}. Abrir esta categoria`);
    }
  }

  function syncTabs() {
    tabs.forEach((tab, i) => {
      const on = SLOT_ORDER[i] === activeSlot;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', `${uid}-tab-${activeSlot}`);
  }

  function buildItems() {
    const slot = slotById(activeSlot);
    itemThumbs = [];
    itemsList.replaceChildren();
    for (const item of CATALOG.filter((i) => i.slot === activeSlot)) {
      const locked = !isUnlocked(item);
      const thumb = el(doc, 'canvas', { class: 'sp-thumb', 'aria-hidden': 'true' });
      const btn = el(doc, 'button', {
        type: 'button', class: 'sp-item', 'aria-pressed': 'false',
        'aria-disabled': locked ? 'true' : null, 'data-locked': locked ? 'true' : null,
        onClick: () => chooseItem(item),
      },
        thumb,
        el(doc, 'span', { class: 'sp-item-name', text: item.name }),
        locked ? lockLabel(doc, item.lock.hint) : null);
      itemsList.append(el(doc, 'li', {}, btn));
      itemThumbs.push({ item, btn, thumb, slot });
    }
    syncItems();
  }

  function syncItems() {
    for (const { item, btn, thumb, slot } of itemThumbs) {
      btn.setAttribute('aria-pressed', working[activeSlot].id === item.id ? 'true' : 'false');
      const preview = { [slot.id]: { id: item.id, color: working[slot.id].color } };
      paint(thumb, 72, 72, preview, 'down', slot.focus, gender, skinTone, hairTone);
    }
  }

  function syncColors() {
    const none = working[activeSlot].id === 'none';
    colorsRow.toggleAttribute('data-disabled', none);
    swatches.forEach((sw, i) => {
      const on = !none && PALETTE[i].id === working[activeSlot].color;
      sw.setAttribute('aria-pressed', on ? 'true' : 'false');
      sw.setAttribute('aria-disabled', none ? 'true' : 'false');
      sw.tabIndex = none ? -1 : 0;
    });
  }

  function syncHint() {
    const item = currentItem(activeSlot);
    const base = item.id === 'none' ? 'Escolhe uma peça para poderes mudar a cor.' : `${item.name}. ${item.desc}`;
    hint.textContent = hintOverride || base;
    hint.toggleAttribute('data-warning', Boolean(hintOverride));
  }

  function syncActions() {
    const dirty = isDirty();
    saveBtn.disabled = !dirty;
    revertBtn.disabled = !dirty;
    status.dataset.state = dirty ? 'dirty' : 'clean';
    status.textContent = statusMessage || (dirty ? 'Há alterações por guardar.' : 'Tudo guardado.');
  }

  function syncAppearance() {
    genderButtons.forEach((button) => {
      const selected = button.dataset.gender === gender;
      button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    skinButtons.forEach((button, index) => {
      button.setAttribute('aria-pressed', SKIN_TONES[index].id === skinTone ? 'true' : 'false');
    });
    hairButtons.forEach((button, index) => {
      button.setAttribute('aria-pressed', HAIR_TONES[index].id === hairTone ? 'true' : 'false');
    });
  }

  function syncOutfits() {
    outfitCards.forEach((o, i) => {
      const data = outfits[i];
      paint(o.thumb, 64, 72, data || {}, 'down', { x: 120, y: 160, size: 290 }, gender, skinTone, hairTone);
      o.thumb.classList.toggle('is-empty', !data);
      o.state.textContent = data ? 'Guardado' : 'Vazio';
      o.wear.disabled = !data;
    });
  }

  function update(message = '') {
    statusMessage = message;
    drawStage();
    syncAppearance();
    syncSummary();
    syncItems();
    syncColors();
    syncHint();
    syncActions();
  }

  /* --- Montagem --- */
  const content = doc.createDocumentFragment();
  content.append(heading, root);
  container.replaceChildren(content);

  buildItems();
  syncTabs();
  syncOutfits();
  update();

  return {
    getItems: () => cloneItems(saved),
    getOutfits: () => cloneItems(outfits),
    setItems(items) {
      saved = sanitizeItems(items, isUnlocked);
      working = cloneItems(saved);
      update();
    },
    destroy() {
      container.replaceChildren();
    },
  };
}