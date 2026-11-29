import {
  createGreenhouseState,
  migrateLegacyGreenhouse,
  normalizeGreenhouseState as normalizeSimulationState
} from './greenhouse-sim.js';

export const GREENHOUSE_LOCATION = Object.freeze({
  id: 'greenhouse',
  name: 'EM BREVE',
  x: -900,
  y: 400
});

export const GREENHOUSE_WORLD = Object.freeze({ width: 1000, height: 760 });

export const GREENHOUSE_BED_LAYOUT = Object.freeze([
  Object.freeze({ x: 290, y: 265 }),
  Object.freeze({ x: 500, y: 265 }),
  Object.freeze({ x: 710, y: 265 }),
  Object.freeze({ x: 290, y: 475 }),
  Object.freeze({ x: 500, y: 475 }),
  Object.freeze({ x: 710, y: 475 })
]);

export function createDefaultGreenhouseState(now = Date.now()) {
  return createGreenhouseState(now);
}

export function normalizeGreenhouseState(value, now = Date.now()) {
  return normalizeSimulationState(value, now);
}

export { migrateLegacyGreenhouse };
