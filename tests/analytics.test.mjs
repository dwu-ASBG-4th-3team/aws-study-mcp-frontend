import test from "node:test";
import assert from "node:assert/strict";
import { reviewPlan } from "../src/features/dashboard/analyticsApi.ts";

const stat = (reviewPriority, reviewScore) => ({ reviewPriority, reviewScore, questionCount: 5 });
const plan = (...domainStats) => reviewPlan({ analysisAvailable: true, totalQuestions: 10, domainStats });

test("pending analysis takes precedence over empty records", () => {
  assert.equal(reviewPlan({ analysisAvailable: false, totalQuestions: 0 }).state, "pending");
  assert.equal(reviewPlan({ analysisAvailable: true, totalQuestions: 0 }).state, "empty");
});
test("priority then score, regardless of response order", () => {
  const winner = stat("HIGH", 8);
  assert.equal(plan(stat("LOW", 10), stat("HIGH", 4), winner).priority, winner);
});
test("missing scores and insufficient data never outrank a valid zero", () => {
  const missing = stat("HIGH", null);
  const insufficient = stat("INSUFFICIENT_DATA", 99);
  assert.equal(plan(missing, insufficient).priority, undefined);
  const zero = stat("LOW", 0);
  assert.equal(plan(missing, insufficient, zero).priority, zero);
});
