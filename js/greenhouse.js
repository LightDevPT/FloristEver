import { Player } from './entities/player.js';
import { themeManager } from './theme-manager.js';
import { getDayNightLighting } from './day-night.js';
import {
  applyGreenhouseAction,
  getGreenhouseQuality,
  simulateGreenhouseOffline,
  stepGreenhouse
} from './greenhouse-sim.js';
import { GREENHOUSE_FLOWERS } from './greenhouse-data.js';
import { GreenhouseUI } from './greenhouse-ui.js';
import {
  GREENHOUSE_BED_LAYOUT,
  GREENHOUSE_LOCATION,
  GREENHOUSE_WORLD
} from './greenhouse-state.js';

const GREENHOUSE_WALLS = Object.freeze({
  left: 58,
  right: 942,
  top: 92,
  bottom: 694
});
const GREENHOUSE_DOOR = Object.freeze({ left: 438, right: 562, top: 648, bottom: 718 });
const TRANSITION_STEPS = Object.freeze([
  { name: 'zoom', duration: 0.5 },
  { name: 'fade-in', duration: 0.4 },
  { name: 'fade-out', duration: 0.5 }
]);
export { GREENHOUSE_BED_LAYOUT, GREENHOUSE_LOCATION, GREENHOUSE_WORLD } from './greenhouse-state.js';

function ghRng(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6D2B79F5) >>> 0;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

const GH_BULB_COLORS = ['#E8636B', '#F3D277', '#8FD0B0', '#8EC5F0', '#F3E9CB'];
let ghBulbCache = null;
const GREENHOUSE_SCENERY = Object.freeze({
  classic: Object.freeze({
    sky: ['#C8E6F0', '#F4FAF8'],
    farHill: '#B9D2AE',
    nearHill: '#9DBF91',
    trees: ['#477E5E', '#5C946B', '#6EA277'],
    ground: '#E8F0D9',
    flowers: ['#E88CA0', '#F5D477', '#FFFFFF'],
    leaves: ['#779B52', '#A9B95C', '#D6A75C'],
    accent: '#F3C85B',
    effect: 'pollen'
  }),
  natal_nevado: Object.freeze({
    sky: ['#BBD9E8', '#F2FAFC'],
    farHill: '#DCEAF1',
    nearHill: '#F1F8FA',
    trees: ['#4F7C65', '#5F8F74', '#3E6E59'],
    ground: '#F5FAFC',
    flowers: ['#D94F58', '#F6E2A0', '#FFFFFF'],
    leaves: ['#3E7A58', '#4F9A6C', '#2E6B4A'],
    accent: '#F6C453',
    effect: 'snow'
  }),
  'outono_dourado': Object.freeze({
    sky: ['#E8B985', '#FAE4BC'],
    farHill: '#C99055',
    nearHill: '#A96A42',
    trees: ['#B95236', '#D27A36', '#D5A13C'],
    ground: '#E9C990',
    flowers: ['#D75A3A', '#E8A33D', '#F3D37B'],
    leaves: ['#A94430', '#D66E32', '#E7B342'],
    accent: '#E8892F',
    effect: 'leaves'
  }),
  'luminous-garden': Object.freeze({
    sky: ['#263751', '#526F82'],
    farHill: '#435E6B',
    nearHill: '#304B59',
    trees: ['#2F746E', '#3A8C80', '#4A6F88'],
    ground: '#8BA5A4',
    flowers: ['#75E5DF', '#FFB347', '#B99AFF'],
    leaves: ['#3A8C80', '#4F9B8C', '#9B7BFF'],
    accent: '#FFB347',
    effect: 'glow'
  }),
  jardim_coracoes: Object.freeze({
    sky: ['#EAC8D5', '#FFF0E8'],
    farHill: '#BDD5A5',
    nearHill: '#8DBB85',
    trees: ['#5A9B62', '#70AE70', '#83BD7D'],
    ground: '#E9F0D0',
    flowers: ['#E34B78', '#FF9EBC', '#FFF4EA'],
    leaves: ['#5A9B62', '#80B873', '#C92F62'],
    accent: '#E34B78',
    effect: 'petals'
  }),
  festival_cores: Object.freeze({
    sky: ['#A9E4F2', '#F5F7D0'],
    farHill: '#AEDB88',
    nearHill: '#72C27B',
    trees: ['#35A86A', '#39AFC2', '#F0A342', '#D95891'],
    ground: '#EAF2CF',
    flowers: ['#FF5FA2', '#FFD60A', '#4CC9F0'],
    leaves: ['#27B35A', '#4CC9F0', '#FF8A3D'],
    accent: '#FFD60A',
    effect: 'confetti'
  }),
  padrao_remaster: Object.freeze({
    sky: ['#BCE3F0', '#F6F8E8'],
    farHill: '#B5D09A',
    nearHill: '#8DBB7C',
    trees: ['#4E9F5F', '#68A96A', '#7CB879'],
    ground: '#E8F0D5',
    flowers: ['#F2A0B5', '#F9C74F', '#9AD7E6'],
    leaves: ['#4E9F5F', '#79AE62', '#C9904D'],
    accent: '#F9C74F',
    effect: 'pollen'
  })
});

function getGreenhouseScenery(themeId = themeManager.activeTheme?.id) {
  return GREENHOUSE_SCENERY[themeId] || GREENHOUSE_SCENERY.classic;
}

function ghLightSegments(width) {
  const anchors = [60, width * 0.18, width * 0.37, width * 0.63, width * 0.82, width - 60];
  return anchors.slice(0, -1).map((x0, index) => {
    const x1 = anchors[index + 1];
    return { x0, x1, sag: Math.min(22, (x1 - x0) * 0.1) };
  });
}

function ghBulbs(width) {
  if (ghBulbCache?.width === width) return ghBulbCache.list;
  const list = [];
  let index = 0;
  for (const segment of ghLightSegments(width)) {
    const count = Math.max(3, Math.round((segment.x1 - segment.x0) / 30));
    for (let point = 1; point < count; point++) {
      const progress = point / count;
      list.push({
        x: segment.x0 + (segment.x1 - segment.x0) * progress,
        y: 86 + 4 * segment.sag * progress * (1 - progress),
        color: GH_BULB_COLORS[index % GH_BULB_COLORS.length],
        phase: index * 1.37
      });
      index++;
    }
  }
  ghBulbCache = { width, list };
  return list;
}

function ghPine(ctx, x, baseY, size) {
  ctx.fillStyle = '#5A4632';
  ctx.fillRect(x - size * 0.06, baseY - size * 0.18, size * 0.12, size * 0.2);
  for (let tier = 0; tier < 3; tier++) {
    const halfWidth = size * (0.5 - tier * 0.1);
    const topY = baseY - size * 0.12 - tier * size * 0.26;
    const apexY = topY - size * 0.42;
    ctx.fillStyle = tier % 2 ? '#5F8F74' : '#4F7C65';
    ctx.beginPath();
    ctx.moveTo(x, apexY);
    ctx.lineTo(x + halfWidth, topY);
    ctx.lineTo(x - halfWidth, topY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#F4FAFC';
    ctx.beginPath();
    ctx.moveTo(x, apexY);
    ctx.lineTo(x + halfWidth * 0.5, apexY + size * 0.21);
    ctx.lineTo(x, apexY + size * 0.23);
    ctx.lineTo(x - halfWidth * 0.5, apexY + size * 0.21);
    ctx.closePath();
    ctx.fill();
  }
}

function ghPot(ctx, x, y, scale = 1) {
  ctx.fillStyle = '#C2724B';
  ctx.beginPath();
  ctx.moveTo(x - 8 * scale, y - 10 * scale);
  ctx.lineTo(x + 8 * scale, y - 10 * scale);
  ctx.lineTo(x + 6 * scale, y);
  ctx.lineTo(x - 6 * scale, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#D68E60';
  ctx.beginPath();
  ctx.roundRect(x - 9.5 * scale, y - 14 * scale, 19 * scale, 5 * scale, 2 * scale);
  ctx.fill();
}

function ghPlant(ctx, x, y, kind, scale = 1) {
  const scenery = getGreenhouseScenery();
  ctx.save();
  for (let index = 0; index < 4; index++) {
    const angle = [-0.95, -0.35, 0.35, 0.95][index];
    ctx.fillStyle = scenery.leaves[index % scenery.leaves.length];
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(angle) * 8 * scale, y - 7 * scale, 4.5 * scale, 8 * scale, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  if (kind === 'poinsettia' || kind === 'cyclamen') {
    const color = scenery.flowers[kind === 'poinsettia' ? 0 : 1];
    ctx.fillStyle = color;
    for (let index = 0; index < 5; index++) {
      const angle = -1.1 + index * 0.55;
      ctx.beginPath();
      ctx.ellipse(x + Math.sin(angle) * 8 * scale, y - 16 * scale, 4 * scale, 7 * scale, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = scenery.accent;
    ctx.beginPath();
    ctx.arc(x, y - 17 * scale, 2.2 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = scenery.leaves[0];
    ctx.lineWidth = 1.6 * scale;
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.moveTo(x + dx * 0.4 * scale, y - 6 * scale);
      ctx.lineTo(x + dx * scale, y - 18 * scale);
      ctx.stroke();
      ctx.fillStyle = scenery.flowers[2];
      for (let petal = 0; petal < 6; petal++) {
        const angle = petal * Math.PI / 3;
        ctx.beginPath();
        ctx.arc(x + dx * scale + Math.cos(angle) * 3 * scale, y - 19 * scale + Math.sin(angle) * 3 * scale, 2.1 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = scenery.accent;
      ctx.beginPath();
      ctx.arc(x + dx * scale, y - 19 * scale, 1.8 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function ghSparkle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.quadraticCurveTo(x, y, x, y + radius);
  ctx.quadraticCurveTo(x, y, x - radius, y);
  ctx.quadraticCurveTo(x, y, x, y - radius);
  ctx.fill();
}

function ghWreath(ctx, centerX, centerY, radius) {
  ctx.save();
  ctx.strokeStyle = '#2E6B4A';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.stroke();
  for (let index = 0; index < 16; index++) {
    const angle = index * Math.PI / 8;
    ctx.fillStyle = index % 2 ? '#4F9A6C' : '#3E7A58';
    ctx.beginPath();
    ctx.ellipse(centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius, 5, 3, angle + Math.PI / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#C8514F';
  for (const angle of [0.5, 1.7, 2.9, 4.1, 5.3]) {
    ctx.beginPath();
    ctx.arc(centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(centerX, centerY + radius);
  ctx.lineTo(centerX - 9, centerY + radius - 6);
  ctx.lineTo(centerX - 9, centerY + radius + 6);
  ctx.closePath();
  ctx.moveTo(centerX, centerY + radius);
  ctx.lineTo(centerX + 9, centerY + radius - 6);
  ctx.lineTo(centerX + 9, centerY + radius + 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function ghHeart(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 18, size / 18);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-2, 5, -8, 1, -8, -3);
  ctx.bezierCurveTo(-8, -8, -2, -9, 0, -4);
  ctx.bezierCurveTo(2, -9, 8, -8, 8, -3);
  ctx.bezierCurveTo(8, 1, 2, 5, 0, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function easeInOut(value) {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

function drawPetal(ctx, x, y, radiusX, radiusY, angle, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -radiusY * 0.45, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGreenhouseBloom(ctx, flower, x, y, scale, phase, wilted) {
  const [primary, secondary, accent] = flower.colors;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(wilted ? 0.35 : Math.sin(phase) * 0.045);
  ctx.scale(scale, wilted ? scale * 0.62 : scale);
  switch (flower.shape) {
    case 'recurved-petals':
      for (let index = 0; index < 6; index++) {
        drawPetal(ctx, 0, 0, 5, 14, index * Math.PI / 3, index % 2 ? secondary : primary);
      }
      break;
    case 'trumpet':
      for (let index = 0; index < 6; index++) drawPetal(ctx, 0, 0, 7, 13, index * Math.PI / 3, index % 2 ? secondary : primary);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'star-bracts':
      for (let index = 0; index < 8; index++) drawPetal(ctx, 0, 0, 4, 16, index * Math.PI / 4, index % 2 ? secondary : primary);
      break;
    case 'arched-orchid':
      drawPetal(ctx, -8, 0, 8, 13, -0.8, primary);
      drawPetal(ctx, 8, 0, 8, 13, 0.8, primary);
      drawPetal(ctx, 0, -3, 7, 13, 0, secondary);
      drawPetal(ctx, -5, 7, 6, 9, -0.8, secondary);
      drawPetal(ctx, 5, 7, 6, 9, 0.8, secondary);
      break;
    case 'layered-rosette':
      for (let ring = 0; ring < 3; ring++) {
        for (let index = 0; index < 8; index++) {
          drawPetal(ctx, 0, 0, 4 + ring, 10 - ring * 2, index * Math.PI / 4 + ring * 0.2, ring === 2 ? secondary : primary);
        }
      }
      break;
    case 'spiral-rosette':
      for (let index = 0; index < 12; index++) {
        const angle = index * Math.PI / 6;
        const radius = index < 6 ? 2 : 4;
        drawPetal(ctx, Math.cos(angle) * radius, Math.sin(angle) * radius, 4, 8, angle, index % 3 ? primary : secondary);
      }
      break;
    case 'conical-bracts':
      for (let ring = 0; ring < 4; ring++) {
        const yOffset = ring * 5 - 8;
        for (let index = 0; index < 7 - ring; index++) {
          const xOffset = (index - (6 - ring) / 2) * 4;
          ctx.fillStyle = ring % 2 ? secondary : primary;
          ctx.beginPath();
          ctx.moveTo(xOffset, yOffset - 5);
          ctx.lineTo(xOffset + 3, yOffset + 1);
          ctx.lineTo(xOffset, yOffset + 4);
          ctx.lineTo(xOffset - 3, yOffset + 1);
          ctx.closePath();
          ctx.fill();
        }
      }
      break;
    case 'heart-spathe':
      ghHeart(ctx, 0, 0, 31, primary);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.quadraticCurveTo(4, 0, 4, -10);
      ctx.stroke();
      break;
    case 'five-petal-stamen':
      for (let index = 0; index < 5; index++) drawPetal(ctx, 0, 0, 7, 14, index * Math.PI * 2 / 5, index % 2 ? secondary : primary);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -18);
      ctx.stroke();
      for (let index = 0; index < 4; index++) {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc((index - 1.5) * 2, -18, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'bird-flower':
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.lineTo(-8, -9);
      ctx.lineTo(0, -2);
      ctx.lineTo(7, -15);
      ctx.lineTo(11, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-3, 5);
      ctx.lineTo(4, -16);
      ctx.lineTo(13, -7);
      ctx.lineTo(6, 9);
      ctx.closePath();
      ctx.fill();
      break;
    case 'translucent-orchid':
      drawPetal(ctx, -7, 2, 5, 17, -0.45, primary, 0.75);
      drawPetal(ctx, 7, 2, 5, 17, 0.45, secondary, 0.7);
      drawPetal(ctx, 0, -5, 7, 15, 0, '#FFFFFF', 0.82);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 2, 4, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'ice-rose':
      for (let ring = 0; ring < 3; ring++) {
        for (let index = 0; index < 7; index++) {
          const angle = index * Math.PI * 2 / 7 + ring * 0.3;
          const radius = 4 + ring * 2;
          const px = Math.cos(angle) * radius;
          const py = Math.sin(angle) * radius;
          ctx.fillStyle = ring % 2 ? secondary : primary;
          ctx.beginPath();
          ctx.moveTo(px, py - 11 + ring * 2);
          ctx.lineTo(px + 5, py + 1);
          ctx.lineTo(px - 4, py + 2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = accent;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
      break;
    default:
      for (let index = 0; index < 5; index++) drawPetal(ctx, 0, 0, 5, 12, index * Math.PI * 2 / 5, primary);
  }
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export class GreenhouseScene {
  constructor(game, gameState, sound = null) {
    this.game = game;
    this.state = gameState;
    this.sound = sound;
    this.mode = 'outside';
    this.transition = null;
    this.outsideSnapshot = null;
    this.staticCanvas = null;
    this.staticCanvasKey = null;
    this.particles = Array.from({ length: 28 }, (_, index) => ({
      x: (index * 173 + 47) % GREENHOUSE_WORLD.width,
      y: (index * 97 + 31) % GREENHOUSE_WORLD.height,
      speed: 5 + (index % 6) * 2,
      phase: index * 0.73
    }));
    this.animationTime = 0;
    this.simulationTime = 0;
    this.saveTimer = 0;
    this.waterEffects = [];
    this.lastNotifiedEvent = '';
    this.ui = new GreenhouseUI(this, gameState);
    this.hiddenAt = null;
    if (typeof document !== 'undefined') {
      document.addEventListener?.('visibilitychange', () => this.handleVisibilityChange());
    }
  }

  isBlockingWorldInput() {
    return this.mode !== 'outside';
  }

  isInside() {
    return this.mode === 'inside';
  }

  shouldRenderInterior() {
    return this.mode === 'inside'
      || (this.mode === 'transition'
        && this.transition?.switched === (this.transition?.direction === 'entering'));
  }

  enter() {
    if (this.mode !== 'outside') return false;
    this.game.hud?.showToast?.('EM BREVE', 'lock');
    return false;
  }

  exit() {
    if (this.mode !== 'inside') return false;
    this.game.activeKeys?.clear();
    this.game.player?.setInput(0, 0);
    this.game.touchJoystick.active = false;
    this.mode = 'transition';
    this.transition = this.createTransition('exiting', {
      x: GREENHOUSE_WORLD.width / 2,
      y: GREENHOUSE_DOOR.top + 10
    });
    return true;
  }

  createTransition(direction, target) {
    return {
      direction,
      elapsed: 0,
      duration: TRANSITION_STEPS.reduce((total, step) => total + step.duration, 0),
      switched: false,
      target,
      originalCamera: { ...this.game.camera }
    };
  }

  update(dt) {
    if (this.mode === 'outside') return;
    this.animationTime += dt;
    this.simulationTime += dt;
    if (this.mode === 'transition') {
      this.updateTransition(dt);
      return;
    }
    if (this.mode !== 'inside') return;

    this.advanceSimulation(dt);

    if (!this.game.touchJoystick.active) {
      let dx = 0;
      let dy = 0;
      if (this.game.activeKeys.has('KeyW') || this.game.activeKeys.has('ArrowUp')) dy -= 1;
      if (this.game.activeKeys.has('KeyS') || this.game.activeKeys.has('ArrowDown')) dy += 1;
      if (this.game.activeKeys.has('KeyA') || this.game.activeKeys.has('ArrowLeft')) dx -= 1;
      if (this.game.activeKeys.has('KeyD') || this.game.activeKeys.has('ArrowRight')) dx += 1;
      this.game.player.setInput(dx, dy);
    }

    this.game.player.update(
      dt,
      this.state.getPlayerSpeedMultiplier(),
      { minX: GREENHOUSE_WALLS.left + 18, maxX: GREENHOUSE_WALLS.right - 18, minY: GREENHOUSE_WALLS.top + 25, maxY: GREENHOUSE_WALLS.bottom - 8 },
      (x, y) => this.canPlayerOccupy(x, y)
    );
    const viewport = this.getViewportSize();
    const zoom = this.getInteriorZoom(viewport.width, viewport.height);
    const halfViewWidth = Math.min(GREENHOUSE_WORLD.width / 2, viewport.width / (2 * zoom));
    const halfViewHeight = Math.min(GREENHOUSE_WORLD.height / 2, viewport.height / (2 * zoom));
    const camera = this.game.camera;
    camera.targetX = clamp(this.game.player.x, halfViewWidth, GREENHOUSE_WORLD.width - halfViewWidth);
    camera.targetY = clamp(this.game.player.y, halfViewHeight, GREENHOUSE_WORLD.height - halfViewHeight);
    camera.x += (camera.targetX - camera.x) * Math.min(1, dt * 5);
    camera.y += (camera.targetY - camera.y) * Math.min(1, dt * 5);
    camera.zoom = zoom;
    this.game.hud?.setInteractionPrompt(
      this.getNearbyBed() !== null || this.isAtDoor(),
      this.isAtDoor() ? 'EM BREVE' : 'Gerir canteiro'
    );
  }

  updateBackground(dt) {
    if (this.mode !== 'outside') return;
    this.animationTime += dt;
    this.simulationTime += dt;
    this.advanceSimulation(dt);
  }

  advanceSimulation(dt) {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const time = (this.game.gameTime || 0) + this.simulationTime;
    const lighting = this.state.settings?.dayNightCycle ? getDayNightLighting(time) : null;
    const naturalLight = lighting
      ? clamp(65 * (1 - lighting.night) + 7 * lighting.dawn, 0, 72)
      : 65;
    const previousEvent = this.state.greenhouse.diary.events.at(-1)?.text || '';
    this.state.greenhouse = stepGreenhouse(this.state.greenhouse, dt, {
      naturalLight,
      themeId: themeManager.activeTheme?.id || 'classic'
    });
    this.waterEffects = this.waterEffects
      .map((effect) => ({ ...effect, seconds: effect.seconds - dt }))
      .filter((effect) => effect.seconds > 0);
    const currentEvent = this.state.greenhouse.diary.events.at(-1)?.text || '';
    if (
      currentEvent
      && currentEvent !== previousEvent
      && currentEvent !== this.lastNotifiedEvent
      && /praga|murch|recuperou/i.test(currentEvent)
    ) {
      if (/praga/i.test(currentEvent)) this.sound?.playPestAlert?.();
      this.ui.showMessage(currentEvent);
      this.lastNotifiedEvent = currentEvent;
    }
    this.saveTimer += dt;
    if (this.saveTimer >= 10) {
      this.saveTimer %= 10;
      if (!this.state.save()) this.ui.showMessage('Não foi possível guardar neste dispositivo.');
    }
    this.ui.update(dt);
  }

  handleVisibilityChange() {
    if (document.visibilityState === 'hidden') {
      this.hiddenAt = Date.now();
      if (!this.state.save()) this.ui.showMessage('Não foi possível guardar antes de ocultar o jogo.');
      return;
    }
    if (this.hiddenAt === null) return;
    const now = Date.now();
    this.state.greenhouse = simulateGreenhouseOffline(
      this.state.greenhouse,
      now - this.hiddenAt,
      now
    );
    this.simulationTime += (now - this.hiddenAt) / 1000;
    this.hiddenAt = null;
    this.ui.refresh();
    if (!this.state.save()) this.ui.showMessage('A simulação avançou, mas não foi possível guardar o progresso.');
  }

  updateTransition(dt) {
    const transition = this.transition;
    if (!transition) return;
    transition.elapsed = Math.min(transition.duration, transition.elapsed + dt);
    const zoomDuration = TRANSITION_STEPS[0].duration;
    if (!transition.switched) {
      const zoomProgress = easeInOut(Math.min(1, transition.elapsed / zoomDuration));
      this.game.camera.targetX = transition.target.x;
      this.game.camera.targetY = transition.target.y;
      this.game.camera.x += (transition.target.x - this.game.camera.x) * Math.min(1, dt * 8);
      this.game.camera.y += (transition.target.y - this.game.camera.y) * Math.min(1, dt * 8);
      this.game.camera.zoom = transition.originalCamera.zoom * (1 + zoomProgress * 0.38);
    }

    const switchTime = zoomDuration + TRANSITION_STEPS[1].duration;
    if (!transition.switched && transition.elapsed >= switchTime) {
      transition.switched = true;
      if (transition.direction === 'entering') this.activateInterior();
      else this.activateExterior();
    }
    if (transition.elapsed >= transition.duration) {
      this.mode = transition.direction === 'entering' ? 'inside' : 'outside';
      this.transition = null;
    }
  }

  activateInterior() {
    const spawnX = GREENHOUSE_WORLD.width / 2;
    const spawnY = GREENHOUSE_DOOR.bottom - 26;
    this.game.player = new Player(spawnX, spawnY);
    const viewport = this.getViewportSize();
    const zoom = this.getInteriorZoom(viewport.width, viewport.height);
    this.game.camera.x = GREENHOUSE_WORLD.width / 2;
    this.game.camera.y = GREENHOUSE_WORLD.height / 2;
    this.game.camera.targetX = this.game.camera.x;
    this.game.camera.targetY = this.game.camera.y;
    this.game.camera.zoom = zoom;
    document.body.classList.add('greenhouse-mode');
  }

  activateExterior() {
    const snapshot = this.outsideSnapshot;
    if (snapshot) {
      this.game.player = snapshot.player;
      this.game.player.x = snapshot.playerPosition.x;
      this.game.player.y = snapshot.playerPosition.y;
      this.game.player.targetX = snapshot.playerPosition.x;
      this.game.player.targetY = snapshot.playerPosition.y;
      this.game.player.hasTarget = false;
      Object.assign(this.game.camera, snapshot.camera);
    }
    this.outsideSnapshot = null;
    document.body.classList.remove('greenhouse-mode');
  }

  getViewportSize() {
    return {
      width: document.documentElement.clientWidth || window.innerWidth,
      height: window.visualViewport ? window.visualViewport.height : window.innerHeight
    };
  }

  getInteriorZoom(viewWidth, viewHeight = GREENHOUSE_WORLD.height) {
    return clamp(Math.min(
      viewWidth / GREENHOUSE_WORLD.width,
      viewHeight / GREENHOUSE_WORLD.height
    ), 0.3, 1);
  }

  canPlayerOccupy(x, y) {
    const insideOuterWalls = x >= GREENHOUSE_WALLS.left + 18
      && x <= GREENHOUSE_WALLS.right - 18
      && y >= GREENHOUSE_WALLS.top + 25
      && y <= GREENHOUSE_WALLS.bottom - 8;
    if (!insideOuterWalls) return false;
    for (const bed of GREENHOUSE_BED_LAYOUT) {
      if (x >= bed.x - 75 && x <= bed.x + 75 && y >= bed.y - 58 && y <= bed.y + 58) {
        return false;
      }
    }
    return true;
  }

  getNearbyBed() {
    const player = this.game.player;
    return GREENHOUSE_BED_LAYOUT.find((bed, index) => (
      Math.hypot(player.x - bed.x, player.y - bed.y) < 105
    )) ?? null;
  }

  isAtDoor() {
    const player = this.game.player;
    return player.x >= GREENHOUSE_DOOR.left - 24
      && player.x <= GREENHOUSE_DOOR.right + 24
      && player.y >= GREENHOUSE_DOOR.top - 28;
  }

  isAtHose() {
    return Math.hypot(this.game.player.x - 170, this.game.player.y - 390) < 38;
  }

  isAtSeedBench() {
    return this.game.player.x >= 800 && this.game.player.x <= 914
      && this.game.player.y >= 386 && this.game.player.y <= 466;
  }

  handleAction() {
    if (this.mode !== 'inside') return true;
    if (this.isAtDoor()) {
      this.exit();
      return true;
    }
    if (this.isAtHose()) {
      this.performAction({ type: 'water-all' });
      return true;
    }
    if (this.isAtSeedBench()) {
      this.ui.openPanel('seeds');
      return true;
    }
    const bed = this.getNearbyBed();
    if (!bed) return true;
    this.performBedShortcut(GREENHOUSE_BED_LAYOUT.indexOf(bed));
    return true;
  }

  handlePointer(screenX, screenY) {
    if (this.mode !== 'inside') return true;
    const { width, height } = this.getViewportSize();
    const world = this.screenToWorld(screenX, screenY, width, height);
    if (
      world.x >= GREENHOUSE_DOOR.left
      && world.x <= GREENHOUSE_DOOR.right
      && world.y >= GREENHOUSE_DOOR.top
      && world.y <= GREENHOUSE_DOOR.bottom
    ) {
      this.exit();
      return true;
    }
    if (Math.hypot(world.x - 170, world.y - 390) < 38) {
      this.performAction({ type: 'water-all' });
      return true;
    }
    if (world.x >= 800 && world.x <= 914 && world.y >= 386 && world.y <= 466) {
      this.ui.openPanel('seeds');
      return true;
    }
    const bedIndex = GREENHOUSE_BED_LAYOUT.findIndex((bed) => (
      world.x >= bed.x - 82
      && world.x <= bed.x + 82
      && world.y >= bed.y - 64
      && world.y <= bed.y + 64
    ));
    if (bedIndex >= 0) this.performBedShortcut(bedIndex);
    else if (this.canPlayerOccupy(world.x, world.y)) this.game.player.setTarget(world.x, world.y);
    return true;
  }

  screenToWorld(screenX, screenY, width, height) {
    const zoom = this.getInteriorZoom(width, height);
    return {
      x: (screenX - width / 2) / zoom + this.game.camera.x,
      y: (screenY - height / 2) / zoom + this.game.camera.y
    };
  }

  performAction(action) {
    const outcome = applyGreenhouseAction(this.state.greenhouse, action, this.state.coins);
    if (!outcome.result.success) {
      this.ui.showMessage(outcome.result.message);
      return outcome.result;
    }
    if (outcome.result.coinsDelta < 0 && !this.state.spendCoins(-outcome.result.coinsDelta)) {
      this.ui.showMessage('Saldo insuficiente para concluir esta ação.');
      return { ...outcome.result, success: false };
    }
    this.state.greenhouse = outcome.state;
    if (outcome.result.coinsDelta > 0) this.state.addCoins(outcome.result.coinsDelta);
    if (action.type === 'water') this.waterEffects.push({ bedId: Number(action.bedId), seconds: 0.7 });
    if (action.type === 'water-all') {
      this.waterEffects.push(...this.state.greenhouse.beds
        .filter((bed) => bed.flowerId)
        .map((bed) => ({ bedId: bed.id, seconds: 0.7 })));
    }
    if (action.type === 'harvest') this.sound?.playHarvest?.();
    else if (['sell', 'deliver-order'].includes(action.type)) this.sound?.playCoin?.();
    else if (action.type === 'buy-upgrade') this.sound?.playUpgrade?.();
    else if (['water', 'water-all'].includes(action.type)) this.sound?.playWater?.();
    else if (action.type === 'plant') this.sound?.playPlant?.();
    else this.sound?.playClick?.();
    this.saveTimer = 0;
    if (!this.state.save()) this.ui.showMessage('A ação foi aplicada, mas não foi possível guardar o progresso.');
    this.ui.refresh();
    this.ui.showMessage(outcome.result.message);
    return outcome.result;
  }

  performBedShortcut(index) {
    const bed = this.state.greenhouse.beds[index];
    if (!bed) return;
    if (!bed.flowerId && this.state.greenhouse.seeds[this.state.greenhouse.selectedSeed] > 0) {
      this.performAction({ type: 'plant', bedId: index });
      this.ui.openBed(index);
    } else if (bed.flowerId && bed.growthProgress >= 1 && !bed.wilted) {
      this.performAction({ type: 'harvest', bedId: index });
      this.ui.openBed(index);
    } else if (bed.flowerId && bed.water < 25 && !bed.wilted) {
      this.performAction({ type: 'water', bedId: index });
      this.ui.openBed(index);
    } else {
      this.ui.openBed(index);
    }
  }

  render(ctx, width, height) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#C9E6EE';
    ctx.fillRect(0, 0, width, height);
    const zoom = this.mode === 'transition' && this.transition?.direction === 'exiting'
      ? this.game.camera.zoom
      : this.getInteriorZoom(width, height);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-this.game.camera.x, -this.game.camera.y);
    this.drawStaticScene(ctx);
    this.drawExteriorView(ctx);
    this.drawClimateEffects(ctx);
    this.drawBeds(ctx);
    this.drawPlayer(ctx);
    this.drawAtmosphere(ctx);
    ctx.restore();
    this.drawTransition(ctx, width, height);
  }

  buildStaticScene() {
    if (typeof document === 'undefined') return null;
    const quality = this.state?.settings?.graphicsQuality;
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const scale = quality === 'low' ? 1 : Math.min(2, Math.max(1, dpr));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(GREENHOUSE_WORLD.width * scale);
    canvas.height = Math.round(GREENHOUSE_WORLD.height * scale);
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.scale(scale, scale);
    this.paintStaticScene(context);
    return canvas;
  }

  drawStaticScene(ctx) {
    const quality = this.state?.settings?.graphicsQuality;
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const themeId = themeManager.activeTheme?.id || 'classic';
    const cacheKey = `${themeId}:${quality}:${Math.min(2, Math.max(1, dpr))}`;
    if (!this.staticCanvas || this.staticCanvasKey !== cacheKey) {
      this.staticCanvas = this.buildStaticScene();
      this.staticCanvasKey = cacheKey;
    }
    if (this.staticCanvas) {
      ctx.drawImage(this.staticCanvas, 0, 0, GREENHOUSE_WORLD.width, GREENHOUSE_WORLD.height);
      return;
    }
    this.paintStaticScene(ctx);
  }

  paintStaticScene(ctx) {
    this.paintFloor(ctx);
    this.paintWallShadows(ctx);
    this.paintBeds(ctx);
    this.paintGlassWall(ctx);
    this.paintSideWalls(ctx);
    this.paintTopBeam(ctx);
    this.paintBottomWall(ctx);
    this.paintWallRim(ctx);
    this.paintGlassFrame(ctx);
    this.paintSillPots(ctx);
    this.paintHangingBaskets(ctx);
    this.paintGarlandAndLights(ctx);
    this.paintDoor(ctx);
    this.paintDecor(ctx);
  }

  paintFloor(ctx) {
    const { width, height } = GREENHOUSE_WORLD;
    const random = ghRng(11);
    const tones = ['#BE9669', '#B58D63', '#C49D73', '#AE865E', '#B99166'];
    ctx.fillStyle = '#8F6B49';
    ctx.fillRect(0, 0, width, height);
    for (let row = 0, y = 0; y < height; row++, y += 38) {
      const offset = (row % 2) * 29;
      for (let x = -offset; x < width; x += 58) {
        ctx.fillStyle = tones[Math.floor(random() * tones.length)];
        ctx.fillRect(x + 1.5, y + 1.5, 55, 35);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x + 1.5, y + 1.5, 55, 2);
        ctx.fillStyle = 'rgba(40,24,10,0.10)';
        ctx.fillRect(x + 1.5, y + 34, 55, 3);
        if (random() < 0.18) {
          ctx.fillStyle = 'rgba(60,35,15,0.16)';
          ctx.beginPath();
          ctx.arc(x + 8 + random() * 42, y + 8 + random() * 18, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    const glow = ctx.createRadialGradient(width / 2, height * 0.42, 60, width / 2, height * 0.42, width * 0.64);
    glow.addColorStop(0, 'rgba(255,238,190,0.20)');
    glow.addColorStop(0.55, 'rgba(255,238,190,0)');
    glow.addColorStop(1, 'rgba(60,35,15,0.34)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    const pathX = 432;
    const pathWidth = 136;
    const pathTop = 178;
    const pathBottom = height - 52;
    ctx.fillStyle = 'rgba(40,24,10,0.20)';
    ctx.fillRect(pathX - 5, pathTop, pathWidth + 10, pathBottom - pathTop);
    ctx.save();
    ctx.beginPath();
    ctx.rect(pathX, pathTop, pathWidth, pathBottom - pathTop);
    ctx.clip();
    ctx.fillStyle = '#B9A47C';
    ctx.fillRect(pathX, pathTop, pathWidth, pathBottom - pathTop);
    const slabs = ['#E9DDBE', '#E1D3AE', '#EBE0C4'];
    for (let row = 0, y = pathTop; y < pathBottom; row++, y += 44) {
      const offset = (row % 2) * 34;
      for (let x = pathX - offset; x < pathX + pathWidth; x += 68) {
        ctx.fillStyle = slabs[Math.floor(random() * slabs.length)];
        ctx.fillRect(x + 1.5, y + 1.5, 65, 41);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(x + 1.5, y + 1.5, 65, 2);
      }
    }
    ctx.restore();
    ctx.fillStyle = '#A98F63';
    ctx.fillRect(pathX - 4, pathTop, 5, pathBottom - pathTop);
    ctx.fillRect(pathX + pathWidth - 1, pathTop, 5, pathBottom - pathTop);

    const doorLight = ctx.createLinearGradient(0, pathBottom, 0, pathBottom - 120);
    doorLight.addColorStop(0, 'rgba(235,248,255,0.42)');
    doorLight.addColorStop(1, 'rgba(235,248,255,0)');
    ctx.fillStyle = doorLight;
    ctx.fillRect(width / 2 - 100, pathBottom - 120, 200, 120);

    for (let index = 0; index < 28; index++) {
      const x = 70 + random() * (width - 140);
      const y = 200 + random() * (height - 280);
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = index % 3 === 0 ? '#E8A0AE' : '#6F8F5A';
      ctx.beginPath();
      ctx.ellipse(x, y, 4, 2, random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(190,220,235,0.30)';
    ctx.beginPath();
    ctx.ellipse(208, 426, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(203, 423, 9, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  paintWallShadows(ctx) {
    const { width, height } = GREENHOUSE_WORLD;
    const depth = 26;
    const shadow = 'rgba(30,20,10,0.30)';
    const clear = 'rgba(30,20,10,0)';
    let gradient = ctx.createLinearGradient(0, 178, 0, 178 + depth);
    gradient.addColorStop(0, shadow);
    gradient.addColorStop(1, clear);
    ctx.fillStyle = gradient;
    ctx.fillRect(52, 178, width - 104, depth);
    gradient = ctx.createLinearGradient(52, 0, 52 + depth, 0);
    gradient.addColorStop(0, shadow);
    gradient.addColorStop(1, clear);
    ctx.fillStyle = gradient;
    ctx.fillRect(52, 178, depth, height - 230);
    gradient = ctx.createLinearGradient(width - 52, 0, width - 52 - depth, 0);
    gradient.addColorStop(0, shadow);
    gradient.addColorStop(1, clear);
    ctx.fillStyle = gradient;
    ctx.fillRect(width - 52 - depth, 178, depth, height - 230);
    gradient = ctx.createLinearGradient(0, height - 52, 0, height - 52 - depth);
    gradient.addColorStop(0, shadow);
    gradient.addColorStop(1, clear);
    ctx.fillStyle = gradient;
    ctx.fillRect(52, height - 52 - depth, 386, depth);
    ctx.fillRect(562, height - 52 - depth, width - 614, depth);
  }

  paintBeds(ctx) {
    GREENHOUSE_BED_LAYOUT.forEach((bed, index) => {
      const random = ghRng(100 + index * 17);
      ctx.fillStyle = 'rgba(35,20,8,0.26)';
      ctx.beginPath();
      ctx.roundRect(bed.x - 86, bed.y - 56, 176, 134, 16);
      ctx.fill();

      const wood = ctx.createLinearGradient(0, bed.y - 64, 0, bed.y + 64);
      wood.addColorStop(0, '#A57B4F');
      wood.addColorStop(1, '#7A5636');
      ctx.fillStyle = wood;
      ctx.beginPath();
      ctx.roundRect(bed.x - 84, bed.y - 64, 168, 128, 12);
      ctx.fill();
      ctx.strokeStyle = '#4F3822';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(40,24,10,0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bed.x - 76, bed.y - 58);
      ctx.lineTo(bed.x + 76, bed.y - 58);
      ctx.moveTo(bed.x - 76, bed.y + 58);
      ctx.lineTo(bed.x + 76, bed.y + 58);
      ctx.moveTo(bed.x - 78, bed.y - 50);
      ctx.lineTo(bed.x - 78, bed.y + 50);
      ctx.moveTo(bed.x + 78, bed.y - 50);
      ctx.lineTo(bed.x + 78, bed.y + 50);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,236,200,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bed.x - 81, bed.y - 61, 162, 122, 10);
      ctx.stroke();

      const soil = ctx.createLinearGradient(0, bed.y - 52, 0, bed.y + 52);
      soil.addColorStop(0, '#4A3322');
      soil.addColorStop(1, '#5E4331');
      ctx.fillStyle = soil;
      ctx.beginPath();
      ctx.roundRect(bed.x - 72, bed.y - 52, 144, 104, 8);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(bed.x - 72, bed.y - 52, 144, 104, 8);
      ctx.clip();
      for (let y = bed.y - 44; y < bed.y + 52; y += 14) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(bed.x - 72, y, 144, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.fillRect(bed.x - 72, y + 4, 144, 2);
      }
      for (let speck = 0; speck < 46; speck++) {
        ctx.fillStyle = random() < 0.3 ? '#8A6C52' : 'rgba(20,10,5,0.35)';
        ctx.beginPath();
        ctx.arc(bed.x - 68 + random() * 136, bed.y - 48 + random() * 96, 0.8 + random() * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      const innerShade = ctx.createLinearGradient(0, bed.y - 52, 0, bed.y - 36);
      innerShade.addColorStop(0, 'rgba(0,0,0,0.30)');
      innerShade.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = innerShade;
      ctx.fillRect(bed.x - 72, bed.y - 52, 144, 16);
      ctx.restore();

      for (const xSide of [-1, 1]) {
        for (const ySide of [-1, 1]) {
          ctx.fillStyle = '#2F5842';
          ctx.beginPath();
          ctx.roundRect(bed.x + xSide * 78 - 6, bed.y + ySide * 58 - 6, 12, 12, 3);
          ctx.fill();
          ctx.fillStyle = '#C9B27A';
          ctx.beginPath();
          ctx.arc(bed.x + xSide * 78, bed.y + ySide * 58, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }

  paintGlassWall(ctx) {
    const { width } = GREENHOUSE_WORLD;
    const x = 60;
    const y = 78;
    const paneWidth = width - 120;
    const paneHeight = 100;
    const themeId = themeManager.activeTheme?.id || 'classic';
    const scenery = getGreenhouseScenery(themeId);
    const random = ghRng(21);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, paneWidth, paneHeight);
    ctx.clip();
    const sky = ctx.createLinearGradient(0, y, 0, y + paneHeight);
    sky.addColorStop(0, scenery.sky[0]);
    sky.addColorStop(1, scenery.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, paneWidth, paneHeight);
    if (themeId === 'luminous-garden') {
      ctx.fillStyle = '#F2EEDD';
      ctx.beginPath();
      ctx.arc(x + paneWidth * 0.77, y + 22, 10, 0, Math.PI * 2);
      ctx.fill();
      for (let star = 0; star < 18; star++) {
        ctx.globalAlpha = 0.35 + random() * 0.55;
        ctx.fillStyle = star % 3 === 0 ? scenery.accent : '#F2EEDD';
        ctx.beginPath();
        ctx.arc(x + 10 + random() * (paneWidth - 20), y + 5 + random() * 46, 0.8 + random() * 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      const sun = ctx.createRadialGradient(width * 0.72, y + 18, 4, width * 0.72, y + 18, 130);
      sun.addColorStop(0, themeId === 'outono_dourado' ? 'rgba(255,205,120,0.68)' : 'rgba(255,244,210,0.68)');
      sun.addColorStop(1, 'rgba(255,244,210,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(x, y, paneWidth, paneHeight);
    }

    ctx.fillStyle = scenery.farHill;
    ctx.beginPath();
    ctx.moveTo(x, y + 82);
    for (let pointX = x; pointX <= x + paneWidth; pointX += 20) {
      ctx.lineTo(pointX, y + 69 + Math.sin(pointX * 0.011) * 9 + Math.sin(pointX * 0.027 + 1) * 5);
    }
    ctx.lineTo(x + paneWidth, y + paneHeight);
    ctx.closePath();
    ctx.fill();

    let treeIndex = 0;
    for (let treeX = x + 20; treeX < x + paneWidth; treeX += 38 + random() * 30) {
      const treeBaseY = y + paneHeight - 19 + random() * 5;
      const treeSize = 25 + random() * 20;
      if (themeId === 'natal_nevado') {
        ghPine(ctx, treeX, treeBaseY, treeSize);
      } else {
        const crown = scenery.trees[treeIndex % scenery.trees.length];
        ctx.fillStyle = '#75543B';
        ctx.fillRect(treeX - 2, treeBaseY - treeSize * 0.48, 4, treeSize * 0.52);
        for (const [offsetX, offsetY, radius] of [
          [-treeSize * 0.22, -treeSize * 0.40, treeSize * 0.28],
          [treeSize * 0.16, -treeSize * 0.43, treeSize * 0.31],
          [0, -treeSize * 0.62, treeSize * 0.32]
        ]) {
          ctx.fillStyle = crown;
          ctx.beginPath();
          ctx.arc(treeX + offsetX, treeBaseY + offsetY, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        if (themeId === 'outono_dourado') {
          for (let leaf = 0; leaf < 3; leaf++) {
            ctx.fillStyle = scenery.leaves[(treeIndex + leaf) % scenery.leaves.length];
            ctx.beginPath();
            ctx.ellipse(
              treeX - 12 + leaf * 11,
              treeBaseY - treeSize * 0.47 + (leaf % 2) * 7,
              3.5,
              2.2,
              leaf * 0.8,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
        } else if (themeId === 'jardim_coracoes' || themeId === 'festival_cores') {
          ctx.fillStyle = scenery.flowers[treeIndex % scenery.flowers.length];
          ctx.beginPath();
          ctx.arc(treeX - 5, treeBaseY - treeSize * 0.48, 2.4, 0, Math.PI * 2);
          ctx.arc(treeX + 8, treeBaseY - treeSize * 0.59, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      treeIndex++;
    }
    ctx.fillStyle = scenery.nearHill;
    ctx.beginPath();
    ctx.moveTo(x, y + paneHeight);
    for (let pointX = x; pointX <= x + paneWidth; pointX += 20) {
      ctx.lineTo(pointX, y + 84 + Math.sin(pointX * 0.018 + 2) * 5);
    }
    ctx.lineTo(x + paneWidth, y + paneHeight);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = scenery.ground;
    ctx.fillRect(x, y + paneHeight - 5, paneWidth, 5);
    if (themeId === 'natal_nevado') {
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.moveTo(x, y + 88);
      for (let pointX = x; pointX <= x + paneWidth; pointX += 20) {
        ctx.lineTo(pointX, y + 86 + Math.sin(pointX * 0.018 + 2) * 3);
      }
      ctx.lineTo(x + paneWidth, y + paneHeight);
      ctx.lineTo(x, y + paneHeight);
      ctx.closePath();
      ctx.fill();
    } else if (themeId === 'outono_dourado') {
      for (let leaf = 0; leaf < 22; leaf++) {
        ctx.fillStyle = scenery.leaves[leaf % scenery.leaves.length];
        ctx.beginPath();
        ctx.ellipse(x + 12 + random() * (paneWidth - 24), y + 88 + random() * 10, 2.7, 1.5, random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (themeId === 'jardim_coracoes' || themeId === 'festival_cores' || themeId === 'padrao_remaster') {
      for (let bloom = 0; bloom < 12; bloom++) {
        ctx.fillStyle = scenery.flowers[bloom % scenery.flowers.length];
        ctx.beginPath();
        ctx.arc(x + 14 + bloom * (paneWidth - 28) / 11, y + 91 + (bloom % 2) * 3, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = scenery.sky[1];
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    for (let stripe = 0; stripe < 5; stripe++) {
      const stripeX = x + paneWidth / 5 * stripe + 30;
      ctx.beginPath();
      ctx.moveTo(stripeX, y);
      ctx.lineTo(stripeX + 26, y);
      ctx.lineTo(stripeX - 24, y + paneHeight);
      ctx.lineTo(stripeX - 50, y + paneHeight);
      ctx.closePath();
      ctx.fill();
    }
    if (themeId === 'natal_nevado') {
      for (const [cornerX, cornerY] of [[x, y], [x + paneWidth, y], [x, y + paneHeight], [x + paneWidth, y + paneHeight]]) {
        const frost = ctx.createRadialGradient(cornerX, cornerY, 2, cornerX, cornerY, 64);
        frost.addColorStop(0, 'rgba(255,255,255,0.34)');
        frost.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = frost;
        ctx.fillRect(x, y, paneWidth, paneHeight);
      }
    }
    ctx.restore();
  }

  paintGlassFrame(ctx) {
    const { width } = GREENHOUSE_WORLD;
    const x = 60;
    const y = 78;
    const paneWidth = width - 120;
    const paneHeight = 100;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3F7154';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y + 36);
    ctx.lineTo(x + paneWidth, y + 36);
    ctx.stroke();
    for (const fraction of [0.18, 0.37, 0.63, 0.82]) {
      const frameX = width * fraction;
      ctx.strokeStyle = '#2F5842';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(frameX, y);
      ctx.quadraticCurveTo(frameX + 24, y + 50, frameX, y + paneHeight);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(frameX - 2, y);
      ctx.quadraticCurveTo(frameX + 22, y + 50, frameX - 2, y + paneHeight);
      ctx.stroke();
    }
    ctx.strokeStyle = '#203F30';
    ctx.lineWidth = 7;
    ctx.strokeRect(x, y, paneWidth, paneHeight);
    const sill = ctx.createLinearGradient(0, y + paneHeight - 6, 0, y + paneHeight + 8);
    sill.addColorStop(0, '#B58A5C');
    sill.addColorStop(1, '#7A5636');
    ctx.fillStyle = sill;
    ctx.beginPath();
    ctx.roundRect(x - 8, y + paneHeight - 6, paneWidth + 16, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#4F3822';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  paintSideWalls(ctx) {
    const { width, height } = GREENHOUSE_WORLD;
    for (const side of ['left', 'right']) {
      const x = side === 'left' ? 0 : width - 52;
      const wall = ctx.createLinearGradient(x, 0, x + 52, 0);
      wall.addColorStop(0, side === 'left' ? '#234735' : '#3F7154');
      wall.addColorStop(1, side === 'left' ? '#3F7154' : '#234735');
      ctx.fillStyle = wall;
      ctx.fillRect(x, 0, 52, height);
      for (let y = 92; y + 88 <= height - 62; y += 98) {
        const paneX = x + 9;
        const pane = ctx.createLinearGradient(0, y, 0, y + 88);
        pane.addColorStop(0, '#D4E9EF');
        pane.addColorStop(1, '#F2F9FB');
        ctx.fillStyle = pane;
        ctx.beginPath();
        ctx.roundRect(paneX, y, 34, 88, 6);
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(paneX, y, 34, 88, 6);
        ctx.clip();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.moveTo(paneX + 6, y);
        ctx.lineTo(paneX + 18, y);
        ctx.lineTo(paneX + 4, y + 88);
        ctx.lineTo(paneX - 8, y + 88);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#1F3C2E';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(paneX, y, 34, 88, 6);
        ctx.stroke();
        ctx.strokeStyle = '#2F5842';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(paneX, y + 44);
        ctx.lineTo(paneX + 34, y + 44);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath();
        ctx.roundRect(paneX + 2, y + 79, 30, 7, 3);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(side === 'left' ? 49 : x, 0, 3, height);
    }
  }

  paintTopBeam(ctx) {
    const { width } = GREENHOUSE_WORLD;
    const themeId = themeManager.activeTheme?.id || 'classic';
    const beam = ctx.createLinearGradient(0, 0, 0, 76);
    beam.addColorStop(0, '#3F7154');
    beam.addColorStop(0.55, '#2F5842');
    beam.addColorStop(1, '#234735');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, width, 76);
    for (const y of [20, 40, 58]) {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      ctx.moveTo(0, y + 2);
      ctx.lineTo(width, y + 2);
      ctx.stroke();
    }
    for (let x = 140; x < width; x += 140) {
      ctx.strokeStyle = 'rgba(0,0,0,0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 8);
      ctx.lineTo(x, 76);
      ctx.stroke();
    }
    if (themeId === 'natal_nevado') {
      ctx.fillStyle = '#F4FAFC';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(width, 0);
      ctx.lineTo(width, 8);
      for (let x = width; x > 0; x -= 26) {
        ctx.quadraticCurveTo(x - 13, 16 + (Math.floor(x / 26) % 2) * 4, x - 26, 8);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#D6E8EF';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      const scenery = getGreenhouseScenery(themeId);
      ctx.fillStyle = scenery.ground;
      ctx.fillRect(0, 0, width, 5);
      ctx.fillStyle = scenery.accent;
      for (let x = 70; x < width; x += 140) {
        ctx.beginPath();
        ctx.arc(x, 5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  paintBottomWall(ctx) {
    const { width, height } = GREENHOUSE_WORLD;
    const themeId = themeManager.activeTheme?.id || 'classic';
    const scenery = getGreenhouseScenery(themeId);
    const paintBrick = (x, y, brickWidth, seed) => {
      const random = ghRng(seed);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, brickWidth, 52);
      ctx.clip();
      ctx.fillStyle = '#D9C3A5';
      ctx.fillRect(x, y, brickWidth, 52);
      const colors = ['#B4735A', '#A86A53', '#BC7D61', '#AF6F57'];
      for (let rowY = y + 6, row = 0; rowY < y + 52; rowY += 13, row++) {
        const offset = row % 2 ? 15 : 0;
        for (let brickX = x - offset; brickX < x + brickWidth; brickX += 30) {
          ctx.fillStyle = colors[Math.floor(random() * colors.length)];
          ctx.fillRect(brickX + 1, rowY + 1, 28, 11);
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(brickX + 1, rowY + 1, 28, 2);
        }
      }
      ctx.fillStyle = '#EADFC9';
      ctx.fillRect(x, y, brickWidth, 7);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, y + 7, brickWidth, 2);
      ctx.restore();
    };
    paintBrick(0, height - 52, 438, 301);
    paintBrick(562, height - 52, width - 562, 302);
    if (themeId === 'natal_nevado') {
      ghWreath(ctx, 394, height - 24, 15);
      ghWreath(ctx, 606, height - 24, 15);
    } else if (themeId === 'outono_dourado') {
      for (const x of [394, 606]) {
        ctx.fillStyle = scenery.accent;
        ctx.beginPath();
        ctx.ellipse(x, height - 25, 10, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = scenery.leaves[0];
        ctx.fillRect(x - 1, height - 34, 2, 7);
        ctx.strokeStyle = scenery.leaves[0];
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, height - 25);
        ctx.lineTo(x - 6, height - 29);
        ctx.moveTo(x, height - 25);
        ctx.lineTo(x + 6, height - 29);
        ctx.stroke();
      }
    } else if (themeId === 'jardim_coracoes') {
      ghHeart(ctx, 394, height - 24, 21, scenery.flowers[0]);
      ghHeart(ctx, 606, height - 24, 21, scenery.flowers[1]);
    } else if (themeId === 'luminous-garden') {
      for (const [x, color] of [[394, scenery.flowers[0]], [606, scenery.accent]]) {
        const glow = ctx.createRadialGradient(x, height - 27, 1, x, height - 27, 18);
        glow.addColorStop(0, `${color}99`);
        glow.addColorStop(1, `${color}00`);
        ctx.fillStyle = glow;
        ctx.fillRect(x - 18, height - 45, 36, 36);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, height - 27, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (const x of [394, 606]) {
        ctx.fillStyle = scenery.flowers[Math.floor(x / 212) % scenery.flowers.length];
        ctx.beginPath();
        ctx.arc(x, height - 26, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = scenery.accent;
        ctx.beginPath();
        ctx.arc(x, height - 26, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  paintWallRim(ctx) {
    const { width, height } = GREENHOUSE_WORLD;
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#1F3C2E';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(52, 76);
    ctx.lineTo(width - 52, 76);
    ctx.moveTo(52, 76);
    ctx.lineTo(52, height - 52);
    ctx.moveTo(width - 52, 76);
    ctx.lineTo(width - 52, height - 52);
    ctx.moveTo(52, height - 52);
    ctx.lineTo(438, height - 52);
    ctx.moveTo(562, height - 52);
    ctx.lineTo(width - 52, height - 52);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(56, 80);
    ctx.lineTo(width - 56, 80);
    ctx.moveTo(56, 80);
    ctx.lineTo(56, height - 56);
    ctx.moveTo(width - 56, 80);
    ctx.lineTo(width - 56, height - 56);
    ctx.stroke();
    ctx.restore();
  }

  paintSillPots(ctx) {
    const { width } = GREENHOUSE_WORLD;
    const themeId = themeManager.activeTheme?.id || 'classic';
    const flowers = themeId === 'natal_nevado'
      ? ['poinsettia', 'cyclamen', 'snowdrop', 'poinsettia']
      : themeId === 'outono_dourado'
        ? ['cyclamen', 'poinsettia', 'cyclamen', 'poinsettia']
        : ['poinsettia', 'cyclamen', 'poinsettia', 'cyclamen'];
    flowers.forEach((kind, index) => {
      const x = width * [0.11, 0.25, 0.75, 0.89][index];
      ctx.fillStyle = 'rgba(30,18,8,0.22)';
      ctx.beginPath();
      ctx.ellipse(x, 177, 12, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ghPot(ctx, x, 175, 0.9);
      ghPlant(ctx, x, 162.4, kind, 0.9);
    });
  }

  paintHangingBaskets(ctx) {
    const scenery = getGreenhouseScenery();
    [0.275, 0.5, 0.725].forEach((fraction, index) => {
      const x = GREENHOUSE_WORLD.width * fraction;
      const y = 100;
      ctx.strokeStyle = '#9AA9A0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, 77);
      ctx.lineTo(x - 17, y);
      ctx.moveTo(x, 77);
      ctx.lineTo(x + 17, y);
      ctx.stroke();
      ctx.fillStyle = '#8B6848';
      ctx.beginPath();
      ctx.ellipse(x, y, 18, 13, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5E4429';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      for (let leaf = 0; leaf < 7; leaf++) {
        ctx.fillStyle = scenery.leaves[leaf % scenery.leaves.length];
        ctx.beginPath();
        ctx.arc(x - 15 + leaf * 5, y - 4 - (leaf % 3) * 2, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      const colors = scenery.flowers;
      for (let flower = 0; flower < 5; flower++) {
        ctx.fillStyle = colors[(flower + index) % colors.length];
        ctx.beginPath();
        ctx.arc(x - 12 + flower * 6, y - 9 - (flower % 2) * 3, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  paintGarlandAndLights(ctx) {
    const { width } = GREENHOUSE_WORLD;
    const themeId = themeManager.activeTheme?.id || 'classic';
    const scenery = getGreenhouseScenery(themeId);
    if (themeId === 'natal_nevado') {
      for (let x = 58; x <= width - 58; x += 13) {
        const y = 69 + Math.sin(x * 0.07) * 3;
        ctx.fillStyle = Math.floor(x / 13) % 2 ? '#3E7A58' : '#4F9A6C';
        ctx.beginPath();
        ctx.ellipse(x, y, 11, 6, Math.sin(x * 0.3) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#1F3C2E';
      ctx.lineWidth = 1.5;
      for (const segment of ghLightSegments(width)) {
        ctx.beginPath();
        ctx.moveTo(segment.x0, 82);
        ctx.quadraticCurveTo((segment.x0 + segment.x1) / 2, 82 + 2 * segment.sag, segment.x1, 82);
        ctx.stroke();
      }
      for (const bulb of ghBulbs(width)) {
        ctx.fillStyle = '#1F3C2E';
        ctx.fillRect(bulb.x - 1.5, bulb.y - 5, 3, 3);
        ctx.fillStyle = bulb.color;
        ctx.beginPath();
        ctx.arc(bulb.x, bulb.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    ctx.strokeStyle = scenery.leaves[0];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(58, 72);
    ctx.quadraticCurveTo(width / 2, 79, width - 58, 72);
    ctx.stroke();

    if (themeId === 'outono_dourado') {
      for (let index = 0; index < 23; index++) {
        const x = 68 + index * (width - 136) / 22;
        const y = 72 + Math.sin(index * 0.55) * 5;
        ctx.fillStyle = scenery.leaves[index % scenery.leaves.length];
        ctx.beginPath();
        ctx.ellipse(x, y, 7, 3.2, (index % 2 ? 1 : -1) * 0.65, 0, Math.PI * 2);
        ctx.fill();
        if (index % 5 === 0) ghSparkle(ctx, x + 5, y + 6, 3);
      }
    } else if (themeId === 'jardim_coracoes') {
      for (let index = 0; index < 11; index++) {
        const progress = index / 10;
        const x = 70 + progress * (width - 140);
        const y = 74 + Math.sin(progress * Math.PI) * 5;
        ghHeart(ctx, x, y, index % 3 === 0 ? 13 : 10, scenery.flowers[index % scenery.flowers.length]);
      }
    } else if (themeId === 'festival_cores') {
      for (let index = 0; index < 13; index++) {
        const x = 72 + index * (width - 144) / 12;
        const y = 73 + Math.sin(index * 0.5) * 4;
        ctx.fillStyle = scenery.flowers[index % scenery.flowers.length];
        ctx.beginPath();
        ctx.moveTo(x - 5, y - 2);
        ctx.lineTo(x + 5, y - 2);
        ctx.lineTo(x, y + 8);
        ctx.closePath();
        ctx.fill();
      }
    } else if (themeId === 'luminous-garden') {
      for (let index = 0; index < 11; index++) {
        const x = 75 + index * (width - 150) / 10;
        const y = 73 + Math.sin(index * 0.65) * 4;
        const color = scenery.flowers[index % scenery.flowers.length];
        const glow = ctx.createRadialGradient(x, y, 1, x, y, 12);
        glow.addColorStop(0, `${color}88`);
        glow.addColorStop(1, `${color}00`);
        ctx.fillStyle = glow;
        ctx.fillRect(x - 12, y - 12, 24, 24);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (let index = 0; index < 11; index++) {
        const x = 72 + index * (width - 144) / 10;
        const y = 73 + Math.sin(index * 0.65) * 4;
        ctx.fillStyle = scenery.flowers[index % scenery.flowers.length];
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = scenery.accent;
        ctx.beginPath();
        ctx.arc(x, y, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  paintDoor(ctx) {
    const door = GREENHOUSE_DOOR;
    const doorWidth = door.right - door.left;
    const doorHeight = door.bottom - door.top;
    const themeId = themeManager.activeTheme?.id || 'classic';
    const scenery = getGreenhouseScenery(themeId);
    const outside = ctx.createLinearGradient(0, door.top, 0, door.bottom);
    outside.addColorStop(0, scenery.sky[0]);
    outside.addColorStop(1, scenery.sky[1]);
    ctx.fillStyle = outside;
    ctx.fillRect(door.left, door.top, doorWidth, doorHeight);
    if (themeId === 'natal_nevado') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse((door.left + door.right) / 2, door.bottom, doorWidth * 0.46, 7, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = scenery.ground;
      ctx.fillRect(door.left, door.bottom - 8, doorWidth, 8);
    }
    ctx.fillStyle = '#CFC3A8';
    ctx.fillRect(door.left - 4, door.top - 2, doorWidth + 8, 6);
    ctx.fillStyle = '#2F5842';
    ctx.fillRect(door.left - 6, door.top - 6, 10, doorHeight + 6);
    ctx.fillRect(door.right - 4, door.top - 6, 10, doorHeight + 6);
    const lintel = ctx.createLinearGradient(0, door.top - 6, 0, door.top + 16);
    lintel.addColorStop(0, '#B9DFB1');
    lintel.addColorStop(1, '#8FC08A');
    ctx.fillStyle = lintel;
    ctx.beginPath();
    ctx.roundRect(door.left - 6, door.top - 6, doorWidth + 12, 22, 4);
    ctx.fill();
    ctx.strokeStyle = '#203F30';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  paintDecor(ctx) {
    const { width } = GREENHOUSE_WORLD;
    const themeId = themeManager.activeTheme?.id || 'classic';
    const scenery = getGreenhouseScenery(themeId);
    const shelfFlowers = themeId === 'natal_nevado'
      ? ['poinsettia', 'cyclamen', 'snowdrop']
      : themeId === 'outono_dourado'
        ? ['cyclamen', 'poinsettia', 'cyclamen']
        : ['poinsettia', 'cyclamen', 'poinsettia'];
    const drawShelf = (x, kinds) => {
      ctx.fillStyle = 'rgba(30,18,8,0.22)';
      ctx.beginPath();
      ctx.ellipse(x + 30, 298, 38, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6D4F35';
      ctx.fillRect(x + 4, 206, 5, 88);
      ctx.fillRect(x + 51, 206, 5, 88);
      for (const y of [244, 284]) {
        ctx.fillStyle = '#A57B4F';
        ctx.fillRect(x, y, 60, 8);
        ctx.strokeStyle = '#4F3822';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, 60, 8);
      }
      kinds.forEach((kind, index) => {
        const potX = x + 10 + index * 20;
        ghPot(ctx, potX, 244, 0.85);
        ghPlant(ctx, potX, 232.1, kind, 0.85);
        ghPot(ctx, potX, 284, 0.85);
        ghPlant(ctx, potX, 272.1, kind, 0.85);
      });
    };
    drawShelf(74, shelfFlowers);
    drawShelf(width - 134, [...shelfFlowers].reverse());

    ctx.strokeStyle = '#3E8A5C';
    for (let radius = 22; radius >= 8; radius -= 3.5) {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(170, 390, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#C9B27A';
    ctx.beginPath();
    ctx.arc(170, 390, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(812, 398, 92, 12, 3);
    ctx.roundRect(812, 422, 92, 12, 3);
    ctx.roundRect(812, 446, 92, 12, 3);
    ctx.fillStyle = '#345E45';
    ctx.fill();

    ctx.fillStyle = themeId === 'natal_nevado' ? '#9E3F3F' : scenery.accent;
    ctx.beginPath();
    ctx.roundRect(width / 2 - 46, GREENHOUSE_DOOR.top - 36, 92, 28, 6);
    ctx.fill();
    ctx.strokeStyle = scenery.flowers[2];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(width / 2 - 41, GREENHOUSE_DOOR.top - 31, 82, 18, 4);
    ctx.stroke();
    if (themeId === 'jardim_coracoes') {
      ghHeart(ctx, width / 2, GREENHOUSE_DOOR.top - 22, 12, scenery.flowers[2]);
    } else if (themeId === 'luminous-garden' || themeId === 'festival_cores') {
      ghSparkle(ctx, width / 2, GREENHOUSE_DOOR.top - 22, 5);
    } else if (themeId === 'outono_dourado') {
      ctx.fillStyle = scenery.flowers[2];
      ctx.beginPath();
      ctx.ellipse(width / 2, GREENHOUSE_DOOR.top - 22, 4, 7, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = scenery.flowers[2];
      ctx.beginPath();
      ctx.arc(width / 2, GREENHOUSE_DOOR.top - 22, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawExteriorView(ctx) {
    const quality = this.state.settings.graphicsQuality;
    if (quality === 'low') return;
    const { width } = GREENHOUSE_WORLD;
    const x = 60;
    const y = 78;
    const paneWidth = width - 120;
    const paneHeight = 100;
    const themeId = themeManager.activeTheme?.id || 'classic';
    const scenery = getGreenhouseScenery(themeId);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, paneWidth, paneHeight);
    ctx.clip();
    const count = quality === 'ultra' ? this.particles.length : 10;
    for (let index = 0; index < count; index++) {
      const particle = this.particles[index];
      const layer = index % 3;
      const speed = 8 + layer * 7 + particle.speed * 0.25;
      const particleY = y + ((particle.y * 0.5 + this.animationTime * speed) % paneHeight);
      const particleX = x + ((((particle.x * 1.7) % paneWidth) + Math.sin(this.animationTime * 0.4 + particle.phase) * 10 + paneWidth) % paneWidth);
      ctx.globalAlpha = 0.28 + layer * 0.13;
      if (themeId === 'natal_nevado') {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(particleX, particleY, 1 + layer * (quality === 'ultra' ? 0.5 : 0.3), 0, Math.PI * 2);
        ctx.fill();
      } else if (themeId === 'outono_dourado') {
        ctx.save();
        ctx.translate(particleX, particleY);
        ctx.rotate(this.animationTime * 0.25 + particle.phase);
        ctx.fillStyle = scenery.leaves[index % scenery.leaves.length];
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.2, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (themeId === 'luminous-garden') {
        ctx.fillStyle = scenery.flowers[index % scenery.flowers.length];
        ghSparkle(ctx, particleX, particleY, 1.5 + layer * 0.5);
      } else if (themeId === 'festival_cores') {
        ctx.save();
        ctx.translate(particleX, particleY);
        ctx.rotate(this.animationTime * 0.35 + particle.phase);
        ctx.fillStyle = scenery.flowers[index % scenery.flowers.length];
        ctx.fillRect(-2, -1, 4, 2);
        ctx.restore();
      } else if (themeId === 'jardim_coracoes' || themeId === 'padrao_remaster') {
        ctx.fillStyle = scenery.flowers[index % scenery.flowers.length];
        ctx.beginPath();
        ctx.ellipse(particleX, particleY, 1.8, 1.2, particle.phase, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = scenery.accent;
        ctx.beginPath();
        ctx.arc(particleX, particleY, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    this.paintGlassFrame(ctx);
  }

  drawBeds(ctx) {
    for (let index = 0; index < GREENHOUSE_BED_LAYOUT.length; index++) {
      const position = GREENHOUSE_BED_LAYOUT[index];
      const bed = this.state.greenhouse.beds[index];
      if (!bed?.flowerId) continue;
      const flower = GREENHOUSE_FLOWERS[bed.flowerId];
      if (!flower) continue;
      const progress = bed.growthProgress;
      const height = 8 + progress * 25;
      ctx.save();
      ctx.globalAlpha = bed.wilted ? 0.12 : 0.18 + progress * 0.12;
      ctx.fillStyle = '#1F160F';
      ctx.beginPath();
      ctx.ellipse(position.x, position.y + 21, 34, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = bed.wilted ? 0.55 : 1;
      ctx.strokeStyle = '#607C4C';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(position.x, position.y + 10);
      ctx.quadraticCurveTo(position.x - 3, position.y - height * 0.4, position.x, position.y - height);
      ctx.stroke();
      for (const direction of [-1, 1]) {
        ctx.fillStyle = direction < 0 ? '#729855' : '#8BAE62';
        ctx.beginPath();
        ctx.ellipse(
          position.x + direction * 7,
          position.y - height * 0.35,
          8,
          4,
          direction * -0.55,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      if (progress >= 0.25) {
        if (progress < 0.5) {
          ctx.fillStyle = flower.colors[0];
          ctx.beginPath();
          ctx.ellipse(position.x, position.y - height, 5, 8, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const bloomScale = progress < 0.75 ? 0.58 : 1;
          ctx.globalAlpha = progress < 0.75 ? 0.78 : 1;
          drawGreenhouseBloom(
            ctx,
            flower,
            position.x,
            position.y - height,
            bloomScale,
            this.animationTime * 1.6 + index,
            bed.wilted
          );
        }
      }
      if (progress >= 1 && this.state.settings.graphicsQuality !== 'low') {
        ctx.globalAlpha = 0.22 + 0.12 * Math.sin(this.animationTime * 2 + index);
        ctx.fillStyle = '#F7DB83';
        ctx.beginPath();
        ctx.arc(position.x, position.y - height - 2, 24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (progress >= 1) {
        const forecast = getGreenhouseQuality(bed, this.state.greenhouse);
        ctx.strokeStyle = forecast.quality === 'perfeita' ? '#E9B846' : '#5F9E67';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(position.x, position.y - height - 2, 22, 0, Math.PI * 2);
        ctx.stroke();
        if (forecast.quality === 'perfeita' && this.state.settings.graphicsQuality !== 'low') {
          ctx.fillStyle = '#F1BF42';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('✦', position.x + 18, position.y - height - 22);
        }
      }
      const climate = this.state.greenhouse.zones[0].climate;
      const indicators = [
        climate.T >= flower.temperature[0] && climate.T <= flower.temperature[1],
        climate.H >= flower.humidity[0] && climate.H <= flower.humidity[1],
        climate.L >= flower.light[0] && climate.L <= flower.light[1]
      ];
      indicators.forEach((isGood, indicatorIndex) => {
        ctx.fillStyle = isGood ? '#65A36D' : '#D58A56';
        ctx.beginPath();
        ctx.arc(position.x - 7 + indicatorIndex * 7, position.y + 27, 2.4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = '#E5EBDF';
      ctx.beginPath();
      ctx.roundRect(position.x - 24, position.y + 34, 48, 6, 3);
      ctx.fill();
      ctx.fillStyle = bed.water < 40 ? '#D77B55' : '#62A9C6';
      ctx.beginPath();
      ctx.roundRect(position.x - 24, position.y + 34, 48 * bed.water / 100, 6, 3);
      ctx.fill();
      if (bed.pest) {
        ctx.fillStyle = '#B94546';
        ctx.beginPath();
        ctx.arc(position.x + 30, position.y - height - 6, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', position.x + 30, position.y - height - 6);
      }
      ctx.restore();
    }
  }

  drawClimateEffects(ctx) {
    const quality = this.state.settings.graphicsQuality;
    if (quality === 'low') return;
    const zone = this.state.greenhouse.zones[0];
    const { heating, ventilation, nebulizer, shade, lamps } = zone.actuators;
    ctx.save();
    if (shade > 0) {
      ctx.fillStyle = `rgba(62, 70, 82, ${Math.min(0.16, shade * 0.045)})`;
      ctx.fillRect(60, 82, GREENHOUSE_WORLD.width - 120, 110);
    }
    if (heating > 0) {
      ctx.strokeStyle = `rgba(238, 132, 82, ${Math.min(0.45, heating * 0.09)})`;
      ctx.lineWidth = 5 + heating;
      for (const x of [64, GREENHOUSE_WORLD.width - 64]) {
        ctx.beginPath();
        ctx.moveTo(x, 158);
        ctx.lineTo(x, 632);
        ctx.stroke();
      }
    }
    if (ventilation > 0) {
      ctx.strokeStyle = 'rgba(125, 196, 221, 0.72)';
      ctx.lineWidth = 2;
      for (const x of [250, 500, 750]) {
        const offset = Math.sin(this.animationTime * 2 + x) * 5;
        ctx.beginPath();
        ctx.moveTo(x - 9, 118 + offset);
        ctx.lineTo(x + 9, 118 + offset);
        ctx.moveTo(x + 9, 118 + offset);
        ctx.lineTo(x + 3, 112 + offset);
        ctx.moveTo(x + 9, 118 + offset);
        ctx.lineTo(x + 3, 124 + offset);
        ctx.stroke();
      }
    }
    if (lamps > 0) {
      const count = quality === 'ultra' ? 5 : 3;
      for (let index = 0; index < count; index++) {
        const x = 170 + index * 165;
        ctx.globalAlpha = 0.06 + lamps * 0.025;
        ctx.fillStyle = '#D9A5E8';
        ctx.beginPath();
        ctx.moveTo(x - 10, 112);
        ctx.lineTo(x - 70, 242);
        ctx.lineTo(x + 70, 242);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (nebulizer > 0) {
      const count = quality === 'ultra' ? 20 : 8;
      for (let index = 0; index < count; index++) {
        const bed = GREENHOUSE_BED_LAYOUT[index % GREENHOUSE_BED_LAYOUT.length];
        const phase = this.animationTime * (0.7 + index % 4 * 0.15) + index * 1.7;
        ctx.globalAlpha = 0.12 + 0.12 * Math.sin(phase);
        ctx.fillStyle = '#D8F3F4';
        ctx.beginPath();
        ctx.arc(bed.x + Math.sin(phase) * 25, bed.y - 7 - (phase * 9 % 28), 3 + index % 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const effect of this.waterEffects) {
      const bed = GREENHOUSE_BED_LAYOUT[effect.bedId];
      if (!bed) continue;
      ctx.globalAlpha = Math.min(1, effect.seconds / 0.7);
      ctx.fillStyle = '#76C8E5';
      for (let index = 0; index < 5; index++) {
        const progress = 1 - effect.seconds / 0.7;
        const x = bed.x - 16 + index * 8;
        const y = bed.y + 20 - progress * (8 + index % 3 * 3);
        ctx.beginPath();
        ctx.ellipse(x, y, 2, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawPlayer(ctx) {
    this.game.player.draw(ctx, 0, 1, this.state.settings.personalization);
  }

  drawAtmosphere(ctx) {
    const quality = this.state.settings.graphicsQuality;
    if (quality === 'low') return;
    const count = quality === 'ultra' ? 24 : 9;
    ctx.save();
    ctx.globalAlpha = quality === 'ultra' ? 0.12 : 0.07;
    ctx.strokeStyle = '#FFF8DD';
    ctx.lineWidth = quality === 'ultra' ? 15 : 8;
    for (let index = 0; index < 4; index++) {
      const offset = Math.sin(this.animationTime * 0.12 + index * 1.7) * 24;
      const x = 170 + index * 220 + offset;
      ctx.beginPath();
      ctx.moveTo(x, 180);
      ctx.quadraticCurveTo(x + 54, 390, x + 20, 630);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#FFF3C7';
    for (let index = 0; index < count; index++) {
      const particle = this.particles[index];
      const x = ((particle.x + Math.sin(this.animationTime * 0.18 + particle.phase) * 13 + GREENHOUSE_WORLD.width)
        % GREENHOUSE_WORLD.width);
      const y = ((particle.y - this.animationTime * (3 + particle.speed * 0.35) + GREENHOUSE_WORLD.height * 2)
        % GREENHOUSE_WORLD.height);
      const twinkle = 0.5 + 0.5 * Math.sin(this.animationTime * 1.7 + particle.phase);
      ctx.globalAlpha = 0.16 + 0.36 * twinkle;
      ghSparkle(ctx, x, y, (quality === 'ultra' ? 2.8 : 2) * (0.65 + 0.35 * twinkle));
    }
    ctx.restore();
  }

  drawTransition(ctx, width, height) {
    if (this.mode !== 'transition' || !this.transition) return;
    const transition = this.transition;
    const zoomDuration = TRANSITION_STEPS[0].duration;
    const fadeInDuration = TRANSITION_STEPS[1].duration;
    const fadeStart = zoomDuration;
    const fadeSwitch = zoomDuration + fadeInDuration;
    let alpha = 0;
    if (!transition.switched && transition.elapsed >= fadeStart) {
      alpha = easeInOut((transition.elapsed - fadeStart) / fadeInDuration);
    } else if (transition.switched) {
      alpha = 1 - easeInOut((transition.elapsed - fadeSwitch) / TRANSITION_STEPS[2].duration);
    }
    if (alpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = '#E8F3DE';
    ctx.fillRect(0, 0, width, height);
    if (this.state.settings.graphicsQuality !== 'low') {
      ctx.globalAlpha = Math.min(0.45, alpha * 0.45);
      ctx.fillStyle = '#FFFFFF';
      for (let index = 0; index < 7; index++) {
        const x = ((index * 167) + this.animationTime * 32) % (width + 120) - 60;
        ctx.beginPath();
        ctx.ellipse(x, height / 2 + Math.sin(this.animationTime * 2 + index) * 34, 30 + index * 4, 13 + index, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
