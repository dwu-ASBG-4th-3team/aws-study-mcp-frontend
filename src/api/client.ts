import { accessToken, accountKey, endSession } from "./cognito.ts";
import type * as T from "./types";

export const tokenKey = "clf-note:access-token";
export const domains = {
  SECURITY: "Security and Compliance",
  CONCEPTS: "Cloud Concepts",
  TECH: "Cloud Technology and Services",
  BILLING: "Billing, Pricing, and Support",
  UNCLASSIFIED: "미분류",
};

export function errorText(error: unknown) {
  if (error instanceof Error && error.name === "TimeoutError") return "응답 시간이 초과됐어요. 다시 요청하기 전에 처리 결과를 확인해 주세요.";
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) return "네트워크 연결을 확인해 주세요.";
  return error instanceof Error ? error.message : "요청을 처리하지 못했어요.";
}

async function request<R>(path: string, method = "GET", body?: unknown, signal?: AbortSignal,
  suppliedToken?: string) {
  const account = !suppliedToken && sessionStorage.getItem(accountKey);
  const token = account ? await accessToken() : suppliedToken ?? sessionStorage.getItem(tokenKey);
  if (account && !token) {
    sessionStorage.removeItem(accountKey);
    window.location.replace("?expired=1");
  }
  if (!token) throw new Error("API 토큰이 필요해요.");
  const timeout = AbortSignal.timeout(/\/(messages|records)$/.test(path) ? 120_000 : 30_000);
  const response = await fetch("/api" + path, {
    method, cache: "no-store", signal: signal ? AbortSignal.any([signal, timeout]) : timeout, redirect: "error",
    headers: { Authorization: "Bearer " + token, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: JSON.stringify(body),
  });
  if (response.status === 429) throw new Error("요청이 너무 많아요. 잠시 후 다시 시도해 주세요.");
  if (response.status === 504) throw new Error("서버 응답 시간이 초과됐어요. 다시 요청하기 전에 처리 결과를 확인해 주세요.");
  if (response.status === 401) {
    if (account && sessionStorage.getItem(accountKey) === account) {
      await endSession().finally(() => window.location.replace("?expired=1"));
    } else if (!suppliedToken && sessionStorage.getItem(tokenKey) === token) {
      sessionStorage.removeItem(tokenKey);
      window.location.replace("?expired=1");
    }
    throw new Error("토큰이 유효하지 않거나 만료됐어요.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.isSuccess || data.result == null) {
    throw new Error(data?.message || `API 응답을 확인해 주세요 (${response.status}).`);
  }
  return data.result as R;
}

const session = (id: string) => "/sessions/" + encodeURIComponent(id);
const qa = (id: string) => "/qa/" + encodeURIComponent(id);
const page = (cursor?: string) => "?limit=50" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : "");

export const api = {
  verify: (token: string) => request<T.CursorPageResSessionRes>("/sessions?limit=1", "GET", undefined, undefined, token),
  summary: () => request<T.Summary>("/analytics/summary"),
  repeated: (domain?: T.DomainStat["domain"]) => request<T.Repeated>("/analytics/repeated-questions" + (domain ? "?domain=" + domain : "")),
  records: (domain: string, cursor?: string, signal?: AbortSignal) => request<T.CursorPageResQaSummary>("/qa" + page(cursor) + (domain ? "&domain=" + domain : ""), "GET", undefined, signal),
  record: (id: string) => request<T.QaDetailRes>(qa(id)),
  search: (body: T.SearchReq, signal?: AbortSignal) => request<T.SearchResult>("/search", "POST", body, signal),
  feedback: (id: string, rating: T.FeedbackReq["rating"]) => request<T.FeedbackRes>(qa(id) + "/feedback", "PATCH", { rating }),
  removeRecord: (id: string) => request<T.DeleteResult>(qa(id), "DELETE"),
  sessions: (cursor?: string) => request<T.CursorPageResSessionRes>("/sessions" + page(cursor)),
  create: () => request<T.SessionRes>("/sessions", "POST"),
  detail: (id: string, cursor?: string) => request<T.SessionDetailRes>(session(id) + page(cursor)),
  rename: (id: string, title: string) => request<T.SessionTitleRes>(session(id), "PATCH", { title }),
  remove: (id: string) => request<T.SessionDeleteRes>(session(id), "DELETE"),
  ask: (id: string, question: string, requestId: string, signal: AbortSignal) =>
    request<T.MessageRes>(session(id) + "/messages", "POST", { question, requestId }, signal),
  cancelAnswer: (id: string, requestId: string) =>
    request<boolean>(session(id) + "/messages/" + encodeURIComponent(requestId) + "/cancel", "POST"),
  save: (id: string, idempotencyKey: string) => request<T.SaveResponse>(session(id) + "/records", "POST", { idempotencyKey }),
};
