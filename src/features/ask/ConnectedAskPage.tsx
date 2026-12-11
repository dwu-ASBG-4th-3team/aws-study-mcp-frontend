import { useEffect, useRef, useState, type FormEvent } from "react";
import Layout from "../../components/Layout";
import { StudyApiError, type StudySession, type StudySessionDetail, type createStudyApi } from "./studyApi";

type StudyApi = ReturnType<typeof createStudyApi>;

export default function ConnectedAskPage({ api }: { api: StudyApi }) {
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [nextSessionCursor, setNextSessionCursor] = useState<string | null>(null);
  const [session, setSession] = useState<StudySessionDetail | null>(null);
  const [question, setQuestion] = useState("");
  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(true);
  const actionInProgress = useRef(false);
  const saveKeys = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    let active = true;
    api.listSessions().then(async (page) => {
      const first = page.items[0];
      const detail = first ? await api.getSession(first.sessionId) : null;
      if (!active) return;
      setSessions(page.items);
      setNextSessionCursor(page.nextCursor);
      setSession(detail);
    }).catch((error: unknown) => {
      if (active) setMessage(errorMessage(error));
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, [api]);

  async function run(action: () => Promise<void>) {
    if (busy || actionInProgress.current) return;
    actionInProgress.current = true;
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      actionInProgress.current = false;
      setBusy(false);
    }
  }

  async function openSession(sessionId: string) {
    setSession(await api.getSession(sessionId));
    setTitleDraft(null);
    setConfirmDelete(false);
    setQuestion("");
  }

  function selectSession(sessionId: string) {
    void run(() => openSession(sessionId));
  }

  function createSession() {
    void run(async () => {
      const created = await api.createSession();
      setSessions((items) => [created, ...items]);
      await openSession(created.sessionId);
    });
  }

  function renameSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = titleDraft?.trim();
    if (!session || !title || title.length > 50) return;
    const sessionId = session.sessionId;
    void run(async () => {
      const changed = await api.renameSession(sessionId, title);
      setSession((current) => current?.sessionId === sessionId ? { ...current, ...changed } : current);
      setSessions((items) => items.map((item) => item.sessionId === sessionId ? { ...item, ...changed } : item));
      setTitleDraft(null);
    });
  }

  function deleteSession() {
    if (!session) return;
    const sessionId = session.sessionId;
    void run(async () => {
      await api.deleteSession(sessionId);
      saveKeys.current.delete(sessionId);
      const remaining = sessions.filter((item) => item.sessionId !== sessionId);
      setSessions(remaining);
      setSession(null);
      setTitleDraft(null);
      setConfirmDelete(false);
      setQuestion("");
      const next = [...remaining].sort(compareSessions)[0];
      if (next) await openSession(next.sessionId);
      setMessage("대화를 삭제했어요.");
    });
  }

  function loadMoreSessions() {
    if (!nextSessionCursor) return;
    void run(async () => {
      const page = await api.listSessions(nextSessionCursor);
      setSessions((items) => {
        const combined = new Map(items.map((item) => [item.sessionId, item]));
        for (const item of page.items) {
          if (!combined.has(item.sessionId)) combined.set(item.sessionId, item);
        }
        return [...combined.values()];
      });
      setNextSessionCursor(page.nextCursor);
    });
  }

  function loadEarlierMessages() {
    if (!session?.nextCursor) return;
    const { sessionId, nextCursor } = session;
    void run(async () => {
      const page = await api.getSession(sessionId, nextCursor);
      setSession((current) => {
        if (current?.sessionId !== sessionId) return current;
        const known = new Map(current.messages.map((turn) => [turn.messageId, turn]));
        for (const turn of page.messages) known.set(turn.messageId, turn);
        return {
          ...current,
          messages: [...known.values()].sort((a, b) => a.messageId.localeCompare(b.messageId)),
          nextCursor: page.nextCursor,
        };
      });
    });
  }

  function refreshSession(detail: StudySessionDetail, newMessageId?: string) {
    setSession((current) => {
      if (current?.sessionId !== detail.sessionId || current.messages.length === 0) return detail;
      const newest = new Set(detail.messages.map((turn) => turn.messageId));
      const oldestOnPage = detail.messages[0]?.messageId;
      const earlier = current.messages.filter((turn) => !newest.has(turn.messageId)
        && oldestOnPage !== undefined && turn.messageId < oldestOnPage);
      // 이전에 조회한 페이지와 겹치지 않으면 새 서버 커서부터 조회해 중간 기록을 건너뛰지 않는다.
      const hasOverlap = oldestOnPage !== newMessageId
        && current.messages.some((turn) => turn.messageId === oldestOnPage);
      return {
        ...detail,
        messages: [...earlier, ...detail.messages],
        nextCursor: earlier.length > 0 && hasOverlap ? current.nextCursor : detail.nextCursor,
      };
    });
    setSessions((items) => items.map((item) => item.sessionId === detail.sessionId ? detail : item));
  }

  function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = question.trim();
    if (!session || !input || input.length > 2_000) return;
    const sessionId = session.sessionId;
    void run(async () => {
      const turn = await api.ask(sessionId, input);
      setSession((current) => current?.sessionId === sessionId ? {
        ...current,
        messages: [...current.messages, turn],
        hasUnrecordedMessages: true,
      } : current);
      setQuestion("");
      try {
        refreshSession(await api.getSession(sessionId), turn.messageId);
      } catch {
        setMessage("답변을 받았지만 대화 목록을 갱신하지 못했어요.");
      }
    });
  }

  function saveRecords() {
    if (!session?.hasUnrecordedMessages) return;
    const sessionId = session.sessionId;
    void run(async () => {
      const key = saveKeys.current.get(sessionId) ?? crypto.randomUUID();
      saveKeys.current.set(sessionId, key);
      let saved: { qaIds: string[] };
      try {
        saved = await api.saveRecords(sessionId, key);
      } catch (error) {
        if (error instanceof StudyApiError && error.code === "NO_NEW_MESSAGES") {
          saveKeys.current.delete(sessionId);
          refreshSession(await api.getSession(sessionId));
        }
        throw error;
      }

      saveKeys.current.delete(sessionId);
      setSession((current) => current?.sessionId === sessionId
        ? { ...current, hasUnrecordedMessages: false } : current);
      const savedMessage = `학습 기록 ${saved.qaIds.length}건을 저장했어요.`;
      try {
        refreshSession(await api.getSession(sessionId));
        setMessage(savedMessage);
      } catch {
        setMessage(`${savedMessage} 대화 목록은 갱신하지 못했어요.`);
      }
    });
  }

  return (
    <Layout page="ask">
      <main className="ask-content">
        <nav aria-label="대화 목록" className="ask-feedback">
          <button type="button" disabled={busy} onClick={createSession}>새 대화</button>
          {[...sessions].sort(compareSessions).map((item) => (
            <button key={item.sessionId} type="button" disabled={busy}
              aria-current={item.sessionId === session?.sessionId ? "true" : undefined}
              onClick={() => selectSession(item.sessionId)}>
              {item.title}
            </button>
          ))}
          {nextSessionCursor && (
            <button type="button" disabled={busy} onClick={loadMoreSessions}>대화 목록 더 보기</button>
          )}
        </nav>

        {session && (
          <section aria-label="학습 대화" aria-busy={busy}>
            <header>
              {titleDraft === null ? (
                <>
                  <h1>{session.title}</h1>
                  <button type="button" disabled={busy || confirmDelete}
                    onClick={() => setTitleDraft(session.title)}>이름 변경</button>
                </>
              ) : (
                <form onSubmit={renameSession}>
                  <label htmlFor="study-session-title">세션 이름</label>
                  <input id="study-session-title" value={titleDraft} maxLength={50} disabled={busy}
                    onChange={(event) => setTitleDraft(event.target.value)} />
                  <button type="submit" disabled={busy || !titleDraft.trim()}>이름 저장</button>
                  <button type="button" disabled={busy} onClick={() => setTitleDraft(null)}>이름 변경 취소</button>
                </form>
              )}
              {confirmDelete ? (
                <div role="group" aria-label="대화 삭제 확인">
                  <p>이 대화의 질문과 답변을 삭제할까요? 이미 저장한 학습 기록은 유지돼요.</p>
                  <button type="button" disabled={busy} onClick={deleteSession}>삭제 확인</button>
                  <button type="button" disabled={busy} onClick={() => setConfirmDelete(false)}>삭제 취소</button>
                </div>
              ) : (
                <button type="button" disabled={busy || titleDraft !== null}
                  onClick={() => setConfirmDelete(true)}>대화 삭제</button>
              )}
            </header>
            {session.nextCursor && (
              <button type="button" disabled={busy} onClick={loadEarlierMessages}>이전 대화 불러오기</button>
            )}
            {session.messages.map((turn) => (
              <article className="ask-answer" key={turn.messageId}>
                <h2>{turn.question}</h2>
                <p className="ask-answer-text">{turn.answer}</p>
                <p className="dashboard-caption">참고한 기록 {turn.referenceCount}개</p>
              </article>
            ))}
            <form className="ask-form" onSubmit={submitQuestion}>
              <textarea aria-label="AWS CLF 질문" maxLength={2_000} disabled={busy}
                value={question} onChange={(event) => setQuestion(event.target.value)} />
              <button className="dashboard-review" type="submit" disabled={busy || !question.trim()}>
                질문하기
              </button>
            </form>
            <button className="dashboard-review" type="button"
              disabled={busy || !session.hasUnrecordedMessages} onClick={saveRecords}>
              기록으로 저장
            </button>
          </section>
        )}
        <p className="ask-message" role="status">{message || (busy ? "처리 중이에요." : "")}</p>
      </main>
    </Layout>
  );
}

function compareSessions(a: StudySession, b: StudySession) {
  return b.updatedAt.localeCompare(a.updatedAt) || b.sessionId.localeCompare(a.sessionId);
}

function errorMessage(error: unknown) {
  return error instanceof StudyApiError ? error.message : "요청에 실패했어요. 다시 시도해 주세요.";
}
