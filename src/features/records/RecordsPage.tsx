import { useState } from "react";
import Layout from "../../components/Layout";
import "./RecordsPage.css";

import { availableRecords, recordCategories, recordStorage, recordStorageKey, sampleRecords, type LearningRecord } from "./sampleRecords";

const feedbackOptions = ["이해함", "헷갈림", "오류 의심"] as const;

export default function RecordsPage({ recordId }: { recordId: string | null }) {
  const [category, setCategory] = useState<(typeof recordCategories)[number]>("전체");
  const [reverse, setReverse] = useState(false);
  const [query, setQuery] = useState("");
  const [records, setRecords] = useState(availableRecords);
  const [feedback, setFeedback] = useState(() => new Map(records.map((record) => [
    record.id,
    recordStorage(record).getItem(recordStorageKey(record, "feedback"))
      ?? (record.id === sampleRecords[0].id ? "헷갈림" : null),
  ])));
  const record = records.find(({ id }) => id === recordId);
  const visibleRecords = records.filter(({ category: recordCategory, title }) =>
    (category === "전체" || recordCategory === category)
      && title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  function updateFeedback(record: LearningRecord, option: string) {
    recordStorage(record).setItem(recordStorageKey(record, "feedback"), option);
    setFeedback((previous) => new Map(previous).set(record.id, option));
  }

  function deleteRecord(target: LearningRecord) {
    if (window.confirm("이 기록을 삭제할까요?")) {
      recordStorage(target).setItem(recordStorageKey(target, "deleted"), "true");
      recordStorage(target).removeItem(recordStorageKey(target, "feedback"));
      setRecords((previous) => previous.filter(({ id }) => id !== target.id));
      if (record?.id === target.id) {
        window.location.replace("?view=records");
      }
    }
  }

  return (
    <Layout page="records">
      <main className="records-content">
        {record ? (
          <article>
            <a className="records-back" href="?view=records">← 목록으로</a>
            <ul className="record-tags" aria-label="기록 정보">
              {[record.domain, record.id.startsWith("conversation:") ? "출처: AI 질문" : "출처: 외부 AI", "검증: 미확인", record.status].map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
            <h1>{record.title}</h1>
            <div className="record-answer">
              {record.answers.length ? record.answers.map((answer) => <p key={answer}>{answer}</p>) : <p>저장된 답변이 없어요.</p>}
            </div>
            {record.source && (
              <p className="record-source">출처 <a href={record.source}>{record.source}</a></p>
            )}

            <section className="record-feedback" aria-labelledby="record-feedback-title">
              <h2 id="record-feedback-title">이 답변 이해도</h2>
              <div className="record-feedback-options">
                {feedbackOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    data-feedback={option}
                    aria-pressed={feedback.get(record.id) === option}
                    onClick={() => updateFeedback(record, option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </section>

            {record.related && (
              <section className="record-related" aria-labelledby="record-related-title">
                <h2 id="record-related-title">비슷한 과거 질문</h2>
                <ul>
                  {record.related.map(({ title }) => (
                    <li key={title}>
                      <span>{title}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <button className="record-delete" type="button" onClick={() => deleteRecord(record)}>이 기록 삭제</button>
          </article>
        ) : (
          <section className="records-list" aria-label="내 기록">
            <input
              className="records-search"
              type="search"
              aria-label="질문 검색"
              placeholder="질문 검색"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <div className="records-filters" role="group" aria-label="도메인 필터">
              {recordCategories.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={category === option}
                  onClick={() => setCategory(option)}
                >
                  {option}
                </button>
              ))}
              <select aria-label="기록 정렬" className="record-order" value={reverse ? "old" : "new"}
                onChange={event => setReverse(event.target.value === "old")}>
                <option value="new">최신순</option>
                <option value="old">오래된순</option>
              </select>
            </div>
            <ul className="records-rows">
              {(reverse ? visibleRecords.reverse() : visibleRecords).map((item) => (
                <li key={item.id} className="records-row">
                  <a href={`?view=record&id=${item.id}`}>
                    <span>{item.title}</span>
                    <small>{item.domain} · {item.status}</small>
                  </a>
                  <div className="records-row-actions" role="group" aria-label={item.title}>
                    <select
                      className="feedback-chip"
                      aria-label={`${item.title} 이해도`}
                      value={feedback.get(item.id) ?? "미평가"}
                      data-feedback={feedback.get(item.id)}
                      onChange={(event) => updateFeedback(item, event.target.value)}
                    >
                      <option>미평가</option>
                      {feedbackOptions.map((option) => <option key={option}>{option}</option>)}
                    </select>
                    <button type="button" onClick={() => deleteRecord(item)}>삭제</button>
                  </div>
                </li>
              ))}
            </ul>
            {visibleRecords.length === 0 && (
              <p className="dashboard-caption">
                {records.length === 0 ? "아직 기록이 없어요." : "조건에 맞는 질문이 없어요."}
              </p>
            )}
          </section>
        )}
      </main>
    </Layout>
  );
}
