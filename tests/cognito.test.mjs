import test from "node:test";
import assert from "node:assert/strict";
import { signIn } from "@aws-amplify/auth";
import { cognitoUserPoolsTokenProvider as provider } from "@aws-amplify/auth/cognito";
import { accountKey, endSession } from "../src/api/cognito.ts";
import { api } from "../src/api/client.ts";

test("Cognito SRP and access token authorization", async t => {
  const username = "user@example.com";
  const mock = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(String(url), "https://cognito-idp.ap-northeast-2.amazonaws.com/");
    const body = JSON.parse(options.body);
    assert.equal(body.AuthFlow, "USER_SRP_AUTH");
    assert.ok(body.AuthParameters.SRP_A);
    assert.equal(body.AuthParameters.PASSWORD, undefined);
    return Response.json({ __type: "NotAuthorizedException", message: "test" }, { status: 400 });
  });
  await assert.rejects(signIn({ username, password: "example", options: { authFlowType: "USER_SRP_AUTH" } }),
    { name: "NotAuthorizedException" });

  const store = new Map([[accountKey, username]]);
  globalThis.sessionStorage = { getItem: k => store.get(k), removeItem: k => store.delete(k) };
  const token = kind => {
    const payload = { exp: Math.floor(Date.now()/1000) + 3600, token_use: kind };
    return { payload, toString: () => "e30." + Buffer.from(JSON.stringify(payload)).toString("base64url") + ".test" };
  };
  const accessToken = token("access");
  await provider.tokenOrchestrator.setTokens({ tokens: { username, accessToken, idToken: token("id"), clockDrift: 0 } });
  mock.mock.mockImplementation(async (url, options) => {
    assert.equal(url, "/api/analytics/summary");
    assert.equal(options.headers.Authorization, "Bearer " + accessToken.toString());
    return Response.json({ isSuccess: true, result: { analysisAvailable: false } });
  });
  assert.equal((await api.summary()).analysisAvailable, false);
  await endSession();
  assert.equal(store.has(accountKey), false);
  assert.equal(await provider.getTokens(), null);
});
