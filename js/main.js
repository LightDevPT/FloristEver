// ========================================================
// FloristEver - Ciclo Principal do Jogo (main.js)
// Arquitetura Modular ES: Loop com Delta-Time, Câmara Suave,
// Iluminação Dinâmica Acolhedora e Controlo Unificado
// ========================================================

import { state } from './state.js';
import { getThemeUnlockLevel, themeManager, THEME_PREFERENCES } from './theme-manager.js';
import {
  getDayNightLighting,
  MAX_NIGHT_OVERLAY_ALPHA
} from './day-night.js';
import { soundManager } from './audio.js';
import { assetManager } from './assets.js';
import {
  BETA_STATUE_SCALE,
  betaStatueHitbox,
  drawBetaStatue
} from './statue-beta.js';
import { ParticleSystem, PALETTE, distance, clamp, lerp, getCanvasPixelRatio } from './utils.js';
import { Player } from './entities/player.js';
import { FieldManager } from './entities/field.js';
import { WorkerManager } from './entities/worker.js';
import { BouquetWorkerManager } from './entities/bouquet-worker.js';
import { CustomerManager } from './entities/customer.js';
import { HudManager } from './ui/hud.js';
import { ShopUi } from './ui/shop.js';
import { OptionalStoreUi } from './ui/optional-store.js';
import { BouquetUi } from './ui/bouquet.js';
import { TutorialManager } from './ui/tutorial.js';
import { GameTutorial } from './ui/game-tutorial.js';
import { CinematicManager } from './ui/cinematic-manager.js';
import { AccountUi } from './ui/account.js';
import { PlayerProfileUi } from './ui/player-profile.js';
import {
  applyLocalFullTestProfile,
  DeveloperToolsPanel,
  isLocalFullTestMode
} from './ui/developer-tools.js';
import { HudCustomizer } from './ui/hud-customizer.js';
import { mountSettingsPersonalization } from './ui/settings-personalization.js';
import {
  ONBOARDING_COMPLETED_KEY,
  TERMS_ACCEPTANCE_KEY,
  TERMS_VERSION,
  isTermsAcceptanceValid
} from './config/terms.js';
import { getIcon } from './icons.js';
import { FLOWERS_CONFIG, FLOWER_ORDER } from './config/flowers.js';
import { getShopExpansionVisualSize } from './config/upgrades.js';
import { getGardenPathSegments } from './garden-paths.js';
import { SceneManager, SCENE_STATES } from './subsolo/scene-manager.js';
import { SubsoloRenderer } from './subsolo/subsolo-renderer.js';
import { SubsoloUI } from './subsolo/subsolo-ui.js';
import { SecretCustomerManager } from './subsolo/secret-customer-manager.js';
import {
  SUBSOLO_CONCESSION_COST,
  SUBSOLO_ENABLED,
  SUBSOLO_UNLOCK_LEVEL
} from './subsolo/subsolo-config.js';
import { GAME_VERSION } from './config/game-version.js';
import { ACTIVE_CAMPAIGNS, TRUSTED_CAMPAIGN_KEYS } from './campaign-config.js';
import { CampaignEngine } from './campaign-engine.js';
import { ActivePlayTracker, PlayerDataStore } from './player-data-store.js';
import { GreenhouseScene } from './greenhouse.js';
import { GREENHOUSE_LOCATION } from './greenhouse-state.js';

const MOBILE_CONTROL_LAYOUTS = new Set(['left', 'right']);
const MOBILE_CONTROL_SIZES = new Set(['small', 'standard', 'large']);
const MOBILE_CONTROL_SIZE_SCALE = { small: 0.8, standard: 1, large: 1.2 };
const GRAPHICS_QUALITIES = new Set(['low', 'normal', 'ultra']);

const ROAD_DISTANCE = 20;
const ROAD_CORNER_RADIUS = 72;
const ROAD_TOP_RIGHT_CORNER_RADIUS = 48;
const CORRIDOR_OVERLAP = 8;
const ROAD_FENCE_GATE_HALF_WIDTH = 35;

function appendTermsInlineContent(parent, text) {
  const markdownPattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;

  for (const match of text.matchAll(markdownPattern)) {
    if (match.index > lastIndex) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }

    const token = match[0];
    const tagName = token.startsWith('**') ? 'strong' : token.startsWith('`') ? 'code' : 'em';
    const content = token.startsWith('**') ? token.slice(2, -2) : token.slice(1, -1);
    const element = document.createElement(tagName);
    element.textContent = content;
    parent.appendChild(element);
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parent.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

function renderTermsDocument(markdown, container) {
  container.replaceChildren();

  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^-{3,}$/.test(line)) continue;

    const heading = /^(#{1,2})\s+(.+)$/.exec(line);
    if (heading) {
      const isMainTitle = heading[1].length === 1;
      const element = document.createElement(isMainTitle ? 'h1' : 'h2');
      element.className = isMainTitle ? 'terms-document-title' : 'terms-section-title';
      appendTermsInlineContent(element, heading[2]);
      container.appendChild(element);
      continue;
    }

    const listItem = /^([a-z])\)\s+(.+)$/i.exec(line);
    if (listItem) {
      const element = document.createElement('p');
      element.className = 'terms-list-item';
      const marker = document.createElement('span');
      marker.className = 'terms-list-marker';
      marker.textContent = `${listItem[1]})`;
      element.append(marker, document.createTextNode(' '));
      appendTermsInlineContent(element, listItem[2]);
      container.appendChild(element);
      continue;
    }

    const quote = /^>\s?(.*)$/.exec(line);
    if (quote) {
      const element = document.createElement('blockquote');
      appendTermsInlineContent(element, quote[1]);
      container.appendChild(element);
      continue;
    }

    const paragraph = document.createElement('p');
    const clause = /^(\d+(?:\.\d+)*\.)\s+(.+)$/.exec(line);
    if (clause) {
      const number = document.createElement('span');
      number.className = 'terms-clause-number';
      number.textContent = clause[1];
      paragraph.append(number, document.createTextNode(' '));
      appendTermsInlineContent(paragraph, clause[2]);
    } else {
      appendTermsInlineContent(paragraph, line);
    }

    if (/^\*\*Versão\b/.test(line)) paragraph.className = 'terms-document-meta';
    if (/^©\s/.test(line)) paragraph.className = 'terms-document-copyright';
    container.appendChild(paragraph);
  }
}

class Game {
  constructor() {
    this.sessionTestMode = isLocalFullTestMode(window.location);
    state.sessionOnlyMode = this.sessionTestMode;
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');

    // Inicialização dos subsistemas
    this.state = state;
    this.particles = new ParticleSystem();
    this.player = new Player(350, 340);
    this.fieldManager = new FieldManager(state, soundManager, this.particles);
    this.workerManager = new WorkerManager(state, soundManager, this.particles);
    this.bouquetWorkerManager = new BouquetWorkerManager(state);
    this.customerManager = new CustomerManager(state, soundManager, this.particles);

    // Gestão de UI e Modais
    this.hud = new HudManager(state, soundManager);
    this.shopUi = new ShopUi(state, soundManager, this.hud);
    this.optionalStoreUi = new OptionalStoreUi(state, soundManager, this.hud);
    this.bouquetUi = new BouquetUi(state, soundManager, this.hud, this.particles);
    this.hud.onOpenFavoriteObjective = (objective) => {
      if (objective.type === 'collection') {
        this.bouquetUi.bookPageIndex = 1;
        this.bouquetUi.openBookModal();
        return;
      }
      this.shopUi.openChallenges();
    };
    this.developerTools = new DeveloperToolsPanel(state, this.hud, () => this.accountUi?.client.user, this);
    this.betaStatueClaimed = false;
    this.betaStatueDecoration = null;
    this.betaStatuePlacementPending = false;
    this.playerDataStore = new PlayerDataStore();
    this.campaignEngine = new CampaignEngine({
      store: this.playerDataStore,
      gameState: state,
      campaigns: ACTIVE_CAMPAIGNS,
      trustedKeys: TRUSTED_CAMPAIGN_KEYS
    });
    this.playerProfileUi = new PlayerProfileUi(
      this.playerDataStore,
      this.campaignEngine,
      state,
      this.hud,
      () => this.handleBetaStatueClaimed()
    );
    this.accountUi = new AccountUi(state, this.hud, {
      disableSync: this.sessionTestMode,
      accountDisabled: true,
      playerDataStore: this.playerDataStore,
      playerProfileUi: this.playerProfileUi,
      onBackupImported: () => this.refreshBetaProfileState(),
      onAccountChange: () => this.developerTools.refreshAccess()
    });
    this.onboardingAccountUi = new AccountUi(state, this.hud, {
      hostId: 'onboarding-account-panel',
      enableAutosync: false,
      enableBackup: false,
      accountDisabled: true,
      disableSync: this.sessionTestMode,
      onBeforeAuthenticate: () => this.acceptOnboardingTerms(),
      onAuthenticated: () => this.finishOnboarding()
    });
    this.tutorial = null;

    // Câmara suave
    this.camera = {
      x: 350,
      y: 280,
      targetX: 350,
      targetY: 280,
      zoom: 1.0
    };
    this.visibleWorldBounds = null;
    this.cachedPathPlots = null;
    this.cachedPathPlotCount = -1;
    this.cachedPathSegments = null;
    this.cachedPathSegmentsVersion = 0;
    this.cachedPathsCanvas = null;
    this.cachedPathsKey = null;
    this.cachedPathsBounds = null;
    this.cachedTreePlotSource = null;
    this.cachedTreePlotCount = -1;
    this.treesOverlappingPlots = new Set();

    // Dimensões do mapa do jogo
    this.mapBounds = {
      minX: 40,
      maxX: 2800,
      minY: 40,
      maxY: 1200
    };

    // Coordenadas da Loja e Balcão
    this.shopBuilding = { x: 80, y: 70, width: 200, height: 130 };
    this.counter = { x: 100, y: 170, width: 140, height: 36 };

    // Elementos vivos de ambientação (borboletas e abelhas)
    this.ambientCreatures = [
      { type: 'butterfly', x: 420, y: 200, baseX: 420, baseY: 200, phase: 0, color: PALETTE.peonyPink },
      { type: 'butterfly', x: 620, y: 350, baseX: 620, baseY: 350, phase: 2, color: PALETTE.lavender },
      { type: 'butterfly', x: 850, y: 220, baseX: 850, baseY: 220, phase: 4, color: PALETTE.sunYellow },
      { type: 'bee', x: 480, y: 230, baseX: 480, baseY: 230, phase: 1 },
      { type: 'bee', x: 700, y: 380, baseX: 700, baseY: 380, phase: 3 }
    ];

    // Árvores decorativas à volta da quinta
    this.trees = [
      { x: 50, y: 320 },
      { x: 50, y: 480 },
      { x: 60, y: 640 },
      { x: 330, y: 60 },
      { x: 660, y: 60 },
      { x: 980, y: 80 },
      { x: 1130, y: 90 },
      { x: 1060, y: 520 },
      { x: 1040, y: 740 },
      { x: 450, y: 800 },
      { x: 750, y: 810 }
    ];

    this.mapDecor = [
      { type: 'flowerBed', x: 210, y: 360, flowers: ['daisy', 'tulip', 'daisy'] },
      { type: 'flowerBed', x: 210, y: 465, flowers: ['sunflower', 'daisy', 'tulip'] },
      { type: 'flowerBed', x: 210, y: 570, flowers: ['tulip', 'daisy', 'daisy'] },
      { type: 'flowerBed', x: 62, y: 735, flowers: ['lavender', 'verbena', 'lavender'] },
      { type: 'bench', x: 130, y: 405 },
      { type: 'bench', x: 205, y: 660 },
      { type: 'sign', x: 210, y: 285, label: 'Jardim' },
      { type: 'sign', x: 145, y: 285, label: 'EM BREVE', direction: 'left' },
      { type: 'compost', x: 300, y: 300, label: 'Compostor' },
      { type: 'birdbath', x: 145, y: 735 },
      { type: 'stones', x: 70, y: 850, count: 5, spacing: 22 },
      { type: 'stones', x: 70, y: 920, count: 4, spacing: 24 },
      { type: 'stones', x: 70, y: 875, count: 5, spacing: 24 },
      { type: 'stones', x: 82, y: 685, count: 4, spacing: 22 },
      { type: 'stones', x: 70, y: 990, count: 6, spacing: 24 },
      { type: 'bench', x: 130, y: 525 },
      { type: 'bench', x: 140, y: 940 }
    ];
    this.mapDecor.forEach((decor, index) => {
      const position = this.state.gardenDecorations[index];
      if (position) {
        decor.x = position.x;
        decor.y = position.y;
      }
    });
    this.decorationMode = false;
    this.decorationDrag = null;
    this.collisionObstacles = null;
    this.collisionPlots = null;
    this.collisionPlotCount = -1;
    this.collisionShopExpansion = -1;
    this.collisionDecorSignature = '';
    this.cachedTerrainCanvas = null;
    this.cachedTerrainKey = '';

    // Tempo e ciclo dia/noite muito suave
    this.gameTime = 0;
    this.challengeRefreshTimer = 0;
    this.mapBoundsRefreshTimer = 0;
    this.indicatorRefreshTimer = 0;
    this.subsoloUpdateTimer = 0;
    this.lastMinimapDrawAt = 0;
    this.lastFrameTime = performance.now();
    this.lastAnimationFrameTime = this.lastFrameTime;
    this.renderAccumulatorMs = 0;
    this.simulationAccumulator = 0;
    this.audioUnlocked = false;
    this.stockCapacityNoticeShown = false;

    // Controlos Touch e Teclado
    this.activeKeys = new Set();
    this.touchJoystick = {
      active: false,
      startX: 0,
      startY: 0,
      currentX: 0,
      currentY: 0
    };
    this.mobileMoveControlScale = 1;

    this.init();
  }

  init() {
    window.__game = this;
    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());
    window.visualViewport?.addEventListener('resize', () => this.handleResize());

    // Carregar progresso guardado
    const loadResult = state.load();
    this.hasLoadedProgress = loadResult !== null;
    state.subscribe((event) => {
      if (event === 'state_loaded' || event === 'game_reset') {
        this.syncBetaStatueDecoration();
        this.updateBetaDecorationPanel();
      }
      if ([
        'state_loaded',
        'plot_unlocked',
        'optional_plot_purchased',
        'upgrade_bought',
        'garden_decoration_moved'
      ].includes(event)) {
        this.collisionObstacles = null;
        this.cachedPathPlots = null;
      }
    });
    if (this.sessionTestMode) {
      applyLocalFullTestProfile(state);
      this.hud.showToast(
        'Modo de teste completo ativo: terrenos, flores, melhorias e zonas desbloqueados. O progresso de teste não será guardado.',
        'check'
      );
    }
    if (state.saveBlocked) {
      this.hud.showToast(
        'O progresso não pôde ser carregado. As gravações e a sincronização foram bloqueadas para proteger o save.',
        'error'
      );
    }
    if (loadResult && loadResult.offlineGain > 0) {
      this.showOfflineModal(loadResult.offlineGain);
    }
    if (loadResult?.wagesPaid > 0) {
      this.hud.showToast(`Salários pagos durante a ausência: ${loadResult.wagesPaid} moedas`, 'coin');
    }

    this.hudCustomizer = new HudCustomizer(state);
    this.tutorial = new TutorialManager(state);
    this.gameTutorial = new GameTutorial(this.hud);
    this.cinematicManager = new CinematicManager(state, this);

    // Subsolo (v2.0.0)
    this.sceneManager = new SceneManager(this);
    this.greenhouse = new GreenhouseScene(this, state, soundManager);
    this.subsoloRenderer = new SubsoloRenderer(this, state.subsoloManager);
    this.subsoloUI = new SubsoloUI(this, state.subsoloManager);
    window.__floristSubsoloUI = this.subsoloUI;
    this.secretCustomerManager = new SecretCustomerManager(this, state.subsoloManager);

    this.sceneManager.onTransitionComplete = (newState) => {
      if (newState === SCENE_STATES.SUBSOLO) {
        this.subsoloUI.setSubsoloActive(true);
        if (this.player) {
          this.player.x = 180;
          this.player.y = 360;
          this.player.targetX = 180;
          this.player.targetY = 360;
          this.player.hasTarget = false;
        }
      } else if (newState === SCENE_STATES.SUPERFICIE) {
        this.subsoloUI.setSubsoloActive(false);
      }
    };

    state.subscribe((event, data) => {
      if (event === 'level_up' && data?.newLevel >= 33) {
        this.hud.showToast('Uma carta anónima chegou à floricultura... O Subsolo está disponível!', 'book');
      }
    });

    this.setupInputs();
    this.setupCompostModal();
    this.setupAudioVisibility();
    this.setupSettingsModal();
    this.setupGraphicsQuality();
    this.setupThemesModal();
    this.setupStartMenu();
    this.setupConnectionStatus();
    this.setupServiceWorkerUpdatePrompt();
    this.setupAutosave();
    this.ensurePlayerVisible();
    // Iniciar loop de jogo
    requestAnimationFrame((timestamp) => this.gameLoop(timestamp));
  }

  ensurePlayerVisible() {
    if (!Number.isFinite(this.player.x) || !Number.isFinite(this.player.y)) {
      this.player.x = 350;
      this.player.y = 340;
    }

    this.collisionObstacles = null;
    const collisionObstacles = this.getPlayerCollisionObstacles();
    if (!this.canPlayerOccupy(this.player.x, this.player.y, collisionObstacles)) {
      let freePosition = null;
      for (let radius = 8; radius <= 192 && !freePosition; radius += 8) {
        for (let direction = 0; direction < 32; direction++) {
          const angle = (direction / 32) * Math.PI * 2;
          const x = clamp(this.player.x + Math.cos(angle) * radius, this.mapBounds.minX, this.mapBounds.maxX);
          const y = clamp(this.player.y + Math.sin(angle) * radius, this.mapBounds.minY, this.mapBounds.maxY);
          if (this.canPlayerOccupy(x, y, collisionObstacles)) {
            freePosition = { x, y };
            break;
          }
        }
      }
      if (freePosition) {
        this.player.x = freePosition.x;
        this.player.y = freePosition.y;
      }
    }

    this.player.standUp();
    this.player.setInput(0, 0);
    this.player.targetX = this.player.x;
    this.player.targetY = this.player.y;
    this.player.hasTarget = false;
    this.camera.targetX = this.player.x;
    this.camera.targetY = this.player.y;
  }

  handleResize() {
    const width = document.documentElement.clientWidth || window.innerWidth;
    const height = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const maxPixelRatio = state.settings.graphicsQuality === 'low'
      ? 1.0
      : state.settings.graphicsQuality === 'normal'
      ? 1.25
      : 1.5;
    const requestedRatio = Math.min(window.devicePixelRatio || 1, maxPixelRatio);
    const pixelRatio = getCanvasPixelRatio(width, height, requestedRatio);
    const pixelWidth = Math.round(width * pixelRatio);
    const pixelHeight = Math.round(height * pixelRatio);
    this.canvas.width = pixelWidth;
    this.canvas.height = pixelHeight;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = state.settings.graphicsQuality === 'low' ? 'medium' : 'high';

    this.camera.zoom = Math.max(0.68, Math.min(1, width / 768, height / 640));
    this.applyMobileControlSettings();
  }

  applyMobileControlSettings() {
    const controls = document.getElementById('mobile-controls');
    const joystick = document.getElementById('virtual-joystick');
    const joystickKnob = document.getElementById('joystick-knob');
    const actionButton = document.getElementById('btn-mobile-action');
    if (!controls || !joystick || !joystickKnob || !actionButton) return;

    const settings = state.settings;
    const layout = MOBILE_CONTROL_LAYOUTS.has(settings.mobileControlLayout)
      ? settings.mobileControlLayout
      : 'left';
    const moveSize = MOBILE_CONTROL_SIZES.has(settings.mobileMoveControlSize)
      ? settings.mobileMoveControlSize
      : 'standard';
    const actionSize = MOBILE_CONTROL_SIZES.has(settings.mobileActionControlSize)
      ? settings.mobileActionControlSize
      : 'standard';
    settings.mobileControlLayout = layout;
    settings.mobileMoveControlSize = moveSize;
    settings.mobileActionControlSize = actionSize;
    controls.dataset.layout = layout;
    this.mobileMoveControlScale = MOBILE_CONTROL_SIZE_SCALE[moveSize];

    const applySize = (elements, scale) => {
      for (const element of elements) {
        element.style.removeProperty('width');
        element.style.removeProperty('height');
      }
      if (scale === 1 || getComputedStyle(controls).display === 'none') return;
      const [element, ...relatedElements] = elements;
      const baseWidth = Number.parseFloat(getComputedStyle(element).width);
      const baseHeight = Number.parseFloat(getComputedStyle(element).height);
      if (!Number.isFinite(baseWidth) || !Number.isFinite(baseHeight)) return;
      element.style.width = `${Math.max(44, baseWidth * scale)}px`;
      element.style.height = `${Math.max(44, baseHeight * scale)}px`;
      for (const relatedElement of relatedElements) {
        const width = Number.parseFloat(getComputedStyle(relatedElement).width);
        const height = Number.parseFloat(getComputedStyle(relatedElement).height);
        if (Number.isFinite(width) && Number.isFinite(height)) {
          relatedElement.style.width = `${Math.max(1, width * scale)}px`;
          relatedElement.style.height = `${Math.max(1, height * scale)}px`;
        }
      }
    };

    applySize([joystick, joystickKnob], MOBILE_CONTROL_SIZE_SCALE[moveSize]);
    applySize([actionButton], MOBILE_CONTROL_SIZE_SCALE[actionSize]);
  }

  unlockAudio() {
    if (!this.audioUnlocked) {
      this.audioUnlocked = true;
      soundManager.init();
      soundManager.setMusicVolume(state.settings.musicVolume);
      soundManager.setSfxVolume(state.settings.sfxVolume);
      if (!state.settings.musicMuted) {
        soundManager.startMusic();
      }
    }
  }

  setupAudioVisibility() {
    const updateVisibility = () => {
      soundManager.setPageVisible(
        document.visibilityState !== 'hidden' && document.hasFocus()
      );
    };

    document.addEventListener('visibilitychange', updateVisibility);
    window.addEventListener('blur', () => soundManager.setPageVisible(false));
    window.addEventListener('focus', updateVisibility);
    window.addEventListener('pagehide', () => soundManager.setPageVisible(false));
    window.addEventListener('pageshow', updateVisibility);
    updateVisibility();
  }

  setupInputs() {
    // Teclado (Desktop)
    window.addEventListener('keydown', (e) => {
      this.unlockAudio();
      if (this.hudCustomizer?.draft) return;
      if (this.gameTutorial?.isOpen()) return;
      if (this.subsoloUI?.tutorial?.isOpen()) return;
      if (this.cinematicManager?.isPlaying) {
        if (
          this.cinematicManager.overlay?.contains(e.target)
          && e.target instanceof HTMLButtonElement
        ) return;
        e.preventDefault();
        return;
      }
      if (e.target.matches('input, textarea, select, [contenteditable="true"]')) return;
      if (this.compostModal && !this.compostModal.classList.contains('hidden')) return;
      if (this.bouquetUi.modalBook && !this.bouquetUi.modalBook.classList.contains('hidden')) return;
      if (this.greenhouse?.isBlockingWorldInput()) {
        if (!this.greenhouse.isInside()) return;
        if (
          ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']
            .includes(e.code)
        ) {
          this.activeKeys.add(e.code);
          e.preventDefault();
        } else if (e.code === 'KeyE' || e.code === 'Space') {
          e.preventDefault();
          this.handleActionInteraction();
        }
        return;
      }
      this.activeKeys.add(e.code);

      if (e.code === 'KeyE' || e.code === 'Space') {
        this.handleActionInteraction();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (this.cinematicManager?.isPlaying) {
        if (
          this.cinematicManager.overlay?.contains(e.target)
          && e.target instanceof HTMLButtonElement
        ) return;
        e.preventDefault();
        return;
      }
      this.activeKeys.delete(e.code);
    });

    const hudMenuToggle = document.getElementById('btn-toggle-hud-menu');
    const hudMenuItems = document.getElementById('hud-menu-items');
    const setHudMenuOpen = (isOpen) => {
      if (!hudMenuToggle || !hudMenuItems) return;
      hudMenuItems.classList.toggle('is-open', isOpen);
      hudMenuToggle.setAttribute('aria-expanded', String(isOpen));
      hudMenuToggle.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu');
    };
    hudMenuToggle?.addEventListener('click', () => {
      this.unlockAudio();
      setHudMenuOpen(hudMenuToggle.getAttribute('aria-expanded') !== 'true');
    });
    hudMenuItems?.addEventListener('click', (event) => {
      if (event.target.closest('button')) setHudMenuOpen(false);
    });
    const decorationToggle = document.getElementById('btn-toggle-decoration-mode');
    this.betaDecorationPanel = document.getElementById('beta-statue-decoration-panel');
    this.betaDecorationPlaceButton = document.getElementById('btn-place-beta-statue');
    this.betaDecorationStatus = document.getElementById('beta-statue-decoration-status');
    const betaPreviewCanvas = document.getElementById('beta-statue-decoration-preview');
    const betaPreviewContext = betaPreviewCanvas?.getContext('2d');
    if (betaPreviewContext && betaPreviewCanvas) {
      drawBetaStatue(
        betaPreviewContext,
        betaPreviewCanvas.width / 2,
        betaPreviewCanvas.height - 8,
        { scale: 0.36, time: 0 }
      );
    }
    this.betaDecorationPlaceButton?.addEventListener('click', () => {
      if (!this.decorationMode || !this.betaStatueClaimed) return;
      this.betaStatuePlacementPending = true;
      this.updateBetaDecorationPanel();
    });
    decorationToggle?.addEventListener('click', () => {
      this.decorationMode = !this.decorationMode;
      if (!this.decorationMode) this.betaStatuePlacementPending = false;
      decorationToggle.setAttribute('aria-pressed', String(this.decorationMode));
      decorationToggle.setAttribute(
        'aria-label',
        this.decorationMode ? 'Desativar modo de decoração' : 'Ativar modo de decoração'
      );
      document.body.classList.toggle('garden-decoration-mode', this.decorationMode);
      this.updateBetaDecorationPanel();
      if (this.decorationMode) {
        document.getElementById('modal-settings')?.classList.add('hidden');
        document.getElementById('btn-open-settings')?.focus();
      }
      this.hud.showToast(
        this.decorationMode
          ? 'Modo de decoração ativo. Arrasta os canteiros, bancos, placas e elementos decorativos para os organizar.'
          : 'Modo de decoração desativado.',
        'sprout'
      );
      soundManager.playClick();
    });
    document.addEventListener('pointerdown', (event) => {
      if (!(event.target instanceof Element) || !event.target.closest('.hud-actions')) {
        setHudMenuOpen(false);
      }
    });
    window.addEventListener('keydown', (event) => {
      if (this.cinematicManager?.isPlaying) return;
      if (event.key === 'Escape') setHudMenuOpen(false);
    });

    // Clique com Rato no Canvas (Click-to-move e compra de parcelas)
    this.canvas.addEventListener('pointerdown', (e) => {
      this.unlockAudio();
      // Não move o jogador se clicar num botão de UI
      if (e.target !== this.canvas) return;

      const rect = this.canvas.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;

      if (this.greenhouse?.isBlockingWorldInput()) {
        this.greenhouse.handlePointer(screenX, screenY);
        return;
      }

      const worldPos = this.screenToWorld(screenX, screenY);
      if (
        this.sceneManager?.isSurfaceActive()
        &&
        worldPos.x >= GREENHOUSE_LOCATION.x - 34
        && worldPos.x <= GREENHOUSE_LOCATION.x + 34
        && worldPos.y >= GREENHOUSE_LOCATION.y + 36
        && worldPos.y <= GREENHOUSE_LOCATION.y + 102
      ) {
        this.greenhouse.enter();
        return;
      }

      // ── Interações Exclusivas no Subsolo ──
      // Se estiver no Subsolo, bloqueia todos os controlos e cliques de superfície
      if (this.sceneManager?.isSubsoloActive()) {
        if (this.decorationMode) {
          this.decorationMode = false;
          this.betaStatuePlacementPending = false;
          document.body.classList.remove('garden-decoration-mode');
          this.updateBetaDecorationPanel();
        }

        const worldPosition = this.screenToWorld(screenX, screenY);
        const station = this.subsoloRenderer?.getStationAt(worldPosition.x, worldPosition.y);
        if (station === 'ladder') {
          this.sceneManager.startSubir();
          return;
        }
        if (station === 'dynamo') {
          this.subsoloUI?.handleDynamoCrank();
          return;
        }
        if (station === 'cultivo') {
          this.subsoloUI?.openCultivoModal();
          return;
        }
        if (station === 'secagem') {
          this.subsoloUI?.openSecagemModal();
          return;
        }
        if (station === 'prep') {
          this.subsoloUI?.openPrepModal();
          return;
        }
        if (station === 'logistica') {
          this.subsoloUI?.openLogisticaModal();
          return;
        }

        // Clicar no chão para mover o jogador no túnel 2D (apenas dentro dos limites do túnel)
        if (screenY >= 310 && screenY <= 460 && screenX >= 80 && screenX <= 980) {
          this.player.setTarget(screenX, screenY);
          return;
        }
        return; // Nunca processa cliques de terreno de superfície quando no subsolo
      }

      if (this.decorationMode) {
        if (this.betaStatuePlacementPending) {
          if (!this.state.setGardenBetaStatuePosition(worldPos.x, worldPos.y)) {
            this.hud.showToast('Não foi possível guardar a posição da estátua.', 'error');
            return;
          }
          this.betaStatuePlacementPending = false;
          this.syncBetaStatueDecoration();
          this.updateBetaDecorationPanel();
          this.hud.showToast('Estátua colocada no jardim. Podes arrastá-la para a reposicionar.', 'check');
          return;
        }
        const statueClickBounds = this.betaStatueDecoration
          ? {
              left: this.betaStatueDecoration.x - 153,
              top: this.betaStatueDecoration.y - 234,
              right: this.betaStatueDecoration.x + 153,
              bottom: this.betaStatueDecoration.y
            }
          : null;
        if (
          statueClickBounds
          && worldPos.x >= statueClickBounds.left
          && worldPos.x <= statueClickBounds.right
          && worldPos.y >= statueClickBounds.top
          && worldPos.y <= statueClickBounds.bottom
        ) {
          this.decorationDrag = {
            kind: 'betaStatue',
            original: { x: this.betaStatueDecoration.x, y: this.betaStatueDecoration.y },
            pointerId: e.pointerId
          };
          this.canvas.setPointerCapture(e.pointerId);
          return;
        }
        const movableIndices = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13];
        const nearest = movableIndices
          .map((index) => ({ index, decor: this.mapDecor[index] }))
          .map((entry) => ({
            ...entry,
            distance: distance(worldPos.x, worldPos.y, entry.decor.x, entry.decor.y)
          }))
          .filter((entry) => entry.distance < 85)
          .sort((first, second) => first.distance - second.distance)[0];
        if (nearest) {
          this.decorationDrag = {
            kind: 'garden',
            index: nearest.index,
            original: { x: nearest.decor.x, y: nearest.decor.y },
            pointerId: e.pointerId
          };
          this.canvas.setPointerCapture(e.pointerId);
        } else {
          this.hud.showToast('Arrasta um elemento decorativo para o reposicionar.', 'sprout');
        }
        return;
      }

      // ── Interações na Superfície com o Subsolo ──
      if (this.sceneManager?.isSurfaceActive()) {
        const gratePos = this.sceneManager?.gratePosition;
        if (gratePos && distance(worldPos.x, worldPos.y, gratePos.x, gratePos.y) <= gratePos.radius + 10) {
          this.handleGrateInteraction();
          return;
        }
        if (
          state.subsoloManager?.canAccessGrate()
          && this.secretCustomerManager?.checkPlayerInteraction(worldPos.x, worldPos.y)
        ) {
          return;
        }
      }

      // Verifica se clicou numa parcela bloqueada para comprar
      const handled = this.fieldManager.handleClick(worldPos.x, worldPos.y);
      // Em ecrãs tácteis, tocar no terreno não deve iniciar movimento.
      // A compra de parcelas continua disponível através de handleClick.
      if (!handled && e.pointerType !== 'touch') {
        this.player.setTarget(worldPos.x, worldPos.y);
        this.particles.emitStepDust(worldPos.x, worldPos.y);
      }
    });
    this.canvas.addEventListener('pointermove', (event) => {
      if (!this.decorationDrag || event.pointerId !== this.decorationDrag.pointerId) return;
      const rect = this.canvas.getBoundingClientRect();
      const worldPos = this.screenToWorld(event.clientX - rect.left, event.clientY - rect.top);
      const decor = this.decorationDrag.kind === 'betaStatue'
        ? this.betaStatueDecoration
        : this.mapDecor[this.decorationDrag.index];
      if (!decor) return;
      decor.x = clamp(worldPos.x, 40, 2260);
      decor.y = clamp(worldPos.y, 40, 1160);
    });
    const finishDecorationDrag = (event) => {
      if (!this.decorationDrag || event.pointerId !== this.decorationDrag.pointerId) return;
      const drag = this.decorationDrag;
      this.decorationDrag = null;
      const decor = drag.kind === 'betaStatue'
        ? this.betaStatueDecoration
        : this.mapDecor[drag.index];
      if (!decor) return;
      if (event.type === 'pointercancel') {
        decor.x = drag.original.x;
        decor.y = drag.original.y;
        return;
      }
      const saved = drag.kind === 'betaStatue'
        ? this.state.setGardenBetaStatuePosition(decor.x, decor.y)
        : this.state.setGardenDecorationPosition(drag.index, decor.x, decor.y);
      if (!saved) {
        decor.x = drag.original.x;
        decor.y = drag.original.y;
        this.hud.showToast('Não foi possível guardar a nova posição. A decoração foi reposta.', 'error');
      }
    };
    this.canvas.addEventListener('pointerup', finishDecorationDrag);
    this.canvas.addEventListener('pointercancel', finishDecorationDrag);

    const mapToggle = document.getElementById('btn-toggle-map');
    const mapClose = document.getElementById('btn-close-map');
    const mapPanel = document.getElementById('map-panel');
    const minimap = document.getElementById('minimap-canvas');
    const setMapOpen = (isOpen) => {
      if (!mapPanel || !mapToggle) return;
      if (isOpen && (this.sceneManager?.isSubsoloActive() || this.greenhouse?.isBlockingWorldInput())) return;
      mapPanel.classList.toggle('hidden', !isOpen);
      document.body.classList.toggle('map-open', isOpen);
      mapToggle.setAttribute('aria-expanded', String(isOpen));
      mapToggle.setAttribute('aria-label', isOpen ? 'Fechar mapa' : 'Abrir mapa');
      if (isOpen) {
        this.drawMinimap(true);
      }
    };

    mapToggle?.addEventListener('click', () => setMapOpen(mapPanel?.classList.contains('hidden') === true));
    mapClose?.addEventListener('click', () => setMapOpen(false));
    minimap?.addEventListener('pointerdown', (e) => {
      if (this.sceneManager?.isSubsoloActive() || this.greenhouse?.isBlockingWorldInput()) return;
      const rect = minimap.getBoundingClientRect();
      const xRatio = clamp((e.clientX - rect.left - 7) / (rect.width - 14), 0, 1);
      const yRatio = clamp((e.clientY - rect.top - 7) / (rect.height - 14), 0, 1);
      this.player.setTarget(
        clamp(
          this.mapBounds.minX + xRatio * (this.mapBounds.maxX - this.mapBounds.minX),
          this.mapBounds.minX,
          this.mapBounds.maxX
        ),
        clamp(yRatio * this.mapBounds.maxY, this.mapBounds.minY, this.mapBounds.maxY)
      );
      this.unlockAudio();
    });

    // Joystick Virtual Touch (Mobile)
    const joyZone = document.getElementById('virtual-joystick');
    const joyKnob = document.getElementById('joystick-knob');
    const actionBtn = document.getElementById('btn-mobile-action');

    if (joyZone && joyKnob) {
      const resetJoystick = () => {
        this.touchJoystick.active = false;
        joyKnob.style.transform = `translate(0px, 0px)`;
        this.player.setInput(0, 0);
      };

      joyZone.addEventListener('touchstart', (e) => {
        this.unlockAudio();
        e.preventDefault();
        const touch = e.touches[0];
        const rect = joyZone.getBoundingClientRect();
        this.touchJoystick.active = true;
        this.touchJoystick.startX = rect.left + rect.width / 2;
        this.touchJoystick.startY = rect.top + rect.height / 2;
      }, { passive: false });

      joyZone.addEventListener('touchmove', (e) => {
        if (!this.touchJoystick.active) return;
        e.preventDefault();
        const touch = e.touches[0];
        const dx = touch.clientX - this.touchJoystick.startX;
        const dy = touch.clientY - this.touchJoystick.startY;
        const dist = Math.hypot(dx, dy);
        const maxDist = 38 * this.mobileMoveControlScale;

        const clampedDist = Math.min(dist, maxDist);
        const angle = Math.atan2(dy, dx);
        const knobX = Math.cos(angle) * clampedDist;
        const knobY = Math.sin(angle) * clampedDist;

        joyKnob.style.transform = `translate(${knobX}px, ${knobY}px)`;
        this.player.setInput(knobX / maxDist, knobY / maxDist);
      }, { passive: false });

      joyZone.addEventListener('touchend', resetJoystick);
      joyZone.addEventListener('touchcancel', resetJoystick);
    }

    if (actionBtn) {
      actionBtn.addEventListener('pointerdown', (e) => {
        this.unlockAudio();
        e.preventDefault();
        this.handleActionInteraction();
      });
    }
  }

  screenToWorld(screenX, screenY) {
    const viewW = document.documentElement.clientWidth || window.innerWidth;
    const viewH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const zoom = this.sceneManager?.isSubsoloActive()
      ? this.getSubsoloZoom(viewW, viewH)
      : this.camera.zoom;

    const cx = viewW / 2;
    const cy = viewH / 2;

    const wx = (screenX - cx) / zoom + this.camera.x;
    const wy = (screenY - cy) / zoom + this.camera.y;

    return { x: wx, y: wy };
  }

  getSubsoloZoom(viewW, viewH) {
    return Math.max(
      this.camera.zoom,
      viewW / this.subsoloRenderer.worldWidth,
      viewH / this.subsoloRenderer.worldHeight
    );
  }

  handleActionInteraction() {
    if (this.greenhouse?.isBlockingWorldInput()) {
      this.greenhouse.handleAction();
      return;
    }

    // ── Se o Subsolo estiver ativo, bloqueia controlos do solo e interage com estações subterrâneas ──
    if (this.sceneManager?.isSubsoloActive()) {
      this.handleSubsoloActionInteraction();
      return;
    }

    if (this.player.isSeated) {
      this.player.standUp();
      soundManager.playClick();
      this.hud.showToast('Levantaste-te do banco', 'sprout');
      return;
    }

    if (distance(
      this.player.x,
      this.player.y,
      GREENHOUSE_LOCATION.x,
      GREENHOUSE_LOCATION.y + 128
    ) < 76) {
      this.greenhouse.enter();
      return;
    }

    const nearbyCompost = this.getNearbyCompost();
    if (nearbyCompost && state.basket.length > 0) {
      this.openCompostModal();
      return;
    }

    const nearbyBench = this.getNearbyBench();
    if (nearbyBench) {
      this.player.sitAt(nearbyBench.x, nearbyBench.y + 8, nearbyBench.x < this.player.x ? -1 : 1);
      soundManager.playClick();
      this.hud.showToast('Fizeste uma pausa no jardim', 'flower');
      return;
    }

    if (this.getNearbyBetaStatue()) {
      this.hud.showToast('Obrigado, beta tester, por cuidares do jardim desde o primeiro dia.', 'flower');
      return;
    }

    // 1. Tenta atender cliente no balcão se estiver próximo
    const counterCenter = {
      x: this.counter.x + this.counter.width / 2,
      y: this.counter.y + this.counter.height / 2
    };
    const distToCounter = distance(this.player.x, this.player.y, counterCenter.x, counterCenter.y);

    if (distToCounter < 95) {
      if (this.secretCustomerManager?.interactAtCounter()) return;
      const served = this.customerManager.serveWaitingCustomer();
      if (served) return;
    }
  }

  /**
   * Interação por tecla de ação (E / Espaço / Botão Mobile) dentro do Subsolo.
   * Interage com a estação de trabalho mais próxima ou com a escada de saída.
   */
  handleSubsoloActionInteraction() {
    const px = this.player.x;

    if (px <= 165) {
      this.sceneManager?.startSubir();
    } else if (px <= 350) {
      this.subsoloUI?.handleDynamoCrank();
    } else if (px <= 610) {
      this.subsoloUI?.openCultivoModal();
    } else if (px <= 780) {
      this.subsoloUI?.openSecagemModal();
    } else if (px <= 925) {
      this.subsoloUI?.openPrepModal();
    } else {
      this.subsoloUI?.openLogisticaModal();
    }
  }

  /**
   * Interação com a grelha do esgoto: paga concessão (1ª vez) ou desce ao Subsolo.
   */
  handleGrateInteraction() {
    const manager = state.subsoloManager;
    if (!SUBSOLO_ENABLED || !manager) return;
    if (state.level < SUBSOLO_UNLOCK_LEVEL) {
      this.hud.showToast(`A entrada para o Subsolo fica disponível no nível ${SUBSOLO_UNLOCK_LEVEL}.`, 'lock');
      return;
    }
    if (!manager.canAccessGrate()) {
      const discreet = state.subsolo?.conteudoSecreto?.modoDiscreto;
      this.hud.showToast(
        discreet
          ? 'Desativa o modo discreto nas Definições para usar a entrada do Subsolo.'
          : 'Ativa o conteúdo opcional do Subsolo nas Definições para usar esta entrada.',
        'lock'
      );
      return;
    }

    if (!state.subsolo?.concessaoPaga) {
      // Ainda não pagou a concessão
      const cost = SUBSOLO_CONCESSION_COST;
      if (state.coins < cost) {
        this.hud.showToast(
          `Precisas de ${cost.toLocaleString()} moedas para abrir a concessão do túnel.`,
          'lock'
        );
        return;
      }
      const confirm = window.confirm(
        `Pagar ${cost.toLocaleString()} moedas para garantir a concessão do túnel secreto? (Amortização em ≈13 h)`
      );
      if (!confirm) return;
      const ok = state.subsoloManager.payConcession();
      if (ok) {
        this.hud.showToast('Concessão paga! A grelha está aberta. Bem-vindo ao Subsolo.', 'check');
      } else {
        this.hud.showToast('Não foi possível pagar a concessão. Verifica o teu saldo.', 'error');
      }
      return;
    }

    // Concessão paga → iniciar descida
    if (!this.sceneManager?.startDescer() && !this.cinematicManager?.isPlaying) {
      this.hud.showToast('Não é possível descer agora.', 'info');
    }
  }

  getNearbyBench() {
    return this.mapDecor
      .filter((decor) => decor.type === 'bench')
      .find((bench) => distance(this.player.x, this.player.y, bench.x, bench.y + 8) < 58) || null;
  }

  getNearbyBetaStatue() {
    if (!this.betaStatueDecoration || this.sceneManager?.isSubsoloActive()) return false;
    const { x, y, w, h } = betaStatueHitbox(
      this.betaStatueDecoration.x,
      this.betaStatueDecoration.y,
      BETA_STATUE_SCALE
    );
    return this.player.x >= x
      && this.player.x <= x + w
      && this.player.y >= y
      && this.player.y <= y + h;
  }

  syncBetaStatueDecoration() {
    const position = this.state.gardenBetaStatuePosition;
    this.betaStatueDecoration = this.betaStatueClaimed && position
      ? { type: 'betaStatue', x: position.x, y: position.y }
      : null;
  }

  updateBetaDecorationPanel() {
    if (!this.betaDecorationPanel) return;
    const visible = this.decorationMode && this.betaStatueClaimed;
    this.betaDecorationPanel.classList.toggle('hidden', !visible);
    if (this.betaDecorationStatus) {
      this.betaDecorationStatus.textContent = this.betaStatuePlacementPending
        ? 'Clica no local do jardim onde queres colocar a estátua.'
        : this.betaStatueDecoration
          ? 'Arrasta a estátua no jardim ou escolhe Mover estátua.'
          : 'Escolhe Colocar no jardim e clica no local pretendido.';
    }
    if (this.betaDecorationPlaceButton) {
      this.betaDecorationPlaceButton.textContent = this.betaStatuePlacementPending
        ? 'Seleciona um local no jardim'
        : this.betaStatueDecoration ? 'Mover estátua' : 'Colocar no jardim';
    }
  }

  handleBetaStatueClaimed() {
    this.betaStatueClaimed = true;
    this.syncBetaStatueDecoration();
    this.updateBetaDecorationPanel();
  }

  async refreshBetaProfileState() {
    const record = await this.playerDataStore.readRecord();
    this.betaStatueClaimed = record.betaStatueClaimed;
    this.syncBetaStatueDecoration();
    this.updateBetaDecorationPanel();
  }

  async notifyBetaTagGranted() {
    if (!await this.playerDataStore.consumeBetaNotification()) return;
    await this.playerProfileUi.refresh();
    this.hud.showToast(
      'Conquista BETA desbloqueada! Abre Conta para ver e resgatar a estátua comemorativa.',
      'flower',
      'achievement'
    );
  }

  getNearbyCompost() {
    return this.mapDecor
      .filter((decor) => decor.type === 'compost')
      .find((compost) => distance(this.player.x, this.player.y, compost.x, compost.y + 4) < 58) || null;
  }

  setupCompostModal() {
    const modal = document.getElementById('modal-compost');
    const rows = document.getElementById('compost-flower-rows');
    const totalLabel = document.getElementById('compost-selected-count');
    const discardButton = document.getElementById('btn-confirm-compost');
    const selectionError = document.getElementById('compost-selection-error');
    const error = document.getElementById('compost-save-error');
    if (!modal || !rows || !totalLabel || !discardButton || !selectionError || !error) return;

    this.compostModal = modal;
    this.compostFlowerRows = rows;
    this.compostSelectedCount = totalLabel;
    this.compostDiscardButton = discardButton;
    this.compostSelectionError = selectionError;
    this.compostSaveError = error;

    modal.addEventListener('click', (event) => {
      if (event.target === modal || event.target.closest('[data-close="modal-compost"]')) {
        this.closeCompostModal();
      }
    });
    rows.addEventListener('input', () => this.updateCompostSelection());
    discardButton.addEventListener('click', () => this.discardSelectedFlowers());
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !modal.classList.contains('hidden')) this.closeCompostModal();
    });
  }

  openCompostModal() {
    if (this.sceneManager?.isSubsoloActive()) return;
    if (!this.compostModal || !this.compostFlowerRows || state.basket.length === 0) return;

    const basketCounts = state.basket.reduce((counts, flowerId) => {
      counts[flowerId] = (counts[flowerId] || 0) + 1;
      return counts;
    }, {});
    this.compostFlowerRows.replaceChildren();

    for (const flowerId of FLOWER_ORDER) {
      const available = basketCounts[flowerId] || 0;
      if (available === 0) continue;
      const flower = FLOWERS_CONFIG[flowerId];
      const row = document.createElement('label');
      row.className = 'compost-flower-row';

      const name = document.createElement('span');
      name.className = 'compost-flower-name';
      name.textContent = flower.name;

      const availableLabel = document.createElement('span');
      availableLabel.className = 'compost-flower-available';
      availableLabel.textContent = `${available} na mochila`;

      const input = document.createElement('input');
      input.className = 'compost-flower-quantity';
      input.type = 'number';
      input.min = '0';
      input.max = String(available);
      input.step = '1';
      input.value = '0';
      input.dataset.flowerId = flowerId;
      input.setAttribute('aria-label', `Quantidade de ${flower.name} a descartar; ${available} disponíveis`);

      row.append(name, availableLabel, input);
      this.compostFlowerRows.append(row);
    }

    this.compostSaveError.classList.add('hidden');
    this.compostSelectionError.classList.add('hidden');
    this.updateCompostSelection();
    this.activeKeys.clear();
    this.touchJoystick.active = false;
    this.compostReturnFocus = document.activeElement;
    this.compostModal.classList.remove('hidden');
    this.compostFlowerRows.querySelector('input')?.focus();
  }

  updateCompostSelection() {
    if (!this.compostFlowerRows || !this.compostSelectedCount || !this.compostDiscardButton) return;
    let selected = 0;
    for (const input of this.compostFlowerRows.querySelectorAll('.compost-flower-quantity')) {
      const quantity = Number(input.value);
      const validQuantity = Number.isInteger(quantity)
        && quantity >= 0
        && quantity <= Number(input.max);
      input.setAttribute('aria-invalid', String(!validQuantity));
      if (validQuantity) selected += quantity;
    }
    this.compostSelectedCount.textContent = String(selected);
    this.compostDiscardButton.disabled = selected === 0
      || [...this.compostFlowerRows.querySelectorAll('.compost-flower-quantity')]
        .some((input) => input.getAttribute('aria-invalid') === 'true');
  }

  discardSelectedFlowers() {
    if (!this.compostFlowerRows || !this.compostSaveError || !this.compostSelectionError) return;
    const compost = this.mapDecor.find((decor) => decor.type === 'compost');
    if (!compost) {
      this.compostSelectionError.classList.remove('hidden');
      return;
    }
    const discardCounts = {};
    for (const input of this.compostFlowerRows.querySelectorAll('.compost-flower-quantity')) {
      discardCounts[input.dataset.flowerId] = Number(input.value);
    }

    const discarded = state.discardBasketFlowers(discardCounts);
    if (discarded === null) {
      this.compostSaveError.classList.remove('hidden');
      return;
    }
    if (discarded === 0) {
      this.compostSelectionError.classList.remove('hidden');
      return;
    }
    soundManager.playDeposit();
    soundManager.playDeposit();
    this.particles.emitFloatingText(
      compost.x,
      compost.y - 28,
      `${discarded} ${discarded === 1 ? 'flor descartada' : 'flores descartadas'}`,
      PALETTE.leafGreen
    );
    this.hud.showToast(
      `${discarded} ${discarded === 1 ? 'flor foi entregue' : 'flores foram entregues'} ao compostor`,
      'sprout'
    );
    this.closeCompostModal();
  }

  closeCompostModal() {
    if (!this.compostModal) return;
    this.compostModal.classList.add('hidden');
    if (this.compostReturnFocus instanceof HTMLElement && this.compostReturnFocus.isConnected) {
      this.compostReturnFocus.focus();
    }
  }

  setupSettingsModal() {
    mountSettingsPersonalization(document.getElementById('settings-personalization-content'), {
      initialPersonalization: state.settings.personalization,
      isUnlocked: (item) => !item.lock || (
        item.lock.hint?.includes('nível 5') ? state.level >= 5 : true
      ),
      onSave: (personalization) => {
        state.settings.personalization = personalization;
        state.save();
      }
    });
    const modalSettings = document.getElementById('modal-settings');
    const openBtn = document.getElementById('btn-open-settings');
    const musicSlider = document.getElementById('music-volume');
    const sfxSlider = document.getElementById('sfx-volume');
    const btnToggleMusic = document.getElementById('btn-toggle-music');
    const btnToggleSfx = document.getElementById('btn-toggle-sfx');
    const checkDayNight = document.getElementById('toggle-daynight');
    const mobileControlLayout = document.getElementById('mobile-control-layout');
    const mobileMoveControlSize = document.getElementById('mobile-move-control-size');
    const mobileActionControlSize = document.getElementById('mobile-action-control-size');
    const mobileControlSaveError = document.getElementById('mobile-control-save-error');
    const nativeDisplaySetting = document.getElementById('native-display-setting');
    const nativeDisplayModeSelect = document.getElementById('native-display-mode');
    const btnReset = document.getElementById('btn-reset-game');
    const storeNameInput = document.getElementById('store-name-input');
    const saveStoreNameBtn = document.getElementById('btn-save-store-name');
    const replayTutorialBtn = document.getElementById('btn-replay-tutorial');
    const replayFloristCinematicBtn = document.getElementById('btn-replay-floristever-cinematic');
    const replaySubsoloCinematicBtn = document.getElementById('btn-replay-subsolo-cinematic');
    const customizeHudButton = document.getElementById('btn-customize-hud');
    const settingsTabs = [...document.querySelectorAll('[data-settings-tab]')];
    const settingsPanels = [...document.querySelectorAll('[data-settings-panel]')];
    const settingsTabList = document.querySelector('.settings-tabs');

    document.addEventListener('click', async (event) => {
      const termsButton = event.target.closest?.('[data-account-view-terms]');
      if (!termsButton) return;
      const termsModal = document.getElementById('modal-terms');
      const termsDocument = document.getElementById('terms-document');
      if (!termsModal || !termsDocument) return;
      soundManager.playClick();
      termsModal.classList.remove('hidden');
      termsDocument.focus();
      if (termsDocument.dataset.loaded === 'true') return;
      termsDocument.textContent = 'A carregar os Termos e Condições...';
      try {
        const response = await fetch('./FloristEver_Termos_e_Condicoes.md', { cache: 'no-cache' });
        if (!response.ok) throw new Error(`Pedido dos Termos falhou (${response.status}).`);
        renderTermsDocument(await response.text(), termsDocument);
        termsDocument.dataset.loaded = 'true';
      } catch (error) {
        console.error('Não foi possível carregar os Termos e Condições:', error);
        termsDocument.textContent = 'Não foi possível carregar os Termos e Condições.';
      }
    });

    const activateSettingsTab = (tabId, focusTab = false) => {
      const selectedTab = settingsTabs.find((tab) => tab.dataset.settingsTab === tabId)
        || settingsTabs[0];
      if (!selectedTab) return;
      settingsTabs.forEach((tab) => {
        const selected = tab === selectedTab;
        tab.classList.toggle('is-active', selected);
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });
      settingsPanels.forEach((panel) => {
        const selected = panel.dataset.settingsPanel === selectedTab.dataset.settingsTab;
        panel.hidden = !selected;
        panel.classList.toggle('is-active', selected);
      });
      if (selectedTab.dataset.settingsTab === 'appearance') this.refreshThemeSettings?.();
      if (focusTab) selectedTab.focus();
    };

    settingsTabs.forEach((tab, index) => {
      tab.addEventListener('click', () => {
        soundManager.playClick();
        activateSettingsTab(tab.dataset.settingsTab);
      });
      tab.addEventListener('keydown', (event) => {
        const isVertical = settingsTabList?.getAttribute('aria-orientation') === 'vertical';
        const previousKey = isVertical ? 'ArrowUp' : 'ArrowLeft';
        const nextKey = isVertical ? 'ArrowDown' : 'ArrowRight';
        let nextIndex = index;
        if (event.key === previousKey) nextIndex = (index - 1 + settingsTabs.length) % settingsTabs.length;
        else if (event.key === nextKey) nextIndex = (index + 1) % settingsTabs.length;
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = settingsTabs.length - 1;
        else return;
        event.preventDefault();
        const nextTab = settingsTabs[nextIndex];
        activateSettingsTab(nextTab.dataset.settingsTab, true);
      });
    });

    const updateSettingsTabOrientation = () => {
      const compact = window.matchMedia('(max-width: 760px), (pointer: coarse), (max-height: 520px)').matches;
      settingsTabList?.setAttribute('aria-orientation', compact ? 'horizontal' : 'vertical');
    };
    updateSettingsTabOrientation();
    window.matchMedia('(max-width: 760px), (pointer: coarse), (max-height: 520px)')
      .addEventListener?.('change', updateSettingsTabOrientation);
    window.addEventListener('resize', updateSettingsTabOrientation);
    this.openSettingsPanel = (tabId = 'general') => {
      if (!modalSettings) return;
      activateSettingsTab(tabId);
      modalSettings.classList.remove('hidden');
    };
    this.openSettings = () => {
      if (!modalSettings) return;
      soundManager.playClick();
      this.developerTools.refreshAccess();
      this.openSettingsPanel('general');
    };

    if (storeNameInput) storeNameInput.value = state.storeName || 'FloristEver';
    state.subscribe((event) => {
      if (event === 'store_name_changed' && storeNameInput) {
        storeNameInput.value = state.storeName;
      }
    });

    const saveStoreName = () => {
      const name = storeNameInput?.value.trim();
      if (!name) {
        this.hud.showToast('Escreve um nome antes de guardar', 'book');
        storeNameInput?.focus();
        return;
      }
      state.setStoreName(name);
      storeNameInput.value = state.storeName;
      this.hud.showToast('Nome atualizado na placa da loja', 'check');
    };

    saveStoreNameBtn?.addEventListener('click', saveStoreName);
    storeNameInput?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        saveStoreName();
      }
    });

    if (openBtn && modalSettings) {
      openBtn.addEventListener('click', () => this.openSettings());

      const devBtn = document.getElementById('btn-open-dev-tools');
      if (devBtn) {
        devBtn.addEventListener('click', () => {
          soundManager.playClick();
          this.developerTools.refreshAccess();
          this.openSettingsPanel('system');
          setTimeout(() => {
            document.getElementById('developer-tools-panel')?.scrollIntoView({ behavior: 'smooth' });
          }, 50);
        });
      }

      modalSettings.addEventListener('click', (e) => {
        if (e.target.closest('[data-close]') || e.target === modalSettings) {
          soundManager.playClick();
          modalSettings.classList.add('hidden');
          const subsoloMenuToggle = document.getElementById('btn-toggle-subsolo-menu');
          const subsoloSettingsButton = document.getElementById('btn-subsolo-settings');
          const menuToggleVisible = subsoloMenuToggle
            && getComputedStyle(subsoloMenuToggle).display !== 'none';
          const returnFocus = this.sceneManager?.isSubsoloActive()
            ? (menuToggleVisible ? subsoloMenuToggle : subsoloSettingsButton)
            : openBtn;
          returnFocus?.focus();
        }
      });
    }
    replayTutorialBtn?.addEventListener('click', () => {
      soundManager.playClick();
      modalSettings?.classList.add('hidden');
      this.gameTutorial.open();
    });
    const replayCinematic = (key, button) => {
      soundManager.playClick();
      modalSettings?.classList.add('hidden');
      this.cinematicManager.replay(key, () => {
        this.openSettingsPanel('system');
        button.focus();
      });
    };
    replayFloristCinematicBtn?.addEventListener('click', () => {
      replayCinematic('floristever', replayFloristCinematicBtn);
    });
    replaySubsoloCinematicBtn?.addEventListener('click', () => {
      replayCinematic('subsolo', replaySubsoloCinematicBtn);
    });
    customizeHudButton?.addEventListener('click', () => {
      soundManager.playClick();
      modalSettings?.classList.add('hidden');
      this.activeKeys.clear();
      this.player.setInput(0, 0);
      this.player.hasTarget = false;
      this.hudCustomizer.start();
    });

    if (musicSlider) {
      musicSlider.value = state.settings.musicVolume;
      musicSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        state.settings.musicVolume = val;
        soundManager.setMusicVolume(val);
      });
    }

    if (sfxSlider) {
      sfxSlider.value = state.settings.sfxVolume;
      sfxSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        state.settings.sfxVolume = val;
        soundManager.setSfxVolume(val);
      });
    }

    if (btnToggleMusic) {
      const renderMusicIcon = (muted) => {
        btnToggleMusic.innerHTML = getIcon(muted ? 'soundOff' : 'soundOn');
        btnToggleMusic.setAttribute('aria-label', muted ? 'Ativar música' : 'Silenciar música');
        btnToggleMusic.setAttribute('aria-pressed', String(muted));
      };
      renderMusicIcon(state.settings.musicMuted);
      btnToggleMusic.addEventListener('click', () => {
        const muted = soundManager.toggleMusicMute();
        state.settings.musicMuted = muted;
        renderMusicIcon(muted);
      });
    }

    if (btnToggleSfx) {
      const renderSfxIcon = (muted) => {
        btnToggleSfx.innerHTML = getIcon(muted ? 'soundOff' : 'bell');
        btnToggleSfx.setAttribute('aria-label', muted ? 'Ativar efeitos sonoros' : 'Silenciar efeitos sonoros');
        btnToggleSfx.setAttribute('aria-pressed', String(muted));
      };
      renderSfxIcon(state.settings.sfxMuted);
      btnToggleSfx.addEventListener('click', () => {
        const muted = soundManager.toggleSfxMute();
        state.settings.sfxMuted = muted;
        renderSfxIcon(muted);
      });
    }

    if (checkDayNight) {
      checkDayNight.checked = state.settings.dayNightCycle;
      checkDayNight.addEventListener('change', (e) => {
        state.settings.dayNightCycle = e.target.checked;
      });
    }

    if (mobileControlLayout && mobileMoveControlSize && mobileActionControlSize && mobileControlSaveError) {
      this.applyMobileControlSettings();
      mobileControlLayout.value = state.settings.mobileControlLayout;
      mobileMoveControlSize.value = state.settings.mobileMoveControlSize;
      mobileActionControlSize.value = state.settings.mobileActionControlSize;

      const updateMobileControlSetting = (input, settingName) => {
        const previousValue = state.settings[settingName];
        state.settings[settingName] = input.value;
        this.applyMobileControlSettings();
        if (!state.save()) {
          state.settings[settingName] = previousValue;
          input.value = previousValue;
          this.applyMobileControlSettings();
          mobileControlSaveError.classList.remove('hidden');
          return;
        }
        mobileControlSaveError.classList.add('hidden');
      };

      mobileControlLayout.addEventListener('change', () => {
        updateMobileControlSetting(mobileControlLayout, 'mobileControlLayout');
      });
      mobileMoveControlSize.addEventListener('change', () => {
        updateMobileControlSetting(mobileMoveControlSize, 'mobileMoveControlSize');
      });
      mobileActionControlSize.addEventListener('change', () => {
        updateMobileControlSetting(mobileActionControlSize, 'mobileActionControlSize');
      });
    }

    const nativeDisplayMode = this.getNativeDisplayModeBridge();
    if (nativeDisplayMode && nativeDisplaySetting && nativeDisplayModeSelect) {
      nativeDisplaySetting.classList.remove('hidden');
      this.setupNativeDisplayMode(nativeDisplayMode, nativeDisplayModeSelect);
    }

    if (btnReset) {
      btnReset.addEventListener('click', () => {
        if (confirm('Tens a certeza de que desejas apagar o progresso e começar de novo?')) {
          state.clearProgress();
          location.reload();
        }
      });
    }

    // ── Subsolo: toggles de conteúdo secreto (só visíveis após nível 33) ──
    const toggleConteudo = document.getElementById('toggle-subsolo-conteudo');
    const toggleDiscreto = document.getElementById('toggle-subsolo-discreto');
    const toggleTranquilo = document.getElementById('toggle-subsolo-tranquilo');
    const toggleCodigos = document.getElementById('toggle-subsolo-codigos');
    const subsoloSettings = document.getElementById('subsolo-settings-section');

    const refreshSubsoloSettings = () => {
      const eligible = state.level >= 33;
      subsoloSettings?.classList.toggle('hidden', !eligible);
      if (!eligible || !state.subsolo) return;
      const cs = state.subsolo.conteudoSecreto;
      if (toggleConteudo) toggleConteudo.checked = !!cs.ativo;
      if (toggleDiscreto) {
        toggleDiscreto.checked = !!cs.modoDiscreto;
        toggleDiscreto.disabled = !cs.ativo;
      }
      if (toggleTranquilo) {
        toggleTranquilo.checked = !!cs.modoTranquilo;
        toggleTranquilo.disabled = !cs.ativo;
      }
      if (toggleCodigos) {
        toggleCodigos.checked = !!cs.ajudaCodigos;
        toggleCodigos.disabled = !cs.ativo;
      }
    };

    toggleConteudo?.addEventListener('change', (e) => {
      if (!state.subsolo) return;
      const cs = state.subsolo.conteudoSecreto;
      if (e.target.checked && !cs.consentimento) {
        const ok = confirm(
          'O Subsolo contém conteúdo temático fictício (mercado secreto de variedades raras). '
          + 'Este conteúdo é opcional e de ficção. Confirmas que tens +18 anos e que pretendes ativar?'
        );
        if (!ok) {
          e.target.checked = false;
          return;
        }
        cs.consentimento = true;
      }
      cs.ativo = e.target.checked;
      state.save();
      refreshSubsoloSettings();
    });

    toggleDiscreto?.addEventListener('change', (e) => {
      if (!state.subsolo) return;
      state.subsolo.conteudoSecreto.modoDiscreto = e.target.checked;
      state.save();
    });

    toggleTranquilo?.addEventListener('change', (e) => {
      if (!state.subsolo) return;
      state.subsolo.conteudoSecreto.modoTranquilo = e.target.checked;
      state.save();
    });

    toggleCodigos?.addEventListener('change', (e) => {
      if (!state.subsolo) return;
      state.subsolo.conteudoSecreto.ajudaCodigos = e.target.checked;
      state.save();
    });

    state.subscribe((event) => {
      if (event === 'level_up' || event === 'state_loaded') refreshSubsoloSettings();
    });
    refreshSubsoloSettings();
  }

  setupGraphicsQuality() {
    const inputs = [...document.querySelectorAll('input[name="graphics-quality"]')];
    const detectRecommendedQuality = () => {
      const cores = Number.isFinite(navigator.hardwareConcurrency)
        ? navigator.hardwareConcurrency
        : 0;
      const memory = Number.isFinite(navigator.deviceMemory)
        ? navigator.deviceMemory
        : 0;
      const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
      const smallViewport = Math.min(window.innerWidth, window.innerHeight) < 700;

      if (coarsePointer || smallViewport || (cores > 0 && cores <= 4) || (memory > 0 && memory <= 4)) {
        return 'low';
      }
      if (!coarsePointer && cores >= 12 && memory >= 8) {
        return 'ultra';
      }
      return 'normal';
    };

    if (state.settings.graphicsQualityMode !== 'manual') {
      state.settings.graphicsQuality = detectRecommendedQuality();
      state.settings.graphicsQualityMode = 'auto';
      state.save();
    }

    const apply = (quality) => {
      const normalized = GRAPHICS_QUALITIES.has(quality) ? quality : 'normal';
      state.settings.graphicsQuality = normalized;
      document.documentElement.dataset.graphicsQuality = normalized;
      inputs.forEach((input) => {
        input.checked = input.value === normalized;
        input.closest('.theme-option')?.classList.toggle('is-selected', input.checked);
      });
      this.handleResize();
    };

    apply(state.settings.graphicsQuality);
    inputs.forEach((input) => input.addEventListener('change', () => {
      if (!input.checked || !GRAPHICS_QUALITIES.has(input.value)) return;
      state.settings.graphicsQualityMode = 'manual';
      apply(input.value);
      state.save();
    }));
    this.refreshGraphicsQuality = () => apply(state.settings.graphicsQuality);
    state.subscribe((event) => {
      if (event === 'state_loaded') this.refreshGraphicsQuality();
    });
  }

  setupThemesModal() {
    const eventPill = document.getElementById('theme-event-pill');
    const reducedEffects = document.getElementById('theme-reduced-effects');
    const saveError = document.getElementById('theme-save-error');
    const performanceNotice = document.getElementById('theme-performance-notice');
    const preferenceInputs = [...document.querySelectorAll('input[name="theme-preference"]')];
    const unlockableThemes = [
      {
        preference: 'luminous',
        helpId: 'theme-luminous-help',
        unlockedDescription: 'Noite azul-petróleo, flores luminosas e ambiente sereno.'
      },
      {
        preference: 'jardim_coracoes',
        helpId: 'theme-hearts-help',
        unlockedDescription: 'Blush, sálvia e detalhes em ouro-rosa.'
      },
      {
        preference: 'festival_cores',
        helpId: 'theme-festival-help',
        unlockedDescription: 'Ativa o tema festivo em qualquer altura.'
      }
    ];
    if (!reducedEffects || !saveError) return;

    this.refreshThemeSettings = () => {
      const preference = themeManager.preference;
      preferenceInputs.forEach((input) => {
        input.checked = input.value === preference;
        input.closest('.theme-option')?.classList.toggle('is-selected', input.checked);
      });
      reducedEffects.checked = state.settings.themeReducedEffects === true;
      unlockableThemes.forEach(({ preference: themePreference, helpId, unlockedDescription }) => {
        const input = preferenceInputs.find((option) => option.value === themePreference);
        const help = document.getElementById(helpId);
        const unlockLevel = getThemeUnlockLevel(themePreference);
        const unlocked = state.level >= unlockLevel;
        if (input) {
          input.disabled = !unlocked;
          input.closest('.theme-option')?.classList.toggle('is-locked', !unlocked);
        }
        if (help) {
          help.textContent = unlocked
            ? unlockedDescription
            : `Desbloqueia ao atingir o nível ${unlockLevel}.`;
        }
      });
      performanceNotice?.classList.toggle('hidden', !themeManager.performanceFallback);
      saveError.classList.add('hidden');
    };

    eventPill?.addEventListener('click', () => {
      const menuItems = document.getElementById('hud-menu-items');
      const menuToggle = document.getElementById('btn-toggle-hud-menu');
      menuItems?.classList.remove('is-open');
      menuToggle?.setAttribute('aria-expanded', 'false');
      this.openSettingsPanel?.('appearance');
      document.getElementById('settings-tab-appearance')?.focus();
    });
    this.refreshThemeSettings();

    preferenceInputs.forEach((input) => {
      input.addEventListener('change', () => {
        if (!THEME_PREFERENCES.includes(input.value)) return;
        const saved = themeManager.setPreference(input.value);
        saveError.classList.toggle('hidden', saved);
        if (!saved) {
          preferenceInputs.forEach((option) => {
            option.checked = option.value === themeManager.preference;
            option.closest('.theme-option')?.classList.toggle('is-selected', option.checked);
          });
        } else {
          preferenceInputs.forEach((option) => {
            option.closest('.theme-option')?.classList.toggle('is-selected', option.checked);
          });
        }
      });
    });

    reducedEffects.addEventListener('change', () => {
      const saved = themeManager.setReducedEffects(reducedEffects.checked);
      saveError.classList.toggle('hidden', saved);
      if (!saved) reducedEffects.checked = state.settings.themeReducedEffects === true;
    });
  }

  getNativeDisplayModeBridge() {
    if (window.floristDesktop?.displayMode) {
      return window.floristDesktop.displayMode;
    }

    const capacitor = window.Capacitor;
    if (capacitor?.isNativePlatform?.() && capacitor.registerPlugin) {
      return capacitor.registerPlugin('DisplayMode');
    }

    return null;
  }

  async setupNativeDisplayMode(displayMode, select) {
    const validModes = new Set(['fullscreen', 'borderless', 'windowed']);
    const labelForMode = {
      fullscreen: 'Tela Cheia',
      borderless: 'Janela Cheia',
      windowed: 'Janela'
    };

    try {
      const { mode } = await displayMode.getMode();
      if (!validModes.has(mode)) {
        throw new Error(`O modo de ecrã nativo devolveu um valor inválido: ${mode}`);
      }
      select.value = mode;
      document.body.dataset.nativeDisplayMode = mode;
    } catch (error) {
      console.error('Não foi possível carregar o modo de ecrã nativo:', error);
      this.hud.showToast('Não foi possível carregar o modo de ecrã', 'book');
      return;
    }

    select.addEventListener('change', async () => {
      const requestedMode = select.value;
      if (!validModes.has(requestedMode)) {
        console.error(`Modo de ecrã nativo inválido: ${requestedMode}`);
        return;
      }

      select.disabled = true;
      try {
        const result = await displayMode.setMode({ mode: requestedMode });
        if (!validModes.has(result.mode)) {
          throw new Error(`O modo de ecrã nativo devolveu um valor inválido: ${result.mode}`);
        }
        select.value = result.mode;
        document.body.dataset.nativeDisplayMode = result.mode;
        this.hud.showToast(`Modo aplicado: ${labelForMode[result.mode]}`, 'check');
      } catch (error) {
        console.error('Não foi possível alterar o modo de ecrã nativo:', error);
        this.hud.showToast('Não foi possível alterar o modo de ecrã', 'book');
        try {
          const { mode } = await displayMode.getMode();
          if (validModes.has(mode)) {
            select.value = mode;
            document.body.dataset.nativeDisplayMode = mode;
          }
        } catch (restoreError) {
          console.error('Não foi possível restaurar a seleção do modo de ecrã:', restoreError);
        }
      } finally {
        select.disabled = false;
      }
    });
  }

  startInitialExperience() {
    if (!this.playerProfileStarted) {
      this.playerProfileStarted = true;
      void this.initializePlayerProfile();
    }
    this.cinematicManager.playIfNeeded('floristever', () => this.gameTutorial.startIfNeeded());
  }

  async initializePlayerProfile() {
    try {
      await this.playerDataStore.recoverPendingBackupImport(state.lastBackupImportId);
      await this.playerDataStore.ensureProfile(GAME_VERSION);
      await this.refreshBetaProfileState();
      this.playerPlayTracker = new ActivePlayTracker(this.playerDataStore, {
        version: GAME_VERSION,
        onBetaGranted: () => this.notifyBetaTagGranted(),
        isGameplayReady: () => (
          !this.cinematicManager?.isPlaying
          && !this.gameTutorial?.isOpen()
          && !this.subsoloUI?.tutorial?.isOpen()
          && !this.hudCustomizer?.draft
        )
      });
      this.playerPlayTracker.start();
      await this.playerProfileUi.refresh();
      await this.notifyBetaTagGranted();
    } catch (error) {
      console.error('Não foi possível iniciar o perfil offline do jogador:', error);
      this.playerProfileUi.setStatus(
        `O perfil offline não está disponível neste dispositivo. ${error.message || ''}`.trim(),
        'error'
      );
    }
  }

  setupStartMenu() {
    const startOverlay = document.getElementById('start-overlay');
    const loadingScreen = document.getElementById('loading-screen');
    const loadingFrame = document.getElementById('floristever-loading-frame');
    const storeNameInput = document.getElementById('onboarding-store-name');
    const termsCheckbox = document.getElementById('onboarding-terms-accepted');
    const status = document.getElementById('onboarding-status');
    const options = document.getElementById('onboarding-entry-options');
    const accountSection = document.getElementById('onboarding-account-section');
    const accountButton = document.getElementById('btn-onboarding-account');
    const guestButton = document.getElementById('btn-play-guest');
    const accountBackButton = document.getElementById('btn-onboarding-account-back');
    const termsModal = document.getElementById('modal-terms');
    const termsDocument = document.getElementById('terms-document');
    const termsUpdateModal = document.getElementById('modal-terms-update');
    const termsUpdateStatus = document.getElementById('terms-update-status');
    const termsUpdateAccept = document.getElementById('btn-terms-update-accept');
    const termsUpdateRefuse = document.getElementById('btn-terms-update-refuse');
    const termsUpdateView = document.getElementById('btn-terms-update-view');

    const configureLoadingFrame = () => {
      if (!loadingScreen || !loadingFrame?.contentWindow) return;
      const loader = loadingFrame.contentWindow.FloristLoader;
      if (!loader) return;
      loader.setStatus('A preparar os canteiros…');
      loader.setProgress(8);
      loader.onPlay(() => {
        loadingScreen.classList.add('hidden');
        loadingScreen.setAttribute('aria-busy', 'false');
        window.dispatchEvent(new CustomEvent('floristever:loading-play'));
      });

      const criticalAssets = [
        '/style.css',
        '/settings-personalization.css',
        '/js/main.js',
        '/js/state.js',
        '/js/assets.js',
        '/js/entities/player.js',
        '/js/config/flowers.js',
        '/manifest.json'
      ];
      loader.track(criticalAssets).then(() => {
        loader.setStatus('Tudo florido! Já podes jogar.');
        loader.complete();
      }).catch(() => {
        loader.setStatus('Carregamento concluído. Já podes jogar.');
        loader.complete();
      });
    };
    if (loadingFrame) {
      loadingFrame.addEventListener('load', configureLoadingFrame, { once: true });
      if (loadingFrame.contentDocument?.readyState === 'complete') configureLoadingFrame();
    }

    if (startOverlay) {
      let started = false;
      const startGame = () => {
        if (started) return;
        const name = selectedStoreName();
        if (!name) return;
        state.setStoreName(name);
        try {
          localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
        } catch (error) {
          console.error('Não foi possível guardar a conclusão da integração:', error);
          this.hud.showToast('Não foi possível guardar a conclusão da integração neste dispositivo.', 'error');
        }
        started = true;
        this.unlockAudio();
        soundManager.playClick();
        startOverlay.classList.add('hidden');
        this.startInitialExperience();
      };
      const hasAcceptedCurrentTerms = () => {
        try {
          const acceptance = JSON.parse(localStorage.getItem(TERMS_ACCEPTANCE_KEY) || 'null');
          return isTermsAcceptanceValid(acceptance);
        } catch (error) {
          console.warn('Não foi possível validar a aceitação dos Termos guardada:', error);
          return false;
        }
      };
      const persistTermsDecision = (decision) => {
        const now = new Date().toISOString();
        const data = decision === 'accepted'
          ? { version: TERMS_VERSION, accepted: true, acceptedAt: now, refusedAt: null }
          : { version: TERMS_VERSION, accepted: false, acceptedAt: null, refusedAt: now };
        state.termsAcceptance = data;
        try {
          localStorage.setItem(TERMS_ACCEPTANCE_KEY, JSON.stringify(
            decision === 'accepted'
              ? { version: TERMS_VERSION, accepted: true, acceptedAt: now }
              : { version: TERMS_VERSION, accepted: false, refusedAt: now }
          ));
          state.save();
        } catch (error) {
          console.error('Não foi possível guardar a decisão sobre os Termos:', error);
          if (termsUpdateStatus) {
            termsUpdateStatus.textContent = 'Não foi possível guardar a decisão neste dispositivo.';
          }
          return false;
        }
        return true;
      };
      const showTermsUpdate = () => {
        if (!termsUpdateModal) return;
        termsUpdateModal.classList.remove('hidden');
        document.body.classList.add('terms-update-blocked');
      };
      const hideTermsUpdate = () => {
        termsUpdateModal?.classList.add('hidden');
        document.body.classList.remove('terms-update-blocked');
      };
      termsUpdateView?.addEventListener('click', () => {
        if (!termsModal || !termsDocument) return;
        termsModal.classList.remove('hidden');
        termsDocument.focus();
        if (termsDocument.dataset.loaded === 'true') return;
        termsDocument.textContent = 'A carregar os Termos e Condições...';
        fetch('./FloristEver_Termos_e_Condicoes.md', { cache: 'no-cache' })
          .then((response) => {
            if (!response.ok) throw new Error(`Pedido dos Termos falhou (${response.status}).`);
            return response.text();
          })
          .then((markdown) => {
            renderTermsDocument(markdown, termsDocument);
            termsDocument.dataset.loaded = 'true';
          })
          .catch((error) => {
            console.error('Não foi possível carregar os Termos e Condições:', error);
            termsDocument.textContent = 'Não foi possível carregar os Termos e Condições.';
          });
      });
      termsUpdateAccept?.addEventListener('click', () => {
        if (!persistTermsDecision('accepted')) return;
        hideTermsUpdate();
        if (termsUpdateStatus) termsUpdateStatus.textContent = '';
        startOverlay?.classList.add('hidden');
        this.startInitialExperience();
      });
      termsUpdateRefuse?.addEventListener('click', () => {
        persistTermsDecision('refused');
        if (termsUpdateStatus) {
          termsUpdateStatus.textContent = 'Termos recusados. Não podes jogar enquanto não os aceitares.';
        }
      });
      window.addEventListener('floristever:loading-play', () => {
        if (this.hasLoadedProgress && !hasAcceptedCurrentTerms()) {
          showTermsUpdate();
          return;
        }
        if (isSkipOnboarding) {
          startOverlay?.classList.add('hidden');
          this.startInitialExperience();
          return;
        }
        if (hasAcceptedCurrentTerms()) {
          const onboardingCompleted = localStorage.getItem(ONBOARDING_COMPLETED_KEY) === 'true';
          if (onboardingCompleted || this.hasLoadedProgress) {
            if (!onboardingCompleted) localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
            startOverlay?.classList.add('hidden');
            this.startInitialExperience();
          }
        }
      }, { once: true });
      const showStatus = (message, type = 'error') => {
        if (!status) return;
        status.textContent = message;
        status.dataset.type = type;
      };
      const selectedStoreName = () => {
        let name = storeNameInput?.value.trim().replace(/\s+/g, ' ');
        if (!name) {
          name = state.storeName || 'FloristEver';
          if (storeNameInput) storeNameInput.value = name;
        }
        if (name.length > 28 || /[\u0000-\u001F\u007F]/.test(name)) {
          showStatus('Escreve um nome de loja válido, com até 28 caracteres.');
          storeNameInput?.focus();
          return null;
        }
        return name;
      };
      const acceptTerms = () => {
        if (!termsCheckbox?.checked) {
          showStatus('Tens de aceitar os Termos e Condições e a Política de Privacidade para continuar.');
          termsCheckbox?.focus();
          return false;
        }
        const name = selectedStoreName();
        if (!name) return false;
        try {
          localStorage.setItem(TERMS_ACCEPTANCE_KEY, JSON.stringify({
            version: TERMS_VERSION,
            accepted: true,
            acceptedAt: new Date().toISOString()
          }));
          state.termsAcceptance = {
            version: TERMS_VERSION,
            accepted: true,
            acceptedAt: new Date().toISOString(),
            refusedAt: null
          };
          state.save();
        } catch (error) {
          console.error('Não foi possível guardar a aceitação dos Termos:', error);
          showStatus('Não foi possível registar a aceitação dos Termos neste dispositivo. Verifica o armazenamento e tenta novamente.');
          return false;
        }
        state.setStoreName(name);
        this.onboardingAccountUi.client.syncEnabled = true;
        return true;
      };
      this.acceptOnboardingTerms = acceptTerms;
      this.finishOnboarding = startGame;

      // Pre-inject a store name for skipOnboarding before state.storeName is read
      const isSkipOnboarding = typeof window !== 'undefined' && (
        window.location?.search?.includes('skipOnboarding') ||
        window.location?.search?.includes('dev=1') ||
        window.location?.search?.includes('dev') ||
        window.location?.search?.includes('testMode=full')
      );
      if (isSkipOnboarding && (!state.storeName || state.storeName === '')) {
        state.setStoreName('FloristEver');
      }
      if (storeNameInput) storeNameInput.value = state.storeName || 'FloristEver';
      if (isSkipOnboarding) {
        if (storeNameInput && !storeNameInput.value) storeNameInput.value = 'FloristEver';
        if (termsCheckbox) termsCheckbox.checked = true;
        try {
          localStorage.setItem(TERMS_ACCEPTANCE_KEY, JSON.stringify({
            version: TERMS_VERSION,
            accepted: true,
            acceptedAt: new Date().toISOString()
          }));
          localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
        } catch (_) {}
      }

      guestButton?.addEventListener('click', () => {
        if (!acceptTerms()) return;
        this.onboardingAccountUi.client.syncEnabled = false;
        this.onboardingAccountUi.client.user = null;
        startGame();
      });

      accountButton?.addEventListener('click', async () => {
        if (!acceptTerms()) return;
        options?.classList.add('hidden');
        accountSection?.classList.remove('hidden');
        showStatus('');
        if (this.onboardingAccountUi.client.accessToken) {
          await this.onboardingAccountUi.bootstrap();
        } else {
          this.onboardingAccountUi.formEl?.querySelector('input')?.focus();
        }
      });

      accountBackButton?.addEventListener('click', () => {
        accountSection?.classList.add('hidden');
        options?.classList.remove('hidden');
        showStatus('');
      });

      document.getElementById('btn-view-terms')?.addEventListener('click', async () => {
        if (!termsModal || !termsDocument) return;
        termsModal.classList.remove('hidden');
        termsDocument.focus();
        if (termsDocument.dataset.loaded === 'true') return;
        termsDocument.textContent = 'A carregar os Termos e Condições...';
        try {
          const response = await fetch('./FloristEver_Termos_e_Condicoes.md', { cache: 'no-cache' });
          if (!response.ok) throw new Error(`Pedido dos Termos falhou (${response.status}).`);
          renderTermsDocument(await response.text(), termsDocument);
          termsDocument.dataset.loaded = 'true';
        } catch (error) {
          console.error('Não foi possível carregar os Termos e Condições:', error);
          termsDocument.textContent = 'Não foi possível carregar os Termos e Condições. Verifica a ligação ou tenta novamente.';
        }
      });

      const closeTerms = () => termsModal?.classList.add('hidden');
      document.getElementById('btn-close-terms')?.addEventListener('click', closeTerms);
      termsModal?.addEventListener('click', (event) => {
        if (event.target === termsModal) closeTerms();
      });
      termsModal?.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') closeTerms();
      });

    }
  }

  setupServiceWorkerUpdatePrompt() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;

    const banner = document.getElementById('update-app-banner');
    const updateBtn = document.getElementById('btn-update-app');
    let reloadWhenControllerChanges = false;

    const showBanner = () => {
      if (banner) banner.classList.remove('hidden');
      document.body.classList.add('has-app-update');
    };

    const hideBanner = () => {
      if (banner) banner.classList.add('hidden');
      document.body.classList.remove('has-app-update');
    };

    const activateWaitingWorker = (registration) => {
      if (!registration.waiting) return false;
      state.save();
      if (updateBtn) {
        updateBtn.disabled = true;
        updateBtn.textContent = 'A atualizar...';
      }
      reloadWhenControllerChanges = true;
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      return true;
    };

    const refreshApp = async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration('./sw.js');
        if (!registration) {
          console.warn('Não foi encontrado um registo do service worker para atualizar.');
          return;
        }
        if (activateWaitingWorker(registration)) return;

        if (updateBtn) {
          updateBtn.disabled = true;
          updateBtn.textContent = 'A verificar...';
        }
        await registration.update();
        if (!activateWaitingWorker(registration) && updateBtn) {
          updateBtn.disabled = false;
          updateBtn.textContent = 'Verificar novamente';
        }
      } catch (err) {
        console.error('Não foi possível verificar a atualização da app:', err);
        if (updateBtn) {
          updateBtn.disabled = false;
          updateBtn.textContent = 'Tentar novamente';
        }
      }
    };

    if (updateBtn) {
      updateBtn.addEventListener('click', refreshApp);
    }

    window.addEventListener('focus', async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration('./sw.js');
        if (registration) await registration.update();
      } catch (err) {
        console.warn('Não foi possível verificar atualizações ao regressar à app:', err);
      }
    });

    navigator.serviceWorker.register('./sw.js').then((registration) => {
      registration.update().catch((err) => {
        console.warn('Não foi possível verificar atualizações do service worker:', err);
      });

      if (registration.waiting) {
        showBanner();
      }

      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;

        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            showBanner();
            if (updateBtn) {
              updateBtn.disabled = false;
              updateBtn.textContent = 'Atualizar app';
            }
          }
        });
      });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        hideBanner();
        if (reloadWhenControllerChanges) window.location.reload();
      });
    }).catch((err) => {
      console.error('Não foi possível registar o service worker:', err);
    });
  }

  setupConnectionStatus() {
    const status = document.getElementById('connection-status');
    if (!status) return;

    let hideOnlineStatusTimer;
    const showStatus = (message, stateName) => {
      status.textContent = message;
      status.dataset.state = stateName;
      status.classList.remove('hidden');
    };
    const handleOffline = () => {
      window.clearTimeout(hideOnlineStatusTimer);
      showStatus(
        'Sem ligação à internet. O progresso fica guardado neste dispositivo; conta e sincronização ficam indisponíveis.',
        'offline'
      );
    };
    const handleOnline = () => {
      showStatus('Ligação restabelecida. O progresso continua guardado neste dispositivo.', 'online');
      window.clearTimeout(hideOnlineStatusTimer);
      hideOnlineStatusTimer = window.setTimeout(() => {
        if (navigator.onLine) status.classList.add('hidden');
      }, 5000);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    if (!navigator.onLine) handleOffline();
  }

  showOfflineModal(coinsGained) {
    const modal = document.getElementById('modal-welcome');
    const amountEl = document.getElementById('offline-earned-amount');
    const amountValueEl = document.getElementById('offline-earned-value');
    const acceptBtn = document.getElementById('btn-welcome-accept');

    if (modal && amountEl && amountValueEl) {
      amountValueEl.textContent = `+${coinsGained}`;
      modal.classList.remove('hidden');

      if (acceptBtn) {
        acceptBtn.addEventListener('click', () => {
          soundManager.playCoin();
          modal.classList.add('hidden');
        }, { once: true });
      }
    }
  }

  setupAutosave() {
    // Autosave periódico a cada 10 segundos
    setInterval(() => {
      state.save();
    }, 10000);

    const saveProgress = () => {
      state.save();
    };

    window.addEventListener('pagehide', saveProgress);
    window.addEventListener('beforeunload', saveProgress);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') saveProgress();
    });
  }

  // Loop Principal com Delta Time
  gameLoop(timestamp) {
    if (document.hidden) {
      this.lastAnimationFrameTime = timestamp;
      this.lastFrameTime = timestamp;
      this.renderAccumulatorMs = 0;
      this.simulationAccumulator = 0;
      requestAnimationFrame((t) => this.gameLoop(t));
      return;
    }

    const animationDeltaMs = Math.max(0, timestamp - this.lastAnimationFrameTime);
    this.lastAnimationFrameTime = timestamp;
    this.renderAccumulatorMs += animationDeltaMs;
    const targetFrameMs = 1000 / 60;
    if (this.renderAccumulatorMs < targetFrameMs) {
      requestAnimationFrame((t) => this.gameLoop(t));
      return;
    }
    this.renderAccumulatorMs %= targetFrameMs;

    let dt = (timestamp - this.lastFrameTime) / 1000;
    this.lastFrameTime = timestamp;

    // Clamp para evitar saltos enormes quando o utilizador muda de separador
    if (dt > 0.1) dt = 0.1;

    const monitorPerformance = this.developerTools?.isPerformanceHudEnabled();
    const frameWorkStart = monitorPerformance ? performance.now() : 0;
    const greenhouseActive = this.greenhouse?.isBlockingWorldInput() === true;
    const canSimulate = !this.cinematicManager?.isPlaying && (
      greenhouseActive
      || (
        !this.gameTutorial?.isOpen()
        && !this.subsoloUI?.tutorial?.isOpen()
        && !this.hudCustomizer?.draft
      )
    );
    if (canSimulate) {
      const fixedStep = 1 / 60;
      this.simulationAccumulator = Math.min(this.simulationAccumulator + dt, 0.1);
      while (this.simulationAccumulator >= fixedStep) {
        this.update(fixedStep);
        this.simulationAccumulator -= fixedStep;
      }
    } else {
      this.simulationAccumulator = 0;
    }
    if (canSimulate) {
      const renderStart = monitorPerformance ? performance.now() : 0;
      this.render();
      if (monitorPerformance) {
        const renderEnd = performance.now();
        this.developerTools.recordPerformanceFrame(
          timestamp,
          renderStart - frameWorkStart,
          renderEnd - renderStart,
          this
        );
      }
    }

    requestAnimationFrame((t) => this.gameLoop(t));
  }

  update(dt) {
    if (this.greenhouse?.isBlockingWorldInput()) {
      this.greenhouse.update(dt);
      return;
    }

    this.greenhouse?.updateBackground(dt);

    if (!Number.isFinite(this.player.x) || !Number.isFinite(this.player.y)) {
      this.ensurePlayerVisible();
    }
    this.sceneManager?.update(dt);
    this.subsoloUpdateTimer += dt;
    if (this.subsoloUpdateTimer >= 1) {
      this.subsoloUpdateTimer %= 1;
      state.subsoloManager?.update(1);
    }
    if (this.sceneManager?.isSubsoloActive()) {
      this.subsoloRenderer?.update(dt);
      this.subsoloUI?.update(dt);

      // Movimento 2D do jogador no chão do túnel
      if (!this.touchJoystick.active) {
        let dx = 0;
        let dy = 0;
        if (this.activeKeys.has('KeyW') || this.activeKeys.has('ArrowUp')) dy -= 1;
        if (this.activeKeys.has('KeyS') || this.activeKeys.has('ArrowDown')) dy += 1;
        if (this.activeKeys.has('KeyA') || this.activeKeys.has('ArrowLeft')) dx -= 1;
        if (this.activeKeys.has('KeyD') || this.activeKeys.has('ArrowRight')) dx += 1;
        this.player.setInput(dx, dy);
      }
      const speedMult = state.getPlayerSpeedMultiplier();
      const subsoloBounds = { minX: 110, maxX: 960, minY: 320, maxY: 440 };
      this.player.update(dt, speedMult, subsoloBounds, null);

      const viewW = document.documentElement.clientWidth || window.innerWidth;
      const viewH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      const zoom = this.getSubsoloZoom(viewW, viewH);
      const halfWorldWidth = viewW / (2 * zoom);
      const halfWorldHeight = viewH / (2 * zoom);
      this.camera.targetX = halfWorldWidth * 2 >= this.subsoloRenderer.worldWidth
        ? this.subsoloRenderer.worldWidth / 2
        : Math.max(halfWorldWidth, Math.min(
          this.player.x,
          this.subsoloRenderer.worldWidth - halfWorldWidth
        ));
      this.camera.targetY = halfWorldHeight * 2 >= this.subsoloRenderer.worldHeight
        ? this.subsoloRenderer.worldHeight / 2
        : Math.max(halfWorldHeight, Math.min(
          this.player.y,
          this.subsoloRenderer.worldHeight - halfWorldHeight
        ));
      this.camera.x = lerp(this.camera.x, this.camera.targetX, 5.0 * dt);
      this.camera.y = lerp(this.camera.y, this.camera.targetY, 5.0 * dt);

      // Feedback dinâmico de interação com a estação subterrânea mais próxima
      const px = this.player.x;
      let promptLabel = '';
      if (px <= 165) promptLabel = 'Subir para a Floricultura';
      else if (px <= 350) promptLabel = 'Rodar Dínamo (+15% Energia)';
      else if (px <= 610) promptLabel = 'Cultivo — EM BREVE';
      else if (px <= 780) promptLabel = 'Abrir Estendais de Secagem';
      else if (px <= 925) promptLabel = 'Abrir Bancada de Preparação';
      else promptLabel = 'Abrir Logística e Cofre';

      this.hud?.setInteractionPrompt(Boolean(promptLabel), promptLabel);
      return;
    }
    this.secretCustomerManager?.update(dt, this.sceneManager?.isSurfaceActive());

    this.gameTime += dt;
    this.challengeRefreshTimer += dt;
    if (this.challengeRefreshTimer >= 5) {
      this.challengeRefreshTimer %= 5;
      this.state.getChallenges();
    }
    state.processPayroll();
    const fieldBounds = this.fieldManager.getMapAreaBounds();
    this.mapBoundsRefreshTimer += dt;
    if (this.mapBoundsRefreshTimer >= 0.5) {
      this.mapBoundsRefreshTimer %= 0.5;
      this.mapBounds.minX = Math.min(40, GREENHOUSE_LOCATION.x - 340);
      this.mapBounds.maxX = Math.max(2800, fieldBounds.right + 80);
      this.mapBounds.maxY = Math.max(1200, fieldBounds.bottom + 80);
    }

    // Atualização de teclado para movimento do jogador
    const compostModalOpen = this.compostModal && !this.compostModal.classList.contains('hidden');
    if (this.hudCustomizer?.draft || compostModalOpen) {
      this.player.setInput(0, 0);
    } else if (!this.touchJoystick.active) {
      let dx = 0;
      let dy = 0;
      if (this.activeKeys.has('KeyW') || this.activeKeys.has('ArrowUp')) dy -= 1;
      if (this.activeKeys.has('KeyS') || this.activeKeys.has('ArrowDown')) dy += 1;
      if (this.activeKeys.has('KeyA') || this.activeKeys.has('ArrowLeft')) dx -= 1;
      if (this.activeKeys.has('KeyD') || this.activeKeys.has('ArrowRight')) dx += 1;
      this.player.setInput(dx, dy);
    }

    const didMoveBefore = this.player.isWalking;

    // Atualiza jogador
    const speedMult = state.getPlayerSpeedMultiplier();
    const collisionObstacles = this.getPlayerCollisionObstacles();
    this.player.update(
      dt,
      speedMult,
      this.mapBounds,
      (x, y) => this.canPlayerOccupy(x, y, collisionObstacles)
    );

    if (this.player.isWalking && !didMoveBefore) {
      this.tutorial.markPlayerMoved();
    }

    // Colheita automática de flores sob o jogador
    this.fieldManager.checkPlayerHarvest(this.player.x, this.player.y);

    // Descarregamento de flores no balcão da loja quando próximo
    const counterCenter = {
      x: this.counter.x + this.counter.width / 2,
      y: this.counter.y + this.counter.height / 2
    };
    const distToCounter = distance(this.player.x, this.player.y, counterCenter.x, counterCenter.y);

    if (distToCounter < 75 && state.basket.length > 0) {
      const unloaded = state.unloadBasketToStock();
      if (unloaded > 0) {
        soundManager.playDeposit();
        this.particles.emitFloatingText(this.counter.x + 40, this.counter.y - 10, `+${unloaded} Flores no Stock`, PALETTE.leafGreen);
      }
      if (state.basket.length > 0 && !this.stockCapacityNoticeShown) {
        this.hud.showToast('A loja está cheia. As flores restantes ficam no cesto até haver espaço.', 'basket');
        this.stockCapacityNoticeShown = true;
      }
    } else {
      this.stockCapacityNoticeShown = false;
    }

    // Atualiza indicador de atendimento manual
    const nearbyCompost = this.getNearbyCompost();
    const nearbyBench = this.getNearbyBench();
    const nearbyBetaStatue = this.getNearbyBetaStatue();
    const canServeManually = !state.isEmployeeActive('cashier')
      && distToCounter < 85
      && this.customerManager.hasWaitingCustomer();
    this.hud.setInteractionPrompt(
      this.player.isSeated
        || (nearbyCompost && state.basket.length > 0)
        || nearbyBench
        || nearbyBetaStatue
        || canServeManually,
      this.player.isSeated
        ? 'Levantar-se'
        : nearbyCompost && state.basket.length > 0
          ? 'Escolher flores para o compostor'
          : nearbyBench
            ? 'Sentar no banco'
            : nearbyBetaStatue
              ? 'Ler placa da estátua BETA'
              : 'Atender Cliente'
    );

    // Atualiza entidades
    this.fieldManager.update(dt);
    this.workerManager.update(dt, this.fieldManager);
    this.bouquetWorkerManager.update(dt);
    this.customerManager.update(dt);
    this.indicatorRefreshTimer += dt;
    if (this.indicatorRefreshTimer >= 0.4) {
      this.indicatorRefreshTimer %= 0.4;
      let readyFlowers = 0;
      for (const plot of state.plots) {
        if (!plot.unlocked) continue;
        for (const flower of plot.flowers) {
          if (flower?.progress >= 1) readyFlowers++;
        }
      }
      let waitingCustomers = 0;
      let missingStockOrders = 0;
      for (const customer of this.customerManager.customers) {
        if (customer.state !== 'waiting') continue;
        waitingCustomers++;
        const requestedCounts = Object.create(null);
        for (const flowerId of customer.requestedFlowers) {
          requestedCounts[flowerId] = (requestedCounts[flowerId] || 0) + 1;
        }
        for (const [flowerId, amount] of Object.entries(requestedCounts)) {
          if ((state.stock[flowerId] || 0) < amount) {
            missingStockOrders++;
            break;
          }
        }
      }
      this.hud.updateWorldIndicators(readyFlowers, waitingCustomers, missingStockOrders);
    }
    this.particles.update(dt);

    // Atualiza borboletas e abelhas de ambientação
    this.updateAmbientCreatures(dt);

    // Atualiza câmara suave centrada no jogador
    this.camera.targetX = this.player.x;
    this.camera.targetY = this.player.y;
    this.camera.x = lerp(this.camera.x, this.camera.targetX, 5.0 * dt);
    this.camera.y = lerp(this.camera.y, this.camera.targetY, 5.0 * dt);
  }

  updateAmbientCreatures(dt) {
    for (const c of this.ambientCreatures) {
      if (themeManager.activeTheme && themeManager.effectsReduced) {
        c.x = c.baseX;
        c.y = c.baseY;
        continue;
      }
      c.phase += dt * 3;
      if (c.type === 'butterfly') {
        c.x = c.baseX + Math.sin(c.phase * 0.7) * 45;
        c.y = c.baseY + Math.cos(c.phase * 0.5) * 35;
      } else {
        c.x = c.baseX + Math.sin(c.phase * 1.2) * 25;
        c.y = c.baseY + Math.cos(c.phase * 0.9) * 20;
      }
    }
  }

  render() {
    const viewW = document.documentElement.clientWidth || window.innerWidth;
    const viewH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    themeManager.beginFrame();

    this.ctx.clearRect(0, 0, viewW, viewH);

    if (this.greenhouse?.shouldRenderInterior()) {
      this.greenhouse.render(this.ctx, viewW, viewH);
      return;
    }

    // ── SUBSOLO: renderiza o mundo subterrâneo em vez da superfície ──
    if (this.sceneManager?.isSubsoloActive()) {
      this.ctx.fillStyle = '#171B20';
      this.ctx.fillRect(0, 0, viewW, viewH);
      const zoom = this.getSubsoloZoom(viewW, viewH);
      const visibleBounds = {
        left: this.camera.x - viewW / (2 * zoom),
        right: this.camera.x + viewW / (2 * zoom),
        top: this.camera.y - viewH / (2 * zoom),
        bottom: this.camera.y + viewH / (2 * zoom)
      };
      this.ctx.save();
      this.ctx.translate(viewW / 2, viewH / 2);
      this.ctx.scale(zoom, zoom);
      this.ctx.translate(-this.camera.x, -this.camera.y);
      this.subsoloRenderer?.render(this.ctx, visibleBounds);
      this.ctx.restore();
      if (state.settings.graphicsQuality === 'ultra') this.renderUltraLighting(viewW, viewH, true);
      this.sceneManager.drawTransitionOverlay(this.ctx, viewW, viewH);
      return;
    }

    this.ctx.save();
    // Centra a câmara na tela com zoom
    this.ctx.translate(viewW / 2, viewH / 2);
    this.ctx.scale(this.camera.zoom, this.camera.zoom);
    this.ctx.translate(-this.camera.x, -this.camera.y);
    const zoom = Math.max(this.camera.zoom, 0.1);
    this.visibleWorldBounds = {
      left: this.camera.x - viewW / (2 * zoom),
      right: this.camera.x + viewW / (2 * zoom),
      top: this.camera.y - viewH / (2 * zoom),
      bottom: this.camera.y + viewH / (2 * zoom)
    };

    // 1. Fundo do Terreno e Relva Acolhedora
    this.renderTerrain();
    themeManager.drawLayer(
      this.ctx,
      'drawGardenLayer',
      this.mapBounds,
      themeManager.effectsReduced,
      this.gameTime
    );

    // 2. Caminhos de Terra Batida
    this.renderPaths();
    this.renderGreenhouseVegetation();
    this.renderFieldFence();
    const visibleDecorations = this.getVisibleMapDecorations();
    this.renderMapDecor(visibleDecorations);
    this.renderExpansionZones();
    themeManager.drawLayer(this.ctx, 'drawGardenDecor', visibleDecorations);

    // 2b. Grelha do esgoto: visível desde o início; acesso continua bloqueado por nível.
    this.sceneManager?.drawGrateOnSurface(this.ctx, this.visibleWorldBounds);

    // 3. Edifício da Loja e Balcão
    const shopBounds = this.getShopBuildingBounds();
    if (this.isWorldRectVisible(
      shopBounds.x - 220,
      shopBounds.y - 20,
      shopBounds.x + shopBounds.width + 220,
      shopBounds.y + shopBounds.height + 320
    )) {
      const decorLevel = state.upgrades.shopDecor || 0;
      assetManager.drawShopBuilding(
        this.ctx,
        shopBounds.x,
        shopBounds.y,
        shopBounds.width,
        shopBounds.height,
        decorLevel,
        state.storeName,
        state.upgrades.shopExpansion || 0
      );
      themeManager.drawLayer(this.ctx, 'drawShopDecor', shopBounds.x, shopBounds.y, shopBounds.width, shopBounds.height);
      this.renderShopStockSign();
      this.renderHerbariumExhibitions();
    }

    const hasCashier = state.isEmployeeActive('cashier');
    if (this.isWorldRectVisible(
      this.counter.x,
      this.counter.y - 12,
      this.counter.x + this.counter.width,
      this.counter.y + this.counter.height + 15
    )) {
      assetManager.drawCounter(
        this.ctx,
        this.counter.x,
        this.counter.y,
        this.counter.width,
        this.counter.height,
        hasCashier
      );
    }

    // 4. Parcelas e Flores
    this.fieldManager.draw(this.ctx, this.visibleWorldBounds);
    if (
      this.betaStatueDecoration
      && this.isWorldRectVisible(
        this.betaStatueDecoration.x - 153,
        this.betaStatueDecoration.y - 234,
        this.betaStatueDecoration.x + 153,
        this.betaStatueDecoration.y
      )
    ) {
      drawBetaStatue(
        this.ctx,
        this.betaStatueDecoration.x,
        this.betaStatueDecoration.y,
        { scale: BETA_STATUE_SCALE, time: this.gameTime }
      );
    }

    // 5. Clientes (superfície)
    this.customerManager.draw(this.ctx, this.visibleWorldBounds);

    // 5b. Cliente Secreto (superfície)
    if (state.subsoloManager?.canAccessGrate()) {
      this.secretCustomerManager?.draw(this.ctx, this.visibleWorldBounds);
    }

    // 6. Ajudantes Colhedores
    this.workerManager.draw(this.ctx, this.visibleWorldBounds);
    this.bouquetWorkerManager.draw(this.ctx, this.visibleWorldBounds);

    // 8. Árvores e Elementos de Ambientação
    if (
      this.cachedTreePlotSource !== this.state.plots
      || this.cachedTreePlotCount !== this.state.plots.length
    ) {
      const overlappingTrees = new Set();
      for (const tree of this.trees) {
        for (const plot of this.state.plots) {
          const position = this.fieldManager.getPlotWorldPos(plot.gridX, plot.gridY);
          if (
            tree.x + 48 >= position.x
            && tree.x - 48 <= position.x + this.fieldManager.plotWidth
            && tree.y + 48 >= position.y
            && tree.y - 48 <= position.y + this.fieldManager.plotHeight
          ) {
            overlappingTrees.add(tree);
            break;
          }
        }
      }
      this.treesOverlappingPlots = overlappingTrees;
      this.cachedTreePlotSource = this.state.plots;
      this.cachedTreePlotCount = this.state.plots.length;
    }

    for (const tree of this.trees) {
      if (!this.isWorldRectVisible(tree.x - 52, tree.y - 52, tree.x + 52, tree.y + 52)) continue;
      if (this.treesOverlappingPlots.has(tree)) continue;
      if (state.settings.graphicsQuality === 'ultra') this.renderTreeShadow(tree.x, tree.y);
      assetManager.drawTree(this.ctx, tree.x, tree.y, this.gameTime, themeManager.getTreePalette(tree.x, tree.y));
    }

    for (const c of this.ambientCreatures) {
      if (!this.isWorldRectVisible(c.x - 50, c.y - 45, c.x + 50, c.y + 45)) continue;
      if (themeManager.activeTheme) {
        themeManager.drawLayer(this.ctx, 'drawAmbient', c.type, c.x, c.y, c.phase, c.color, themeManager.effectsReduced);
      } else if (c.type === 'butterfly') {
        assetManager.drawButterfly(this.ctx, c.x, c.y, c.phase, c.color);
      } else {
        assetManager.drawBee(this.ctx, c.x, c.y, c.phase);
      }
    }

    // 9. Partículas (Pétalas, Moedas, Corações)
    this.particles.draw(this.ctx, this.visibleWorldBounds);

    // 10. Jogador por cima dos elementos do terreno e da ambientação
    const cap = state.getBasketCapacity();
    this.player.draw(this.ctx, state.basket.length, cap, state.settings.personalization);

    this.ctx.restore();

    const dayNightLighting = state.settings.dayNightCycle
      ? getDayNightLighting(this.gameTime)
      : null;
    themeManager.drawLayer(this.ctx, 'drawAtmosphere', viewW, viewH, dayNightLighting);
    if (state.settings.graphicsQuality === 'ultra') {
      this.renderUltraLighting(viewW, viewH, false, dayNightLighting);
    }

    // 10. Ciclo completo de dia, pôr do sol, noite e alvorada em todos os temas.
    if (dayNightLighting) this.renderDayNightOverlay(viewW, viewH, dayNightLighting);

    // 11. Overlay de transição de cena (fade in/out)
    this.sceneManager?.drawTransitionOverlay(this.ctx, viewW, viewH);

    this.drawMinimap();
    this.greenhouse?.drawTransition(this.ctx, viewW, viewH);
  }

  renderTreeShadow(x, y) {
    const ctx = this.ctx;
    const phase = (this.gameTime / 360) % 1;
    const night = state.settings.dayNightCycle ? getDayNightLighting(this.gameTime).night : 0;
    const offsetX = Math.cos(phase * Math.PI * 2) * 18;
    const shadowX = x - offsetX;
    const shadowY = y + 32 + Math.sin(phase * Math.PI * 2) * 7;
    const shadow = ctx.createRadialGradient(shadowX, shadowY, 4, shadowX, shadowY, 64);
    shadow.addColorStop(0, `rgba(32, 43, 30, ${0.22 * (1 - night * 0.82)})`);
    shadow.addColorStop(0.55, `rgba(32, 43, 30, ${0.11 * (1 - night * 0.82)})`);
    shadow.addColorStop(1, 'rgba(32, 43, 30, 0)');
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.ellipse(shadowX, shadowY, 54, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  renderUltraLighting(width, height, underground = false, lighting = null) {
    const ctx = this.ctx;
    ctx.save();
    const night = lighting?.night || 0;
    const warmShift = Math.max(lighting?.sunset || 0, lighting?.dawn || 0);
    const glow = ctx.createRadialGradient(
      width * 0.22, height * 0.12, 0,
      width * 0.22, height * 0.12, Math.max(width, height) * 0.88
    );
    const warmAlpha = 0.11 + warmShift * 0.1 - night * 0.055;
    glow.addColorStop(0, underground ? 'rgba(125, 174, 198, 0.10)' : `rgba(255, 222, 157, ${warmAlpha})`);
    glow.addColorStop(0.55, underground ? 'rgba(93, 130, 158, 0.035)' : `rgba(255, 234, 194, ${warmAlpha * 0.26})`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    if (!underground && night > 0.05) {
      const moonlight = ctx.createRadialGradient(
        width * 0.82, height * 0.18, 0,
        width * 0.82, height * 0.18, Math.max(width, height) * 0.75
      );
      moonlight.addColorStop(0, `rgba(140, 176, 220, ${night * 0.10})`);
      moonlight.addColorStop(1, 'rgba(140, 176, 220, 0)');
      ctx.fillStyle = moonlight;
      ctx.fillRect(0, 0, width, height);
    }

    const vignette = ctx.createRadialGradient(
      width / 2, height / 2, Math.min(width, height) * 0.28,
      width / 2, height / 2, Math.max(width, height) * 0.72
    );
    vignette.addColorStop(0, 'rgba(20, 31, 24, 0)');
    vignette.addColorStop(1, underground ? 'rgba(5, 12, 20, 0.16)' : 'rgba(37, 48, 33, 0.12)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  drawMinimap(force = false) {
    const canvas = document.getElementById('minimap-canvas');
    const panel = document.getElementById('map-panel');
    if (!canvas || !panel || panel.classList.contains('hidden')) return;
    const now = performance.now();
    if (!force && now - this.lastMinimapDrawAt < 50) return;
    this.lastMinimapDrawAt = now;

    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    if (width <= 0 || height <= 0) return;
    const pixelRatio = getCanvasPixelRatio(width, height, window.devicePixelRatio);
    const pixelWidth = Math.round(width * pixelRatio);
    const pixelHeight = Math.round(height * pixelRatio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const palette = themeManager.palette;
    const inset = 7;
    const worldWidth = this.mapBounds.maxX - this.mapBounds.minX;
    const worldHeight = this.mapBounds.maxY;
    const mapX = (x) => inset + (x - this.mapBounds.minX) / worldWidth * (width - inset * 2);
    const mapY = (y) => inset + y / worldHeight * (height - inset * 2);
    const mapWidth = (value) => value / worldWidth * (width - inset * 2);
    const mapHeight = (value) => value / worldHeight * (height - inset * 2);

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = palette.minimapGrass || palette.grassLight;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = palette.pathSurface || '#E8C96F';
    ctx.beginPath();
    ctx.roundRect(mapX(0), mapY(185), mapWidth(440), mapHeight(62), 5);
    ctx.fill();
    const fieldBounds = this.fieldManager.getMapAreaBounds();
    ctx.beginPath();
    ctx.roundRect(
      mapX(fieldBounds.left),
      mapY(fieldBounds.top),
      mapWidth(fieldBounds.right - fieldBounds.left),
      mapHeight(fieldBounds.bottom - fieldBounds.top),
      5
    );
    ctx.fill();
    const { maxGridX, maxGridY } = this.fieldManager.getGridBounds();
    const plotStepX = this.fieldManager.plotWidth + this.fieldManager.gapX;
    const plotStepY = this.fieldManager.plotHeight + this.fieldManager.gapY;
    const fieldRight = this.fieldManager.originX + maxGridX * plotStepX + this.fieldManager.plotWidth;
    const fieldBottom = this.fieldManager.originY + maxGridY * plotStepY + this.fieldManager.plotHeight;
    const roadLeftX = this.fieldManager.originX - 50;
    const roadRightX = fieldRight + 24;
    const roadBottomY = fieldBottom + 24;
    const roadTopY = this.getRightRoadTopY(this.getRoadLayout());
    const mapPath = new Path2D();
    mapPath.moveTo(mapX(0), mapY(218));
    mapPath.lineTo(mapX(roadLeftX), mapY(218));
    mapPath.lineTo(mapX(roadLeftX), mapY(roadBottomY));
    mapPath.lineTo(mapX(roadRightX), mapY(roadBottomY));
    mapPath.lineTo(mapX(roadRightX), mapY(roadTopY));
    const greenhouse = GREENHOUSE_LOCATION;
    if (greenhouse) {
      mapPath.moveTo(mapX(roadLeftX), mapY(218));
      mapPath.bezierCurveTo(
        mapX(150), mapY(235),
        mapX(0), mapY(300),
        mapX(-180), mapY(320)
      );
      mapPath.bezierCurveTo(
        mapX(-420), mapY(345),
        mapX(-540), mapY(280),
        mapX(-690), mapY(365)
      );
      mapPath.bezierCurveTo(
        mapX(-650), mapY(410),
        mapX(-650), mapY(480),
        mapX(-690), mapY(520)
      );
      mapPath.bezierCurveTo(
        mapX(-690), mapY(590),
        mapX(-780), mapY(650),
        mapX(-900), mapY(650)
      );
      mapPath.bezierCurveTo(
        mapX(-900), mapY(640),
        mapX(-900), mapY(600),
        mapX(greenhouse.x), mapY(greenhouse.y + 125)
      );
    }

    const pathSegments = getGardenPathSegments(this.state.plots, {
      originX: this.fieldManager.originX,
      originY: this.fieldManager.originY,
      plotWidth: this.fieldManager.plotWidth,
      plotHeight: this.fieldManager.plotHeight,
      gapX: this.fieldManager.gapX,
      gapY: this.fieldManager.gapY,
      leftExtent: roadLeftX,
      rightExtent: fieldRight
    });
    const gardenPath = new Path2D();
    for (const path of [...pathSegments.vertical, ...pathSegments.horizontal]) {
      const centerX = path.x + path.width / 2;
      const centerY = path.y + path.height / 2;
      if (path.width < path.height) {
        gardenPath.moveTo(mapX(centerX), mapY(path.y));
        gardenPath.lineTo(mapX(centerX), mapY(path.y + path.height));
      } else {
        gardenPath.moveTo(mapX(path.x), mapY(centerY));
        gardenPath.lineTo(mapX(path.x + path.width), mapY(centerY));
      }
    }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 1;
    ctx.strokeStyle = palette.pathEarth || '#986947';
    ctx.lineWidth = Math.max(2, mapWidth(58));
    ctx.stroke(mapPath);
    ctx.lineWidth = Math.max(2, mapWidth(36));
    ctx.stroke(gardenPath);
    ctx.strokeStyle = palette.pathSoil || '#BF9462';
    ctx.lineWidth = Math.max(2, mapWidth(50));
    ctx.stroke(mapPath);
    ctx.lineWidth = Math.max(2, mapWidth(34));
    ctx.stroke(gardenPath);
    ctx.strokeStyle = palette.pathSurface || '#D7BF8B';
    ctx.lineWidth = Math.max(1, mapWidth(42));
    ctx.stroke(mapPath);
    ctx.lineWidth = Math.max(1, mapWidth(32));
    ctx.stroke(gardenPath);
    ctx.restore();

    ctx.fillStyle = palette.minimapShop || palette.earthBrown;
    const shopBounds = this.getShopBuildingBounds();
    ctx.fillRect(mapX(shopBounds.x), mapY(shopBounds.y), mapWidth(shopBounds.width), mapHeight(shopBounds.height));
    ctx.fillStyle = palette.minimapCounter || palette.sunYellow;
    ctx.fillRect(mapX(this.counter.x), mapY(this.counter.y), Math.max(3, mapWidth(this.counter.width)), Math.max(2, mapHeight(this.counter.height)));

    for (const plot of this.state.plots) {
      const position = this.fieldManager.getPlotWorldPos(plot.gridX, plot.gridY);
      ctx.fillStyle = plot.unlocked ? (palette.minimapPlot || palette.leafGreen) : '#F7C948';
      ctx.fillRect(mapX(position.x), mapY(position.y), mapWidth(this.fieldManager.plotWidth), mapHeight(this.fieldManager.plotHeight));
      ctx.strokeStyle = plot.unlocked ? (palette.minimapPlotBorder || palette.deepGreen) : '#A36A13';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mapX(position.x), mapY(position.y), mapWidth(this.fieldManager.plotWidth), mapHeight(this.fieldManager.plotHeight));
    }

    ctx.fillStyle = '#5FA36B';
    ctx.beginPath();
    ctx.arc(mapX(GREENHOUSE_LOCATION.x), mapY(GREENHOUSE_LOCATION.y), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFDF8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const viewW = document.documentElement.clientWidth || window.innerWidth;
    const viewH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const visibleWorldWidth = viewW / this.camera.zoom;
    const visibleWorldHeight = viewH / this.camera.zoom;
    ctx.strokeStyle = palette.minimapView || 'rgba(47, 93, 74, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      mapX(this.camera.x - visibleWorldWidth / 2),
      mapY(this.camera.y - visibleWorldHeight / 2),
      mapWidth(visibleWorldWidth),
      mapHeight(visibleWorldHeight)
    );

    ctx.beginPath();
    ctx.arc(mapX(this.player.x), mapY(this.player.y), 4, 0, Math.PI * 2);
    ctx.fillStyle = palette.minimapPlayer || palette.raspberryPink;
    ctx.fill();
    ctx.strokeStyle = '#FFFDF8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  renderTerrain() {
    const palette = themeManager.palette;
    const fieldBounds = this.fieldManager.getMapAreaBounds();
    const maxX = Math.max(this.mapBounds.maxX, fieldBounds.right);
    const maxY = Math.max(this.mapBounds.maxY, fieldBounds.bottom);
    const detailStep = state.settings.graphicsQuality === 'low' ? 1.8 : 1;
    const terrainKey = [
      palette.grassLight,
      palette.terrainPatchLight,
      palette.terrainPatchDark,
      palette.terrainPatchAccent,
      palette.terrainTuft,
      detailStep,
      maxX,
      maxY
    ].join('|');

    if (this.cachedTerrainCanvas && this.cachedTerrainKey === terrainKey) {
      this.ctx.drawImage(this.cachedTerrainCanvas, -1000, -50);
      return;
    }

    const terrainWidth = Math.ceil(maxX + 1000);
    const terrainHeight = Math.ceil(maxY + 50);
    const offscreen = document.createElement('canvas');
    offscreen.width = Math.max(1, terrainWidth);
    offscreen.height = Math.max(1, terrainHeight);
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;
    ctx.translate(1000, 50);
    ctx.fillStyle = palette.grassLight;
    ctx.fillRect(-1000, -50, terrainWidth, terrainHeight);

    // Variações de relva subtis para quebrar o fundo sem competir com os canteiros.
    const patchStepX = 245 * detailStep;
    const patchStepY = 215 * detailStep;
    const firstPatchX = 130;
    const firstPatchY = 125;
    const lastPatchX = maxX + 125;
    const lastPatchY = maxY + 125;
    for (let x = firstPatchX; x < lastPatchX; x += patchStepX) {
      for (let y = firstPatchY; y < lastPatchY; y += patchStepY) {
        const offsetX = (x * 7 + y * 3) % 72;
        const offsetY = (y * 5 + x * 2) % 58;
        ctx.beginPath();
        ctx.ellipse(x + offsetX, y + offsetY, 48, 28, (x % 3) * 0.12, 0, Math.PI * 2);
        ctx.fillStyle = (x + y) % 2 === 0
          ? (palette.terrainPatchLight || 'rgba(255, 246, 229, 0.12)')
          : (palette.terrainPatchDark || 'rgba(95, 163, 107, 0.09)');
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(x + offsetX + 35, y + offsetY + 20, 22, 12, 0.2, 0, Math.PI * 2);
        ctx.fillStyle = palette.terrainPatchAccent || 'rgba(247, 201, 72, 0.07)';
        ctx.fill();
      }
    }

    // Pequenas tufas de relva distribuídas também pelas expansões.
    ctx.fillStyle = palette.terrainTuft || 'rgba(47, 93, 74, 0.32)';
    const tuftStepX = 140 * detailStep;
    const tuftStepY = 120 * detailStep;
    const firstTuftX = 120;
    const firstTuftY = 100;
    const lastTuftX = maxX + 60;
    const lastTuftY = maxY + 60;
    for (let x = firstTuftX; x < lastTuftX; x += tuftStepX) {
      for (let y = firstTuftY; y < lastTuftY; y += tuftStepY) {
        const ox = (x * 7) % 50;
        const oy = (y * 5) % 40;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, 3, 0, Math.PI * 2);
        ctx.arc(x + ox + 5, y + oy - 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    this.cachedTerrainCanvas = offscreen;
    this.cachedTerrainKey = terrainKey;
    this.ctx.drawImage(offscreen, -1000, -50);
  }

  getRoadLayout() {
    const fm = this.fieldManager;
    const { maxGridX, maxGridY } = fm.getGridBounds();
    const stepX = fm.plotWidth + fm.gapX;
    const stepY = fm.plotHeight + fm.gapY;
    const fieldRight = fm.originX + maxGridX * stepX + fm.plotWidth;
    const fieldBottom = fm.originY + maxGridY * stepY + fm.plotHeight;

    const distance = Math.max(ROAD_DISTANCE, Math.max(fm.gapX, fm.gapY) / 2 + 6);
    const left = fm.originX - distance;
    const right = fieldRight + distance;
    const bottom = fieldBottom + distance;

    // Raio máximo que cabe na geometria (campos pequenos não deixam curvas enormes)
    const radius = Math.max(
      8,
      Math.min(ROAD_CORNER_RADIUS, (right - left) / 2, (bottom - 218) / 2, (bottom - 420) / 2)
    );
    const exitY = Math.min(420, bottom - 2 * radius);

    // Canto superior esquerdo: reduz o raio até o canto do 1.º canteiro ficar dentro da estrada
    let topLeftRadius = Math.min(radius, (bottom - 218) / 2);
    while (
      topLeftRadius > 20
      && Math.hypot(distance + topLeftRadius, fm.originY - 218 - topLeftRadius) > topLeftRadius + 26
    ) {
      topLeftRadius -= 2;
    }

    return { fieldRight, fieldBottom, stepX, stepY, left, right, bottom, radius, topLeftRadius, exitY };
  }

  // A espinha sobe até ao topo do jardim, ligando também o primeiro corredor.
  getRightRoadTopY(layout) {
    let top = Infinity;
    for (const path of this.cachedPathSegments?.horizontal || []) {
      const centerY = path.y + path.height / 2;
      if (centerY < top) top = centerY;
    }
    return Math.min(Number.isFinite(top) ? top : layout.exitY, this.fieldManager.originY);
  }

  renderPaths() {
    const ctx = this.ctx;
    const fm = this.fieldManager;
    const palette = themeManager.palette;
    const reduced = themeManager.effectsReduced;
    const layout = this.getRoadLayout();
    const greenhouse = GREENHOUSE_LOCATION;

    // ── Segmentos do jardim (atualiza lista se mudaram as parcelas) ──
    if (this.cachedPathPlots !== this.state.plots || this.cachedPathPlotCount !== this.state.plots.length) {
      this.cachedPathSegments = getGardenPathSegments(this.state.plots, {
        originX: fm.originX,
        originY: fm.originY,
        plotWidth: fm.plotWidth,
        plotHeight: fm.plotHeight,
        gapX: fm.gapX,
        gapY: fm.gapY,
        leftExtent: layout.left,
        rightExtent: layout.right
      });
      this.cachedPathPlots = this.state.plots;
      this.cachedPathPlotCount = this.state.plots.length;
      this.cachedPathSegmentsVersion = (this.cachedPathSegmentsVersion || 0) + 1;
    }

    // Chave única para invalidar o offscreen canvas quando caminhos, canteiros ou temas mudarem
    const pathsKey = [
      layout.left, layout.right, layout.bottom, layout.radius, layout.topLeftRadius, layout.exitY,
      greenhouse ? `${greenhouse.x},${greenhouse.y}` : '-',
      this.state.plots.length,
      this.cachedPathSegmentsVersion,
      palette.pathEarth || '#986947',
      palette.pathSoil || '#BF9462',
      palette.pathSurface || '#D7BF8B',
      reduced ? 'red' : 'full'
    ].join('|');

    if (this.cachedPathsCanvas && this.cachedPathsKey === pathsKey) {
      const b = this.cachedPathsBounds;
      if (this.isWorldRectVisible(b.minX, b.minY, b.maxX, b.maxY)) {
        ctx.drawImage(this.cachedPathsCanvas, b.minX, b.minY);
      }
      return;
    }

    // Calcular limites geométricos de todos os caminhos
    const fieldBounds = fm.getMapAreaBounds();
    const minX = Math.min(-1000, layout.left - 100, greenhouse ? greenhouse.x - 100 : 0, fieldBounds.left - 50);
    const maxX = Math.max(this.mapBounds.maxX + 100, layout.right + 200, fieldBounds.right + 100);
    const minY = Math.min(-50, fm.originY - 50, layout.bottom - 150);
    const maxY = Math.max(this.mapBounds.maxY + 100, layout.bottom + 150, fieldBounds.bottom + 100);
    const width = Math.ceil(maxX - minX);
    const height = Math.ceil(maxY - minY);

    if (width <= 0 || height <= 0) return;

    const offscreen = document.createElement('canvas');
    offscreen.width = width;
    offscreen.height = height;
    const offCtx = offscreen.getContext('2d');
    if (!offCtx) return;

    offCtx.translate(-minX, -minY);

    // ── Estrada principal ──
    // Percurso contínuo: esquerda → fundo → lado direito, subindo até ao corredor
    // mais alto e curvando para dentro dele. Sem ramo a virar para a direita.
    const roadTopY = this.getRightRoadTopY(layout);
    const topRightRadius = Math.max(
      0,
      Math.min(
        ROAD_TOP_RIGHT_CORNER_RADIUS,
        layout.radius,
        layout.bottom - layout.radius - roadTopY - 1
      )
    );
    const road = new Path2D();
    road.moveTo(0, 218);
    road.arcTo(layout.left, 218, layout.left, layout.bottom, layout.topLeftRadius);
    road.arcTo(layout.left, layout.bottom, layout.right, layout.bottom, layout.radius);
    road.arcTo(layout.right, layout.bottom, layout.right, roadTopY + topRightRadius, layout.radius);
    road.lineTo(layout.right, roadTopY + topRightRadius);
    if (topRightRadius > 0) {
      road.arcTo(layout.right, roadTopY, layout.right - topRightRadius, roadTopY, topRightRadius);
    }
    road.lineTo(layout.right - topRightRadius, roadTopY);
    if (greenhouse) {
      road.moveTo(layout.left - layout.topLeftRadius, 218);
      road.bezierCurveTo(150, 235, 0, 300, -180, 320);
      road.bezierCurveTo(-420, 345, -540, 280, -690, 365);
      road.bezierCurveTo(-650, 410, -650, 480, -690, 520);
      road.bezierCurveTo(-690, 590, -780, 650, -900, 650);
      road.bezierCurveTo(-900, 640, -900, 600, greenhouse.x, greenhouse.y + 125);
    }

    // Corredores verticais e horizontais completos
    const gardenV = new Path2D();
    const gardenH = new Path2D();
    for (const path of this.cachedPathSegments.vertical) {
      const centerX = path.x + path.width / 2;
      gardenV.moveTo(centerX, Math.max(path.y, fm.originY + CORRIDOR_OVERLAP));
      gardenV.lineTo(centerX, path.y + path.height);
    }
    for (const path of this.cachedPathSegments.horizontal) {
      const centerY = path.y + path.height / 2;
      gardenH.moveTo(path.x, centerY);
      gardenH.lineTo(path.x + path.width, centerY);
    }

    const earth = palette.pathEarth || '#986947';
    const soil = palette.pathSoil || '#BF9462';
    const surface = palette.pathSurface || '#D7BF8B';

    const widthV = fm.gapX + 2 * CORRIDOR_OVERLAP;
    const widthH = fm.gapY + 2 * CORRIDOR_OVERLAP;

    const layer = (color, roadWidth, delta, alpha = 1) => {
      offCtx.globalAlpha = alpha;
      offCtx.strokeStyle = color;
      offCtx.lineWidth = roadWidth;
      offCtx.stroke(road);
      offCtx.lineWidth = Math.max(6, widthV + delta);
      offCtx.stroke(gardenV);
      offCtx.lineWidth = Math.max(6, widthH + delta);
      offCtx.stroke(gardenH);
    };

    const specks = (color, strokeW, off, offset, alpha) => {
      offCtx.globalAlpha = alpha;
      offCtx.strokeStyle = color;
      offCtx.setLineDash([0.1, off]);
      offCtx.lineDashOffset = offset;
      offCtx.lineWidth = strokeW;
      offCtx.stroke(road);
      offCtx.stroke(gardenV);
      offCtx.stroke(gardenH);
      offCtx.setLineDash([]);
      offCtx.lineDashOffset = 0;
    };

    offCtx.save();
    offCtx.lineCap = 'round';
    offCtx.lineJoin = 'round';

    layer(soil, 66, 6, 0.22);
    layer(soil, 58, 2, 0.5);
    layer(soil, 52, 0);
    layer(surface, 42, -8);
    layer('rgba(255, 255, 255, 0.12)', 28, -26);

    if (!reduced) {
      specks(earth, 3.4, 17, 0, 0.45);
      specks(earth, 2.6, 29, 9, 0.4);
      specks('#FFFFFF', 3, 23, 14, 0.4);
    }

    offCtx.globalAlpha = 1;
    offCtx.restore();

    this.cachedPathsCanvas = offscreen;
    this.cachedPathsBounds = { minX, minY, maxX, maxY };
    this.cachedPathsKey = pathsKey;

    if (this.isWorldRectVisible(minX, minY, maxX, maxY)) {
      ctx.drawImage(offscreen, minX, minY);
    }
  }

  renderGreenhouseVegetation() {
    const greenhouse = GREENHOUSE_LOCATION;
    if (!this.visibleWorldBounds) return;
    const { x, y } = greenhouse;
    const palette = themeManager.palette;
    const leafColor = palette.leafGreen || '#5FA36B';
    const flowerColors = [
      palette.peonyPink || '#F4A6B8',
      palette.sunYellow || '#F7C948',
      palette.lavender || '#B7A3E3'
    ];
    const clusters = [
      [-120, 315, -1], [-510, 325, 1], [-690, 515, -1], [-880, 635, 1],
      [x - 194, y - 50, -1], [x - 190, y + 75, -1],
      [x + 192, y - 48, 1], [x + 190, y + 75, 1],
      [x - 138, y + 120, -1], [x + 138, y + 120, 1]
    ];

    for (const [clusterX, clusterY, direction] of clusters) {
      if (
        clusterX < this.visibleWorldBounds.left - 40
        || clusterX > this.visibleWorldBounds.right + 40
        || clusterY < this.visibleWorldBounds.top - 40
        || clusterY > this.visibleWorldBounds.bottom + 40
      ) continue;

      this.ctx.save();
      this.ctx.strokeStyle = palette.deepGreen || '#2F5D4A';
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.moveTo(clusterX, clusterY + 12);
      this.ctx.quadraticCurveTo(
        clusterX + direction * 2,
        clusterY + 3,
        clusterX + direction * 8,
        clusterY - 8
      );
      this.ctx.moveTo(clusterX + 5, clusterY + 12);
      this.ctx.quadraticCurveTo(
        clusterX + direction * 4,
        clusterY + 7,
        clusterX - direction * 4,
        clusterY - 3
      );
      this.ctx.stroke();
      this.ctx.fillStyle = leafColor;
      for (const [leafX, leafY, rotation] of [
        [direction * -2, 7, -0.7],
        [direction * 4, 2, 0.7],
        [direction * 7, -5, -0.6]
      ]) {
        this.ctx.beginPath();
        this.ctx.ellipse(
          clusterX + leafX,
          clusterY + leafY,
          7,
          3.5,
          rotation,
          0,
          Math.PI * 2
        );
        this.ctx.fill();
      }
      for (let petal = 0; petal < 5; petal++) {
        const angle = petal * Math.PI * 2 / 5;
        this.ctx.beginPath();
        this.ctx.arc(
          clusterX + direction * 8 + Math.cos(angle) * 4,
          clusterY - 8 + Math.sin(angle) * 4,
          2.8,
          0,
          Math.PI * 2
        );
        this.ctx.fillStyle = flowerColors[
          (Math.round(clusterX + clusterY) + petal) % flowerColors.length
        ];
        this.ctx.fill();
      }
      this.ctx.beginPath();
      this.ctx.arc(clusterX + direction * 8, clusterY - 8, 2.2, 0, Math.PI * 2);
      this.ctx.fillStyle = palette.cream || '#FFF6E5';
      this.ctx.fill();
      this.ctx.restore();
    }
  }

  renderFieldFence() {
    const ctx = this.ctx;
    const theme = themeManager.activeTheme;
    const plots = this.state.plots;
    if (plots.length === 0) return;

    const stepY = this.fieldManager.plotHeight + this.fieldManager.gapY;
    const { maxGridX, maxGridY } = this.fieldManager.getGridBounds();
    const visible = this.visibleWorldBounds;
    const right = this.fieldManager.originX
      + maxGridX * (this.fieldManager.plotWidth + this.fieldManager.gapX)
      + this.fieldManager.plotWidth + 16;
    const left = this.fieldManager.originX - 16;
    const top = this.fieldManager.originY - 26;
    const bottom = this.fieldManager.originY + maxGridY * stepY + this.fieldManager.plotHeight + 42;

    const drawHorizontal = (x1, x2, y) => {
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
      for (let x = x1; x <= x2; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, y - 7);
        ctx.lineTo(x, y + 7);
        ctx.stroke();
      }
    };

    const drawVertical = (x, y1, y2, gates) => {
      const intervals = [];
      let start = y1;
      for (const gate of gates.sort((a, b) => a[0] - b[0])) {
        if (gate[0] > start) intervals.push([start, gate[0]]);
        start = Math.max(start, gate[1]);
      }
      if (start < y2) intervals.push([start, y2]);

      for (const [from, to] of intervals) {
        ctx.beginPath();
        ctx.moveTo(x, from);
        ctx.lineTo(x, to);
        ctx.stroke();
        for (let y = from; y <= to; y += 28) {
          ctx.beginPath();
          ctx.moveTo(x - 7, y);
          ctx.lineTo(x + 7, y);
          ctx.stroke();
        }
      }
    };

    const gates = [];
    if (visible.top <= 238 && visible.bottom >= 198) gates.push([198, 238]);
    const fieldBottom = this.fieldManager.originY
      + maxGridY * stepY
      + this.fieldManager.plotHeight;
    const perimeterRoadCenterY = fieldBottom + 24;
    gates.push([perimeterRoadCenterY - 25, perimeterRoadCenterY + 25]);
    const gateOffset = this.fieldManager.originY + this.fieldManager.plotHeight + this.fieldManager.gapY / 2;
    const firstVisibleRow = Math.max(0, Math.floor((visible.top - gateOffset) / stepY) - 1);
    const lastVisibleRow = Math.min(maxGridY, Math.ceil((visible.bottom - gateOffset) / stepY) + 1);
    for (let row = firstVisibleRow; row <= lastVisibleRow; row++) {
      const y = this.fieldManager.originY + row * stepY + this.fieldManager.plotHeight + this.fieldManager.gapY / 2;
      gates.push([y - 18, y + 18]);
    }

    // Abre a vedação ao longo da espinha contínua do lado direito.
    const rightGates = [...gates];
    const rightRoadLayout = this.getRoadLayout();
    const rightRoadTopY = this.getRightRoadTopY(rightRoadLayout);
    rightGates.push([
      rightRoadTopY - ROAD_FENCE_GATE_HALF_WIDTH,
      rightRoadLayout.bottom + ROAD_FENCE_GATE_HALF_WIDTH
    ]);

    ctx.save();
    ctx.strokeStyle = theme?.fenceColor || 'rgba(139, 94, 60, 0.68)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);
    if (visible.top <= top + 8 && visible.bottom >= top - 8) {
      const topRightRadius = Math.max(
        0,
        Math.min(
          ROAD_TOP_RIGHT_CORNER_RADIUS,
          rightRoadLayout.radius,
          rightRoadLayout.bottom - rightRoadLayout.radius - rightRoadTopY - 1
        )
      );
      const topGateCenter = rightRoadLayout.right - topRightRadius;
      const topGateStart = Math.max(left, topGateCenter - ROAD_FENCE_GATE_HALF_WIDTH);
      const topGateEnd = Math.min(right, topGateCenter + ROAD_FENCE_GATE_HALF_WIDTH);
      if (rightRoadTopY - ROAD_FENCE_GATE_HALF_WIDTH <= top && topGateStart < topGateEnd) {
        if (topGateStart > left) drawHorizontal(left, topGateStart, top);
        if (topGateEnd < right) drawHorizontal(topGateEnd, right, top);
      } else {
        drawHorizontal(left, right, top);
      }
    }
    const verticalTop = Math.max(top, visible.top - 8);
    const verticalBottom = Math.min(bottom, visible.bottom + 8);
    if (verticalBottom > verticalTop) {
      drawVertical(left, verticalTop, verticalBottom, gates);
      drawVertical(right, verticalTop, verticalBottom, rightGates);
    }
    ctx.restore();
  }

  getShopBuildingBounds() {
    const expansionLevel = this.state.upgrades.shopExpansion || 0;
    const { width, height } = getShopExpansionVisualSize(
      expansionLevel,
      this.shopBuilding.width,
      this.shopBuilding.height
    );
    return {
      x: this.shopBuilding.x + (this.shopBuilding.width - width) / 2,
      y: this.shopBuilding.y + this.shopBuilding.height - height,
      width,
      height
    };
  }

  getPlayerCollisionObstacles() {
    const plots = this.state.plots;
    const shopExpansion = this.state.upgrades.shopExpansion || 0;
    if (
      this.collisionObstacles
      && this.collisionPlots === plots
      && this.collisionPlotCount === plots.length
      && this.collisionShopExpansion === shopExpansion
    ) {
      return this.collisionObstacles;
    }

    const obstacles = [];
    const shop = this.getShopBuildingBounds();
    obstacles.push({
      type: 'rect',
      x: shop.x - 10,
      y: shop.y - 12,
      width: shop.width + 20,
      height: Math.max(0, this.counter.y - shop.y + 4)
    });

    const greenhouse = GREENHOUSE_LOCATION;
    obstacles.push(
      { type: 'rect', x: greenhouse.x - 178, y: greenhouse.y - 91, width: 356, height: 22 },
      { type: 'rect', x: greenhouse.x - 178, y: greenhouse.y - 69, width: 22, height: 168 },
      { type: 'rect', x: greenhouse.x + 156, y: greenhouse.y - 69, width: 22, height: 168 },
      { type: 'rect', x: greenhouse.x - 178, y: greenhouse.y + 77, width: 126, height: 22 },
      { type: 'rect', x: greenhouse.x + 52, y: greenhouse.y + 77, width: 126, height: 22 },
      { type: 'rect', x: greenhouse.x - 52, y: greenhouse.y + 28, width: 104, height: 74 }
    );

    for (const tree of this.trees) {
      obstacles.push({ type: 'circle', x: tree.x, y: tree.y + 4, radius: 28 });
    }

    for (const decor of this.mapDecor) {
      if (decor.type === 'flowerBed') {
        obstacles.push({ type: 'rect', x: decor.x - 24, y: decor.y - 13, width: 100, height: 38 });
      } else if (decor.type === 'bench') {
        obstacles.push({ type: 'rect', x: decor.x - 50, y: decor.y - 17, width: 100, height: 42 });
      } else if (decor.type === 'sign') {
        const signLeft = decor.x + (decor.direction === 'left' ? -48 : -22);
        obstacles.push({ type: 'rect', x: signLeft, y: decor.y - 48, width: 70, height: 62 });
      } else if (decor.type === 'compost') {
        obstacles.push({ type: 'rect', x: decor.x - 23, y: decor.y - 28, width: 46, height: 44 });
      } else if (decor.type === 'stones') {
        for (let index = 0; index < decor.count; index++) {
          obstacles.push({
            type: 'circle',
            x: decor.x + index * decor.spacing,
            y: decor.y + (index % 2 === 0 ? 0 : 7),
            radius: 9
          });
        }
      } else if (decor.type === 'birdbath') {
        obstacles.push({ type: 'circle', x: decor.x, y: decor.y + 4, radius: 22 });
      }
    }

    const plotsByGrid = new Map();
    const unlockedPlotBounds = plots
      .filter((plot) => plot.unlocked)
      .map((plot) => ({
        ...this.fieldManager.getPlotWorldPos(plot.gridX, plot.gridY),
        width: this.fieldManager.plotWidth,
        height: this.fieldManager.plotHeight
      }));
    const collidableObjects = obstacles.filter((obstacle) => {
      const bounds = obstacle.type === 'circle'
        ? {
            left: obstacle.x - obstacle.radius,
            right: obstacle.x + obstacle.radius,
            top: obstacle.y - obstacle.radius,
            bottom: obstacle.y + obstacle.radius
          }
        : {
            left: obstacle.x,
            right: obstacle.x + obstacle.width,
            top: obstacle.y,
            bottom: obstacle.y + obstacle.height
          };
      return !unlockedPlotBounds.some((plot) => (
        bounds.right > plot.x
        && bounds.left < plot.x + plot.width
        && bounds.bottom > plot.y
        && bounds.top < plot.y + plot.height
      ));
    });

    for (const plot of plots) {
      if (!plot.unlocked) plotsByGrid.set(`${plot.gridX},${plot.gridY}`, plot);
    }

    this.collisionObstacles = { objects: collidableObjects, plotsByGrid };
    this.collisionPlots = plots;
    this.collisionPlotCount = plots.length;
    this.collisionShopExpansion = shopExpansion;
    return this.collisionObstacles;
  }

  canPlayerOccupy(x, y, collisionObstacles) {
    const radius = this.player.radius;
    for (const obstacle of collisionObstacles.objects) {
      if (obstacle.type === 'circle') {
        const dx = x - obstacle.x;
        const dy = y - obstacle.y;
        const combinedRadius = radius + obstacle.radius;
        if (dx * dx + dy * dy < combinedRadius * combinedRadius) return false;
        continue;
      }

      const closestX = clamp(x, obstacle.x, obstacle.x + obstacle.width);
      const closestY = clamp(y, obstacle.y, obstacle.y + obstacle.height);
      const dx = x - closestX;
      const dy = y - closestY;
      if (dx * dx + dy * dy < radius * radius) return false;
    }

    const stepX = this.fieldManager.plotWidth + this.fieldManager.gapX;
    const stepY = this.fieldManager.plotHeight + this.fieldManager.gapY;
    const column = Math.floor((x - this.fieldManager.originX) / stepX);
    const row = Math.floor((y - this.fieldManager.originY) / stepY);
    for (let gridY = Math.max(0, row - 1); gridY <= row + 1; gridY++) {
      for (let gridX = Math.max(0, column - 1); gridX <= column + 1; gridX++) {
        if (!collisionObstacles.plotsByGrid.has(`${gridX},${gridY}`)) continue;
        const plot = this.fieldManager.getPlotWorldPos(gridX, gridY);
        const closestX = clamp(x, plot.x, plot.x + this.fieldManager.plotWidth);
        const closestY = clamp(y, plot.y, plot.y + this.fieldManager.plotHeight);
        const dx = x - closestX;
        const dy = y - closestY;
        if (dx * dx + dy * dy < radius * radius) return false;
      }
    }

    return true;
  }

  renderShopStockSign() {
    const ctx = this.ctx;
    const palette = themeManager.palette;
    const boardFlowers = state.getShopStockBoardFlowerIds();
    const columns = 3;
    const width = 174;
    const shopBounds = this.getShopBuildingBounds();
    const x = shopBounds.x - width - 18;
    const y = shopBounds.y + 60;
    const rowHeight = 18;
    const rowCount = Math.ceil(boardFlowers.length / columns);
    const boardHeight = 39 + rowCount * rowHeight;
    const totalStock = state.getTotalShopStock();
    const stockCapacity = state.getShopStockCapacity();

    ctx.save();
    ctx.fillStyle = 'rgba(47, 93, 74, 0.2)';
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + boardHeight + 13, width * 0.44, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#76583E';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + width / 2, y + boardHeight - 1);
    ctx.lineTo(x + width / 2, y + boardHeight + 15);
    ctx.stroke();

    ctx.fillStyle = palette.signWood || palette.wood;
    ctx.strokeStyle = palette.deepGreen;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, width, boardHeight, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.signPaper || '#FBF1D8';
    ctx.beginPath();
    ctx.roundRect(x + 5, y + 5, width - 10, boardHeight - 10, 5);
    ctx.fill();

    ctx.fillStyle = palette.deepGreen;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 10px "Quicksand", sans-serif';
    ctx.fillText('STOCK', x + width / 2, y + 11);
    ctx.font = '700 8px "Quicksand", sans-serif';
    ctx.fillText(`${totalStock}/${stockCapacity} no total`, x + width / 2, y + 25);

    boardFlowers.forEach((flowerId, index) => {
      const flower = FLOWERS_CONFIG[flowerId];
      const column = index % columns;
      const row = Math.floor(index / columns);
      const cellX = x + 8 + column * 52;
      const rowY = y + 39 + row * rowHeight;
      const isUnlocked = state.unlockedFlowers[flowerId];
      const quantity = Number(state.stock[flowerId]) || 0;
      const isVisible = isUnlocked || quantity > 0;

      assetManager.drawFlowerSymbol(ctx, cellX + 7, rowY, flower, !isVisible);
      ctx.fillStyle = isVisible ? palette.deepGreen : '#81796D';
      ctx.textAlign = 'right';
      ctx.font = '800 8px "Quicksand", sans-serif';
      ctx.fillText(isVisible ? String(quantity) : '—', cellX + 47, rowY);
    });

    ctx.restore();
    themeManager.drawLayer(ctx, 'drawStockSignDecor', x, y, width, boardHeight);
  }

  renderHerbariumExhibitions() {
    const exhibitions = this.state.getHerbariumExhibitions().filter((entry) => entry.installed);
    if (exhibitions.length === 0) return;
    const ctx = this.ctx;
    const x = this.shopBuilding.x + this.shopBuilding.width + 12;
    const y = this.shopBuilding.y + 58;

    exhibitions.forEach((exhibition, index) => {
      const cardY = y + index * 65;
      ctx.save();
      ctx.fillStyle = 'rgba(47, 93, 74, 0.18)';
      ctx.beginPath();
      ctx.ellipse(x + 56, cardY + 57, 52, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9A6844';
      ctx.strokeStyle = PALETTE.deepGreen;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, cardY, 112, 49, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF8E8';
      ctx.beginPath();
      ctx.roundRect(x + 5, cardY + 5, 102, 39, 4);
      ctx.fill();
      ctx.fillStyle = PALETTE.deepGreen;
      ctx.font = '800 7px "Quicksand", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(exhibition.title.replace('Exposição: ', '').toUpperCase(), x + 56, cardY + 11);
      const flowerIds = [...new Set(exhibition.flowers)];
      flowerIds.forEach((flowerId, flowerIndex) => {
        const flower = FLOWERS_CONFIG[flowerId];
        if (!flower) throw new Error(`A exposição "${exhibition.id}" contém uma flor inválida.`);
        assetManager.drawFlowerSymbol(ctx, x + 38 + flowerIndex * 36, cardY + 31, flower, false);
      });
      ctx.restore();
    });
  }

  isWorldRectVisible(left, top, right, bottom, padding = 0) {
    const visible = this.visibleWorldBounds;
    return !visible || (
      right + padding >= visible.left
      && left - padding <= visible.right
      && bottom + padding >= visible.top
      && top - padding <= visible.bottom
    );
  }

  getVisibleMapDecorations() {
    return this.mapDecor.filter((decor) => {
      if (decor.type === 'flowerBed') {
        return this.isWorldRectVisible(decor.x - 30, decor.y - 24, decor.x + 82, decor.y + 28);
      }
      if (decor.type === 'bench') {
        return this.isWorldRectVisible(decor.x - 52, decor.y - 22, decor.x + 50, decor.y + 36);
      }
      if (decor.type === 'sign') {
        const leftFacing = decor.direction === 'left';
        return this.isWorldRectVisible(
          decor.x + (leftFacing ? -50 : -20),
          decor.y - 50,
          decor.x + (leftFacing ? 22 : 50),
          decor.y + 16
        );
      }
      if (decor.type === 'stones') {
        return this.isWorldRectVisible(
          decor.x - 10,
          decor.y - 8,
          decor.x + (decor.count - 1) * decor.spacing + 10,
          decor.y + 16
        );
      }
      if (decor.type === 'birdbath') {
        return this.isWorldRectVisible(decor.x - 28, decor.y - 15, decor.x + 28, decor.y + 26);
      }
      return this.isWorldRectVisible(decor.x - 28, decor.y - 30, decor.x + 28, decor.y + 18);
    });
  }

  renderMapDecor(decorations = this.mapDecor) {
    const ctx = this.ctx;
    const stoneColors = ['#D8C3A2', '#E9D8BA', '#C9B18F'];

    for (const decor of decorations) {
      if (decor.type === 'flowerBed') {
        ctx.save();
        ctx.fillStyle = 'rgba(139, 94, 60, 0.22)';
        ctx.beginPath();
        ctx.ellipse(decor.x + 25, decor.y + 7, 42, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9A6844';
        ctx.strokeStyle = PALETTE.deepGreen;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(decor.x - 20, decor.y - 8, 90, 28, 10);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = PALETTE.wood;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(decor.x - 14, decor.y - 3, 78, 18, 7);
        ctx.stroke();

        decor.flowers.forEach((flowerId, index) => {
          assetManager.drawFlower(
            ctx,
            decor.x + index * 25,
            decor.y + 4,
            FLOWERS_CONFIG[flowerId],
            1,
            index
          );
        });
        ctx.restore();
      } else if (decor.type === 'compost') {
        ctx.save();
        ctx.fillStyle = 'rgba(47, 93, 74, 0.18)';
        ctx.beginPath();
        ctx.ellipse(decor.x, decor.y + 7, 25, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8B5E3C';
        ctx.strokeStyle = PALETTE.deepGreen;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(decor.x - 18, decor.y - 21, 36, 28, [4, 4, 7, 7]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#5FA36B';
        ctx.beginPath();
        ctx.roundRect(decor.x - 21, decor.y - 25, 42, 7, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = PALETTE.cream;
        ctx.font = '800 7px "Quicksand", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('COMPOSTO', decor.x, decor.y - 10);
        ctx.strokeStyle = '#D7B58A';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(decor.x - 12, decor.y - 2);
        ctx.lineTo(decor.x + 12, decor.y - 2);
        ctx.moveTo(decor.x - 12, decor.y + 2);
        ctx.lineTo(decor.x + 12, decor.y + 2);
        ctx.stroke();
        ctx.restore();
      } else if (decor.type === 'bench') {
        ctx.save();
        ctx.fillStyle = 'rgba(47, 93, 74, 0.16)';
        ctx.beginPath();
        ctx.ellipse(decor.x, decor.y + 13, 42, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#D8C8AA';
        ctx.strokeStyle = '#B59A72';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(decor.x, decor.y + 11, 39, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = PALETTE.wood;
        ctx.strokeStyle = PALETTE.deepGreen;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(decor.x - 28, decor.y - 9, 56, 12, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#8B5E3C';
        ctx.fillRect(decor.x - 22, decor.y + 3, 5, 13);
        ctx.fillRect(decor.x + 17, decor.y + 3, 5, 13);

        // Pequeno vaso e candeeiro dão identidade à área de descanso.
        ctx.fillStyle = '#A96F4D';
        ctx.strokeStyle = PALETTE.deepGreen;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(decor.x - 47, decor.y + 1, 13, 12, 3);
        ctx.fill();
        ctx.stroke();
        assetManager.drawFlower(ctx, decor.x - 40, decor.y, FLOWERS_CONFIG.daisy, 1, decor.y);
        ctx.strokeStyle = '#76583E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(decor.x + 42, decor.y + 12);
        ctx.lineTo(decor.x + 42, decor.y - 8);
        ctx.stroke();
        ctx.fillStyle = '#F7C948';
        ctx.beginPath();
        ctx.arc(decor.x + 42, decor.y - 9, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (decor.type === 'sign') {
        const direction = decor.direction === 'left' ? -1 : 1;
        ctx.save();
        ctx.fillStyle = 'rgba(47, 93, 74, 0.15)';
        ctx.beginPath();
        ctx.ellipse(decor.x + direction * 12, decor.y + 3, 19, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#76583E';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(decor.x + direction * 10, decor.y + 4);
        ctx.lineTo(decor.x + direction * 10, decor.y - 27);
        ctx.stroke();
        ctx.fillStyle = '#C99A6B';
        ctx.strokeStyle = PALETTE.deepGreen;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(decor.x - 17 - (direction < 0 ? 24 : 0), decor.y - 43, 58, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = PALETTE.cream;
        ctx.font = '800 10px "Quicksand", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(decor.label, decor.x + direction * 12, decor.y - 33, 48);
        ctx.fillStyle = PALETTE.deepGreen;
        ctx.beginPath();
        ctx.moveTo(decor.x + direction * 34, decor.y - 19);
        ctx.lineTo(decor.x + direction * 43, decor.y - 13);
        ctx.lineTo(decor.x + direction * 34, decor.y - 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (decor.type === 'stones') {
        for (let index = 0; index < decor.count; index++) {
          const stagger = index % 2 === 0 ? 0 : 7;
          const x = decor.x + index * decor.spacing;
          const y = decor.y + stagger;
          ctx.save();
          ctx.fillStyle = 'rgba(47, 93, 74, 0.12)';
          ctx.beginPath();
          ctx.ellipse(x + 2, y + 4, 8, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = stoneColors[index % stoneColors.length];
          ctx.strokeStyle = '#9D896B';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(x, y, 8, 5, (index % 3 - 1) * 0.12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (decor.type === 'birdbath') {
        const palette = themeManager.palette;
        ctx.save();
        ctx.fillStyle = 'rgba(47, 93, 74, 0.16)';
        ctx.beginPath();
        ctx.ellipse(decor.x, decor.y + 15, 26, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette.stone || '#D8C3A2';
        ctx.strokeStyle = palette.deepGreen || PALETTE.deepGreen;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(decor.x, decor.y - 1, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = palette.softBlue || '#A9DDE8';
        ctx.beginPath();
        ctx.ellipse(decor.x, decor.y - 2, 16, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette.stone || '#D8C3A2';
        ctx.beginPath();
        ctx.moveTo(decor.x - 6, decor.y + 2);
        ctx.lineTo(decor.x - 9, decor.y + 13);
        ctx.quadraticCurveTo(decor.x, decor.y + 17, decor.x + 9, decor.y + 13);
        ctx.lineTo(decor.x + 6, decor.y + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFDF8';
        ctx.beginPath();
        ctx.arc(decor.x - 7, decor.y - 3, 1.2, 0, Math.PI * 2);
        ctx.arc(decor.x + 5, decor.y - 1, 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  renderExpansionZones() {
    const ctx = this.ctx;
    const greenhouse = GREENHOUSE_LOCATION;
    {
      const { x, y } = greenhouse;
      const palette = themeManager.palette;
      const frameColor = palette.deepGreen || '#2F5D4A';
      const woodColor = palette.wood || '#C99A6B';
      ctx.save();
      ctx.fillStyle = 'rgba(47, 93, 74, 0.18)';
      ctx.beginPath();
      ctx.ellipse(x, y + 120, 205, 34, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = woodColor;
      ctx.beginPath();
      ctx.roundRect(x - 187, y + 72, 374, 34, 12);
      ctx.fill();
      ctx.strokeStyle = frameColor;
      ctx.lineWidth = 4;
      ctx.stroke();

      const glass = ctx.createLinearGradient(x - 170, y - 92, x + 170, y + 105);
      glass.addColorStop(0, '#AEB8B1');
      glass.addColorStop(0.52, '#D4D4C9');
      glass.addColorStop(1, '#929D94');
      ctx.fillStyle = glass;
      ctx.strokeStyle = frameColor;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(x - 178, y - 91, 356, 190, 34);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x - 164, y - 77, 328, 158, 26);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.beginPath();
      ctx.moveTo(x - 150, y - 64);
      ctx.lineTo(x - 46, y - 64);
      ctx.lineTo(x - 128, y + 73);
      ctx.lineTo(x - 158, y + 73);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = frameColor;
      ctx.globalAlpha = 0.62;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 108, y - 72);
      ctx.quadraticCurveTo(x - 124, y + 8, x - 108, y + 70);
      ctx.moveTo(x + 108, y - 72);
      ctx.quadraticCurveTo(x + 124, y + 8, x + 108, y + 70);
      ctx.moveTo(x - 157, y - 18);
      ctx.lineTo(x + 157, y - 18);
      ctx.moveTo(x - 157, y + 40);
      ctx.lineTo(x + 157, y + 40);
      ctx.moveTo(x, y - 75);
      ctx.lineTo(x, y + 72);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.fillStyle = woodColor;
      ctx.beginPath();
      ctx.roundRect(x - 43, y + 28, 86, 74, 10);
      ctx.fill();
      ctx.strokeStyle = frameColor;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#8C958E';
      ctx.beginPath();
      ctx.roundRect(x - 34, y + 36, 68, 64, 7);
      ctx.fill();
      ctx.strokeStyle = palette.cream || '#FFF6E5';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y + 39);
      ctx.lineTo(x, y + 98);
      ctx.moveTo(x - 30, y + 66);
      ctx.lineTo(x + 30, y + 66);
      ctx.stroke();
      ctx.fillStyle = palette.sunYellow || '#F7C948';
      ctx.beginPath();
      ctx.arc(x + 25, y + 70, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = frameColor;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.roundRect(x - 190, y - 98, 380, 16, 7);
      ctx.fill();
      ctx.globalAlpha = 1;

      for (const [offset, flowerId] of [[-132, 'tulip'], [-78, 'daisy'], [78, 'lavender'], [132, 'rose']]) {
        ctx.fillStyle = woodColor;
        ctx.beginPath();
        ctx.roundRect(x + offset - 18, y + 48, 36, 18, 5);
        ctx.fill();
        ctx.strokeStyle = frameColor;
        ctx.lineWidth = 2;
        ctx.stroke();
        const flower = FLOWERS_CONFIG[flowerId];
        if (flower) assetManager.drawFlower(ctx, x + offset, y + 39, flower, 0.8, x + offset);
      }

      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = palette.cream || '#FFF6E5';
        ctx.strokeStyle = frameColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(x - 20 + i * 20, y + 118 + (i % 2) * 3, 8, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = frameColor;
      ctx.font = '800 19px "Quicksand", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(greenhouse.name, x, y - 128);
      ctx.restore();
    }

  }

  renderDayNightOverlay(w, h, lighting) {
    this.ctx.save();
    const overlays = [
      ['rgba(255, 159, 79, 0.13)', lighting.sunset],
      ['rgba(117, 151, 207, 0.09)', lighting.twilight],
      [`rgba(48, 69, 119, ${MAX_NIGHT_OVERLAY_ALPHA})`, lighting.night],
      ['rgba(255, 198, 132, 0.12)', lighting.dawn]
    ];
    for (const [color, intensity] of overlays) {
      if (intensity <= 0) continue;
      this.ctx.fillStyle = color;
      this.ctx.globalAlpha = intensity;
      this.ctx.fillRect(0, 0, w, h);
    }
    this.ctx.restore();
  }
}

// Inicia o jogo imediatamente (scripts type="module" são deferred por defeito)
function initGameInstance() {
  window.floristGame = new Game();
  window.game = window.floristGame;
  window.subsoloDev = {
    unlock: () => window.floristGame?.developerTools?.unlockSubsolo(),
    enter: () => window.floristGame?.developerTools?.enterSubsolo(),
    exit: () => window.floristGame?.developerTools?.exitSubsolo(),
    fill: () => window.floristGame?.developerTools?.fillSubsolo(),
    customer: () => window.floristGame?.developerTools?.spawnSecretCustomer(),
    fiscal: () => window.floristGame?.developerTools?.triggerFiscal()
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGameInstance);
} else {
  initGameInstance();
}