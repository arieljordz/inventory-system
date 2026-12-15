import { test, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";
import User from "../models/User.js";
import { authenticate } from "../middlewares/authMiddleware.js";
import { apiKeyMatches, getBearerToken } from "../utils/apiKeyAuth.js";

const KEY = "k".repeat(40);
const SERVICE_EMAIL = "mcp-service@example.com";

const serviceUser = (overrides = {}) => ({
  _id: "svc1",
  email: SERVICE_EMAIL,
  role: "user",
  isVerified: true,
  ...overrides,
});

const stubUser = (user) =>
  mock.method(User, "findOne", () => ({ select: async () => user }));

const run = async ({ method = "GET", url = "/api/items", auth, cookie } = {}) => {
  const req = {
    method,
    originalUrl: url,
    headers: auth ? { authorization: auth } : {},
    cookies: cookie ? { token: cookie } : {},
  };
  const res = {
    statusCode: 200,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let nextCalled = false;
  await authenticate(req, res, () => { nextCalled = true; });
  return { req, res, nextCalled };
};

beforeEach(() => {
  mock.restoreAll();
  process.env.MCP_API_KEY = KEY;
  process.env.MCP_SERVICE_USER_EMAIL = SERVICE_EMAIL;
});

test("valid key on a GET authenticates as the service user", async () => {
  stubUser(serviceUser());
  const { req, nextCalled } = await run({ auth: `Bearer ${KEY}` });
  assert.equal(nextCalled, true);
  assert.equal(req.user.email, SERVICE_EMAIL);
  assert.equal(req.authMethod, "apiKey");
});

test("valid key may POST the report generator (with query string)", async () => {
  stubUser(serviceUser());
  const { nextCalled } = await run({
    method: "POST", url: "/api/reports/generate?x=1", auth: `Bearer ${KEY}`,
  });
  assert.equal(nextCalled, true);
});

for (const [method, url] of [
  ["POST", "/api/items"],
  ["PUT", "/api/items/1"],
  ["DELETE", "/api/products/1"],
  ["POST", "/api/items/1/restock"],
  ["POST", "/api/reports/generate/../../items"],
]) {
  test(`valid key is refused for ${method} ${url}`, async () => {
    const findOne = stubUser(serviceUser());
    const { res, nextCalled } = await run({ method, url, auth: `Bearer ${KEY}` });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);
    assert.equal(findOne.mock.callCount(), 0);
  });
}

test("wrong key is rejected", async () => {
  stubUser(serviceUser());
  const { res, nextCalled } = await run({ auth: `Bearer ${"x".repeat(40)}` });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test("an unset or too-short MCP_API_KEY never authenticates", async () => {
  stubUser(serviceUser());
  delete process.env.MCP_API_KEY;
  assert.equal((await run({ auth: "Bearer undefined" })).res.statusCode, 401);
  process.env.MCP_API_KEY = "short";
  assert.equal((await run({ auth: "Bearer short" })).res.statusCode, 401);
});

test("admin service user is refused", async () => {
  stubUser(serviceUser({ role: "admin" }));
  const { res, nextCalled } = await run({ auth: `Bearer ${KEY}` });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test("unverified service user is refused", async () => {
  stubUser(serviceUser({ isVerified: false }));
  const { res } = await run({ auth: `Bearer ${KEY}` });
  assert.equal(res.statusCode, 403);
});

test("missing service user or email config is refused", async () => {
  stubUser(null);
  assert.equal((await run({ auth: `Bearer ${KEY}` })).res.statusCode, 401);
  delete process.env.MCP_SERVICE_USER_EMAIL;
  assert.equal((await run({ auth: `Bearer ${KEY}` })).res.statusCode, 401);
});

test("no cookie and no bearer still returns the original 401", async () => {
  const { res } = await run();
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.message, "No token, unauthorized");
});

test("cookie login still works and takes precedence over a bearer key", async () => {
  process.env.JWT_SECRET = "test-secret";
  const { default: jwt } = await import("jsonwebtoken");
  const cookie = jwt.sign({ userId: "u1" }, "test-secret");
  mock.method(User, "findById", () => ({
    select: async () => ({ _id: "u1", role: "admin", isVerified: true }),
  }));
  const findOne = stubUser(serviceUser());
  const { req, nextCalled } = await run({
    method: "DELETE", url: "/api/products/1", cookie, auth: `Bearer ${KEY}`,
  });
  assert.equal(nextCalled, true);
  assert.equal(req.user._id, "u1");
  assert.equal(req.authMethod, undefined);
  assert.equal(findOne.mock.callCount(), 0);
});

test("helpers", () => {
  assert.equal(getBearerToken({ headers: { authorization: "bearer abc" } }), "abc");
  assert.equal(getBearerToken({ headers: { authorization: "Basic abc" } }), null);
  assert.equal(apiKeyMatches(KEY, KEY), true);
  assert.equal(apiKeyMatches(KEY + "x", KEY), false);
});
