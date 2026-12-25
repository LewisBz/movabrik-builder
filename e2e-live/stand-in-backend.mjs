// Stands in for the local Amplify stack where Docker cannot run it: the route that hands out the database
// connection, the sign-in endpoints the app calls and an S3 bucket. Accounts and files live in memory. For tests only.
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { createDatabase } from "../src/test/database/setup.mjs";

const COOKIE = "amplifygen3.session_token";
const WEEK = 7 * 24 * 60 * 60;

const { connectionString, pool, close } = await createDatabase();
const url = new URL(connectionString);

const accounts = new Map();
const sessions = new Map();
const files = new Map();

createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const bytes = Buffer.concat(chunks);
  if (request.url.startsWith("/media-bucket/")) return answerAsBucket(request, response, bytes);
  const body = bytes.toString();
  const input = body ? JSON.parse(body) : {};
  const path = new URL(request.url, "http://stand-in").pathname;
  const token = readToken(request.headers.cookie);

  function send(status, value, cookie) {
    response.writeHead(status, { "content-type": "application/json", ...(cookie ? { "set-cookie": cookie } : {}) });
    response.end(JSON.stringify(value));
  }
  function enter(user) {
    // The real token has characters that need encoding in a cookie, so this one has them too.
    const session = `${randomUUID()}+/=`;
    sessions.set(session, user);
    send(200, { user }, `${COOKIE}=${encodeURIComponent(session)}; Max-Age=${WEEK}; Path=/; HttpOnly; SameSite=Lax`);
  }

  switch (path) {
    case "/health":
      return send(200, { ok: true });
    case "/mgmt/database-connection":
      return send(200, { port: Number(url.port || 5432), user: url.username, database: url.pathname.slice(1), password: decodeURIComponent(url.password) });
    case "/auth/sign-up/email": {
      if (accounts.has(input.email)) return send(422, { code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" });
      const user = { id: randomUUID(), email: input.email, name: input.name };
      await pool.query('insert into auth."user" (id) values ($1)', [user.id]);
      accounts.set(input.email, { user, password: input.password });
      return enter(user);
    }
    case "/auth/sign-in/email": {
      const account = accounts.get(input.email);
      return account?.password === input.password ? enter(account.user) : send(401, { code: "INVALID_EMAIL_OR_PASSWORD" });
    }
    case "/auth/get-session": {
      const user = sessions.get(token);
      if (!user) return send(200, null);
      const expiresAt = new Date(Date.now() + WEEK * 1000);
      return send(200, { user, session: { id: token, userId: user.id, token, expiresAt } });
    }
    case "/auth/sign-out":
      sessions.delete(token);
      return send(200, { success: true });
    case "/auth/request-password-reset":
      return URL.canParse(input.redirectTo) ? send(200, { status: true }) : send(403, { code: "INVALID_REDIRECT_URL" });
    case "/auth/reset-password":
      return send(400, { code: "INVALID_TOKEN" });
    default:
      return send(404, { code: "NOT_FOUND" });
  }
}).listen(Number(process.env.PORT), "127.0.0.1");

// The two requests the app makes to its bucket: PutObject and GetObject.
function answerAsBucket(request, response, bytes) {
  const key = new URL(request.url, "http://stand-in").pathname;
  if (request.method === "PUT") {
    files.set(key, { bytes, type: request.headers["content-type"] });
    return response.writeHead(200).end();
  }
  const file = files.get(key);
  if (file) return response.writeHead(200, { "content-type": file.type }).end(file.bytes);
  response.writeHead(404, { "content-type": "application/xml" });
  response.end("<Error><Code>NoSuchKey</Code><Message>The specified key does not exist.</Message></Error>");
}

function readToken(header = "") {
  const pair = header.split("; ").find((item) => item.startsWith(`${COOKIE}=`));
  return pair ? decodeURIComponent(pair.slice(COOKIE.length + 1)) : "";
}

// Playwright ends the server with a signal. The database goes with it.
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, async () => {
    await close();
    process.exit(0);
  });
}
