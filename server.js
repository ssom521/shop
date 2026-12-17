import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { extname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";

const deriveKey = promisify(scrypt);
const sessionSeconds = 7 * 24 * 60 * 60;
const publicFiles = new Set([
  "/index.html", "/checkout.html", "/wind.svg", "/products.json",
  "/app.js", "/cart.js", "/cart-panel.js", "/storage.js", "/search.js",
  "/account.js", "/checkout.js", "/shop-tools.js",
]);
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
};

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": types[".json"] });
  res.end(JSON.stringify(body));
}

async function serveFile(req, res, path) {
  if (path === "/") path = "/index.html";
  if (!publicFiles.has(path) && !/^\/images\/[\w-]+\.(png|jpg|webp)$/.test(path)
    && !/^\/[\w-]+\.css$/.test(path)) {
    throw new RequestError(404, "파일을 찾을 수 없습니다.");
  }
  if (!["GET", "HEAD"].includes(req.method)) throw new RequestError(405, "허용되지 않는 요청입니다.");
  const file = await readFile(new URL("." + path, import.meta.url));
  res.writeHead(200, { "Content-Type": types[extname(path)] });
  res.end(file);
}

async function readBody(req) {
  if (req.headers.origin !== "http://" + req.headers.host) {
    throw new RequestError(403, "바람상점 화면에서 다시 시도해 주세요.");
  }
  if (req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new RequestError(415, "지원하지 않는 요청 형식입니다.");
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) throw new RequestError(413, "입력 내용이 너무 깁니다.");
    chunks.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {
    // 잘못된 요청 본문에 포함된 개인 정보는 오류 메시지에 표시하지 않습니다.
  }
  throw new RequestError(400, "입력 내용을 확인해 주세요.");
}

async function authenticate(db, signup, data) {
  const name = typeof data.name === "string" ? data.name.trim() : "";
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const { password } = data;
  if (signup && (!name || name.length > 30 || /\p{Cc}/u.test(name))) {
    throw new RequestError(400, "이름은 1~30자로 입력해 주세요.");
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /\p{Cc}/u.test(email)) {
    throw new RequestError(400, "이메일 주소를 확인해 주세요.");
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 128 || !password.trim()) {
    throw new RequestError(400, "비밀번호는 8~128자로 입력해 주세요.");
  }
  const account = signup ? null : db.prepare("SELECT * FROM members WHERE email = ?").get(email);
  const salt = account?.salt ?? randomBytes(16);
  const hash = await deriveKey(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
  if (signup) {
    const result = db.prepare("INSERT OR IGNORE INTO members (email, name, salt, hash) VALUES (?, ?, ?, ?)")
      .run(email, name, salt, hash);
    if (!result.changes) throw new RequestError(409, "이미 가입한 이메일입니다. 로그인해 주세요.");
    return { name, email };
  }
  if (!account || !timingSafeEqual(hash, account.hash)) {
    throw new RequestError(401, "이메일 또는 비밀번호가 맞지 않습니다.");
  }
  return { name: account.name, email };
}

const tokenHash = (token) => createHash("sha256").update(token).digest("hex");

export function createShopServer(databasePath = ":memory:") {
  const db = new DatabaseSync(databasePath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS members (
      email TEXT PRIMARY KEY, name TEXT NOT NULL, salt BLOB NOT NULL, hash BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY, email TEXT NOT NULL REFERENCES members(email), expires INTEGER NOT NULL
    );
  `);
  const attempts = [];
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "script-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    try {
      const port = req.socket.localPort === 80 ? "" : ":" + req.socket.localPort;
      if (!["localhost" + port, "127.0.0.1" + port].includes(req.headers.host)) {
        throw new RequestError(403, "로컬 주소로 접속해 주세요.");
      }
      const path = req.url.split("?")[0];
      if (!path.startsWith("/api/")) return await serveFile(req, res, path);
      const token = req.headers.cookie?.match(/(?:^|;\s*)baram_session=([a-f0-9]{64})(?:;|$)/)?.[1];
      const sessionId = tokenHash(token ?? "");
      if (path === "/api/session" && req.method === "GET") {
        const user = db.prepare(`
          SELECT name, email FROM members JOIN sessions USING(email) WHERE id = ? AND expires > ?
        `).get(sessionId, Date.now());
        return sendJson(res, 200, { user: user ?? null });
      }
      if (!["/api/signup", "/api/login", "/api/logout"].includes(path)) {
        throw new RequestError(404, "요청을 찾을 수 없습니다.");
      }
      if (req.method !== "POST") throw new RequestError(405, "허용되지 않는 요청입니다.");
      const data = await readBody(req);
      let user = null;
      if (path !== "/api/logout") {
        // 로컬 서버 전체에서 1분간 12번까지 가입과 로그인을 시도할 수 있습니다.
        while (attempts.length && attempts[0] <= Date.now() - 60000) attempts.shift();
        if (attempts.length >= 12) throw new RequestError(429, "시도가 많습니다. 1분 뒤 다시 시도해 주세요.");
        attempts.push(Date.now());
        user = await authenticate(db, path === "/api/signup", data);
      }
      db.prepare("DELETE FROM sessions WHERE id = ? OR expires <= ?").run(sessionId, Date.now());
      const next = user ? randomBytes(32).toString("hex") : "";
      if (user) {
        db.prepare("INSERT INTO sessions (id, email, expires) VALUES (?, ?, ?)")
          .run(tokenHash(next), user.email, Date.now() + sessionSeconds * 1000);
      }
      res.setHeader("Set-Cookie", `baram_session=${next}; Path=/api; Max-Age=${user ? sessionSeconds : 0}; HttpOnly; SameSite=Strict`);
      sendJson(res, 200, { user });
    } catch (error) {
      if (error instanceof RequestError) sendJson(res, error.status, { error: error.message });
      else if (error.code === "ENOENT") sendJson(res, 404, { error: "파일을 찾을 수 없습니다." });
      else sendJson(res, 500, { error: "처리 중 문제가 생겼습니다. 잠시 후 다시 시도해 주세요." });
    }
  });
  server.on("close", () => db.close());
  return server;
}

if (import.meta.main) {
  const directory = process.env.BARAM_DATA_DIR || join(homedir(), ".baram-shop");
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const server = createShopServer(join(directory, "accounts.sqlite"));
  server.listen(Number(process.env.PORT || 8080), "127.0.0.1", () => {
    console.log(`바람상점 http://127.0.0.1:${server.address().port}/`);
  });
}
