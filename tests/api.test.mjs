import test from "node:test";
import assert from "node:assert/strict";
import { api, tokenKey } from "../src/api/client.ts";

test("Swagger requests and authentication", async t => {
  const store = new Map([[tokenKey, "example"]]);
  globalThis.sessionStorage = { getItem: k => store.get(k), removeItem: k => store.delete(k) };
  let redirected;
  globalThis.window = { location: { replace: url => { redirected = url; } } };
  const requests = [];
  const mock = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(init.headers.Authorization, "Bearer example");
    requests.push([init.method, url, init.body && JSON.parse(init.body)]);
    return Response.json({ isSuccess: true, result: { items: [] } });
  });
  const cases = [
    [api.verify("example"), "GET", "/sessions?limit=1"],
    [api.sessions("a+b"), "GET", "/sessions?limit=50&cursor=a%2Bb"],
    [api.create(), "POST", "/sessions"],
    [api.detail("a/b"), "GET", "/sessions/a%2Fb?limit=50"],
    [api.ask("a", "Q", "request-1", new AbortController().signal), "POST", "/sessions/a/messages", { question: "Q", requestId: "request-1" }],
    [api.cancelAnswer("a", "request-1"), "POST", "/sessions/a/messages/request-1/cancel"],
    [api.save("a", "key"), "POST", "/sessions/a/records", { idempotencyKey: "key" }],
    [api.rename("a", "test"), "PATCH", "/sessions/a", { title: "test" }],
    [api.remove("a"), "DELETE", "/sessions/a"],
    [api.records("TECH"), "GET", "/qa?limit=50&domain=TECH"],
    [api.record("q"), "GET", "/qa/q"],
    [api.feedback("q", "WRONG"), "PATCH", "/qa/q/feedback", { rating: "WRONG" }],
    [api.removeRecord("q"), "DELETE", "/qa/q"],
    [api.search({ query: "IAM", topK: 10, domain: "SECURITY", feedback: "CONFUSED" }), "POST", "/search", { query: "IAM", topK: 10, domain: "SECURITY", feedback: "CONFUSED" }],
    [api.summary(), "GET", "/analytics/summary"],
    [api.repeated(), "GET", "/analytics/repeated-questions"],
    [api.repeated("TECH"), "GET", "/analytics/repeated-questions?domain=TECH"],
  ];
  for (const [response, method, path, body] of cases) {
    assert.deepEqual(await response, { items: [] });
    assert.deepEqual(requests.shift(), [method, "/api" + path, body]);
  }
  mock.mock.mockImplementation(async () => Response.json({ isSuccess: false, message: "failed" }));
  await assert.rejects(api.sessions(), /failed/);
  mock.mock.mockImplementation(async () => new Response(null, { status: 429 }));
  await assert.rejects(api.sessions(), /요청이 너무 많아요/);
  mock.mock.mockImplementation(async () => new Response(null, { status: 504 }));
  await assert.rejects(api.sessions(), /시간이 초과/);
  assert.equal(store.has(tokenKey), true);
  mock.mock.mockImplementation(async () => new Response(null, { status: 401 }));
  await assert.rejects(api.sessions(), /토큰/);
  assert.equal(store.has(tokenKey), false);
  assert.equal(redirected, "?expired=1");
});
