import { FLOWERS_CONFIG } from './config/flowers.js';

const NORMAL_FIELD_REFERENCE = Object.freeze({
  flowerId: 'daisy',
  flowersPerCycle: 6,
  cycleSeconds: FLOWERS_CONFIG.daisy.growthTime,
  unitValue: FLOWERS_CONFIG.daisy.value
});

export const GREENHOUSE_ECONOMY = Object.freeze({
  normalFieldCoinsPerMinute: NORMAL_FIELD_REFERENCE.flowersPerCycle
    * NORMAL_FIELD_REFERENCE.unitValue
    * 60
    / NORMAL_FIELD_REFERENCE.cycleSeconds,
  commonQualityMultiplier: 0.6,
  goodQualityMultiplier: 1,
  excellentQualityMultiplier: 1.5,
  perfectQualityMultiplier: 2.5,
  seedRevenueFraction: 0.25,
  fertilizerRevenueFraction: 0.12,
  treatmentRevenueFraction: 0.08,
  premiumPackagingMultiplier: 1.1
});

export const GREENHOUSE_MARKET = Object.freeze({
  minimumDemand: 0.7,
  maximumDemand: 1.4,
  initialDemand: 1,
  updateSeconds: 180,
  saleDemandDropPerUnit: 0.025,
  demandRecoveryPerUpdate: 0.04,
  seasonalBonus: 1.25,
  seasonalTheme: 'natal_nevado',
  seasonalFlowerIds: Object.freeze(['poinsettia', 'amaryllis', 'crystal-rose']),
  seedReturnExcellent: 0.25,
  seedReturnPerfect: 0.45
});

const FLOWER_DEFINITIONS = [
  {
    id: 'cyclamen', name: 'Cíclame', tier: 1, timeMinutes: 3, yield: 4, target: 1,
    temperature: [10, 16], humidity: [50, 70], light: [40, 70],
    colors: ['#D84A8A', '#F28AB8', '#E4E2D9'], shape: 'recurved-petals'
  },
  {
    id: 'amaryllis', name: 'Amarílis', tier: 1, timeMinutes: 3.5, yield: 3, target: 1,
    temperature: [16, 22], humidity: [40, 60], light: [50, 80],
    colors: ['#D9474D', '#F3D9D5', '#F5C45A'], shape: 'trumpet'
  },
  {
    id: 'poinsettia', name: 'Estrela-de-Natal', tier: 1, timeMinutes: 4, yield: 3, target: 1.1,
    temperature: [16, 24], humidity: [50, 70], light: [40, 70],
    colors: ['#C93645', '#E45A5F', '#F2C45B'], shape: 'star-bracts'
  },
  {
    id: 'moth-orchid', name: 'Orquídea-Borboleta', tier: 2, timeMinutes: 6, yield: 3, target: 1.8,
    temperature: [20, 26], humidity: [60, 80], light: [40, 60],
    colors: ['#F7F1EC', '#C9A3E5', '#C64292'], shape: 'arched-orchid'
  },
  {
    id: 'camellia', name: 'Camélia', tier: 2, timeMinutes: 6, yield: 3, target: 1.7,
    temperature: [8, 15], humidity: [60, 80], light: [40, 60],
    colors: ['#C74768', '#F4CAD5', '#FFFFFF'], shape: 'layered-rosette'
  },
  {
    id: 'gardenia', name: 'Gardénia', tier: 2, timeMinutes: 7, yield: 3, target: 1.9,
    temperature: [20, 26], humidity: [65, 85], light: [50, 70],
    colors: ['#FFFDF4', '#F3E9D4', '#E5C96B'], shape: 'spiral-rosette'
  },
  {
    id: 'protea', name: 'Protea', tier: 2, timeMinutes: 8, yield: 2, target: 2,
    temperature: [15, 24], humidity: [30, 50], light: [75, 100],
    colors: ['#E47967', '#F2A38B', '#FFF4E4'], shape: 'conical-bracts'
  },
  {
    id: 'anthurium', name: 'Antúrio', tier: 3, timeMinutes: 10, yield: 2, target: 3,
    temperature: [22, 28], humidity: [70, 90], light: [40, 60],
    colors: ['#D83D52', '#F06470', '#F6D05C'], shape: 'heart-spathe'
  },
  {
    id: 'tropical-hibiscus', name: 'Hibisco Tropical', tier: 3, timeMinutes: 10, yield: 3, target: 3,
    temperature: [20, 28], humidity: [65, 85], light: [60, 85],
    colors: ['#E94B9A', '#F17AB5', '#F7C64B'], shape: 'five-petal-stamen'
  },
  {
    id: 'bird-of-paradise', name: 'Estrelícia', tier: 3, timeMinutes: 12, yield: 2, target: 3.4,
    temperature: [22, 30], humidity: [55, 75], light: [70, 95],
    colors: ['#E88936', '#347FB4', '#4E9D61'], shape: 'bird-flower'
  },
  {
    id: 'ghost-orchid', name: 'Orquídea-Fantasma', tier: 4, timeMinutes: 25, yield: 1, target: 6,
    temperature: [24, 28], humidity: [80, 95], light: [30, 45],
    colors: ['#F8F8F1', '#D6E4E8', '#C9DBF3'], shape: 'translucent-orchid'
  },
  {
    id: 'crystal-rose', name: 'Rosa-Cristal', tier: 4, timeMinutes: 20, yield: 1, target: 6.5,
    temperature: [2, 8], humidity: [40, 60], light: [40, 60],
    colors: ['#9CD7F3', '#D8F4FF', '#FFFFFF'], shape: 'ice-rose',
    themeUnlock: 'natal_nevado'
  }
];

export const GREENHOUSE_TIER_UNLOCKS = Object.freeze({
  1: 1,
  2: 3,
  3: 5,
  4: 8
});

export const GREENHOUSE_FLOWERS = Object.freeze(Object.fromEntries(
  FLOWER_DEFINITIONS.map((definition) => {
    const timeBaseSeconds = definition.timeMinutes * 60;
    const priceBase = Math.round(
      definition.target
      * GREENHOUSE_ECONOMY.normalFieldCoinsPerMinute
      * definition.timeMinutes
      / definition.yield
    );
    return [definition.id, Object.freeze({
      ...definition,
      exclusive: 'greenhouse',
      timeBaseSeconds,
      priceBase,
      seedPrice: Math.round(
        priceBase
        * definition.yield
        * GREENHOUSE_ECONOMY.goodQualityMultiplier
        / GREENHOUSE_ECONOMY.perfectQualityMultiplier
        * GREENHOUSE_ECONOMY.seedRevenueFraction
      ),
      icon: definition.id === 'crystal-rose' ? '❄' : '✿'
    })];
  })
));

export const GREENHOUSE_FLOWER_ORDER = Object.freeze(FLOWER_DEFINITIONS.map(({ id }) => id));
export const GREENHOUSE_TIER4_IDS = Object.freeze(
  FLOWER_DEFINITIONS.filter(({ tier }) => tier === 4).map(({ id }) => id)
);

export const GREENHOUSE_CLIMATE = Object.freeze({
  exteriorTemperature: -2,
  naturalLight: 65,
  tau: Object.freeze({ T: 25, H: 15, L: 5 }),
  tolerance: Object.freeze({ T: 3, H: 10, L: 15 }),
  actuators: Object.freeze({
    heating: Object.freeze({ initialMax: 3, upgradedMax: 5 }),
    ventilation: Object.freeze({ initialMax: 2, upgradedMax: 2 }),
    nebulizer: Object.freeze({ initialMax: 3, upgradedMax: 5 }),
    shade: Object.freeze({ initialMax: 2, upgradedMax: 2 }),
    lamps: Object.freeze({ initialMax: 2, upgradedMax: 3 })
  }),
  water: Object.freeze({
    baseUsePerMinute: 6,
    heatUseFactor: 0.04,
    lightUseFactor: 0.01,
    humidityUseFactor: 0.004,
    plantWaterAmount: 60,
    dripMinimum: 50,
    allCooldownSeconds: 10
  }),
  pests: Object.freeze({
    checkMinSeconds: 30,
    checkMaxSeconds: 90,
    severitySeconds: 180,
    spreadThreshold: 60,
    wiltStressSeconds: 90,
    wiltRecoverySeconds: 300
  }),
  offline: Object.freeze({
    maxElapsedMs: 12 * 60 * 60 * 1000,
    stepSeconds: 30,
    waterRateMultiplier: 0.3,
    minWater: 10
  })
});

export const GREENHOUSE_REPUTATION = Object.freeze({
  xpByTier: Object.freeze({ 1: 1, 2: 3, 3: 6, 4: 10 }),
  qualityBonus: Object.freeze({ comum: 0, boa: 1, excelente: 2, perfeita: 3 }),
  xpToNextLevel: (level) => 12 + level * 8
});

const upgrade = (id, name, reputation, incomeMinutes, effect) => Object.freeze({
  id,
  name,
  reputation,
  cost: Math.round(GREENHOUSE_ECONOMY.normalFieldCoinsPerMinute * incomeMinutes),
  effect
});

export const GREENHOUSE_UPGRADES = Object.freeze([
  upgrade('thermostat', 'Termóstato inteligente', 2, 4, 'thermostat'),
  upgrade('drip-irrigation', 'Rega por gotejamento', 2, 3, 'drip'),
  upgrade('biological-control', 'Controlo biológico', 3, 5, 'biocontrol'),
  upgrade('premium-packaging', 'Embalagem premium', 4, 8, 'premium'),
  upgrade('heating-4', 'Aquecimento — nível 4', 5, 6, 'heating-4'),
  upgrade('nebulizer-4', 'Nebulizador — nível 4', 5, 6, 'nebulizer-4'),
  upgrade('growth-lamps-3', 'Lâmpadas LED — nível 3', 5, 8, 'lamps-3'),
  upgrade('heating-5', 'Aquecimento — nível 5', 8, 12, 'heating-5'),
  upgrade('nebulizer-5', 'Nebulizador — nível 5', 8, 12, 'nebulizer-5')
]);

export const GREENHOUSE_SUPPLY_PRICES = Object.freeze({
  fertilizer: Math.round(GREENHOUSE_ECONOMY.normalFieldCoinsPerMinute * GREENHOUSE_ECONOMY.fertilizerRevenueFraction),
  treatment: Math.round(GREENHOUSE_ECONOMY.normalFieldCoinsPerMinute * GREENHOUSE_ECONOMY.treatmentRevenueFraction)
});

export const GREENHOUSE_ORDER_CUSTOMERS = Object.freeze([
  Object.freeze({ name: 'Hotel Brisa Nevada', icon: '🏨' }),
  Object.freeze({ name: 'Mercado de Natal', icon: '🏪' }),
  Object.freeze({ name: 'Casamento de Inverno', icon: '💐' }),
  Object.freeze({ name: 'Florista da Vizinhança', icon: '🌷' }),
  Object.freeze({ name: 'Cliente Secreto', icon: '🎭', secret: true })
]);
