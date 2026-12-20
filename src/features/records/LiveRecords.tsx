import { useEffect, useState } from "react";
import Layout from "../../components/Layout";
import { api, domains, errorText } from "../../api/client";
import type { FeedbackReq, QaDetailRes, QaSummary, SearchHit } from "../../api/types";
import "./RecordsPage.css";

const ratings = { UNDERSTOOD: "이해함", CONFUSED: "헷갈림", WRONG: "오류 의심" };
const statuses = { PENDING: "인덱싱 대기", PROCESSING: "인덱싱 중", COMPLETED: "인덱싱 완료", FAILED: "인덱싱 실패" };
const sources = { EXTERNAL_AI: "외부 AI", INTERNAL_AI: "AI 질문", USER: "직접 입력" };
const filters = { "": "전체", SECURITY: "Security", CONCEPTS: "Concepts", TECH: "Tech", BILLING: "Billing", UNCLASSIFIED: "미분류" };
type Rating = FeedbackReq["rating"];
type Row = QaSummary | SearchHit;
const options = Object.keys(ratings) as Rating[];
const link = (id: string) => "?view=record&id=" + encodeURIComponent(id);

export default function LiveRecords({ id }: { id: string | null }) {
  const [domain, setDomain] = useState<keyof typeof filters>("");
  const [oldest, setOldest] = useState(false);
  const [feedback, setFeedback] = useState<Rating | "">("");
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [record, setRecord] = useState<QaDetailRes>();
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      if (id) {
        const detail = await api.record(id);
        if (signal.aborted) return;
        setRecord(detail);
        setLoading(false);
        const text = detail.question.trim().slice(0, 1000);
        if (!text) return;
        const hits = await api.search({ query: text, topK: 4 }, signal);
        if (!signal.aborted) setRows(hits.results.filter(hit => hit.qaId !== id).slice(0, 3));
      } else if (query.trim()) {
        const hits = await api.search({ query: query.trim(), domain: domain || undefined, feedback: feedback || undefined, topK: 10 }, signal);
        if (!signal.aborted) setRows(hits.results);
      } else {
        let page = await api.records(domain, undefined, signal);
        const items = [...page.items];
        const visited = new Set<string>();
        while (oldest && page.nextCursor && !signal.aborted) {
          if (visited.has(page.nextCursor)) throw new Error("목록을 더 불러올 수 없어요.");
          visited.add(page.nextCursor);
          page = await api.records(domain, page.nextCursor, signal);
          items.push(...page.items);
        }
        if (!signal.aborted) {
          setRows(oldest ? items.reverse() : items);
          setCursor(page.nextCursor);
        }
      }
    }
    const timer = window.setTimeout(() => {
      load().catch(error => {
        if (!signal.aborted) setMessage(errorText(error));
      }).finally(() => { if (!signal.aborted) setLoading(false); });
    }, query ? 350 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [id, domain, query, feedback, oldest]);

  function reset() {
    setRows([]);
    setLoading(true);
    setCursor(null);
    setMessage("");
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try { await action(); }
    catch (error) { setMessage(errorText(error)); }
    finally { setBusy(false); }
  }

  function rate(qaId: string, rating: Rating) {
    return run(async () => {
      const { latestFeedback } = await api.feedback(qaId, rating);
      setRows(items => items.map(item => item.qaId === qaId ? { ...item, latestFeedback } : item)
        .filter(item => !query.trim() || !feedback || item.latestFeedback === feedback));
      setRecord(item => item && { ...item, latestFeedback });
    });
  }

  function remove(qaId: string) {
    if (!confirm("이 기록을 삭제할까요? 삭제한 기록은 복구할 수 없어요.")) return;
    return run(async () => {
      if (!(await api.removeRecord(qaId)).deleted) throw new Error("삭제하지 못했어요.");
      if (id) location.replace("?view=records");
      else setRows(items => items.filter(item => item.qaId !== qaId));
    });
  }

  return (
    <Layout page="records">
      <main className="records-content">
        {id && <a className="records-back" href="?view=records">← 목록으로</a>}
        {message && <p role="alert">{message}</p>}
        {record && (
          <article>
            <ul className="record-tags">
              <li>{domains[record.domain]}</li>
              <li>출처: {sources[record.source]}</li>
              <li>검증: {record.verification === "VERIFIED" ? "완료" : "미확인"}</li>
              <li>{statuses[record.embeddingStatus]}</li>
            </ul>
            <h1>{record.question}</h1>
            <div className="record-answer"><p style={{ whiteSpace: "pre-wrap" }}>{record.answer}</p></div>
            {record.sourceUrl && /^https?:\/\//i.test(record.sourceUrl) &&
              <p className="record-source">출처 <a href={record.sourceUrl}>{record.sourceUrl}</a></p>}
            <section className="record-feedback">
              <h2>이 답변 이해도</h2>
              <div className="record-feedback-options">
                {options.map(key => (
                  <button key={key} disabled={busy} data-feedback={ratings[key]}
                    aria-pressed={record.latestFeedback === key} onClick={() => rate(record.qaId, key)}>
                    {ratings[key]}
                  </button>
                ))}
              </div>
            </section>
            {!!rows.length && <section className="record-related">
              <h2>비슷한 과거 질문</h2>
              <ul>{rows.map(row => <li key={row.qaId}><a href={link(row.qaId)}>{row.question}</a></li>)}</ul>
            </section>}
            <button className="record-delete" disabled={busy} onClick={() => remove(record.qaId)}>이 기록 삭제</button>
          </article>
        )}
        {!id && <section className="records-list" aria-label="내 기록">
          <input className="records-search" type="search" placeholder="질문 검색" aria-label="질문 검색"
            maxLength={1000} disabled={busy} value={query} onChange={event => { reset(); setQuery(event.target.value); }} />
          <div className="records-filters" role="group" aria-label="도메인 필터">
            {(Object.keys(filters) as (keyof typeof filters)[]).map(key => (
              <button key={key} disabled={busy} aria-pressed={key === domain}
                onClick={() => { if (domain !== key) { reset(); setDomain(key); } }}>{filters[key]}</button>
            ))}
            {!query.trim() && <select className="record-order" aria-label="기록 정렬" disabled={busy}
              value={oldest ? "old" : "new"} onChange={event => { reset(); setOldest(event.target.value === "old"); }}>
              <option value="new">최신순</option>
              <option value="old">오래된순</option>
            </select>}
            {query.trim() && <select className="feedback-chip" aria-label="검색 이해도 필터" value={feedback}
              disabled={busy} onChange={event => { reset(); setFeedback(event.target.value as Rating | ""); }}>
              <option value="">모든 이해도</option>
              {options.map(key => <option key={key} value={key}>{ratings[key]}</option>)}
            </select>}
          </div>
          <ul className="records-rows">
            {rows.map(row => (
              <li key={row.qaId} className="records-row">
                <a href={link(row.qaId)}>
                  <span>{row.question}</span>
                  <small>{domains[row.domain]}{"embeddingStatus" in row && " · " + statuses[row.embeddingStatus]}</small>
                </a>
                <div className="records-row-actions">
                  <select className="feedback-chip" aria-label={row.question + " 이해도"} disabled={busy}
                    data-feedback={row.latestFeedback && ratings[row.latestFeedback]} value={row.latestFeedback ?? ""}
                    onChange={event => rate(row.qaId, event.target.value as Rating)}>
                    <option value="" disabled>미평가</option>
                    {options.map(key => <option key={key} value={key}>{ratings[key]}</option>)}
                  </select>
                  <button disabled={busy} onClick={() => remove(row.qaId)}>삭제</button>
                </div>
              </li>
            ))}
          </ul>
          {cursor && <button className="record-delete" disabled={busy} onClick={() => run(async () => {
            const page = await api.records(domain, cursor);
            setRows(items => [...items, ...page.items]);
            setCursor(page.nextCursor);
          })}>더 보기</button>}
          {!loading && !message && !rows.length && <p>표시할 기록이 없어요.</p>}
        </section>}
        {loading && <p role="status">기록을 불러오는 중이에요.</p>}
      </main>
    </Layout>
  );
}
