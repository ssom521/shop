import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import { createShopServer } from "../server.js";

async function start(t) {
  // 각 테스트는 독립된 메모리 DB와 임시 포트를 씁니다.
  const server = createShopServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = "http://127.0.0.1:" + server.address().port;
  return (path, body, cookie = "", headers = {}) => fetch(origin + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { origin, cookie, "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("가입과 로그인은 공개 프로필만 돌려주고 로그아웃한 세션은 재사용할 수 없다", async (t) => {
  const request = await start(t);
  const user = { name: "바람", email: "baram@example.org" };
  const password = randomBytes(16).toString("hex");
  const entry = { ...user, password, email: "  Baram@EXAMPLE.ORG " };
  const profile = async (cookie) => (await request("/api/session", undefined, cookie)).json();
  assert.deepEqual(await profile(), { user: null });
  const signup = await request("/api/signup", entry);
  assert.equal(signup.status, 200);
  assert.deepEqual(await signup.json(), { user });
  const header = signup.headers.get("set-cookie");
  assert.ok(header.includes("HttpOnly") && header.includes("SameSite=Strict"));
  const cookie = header.split(";")[0];
  assert.deepEqual(await profile(cookie), { user });
  assert.equal((await request("/api/signup", entry)).status, 409);
  const logout = await request("/api/logout", {}, cookie);
  assert.ok(logout.headers.get("set-cookie").includes("Max-Age=0"));
  assert.deepEqual(await logout.json(), { user: null });
  assert.deepEqual(await profile(cookie), { user: null });

  const failure = await request("/api/login", { email: user.email, password: password + "!" });
  assert.equal(failure.status, 401);
  assert.ok(!failure.headers.has("set-cookie"));
  const unknown = await request("/api/login", { email: "other@example.org", password });
  assert.equal(unknown.status, 401);
  assert.deepEqual(await failure.json(), await unknown.json());
  const success = await request("/api/login", { email: user.email, password });
  assert.deepEqual(await success.json(), { user });
  const current = success.headers.get("set-cookie").split(";")[0];
  assert.ok(cookie !== current);
  assert.deepEqual(await profile(current), { user });
});

test("잘못된 입력과 외부 출처 요청을 거절한다", async (t) => {
  const request = await start(t);
  const data = { name: "나", email: "test@example.org", password: randomBytes(12).toString("hex") };
  for (const invalid of [{ name: " " }, { name: "가".repeat(31) }, { email: "test" },
    { password: "a".repeat(7) }, { password: "a".repeat(129) }, { password: [] }]) {
    assert.equal((await request("/api/signup", { ...data, ...invalid })).status, 400);
  }
  assert.equal((await request("/api/login")).status, 405);
  assert.equal((await request("/api/login", "{")).status, 400);
  assert.equal((await request("/api/login", "a".repeat(5000))).status, 413);
  assert.equal((await request("/api/login", data, "", { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await request("/api/signup", data, "", { origin: "https://example.org" })).status, 403);
  assert.equal((await request("/api/logout", {}, "", { origin: "null" })).status, 403);
});

test("로그인 연속 시도 횟수를 제한한다", async (t) => {
  const request = await start(t);
  for (let i = 0; i < 12; i++) assert.equal((await request("/api/login", {})).status, 400);
  assert.equal((await request("/api/login", {})).status, 429);
  assert.equal((await request("/api/session")).status, 200);
});

test("브라우저용 파일만 제공하며 서버 코드와 DB는 공개하지 않는다", async (t) => {
  const request = await start(t);
  for (const path of ["/", "/style.css", "/app.js", "/products.json", "/images/lamp.jpg"]) {
    const response = await request(path);
    assert.equal(response.status, 200, path);
    await response.arrayBuffer();
  }
  for (const path of ["/server.js", "/.env", "/accounts.sqlite", "/.git/config", "/tests/server.test.mjs"]) {
    assert.equal((await request(path)).status, 404, path);
  }
});
