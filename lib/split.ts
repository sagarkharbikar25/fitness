import { RESTORE_COSTS, SPLIT_BOTH_SHARE, SPLIT_MISSED_SHARE } from "./constants";

export function getRestoreCost(restoresUsed: number): number {
  const idx = Math.min(Math.max(0, restoresUsed), RESTORE_COSTS.length - 1);
  return RESTORE_COSTS[idx];
}

export interface SplitResult {
  cost: number;
  split: Record<string, number>;
  mode: "one_missed" | "both_or_none" | "cover";
  missedId: string | null;
  buddyId: string | null;
}

/**
 * Compute restore cost split between the two duo members.
 * - Exactly 1 missed: missed pays 70%, buddy pays 30% (or buddy covers 100% if cover=true and requester is buddy).
 * - Both missed or 0 missed: 50/50 (any odd coin goes to the second member).
 */
export function computeRestoreSplit(params: {
  memberIds: string[];
  missedIds: string[];
  restoresUsed: number;
  requesterId: string;
  cover?: boolean;
}): SplitResult {
  const { memberIds, missedIds, restoresUsed, requesterId, cover } = params;
  const cost = getRestoreCost(restoresUsed);
  const uniqueMissed = missedIds.filter((id) => memberIds.includes(id));

  if (memberIds.length === 2 && uniqueMissed.length === 1) {
    const missedId = uniqueMissed[0];
    const buddyId = memberIds.find((id) => id !== missedId)!;
    if (cover && requesterId === buddyId) {
      return {
        cost,
        split: { [missedId]: 0, [buddyId]: cost },
        mode: "cover",
        missedId,
        buddyId,
      };
    }
    const missedShare = Math.round(cost * SPLIT_MISSED_SHARE);
    const buddyShare = cost - missedShare;
    return {
      cost,
      split: { [missedId]: missedShare, [buddyId]: buddyShare },
      mode: "one_missed",
      missedId,
      buddyId,
    };
  }

  const firstShare = Math.floor(cost * SPLIT_BOTH_SHARE);
  const secondShare = cost - firstShare;
  const split: Record<string, number> = {};
  if (memberIds.length >= 2) {
    split[memberIds[0]] = firstShare;
    split[memberIds[1]] = secondShare;
  } else if (memberIds.length === 1) {
    split[memberIds[0]] = cost;
  }
  return { cost, split, mode: "both_or_none", missedId: null, buddyId: null };
}
