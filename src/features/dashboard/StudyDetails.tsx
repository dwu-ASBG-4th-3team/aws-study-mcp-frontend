import { useEffect, useState } from "react";
import { api, domains, errorText } from "../../api/client";
import type { Repeated, Summary } from "../../api/types";

type Filter = keyof typeof domains | "";

function RepeatedResults({ domain }: { domain: Filter }) {
  const [data, setData] = useState<Repeated>();
  const [message, setMessage] = useState("반복 질문을 불러오는 중이에요.");
  useEffect(() => {
    let active = true;
    api.repeated(domain || undefined).then(result => {
      if (active) setData(result);
    }).catch(error => { if (active) setMessage(errorText(error)); });
    return () => { active = false; };
  }, [domain]);

  if (!data) return <p role="status">{message}</p>;
  if (!data.analysisAvailable) return <p>반복 질문 분석을 기다리고 있어요.</p>;
  return <>
    <p>반복 질문 {data.totalRepeatCount}회 · 반복 비율 {data.repeatRate ?? "산출 불가"}</p>
    {!data.repeatedTopics?.length ? <p>반복된 질문이 없어요.</p> :
      <ul>{data.repeatedTopics.map(topic => (
        <li key={topic.domain + topic.primaryTag}>
          <span>{topic.primaryTag} · {domains[topic.domain]}</span>
          <span>질문 {topic.questionCount}회 중 {topic.repeatCount}회 반복</span>
        </li>
      ))}</ul>}
  </>;
}

export default function StudyDetails({ summary }: { summary: Summary }) {
  const [domain, setDomain] = useState<Filter>("");
  return <div className="study-details">
    <section>
      <h2>취약 개념</h2>
      {!summary.weakTopics?.length ? <p>아직 확인된 취약 개념이 없어요.</p> :
        <ul>{summary.weakTopics.map(topic => (
          <li key={topic.domain + topic.primaryTag}>
            <span>{topic.primaryTag} · {domains[topic.domain]}</span>
            <span>질문 {topic.questionCount}회 중 {topic.confusedCount}회 헷갈림</span>
          </li>
        ))}</ul>}
    </section>
    <section>
      <h2>추천 복습 질문</h2>
      {!summary.nextReviewItems?.length ? <p>아직 추천할 질문이 없어요.</p> :
        <ul>{summary.nextReviewItems.map(item => (
          <li key={item.qaId}>
            <a href={"?view=record&id=" + encodeURIComponent(item.qaId)}>{item.question}</a>
            <span>{item.reason === "CONFUSED" ? "헷갈림" : "취약 개념"} · {item.primaryTag}</span>
          </li>
        ))}</ul>}
    </section>
    <section>
      <div className="dashboard-row">
        <h2>반복 질문</h2>
        <select aria-label="반복 질문 도메인" value={domain} onChange={event => setDomain(event.target.value as Filter)}>
          <option value="">전체 도메인</option>
          {Object.entries(domains).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
      </div>
      <RepeatedResults key={domain} domain={domain} />
    </section>
  </div>;
}
