import {
  GREENHOUSE_CLIMATE,
  GREENHOUSE_FLOWERS,
  GREENHOUSE_FLOWER_ORDER,
  GREENHOUSE_MARKET,
  GREENHOUSE_REPUTATION,
  GREENHOUSE_SUPPLY_PRICES,
  GREENHOUSE_TIER_UNLOCKS,
  GREENHOUSE_TIER4_IDS,
  GREENHOUSE_UPGRADES
} from './greenhouse-data.js';
import {
  GREENHOUSE_QUALITY_MULTIPLIERS,
  GREENHOUSE_QUALITY_ORDER,
  calculateClimateEquilibrium,
  findClimateRecipe,
  getActuatorMax,
  getGreenhouseMarketPrice,
  getGreenhouseQuality
} from './greenhouse-sim.js';

/* ------------------------------------------------------------------ */
/* Constantes e utilitários                                            */
/* ------------------------------------------------------------------ */

const TABS = Object.freeze([
  { id: 'home', label: 'Canteiros', icon: '🌱' },
  { id: 'climate', label: 'Clima', icon: '🌡' },
  { id: 'seeds', label: 'Sementes', icon: '🌰' },
  { id: 'stock', label: 'Armazém', icon: '📦' },
  { id: 'orders', label: 'Encomendas', icon: '🧾' },
  { id: 'upgrades', label: 'Melhorias', icon: '🛠' },
  { id: 'diary', label: 'Diário', icon: '📖' }
]);

const AXES = Object.freeze([
  { key: 'T', id: 'temperature', label: 'Temperatura', unit: '°C', domain: [-5, 45], icon: '🌡', low: 'Frio', high: 'Calor' },
  { key: 'H', id: 'humidity', label: 'Humidade', unit: '%', domain: [15, 98], icon: '💧', low: 'Seco', high: 'Húmido' },
  { key: 'L', id: 'light', label: 'Luz', unit: '%', domain: [0, 100], icon: '☀', low: 'Pouca luz', high: 'Luz a mais' }
]);

const AXIS_HINTS = Object.freeze({
  T: { low: 'Aumenta o aquecimento ou liga lâmpadas.', high: 'Reduz o aquecimento, ventila ou usa sombra.' },
  H: { low: 'Liga o nebulizador.', high: 'Ventila ou reduz o nebulizador.' },
  L: { low: 'Liga lâmpadas LED ou retira a sombra.', high: 'Aumenta a sombra.' }
});

const ACTUATORS = Object.freeze([
  { key: 'heating', label: 'Aquecimento', icon: '🔥', watts: 100, effect: '+5 °C por nível; seca um pouco o ar.' },
  { key: 'ventilation', label: 'Ventilação', icon: '🌬', watts: 50, effect: 'Aproxima do exterior (frio) e retira humidade.' },
  { key: 'nebulizer', label: 'Nebulizador', icon: '💦', watts: 40, effect: '+9% humidade por nível; arrefece 1 °C.' },
  { key: 'shade', label: 'Sombra', icon: '⛱', watts: 0, effect: '−1 °C e −30% luz natural por nível.' },
  { key: 'lamps', label: 'Lâmpadas LED', icon: '💡', watts: 70, effect: '+18% luz e +2 °C por nível.' }
]);
const AUTO_MANAGED = Object.freeze(['heating', 'ventilation', 'nebulizer', 'lamps']);

const UPGRADE_GROUPS = Object.freeze([
  { title: 'Automação e cuidados', ids: ['thermostat', 'drip-irrigation', 'biological-control'] },
  { title: 'Comércio', ids: ['premium-packaging'] },
  { title: 'Equipamento climático', ids: ['heating-4', 'heating-5', 'nebulizer-4', 'nebulizer-5', 'growth-lamps-3'] }
]);
const UPGRADE_DESCRIPTIONS = Object.freeze({
  thermostat: 'Ajusta automaticamente aquecimento, nebulização, luz e ventilação para a flor em cultivo.',
  drip: 'Mantém a água dos canteiros acima de 50% durante o cultivo.',
  biocontrol: 'Reduz a probabilidade de aparecerem pragas.',
  premium: 'Aumenta em 10% o valor das vendas diretas.',
  'heating-4': 'Sobe o limite do aquecimento para o nível 4.',
  'heating-5': 'Sobe o limite do aquecimento para o nível 5.',
  'nebulizer-4': 'Sobe o limite do nebulizador para o nível 4.',
  'nebulizer-5': 'Sobe o limite do nebulizador para o nível 5.',
  'lamps-3': 'Sobe o limite das lâmpadas LED para o nível 3.'
});
const UPGRADE_PREREQ = Object.freeze({ 'heating-5': 'heating-4', 'nebulizer-5': 'nebulizer-4' });

const BED_ACTIONS = new Set(['plant', 'water', 'fertilize', 'harvest', 'uproot', 'treat-pest']);
const SILENT_MESSAGES = new Set(['Tutorial atualizado.']);

const TUTORIAL_STEPS = Object.freeze([
  { text: 'Toca num canteiro vazio para plantar Cíclame. As primeiras sementes são grátis.', cta: { label: 'Ver canteiros', panel: 'home' } },
  { text: 'Abre o Clima e ajusta T, H e L até ficarem nas faixas verdes.', cta: { label: 'Abrir Clima', panel: 'climate' } },
  { text: 'Rega o canteiro antes de a água ficar baixa.', cta: { label: 'Regar tudo', action: 'water-all' } },
  { text: 'Espera que o crescimento chegue a 100% e colhe a flor.', cta: { label: 'Ver canteiros', panel: 'home' } },
  { text: 'Vende no Armazém ou guarda as flores para uma encomenda.', cta: { label: 'Abrir Armazém', panel: 'stock' } }
]);

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[character]));

const formatNumber = (value) => new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(value);
const clampPercent = (value) => Math.max(0, Math.min(100, Number(value) || 0));
const qualityLabel = (quality) => ({
  comum: 'Comum',
  boa: 'Boa',
  excelente: 'Excelente',
  perfeita: 'Perfeita'
}[quality] || quality);
const pestLabel = (type) => ({
  aphids: 'Pulgões',
  mildew: 'Oídio',
  mites: 'Ácaros'
}[type] || 'Praga');

function formatDuration(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  if (minutes >= 60) return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  if (minutes > 0) return `${minutes} min ${String(total % 60).padStart(2, '0')} s`;
  return `${total} s`;
}

function formatAgo(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  if (total < 10) return 'agora';
  if (total < 60) return `há ${total} s`;
  const minutes = Math.floor(total / 60);
  return minutes < 60 ? `há ${minutes} min` : `há ${Math.floor(minutes / 60)} h`;
}

function axisPosition(value, domain) {
  return clampPercent((value - domain[0]) / (domain[1] - domain[0]) * 100);
}

/** Estado de um valor climático face à faixa ideal de uma flor. */
function axisStatus(axis, value, flower) {
  const range = flower[axis.id];
  const tolerance = GREENHOUSE_CLIMATE.tolerance[axis.key];
  const below = value < range[0];
  const above = value > range[1];
  const distance = below ? range[0] - value : above ? value - range[1] : 0;
  return {
    range,
    direction: below ? 'low' : above ? 'high' : 'ok',
    tone: distance === 0 ? 'good' : distance <= tolerance ? 'warn' : 'bad',
    label: below ? axis.low : above ? axis.high : 'Ideal'
  };
}

function growthFactor(value, range, tolerance) {
  if (value >= range[0] && value <= range[1]) return 1;
  const distance = value < range[0] ? range[0] - value : value - range[1];
  return distance <= tolerance ? 0.5 : 0.1;
}

/** Réplica do ritmo de crescimento usado na simulação (apenas para mostrar). */
function growthSpeed(bed, flower, climate) {
  if (bed.wilted) return 0;
  const tolerance = GREENHOUSE_CLIMATE.tolerance;
  const climateFactor = Math.min(
    growthFactor(climate.T, flower.temperature, tolerance.T),
    growthFactor(climate.H, flower.humidity, tolerance.H),
    growthFactor(climate.L, flower.light, tolerance.L)
  );
  const waterFactor = bed.water >= 25 ? 1 : bed.water >= 10 ? 0.5 : 0.1;
  return climateFactor * waterFactor * (bed.fertilizerBoost ? 1.15 : 1);
}

/* ------------------------------------------------------------------ */
/* Peças de HTML                                                       */
/* ------------------------------------------------------------------ */

function button(action, label, options = {}) {
  const { attrs = '', disabled = false, variant = 'primary', confirm = '', className = '' } = options;
  return `<button type="button" class="gh-button gh-button-${variant}${className ? ` ${className}` : ''}" data-action="${escapeHtml(action)}"${attrs ? ` ${attrs}` : ''}${confirm ? ` data-confirm="${escapeHtml(confirm)}"` : ''}${disabled ? ' disabled' : ''}>${label}</button>`;
}

function chip(text, tone = 'neutral', extra = '') {
  return `<span class="gh-chip is-${tone}"${extra ? ` ${extra}` : ''}>${text}</span>`;
}

function meter(value, label, live = null) {
  const safe = clampPercent(value);
  const liveAttrs = live ? ` data-live="bar" data-metric="${live.metric}" data-bed-id="${live.bedId}"` : '';
  return `<div class="gh-meter" role="progressbar" aria-label="${escapeHtml(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(safe)}"${liveAttrs}><span style="width:${safe}%"></span></div>`;
}

function flowerMark(flower) {
  return `<span class="gh-flower-mark" style="--gh-flower-color:${flower.colors[0]}" aria-hidden="true">${flower.icon}</span>`;
}

function rangePills(flower) {
  return AXES.map((axis) => {
    const range = flower[axis.id];
    return `<span class="gh-pill" title="${axis.label}">${axis.icon} ${range[0]}–${range[1]}${axis.unit}</span>`;
  }).join('');
}

/* ------------------------------------------------------------------ */
/* Classe principal                                                    */
/* ------------------------------------------------------------------ */

export class GreenhouseUI {
  constructor(scene, gameState) {
    this.scene = scene;
    this.gameState = gameState;
    this.panel = 'home';
    this.stockView = 'stock';
    this.selectedBedId = null;
    this.element = null;
    this.collapsed = false;
    this.liveRefreshSeconds = 0;
    this.wasVisible = false;
    this.lastClimate = null;
    this.trend = { T: '→', H: '→', L: '→' };
    this.signature = '';
    this.renderedKey = '';
    this.pendingConfirm = null;
    this.confirmTimer = null;
    this.feedbackTimer = null;
    this.create();
  }

  get gh() {
    return this.gameState.greenhouse;
  }

  /* ---------------------------- Estrutura --------------------------- */

  create() {
    if (typeof document === 'undefined' || this.element) return;
    const container = document.getElementById?.('game-container') || document.body;
    if (!container?.appendChild) return;
    const element = document.createElement('section');
    if (!element?.addEventListener || !element.setAttribute) return;
    this.element = element;
    element.id = 'greenhouse-ui';
    element.className = 'greenhouse-ui';
    element.setAttribute('aria-label', 'Gestão — EM BREVE');

    const tabs = TABS.map((tab) => `<button type="button" role="tab" class="gh-tab" id="gh-tab-${tab.id}" data-action="panel" data-panel="${tab.id}" aria-controls="gh-panel-content" aria-selected="false">
        <span class="gh-tab-icon" aria-hidden="true">${tab.icon}</span><span class="gh-tab-label">${tab.label}</span><span class="gh-badge" data-badge="${tab.id}" hidden></span>
      </button>`).join('');

    element.innerHTML = `
      <header class="gh-header">
        <div class="gh-title-block">
          <strong>EM BREVE</strong>
          <span class="gh-subtitle">Conteúdo indisponível</span>
        </div>
        <div class="gh-header-stats">
          <span class="gh-stat-money" id="gh-money" title="Moedas">0 moedas</span>
          <div class="gh-rep" title="Reputação — EM BREVE">
            <span id="gh-reputation">EM BREVE</span>
            <div class="gh-meter" role="progressbar" aria-label="Experiência até à próxima reputação" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="gh-rep-meter"><span id="gh-rep-bar"></span></div>
          </div>
        </div>
        <button type="button" class="gh-exit" data-action="exit" aria-label="Sair">Sair</button>
      </header>
      <div class="gh-nav">
        <nav class="gh-tabs" role="tablist" aria-label="Gestão — EM BREVE">${tabs}</nav>
        <button type="button" class="gh-collapse" data-action="toggle-collapse" aria-expanded="true" aria-label="Ocultar painel" title="Ocultar painel">▾</button>
      </div>
      <div class="gh-live-strip" aria-label="Estado — EM BREVE">
        <span class="gh-chip" id="gh-chip-T"></span>
        <span class="gh-chip" id="gh-chip-H"></span>
        <span class="gh-chip" id="gh-chip-L"></span>
        <span class="gh-chip is-neutral" id="gh-chip-seed"></span>
        <span class="gh-chip is-neutral" id="gh-chip-supplies"></span>
      </div>
      <main class="gh-panel-content" id="gh-panel-content" role="tabpanel" tabindex="-1"></main>
      <div class="gh-feedback" id="gh-feedback" role="status" aria-live="polite"></div>
    `;
    element.addEventListener('click', (event) => this.handleClick(event));
    container.appendChild(element);
    this.render();
  }

  destroy() {
    clearTimeout(this.feedbackTimer);
    clearTimeout(this.confirmTimer);
    this.element?.remove();
    this.element = null;
  }

  /* ------------------------ API usada pela cena --------------------- */

  refresh() {
    this.render();
  }

  openBed(bedId) {
    this.selectedBedId = Number(bedId);
    this.panel = 'bed';
    this.setCollapsed(false);
    this.render();
  }

  openPanel(panel) {
    this.setPanel(panel);
  }

  setPanel(panel) {
    const valid = panel === 'bed' || TABS.some((tab) => tab.id === panel);
    this.panel = valid ? panel : 'home';
    this.setCollapsed(false);
    this.render();
    if (this.panel === 'climate' && this.gh.diary.tutorial.step === 1) {
      this.scene.performAction({ type: 'set-tutorial-step', step: 2 });
    }
  }

  toggleCollapse() {
    this.setCollapsed(!this.collapsed);
  }

  setCollapsed(value) {
    this.collapsed = value === true;
    if (!this.element) return;
    this.element.classList.toggle('is-collapsed', this.collapsed);
    const toggle = this.element.querySelector('.gh-collapse');
    if (toggle) {
      toggle.textContent = this.collapsed ? '▴' : '▾';
      toggle.setAttribute('aria-expanded', String(!this.collapsed));
      toggle.setAttribute('aria-label', this.collapsed ? 'Mostrar painel' : 'Ocultar painel');
      toggle.title = this.collapsed ? 'Mostrar painel' : 'Ocultar painel';
    }
  }

  /* ------------------- Atualização e renderização ------------------- */

  isVisible() {
    return typeof document !== 'undefined' && document.body.classList.contains('greenhouse-mode');
  }

  update(dt) {
    if (!this.element) return;
    const visible = this.isVisible();
    if (visible && !this.wasVisible) this.liveRefreshSeconds = 0.5;
    this.wasVisible = visible;
    if (!visible) return;
    this.liveRefreshSeconds += dt;
    if (this.liveRefreshSeconds < 0.5) return;
    this.liveRefreshSeconds = 0;
    this.updateTrend();
    this.refreshChrome();
    const signature = this.computeSignature();
    if (signature !== this.signature) this.render();
    else this.patchLive();
  }

  render() {
    if (!this.element) return;
    const content = this.element.querySelector('#gh-panel-content');
    if (!content) return;
    this.pendingConfirm = null;
    clearTimeout(this.confirmTimer);
    this.refreshChrome();

    const key = this.panelKey();
    const scrollTop = key === this.renderedKey ? content.scrollTop : 0;
    const focusKey = this.element.contains(document.activeElement) ? this.focusKey(document.activeElement) : null;

    content.innerHTML = `${this.renderTutorialHint()}${this.renderPanel()}`;
    content.scrollTop = scrollTop;
    this.renderedKey = key;
    this.signature = this.computeSignature();
    this.patchLive();

    if (focusKey) {
      const match = [...content.querySelectorAll('button')].find((candidate) => this.focusKey(candidate) === focusKey);
      match?.focus({ preventScroll: true });
    }
  }

  panelKey() {
    if (this.panel === 'bed') return `bed:${this.selectedBedId}`;
    if (this.panel === 'stock') return `stock:${this.stockView}`;
    return this.panel;
  }

  focusKey(node) {
    if (!node?.dataset || node.tagName !== 'BUTTON') return null;
    return JSON.stringify(node.dataset);
  }

  renderPanel() {
    switch (this.panel) {
      case 'bed': return this.renderBed();
      case 'climate': return this.renderClimate();
      case 'seeds': return this.renderSeeds();
      case 'stock': return this.renderStock();
      case 'orders': return this.renderOrders();
      case 'upgrades': return this.renderUpgrades();
      case 'diary': return this.renderDiary();
      default: return this.renderHome();
    }
  }

  /** Resumo dos dados que mudam a estrutura do painel (e não apenas valores). */
  computeSignature() {
    const gh = this.gh;
    const coins = this.gameState.coins;
    const tutorial = gh.diary.tutorial;
    const base = `${tutorial.step}${tutorial.completed ? 1 : 0}${tutorial.skipped ? 1 : 0}|${gh.reputation}`;
    const bedSignature = (bed) => `${bed.flowerId || '-'}:${this.bedStage(bed)}:${bed.pest?.type || '-'}:${bed.fertilizerBoost ? 1 : 0}${bed.water >= 100 ? 1 : 0}${bed.water < 25 ? 1 : 0}`;
    const hose = `${this.hoseCooldown() > 0 ? 1 : 0}${gh.beds.some((bed) => bed.flowerId) ? 1 : 0}`;
    const zone = gh.zones[0];
    switch (this.panel) {
      case 'bed': {
        const bed = gh.beds[this.selectedBedId];
        return `${base}|bed|${bed ? bedSignature(bed) : '-'}|${gh.supplies.fertilizer > 0 ? 1 : 0}${gh.supplies.treatment > 0 ? 1 : 0}|${gh.selectedSeed}|${JSON.stringify(gh.seeds)}|${gh.market.themeId}`;
      }
      case 'climate':
        return `${base}|climate|${JSON.stringify(zone.actuators)}|${zone.auto ? 1 : 0}|${gh.upgrades.thermostat ? 1 : 0}|${JSON.stringify(gh.upgrades)}|${this.getClimateTarget().id}|${gh.beds.map((bed) => bed.flowerId || '-').join(',')}|${hose}|${gh.diary.flowers[this.getClimateTarget().id]?.suggestedClimate ? 1 : 0}`;
      case 'seeds':
        return `${base}|seeds|${gh.selectedSeed}|${JSON.stringify(gh.seeds)}|${JSON.stringify(gh.supplies)}|${GREENHOUSE_FLOWER_ORDER.map((id) => (coins >= GREENHOUSE_FLOWERS[id].seedPrice ? 1 : 0)).join('')}|${Object.values(GREENHOUSE_SUPPLY_PRICES).map((cost) => (coins >= cost ? 1 : 0)).join('')}`;
      case 'stock':
        return `${base}|stock|${this.stockView}|${JSON.stringify(gh.stock)}|${JSON.stringify(gh.market.demand)}|${gh.market.themeId}|${gh.market.importerCooldown > 0 ? 1 : 0}|${GREENHOUSE_TIER4_IDS.map((id) => (coins >= GREENHOUSE_FLOWERS[id].seedPrice * 2 ? 1 : 0)).join('')}|${gh.market.orders.map((order) => order.id).join(',')}|${JSON.stringify(gh.seeds)}`;
      case 'orders':
        return `${base}|orders|${gh.market.orders.map((order) => `${order.id}:${this.orderLines(order).every((line) => line.ok) ? 1 : 0}`).join(',')}`;
      case 'upgrades':
        return `${base}|upgrades|${JSON.stringify(gh.upgrades)}|${GREENHOUSE_UPGRADES.map((item) => (coins >= item.cost ? 1 : 0)).join('')}`;
      case 'diary':
        return `${base}|diary|${gh.diary.events.length}:${gh.diary.events.at(-1)?.text || ''}|${gh.diary.totalHarvests}|${JSON.stringify(gh.diary.flowers)}`;
      default:
        return `${base}|home|${gh.beds.map(bedSignature).join(',')}|${gh.selectedSeed}:${gh.seeds[gh.selectedSeed] || 0}|${hose}`;
    }
  }

  /* ------------------ Cabeçalho, separadores e faixa ---------------- */

  refreshChrome() {
    if (!this.element) return;
    const gh = this.gh;
    const climate = gh.zones[0].climate;
    const target = this.getClimateTarget();
    const $ = (selector) => this.element.querySelector(selector);

    const money = $('#gh-money');
    if (money) money.textContent = `${formatNumber(this.gameState.coins)} moedas`;

    const maxed = gh.reputation >= 10;
    const needed = GREENHOUSE_REPUTATION.xpToNextLevel(gh.reputation);
    const reputation = $('#gh-reputation');
    if (reputation) reputation.textContent = maxed ? `Reputação ${gh.reputation} (máx.)` : `Reputação ${gh.reputation} · ${formatNumber(gh.xp)}/${needed} XP`;
    const repPercent = maxed ? 100 : clampPercent(gh.xp / needed * 100);
    const repBar = $('#gh-rep-bar');
    if (repBar) repBar.style.width = `${repPercent}%`;
    $('#gh-rep-meter')?.setAttribute('aria-valuenow', String(Math.round(repPercent)));

    for (const axis of AXES) {
      const element = $(`#gh-chip-${axis.key}`);
      if (!element) continue;
      const status = axisStatus(axis, climate[axis.key], target);
      element.textContent = `${axis.icon} ${Math.round(climate[axis.key])}${axis.unit}`;
      element.className = `gh-chip is-${status.tone}`;
      element.title = `${axis.label}: ideal ${status.range[0]}–${status.range[1]}${axis.unit} para ${target.name}`;
    }
    const seedChip = $('#gh-chip-seed');
    if (seedChip) seedChip.textContent = `🌰 ${GREENHOUSE_FLOWERS[gh.selectedSeed]?.name || 'Sem semente'} × ${gh.seeds[gh.selectedSeed] || 0}`;
    const suppliesChip = $('#gh-chip-supplies');
    if (suppliesChip) suppliesChip.textContent = `🧪 Adubo ${gh.supplies.fertilizer} · Tratamento ${gh.supplies.treatment}`;

    const badges = this.computeBadges();
    const activeTab = this.panel === 'bed' ? 'home' : this.panel;
    for (const tab of TABS) {
      const tabElement = $(`#gh-tab-${tab.id}`);
      if (!tabElement) continue;
      const active = tab.id === activeTab;
      tabElement.classList.toggle('is-active', active);
      tabElement.setAttribute('aria-selected', String(active));
      const badge = tabElement.querySelector('.gh-badge');
      const info = badges[tab.id];
      if (badge) {
        badge.hidden = !info;
        if (info) {
          badge.textContent = String(info.count);
          badge.className = `gh-badge is-${info.tone}`;
        }
      }
    }
  }

  computeBadges() {
    const gh = this.gh;
    const climate = gh.zones[0].climate;
    const badges = {};
    const planted = gh.beds.filter((bed) => bed.flowerId);
    const ready = planted.filter((bed) => !bed.wilted && bed.growthProgress >= 1).length;
    const alerts = planted.filter((bed) => bed.wilted || bed.pest || bed.water < 25).length;
    if (alerts) badges.home = { count: alerts, tone: 'alert' };
    else if (ready) badges.home = { count: ready, tone: 'good' };

    const outOfRange = planted.some((bed) => AXES.some((axis) => (
      axisStatus(axis, climate[axis.key], GREENHOUSE_FLOWERS[bed.flowerId]).tone === 'bad'
    )));
    if (outOfRange) badges.climate = { count: '!', tone: 'alert' };

    const deliverable = gh.market.orders.filter((order) => this.orderLines(order).every((line) => line.ok)).length;
    if (deliverable) badges.orders = { count: deliverable, tone: 'good' };

    const affordable = GREENHOUSE_UPGRADES.filter((item) => (
      !this.isUpgradeOwned(item) && gh.reputation >= item.reputation && this.gameState.coins >= item.cost && this.upgradePrereqMet(item)
    )).length;
    if (affordable) badges.upgrades = { count: affordable, tone: 'info' };
    return badges;
  }

  updateTrend() {
    const climate = this.gh.zones[0].climate;
    if (this.lastClimate) {
      for (const axis of AXES) {
        const delta = climate[axis.key] - this.lastClimate[axis.key];
        this.trend[axis.key] = Math.abs(delta) < 0.02 ? '→' : delta > 0 ? '↑' : '↓';
      }
    }
    this.lastClimate = { T: climate.T, H: climate.H, L: climate.L };
  }

  /* --------------------------- Tutorial ----------------------------- */

  renderTutorialHint() {
    const tutorial = this.gh.diary.tutorial;
    if (tutorial.completed || tutorial.skipped) return '';
    const step = Math.min(tutorial.step, TUTORIAL_STEPS.length - 1);
    const current = TUTORIAL_STEPS[step];
    const dots = TUTORIAL_STEPS.map((_, index) => `<span class="gh-dot${index < step ? ' is-done' : index === step ? ' is-current' : ''}"></span>`).join('');
    const cta = current.cta.panel
      ? button('panel', current.cta.label, { attrs: `data-panel="${current.cta.panel}"`, variant: 'secondary' })
      : button(current.cta.action, current.cta.label, { variant: 'secondary' });
    return `<aside class="gh-tutorial" aria-label="Primeiros passos">
      <div class="gh-tutorial-head"><strong>Primeiros passos</strong><span class="gh-dots" aria-label="Passo ${step + 1} de 5">${dots}</span></div>
      <p>${escapeHtml(current.text)}</p>
      <div class="gh-action-row">${cta}${button('mark-tutorial-seen', 'Saltar tutorial', { variant: 'ghost' })}</div>
    </aside>`;
  }

  /* ---------------------- Dados auxiliares -------------------------- */

  bedStage(bed) {
    if (!bed.flowerId) return 'empty';
    if (bed.wilted) return 'wilted';
    return bed.growthProgress >= 1 ? 'ready' : 'growing';
  }

  getClimateTarget() {
    const gh = this.gh;
    const planted = gh.beds.find((bed) => bed.flowerId);
    return GREENHOUSE_FLOWERS[planted?.flowerId] || GREENHOUSE_FLOWERS[gh.selectedSeed] || GREENHOUSE_FLOWERS[GREENHOUSE_FLOWER_ORDER[0]];
  }

  isPlantable(flowerId) {
    const flower = GREENHOUSE_FLOWERS[flowerId];
    if (!flower) return false;
    const gh = this.gh;
    return gh.reputation >= GREENHOUSE_TIER_UNLOCKS[flower.tier]
      && (!flower.themeUnlock || gh.market.themeId === flower.themeUnlock);
  }

  hoseCooldown() {
    const gh = this.gh;
    return Math.max(0, Math.ceil(GREENHOUSE_CLIMATE.water.allCooldownSeconds - (gh.clockSeconds - gh.market.lastWaterAllAt)));
  }

  unitValue(flowerId, quality) {
    return Math.round(getGreenhouseMarketPrice(this.gh, flowerId) * GREENHOUSE_QUALITY_MULTIPLIERS[quality]);
  }

  stockTotal(flowerId) {
    return Object.values(this.gh.stock[flowerId] || {}).reduce((sum, amount) => sum + amount, 0);
  }

  neededByOrders(flowerId) {
    return this.gh.market.orders.reduce((sum, order) => sum + order.items
      .filter((item) => item.flowerId === flowerId)
      .reduce((inner, item) => inner + item.quantity, 0), 0);
  }

  orderLines(order) {
    return order.items.map((item) => {
      const minimumIndex = GREENHOUSE_QUALITY_ORDER.indexOf(item.minimumQuality);
      const have = GREENHOUSE_QUALITY_ORDER.slice(minimumIndex).reduce(
        (sum, quality) => sum + (this.gh.stock[item.flowerId]?.[quality] || 0),
        0
      );
      return { item, have, ok: have >= item.quantity };
    });
  }

  isUpgradeOwned(item) {
    const upgrades = this.gh.upgrades;
    switch (item.effect) {
      case 'thermostat': return upgrades.thermostat;
      case 'drip': return upgrades.dripIrrigation;
      case 'biocontrol': return upgrades.biologicalControl;
      case 'premium': return upgrades.premiumPackaging;
      case 'heating-4': return upgrades.heatingMax >= 4;
      case 'heating-5': return upgrades.heatingMax >= 5;
      case 'nebulizer-4': return upgrades.nebulizerMax >= 4;
      case 'nebulizer-5': return upgrades.nebulizerMax >= 5;
      case 'lamps-3': return upgrades.lampsMax >= 3;
      default: return false;
    }
  }

  upgradePrereqMet(item) {
    const required = UPGRADE_PREREQ[item.effect];
    if (!required) return true;
    const requiredItem = GREENHOUSE_UPGRADES.find((candidate) => candidate.effect === required);
    return !requiredItem || this.isUpgradeOwned(requiredItem);
  }

  /** Valor, estado e texto de cada indicador "vivo" de um canteiro. */
  metricFor(name, bed) {
    const gh = this.gh;
    const flower = GREENHOUSE_FLOWERS[bed?.flowerId];
    switch (name) {
      case 'progress': {
        const percent = (bed?.growthProgress || 0) * 100;
        return { pct: percent, text: `${Math.round(percent)}%` };
      }
      case 'water':
        return { pct: bed.water, text: `${Math.round(bed.water)}% · ${bed.water < 40 ? 'água baixa' : 'água suficiente'}`, low: bed.water < 40 };
      case 'quality': {
        if (!flower) return null;
        const forecast = getGreenhouseQuality(bed, gh);
        return { pct: forecast.score, text: `${forecast.score}% · ${qualityLabel(forecast.quality)}`, tone: forecast.quality };
      }
      case 'speed': {
        if (!flower) return null;
        const speed = growthSpeed(bed, flower, gh.zones[0].climate);
        return { text: bed.wilted ? 'Crescimento parado' : `Ritmo ${Math.round(speed * 100)}%`, tone: bed.wilted ? 'bad' : speed >= 1 ? 'good' : speed >= 0.5 ? 'warn' : 'bad' };
      }
      case 'eta': {
        if (!flower) return null;
        if (bed.wilted) return { text: 'Em pausa até recuperar' };
        if (bed.growthProgress >= 1) return { text: 'Pronta para colher' };
        const speed = growthSpeed(bed, flower, gh.zones[0].climate);
        if (speed < 0.05) return { text: 'Sem progresso nestas condições' };
        return { text: `Faltam cerca de ${formatDuration(flower.timeBaseSeconds * (1 - bed.growthProgress) / speed)}` };
      }
      case 'status': {
        if (!flower) return { text: 'Livre' };
        if (bed.wilted) return { text: 'Murcha · precisa de cuidados' };
        if (bed.growthProgress >= 1) return { text: `Pronta · ${qualityLabel(getGreenhouseQuality(bed, gh).quality)}` };
        return { text: `A crescer · ${Math.round(bed.growthProgress * 100)}%` };
      }
      case 'pest': {
        if (!bed.pest) return { pct: 0, text: 'Nenhuma' };
        return { pct: bed.pest.severity, text: `${pestLabel(bed.pest.type)} · ${Math.round(bed.pest.severity)}%`, low: bed.pest.severity >= 60 };
      }
      default:
        return null;
    }
  }

  liveText(tag, metric, bed, className = '') {
    const info = this.metricFor(metric, bed);
    return `<${tag}${className ? ` class="${className}"` : ''} data-live="text" data-metric="${metric}" data-bed-id="${bed.id}">${escapeHtml(info?.text || '')}</${tag}>`;
  }

  /* ----------------------- Canteiros (início) ----------------------- */

  renderHome() {
    const gh = this.gh;
    const ready = gh.beds.filter((bed) => this.bedStage(bed) === 'ready').length;
    const free = gh.beds.filter((bed) => !bed.flowerId).length;
    const hasPlanted = gh.beds.some((bed) => bed.flowerId);
    const seedCount = gh.seeds[gh.selectedSeed] || 0;
    const canPlant = free > 0 && seedCount > 0 && this.isPlantable(gh.selectedSeed);
    const selected = GREENHOUSE_FLOWERS[gh.selectedSeed];

    const cards = gh.beds.map((bed) => {
      const flower = GREENHOUSE_FLOWERS[bed.flowerId];
      const stage = this.bedStage(bed);
      const marks = flower
        ? `<span class="gh-bed-marks">${bed.pest ? '<span title="Praga">🐛</span>' : ''}${bed.fertilizerBoost ? '<span title="Adubado">🌿</span>' : ''}${bed.water < 25 ? '<span title="Pouca água">💧</span>' : ''}</span>`
        : '';
      return `<button type="button" class="gh-bed-card is-${stage}" data-action="select-bed" data-bed-id="${bed.id}">
        <span class="gh-bed-top"><span class="gh-bed-number">Canteiro ${bed.id + 1}</span>${marks}</span>
        <strong>${flower ? escapeHtml(flower.name) : 'Livre'}</strong>
        ${this.liveText('span', 'status', bed, 'gh-bed-status')}
        ${flower ? meter(bed.growthProgress * 100, 'Progresso de crescimento', { metric: 'progress', bedId: bed.id }) : '<span class="gh-bed-empty-hint">Toca para plantar</span>'}
      </button>`;
    }).join('');

    return `<section class="gh-section">
      <div class="gh-section-heading"><h2>Canteiros</h2>
        <span class="gh-hint">${ready ? `${ready} pronta(s) para colher` : hasPlanted ? 'A cultivar' : 'Todos livres'}</span></div>
      <div class="gh-quick-actions">
        ${button('harvest-all', `Colher${ready ? ` (${ready})` : ''}`, { disabled: ready === 0 })}
        ${button('plant-free', `Plantar${free ? ` (${free} livres)` : ''}`, { disabled: !canPlant, variant: 'secondary' })}
        ${button('water-all', 'Regar tudo', { disabled: !hasPlanted || this.hoseCooldown() > 0, variant: 'secondary', attrs: 'data-live="hose"' })}
      </div>
      <div class="gh-bed-grid">${cards}</div>
      <div class="gh-seed-line">
        <span>Semente escolhida: <strong>${escapeHtml(selected?.name || 'nenhuma')}</strong> × ${seedCount}</span>
        ${button('open-seeds', 'Trocar', { variant: 'ghost' })}
      </div>
      <p class="gh-hint">Também podes tocar num canteiro no mapa. A porta em baixo permite sair.</p>
    </section>`;
  }

  /* ------------------ Canteiro: detalhe e cuidados ------------------ */

  renderBedNav(bed) {
    const total = this.gh.beds.length;
    return `<div class="gh-bed-nav">
      ${button('panel', '← Canteiros', { attrs: 'data-panel="home"', variant: 'ghost' })}
      <div class="gh-bed-switch" aria-label="Mudar de canteiro">
        <button type="button" data-action="select-bed" data-bed-id="prev" aria-label="Canteiro anterior">‹</button>
        <span>Canteiro ${bed.id + 1} de ${total}</span>
        <button type="button" data-action="select-bed" data-bed-id="next" aria-label="Canteiro seguinte">›</button>
      </div>
    </div>`;
  }

  renderBed() {
    const gh = this.gh;
    const bed = gh.beds.find(({ id }) => id === this.selectedBedId);
    if (!bed) {
      this.panel = 'home';
      return this.renderHome();
    }
    const flower = GREENHOUSE_FLOWERS[bed.flowerId];
    if (!flower) return `<section class="gh-section gh-bed-detail">${this.renderBedNav(bed)}${this.renderEmptyBed(bed)}</section>`;

    const stage = this.bedStage(bed);
    const stageChip = stage === 'ready' ? chip('Pronta', 'good') : stage === 'wilted' ? chip('Murcha', 'bad') : chip('A crescer', 'info');
    const bedAttr = `data-bed-id="${bed.id}"`;

    const primary = stage === 'ready'
      ? `<div class="gh-callout is-good"><strong>Pronta para colher</strong><span>Colher agora garante a qualidade atual.</span>${button('harvest', 'Colher flor', { attrs: bedAttr })}</div>`
      : stage === 'wilted'
        ? `<div class="gh-callout is-bad"><strong>A planta está a murchar</strong><span>Rega e corrige o clima depressa, ou perdes a planta.</span>
            <div class="gh-action-row">${button('water', 'Regar para recuperar', { attrs: bedAttr, disabled: bed.water >= 100 })}${button('panel', 'Abrir Clima', { attrs: 'data-panel="climate"', variant: 'secondary' })}</div></div>`
        : '';

    const conditions = AXES.map((axis) => {
      const status = axisStatus(axis, gh.zones[0].climate[axis.key], flower);
      return `<div class="gh-cond is-${status.tone}" data-live="cond" data-axis="${axis.key}" data-flower-id="${flower.id}">
        <span class="gh-cond-label">${axis.icon} ${axis.label}</span>
        <span class="gh-cond-value"><strong>${Math.round(gh.zones[0].climate[axis.key])}${axis.unit}</strong><small>ideal ${status.range[0]}–${status.range[1]}${axis.unit}</small></span>
        <span class="gh-chip is-${status.tone}">${status.label}</span>
        <small class="gh-cond-hint">${status.direction === 'ok' ? '' : AXIS_HINTS[axis.key][status.direction]}</small>
      </div>`;
    }).join('');

    const previewTitle = stage === 'ready' ? 'Qualidade ao colher' : 'Qualidade prevista';
    const pest = bed.pest
      ? `${this.liveText('strong', 'pest', bed)}${meter(bed.pest.severity, 'Gravidade da praga', { metric: 'pest', bedId: bed.id })}
         ${button('treat-pest', 'Tratar praga', { attrs: bedAttr, disabled: gh.supplies.treatment < 1, variant: 'secondary' })}
         ${gh.supplies.treatment < 1 ? '<small class="gh-hint">Sem tratamento: compra em Sementes.</small>' : ''}`
      : '<strong>Nenhuma</strong><small class="gh-hint">Mantém a humidade e a ventilação equilibradas.</small>';
    const fertilizer = bed.fertilizerBoost
      ? '<strong>Aplicado</strong><small class="gh-hint">+15% de crescimento e +8 de qualidade.</small>'
      : `<strong>Não aplicado</strong>${button('fertilize', `Aplicar adubo (${gh.supplies.fertilizer})`, { attrs: bedAttr, disabled: gh.supplies.fertilizer < 1 || stage === 'wilted', variant: 'secondary' })}`;

    return `<section class="gh-section gh-bed-detail">
      ${this.renderBedNav(bed)}
      <div class="gh-bed-hero">${flowerMark(flower)}<div><h2>${escapeHtml(flower.name)}</h2><small>Ciclo de ${flower.timeMinutes} min · rende ${flower.yield} flor(es)</small></div>${stageChip}</div>
      ${primary}
      <div class="gh-card gh-progress">
        <div class="gh-row"><span>Crescimento</span>${this.liveText('strong', 'progress', bed)}</div>
        ${meter(bed.growthProgress * 100, 'Crescimento', { metric: 'progress', bedId: bed.id })}
        <div class="gh-row">${this.liveText('small', 'eta', bed)}${this.liveText('small', 'speed', bed, 'gh-speed')}</div>
      </div>
      <div class="gh-conditions" aria-label="Condições de cultivo">${conditions}</div>
      <div class="gh-care-grid">
        <div class="gh-card"><span class="gh-label">Água</span>${this.liveText('strong', 'water', bed)}${meter(bed.water, 'Água do canteiro', { metric: 'water', bedId: bed.id })}
          ${stage === 'wilted' ? '' : button('water', 'Regar', { attrs: bedAttr, disabled: bed.water >= 100, variant: 'secondary' })}</div>
        <div class="gh-card"><span class="gh-label">${previewTitle}</span>${this.liveText('strong', 'quality', bed)}${meter(0, previewTitle, { metric: 'quality', bedId: bed.id })}</div>
        <div class="gh-card"><span class="gh-label">Adubo</span>${fertilizer}</div>
        <div class="gh-card"><span class="gh-label">Pragas</span>${pest}</div>
      </div>
      <div class="gh-action-row gh-danger-row">${button('uproot', 'Arrancar planta', { attrs: bedAttr, variant: 'danger', confirm: `uproot-${bed.id}` })}<small class="gh-hint">A semente não é devolvida.</small></div>
    </section>`;
  }

  renderEmptyBed(bed) {
    const gh = this.gh;
    const owned = GREENHOUSE_FLOWER_ORDER.filter((id) => (gh.seeds[id] || 0) > 0 && this.isPlantable(id));
    const selected = GREENHOUSE_FLOWERS[gh.selectedSeed];
    const canPlant = selected && (gh.seeds[gh.selectedSeed] || 0) > 0 && this.isPlantable(gh.selectedSeed);
    const options = owned.map((id) => {
      const flower = GREENHOUSE_FLOWERS[id];
      return `<button type="button" class="gh-seed-option${id === gh.selectedSeed ? ' is-selected' : ''}" data-action="select-seed" data-flower-id="${id}" aria-pressed="${id === gh.selectedSeed}">
        ${flowerMark(flower)}<span><strong>${escapeHtml(flower.name)}</strong><small>${gh.seeds[id]} semente(s)</small></span></button>`;
    }).join('');
    const compat = selected && canPlant
      ? `<div class="gh-card"><span class="gh-label">Clima atual para ${escapeHtml(selected.name)}</span>
          <div class="gh-compat">${AXES.map((axis) => this.compatChip(axis, selected)).join('')}</div>
          <div class="gh-tags">${rangePills(selected)}</div></div>`
      : '';
    return `<div class="gh-bed-hero"><span class="gh-flower-mark is-empty" aria-hidden="true">＋</span><div><h2>Canteiro livre</h2><small>Escolhe uma semente para plantar</small></div></div>
      ${owned.length
        ? `<div class="gh-seed-options" role="group" aria-label="Sementes disponíveis">${options}</div>`
        : `<div class="gh-callout"><strong>Sem sementes</strong><span>Compra sementes para voltar a plantar.</span>${button('open-seeds', 'Ir para Sementes', { variant: 'secondary' })}</div>`}
      ${compat}
      <div class="gh-action-row">${button('plant', 'Plantar semente', { attrs: `data-bed-id="${bed.id}"`, disabled: !canPlant })}</div>`;
  }

  compatChip(axis, flower) {
    const status = axisStatus(axis, this.gh.zones[0].climate[axis.key], flower);
    const arrow = status.direction === 'low' ? '↓' : status.direction === 'high' ? '↑' : '✓';
    return `<span class="gh-chip is-${status.tone}" data-live="compat" data-axis="${axis.key}" data-flower-id="${flower.id}" title="${axis.label}: ${status.label}">${axis.icon} ${arrow}</span>`;
  }

  /* ----------------------------- Clima ------------------------------ */

  renderClimate() {
    const gh = this.gh;
    const zone = gh.zones[0];
    const target = this.getClimateTarget();
    const plantedIds = [...new Set(gh.beds.filter((bed) => bed.flowerId).map((bed) => bed.flowerId))];
    const recipe = findClimateRecipe(gh, target.id);
    const discovered = gh.diary.flowers[target.id]?.suggestedClimate === true;
    const power = ACTUATORS.reduce((sum, actuator) => sum + zone.actuators[actuator.key] * actuator.watts, 0);

    const gauges = AXES.map((axis) => {
      const status = axisStatus(axis, zone.climate[axis.key], target);
      const idealStart = axisPosition(status.range[0], axis.domain);
      const idealEnd = axisPosition(status.range[1], axis.domain);
      return `<div class="gh-gauge" data-live="gauge" data-axis="${axis.key}">
        <div class="gh-gauge-head"><span>${axis.icon} ${axis.label}</span><strong class="gh-gauge-value"></strong><span class="gh-chip gh-gauge-state"></span></div>
        <div class="gh-gauge-track" role="progressbar" aria-label="${axis.label}" aria-valuemin="${axis.domain[0]}" aria-valuemax="${axis.domain[1]}" aria-valuenow="${zone.climate[axis.key]}">
          <span class="gh-gauge-ideal" style="left:${idealStart}%;width:${idealEnd - idealStart}%"></span>
          <span class="gh-gauge-marker"></span>
        </div>
        <div class="gh-gauge-foot"><small>Ideal: ${status.range[0]}–${status.range[1]}${axis.unit}</small><small class="gh-gauge-eq"></small><small class="gh-gauge-trend" aria-label="Tendência"></small></div>
      </div>`;
    }).join('');

    const actuatorCards = ACTUATORS.map((actuator) => {
      const level = zone.actuators[actuator.key];
      const maximum = getActuatorMax(gh, actuator.key);
      const capacity = GREENHOUSE_CLIMATE.actuators[actuator.key].upgradedMax;
      const locked = zone.auto && AUTO_MANAGED.includes(actuator.key);
      const pips = Array.from({ length: capacity }, (_, index) => `<span class="gh-pip${index < level ? ' is-on' : ''}${index >= maximum ? ' is-locked' : ''}"></span>`).join('');
      return `<div class="gh-actuator${locked ? ' is-auto' : ''}">
        <div class="gh-actuator-head"><span>${actuator.icon} ${actuator.label}</span>${locked ? chip('Auto', 'info') : ''}</div>
        <div class="gh-actuator-controls">
          <button type="button" data-action="actuator-step" data-actuator="${actuator.key}" data-delta="-1" aria-label="Diminuir ${actuator.label}"${level <= 0 || locked ? ' disabled' : ''}>−</button>
          <span class="gh-pips" role="img" aria-label="Nível ${level} de ${maximum}">${pips}</span>
          <button type="button" data-action="actuator-step" data-actuator="${actuator.key}" data-delta="1" aria-label="Aumentar ${actuator.label}"${level >= maximum || locked ? ' disabled' : ''}>+</button>
        </div>
        <small>${actuator.effect}</small>
      </div>`;
    }).join('');

    const compatibility = plantedIds.length > 1
      ? `<div class="gh-card"><span class="gh-label">Plantas neste clima</span>${plantedIds.map((id) => {
        const flower = GREENHOUSE_FLOWERS[id];
        return `<div class="gh-compat-row"><span>${escapeHtml(flower.name)}</span><span class="gh-compat">${AXES.map((axis) => this.compatChip(axis, flower)).join('')}</span></div>`;
      }).join('')}<small class="gh-hint">O alvo do clima e do termóstato segue a primeira flor plantada.</small></div>`
      : '';

    let recipeBlock;
    if (!discovered) {
      recipeBlock = '<p class="gh-hint">A receita de clima desbloqueia depois de uma colheita de qualidade Boa ou superior desta flor.</p>';
    } else if (!recipe) {
      recipeBlock = '<p class="gh-hint">Ainda não tens melhorias suficientes para uma receita viável desta flor.</p>';
    } else {
      const summary = ACTUATORS.filter((actuator) => recipe.actuators[actuator.key] > 0)
        .map((actuator) => `${actuator.icon} ${recipe.actuators[actuator.key]}`).join('  ') || 'Tudo desligado';
      recipeBlock = `<div class="gh-recipe"><div><strong>Receita para ${escapeHtml(target.name)}</strong><small>${summary} · ${recipe.power} W</small></div>
        ${button('apply-recipe', 'Aplicar', { attrs: `data-flower-id="${target.id}"`, variant: 'secondary' })}</div>`;
    }

    return `<section class="gh-section">
      <div class="gh-section-heading"><h2>Clima</h2>
        ${button('toggle-auto', zone.auto ? 'Desativar automático' : 'Ativar termóstato', { disabled: !gh.upgrades.thermostat, variant: zone.auto ? 'primary' : 'secondary' })}</div>
      <p class="gh-hint">Alvo: <strong>${escapeHtml(target.name)}</strong>${plantedIds.length ? ' (em cultivo)' : ' (semente escolhida)'}. ${gh.upgrades.thermostat
        ? (zone.auto ? 'O termóstato está a ajustar aquecimento, ventilação, nebulização e luz.' : 'O termóstato está disponível: ativa-o para automatizar.')
        : 'O termóstato desbloqueia em Melhorias; até lá, ajusta à mão.'}</p>
      <div class="gh-gauges">${gauges}</div>
      ${compatibility}
      <div class="gh-actuator-grid">${actuatorCards}</div>
      ${recipeBlock}
      <div class="gh-action-row">${button('water-all', 'Regar tudo', { disabled: !gh.beds.some((bed) => bed.flowerId) || this.hoseCooldown() > 0, variant: 'secondary', attrs: 'data-live="hose"' })}</div>
      <p class="gh-hint">Consumo: ${power} W. A temperatura e a humidade mudam de forma gradual após cada ajuste.</p>
    </section>`;
  }

  /* ----------------------- Sementes e consumíveis -------------------- */

  renderSeeds() {
    const gh = this.gh;
    const coins = this.gameState.coins;
    const tiers = [1, 2, 3];
    const groups = tiers.map((tier) => {
      const required = GREENHOUSE_TIER_UNLOCKS[tier];
      const unlocked = gh.reputation >= required;
      const cards = GREENHOUSE_FLOWER_ORDER
        .filter((id) => GREENHOUSE_FLOWERS[id].tier === tier && !GREENHOUSE_TIER4_IDS.includes(id))
        .map((id) => {
          const flower = GREENHOUSE_FLOWERS[id];
          const selected = gh.selectedSeed === id;
          const low = this.unitValue(id, 'comum');
          const high = this.unitValue(id, 'perfeita');
          if (!unlocked) {
            return `<article class="gh-item-card is-locked">
              <div class="gh-item-head">${flowerMark(flower)}<div><strong>${escapeHtml(flower.name)}</strong><small>Bloqueada</small></div></div>
              <span class="gh-lock-label">Desbloqueia na reputação ${required}</span></article>`;
          }
          return `<article class="gh-item-card${selected ? ' is-selected' : ''}">
            <div class="gh-item-head">${flowerMark(flower)}<div><strong>${escapeHtml(flower.name)}</strong>
              <small>Ciclo ${flower.timeMinutes} min · ×${flower.yield} · tens ${gh.seeds[id] || 0}</small></div></div>
            <div class="gh-tags">${rangePills(flower)}</div>
            <small class="gh-hint">Venda: ${formatNumber(low)}–${formatNumber(high)} moedas por flor, conforme a qualidade.</small>
            <div class="gh-action-row">
              ${button('select-seed', selected ? 'Selecionada' : 'Selecionar', { attrs: `data-flower-id="${id}"`, disabled: selected, variant: 'secondary' })}
              ${button('buy-seed', `Comprar · ${formatNumber(flower.seedPrice)}`, { attrs: `data-flower-id="${id}"`, disabled: coins < flower.seedPrice })}
            </div></article>`;
        }).join('');
      return `<div class="gh-group"><h3>Nível ${tier}${unlocked ? '' : ` · reputação ${required}`}</h3><div class="gh-item-grid">${cards}</div></div>`;
    }).join('');

    const supplies = Object.entries(GREENHOUSE_SUPPLY_PRICES).map(([id, cost]) => {
      const fertilizer = id === 'fertilizer';
      return `<article class="gh-item-card">
        <div class="gh-item-head"><span class="gh-flower-mark" aria-hidden="true">${fertilizer ? '🌿' : '🧴'}</span><div><strong>${fertilizer ? 'Adubo' : 'Tratamento biológico'}</strong><small>Em stock: ${gh.supplies[id]}</small></div></div>
        <small class="gh-hint">${fertilizer ? '+15% de crescimento e +8 de qualidade num canteiro.' : 'Elimina uma praga; fica uma pequena penalização de qualidade.'}</small>
        ${button('buy-supply', `Comprar · ${formatNumber(cost)}`, { attrs: `data-supply="${id}"`, disabled: coins < cost })}
      </article>`;
    }).join('');

    return `<section class="gh-section">
      <div class="gh-section-heading"><h2>Sementes</h2><span class="gh-hint">EM BREVE.</span></div>
      ${groups}
      <div class="gh-group"><h3>Cuidados</h3><div class="gh-item-grid">${supplies}</div></div>
      <p class="gh-hint">Sementes raras de nível 4 compram-se no importador, em Armazém › Mercado.</p>
    </section>`;
  }

  /* ----------------------- Armazém e mercado ------------------------- */

  renderStock() {
    const gh = this.gh;
    const body = this.stockView === 'market' ? this.renderMarket() : this.renderWarehouse();
    const segment = (id, label) => `<button type="button" role="tab" class="gh-segment${this.stockView === id ? ' is-active' : ''}" data-action="stock-view" data-view="${id}" aria-selected="${this.stockView === id}">${label}</button>`;
    return `<section class="gh-section">
      <div class="gh-section-heading"><h2>Armazém e mercado</h2>
        <div class="gh-segmented" role="tablist" aria-label="Vista">${segment('stock', 'Armazém')}${segment('market', 'Mercado')}</div></div>
      ${body}
      ${gh.market.themeId === GREENHOUSE_MARKET.seasonalTheme ? '<p class="gh-hint">Tema Natal Nevado ativo: Estrela-de-Natal, Amarílis e Rosa-Cristal valem mais.</p>' : ''}
    </section>`;
  }

  renderWarehouse() {
    const gh = this.gh;
    let totalValue = 0;
    let totalUnits = 0;
    const records = GREENHOUSE_FLOWER_ORDER.map((id) => {
      const flower = GREENHOUSE_FLOWERS[id];
      const total = this.stockTotal(id);
      if (!total) return '';
      const needed = this.neededByOrders(id);
      const rows = GREENHOUSE_QUALITY_ORDER.filter((quality) => gh.stock[id][quality] > 0).map((quality) => {
        const quantity = gh.stock[id][quality];
        const unit = this.unitValue(id, quality);
        totalValue += unit * quantity;
        totalUnits += quantity;
        return `<div class="gh-stock-row">
          <span class="gh-stock-quality">${qualityLabel(quality)} × ${quantity}</span>
          <span class="gh-stock-price">${formatNumber(unit)} moedas/un.</span>
          ${button('sell', 'Vender 1', { attrs: `data-flower-id="${id}" data-quality="${quality}" data-quantity="1"`, variant: 'secondary' })}
          ${button('sell', 'Vender tudo', { attrs: `data-flower-id="${id}" data-quality="${quality}" data-quantity="${quantity}"`, variant: 'secondary' })}
        </div>`;
      }).join('');
      return `<article class="gh-stock-card">
        <div class="gh-stock-head">${flowerMark(flower)}<div><strong>${escapeHtml(flower.name)}</strong><small>${total} unidade(s)${needed ? ` · encomendas pedem ${needed}` : ''}</small></div>
          ${total > 1 ? button('sell-flower', 'Vender todas', { attrs: `data-flower-id="${id}"`, variant: 'ghost' }) : ''}</div>
        ${rows}</article>`;
    }).join('');

    return `${records
      ? `<div class="gh-summary"><span>${totalUnits} flor(es) no armazém</span><strong>≈ ${formatNumber(totalValue)} moedas</strong></div>${records}`
      : '<p class="gh-empty">Ainda não há flores no armazém. Colhe uma planta madura para começar.</p>'}
      <p class="gh-hint">As moedas entram no saldo normal do jogo. Cada venda baixa um pouco a procura dessa flor.</p>`;
  }

  renderMarket() {
    const gh = this.gh;
    const coins = this.gameState.coins;
    const seasonal = gh.market.themeId === GREENHOUSE_MARKET.seasonalTheme;
    const rows = GREENHOUSE_FLOWER_ORDER
      .filter((id) => gh.reputation >= GREENHOUSE_TIER_UNLOCKS[GREENHOUSE_FLOWERS[id].tier])
      .map((id) => {
        const flower = GREENHOUSE_FLOWERS[id];
        const demand = gh.market.demand[id];
        const previous = gh.market.previousDemand[id];
        const arrow = demand > previous + 0.005 ? '↑' : demand < previous - 0.005 ? '↓' : '→';
        const tone = demand >= 1.1 ? 'good' : demand <= 0.85 ? 'bad' : 'neutral';
        const bonus = seasonal && GREENHOUSE_MARKET.seasonalFlowerIds.includes(id) ? chip('Sazonal', 'info') : '';
        return `<div class="gh-market-row">${flowerMark(flower)}
          <div><strong>${escapeHtml(flower.name)}</strong><small>${formatNumber(this.unitValue(id, 'boa'))} moedas (qualidade Boa)</small></div>
          <span class="gh-market-demand">${bonus}${chip(`${arrow} ${Math.round(demand * 100)}%`, tone)}</span></div>`;
      }).join('');

    const importers = GREENHOUSE_TIER4_IDS.map((id) => {
      const flower = GREENHOUSE_FLOWERS[id];
      const cost = flower.seedPrice * 2;
      const unlocked = gh.reputation >= 8;
      const themeAvailable = !flower.themeUnlock || gh.market.themeId === flower.themeUnlock;
      const cooling = gh.market.importerCooldown > 0;
      return `<article class="gh-item-card">
        <div class="gh-item-head">${flowerMark(flower)}<div><strong>${escapeHtml(flower.name)}</strong><small>Sementes em stock: ${gh.seeds[id] || 0}</small></div></div>
        <div class="gh-tags">${rangePills(flower)}</div>
        ${flower.themeUnlock ? '<small class="gh-hint">Requer o tema Natal Nevado.</small>' : ''}
        ${unlocked
          ? `${button('buy-seed', `Importar · ${formatNumber(cost)}`, { attrs: `data-flower-id="${id}"`, disabled: coins < cost || cooling || !themeAvailable })}
             ${cooling ? '<small class="gh-hint" data-live="importer-cd"></small>' : ''}`
          : '<span class="gh-lock-label">Disponível na reputação 8</span>'}
      </article>`;
    }).join('');

    return `<div class="gh-summary"><span>Procura atualizada a cada ${Math.round(GREENHOUSE_MARKET.updateSeconds / 60)} min</span><strong data-live="market-timer"></strong></div>
      <div class="gh-market-list">${rows}</div>
      <div class="gh-group"><h3>Importador de sementes raras</h3><div class="gh-item-grid">${importers}</div></div>`;
  }

  /* ---------------------------- Encomendas --------------------------- */

  renderOrders() {
    const gh = this.gh;
    const decorated = gh.market.orders.map((order) => ({ order, lines: this.orderLines(order) }))
      .sort((a, b) => Number(b.lines.every((line) => line.ok)) - Number(a.lines.every((line) => line.ok)) || a.order.expiresAt - b.order.expiresAt);

    const cards = decorated.map(({ order, lines }) => {
      const canDeliver = lines.every((line) => line.ok);
      const items = lines.map(({ item, have, ok }) => {
        const flower = GREENHOUSE_FLOWERS[item.flowerId];
        return `<li class="${ok ? 'is-ok' : 'is-missing'}"><span aria-hidden="true">${ok ? '✓' : '✗'}</span>
          <span>${item.quantity} × ${escapeHtml(flower.name)} <small>mín. ${qualityLabel(item.minimumQuality)}</small></span>
          <small>${Math.min(have, item.quantity)}/${item.quantity}</small></li>`;
      }).join('');
      const reward = `+${formatNumber(order.reward)} moedas · ${order.xpReward} XP${order.rareSeedId ? ` · semente ${escapeHtml(GREENHOUSE_FLOWERS[order.rareSeedId].name)}` : ''}`;
      return `<article class="gh-order-card${order.secret ? ' is-secret' : ''}${canDeliver ? ' is-ready' : ''}">
        <div class="gh-order-heading"><strong>${order.secret ? '🎭' : '📦'} ${escapeHtml(order.customer)}</strong>
          <span class="gh-order-time" data-live="order-time" data-expires="${order.expiresAt}"></span></div>
        <ul class="gh-order-items">${items}</ul>
        <div class="gh-order-reward"><span>${reward}</span></div>
        ${button('deliver-order', 'Entregar encomenda', { attrs: `data-order-id="${escapeHtml(order.id)}"`, disabled: !canDeliver })}
      </article>`;
    }).join('');

    return `<section class="gh-section">
      <div class="gh-section-heading"><h2>Encomendas</h2><span class="gh-hint">${gh.market.orders.length}/3 ativas</span></div>
      ${gh.reputation < 2 ? '<p class="gh-empty">As primeiras encomendas chegam na reputação 2.</p>' : ''}
      ${cards || (gh.reputation >= 2 ? '<p class="gh-empty">Sem encomendas ativas. Novos clientes chegam em breve.</p>' : '')}
      <p class="gh-hint">Entregar usa as flores de menor qualidade que cumpram o mínimo pedido. Clientes secretos podem aparecer a partir da reputação 8.</p>
    </section>`;
  }

  /* ----------------------------- Melhorias --------------------------- */

  renderUpgrades() {
    const gh = this.gh;
    const coins = this.gameState.coins;
    const known = new Set();
    const renderCard = (item) => {
      known.add(item.id);
      const owned = this.isUpgradeOwned(item);
      const locked = gh.reputation < item.reputation;
      const prerequisiteMet = this.upgradePrereqMet(item);
      const missing = item.cost - coins;
      let action;
      if (owned) action = '<span class="gh-owned-label">✓ Instalada</span>';
      else if (locked) action = `<span class="gh-lock-label">Desbloqueia na reputação ${item.reputation}</span>`;
      else if (!prerequisiteMet) {
        const required = GREENHOUSE_UPGRADES.find((candidate) => candidate.effect === UPGRADE_PREREQ[item.effect]);
        action = `<span class="gh-lock-label">Requer ${escapeHtml(required?.name || 'o nível anterior')}</span>`;
      } else {
        action = `${button('buy-upgrade', `Instalar · ${formatNumber(item.cost)}`, { attrs: `data-upgrade-id="${item.id}"`, disabled: missing > 0 })}
          ${missing > 0 ? `<small class="gh-hint">Faltam ${formatNumber(missing)} moedas.</small>` : ''}`;
      }
      return `<article class="gh-item-card${owned ? ' is-owned' : ''}${locked ? ' is-locked' : ''}">
        <strong>${escapeHtml(item.name)}</strong>
        <small>${escapeHtml(UPGRADE_DESCRIPTIONS[item.effect] || '')}</small>
        ${action}</article>`;
    };
    const groups = UPGRADE_GROUPS.map((group) => {
      const items = group.ids.map((id) => GREENHOUSE_UPGRADES.find((item) => item.id === id)).filter(Boolean);
      return `<div class="gh-group"><h3>${group.title}</h3><div class="gh-item-grid">${items.map(renderCard).join('')}</div></div>`;
    }).join('');
    const others = GREENHOUSE_UPGRADES.filter((item) => !known.has(item.id));
    return `<section class="gh-section">
      <div class="gh-section-heading"><h2>Melhorias</h2><span class="gh-hint">${GREENHOUSE_UPGRADES.filter((item) => this.isUpgradeOwned(item)).length}/${GREENHOUSE_UPGRADES.length} instaladas</span></div>
      ${groups}
      ${others.length ? `<div class="gh-group"><h3>Outras</h3><div class="gh-item-grid">${others.map(renderCard).join('')}</div></div>` : ''}
    </section>`;
  }

  /* ------------------------------ Diário ----------------------------- */

  renderDiary() {
    const gh = this.gh;
    const discovered = GREENHOUSE_FLOWER_ORDER.filter((id) => gh.diary.flowers[id]);
    const records = GREENHOUSE_FLOWER_ORDER.map((id) => {
      const flower = GREENHOUSE_FLOWERS[id];
      const record = gh.diary.flowers[id];
      if (!record) {
        const unlocked = gh.reputation >= GREENHOUSE_TIER_UNLOCKS[flower.tier];
        return `<article class="gh-diary-flower is-unknown"><span class="gh-flower-mark is-empty" aria-hidden="true">?</span>
          <div><strong>Por descobrir</strong><small>${unlocked ? 'Colhe esta flor para a registar.' : `Reputação ${GREENHOUSE_TIER_UNLOCKS[flower.tier]}`}</small></div></article>`;
      }
      return `<article class="gh-diary-flower">${flowerMark(flower)}
        <div><strong>${escapeHtml(flower.name)}</strong>
          <small>${record.harvests} colheita(s) · melhor qualidade ${qualityLabel(record.bestQuality || 'comum')}</small>
          ${record.suggestedClimate ? `<div class="gh-tags">${rangePills(flower)}</div>` : '<small>Falta uma colheita Boa ou melhor para registar o clima ideal.</small>'}</div></article>`;
    }).join('');

    const events = gh.diary.events.slice().reverse().map((event) => (
      `<li><span>${escapeHtml(event.text)}</span><small>${formatAgo(gh.clockSeconds - event.at)}</small></li>`
    )).join('');

    const maxed = gh.reputation >= 10;
    const needed = GREENHOUSE_REPUTATION.xpToNextLevel(gh.reputation);
    return `<section class="gh-section">
      <div class="gh-section-heading"><h2>Diário</h2></div>
      <div class="gh-stat-grid">
        <div class="gh-card"><span class="gh-label">Colheitas</span><strong>${gh.diary.totalHarvests}</strong></div>
        <div class="gh-card"><span class="gh-label">Descobertas</span><strong>${discovered.length}/${GREENHOUSE_FLOWER_ORDER.length}</strong></div>
        <div class="gh-card"><span class="gh-label">Reputação</span><strong>${gh.reputation}</strong>
          ${maxed ? '<small class="gh-hint">Nível máximo</small>' : `${meter(gh.xp / needed * 100, 'Experiência')}<small class="gh-hint">${formatNumber(gh.xp)}/${needed} XP</small>`}</div>
      </div>
      <div class="gh-group"><h3>Flores</h3><div class="gh-diary-list">${records}</div></div>
      <div class="gh-group"><h3>Registo recente</h3><ol class="gh-event-list">${events || '<li><span>As tuas atividades aparecem aqui.</span></li>'}</ol></div>
      <div class="gh-action-row">${button('restart-tutorial', 'Rever primeiros passos', { variant: 'ghost' })}</div>
    </section>`;
  }

  /* ---------------- Atualizações em tempo real ---------------------- */

  patchLive() {
    if (!this.element) return;
    const gh = this.gh;
    const climate = gh.zones[0].climate;
    const nodes = this.element.querySelectorAll('#gh-panel-content [data-live]');
    for (const node of nodes) {
      switch (node.dataset.live) {
        case 'text': this.applyMetric(node, false); break;
        case 'bar': this.applyMetric(node, true); break;
        case 'hose': this.patchHose(node); break;
        case 'order-time': this.patchOrderTime(node); break;
        case 'market-timer': node.textContent = `próxima em ${formatDuration(gh.market.nextUpdateAt - gh.clockSeconds)}`; break;
        case 'importer-cd': node.textContent = `Próxima importação em ${formatDuration(gh.market.importerCooldown)}.`; break;
        case 'cond': this.patchCondition(node, climate); break;
        case 'compat': this.patchCompat(node, climate); break;
        case 'gauge': this.patchGauge(node, climate); break;
        default: break;
      }
    }
  }

  applyMetric(node, isBar) {
    const bed = this.gh.beds[Number(node.dataset.bedId)];
    if (!bed) return;
    const info = this.metricFor(node.dataset.metric, bed);
    if (!info) return;
    if (isBar) {
      const fill = node.firstElementChild;
      if (fill) fill.style.width = `${clampPercent(info.pct)}%`;
      node.setAttribute('aria-valuenow', String(Math.round(clampPercent(info.pct))));
      node.classList.toggle('is-low', info.low === true);
    } else if (node.textContent !== info.text) {
      node.textContent = info.text;
    }
    if (info.tone) node.dataset.tone = info.tone;
  }

  patchHose(node) {
    const cooldown = this.hoseCooldown();
    const hasPlanted = this.gh.beds.some((bed) => bed.flowerId);
    const label = cooldown > 0 ? `Mangueira · ${cooldown}s` : 'Regar tudo';
    if (node.textContent !== label) node.textContent = label;
    node.disabled = cooldown > 0 || !hasPlanted;
  }

  patchOrderTime(node) {
    const left = Number(node.dataset.expires) - this.gh.clockSeconds;
    node.textContent = left > 0 ? `${formatDuration(left)}` : 'Expirada';
    node.classList.toggle('is-urgent', left < 120);
  }

  patchCondition(node, climate) {
    const axis = AXES.find((candidate) => candidate.key === node.dataset.axis);
    const flower = GREENHOUSE_FLOWERS[node.dataset.flowerId];
    if (!axis || !flower) return;
    const status = axisStatus(axis, climate[axis.key], flower);
    node.className = `gh-cond is-${status.tone}`;
    const value = node.querySelector('.gh-cond-value strong');
    if (value) value.textContent = `${Math.round(climate[axis.key])}${axis.unit}`;
    const stateChip = node.querySelector('.gh-chip');
    if (stateChip) {
      stateChip.className = `gh-chip is-${status.tone}`;
      stateChip.textContent = status.label;
    }
    const hint = node.querySelector('.gh-cond-hint');
    if (hint) hint.textContent = status.direction === 'ok' ? '' : AXIS_HINTS[axis.key][status.direction];
  }

  patchCompat(node, climate) {
    const axis = AXES.find((candidate) => candidate.key === node.dataset.axis);
    const flower = GREENHOUSE_FLOWERS[node.dataset.flowerId];
    if (!axis || !flower) return;
    const status = axisStatus(axis, climate[axis.key], flower);
    const arrow = status.direction === 'low' ? '↓' : status.direction === 'high' ? '↑' : '✓';
    node.className = `gh-chip is-${status.tone}`;
    node.textContent = `${axis.icon} ${arrow}`;
  }

  patchGauge(node, climate) {
    const axis = AXES.find((candidate) => candidate.key === node.dataset.axis);
    if (!axis) return;
    const target = this.getClimateTarget();
    const value = climate[axis.key];
    const status = axisStatus(axis, value, target);
    const set = (selector, text) => {
      const element = node.querySelector(selector);
      if (element && element.textContent !== text) element.textContent = text;
    };
    set('.gh-gauge-value', `${Math.round(value)}${axis.unit}`);
    set('.gh-gauge-trend', this.trend[axis.key]);
    const stateChip = node.querySelector('.gh-gauge-state');
    if (stateChip) {
      stateChip.className = `gh-chip gh-gauge-state is-${status.tone}`;
      stateChip.textContent = status.label;
    }
    const marker = node.querySelector('.gh-gauge-marker');
    if (marker) marker.style.left = `${axisPosition(value, axis.domain)}%`;
    node.querySelector('.gh-gauge-track')?.setAttribute('aria-valuenow', String(value));
    if (axis.key === 'L') {
      set('.gh-gauge-eq', '');
    } else {
      const equilibrium = calculateClimateEquilibrium(this.gh.zones[0].actuators)[axis.key];
      set('.gh-gauge-eq', Math.abs(equilibrium - value) < 0.5 ? 'estável' : `a tender para ${Math.round(equilibrium)}${axis.unit}`);
    }
  }

  /* ---------------------- Eventos dos botões ------------------------- */

  consumeConfirm(target) {
    const key = target.dataset.confirm;
    if (this.pendingConfirm?.key === key && Date.now() < this.pendingConfirm.until) {
      this.pendingConfirm = null;
      clearTimeout(this.confirmTimer);
      return true;
    }
    this.pendingConfirm = { key, until: Date.now() + 3000 };
    target.dataset.label = target.innerHTML;
    target.innerHTML = 'Toca outra vez para confirmar';
    target.classList.add('is-confirm');
    clearTimeout(this.confirmTimer);
    this.confirmTimer = setTimeout(() => {
      this.pendingConfirm = null;
      if (target.isConnected) {
        target.innerHTML = target.dataset.label || target.innerHTML;
        target.classList.remove('is-confirm');
      }
    }, 3000);
    return false;
  }

  handleClick(event) {
    const target = event.target.closest('button');
    if (!target || !this.element.contains(target) || target.disabled) return;
    event.preventDefault();
    event.stopPropagation();
    const action = target.dataset.action;
    if (!action) return;
    if (target.dataset.confirm && !this.consumeConfirm(target)) return;

    const data = target.dataset;
    const perform = (payload) => this.scene.performAction(payload);

    switch (action) {
      case 'exit':
        this.scene.exit();
        break;
      case 'panel':
        this.setPanel(data.panel);
        break;
      case 'toggle-collapse':
        this.toggleCollapse();
        break;
      case 'stock-view':
        this.stockView = data.view === 'market' ? 'market' : 'stock';
        this.render();
        break;
      case 'select-bed': {
        const total = this.gh.beds.length;
        const current = this.selectedBedId ?? 0;
        const next = data.bedId === 'prev' ? (current + total - 1) % total
          : data.bedId === 'next' ? (current + 1) % total
            : Number(data.bedId);
        this.openBed(next);
        break;
      }
      case 'open-seeds':
        this.setPanel('seeds');
        break;
      case 'harvest-all':
        this.runOnBeds((bed) => this.bedStage(bed) === 'ready', 'harvest', 'Colheita feita em');
        break;
      case 'plant-free':
        this.plantFreeBeds();
        break;
      case 'actuator-step': {
        const zone = this.gh.zones[0];
        perform({ type: 'set-actuator', actuator: data.actuator, value: zone.actuators[data.actuator] + Number(data.delta) });
        break;
      }
      case 'toggle-auto':
      case 'water-all':
      case 'mark-tutorial-seen':
      case 'restart-tutorial':
        perform({ type: action });
        break;
      case 'apply-recipe':
        perform({ type: 'apply-recipe', flowerId: data.flowerId });
        break;
      case 'sell':
        perform({ type: 'sell', flowerId: data.flowerId, quality: data.quality, quantity: Number(data.quantity) });
        break;
      case 'sell-flower':
        this.sellAllOfFlower(data.flowerId);
        break;
      case 'deliver-order':
        perform({ type: 'deliver-order', orderId: data.orderId });
        break;
      case 'buy-seed':
        perform({ type: 'buy-seed', flowerId: data.flowerId });
        break;
      case 'buy-supply':
        perform({ type: 'buy-supply', supply: data.supply, quantity: 1 });
        break;
      case 'buy-upgrade':
        perform({ type: 'buy-upgrade', upgradeId: data.upgradeId });
        break;
      case 'select-seed':
        perform({ type: 'select-seed', flowerId: data.flowerId });
        break;
      default:
        if (BED_ACTIONS.has(action)) {
          const bedId = Number(data.bedId ?? this.selectedBedId);
          perform({ type: action, bedId });
        }
        break;
    }
  }

  /** Aplica uma ação a vários canteiros e mostra um único resumo. */
  runOnBeds(filter, type, summary) {
    const ids = this.gh.beds.filter(filter).map((bed) => bed.id);
    let done = 0;
    for (const bedId of ids) {
      if (this.scene.performAction({ type, bedId }).success) done++;
    }
    if (ids.length) this.showMessage(done ? `${summary} ${done} canteiro(s).` : 'Não foi possível concluir a ação.');
  }

  plantFreeBeds() {
    let planted = 0;
    for (const bed of this.gh.beds.filter((candidate) => !candidate.flowerId)) {
      if ((this.gh.seeds[this.gh.selectedSeed] || 0) < 1) break;
      if (this.scene.performAction({ type: 'plant', bedId: bed.id }).success) planted++;
      else break;
    }
    this.showMessage(planted ? `Plantaste ${planted} canteiro(s).` : 'Não foi possível plantar.');
  }

  sellAllOfFlower(flowerId) {
    let sold = 0;
    for (const quality of GREENHOUSE_QUALITY_ORDER) {
      const quantity = this.gh.stock[flowerId]?.[quality] || 0;
      if (quantity < 1) continue;
      if (this.scene.performAction({ type: 'sell', flowerId, quality, quantity }).success) sold += quantity;
    }
    if (sold) this.showMessage(`Vendeste ${sold} ${GREENHOUSE_FLOWERS[flowerId]?.name || 'flor(es)'}.`);
  }

  /* -------------------- Mensagens de feedback ------------------------ */

  inferTone(message) {
    if (/surgiu uma praga|a murchar|murchou|alastrou/i.test(message)) return 'alert';
    if (/^(n[ãa]o |stock |s[ãa]o necess|escolhe|saldo|a reputa|ainda |esta |este |a flor ainda|compra |a receita|a importa|o importador|semente desconhecida|a[çc][ãa]o|a mangueira|a rosa|melhoria desconhecida|consum[ií]vel)/i.test(message)
      || /n[ãa]o foi poss[ií]vel/i.test(message)) return 'warn';
    return 'good';
  }

  showMessage(message) {
    if (!this.element || !message || SILENT_MESSAGES.has(message)) return;
    const feedback = this.element.querySelector('#gh-feedback');
    if (!feedback) return;
    feedback.textContent = message;
    feedback.dataset.tone = this.inferTone(message);
    feedback.classList.add('is-visible');
    clearTimeout(this.feedbackTimer);
    this.feedbackTimer = setTimeout(() => feedback.classList.remove('is-visible'), 3200);
  }
}