export const TERMS_VERSION = '1.1';
export const PREVIOUS_TERMS_VERSION = '1.0';
export const TERMS_GRACE_END = '2026-12-29T23:59:59.999Z';
export const TERMS_ACCEPTANCE_KEY = 'floristever_terms_acceptance';
export const ONBOARDING_COMPLETED_KEY = 'floristever_onboarding_completed_v1';

export function isTermsAcceptanceValid(acceptance, now = new Date()) {
  return acceptance?.version === TERMS_VERSION
    && acceptance?.accepted === true;
}
