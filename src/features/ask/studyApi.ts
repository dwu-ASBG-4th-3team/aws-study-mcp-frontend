export type StudyMessage = {
  messageId: string;
  question: string;
  answer: string;
  referenceCount: number;
  createdAt: string;
};

export type StudySession = {
  sessionId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
};

export type StudySessionDetail = StudySession & {
  hasUnrecordedMessages: boolean;
  messages: StudyMessage[];
  nextCursor: string | null;
};

type StudySessionPage = {
  items: StudySession[];
  nextCursor: string | null;
};

type StudyApiConfig = {
  baseUrl: string;
  getAccessToken: () => string | Promise<string>;
};

type ApiResponse = {
  isSuccess: boolean;
  code: string;
  message: string;
  result: unknown;
};

export class StudyApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "StudyApiError";
    this.status = status;
    this.code = code;
  }
}

function isApiResponse(value: unknown): value is ApiResponse {
  return typeof value === "object" && value !== null
    && "isSuccess" in value && typeof value.isSuccess === "boolean"
    && "code" in value && typeof value.code === "string"
    && "message" in value && typeof value.message === "string"
    && "result" in value;
}

function cursorQuery(cursor?: string) {
  return cursor ? `?${new URLSearchParams({ cursor })}` : "";
}

export function createStudyApi({ baseUrl, getAccessToken }: StudyApiConfig) {
  const base = baseUrl.replace(/\/+$/, "");
  const sessions = "/api/sessions";
  const sessionPath = (sessionId: string) => `${sessions}/${encodeURIComponent(sessionId)}`;

  async function request<T>(path: string, method: string, body?: object, signal?: AbortSignal): Promise<T> {
    const accessToken = await getAccessToken();
    if (!accessToken.trim()) {
      throw new StudyApiError(401, "COMMON_401", "인증이 필요합니다.");
    }

    const headers: HeadersInit = {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    };
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const response = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });

    const text = await response.text();
    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new StudyApiError(response.status, "INVALID_RESPONSE", "서버 응답을 읽을 수 없습니다.");
    }
    if (!isApiResponse(payload)) {
      throw new StudyApiError(response.status, "INVALID_RESPONSE", "서버 응답 형식이 올바르지 않습니다.");
    }
    if (!response.ok || !payload.isSuccess) {
      throw new StudyApiError(response.status, payload.code, payload.message);
    }
    return payload.result as T;
  }

  return {
    listSessions: (cursor?: string) => request<StudySessionPage>(sessions + cursorQuery(cursor), "GET"),
    createSession: () => request<StudySession>(sessions, "POST"),
    getSession: (sessionId: string, cursor?: string) =>
      request<StudySessionDetail>(sessionPath(sessionId) + cursorQuery(cursor), "GET"),
    renameSession: (sessionId: string, title: string) =>
      request<Pick<StudySession, "sessionId" | "title" | "updatedAt">>(sessionPath(sessionId), "PATCH", { title }),
    deleteSession: (sessionId: string) =>
      request<{ sessionId: string; deleted: boolean }>(sessionPath(sessionId), "DELETE"),
    ask: (sessionId: string, question: string, signal?: AbortSignal) =>
      request<StudyMessage>(`${sessionPath(sessionId)}/messages`, "POST", { question }, signal),
    saveRecords: (sessionId: string, idempotencyKey: string) =>
      request<{ qaIds: string[] }>(`${sessionPath(sessionId)}/records`, "POST", { idempotencyKey }),
  };
}
