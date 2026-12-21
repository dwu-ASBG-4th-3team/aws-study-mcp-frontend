import { useEffect, useRef, useState } from "react";
import Layout from "../../components/Layout";
import { api, errorText } from "../../api/client";
import type { SessionDetailRes, SessionRes } from "../../api/types";
import "./AskPage.css";

type PendingAnswer = {
  sessionId: string;
  requestId: string;
  controller: AbortController;
};

const marker = (id: string) => "clf-note:recorded:" + id;

async function loadDetail(id: string) {
  const detail = await api.detail(id);
  if (!detail.hasUnrecordedMessages && detail.messages.length) {
    sessionStorage.setItem(marker(id), detail.messages.at(-1)!.messageId);
  }
  return detail;
}

export default function LiveAsk() {
  const [sessions, setSessions] = useState<SessionRes[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [current, setCurrent] = useState<SessionDetailRes>();
  const [title, setTitle] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState<PendingAnswer>();
  const [stopping, setStopping] = useState(false);
  const cancellation = useRef<{ requestId: string; result: Promise<boolean> } | undefined>(undefined);
  const panel = useRef<HTMLDivElement>(null);
  const last = current?.messages.at(-1)?.messageId;
  const saved = current && sessionStorage.getItem(marker(current.sessionId));
  const boundary = current?.messages.findIndex(item => item.messageId === saved) ?? -1;

  useEffect(() => {
    let active = true;
    api.sessions().then(async page => {
      if (!active) return;
      setSessions(page.items);
      setCursor(page.nextCursor);
      if (page.items.length) {
        const detail = await loadDetail(page.items[0].sessionId);
        if (active) setCurrent(detail);
      }
    }).catch(error => { if (active) setNotice(errorText(error)); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (panel.current) panel.current.scrollTop = panel.current.scrollHeight;
  }, [last, pending, current?.sessionId]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try { await action(); }
    catch (error) { setNotice(errorText(error)); }
    finally { setBusy(false); }
  }

  function select(item?: SessionDetailRes) {
    setCurrent(item);
    setDraft("");
    setTitle(null);
    setSavedIds([]);
  }

  function promote(item: SessionRes) {
    setSessions(items => [item, ...items.filter(other => other.sessionId !== item.sessionId)]);
  }

  async function create() {
    const item = await api.create();
    sessionStorage.setItem(marker(item.sessionId), "");
    promote(item);
    const detail = { ...item, messages: [], hasUnrecordedMessages: false, nextCursor: null };
    setCurrent(detail);
    return detail;
  }

  async function send() {
    const question = draft.trim();
    if (!question || question.length > 2000) return;
    const item = current ?? await create();
    const controller = new AbortController();
    const request: PendingAnswer = { sessionId: item.sessionId, requestId: crypto.randomUUID(), controller };
    setPending(request);
    try {
      const answer = await api.ask(request.sessionId, question, request.requestId, controller.signal);
      setDraft("");
      setCurrent({ ...item, hasUnrecordedMessages: true, messages: [...item.messages, answer] });
      promote(item);
      setPending(undefined);
      try {
        const refreshed = await api.detail(item.sessionId);
        promote(refreshed);
        setCurrent(prev => prev && { ...prev, title: refreshed.title });
      } catch {
        setNotice("답변은 저장됐지만 세션 제목을 새로 불러오지 못했어요.");
      }
    } catch (error) {
      const stopRequest = cancellation.current;
      const cancelled = stopRequest?.requestId === request.requestId && await stopRequest.result.catch(() => false);
      if (!cancelled) throw error;
    } finally {
      if (cancellation.current?.requestId === request.requestId) cancellation.current = undefined;
      setPending(undefined);
    }
  }

  async function stop() {
    if (!pending || cancellation.current) return;
    setStopping(true);
    const result = api.cancelAnswer(pending.sessionId, pending.requestId);
    cancellation.current = { requestId: pending.requestId, result };
    try {
      await result;
      pending.controller.abort();
      setNotice("답변 요청을 중지했어요.");
    } catch (error) {
      if (cancellation.current?.requestId === pending.requestId) cancellation.current = undefined;
      setNotice(errorText(error));
    } finally {
      setStopping(false);
    }
  }

  async function save() {
    if (!current?.hasUnrecordedMessages || !last) return;
    const key = "clf-note:save:" + current.sessionId + ":" + last;
    const requestId = sessionStorage.getItem(key) || crypto.randomUUID();
    sessionStorage.setItem(key, requestId);
    const result = await api.save(current.sessionId, requestId);
    setSavedIds(result.qaIds);
    sessionStorage.setItem(marker(current.sessionId), last);
    sessionStorage.removeItem(key);
    setCurrent({ ...current, hasUnrecordedMessages: false });
    setNotice(result.qaIds.length ? `내 기록에 ${result.qaIds.length}개 저장했어요.` : "새로 저장할 대화가 없어요.");
  }

  async function remove() {
    if (!current) return;
    const count = boundary >= 0 || (saved === "" && !current.nextCursor)
      ? current.messages.length - boundary - 1 : null;
    const warning = current.hasUnrecordedMessages
      ? "\n기록으로 저장하지 않은 대화" + (count ? ` ${count}개는` : "는") + " 함께 삭제돼요." : "";
    if (!confirm("이 세션을 삭제할까요?\n이 세션에서 만든 기록은 유지돼요." + warning)) return;
    if (!(await api.remove(current.sessionId)).deleted) throw new Error("삭제하지 못했어요.");
    sessionStorage.removeItem(marker(current.sessionId));
    const remaining = sessions.filter(item => item.sessionId !== current.sessionId);
    setSessions(remaining);
    select();
    if (remaining.length) select(await loadDetail(remaining[0].sessionId));
  }

  return (
    <Layout page="ask">
      <main className="ask-content">
        <aside className="ask-sidebar" aria-label="질문 세션">
          <button disabled={busy} className="ask-primary ask-new" onClick={() => run(async () => select(await create()))}>+ 새 세션</button>
          <div className="ask-session-list">
            {sessions.map(item => (
              <button key={item.sessionId} className="ask-session" disabled={busy}
                aria-current={item.sessionId === current?.sessionId || undefined}
                onClick={() => run(async () => select(await loadDetail(item.sessionId)))}>
                <span>{item.title || "새 세션"}</span>
              </button>
            ))}
            {cursor && <button className="ask-session" disabled={busy} onClick={() => run(async () => {
              const page = await api.sessions(cursor);
              setSessions(items => [...items, ...page.items]);
              setCursor(page.nextCursor);
            })}>더 보기</button>}
          </div>
        </aside>
        <section className="ask-panel" aria-label="현재 질문 세션">
          <header className="ask-session-header">
            {current && title !== null ? (
              <form onSubmit={event => {
                event.preventDefault();
                run(async () => {
                  const result = await api.rename(current.sessionId, title.trim());
                  setCurrent({ ...current, ...result });
                  promote({ ...current, ...result });
                  setTitle(null);
                });
              }}>
                <input aria-label="세션 이름" autoFocus maxLength={50} value={title} onChange={event => setTitle(event.target.value)}
                  onKeyDown={event => { if (event.key === "Escape") setTitle(null); }} />
                <button disabled={busy || !title.trim()}>저장</button>
                <button type="button" onClick={() => setTitle(null)}>취소</button>
              </form>
            ) : <>
              <h1>{current?.title || "새 세션"}</h1>
              <div className="ask-session-actions">
                <button className="ask-save-record" disabled={busy || !current?.hasUnrecordedMessages || !last}
                  onClick={() => run(save)}>{saved ? "새 대화 기록으로 저장" : "기록으로 저장"}</button>
                <button disabled={busy || !current} onClick={() => setTitle(current?.title ?? "")}>이름 변경</button>
                <button className="ask-delete-session" disabled={busy || !current} onClick={() => run(remove)}>세션 삭제</button>
              </div>
            </>}
          </header>
          <div className="ask-conversation" ref={panel}>
            {current?.nextCursor && <button disabled={busy} onClick={() => run(async () => {
              const older = await api.detail(current.sessionId, current.nextCursor!);
              setCurrent({ ...current, messages: [...older.messages, ...current.messages], nextCursor: older.nextCursor });
            })}>이전 대화 보기</button>}
            {!last && !pending && <div className="ask-empty"><h2>{busy ? "불러오는 중…" : "무엇이 궁금한가요?"}</h2></div>}
            {current?.messages.map(item => (
              <article key={item.messageId} className="ask-turn">
                <p className="ask-question">{item.question}</p>
                <div className="ask-answer-text" style={{ whiteSpace: "pre-wrap" }}>{item.answer}</div>
                <p className="ask-references">참고한 기록 {item.referenceCount}개</p>
                {item.messageId === saved && <p className="ask-recorded-divider">여기까지 기록됨</p>}
              </article>
            ))}
            {pending && <article className="ask-turn">
              <p className="ask-question">{draft}</p><p role="status">답변을 만드는 중이에요</p>
            </article>}
          </div>
          <form className="ask-form" onSubmit={event => { event.preventDefault(); run(send); }}>
            <textarea rows={1} aria-label="AWS CLF 질문" disabled={busy} maxLength={2000} value={pending ? "" : draft}
              placeholder={last ? "이어서 질문해 보세요" : "AWS CLF에 대해 질문해 보세요"}
              onChange={event => setDraft(event.target.value)} />
            {pending ? <button type="button" className="ask-stop" disabled={stopping} onClick={() => void stop()}>중지</button>
              : <button className="ask-primary" disabled={busy || !draft.trim()}>전송</button>}
          </form>
          <p className="ask-save-note">대화는 세션에 저장돼요. 학습 기록은 ‘기록으로 저장’으로 남겨요.</p>
          {!!savedIds.length && <nav className="saved-links" aria-label="방금 저장한 기록">
            {savedIds.map((id, index) => <a key={id} href={"?view=record&id=" + encodeURIComponent(id)}>
              기록 {index + 1} 보기
            </a>)}
          </nav>}
          <p className="ask-save-result" role="status">{notice}</p>
        </section>
      </main>
    </Layout>
  );
}
