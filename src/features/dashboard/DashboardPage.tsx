import StudyDetails from "./StudyDetails";
import type { Summary } from "../../api/types";
import { useState } from "react";
import Layout from "../../components/Layout";

type Domain = { recent?: number; understood?: number; wrong?: number;  name: string; confused: number; total: number; rated?: number; score?: number | null; repeatRate?: number | null; canShowRatio?: boolean };

export type DashboardAnalysis = {
  domains: Domain[];
  priorityName?: string | null;
  summary?: Summary;
  repeatedQuestions: number;
  reviewId?: string;

  analyzedAt: string;
};

export default function DashboardPage({
  analysis,
  isSample = false,
  empty = false,
}: {
  analysis: DashboardAnalysis | null;
  isSample?: boolean;
  empty?: boolean;
}) {
  const [message, setMessage] = useState("");
  const summary = analysis?.summary;
  const priority = isSample ? analysis?.domains[0] : analysis?.domains.find(item => item.name === analysis.priorityName);
  const analysisTime = analysis && Number.isFinite(Date.parse(analysis.analyzedAt)) && new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(analysis.analyzedAt)).replaceAll("-", ".");

  return (
    <Layout page="dashboard">
      <main className="dashboard-content">
        {analysis ? (
          <>
            {summary && <p>전체 기록 <strong>{summary.totalQuestions}개</strong> · 최근 7일 <strong>{summary.recentQuestions}개</strong></p>}
            {priority ? <section className="dashboard-priority" aria-labelledby="review-domain">
              <p className="dashboard-caption">지금 가장 먼저 복습할 영역</p>
              <h1 id="review-domain">{priority.name}</h1>
              <p className="dashboard-summary">
                질문 {priority.total}회 중 {priority.confused}회 헷갈림, 반복 질문 {analysis.repeatedQuestions}회
              </p>
              <button
                className="dashboard-review"
                type="button"
                onClick={() => {
                  if (isSample) setMessage("예시 데이터에서는 복습할 수 없어요.");
                  else location.assign(analysis.reviewId ? "?view=record&id=" + encodeURIComponent(analysis.reviewId) : "?view=records");
                }}
              >
                복습 시작
              </button>
              <p className="dashboard-feedback" role="status">{message}</p>
            </section> : <section className="dashboard-priority">
              <h1>복습 순위를 정하기엔 데이터가 부족해요</h1>
              <p className="dashboard-summary">내 기록에서 답변 이해도를 평가해 주세요.</p>
              <a className="dashboard-review" href="?view=records">내 기록 보기</a>
            </section>}

            <section className="dashboard-ratios" aria-labelledby="domain-ratios">
              <div className="dashboard-row dashboard-caption">
                <h2 id="domain-ratios">도메인별 헷갈림 비율</h2>
                {isSample && <span>예시 데이터</span>}
              </div>
              <ul className="dashboard-domains">
                {analysis.domains.map((domain) => (
                  <li key={domain.name} className={domain === priority ? "dashboard-domain-priority" : undefined}>
                    <div className="dashboard-row">
                      <span className="dashboard-domain-name">{domain.name}</span>
                      <span className="dashboard-count">{domain.canShowRatio === false ? "헷갈림 비율 산출 불가" : `헷갈림 ${domain.confused} / ${domain.rated ?? domain.total}`}</span>
                    </div>
                    {domain.canShowRatio !== false && <div className="dashboard-track" aria-hidden="true">
                      <div style={{ width: `${domain.total ? 100 * domain.confused / (domain.rated ?? domain.total) : 0}%` }} />
                    </div>}
                    {summary && <p className="dashboard-caption">
                      전체 {domain.total}개 · 최근 7일 {domain.recent}개 ·
                      이해함 {domain.understood} ·
                      헷갈림 {domain.confused} · 오류 의심 {domain.wrong} ·
                      미평가 {domain.total - (domain.rated ?? 0)}
                    </p>}
                    {!isSample && <p className="dashboard-caption">
                      복습 점수 {domain.score ?? "산출 불가"} · 반복 비율 {domain.repeatRate == null ? "산출 불가" : domain.repeatRate}
                    </p>}
                  </li>
                ))}
              </ul>
            </section>

            {summary && <StudyDetails summary={summary} />}
            <p className="dashboard-caption">내 기록은 저장 즉시 바뀌며 분석에는 다음 정기 갱신 때 반영돼요.</p>
            {analysisTime && <p className="dashboard-updated dashboard-caption">
              매일 오전 3시 갱신 · 마지막 분석 <time dateTime={analysis.analyzedAt}>{analysisTime}</time> 기준
            </p>}
          </>
        ) : (
          <>
            <section className="dashboard-priority dashboard-empty" aria-labelledby="empty-dashboard-title">
              <h1 id="empty-dashboard-title">{empty ? "저장된 학습 기록이 없어요" : "아직 분석 결과가 없어요"}</h1>
              <p className="dashboard-summary">
                AI에게 질문하거나 MCP로 Q&amp;A를 저장하면 약점 분석이 시작돼요
              </p>
              <div className="dashboard-empty-actions">
                <a className="dashboard-review" href="?view=ask">AI에게 질문하기</a>
                <a className="dashboard-mcp" href="?view=settings#mcp-connection">MCP 연결하기</a>
              </div>
              <p className="dashboard-feedback" role="status">{message}</p>
            </section>
            <div className="dashboard-ratios dashboard-caption">
              내 기록은 바로 확인할 수 있고 분석 결과는 매일 오전 3시에 갱신돼요
            </div>
          </>
        )}
      </main>
    </Layout>
  );
}
