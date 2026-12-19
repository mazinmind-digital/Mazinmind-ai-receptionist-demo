import { test } from "node:test";
import assert from "node:assert/strict";
import { handleWebsiteRequest, looksPrivate, verifyChallenge } from "../worker/src/website-router.js";
const origin = "https://mazinmind.digital";
const req = (body, customOrigin = origin) => new Request("https://worker.example/api/v1/classify", { method: "POST", headers: { "Origin": customOrigin, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const sample = { question: "How do you recover missed leads?", token: "synthetic", consent: true };
const validate = async () => Response.json({ success: true, hostname: "mazinmind.digital", action: "receptionist_chat" });
function environment(intent = "lead-follow-up", quota = 200) {
  let aiCalls = 0;
  return { env: { TURNSTILE_SECRET_KEY: "test-only", AI: { run: async () => { aiCalls++; return { response: intent }; } }, BUDGET: { getByName: () => ({ reserve: async () => quota === 200 }) } }, calls: () => aiCalls };
}
test("strict origin and consent prevent inference", async () => {
  const { env, calls } = environment();
  assert.equal((await handleWebsiteRequest(req(sample, "https://other.example"), env, validate)).status, 403);
  assert.equal((await handleWebsiteRequest(req({ ...sample, consent: false }), env, validate)).status, 400);
  assert.equal(calls(), 0);
});
test("challenge action, hostname and replay failure prevent inference", async () => {
  const { env, calls } = environment();
  for (const response of [{ success: false }, { success: true, hostname: "localhost", action: "receptionist_chat" }, { success: true, hostname: "mazinmind.digital", action: "login" }]) {
    assert.equal((await handleWebsiteRequest(req(sample), env, async () => Response.json(response))).status, 403);
  }
  assert.equal(await verifyChallenge("token", {}, "", validate), false);
  assert.equal(calls(), 0);
});
test("contact and credential-like inputs remain outside the model", async () => {
  const { env, calls } = environment();
  for (const question of ["email alex@example.com", "my name is Alex", "617-555-0100", "password: secret"]) {
    assert.ok(looksPrivate(question));
    assert.equal((await handleWebsiteRequest(req({ ...sample, question }), env, validate)).status, 400);
  }
  assert.equal(calls(), 0);
});
test("valid requests return only an approved topic; invented output becomes unknown", async () => {
  const good = environment();
  const r = await handleWebsiteRequest(req(sample), good.env, validate);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { intent: "lead-follow-up", provider: "cloudflare-workers-ai" });
  assert.equal(good.calls(), 1);
  const injected = environment("I booked you for tomorrow!");
  assert.equal((await (await handleWebsiteRequest(req(sample), injected.env, validate)).json()).intent, "unknown");
});
test("budget exhaustion fails closed", async () => {
  const { env, calls } = environment("pricing", 429);
  assert.equal((await handleWebsiteRequest(req(sample), env, validate)).status, 429);
  assert.equal(calls(), 0);
});
