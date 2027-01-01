import { LEVEL_STEP_AFTER, LEVEL_THRESHOLDS } from "./constants";

export function thresholdForLevel(level: number): number {
  if (level <= 1) return 0;
  if (level <= LEVEL_THRESHOLDS.length) return LEVEL_THRESHOLDS[level - 1];
  const last = LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1];
  return last + (level - LEVEL_THRESHOLDS.length) * LEVEL_STEP_AFTER;
}

export function getLevelInfo(exp: number) {
  const safeExp = Math.max(0, Math.floor(exp));
  let level = 1;
  while (safeExp >= thresholdForLevel(level + 1)) {
    level += 1;
  }
  const currentThreshold = thresholdForLevel(level);
  const nextThreshold = thresholdForLevel(level + 1);
  const span = Math.max(1, nextThreshold - currentThreshold);
  const expInLevel = safeExp - currentThreshold;
  const progress = Math.min(1, Math.max(0, expInLevel / span));
  return {
    level,
    exp: safeExp,
    currentThreshold,
    nextThreshold,
    expInLevel,
    expNeeded: nextThreshold - safeExp,
    progress,
  };
}
