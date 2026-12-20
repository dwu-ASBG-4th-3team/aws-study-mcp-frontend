import type { Summary, DomainStat } from "../../api/types";

const ranks = { HIGH: 3, MEDIUM: 2, LOW: 1, INSUFFICIENT_DATA: 0 };

export function eligible(item: DomainStat) {
  return ranks[item.reviewPriority] > 0 && Number.isFinite(item.reviewScore);
}

export function reviewPlan(summary: Summary) {
  if (!summary.analysisAvailable) return { state: "pending" } as const;
  if (summary.totalQuestions === 0) return { state: "empty" } as const;
  const stats = (summary.domainStats ?? []).filter(item => item.questionCount > 0);
  const priority = stats.filter(eligible).sort((a, b) =>
    ranks[b.reviewPriority] - ranks[a.reviewPriority] || b.reviewScore! - a.reviewScore!
  )[0];
  return { state: "ready", stats, priority } as const;
}
