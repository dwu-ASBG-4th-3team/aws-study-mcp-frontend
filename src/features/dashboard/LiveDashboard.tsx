import { eligible, reviewPlan } from "./analyticsApi";
import { useEffect, useState } from "react";
import { api, domains, errorText } from "../../api/client";
import Layout from "../../components/Layout";
import DashboardPage, { type DashboardAnalysis } from "./DashboardPage";

export default function LiveDashboard() {
  const [analysis, setAnalysis] = useState<DashboardAnalysis | null>();
  const [empty, setEmpty] = useState(false);
  const [status, setStatus] = useState("분석을 불러오는 중이에요.");

  useEffect(() => {
    let active = true;
    api.summary().then((summary) => {
      if (!active) return;
      const plan = reviewPlan(summary);
      if (plan.state !== "ready") {
        setEmpty(plan.state === "empty");
        setAnalysis(null);
        return;
      }
      const first = plan.priority;
      const result = {
        summary,
        priorityName: first ? domains[first.domain] : null,
        domains: plan.stats.map(item => ({
          name: domains[item.domain], total: item.questionCount, confused: item.confusedCount,
          recent: item.recentQuestionCount, understood: item.understoodCount, wrong: item.wrongCount,
          rated: item.ratedCount, score: eligible(item) ? item.reviewScore : null,
          repeatRate: item.repeatRate, canShowRatio: item.confusionRate != null && item.ratedCount > 0,
        })),
        repeatedQuestions: first?.repeatCount ?? 0,
        analyzedAt: summary.analyzedAt ?? "",
        reviewId: summary.nextReviewItems?.find(item => item.domain === first?.domain)?.qaId,
      };
      setAnalysis(result);
    }).catch(error => { if (active) setStatus(errorText(error)); });
    return () => { active = false; };
  }, []);

  return analysis === undefined
    ? <Layout page="dashboard"><main className="dashboard-content" role="status">{status}</main></Layout>
    : <DashboardPage empty={empty} analysis={analysis} />;
}
