export const VERIFICATIONS = 'https://mybusinessverifications.googleapis.com/v1';

export function merchantStatus(voice) {
  const reason = voice.complyWithGuidelines?.recommendationReason;
  if (reason === 'BUSINESS_LOCATION_SUSPENDED') return 'suspended';
  if (reason === 'BUSINESS_LOCATION_DISABLED') return 'disabled';
  if (voice.resolveOwnershipConflict) return 'ownership_conflict';
  if (voice.complyWithGuidelines) return 'guideline_review';
  if (voice.verify) return voice.verify.hasPendingVerification ? 'verification_started' : 'verify';
  if (voice.waitForVoiceOfMerchant) return 'review';
  if (voice.hasVoiceOfMerchant === true) return 'active';
  return 'unknown';
}

export function businessOpenStatus(data) {
  const status = data.openInfo?.status;
  return ['OPEN', 'CLOSED_TEMPORARILY', 'CLOSED_PERMANENTLY'].includes(status) ? status : null;
}
