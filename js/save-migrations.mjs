import {
  createDefaultGreenhouseState,
  migrateLegacyGreenhouse,
  normalizeGreenhouseState
} from './greenhouse-state.js';

export const CURRENT_SAVE_SCHEMA_VERSION = 3;

export function migrateSaveData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new TypeError('O save tem de ser um objeto.');
  }

  const schemaVersion = data.schemaVersion === undefined ? 1 : data.schemaVersion;
  if (!Number.isSafeInteger(schemaVersion) || schemaVersion < 1) {
    throw new TypeError('A versão do esquema do save é inválida.');
  }
  if (schemaVersion > CURRENT_SAVE_SCHEMA_VERSION) {
    throw new RangeError(
      `O save usa a versão ${schemaVersion}, mas esta versão do jogo suporta até ${CURRENT_SAVE_SCHEMA_VERSION}.`
    );
  }

  let migrated = { ...data, schemaVersion };
  if (schemaVersion === 1) {
    migrated = {
      ...migrated,
      schemaVersion: 2,
      appliedCampaignRewardIds: [],
      lastBackupImportId: null
    };
  }
  if (migrated.schemaVersion === 2) {
    migrated = {
      ...migrated,
      schemaVersion: 3,
      greenhouse: createDefaultGreenhouseState()
    };
  }
  if (migrated.schemaVersion === 3) {
    if (migrated.greenhouse?.version === 2) {
      migrated = {
        ...migrated,
        greenhouse: normalizeGreenhouseState(migrated.greenhouse)
      };
    } else {
      const { state: greenhouse, compensationCoins } = migrateLegacyGreenhouse(
        migrated.greenhouse,
        Number(migrated.lastSaveTime) || Date.now()
      );
      migrated = {
        ...migrated,
        greenhouse,
        coins: Math.max(0, Number(migrated.coins) || 0) + compensationCoins
      };
      if (compensationCoins > 0) {
        greenhouse.diary.events.push({
          at: 0,
          text: `O cultivo antigo foi convertido em ${compensationCoins} moedas.`
        });
      }
    }
  }
  return migrated;
}
