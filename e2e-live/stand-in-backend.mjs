// Stands in for the local Amplify stack where Docker cannot run it: the route that hands out the database
// connection and the sign-in endpoints the app calls. Accounts live in memory. For tests only.
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { createDatabase } from "../src/test/database/setup.mjs";

const COOKIE = "amplifygen3.session_token";
const WEEK = 7 * 24 * 60 * 60;

const { connectionString, pool, close } = await createDatabase();
const url = new URL(connectionString);

const accounts = new Map();
const sessions = new Map();

createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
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
    default:
      return send(404, { code: "NOT_FOUND" });
  }
}).listen(Number(process.env.PORT), "127.0.0.1");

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
