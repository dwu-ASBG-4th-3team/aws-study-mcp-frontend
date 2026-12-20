import { useEffect, useRef, useState, type FormEvent } from "react";
import Layout from "../../components/Layout";
import { recordStorageKey, sampleRecords, saveLearningRecords } from "../records/sampleRecords";
import "./AskPage.css";

const storageKey = "clf-note:ask-sessions";
const maxQuestionLength = 2_000;

type Turn = {
  id: string;
  question: string;
  recordId?: string;
};
type Session = { id: string; title: string; updatedAt: number; turns: Turn[]; lastRecordedMessageId?: string | null };

function newSession(): Session {
  return { id: crypto.randomUUID(), title: "새 세션", updatedAt: Date.now(), turns: [] };
}

function loadSessions(): Session[] {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null") as Session[] | null;
    if (Array.isArray(saved) && saved.length) {
      return saved.map((session) => ({
        ...session,
        turns: session.turns.map((turn, index) => ({ ...turn, id: turn.id ?? String(index) })),
      }));
    }
  } catch {
    // Start a fresh session if saved data cannot be read.
  }
  return [newSession()];
}

function normalizeQuestion(question: string) {
  return question.replace(/[\s?？]+/g, "").toLowerCase();
}

export default function AskPage() {
  const [sessions, setSessions] = useState(loadSessions);
  const [activeId, setActiveId] = useState(() => sessions[0].id);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [pending, setPending] = useState<{ sessionId: string; question: string } | null>(null);
  const conversation = useRef<HTMLDivElement>(null);
  const session = sessions.find((item) => item.id === activeId)!;
  const activePending = pending?.sessionId === activeId ? pending : null;
  const empty = !session.turns.length && !activePending;
  const lastRecordedIndex = session.turns.findIndex((turn) => turn.id === session.lastRecordedMessageId);
  const unrecordedTurns = session.turns.slice(lastRecordedIndex + 1);
  const question = draft.trim();
  const questionTooLong = question.length > maxQuestionLength;
  const canSubmit = !pending && question.length > 0 && !questionTooLong;

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    if (!pending) return;

    const timer = window.setTimeout(() => {
      const record = sampleRecords.find((item) => normalizeQuestion(item.title) === normalizeQuestion(pending.question));
      const id = crypto.randomUUID();
      setSessions((items) => items.map((item) => item.id === pending.sessionId
        ? {
          ...item,
          title: item.title === "새 세션" ? pending.question : item.title,
          updatedAt: Date.now(),
          turns: [...item.turns, { id, question: pending.question, recordId: record?.id }],
        }
        : item));
      setPending(null);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [pending]);

  useEffect(() => {
    const panel = conversation.current;
    if (panel) panel.scrollTop = panel.scrollHeight;
  }, [activeId, activePending, session.turns.length, lastRecordedIndex]);

  function selectSession(id: string) {
    setActiveId(id);
    setSaveMessage("");
    setSavedIds([]);
    setDraft("");
    setTitleDraft(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    setPending({ sessionId: activeId, question });
    setDraft("");
  }

  function renameSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = titleDraft?.trim();
    if (title) {
      setSessions((items) => items.map((item) => item.id === activeId ? { ...item, title } : item));
    }
    setTitleDraft(null);
  }

  const orderedSessions = [...sessions].sort((a, b) => b.updatedAt - a.updatedAt);

  function saveConversation() {
    const lastTurn = unrecordedTurns.at(-1);
    if (!lastTurn || activePending) return;

    try {
      saveLearningRecords(unrecordedTurns.map((turn) => {
        const record = sampleRecords.find((item) => item.id === turn.recordId);
        return {
          ...record,
          id: `conversation:${session.id}:${turn.id}`,
          title: turn.question,
          answers: record?.answers ?? [],
          category: record?.category ?? null,
          domain: record?.domain ?? "미분류",
          status: "저장됨",
        };
      }));
      setSessions((items) => items.map((item) => item.id === activeId
        ? { ...item, lastRecordedMessageId: lastTurn.id }
        : item));
      setSavedIds(unrecordedTurns.map(turn => `conversation:${session.id}:${turn.id}`));
      setSaveMessage(`대화 ${unrecordedTurns.length}개를 내 기록에 저장했어요.`);
    } catch {
      setSaveMessage("기록을 저장하지 못했어요. 다시 시도해 주세요.");
    }
  }

  function deleteSession() {
    const count = unrecordedTurns.length + Number(Boolean(activePending));
    const warning = count ? `\n기록으로 저장하지 않은 대화 ${count}개는 함께 삭제돼요.` : "";
    if (!window.confirm(`이 세션을 삭제할까요?\n이 세션에서 만든 기록은 유지돼요.${warning}`)) return;

    if (activePending) setPending(null);
    const remaining = orderedSessions.filter((item) => item.id !== activeId);
    if (!remaining.length) remaining.push(newSession());
    setSessions(remaining);
    selectSession(remaining[0].id);
  }

  return (
    <Layout page="ask">
      <main className="ask-content">
        <aside className="ask-sidebar" aria-label="질문 세션">
          <button className="ask-primary ask-new" type="button" onClick={() => {
            const item = newSession();
            setSessions((items) => [item, ...items]);
            selectSession(item.id);
          }}>+ 새 세션</button>
          <div className="ask-session-list">
            {orderedSessions.map((item) => (
              <button className="ask-session" type="button" key={item.id}
                aria-current={item.id === activeId ? "true" : undefined}
                onClick={() => selectSession(item.id)}>
                <span>{item.title}</span>
              </button>
            ))}
          </div>
        </aside>

        <section className="ask-panel" aria-label="현재 질문 세션">
          <header className="ask-session-header">
            {titleDraft === null ? (
              <>
                <h1>{session.title}</h1>
                <div className="ask-session-actions">
                  <button className="ask-save-record" type="button"
                    disabled={!unrecordedTurns.length || Boolean(activePending)} onClick={saveConversation}>
                    {lastRecordedIndex < 0 ? "기록으로 저장" : "새 대화 기록으로 저장"}
                  </button>
                  <button type="button" onClick={() => setTitleDraft(session.title)}>이름 변경</button>
                  <button className="ask-delete-session" type="button" onClick={deleteSession}>세션 삭제</button>
                </div>
              </>
            ) : (
              <form onSubmit={renameSession}>
                <input aria-label="세션 이름" autoFocus value={titleDraft} maxLength={120}
                  onChange={(event) => setTitleDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setTitleDraft(null);
                  }} />
                <button type="submit" disabled={!titleDraft.trim()}>저장</button>
                <button type="button" onClick={() => setTitleDraft(null)}>취소</button>
              </form>
            )}
          </header>

          <div className="ask-conversation" ref={conversation}>
            {empty && (
              <div className="ask-empty">
                <h2>무엇이 궁금한가요?</h2>
                <p>AWS CLF 개념을 질문하면 이 세션에 이어서 저장돼요</p>
              </div>
            )}
            {session.turns.map((turn, index) => {
              const record = sampleRecords.find((item) => item.id === turn.recordId);
              const reference = record && sessionStorage.getItem(recordStorageKey(record, "deleted")) !== "true"
                ? record
                : null;
              const related = record?.id === sampleRecords[0].id ? record.related?.[0] : undefined;
              const referenceCount = Number(Boolean(reference)) + Number(Boolean(related));

              return (
                <article className="ask-turn" key={turn.id}>
                  <p className="ask-question">{turn.question}</p>
                  {record ? (
                    <>
                      <div className="ask-answer-text" aria-live="polite">
                        {record.answers.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                      </div>
                      <details className="ask-references">
                        <summary>참고한 기록 {referenceCount}개</summary>
                        {referenceCount ? (
                          <ul>
                            {reference && <li><a href={`?view=record&id=${reference.id}`}>{reference.title}</a></li>}
                            {related && <li>{related.title}</li>}
                          </ul>
                        ) : <p>참고할 기록이 없어요.</p>}
                      </details>
                    </>
                  ) : (
                    <p className="ask-status" role="status">
                      AI 연동 전에는 예시 질문에만 답변할 수 있어요. ‘{sampleRecords[0].title}’을 입력해 보세요.
                    </p>
                  )}
                  {index === lastRecordedIndex && <p className="ask-recorded-divider">여기까지 기록됨</p>}
                </article>
              );
            })}
            {activePending && (
              <article className="ask-turn ask-turn-pending">
                <p className="ask-question">{activePending.question}</p>
                <p className="ask-status" role="status">답변을 만드는 중이에요</p>
                <div className="ask-answer-placeholder" aria-hidden="true">
                  <span /><span /><span />
                </div>
              </article>
            )}
          </div>

          <form className="ask-form" data-loading={Boolean(pending)} onSubmit={handleSubmit}>
            <textarea
              aria-label="AWS CLF 질문"
              aria-invalid={questionTooLong || undefined}
              aria-describedby={questionTooLong ? "ask-question-error" : undefined}
              rows={1}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={pending ? "답변이 끝나면 이어서 질문할 수 있어요" : empty ? "AWS CLF에 대해 질문해 보세요" : "이어서 질문해 보세요"}
              disabled={Boolean(pending)}
            />
            {activePending ? (
              <button className="ask-stop" type="button" onClick={() => {
                setDraft(activePending.question);
                setPending(null);
              }}>중지</button>
            ) : (
              <button className="ask-primary" type="submit" disabled={!canSubmit}>전송</button>
            )}
          </form>
          {questionTooLong && (
            <p className="ask-question-error" id="ask-question-error" role="alert">
              질문은 최대 {maxQuestionLength.toLocaleString("ko-KR")}자까지 입력할 수 있어요.
            </p>
          )}
          <p className="ask-save-note">대화는 세션에 저장돼요. 학습 기록은 ‘기록으로 저장’으로 남겨요.</p>
          {!!savedIds.length && <nav className="saved-links" aria-label="방금 저장한 기록">
            {savedIds.map((id, index) => <a key={id} href={"?view=record&id=" + encodeURIComponent(id)}>
              기록 {index + 1} 보기
            </a>)}
          </nav>}
          <p className="ask-save-result" role="status">{saveMessage}</p>
        </section>
      </main>
    </Layout>
  );
}
