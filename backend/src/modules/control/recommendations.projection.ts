import type { Prisma } from "../../generated/prisma/client";

export const RECOMMENDATION_INCLUDE = {
  candidates: { orderBy: [{ rank: "asc" }, { id: "asc" }] },
} satisfies Prisma.RecommendationInclude;
export type RecommendationRecord = Prisma.RecommendationGetPayload<{
  include: typeof RECOMMENDATION_INCLUDE;
}>;

export function projectRecommendation(row: RecommendationRecord) {
  return {
    id: row.id,
    alert_id: row.alertId,
    type: row.type,
    target_id: row.targetId,
    status: row.status,
    input_versions: row.inputVersionSet,
    generated_at: row.generatedAt.toISOString(),
    no_feasible_reasons: row.noFeasibleReasons,
    candidates: row.candidates.map((candidate) => ({
      id: candidate.id,
      rank: candidate.rank,
      feasible: true,
      hard_constraints: candidate.hardConstraints,
      rank_components: candidate.rankComponents,
      canonical_signature: candidate.canonicalSignature,
      proposed_changes: candidate.proposedChanges,
    })),
    decided_by: row.decidedById,
    decided_at: row.decidedAt?.toISOString() ?? null,
    decision_reason: row.decisionReason,
    version: row.version,
  };
}
