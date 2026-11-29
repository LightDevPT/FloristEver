import {
  GREENHOUSE_CLIMATE,
  GREENHOUSE_ECONOMY,
  GREENHOUSE_FLOWERS,
  GREENHOUSE_FLOWER_ORDER,
  GREENHOUSE_MARKET,
  GREENHOUSE_ORDER_CUSTOMERS,
  GREENHOUSE_REPUTATION,
  GREENHOUSE_SUPPLY_PRICES,
  GREENHOUSE_TIER_UNLOCKS,
  GREENHOUSE_TIER4_IDS,
  GREENHOUSE_UPGRADES
} from './greenhouse-data.js';
import { FLOWERS_CONFIG } from './config/flowers.js';

const QUALITY_ORDER = Object.freeze(['comum', 'boa', 'excelente', 'perfeita']);
const QUALITY_MULTIPLIERS = Object.freeze({
  comum: GREENHOUSE_ECONOMY.commonQualityMultiplier / GREENHOUSE_ECONOMY.perfectQualityMultiplier,
  boa: GREENHOUSE_ECONOMY.goodQualityMultiplier / GREENHOUSE_ECONOMY.perfectQualityMultiplier,
  excelente: GREENHOUSE_ECONOMY.excellentQualityMultiplier / GREENHOUSE_ECONOMY.perfectQualityMultiplier,
  perfeita: 1
});
const ACTUATOR_KEYS = Object.freeze(['heating', 'ventilation', 'nebulizer', 'shade', 'lamps']);
const MINUTES_PER_HOUR = 60;
const INITIAL_SEEDS = Object.freeze({ cyclamen: 3 });

const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

function setTutorialStep(state, step) {
  const nextStep = clamp(Math.floor(finite(step)), 0, 5);
  state.diary.tutorial.step = nextStep;
  state.diary.tutorial.completed = nextStep >= 5;
  state.diary.tutorialSeen = state.diary.tutorial.completed || state.diary.tutorial.skipped;
}

function nextRandom(state) {
  let value = (state.rngSeed >>> 0) || 0x6d2b79f5;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  state.rngSeed = value >>> 0;
  return state.rngSeed / 0x100000000;
}

function emptyStock() {
  return Object.fromEntries(GREENHOUSE_FLOWER_ORDER.map((id) => [
    id,
    { comum: 0, boa: 0, excelente: 0, perfeita: 0 }
  ]));
}

function createBed(id) {
  return {
    id,
    flowerId: null,
    growthProgress: 0,
    water: 100,
    fertilizerBoost: false,
    pest: null,
    wilted: false,
    wiltStressSeconds: 0,
    wiltedSeconds: 0,
    wiltQualityPenalty: 0,
    pestCheckAt: 0,
    pestQualityPenalty: 0,
    humidityRiskSeconds: 0,
    observedSeconds: 0,
    comfort: { T: 0, H: 0, L: 0, W: 0 }
  };
}

function createZone() {
  return {
    id: 'main',
    climate: { T: 13, H: 51, L: 65 },
    actuators: { heating: 1, ventilation: 0, nebulizer: 0, shade: 0, lamps: 0 },
    auto: false
  };
}

function createMarket() {
  const demand = Object.fromEntries(GREENHOUSE_FLOWER_ORDER.map((id) => [id, GREENHOUSE_MARKET.initialDemand]));
  return {
    demand,
    previousDemand: { ...demand },
    updatedAt: 0,
    nextUpdateAt: GREENHOUSE_MARKET.updateSeconds,
    lastSales: Object.fromEntries(GREENHOUSE_FLOWER_ORDER.map((id) => [id, 0])),
    themeId: 'classic',
    orders: [],
    importerCooldown: 0,
    lastWaterAllAt: -GREENHOUSE_CLIMATE.water.allCooldownSeconds
  };
}

export function createGreenhouseState(now = Date.now(), seed = 0x51f15e) {
  const seeds = Object.fromEntries(GREENHOUSE_FLOWER_ORDER.map((id) => [id, 0]));
  seeds.cyclamen = INITIAL_SEEDS.cyclamen;
  return {
    version: 2,
    reputation: 1,
    xp: 0,
    upgrades: {
      thermostat: false,
      dripIrrigation: false,
      biologicalControl: false,
      premiumPackaging: false,
      heatingMax: GREENHOUSE_CLIMATE.actuators.heating.initialMax,
      nebulizerMax: GREENHOUSE_CLIMATE.actuators.nebulizer.initialMax,
      lampsMax: GREENHOUSE_CLIMATE.actuators.lamps.initialMax
    },
    zones: [createZone()],
    beds: Array.from({ length: 6 }, (_, index) => createBed(index)),
    selectedSeed: 'cyclamen',
    seeds,
    supplies: { fertilizer: 1, treatment: 1 },
    stock: emptyStock(),
    market: createMarket(),
    diary: {
      totalHarvests: 0,
      flowers: {},
      events: [],
      tutorialSeen: false,
      tutorial: { step: 0, completed: false, skipped: false }
    },
    rngSeed: (finite(seed, 0x51f15e) >>> 0) || 0x6d2b79f5,
    clockSeconds: 0,
    lastUpdatedAt: finite(now, Date.now())
  };
}

function normalizeBed(value, index) {
  const source = value && typeof value === 'object' ? value : {};
  const flowerId = Object.hasOwn(GREENHOUSE_FLOWERS, source.flowerId) ? source.flowerId : null;
  const comfort = source.comfort && typeof source.comfort === 'object' ? source.comfort : {};
  const pest = ['aphids', 'mildew', 'mites'].includes(source.pest?.type)
    ? {
      type: source.pest.type,
      severity: clamp(finite(source.pest.severity), 0, 100)
    }
    : null;
  return {
    ...createBed(index),
    flowerId,
    growthProgress: clamp(finite(source.growthProgress), 0, 1),
    water: clamp(finite(source.water, 100), 0, 100),
    fertilizerBoost: source.fertilizerBoost === true,
    pest,
    wilted: source.wilted === true,
    wiltStressSeconds: Math.max(0, finite(source.wiltStressSeconds)),
    wiltedSeconds: Math.max(0, finite(source.wiltedSeconds)),
    wiltQualityPenalty: clamp(finite(source.wiltQualityPenalty), 0, 100),
    pestCheckAt: Math.max(0, finite(source.pestCheckAt)),
    pestQualityPenalty: clamp(finite(source.pestQualityPenalty), 0, 15),
    humidityRiskSeconds: Math.max(0, finite(source.humidityRiskSeconds)),
    observedSeconds: Math.max(0, finite(source.observedSeconds)),
    comfort: {
      T: Math.max(0, finite(comfort.T)),
      H: Math.max(0, finite(comfort.H)),
      L: Math.max(0, finite(comfort.L)),
      W: Math.max(0, finite(comfort.W))
    }
  };
}

function normalizeZone(value) {
  const source = value && typeof value === 'object' ? value : {};
  const climate = source.climate && typeof source.climate === 'object' ? source.climate : {};
  const actuators = source.actuators && typeof source.actuators === 'object' ? source.actuators : {};
  const defaults = createZone();
  return {
    ...defaults,
    id: 'main',
    climate: {
      T: clamp(finite(climate.T, defaults.climate.T), -5, 45),
      H: clamp(finite(climate.H, defaults.climate.H), 15, 98),
      L: clamp(finite(climate.L, defaults.climate.L), 0, 100)
    },
    actuators: Object.fromEntries(ACTUATOR_KEYS.map((key) => [
      key,
      clamp(finite(actuators[key], defaults.actuators[key]), 0, GREENHOUSE_CLIMATE.actuators[key].upgradedMax)
    ])),
    auto: source.auto === true
  };
}

function normalizeStock(value) {
  const source = value && typeof value === 'object' ? value : {};
  const stock = emptyStock();
  for (const id of GREENHOUSE_FLOWER_ORDER) {
    const saved = source[id] && typeof source[id] === 'object' ? source[id] : {};
    for (const quality of QUALITY_ORDER) {
      stock[id][quality] = Math.max(0, Math.floor(finite(saved[quality])));
    }
  }
  return stock;
}

function normalizeOrder(value, index) {
  if (!value || typeof value !== 'object' || !Array.isArray(value.items)) return null;
  const items = value.items
    .filter((item) => item && Object.hasOwn(GREENHOUSE_FLOWERS, item.flowerId))
    .map((item) => ({
      flowerId: item.flowerId,
      quantity: clamp(Math.floor(finite(item.quantity, 1)), 1, 20),
      minimumQuality: QUALITY_ORDER.includes(item.minimumQuality) ? item.minimumQuality : 'comum'
    }));
  if (items.length === 0) return null;
  const customer = GREENHOUSE_ORDER_CUSTOMERS.find(({ name }) => name === value.customer);
  return {
    id: String(value.id || `order-${index}`).slice(0, 80),
    customer: customer?.name || GREENHOUSE_ORDER_CUSTOMERS[0].name,
    items: items.slice(0, 3),
    reward: Math.max(0, Math.floor(finite(value.reward))),
    xpReward: clamp(Math.floor(finite(value.xpReward, 3)), 1, 100),
    expiresAt: Math.max(0, finite(value.expiresAt)),
    secret: customer?.secret === true,
    rareSeedId: GREENHOUSE_TIER4_IDS.includes(value.rareSeedId) ? value.rareSeedId : null
  };
}

export function normalizeGreenhouseState(value, now = Date.now()) {
  const defaults = createGreenhouseState(now);
  if (!value || typeof value !== 'object' || value.version !== 2) return defaults;
  const source = value;
  const upgrades = source.upgrades && typeof source.upgrades === 'object' ? source.upgrades : {};
  const market = source.market && typeof source.market === 'object' ? source.market : {};
  const diary = source.diary && typeof source.diary === 'object' ? source.diary : {};
  const seeds = {};
  for (const id of GREENHOUSE_FLOWER_ORDER) seeds[id] = Math.max(0, Math.floor(finite(source.seeds?.[id])));
  const flowers = {};
  for (const id of GREENHOUSE_FLOWER_ORDER) {
    const record = diary.flowers?.[id];
    if (!record || typeof record !== 'object') continue;
    flowers[id] = {
      harvests: Math.max(0, Math.floor(finite(record.harvests))),
      bestQuality: QUALITY_ORDER.includes(record.bestQuality) ? record.bestQuality : null,
      suggestedClimate: record.suggestedClimate === true
    };
  }
  const defaultMarket = createMarket();
  const savedDemand = market.demand && typeof market.demand === 'object' ? market.demand : {};
  const savedPreviousDemand = market.previousDemand && typeof market.previousDemand === 'object'
    ? market.previousDemand
    : savedDemand;
  const savedSales = market.lastSales && typeof market.lastSales === 'object' ? market.lastSales : {};
  const demand = {};
  const previousDemand = {};
  const lastSales = {};
  for (const id of GREENHOUSE_FLOWER_ORDER) {
    demand[id] = clamp(finite(savedDemand[id], GREENHOUSE_MARKET.initialDemand), GREENHOUSE_MARKET.minimumDemand, GREENHOUSE_MARKET.maximumDemand);
    previousDemand[id] = clamp(finite(savedPreviousDemand[id], demand[id]), GREENHOUSE_MARKET.minimumDemand, GREENHOUSE_MARKET.maximumDemand);
    lastSales[id] = Math.max(0, finite(savedSales[id]));
  }
  const normalizedUpgrades = {
    thermostat: upgrades.thermostat === true,
    dripIrrigation: upgrades.dripIrrigation === true,
    biologicalControl: upgrades.biologicalControl === true,
    premiumPackaging: upgrades.premiumPackaging === true,
    heatingMax: clamp(Math.floor(finite(upgrades.heatingMax, 3)), 0, 5),
    nebulizerMax: clamp(Math.floor(finite(upgrades.nebulizerMax, 3)), 0, 5),
    lampsMax: clamp(Math.floor(finite(upgrades.lampsMax, 2)), 0, 3)
  };
  const normalizedZone = normalizeZone(Array.isArray(source.zones) ? source.zones[0] : null);
  normalizedZone.actuators.heating = clamp(normalizedZone.actuators.heating, 0, normalizedUpgrades.heatingMax);
  normalizedZone.actuators.nebulizer = clamp(normalizedZone.actuators.nebulizer, 0, normalizedUpgrades.nebulizerMax);
  normalizedZone.actuators.lamps = clamp(normalizedZone.actuators.lamps, 0, normalizedUpgrades.lampsMax);
  normalizedZone.actuators.ventilation = clamp(
    normalizedZone.actuators.ventilation,
    0,
    GREENHOUSE_CLIMATE.actuators.ventilation.initialMax
  );
  normalizedZone.actuators.shade = clamp(
    normalizedZone.actuators.shade,
    0,
    GREENHOUSE_CLIMATE.actuators.shade.initialMax
  );
  return {
    ...defaults,
    version: 2,
    reputation: clamp(Math.floor(finite(source.reputation, 1)), 1, 10),
    xp: Math.max(0, finite(source.xp)),
    upgrades: normalizedUpgrades,
    zones: [normalizedZone],
    beds: Array.from({ length: 6 }, (_, index) => normalizeBed(source.beds?.[index], index)),
    selectedSeed: Object.hasOwn(GREENHOUSE_FLOWERS, source.selectedSeed) ? source.selectedSeed : 'cyclamen',
    seeds,
    supplies: {
      fertilizer: Math.max(0, Math.floor(finite(source.supplies?.fertilizer))),
      treatment: Math.max(0, Math.floor(finite(source.supplies?.treatment)))
    },
    stock: normalizeStock(source.stock),
    market: {
      orders: (Array.isArray(market.orders) ? market.orders : [])
        .map(normalizeOrder)
        .filter(Boolean)
        .slice(0, 3),
      demand,
      previousDemand,
      updatedAt: Math.max(0, finite(market.updatedAt)),
      nextUpdateAt: Math.max(defaultMarket.nextUpdateAt, finite(market.nextUpdateAt, defaultMarket.nextUpdateAt)),
      lastSales,
      themeId: typeof market.themeId === 'string' ? market.themeId.slice(0, 60) : 'classic',
      importerCooldown: Math.max(0, finite(market.importerCooldown)),
      lastWaterAllAt: finite(market.lastWaterAllAt, defaultMarket.lastWaterAllAt)
    },
    diary: {
      totalHarvests: Math.max(0, Math.floor(finite(diary.totalHarvests))),
      flowers,
      events: (Array.isArray(diary.events) ? diary.events : [])
        .filter((event) => event && typeof event.text === 'string')
        .slice(-30)
        .map((event) => ({ at: Math.max(0, finite(event.at)), text: event.text.slice(0, 180) })),
      tutorialSeen: diary.tutorialSeen === true,
      tutorial: {
        step: clamp(Math.floor(finite(diary.tutorial?.step)), 0, 5),
        completed: diary.tutorial?.completed === true || diary.tutorialSeen === true,
        skipped: diary.tutorial?.skipped === true
      }
    },
    rngSeed: (finite(source.rngSeed, defaults.rngSeed) >>> 0) || 0x6d2b79f5,
    clockSeconds: Math.max(0, finite(source.clockSeconds)),
    lastUpdatedAt: Math.max(0, finite(source.lastUpdatedAt, now))
  };
}

export function migrateLegacyGreenhouse(value, now = Date.now()) {
  const state = createGreenhouseState(now);
  if (!value || typeof value !== 'object') return { state, compensationCoins: 0 };
  let compensationCoins = 0;
  const growthRate = 1.25;
  for (const plot of Array.isArray(value.plots) ? value.plots : []) {
    const flower = FLOWERS_CONFIG[plot?.flowerId];
    if (!flower || !Number.isFinite(Number(plot.plantedAt))) continue;
    const durationMs = Math.max(1, finite(flower.growthTime, 1) * 1000 / growthRate);
    const progress = clamp((now - Number(plot.plantedAt)) / durationMs, 0, 1);
    compensationCoins += Math.round(Math.max(0, finite(flower.value)) * progress);
  }
  return { state, compensationCoins };
}

export function getActuatorMax(state, actuator) {
  const caps = state.upgrades;
  if (actuator === 'heating') return caps.heatingMax;
  if (actuator === 'nebulizer') return caps.nebulizerMax;
  if (actuator === 'lamps') return caps.lampsMax;
  return GREENHOUSE_CLIMATE.actuators[actuator]?.initialMax || 0;
}

export function calculateClimateEquilibrium(actuators, naturalLight = GREENHOUSE_CLIMATE.naturalLight) {
  const { heating = 0, ventilation = 0, nebulizer = 0, shade = 0, lamps = 0 } = actuators || {};
  const closedTemperature = 8 + 5 * heating + 2 * lamps - shade;
  return {
    T: clamp(
      closedTemperature
      - (closedTemperature - GREENHOUSE_CLIMATE.exteriorTemperature) * 0.30 * ventilation
      - nebulizer,
      -5,
      45
    ),
    H: clamp(55 + 9 * nebulizer - 4 * heating - 13 * ventilation, 15, 98),
    L: clamp(naturalLight * (1 - 0.30 * shade) + 18 * lamps, 0, 100)
  };
}

export function findClimateRecipe(stateValue, flowerId, options = {}) {
  const state = normalizeGreenhouseState(stateValue);
  const flower = GREENHOUSE_FLOWERS[flowerId];
  if (!flower) return null;
  const reputation = options.assumeUnlocked ? GREENHOUSE_TIER_UNLOCKS[flower.tier] : state.reputation;
  const maximums = {
    heating: options.assumeUnlocked
      ? reputation >= 8 ? 5 : reputation >= 5 ? 4 : 3
      : getActuatorMax(state, 'heating'),
    ventilation: getActuatorMax(state, 'ventilation'),
    nebulizer: options.assumeUnlocked
      ? reputation >= 8 ? 5 : reputation >= 5 ? 4 : 3
      : getActuatorMax(state, 'nebulizer'),
    shade: getActuatorMax(state, 'shade'),
    lamps: options.assumeUnlocked
      ? reputation >= 5 ? 3 : 2
      : getActuatorMax(state, 'lamps')
  };
  let best = null;
  for (let heating = 0; heating <= maximums.heating; heating++) {
    for (let ventilation = 0; ventilation <= maximums.ventilation; ventilation++) {
      for (let nebulizer = 0; nebulizer <= maximums.nebulizer; nebulizer++) {
        for (let shade = 0; shade <= maximums.shade; shade++) {
          for (let lamps = 0; lamps <= maximums.lamps; lamps++) {
            const actuators = { heating, ventilation, nebulizer, shade, lamps };
            const climate = calculateClimateEquilibrium(actuators);
            if (
              climate.T < flower.temperature[0] || climate.T > flower.temperature[1]
              || climate.H < flower.humidity[0] || climate.H > flower.humidity[1]
              || climate.L < flower.light[0] || climate.L > flower.light[1]
            ) continue;
            const power = heating * 100 + ventilation * 50 + nebulizer * 40 + lamps * 70;
            if (!best || power < best.power) best = { actuators, climate, power };
          }
        }
      }
    }
  }
  return best;
}

function isInRange(value, range) {
  return value >= range[0] && value <= range[1];
}

function distanceFromRange(value, range) {
  return value < range[0] ? range[0] - value : value > range[1] ? value - range[1] : 0;
}

function climateGrowthFactor(value, range, tolerance) {
  if (isInRange(value, range)) return 1;
  return distanceFromRange(value, range) <= tolerance ? 0.5 : 0.1;
}

function getPlantComfort(flower, climate, water) {
  return {
    T: isInRange(climate.T, flower.temperature) ? 1 : 0,
    H: isInRange(climate.H, flower.humidity) ? 1 : 0,
    L: isInRange(climate.L, flower.light) ? 1 : 0,
    W: water >= 40 ? 1 : 0
  };
}

function qualityScore(bed, flower, climate, predicted = false) {
  const comfort = getPlantComfort(flower, climate, bed.water);
  const total = Math.max(0.001, bed.observedSeconds);
  let score = Object.values(bed.comfort).reduce((sum, seconds) => sum + seconds, 0)
    / (4 * total) * 100;
  if (predicted && bed.growthProgress < 1) {
    const remaining = flower.timeBaseSeconds * (1 - bed.growthProgress);
    const future = Object.values(comfort).reduce((sum, value) => sum + value, 0);
    score = (
      Object.values(bed.comfort).reduce((sum, seconds) => sum + seconds, 0)
      + future * remaining
    ) / (4 * (total + remaining)) * 100;
  }
  if (bed.fertilizerBoost) score += 8;
  if (bed.pest) score -= 15;
  else score -= bed.pestQualityPenalty;
  score -= bed.wiltQualityPenalty;
  return clamp(Math.round(score), 0, 100);
}

function qualityFromScore(score) {
  if (score >= 90) return 'perfeita';
  if (score >= 70) return 'excelente';
  if (score >= 40) return 'boa';
  return 'comum';
}

function addEvent(state, text) {
  state.diary.events.push({ at: state.clockSeconds, text });
  if (state.diary.events.length > 30) state.diary.events.splice(0, state.diary.events.length - 30);
}

function awardExperience(state, amount) {
  state.xp += Math.max(0, amount);
  while (state.reputation < 10 && state.xp >= GREENHOUSE_REPUTATION.xpToNextLevel(state.reputation)) {
    state.xp -= GREENHOUSE_REPUTATION.xpToNextLevel(state.reputation);
    state.reputation++;
    addEvent(state, `A reputação da estufa subiu para o nível ${state.reputation}.`);
  }
  state.xp = Math.min(state.xp, GREENHOUSE_REPUTATION.xpToNextLevel(state.reputation));
}

function eligibleFlowers(state, requireGrown = true) {
  return GREENHOUSE_FLOWER_ORDER.filter((id) => {
    const flower = GREENHOUSE_FLOWERS[id];
    const isUnlocked = state.reputation >= GREENHOUSE_TIER_UNLOCKS[flower.tier];
    const grown = state.diary.flowers[id]?.harvests > 0;
    return isUnlocked && (!requireGrown || grown);
  });
}

function createOrder(state, index) {
  const available = eligibleFlowers(state);
  const pool = available.length ? available : eligibleFlowers(state, false).filter((id) => state.seeds[id] > 0);
  if (!pool.length) return null;
  const lineCount = Math.min(pool.length, 1 + Math.floor(nextRandom(state) * 3));
  const items = [];
  const unused = [...pool];
  for (let line = 0; line < lineCount; line++) {
    const chosenIndex = Math.floor(nextRandom(state) * unused.length);
    const flowerId = unused.splice(chosenIndex, 1)[0];
    const flower = GREENHOUSE_FLOWERS[flowerId];
    const minimumQuality = ['comum', 'boa', 'excelente'][Math.min(2, Math.floor(nextRandom(state) * 3))];
    items.push({
      flowerId,
      quantity: 1 + Math.floor(nextRandom(state) * 3),
      minimumQuality
    });
  }
  const secretChance = state.reputation >= 8 ? 0.08 : 0;
  const customer = nextRandom(state) < secretChance
    ? GREENHOUSE_ORDER_CUSTOMERS.find(({ secret }) => secret)
    : GREENHOUSE_ORDER_CUSTOMERS[Math.floor(nextRandom(state) * 4)];
  const baseValue = items.reduce((sum, item) => {
    return sum + getGreenhouseMarketPrice(state, item.flowerId)
      * QUALITY_MULTIPLIERS[item.minimumQuality]
      * item.quantity;
  }, 0);
  const bounty = customer.secret ? 2.5 : 1.4 + nextRandom(state) * 0.6;
  const importableRareSeeds = GREENHOUSE_TIER4_IDS.filter((id) =>
    !GREENHOUSE_FLOWERS[id].themeUnlock || state.market.themeId === GREENHOUSE_FLOWERS[id].themeUnlock
  );
  const rareSeedId = state.reputation >= 8 && importableRareSeeds.length > 0 && nextRandom(state) < 0.04
    ? importableRareSeeds[Math.floor(nextRandom(state) * importableRareSeeds.length)]
    : null;
  return {
    id: `order-${Math.floor(state.clockSeconds)}-${index}-${state.rngSeed.toString(16)}`,
    customer: customer.name,
    items,
    reward: Math.max(1, Math.round(baseValue * bounty)),
    xpReward: customer.secret ? 12 : 3 + items.length * 2,
    expiresAt: state.clockSeconds + 900 + nextRandom(state) * 1800,
    secret: customer.secret === true,
    rareSeedId
  };
}

function maintainOrders(state) {
  state.market.orders = state.market.orders.filter((order) => order.expiresAt > state.clockSeconds);
  if (state.reputation < 2) return;
  let attempts = 0;
  while (state.market.orders.length < 3 && attempts < 3) {
    const order = createOrder(state, attempts++);
    if (!order) break;
    state.market.orders.push(order);
  }
}

function getSeasonalMultiplier(state, flowerId) {
  return state.market.themeId === GREENHOUSE_MARKET.seasonalTheme
    && GREENHOUSE_MARKET.seasonalFlowerIds.includes(flowerId)
    ? GREENHOUSE_MARKET.seasonalBonus
    : 1;
}

export function getGreenhouseMarketPrice(stateValue, flowerId) {
  const state = normalizeGreenhouseState(stateValue);
  const flower = GREENHOUSE_FLOWERS[flowerId];
  if (!flower) return 0;
  const demand = state.market.demand[flowerId] ?? GREENHOUSE_MARKET.initialDemand;
  const packaging = state.upgrades.premiumPackaging ? GREENHOUSE_ECONOMY.premiumPackagingMultiplier : 1;
  return Math.round(flower.priceBase * demand * getSeasonalMultiplier(state, flowerId) * packaging);
}

function updateMarket(state, themeId) {
  if (typeof themeId === 'string') state.market.themeId = themeId;
  if (state.clockSeconds < state.market.nextUpdateAt) return;
  for (const id of GREENHOUSE_FLOWER_ORDER) {
    state.market.previousDemand[id] = state.market.demand[id];
    const sales = state.market.lastSales[id] || 0;
    const drift = (nextRandom(state) - 0.5) * 0.18 + Math.min(0.08, sales * GREENHOUSE_MARKET.demandRecoveryPerUpdate);
    state.market.demand[id] = clamp(
      state.market.demand[id] + drift,
      GREENHOUSE_MARKET.minimumDemand,
      GREENHOUSE_MARKET.maximumDemand
    );
    state.market.lastSales[id] = 0;
  }
  state.market.updatedAt = state.clockSeconds;
  state.market.nextUpdateAt = state.clockSeconds + GREENHOUSE_MARKET.updateSeconds;
}

function updateThermostat(zone, target, caps) {
  if (!zone.auto || !target) return;
  const actuators = zone.actuators;
  const climate = zone.climate;
  if (climate.T < target.temperature[0] - 1 && actuators.heating < caps.heating) {
    actuators.heating++;
  } else if (climate.T > target.temperature[1] + 1 && actuators.heating > 0) {
    actuators.heating--;
  }
  if (climate.H < target.humidity[0] - 2 && actuators.nebulizer < caps.nebulizer) {
    actuators.nebulizer++;
  } else if (climate.H > target.humidity[1] + 2 && actuators.nebulizer > 0) {
    actuators.nebulizer--;
  }
  if (climate.L < target.light[0] - 2 && actuators.lamps < caps.lamps) {
    actuators.lamps++;
  } else if (climate.L > target.light[1] + 2 && actuators.lamps > 0) {
    actuators.lamps--;
  }
  const temperatureError = Math.max(0, target.temperature[0] - climate.T, climate.T - target.temperature[1]);
  const humidityError = Math.max(0, target.humidity[0] - climate.H, climate.H - target.humidity[1]);
  if ((temperatureError > 2 || humidityError > 8) && actuators.ventilation > 0) {
    actuators.ventilation--;
  } else if (climate.H > target.humidity[1] + 5 && actuators.ventilation < caps.ventilation) {
    actuators.ventilation++;
  }
}

function stepBed(state, bed, zone, dt, options) {
  if (!bed.flowerId) return;
  const flower = GREENHOUSE_FLOWERS[bed.flowerId];
  const climate = zone.climate;
  const comfort = getPlantComfort(flower, climate, bed.water);
  const outsideTolerance = distanceFromRange(climate.T, flower.temperature) > GREENHOUSE_CLIMATE.tolerance.T
    || distanceFromRange(climate.H, flower.humidity) > GREENHOUSE_CLIMATE.tolerance.H
    || distanceFromRange(climate.L, flower.light) > GREENHOUSE_CLIMATE.tolerance.L;
  const stressed = outsideTolerance || bed.water < 10;

  if (bed.wilted) {
    if (options.offline) return;
    bed.wiltedSeconds += dt;
    if (!stressed && bed.water >= 40) {
      bed.wilted = false;
      bed.wiltedSeconds = 0;
      bed.wiltStressSeconds = 0;
      addEvent(state, `${flower.name}: recuperou depois de corrigir as condições.`);
    } else if (bed.wiltedSeconds >= GREENHOUSE_CLIMATE.pests.wiltRecoverySeconds) {
      bed.flowerId = null;
      bed.growthProgress = 0;
      bed.fertilizerBoost = false;
      bed.pest = null;
      addEvent(state, `${flower.name}: murchou e teve de ser removida.`);
    }
    return;
  }

  const tempFactor = climateGrowthFactor(climate.T, flower.temperature, GREENHOUSE_CLIMATE.tolerance.T);
  const humidityFactor = climateGrowthFactor(climate.H, flower.humidity, GREENHOUSE_CLIMATE.tolerance.H);
  const lightFactor = climateGrowthFactor(climate.L, flower.light, GREENHOUSE_CLIMATE.tolerance.L);
  const waterFactor = bed.water >= 25 ? 1 : bed.water >= 10 ? 0.5 : 0.1;
  const fertilizerFactor = bed.fertilizerBoost ? 1.15 : 1;
  bed.growthProgress = clamp(
    bed.growthProgress + dt * Math.min(tempFactor, humidityFactor, lightFactor) * waterFactor * fertilizerFactor
      / flower.timeBaseSeconds,
    0,
    1
  );
  bed.observedSeconds += dt;
  for (const key of ['T', 'H', 'L', 'W']) bed.comfort[key] += comfort[key] * dt;

  const water = GREENHOUSE_CLIMATE.water;
  const waterUsePerMinute = water.baseUsePerMinute * (
    1
    + Math.max(0, climate.T - 18) * water.heatUseFactor
    + Math.max(0, climate.L - 60) * water.lightUseFactor
  ) * (1 - (climate.H - 50) * water.humidityUseFactor);
  const waterRate = options.offline
    ? GREENHOUSE_CLIMATE.offline.waterRateMultiplier
    : 1;
  bed.water = clamp(
    bed.water - waterUsePerMinute * dt / MINUTES_PER_HOUR * waterRate,
    options.offline ? GREENHOUSE_CLIMATE.offline.minWater : 0,
    100
  );
  if (state.upgrades.dripIrrigation && !options.offline) {
    bed.water = Math.max(bed.water, GREENHOUSE_CLIMATE.water.dripMinimum);
  }

  if (!options.offline && stressed) bed.wiltStressSeconds += dt;
  else bed.wiltStressSeconds = Math.max(0, bed.wiltStressSeconds - dt * 0.5);
  if (!options.offline && bed.wiltStressSeconds >= GREENHOUSE_CLIMATE.pests.wiltStressSeconds) {
    bed.wilted = true;
    bed.wiltedSeconds = 0;
    bed.wiltQualityPenalty = Math.max(bed.wiltQualityPenalty, 15);
    addEvent(state, `${flower.name}: está a murchar; corrige a água ou o clima rapidamente.`);
    return;
  }

  if (climate.H > 75 && zone.actuators.ventilation === 0) bed.humidityRiskSeconds += dt;
  else bed.humidityRiskSeconds = Math.max(0, bed.humidityRiskSeconds - dt * 0.5);
  if (!options.offline && !bed.pest && state.clockSeconds >= bed.pestCheckAt) {
    const likelyPests = [];
    if (climate.T > 24 && climate.H < 45 && !state.upgrades.biologicalControl) likelyPests.push('aphids');
    if (climate.H > 85 || (climate.H > 75 && zone.actuators.ventilation === 0 && bed.humidityRiskSeconds >= 180)) {
      likelyPests.push('mildew');
    }
    if (climate.T > 26 && climate.H < 40 && !state.upgrades.biologicalControl) likelyPests.push('mites');
    const baseline = stressed ? 0.18 : 0.05;
    const conditionChance = likelyPests.length ? 0.35 : 0;
    if (nextRandom(state) < baseline + conditionChance) {
      const types = likelyPests.length ? likelyPests : ['aphids', 'mildew', 'mites'];
      bed.pest = { type: types[Math.floor(nextRandom(state) * types.length)], severity: 10 };
      addEvent(state, `${flower.name}: surgiu uma praga.`);
    }
    bed.pestCheckAt = state.clockSeconds
      + GREENHOUSE_CLIMATE.pests.checkMinSeconds
      + nextRandom(state) * (GREENHOUSE_CLIMATE.pests.checkMaxSeconds - GREENHOUSE_CLIMATE.pests.checkMinSeconds);
  }
  if (bed.pest) {
    const stressMultiplier = stressed ? 1.7 : 1;
    bed.pest.severity = clamp(
      bed.pest.severity + dt / GREENHOUSE_CLIMATE.pests.severitySeconds * 100 * stressMultiplier,
      0,
      100
    );
    if (!options.offline && bed.pest.severity >= GREENHOUSE_CLIMATE.pests.spreadThreshold) {
      const adjacent = state.beds.find((candidate) =>
        !candidate.pest && candidate.flowerId && Math.abs(candidate.id - bed.id) === 1
      );
      if (adjacent && nextRandom(state) < 0.01 * dt) {
        adjacent.pest = { type: bed.pest.type, severity: 8 };
        addEvent(state, `A praga alastrou-se para o canteiro ${adjacent.id + 1}.`);
      }
    }
  }
}

export function stepGreenhouse(stateValue, deltaSeconds, options = {}) {
  const state = normalizeGreenhouseState(stateValue);
  const dt = clamp(finite(deltaSeconds), 0, 60);
  if (dt === 0) return state;
  const settings = { offline: options.offline === true, naturalLight: finite(options.naturalLight, GREENHOUSE_CLIMATE.naturalLight) };
  const zone = state.zones[0];
  const targetFlower = GREENHOUSE_FLOWERS[
    state.beds.find((bed) => bed.flowerId)?.flowerId || state.selectedSeed
  ];
  const actuatorCaps = {
    heating: getActuatorMax(state, 'heating'),
    ventilation: getActuatorMax(state, 'ventilation'),
    nebulizer: getActuatorMax(state, 'nebulizer'),
    lamps: getActuatorMax(state, 'lamps')
  };
  updateThermostat(zone, targetFlower, actuatorCaps);
  const equilibrium = calculateClimateEquilibrium(zone.actuators, settings.naturalLight);
  for (const key of ['T', 'H', 'L']) {
    const tau = GREENHOUSE_CLIMATE.tau[key];
    zone.climate[key] = equilibrium[key] + (zone.climate[key] - equilibrium[key]) * Math.exp(-dt / tau);
  }
  for (const bed of state.beds) {
    if (bed.flowerId && bed.pestCheckAt === 0) {
      bed.pestCheckAt = state.clockSeconds
        + GREENHOUSE_CLIMATE.pests.checkMinSeconds
        + nextRandom(state) * (GREENHOUSE_CLIMATE.pests.checkMaxSeconds - GREENHOUSE_CLIMATE.pests.checkMinSeconds);
    }
    stepBed(state, bed, zone, dt, settings);
  }
  state.clockSeconds += dt;
  updateMarket(state, options.themeId);
  state.market.importerCooldown = Math.max(0, state.market.importerCooldown - dt);
  maintainOrders(state);
  state.lastUpdatedAt += dt * 1000;
  return state;
}

function getAvailableBalance(value) {
  return Math.max(0, finite(value));
}

function actionResult(state, success, message, coinsDelta = 0, extra = {}) {
  return { state, result: { success, message, coinsDelta, ...extra } };
}

function consumeStock(stock, flowerId, quantity, minimumQuality) {
  const floor = QUALITY_ORDER.indexOf(minimumQuality);
  const availableGrades = QUALITY_ORDER.slice(floor).reverse();
  const plan = [];
  let needed = quantity;
  for (const quality of availableGrades) {
    const take = Math.min(stock[flowerId][quality], needed);
    if (take > 0) plan.push({ quality, quantity: take });
    needed -= take;
    if (needed === 0) break;
  }
  return needed === 0 ? plan : null;
}

function deliverOrder(state, orderId) {
  const orderIndex = state.market.orders.findIndex((order) => order.id === orderId);
  if (orderIndex < 0) return actionResult(state, false, 'Esta encomenda já não está disponível.');
  const order = state.market.orders[orderIndex];
  const plans = [];
  for (const item of order.items) {
    const plan = consumeStock(state.stock, item.flowerId, item.quantity, item.minimumQuality);
    if (!plan) return actionResult(state, false, 'Ainda não tens todas as flores com a qualidade pedida.');
    plans.push({ flowerId: item.flowerId, plan });
  }
  for (const { flowerId, plan } of plans) {
    for (const item of plan) {
      state.stock[flowerId][item.quality] -= item.quantity;
      state.market.lastSales[flowerId] += item.quantity;
      state.market.demand[flowerId] = clamp(
        state.market.demand[flowerId] - GREENHOUSE_MARKET.saleDemandDropPerUnit * item.quantity,
        GREENHOUSE_MARKET.minimumDemand,
        GREENHOUSE_MARKET.maximumDemand
      );
    }
  }
  state.market.orders.splice(orderIndex, 1);
  if (order.rareSeedId) {
    state.seeds[order.rareSeedId]++;
    addEvent(state, `Bónus da encomenda: recebeste uma semente rara de ${GREENHOUSE_FLOWERS[order.rareSeedId].name}.`);
  }
  const xp = order.xpReward;
  awardExperience(state, xp);
  if (state.diary.tutorial.step === 4) setTutorialStep(state, 5);
  addEvent(state, `Encomenda de ${order.customer} entregue: +${order.reward} moedas e ${xp} XP.`);
  return actionResult(state, true, `Encomenda entregue por ${order.reward} moedas.`, order.reward, { xp });
}

export function applyGreenhouseAction(stateValue, action, availableCoins = 0) {
  const state = normalizeGreenhouseState(stateValue);
  if (!action || typeof action !== 'object' || typeof action.type !== 'string') {
    return actionResult(state, false, 'Ação inválida.');
  }
  const coins = getAvailableBalance(availableCoins);
  const bed = state.beds.find(({ id }) => id === Number(action.bedId));
  switch (action.type) {
    case 'select-seed': {
      if (!Object.hasOwn(GREENHOUSE_FLOWERS, action.flowerId)) {
        return actionResult(state, false, 'Semente desconhecida.');
      }
      const flower = GREENHOUSE_FLOWERS[action.flowerId];
      if (state.reputation < GREENHOUSE_TIER_UNLOCKS[flower.tier]) {
        return actionResult(state, false, 'A reputação ainda não desbloqueou esta semente.');
      }
      if (flower.themeUnlock && state.market.themeId !== flower.themeUnlock) {
        return actionResult(state, false, 'Esta semente só está disponível com o tema Natal Nevado ativo.');
      }
      state.selectedSeed = action.flowerId;
      return actionResult(state, true, `Semente selecionada: ${flower.name}.`);
    }
    case 'plant': {
      const flowerId = action.flowerId || state.selectedSeed;
      if (!bed || bed.flowerId) return actionResult(state, false, 'Escolhe um canteiro vazio.');
      if (!Object.hasOwn(GREENHOUSE_FLOWERS, flowerId) || state.seeds[flowerId] < 1) {
        return actionResult(state, false, 'Não tens sementes desta flor.');
      }
      const flower = GREENHOUSE_FLOWERS[flowerId];
      if (state.reputation < GREENHOUSE_TIER_UNLOCKS[flower.tier]) {
        return actionResult(state, false, 'A reputação ainda não desbloqueou esta flor.');
      }
      if (flower.themeUnlock && state.market.themeId !== flower.themeUnlock) {
        return actionResult(state, false, 'A Rosa-Cristal só pode ser cultivada com o tema Natal Nevado ativo.');
      }
      state.seeds[flowerId]--;
      Object.assign(bed, createBed(bed.id), { flowerId });
      if (state.diary.tutorial.step === 0) setTutorialStep(state, 1);
      addEvent(state, `${flower.name} plantada no canteiro ${bed.id + 1}.`);
      return actionResult(state, true, `${flower.name} plantada.`);
    }
    case 'water': {
      if (!bed?.flowerId) return actionResult(state, false, 'Este canteiro não precisa de rega agora.');
      bed.water = clamp(bed.water + GREENHOUSE_CLIMATE.water.plantWaterAmount, 0, 100);
      if (state.diary.tutorial.step === 2) setTutorialStep(state, 3);
      return actionResult(state, true, bed.wilted
        ? `Canteiro ${bed.id + 1} regado; corrige também o clima para recuperar a planta.`
        : `Canteiro ${bed.id + 1} regado.`);
    }
    case 'water-all': {
      const cooldown = GREENHOUSE_CLIMATE.water.allCooldownSeconds;
      if (state.clockSeconds - state.market.lastWaterAllAt < cooldown) {
        return actionResult(state, false, 'A mangueira ainda está a recuperar; tenta novamente daqui a pouco.');
      }
      const activeBeds = state.beds.filter((candidate) => candidate.flowerId);
      if (!activeBeds.length) return actionResult(state, false, 'Não há plantas que precisem de rega.');
      for (const candidate of activeBeds) {
        candidate.water = clamp(candidate.water + GREENHOUSE_CLIMATE.water.plantWaterAmount, 0, 100);
        if (state.diary.tutorial.step === 2) setTutorialStep(state, 3);
      }
      state.market.lastWaterAllAt = state.clockSeconds;
      return actionResult(state, true, `Regaste ${activeBeds.length} canteiro(s).`);
    }
    case 'fertilize': {
      if (!bed?.flowerId || bed.fertilizerBoost) return actionResult(state, false, 'Este canteiro não pode receber adubo agora.');
      if (state.supplies.fertilizer < 1) return actionResult(state, false, 'Não tens adubo; compra mais no mercado.');
      state.supplies.fertilizer--;
      bed.fertilizerBoost = true;
      addEvent(state, `Adubo aplicado no canteiro ${bed.id + 1}.`);
      return actionResult(state, true, 'Adubo aplicado: crescimento +15% e qualidade +8.');
    }
    case 'uproot': {
      if (!bed?.flowerId) return actionResult(state, false, 'Este canteiro já está vazio.');
      const flowerName = GREENHOUSE_FLOWERS[bed.flowerId].name;
      Object.assign(bed, createBed(bed.id));
      addEvent(state, `${flowerName} removida do canteiro ${bed.id + 1}.`);
      return actionResult(state, true, `${flowerName} removida; a semente não foi devolvida.`);
    }
    case 'treat-pest': {
      if (!bed?.pest) return actionResult(state, false, 'Este canteiro não tem pragas.');
      if (state.supplies.treatment < 1) return actionResult(state, false, 'Não tens tratamento biológico; compra mais no mercado.');
      state.supplies.treatment--;
      bed.pestQualityPenalty = 5;
      bed.pest = null;
      bed.pestCheckAt = state.clockSeconds + GREENHOUSE_CLIMATE.pests.checkMaxSeconds;
      addEvent(state, `Praga tratada no canteiro ${bed.id + 1}.`);
      return actionResult(state, true, 'Praga tratada.');
    }
    case 'harvest': {
      if (!bed?.flowerId || bed.wilted || bed.growthProgress < 1) {
        return actionResult(state, false, 'A flor ainda não está pronta para colher.');
      }
      const flower = GREENHOUSE_FLOWERS[bed.flowerId];
      const score = qualityScore(bed, flower, state.zones[0].climate);
      const quality = qualityFromScore(score);
      const quantity = flower.yield + (quality === 'perfeita' ? 1 : 0);
      state.stock[flower.id][quality] += quantity;
      let seedsReturned = false;
      const returnChance = quality === 'perfeita'
        ? GREENHOUSE_MARKET.seedReturnPerfect
        : quality === 'excelente'
          ? GREENHOUSE_MARKET.seedReturnExcellent
          : 0;
      if (returnChance > 0 && nextRandom(state) < returnChance) {
        state.seeds[flower.id]++;
        seedsReturned = true;
      }
      state.diary.totalHarvests++;
      const record = state.diary.flowers[flower.id] || { harvests: 0, bestQuality: null, suggestedClimate: false };
      record.harvests++;
      if (!record.bestQuality || QUALITY_ORDER.indexOf(quality) > QUALITY_ORDER.indexOf(record.bestQuality)) {
        record.bestQuality = quality;
      }
      record.suggestedClimate ||= score >= 40;
      state.diary.flowers[flower.id] = record;
      const xp = GREENHOUSE_REPUTATION.xpByTier[flower.tier]
        + GREENHOUSE_REPUTATION.qualityBonus[quality];
      awardExperience(state, xp);
      if (state.diary.tutorial.step === 3) setTutorialStep(state, 4);
      addEvent(state, `${flower.name} colhida: ${quantity} unidade(s), qualidade ${quality} (${score}%).`);
      Object.assign(bed, createBed(bed.id));
      maintainOrders(state);
      return actionResult(state, true, `${quantity} ${flower.name} colhida(s) com qualidade ${quality}.${seedsReturned ? ' Recebeste uma semente.' : ''}`, 0, {
        flowerId: flower.id,
        quantity,
        quality,
        score,
        xp,
        seedsReturned
      });
    }
    case 'sell': {
      const flower = GREENHOUSE_FLOWERS[action.flowerId];
      const quality = QUALITY_ORDER.includes(action.quality) ? action.quality : null;
      const quantity = clamp(Math.floor(finite(action.quantity, 1)), 1, 100000);
      if (!flower || !quality || state.stock[flower.id][quality] < quantity) {
        return actionResult(state, false, 'Stock insuficiente para esta venda.');
      }
      state.stock[flower.id][quality] -= quantity;
      const revenue = Math.round(getGreenhouseMarketPrice(state, flower.id) * QUALITY_MULTIPLIERS[quality] * quantity);
      state.market.demand[flower.id] = clamp(
        state.market.demand[flower.id] - GREENHOUSE_MARKET.saleDemandDropPerUnit * quantity,
        GREENHOUSE_MARKET.minimumDemand,
        GREENHOUSE_MARKET.maximumDemand
      );
      state.market.lastSales[flower.id] += quantity;
      const xp = Math.max(1, Math.ceil(quantity / 2));
      awardExperience(state, xp);
      if (state.diary.tutorial.step === 4) setTutorialStep(state, 5);
      addEvent(state, `Venda direta: ${quantity} ${flower.name} (${quality}) por ${revenue} moedas.`);
      maintainOrders(state);
      return actionResult(state, true, `Venda concluída: +${revenue} moedas.`, revenue, { xp });
    }
    case 'deliver-order':
      return deliverOrder(state, String(action.orderId || ''));
    case 'buy-seed': {
      const flower = GREENHOUSE_FLOWERS[action.flowerId];
      if (!flower) return actionResult(state, false, 'Semente desconhecida.');
      if (state.reputation < GREENHOUSE_TIER_UNLOCKS[flower.tier]) {
        return actionResult(state, false, 'A reputação ainda não desbloqueou esta semente.');
      }
      if (flower.themeUnlock && state.market.themeId !== flower.themeUnlock) {
        return actionResult(state, false, 'Esta semente só está disponível com o tema Natal Nevado ativo.');
      }
      if (GREENHOUSE_TIER4_IDS.includes(flower.id) && state.reputation < 8) {
        return actionResult(state, false, 'A importação de sementes raras desbloqueia na reputação 8.');
      }
      if (GREENHOUSE_TIER4_IDS.includes(flower.id) && state.market.importerCooldown > 0) {
        return actionResult(state, false, 'O importador ainda está a preparar a próxima semente.');
      }
      const cost = GREENHOUSE_TIER4_IDS.includes(flower.id)
        ? Math.round(flower.seedPrice * 2)
        : flower.seedPrice;
      if (coins < cost) return actionResult(state, false, `São necessárias ${cost} moedas.`);
      state.seeds[flower.id]++;
      state.market.importerCooldown = GREENHOUSE_TIER4_IDS.includes(flower.id) ? 3600 : state.market.importerCooldown;
      return actionResult(state, true, `Semente de ${flower.name} comprada.`, -cost);
    }
    case 'buy-supply': {
      const supply = action.supply;
      if (!Object.hasOwn(GREENHOUSE_SUPPLY_PRICES, supply)) {
        return actionResult(state, false, 'Consumível desconhecido.');
      }
      const quantity = clamp(Math.floor(finite(action.quantity, 1)), 1, 20);
      const cost = GREENHOUSE_SUPPLY_PRICES[supply] * quantity;
      if (coins < cost) return actionResult(state, false, `São necessárias ${cost} moedas.`);
      state.supplies[supply] += quantity;
      return actionResult(state, true, `${quantity} unidade(s) comprada(s).`, -cost);
    }
    case 'buy-upgrade': {
      const item = GREENHOUSE_UPGRADES.find(({ id }) => id === action.upgradeId);
      if (!item) return actionResult(state, false, 'Melhoria desconhecida.');
      if (state.reputation < item.reputation) return actionResult(state, false, 'A reputação ainda não desbloqueou esta melhoria.');
      if (state.upgrades[item.effect === 'thermostat' ? 'thermostat'
        : item.effect === 'drip' ? 'dripIrrigation'
          : item.effect === 'biocontrol' ? 'biologicalControl'
            : item.effect === 'premium' ? 'premiumPackaging'
              : item.effect] === true
        || (item.effect === 'heating-4' && state.upgrades.heatingMax >= 4)
        || (item.effect === 'heating-5' && state.upgrades.heatingMax >= 5)
        || (item.effect === 'nebulizer-4' && state.upgrades.nebulizerMax >= 4)
        || (item.effect === 'nebulizer-5' && state.upgrades.nebulizerMax >= 5)
        || (item.effect === 'lamps-3' && state.upgrades.lampsMax >= 3)) {
        return actionResult(state, false, 'Esta melhoria já foi comprada.');
      }
      if (coins < item.cost) return actionResult(state, false, `São necessárias ${item.cost} moedas.`);
      if (item.effect === 'thermostat') state.upgrades.thermostat = true;
      if (item.effect === 'drip') state.upgrades.dripIrrigation = true;
      if (item.effect === 'biocontrol') state.upgrades.biologicalControl = true;
      if (item.effect === 'premium') state.upgrades.premiumPackaging = true;
      if (item.effect === 'heating-4') state.upgrades.heatingMax = 4;
      if (item.effect === 'heating-5') state.upgrades.heatingMax = 5;
      if (item.effect === 'nebulizer-4') state.upgrades.nebulizerMax = 4;
      if (item.effect === 'nebulizer-5') state.upgrades.nebulizerMax = 5;
      if (item.effect === 'lamps-3') state.upgrades.lampsMax = 3;
      addEvent(state, `Melhoria comprada: ${item.name}.`);
      return actionResult(state, true, `${item.name} instalada.`, -item.cost);
    }
    case 'set-actuator': {
      const actuator = action.actuator;
      const zone = state.zones.find(({ id }) => id === (action.zoneId || 'main'));
      if (!zone || !ACTUATOR_KEYS.includes(actuator)) return actionResult(state, false, 'Controlo climático inválido.');
      const next = clamp(
        Math.floor(finite(action.value, zone.actuators[actuator])),
        0,
        getActuatorMax(state, actuator)
      );
      zone.actuators[actuator] = next;
      return actionResult(state, true, `${actuator}: nível ${next}.`);
    }
    case 'apply-recipe': {
      const flowerId = action.flowerId || state.selectedSeed;
      if (!state.diary.flowers[flowerId]?.suggestedClimate) {
        return actionResult(state, false, 'A receita de clima fica disponível após uma colheita de qualidade Boa ou superior.');
      }
      const recipe = findClimateRecipe(state, flowerId);
      if (!recipe) return actionResult(state, false, 'Ainda não tens melhorias suficientes para uma receita viável.');
      state.zones[0].actuators = { ...recipe.actuators };
      return actionResult(state, true, `Receita aplicada para ${GREENHOUSE_FLOWERS[flowerId].name}.`);
    }
    case 'toggle-auto': {
      const zone = state.zones[0];
      if (!state.upgrades.thermostat) return actionResult(state, false, 'Compra primeiro o termóstato inteligente.');
      zone.auto = !zone.auto;
      return actionResult(state, true, zone.auto ? 'Termóstato automático ativado.' : 'Controlo automático desativado.');
    }
    case 'mark-tutorial-seen':
      state.diary.tutorial.skipped = true;
      state.diary.tutorial.completed = true;
      state.diary.tutorialSeen = true;
      return actionResult(state, true, 'Tutorial concluído.');
    case 'set-tutorial-step':
      setTutorialStep(state, Math.max(state.diary.tutorial.step, finite(action.step)));
      return actionResult(state, true, 'Tutorial atualizado.');
    case 'restart-tutorial':
      state.diary.tutorial = { step: 0, completed: false, skipped: false };
      state.diary.tutorialSeen = false;
      return actionResult(state, true, 'Tutorial reiniciado.');
    default:
      return actionResult(state, false, 'Ação desconhecida.');
  }
}

export function simulateGreenhouseOffline(stateValue, elapsedMs, now = Date.now()) {
  const state = normalizeGreenhouseState(stateValue, now);
  const elapsed = clamp(finite(elapsedMs), 0, GREENHOUSE_CLIMATE.offline.maxElapsedMs);
  const steps = Math.ceil(elapsed / (GREENHOUSE_CLIMATE.offline.stepSeconds * 1000));
  const stepMs = steps > 0 ? elapsed / steps : 0;
  let result = state;
  for (let index = 0; index < steps; index++) {
    result = stepGreenhouse(result, stepMs / 1000, { offline: true });
  }
  result.lastUpdatedAt = now;
  return result;
}

export function getGreenhouseQuality(bedValue, stateValue) {
  const state = normalizeGreenhouseState(stateValue);
  const bed = normalizeBed(bedValue, finite(bedValue?.id));
  const flower = GREENHOUSE_FLOWERS[bed.flowerId];
  if (!flower) return { score: 0, quality: 'comum' };
  const score = qualityScore(bed, flower, state.zones[0].climate, true);
  return { score, quality: qualityFromScore(score) };
}

export const GREENHOUSE_QUALITY_ORDER = QUALITY_ORDER;
export const GREENHOUSE_QUALITY_MULTIPLIERS = QUALITY_MULTIPLIERS;
