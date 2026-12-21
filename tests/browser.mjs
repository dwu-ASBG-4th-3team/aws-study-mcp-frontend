import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { resolve, sep } from "node:path";

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const qa = { qaId: "one", question: "IAM?", answer: "IAM answer", domain: "SECURITY", embeddingStatus: "COMPLETED" };
  const session = { sessionId: "s", title: "IAM", hasUnrecordedMessages: true,
    messages: [{ messageId: "m", question: qa.question, answer: qa.answer, referenceCount: 0 }] };
  const calls = [];
  let answerRequestId;
  let cancelRequestId;
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.hostname !== "clf.test") return route.abort();
    if (!url.pathname.startsWith("/api/")) {
      const path = resolve("out", url.pathname === "/" ? "index.html" : url.pathname.slice(1));
      if (!path.startsWith(resolve("out") + sep)) return route.abort();
      return route.fulfill({ path });
    }
    assert.equal(route.request().headers().authorization, "Bearer example");
    calls.push(url.pathname + url.search);
    if (url.pathname === "/api/sessions/s/messages") {
      assert.equal(route.request().method(), "POST");
      const body = route.request().postDataJSON();
      assert.equal(body.question, "S3가 뭐야?");
      assert.match(body.requestId, /^[0-9a-f-]{36}$/i);
      answerRequestId = body.requestId;
      return;
    }
    const cancel = url.pathname.match(/^\/api\/sessions\/s\/messages\/([^/]+)\/cancel$/);
    if (cancel) {
      assert.equal(route.request().method(), "POST");
      cancelRequestId = cancel[1];
      assert.equal(cancelRequestId, answerRequestId);
      return route.fulfill({ json: { isSuccess: true, result: true } });
    }
    const results = {
      "/api/analytics/summary": { analysisAvailable: true, totalQuestions: 5, recentQuestions: 3,
        domainStats: [{ domain: "SECURITY", questionCount: 5, ratedCount: 2, confusedCount: 1, confusionRate: 0.5,
          reviewPriority: "HIGH", reviewScore: 8, repeatCount: 1 }], nextReviewItems: [qa], weakTopics: [] },
      "/api/analytics/repeated-questions": { analysisAvailable: true, totalRepeatCount: 0, repeatedTopics: [] },
      "/api/qa": url.searchParams.has("cursor") ? { items: [{ ...qa, qaId: "two", question: "Older" }] } : { items: [qa], nextCursor: "c" },
      "/api/qa/one": qa,
      "/api/search": { results: [qa] },
      "/api/sessions": { items: [session] },
      "/api/sessions/s": session,
      "/api/sessions/s/records": { qaIds: ["one", "two"] },
    };
    assert.ok(results[url.pathname], url.pathname);
    return route.fulfill({ json: { isSuccess: true, result: results[url.pathname] } });
  });
  await page.goto("https://clf.test/");
  await page.getByRole("button", { name: "로그인" }).waitFor();
  await page.evaluate(() => sessionStorage.setItem("clf-note:access-token", "example"));
  await page.reload();
  await page.getByText("반복된 질문이 없어요.").waitFor();
  await page.getByLabel("반복 질문 도메인").selectOption("SECURITY");
  await page.getByText("반복된 질문이 없어요.").waitFor();
  assert.ok(calls.includes("/api/analytics/repeated-questions?domain=SECURITY"));
  await page.getByText("IAM?", { exact: true }).click();
  await page.getByText("IAM answer").waitFor();
  await page.getByText("내 기록", { exact: true }).click();
  await page.getByLabel("기록 정렬").selectOption("old");
  await page.getByText("Older").waitFor();
  assert.match(await page.locator(".records-row").first().innerText(), /Older/);
  await page.getByText("AI 질문", { exact: true }).first().click();
  await page.getByRole("textbox", { name: "AWS CLF 질문" }).fill("S3가 뭐야?");
  const sent = page.waitForRequest(request => new URL(request.url()).pathname === "/api/sessions/s/messages");
  await page.getByRole("button", { name: "전송" }).click();
  await sent;
  await page.getByRole("button", { name: "중지" }).click();
  await page.getByText("답변 요청을 중지했어요.").waitFor();
  assert.equal(cancelRequestId, answerRequestId);
  assert.equal(await page.locator(".ask-turn").filter({ hasText: "S3가 뭐야?" }).count(), 0);
  await page.getByRole("button", { name: "기록으로 저장" }).click();
  await page.getByText("기록 2 보기").waitFor();
  await page.getByText("기록 1 보기").click();
  await page.getByText("IAM answer").waitFor();
  assert.deepEqual(errors, []);
  console.log("Static export browser checks passed");
} finally {
  await browser.close();
}
