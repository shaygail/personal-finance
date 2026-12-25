/**
 * One command to get the app running on your computer:
 *
 *   npm run setup            → set up everything and start the app
 *   npm run setup -- --demo  → same, plus six months of sample data (empty database only)
 *
 * Safe to run every time. It:
 *   1. creates .env (or fills in what's missing in it), asking for your login if needed
 *   2. installs packages
 *   3. starts the database (Docker) if it isn't already reachable, and checks the login to it
 *   4. applies database migrations
 *   5. creates or updates your app login, categories and funds
 *   6. starts the app on http://localhost:3000
 */
import { spawnSync, spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import { stdin, stdout } from "node:process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);

const LOCAL_DB = "postgresql://money:money@127.0.0.1:5432/personal_finance?schema=public";
const demo = process.argv.includes("--demo");

const step = (msg) => console.log(`\n\x1b[1m→ ${msg}\x1b[0m`);
const ok = (msg) => console.log(`  \x1b[32m✓\x1b[0m ${msg}`);
function fail(msg) {
  console.error(`\n\x1b[31m✗ ${msg}\x1b[0m\n`);
  process.exit(1);
}
function run(cmd, args, extraEnv = {}) {
  const r = spawnSync(cmd, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, ...extraEnv },
  });
  return r.status === 0;
}

// ── 0. Node version ────────────────────────────────────────────────
const major = Number(process.versions.node.split(".")[0]);
if (major < 20) fail(`Node ${process.versions.node} is too old. Install Node 22 from https://nodejs.org and run this again.`);
if (major !== 22) console.log(`  (Node ${process.versions.node} found; the app is built for Node 22, but will try anyway.)`);

// ── 1. .env ────────────────────────────────────────────────────────
step("Checking your settings (.env)");
const envPath = path.join(root, ".env");
let envText = existsSync(envPath) ? readFileSync(envPath, "utf8") : readFileSync(".env.example", "utf8");

function getVar(name) {
  const m = envText.match(new RegExp(`^${name}=(.*)$`, "m"));
  if (!m) return "";
  return m[1].trim().replace(/^["']|["']$/g, "");
}
function setVar(name, value) {
  const line = `${name}="${value.replace(/"/g, '\\"')}"`;
  const re = new RegExp(`^${name}=.*$`, "m");
  envText = re.test(envText) ? envText.replace(re, line) : `${envText.trimEnd()}\n${line}\n`;
}

const dbUrl = getVar("DATABASE_URL");
if (!dbUrl || dbUrl.includes("user:password@host")) {
  setVar("DATABASE_URL", LOCAL_DB);
  ok("Database: the local one Docker runs");
} else ok(`Database: ${dbUrl.replace(/\/\/([^:]+):[^@]*@/, "//$1:****@")}`);

if (!getVar("AUTH_SECRET")) {
  setVar("AUTH_SECRET", randomBytes(32).toString("base64"));
  ok("Made a sign-in secret");
}

if (!getVar("OWNER_EMAIL") || !getVar("OWNER_PASSWORD")) {
  console.log("\n  Choose the email and password you'll sign in with:");
  const rl = createInterface({ input: stdin, output: stdout, terminal: stdin.isTTY });
  const lines = rl[Symbol.asyncIterator]();
  const ask = async (q) => {
    stdout.write(q);
    const { value, done } = await lines.next();
    if (done) fail("No answer given. Run `npm run setup` again and type your email and password.");
    return value;
  };
  let email = "";
  while (!/^\S+@\S+$/.test(email)) email = (await ask("  Email: ")).trim();
  let password = "";
  while (password.length < 6) password = await ask("  Password (6+ characters, shown as you type): ");
  rl.close();
  setVar("OWNER_EMAIL", email.toLowerCase());
  setVar("OWNER_PASSWORD", password);
  if (!getVar("OWNER_NAME")) setVar("OWNER_NAME", email.split("@")[0]);
}
writeFileSync(envPath, envText);
ok(".env saved");

const env = {
  DATABASE_URL: getVar("DATABASE_URL"),
  OWNER_EMAIL: getVar("OWNER_EMAIL").toLowerCase(),
  OWNER_PASSWORD: getVar("OWNER_PASSWORD"),
};

// ── 2. Packages ────────────────────────────────────────────────────
step("Installing packages");
if (existsSync("node_modules/next") && existsSync("node_modules/pg")) ok("Already installed");
else if (!run("npm", ["install"])) fail("npm install failed. Scroll up for the reason.");

// ── 3. Database ────────────────────────────────────────────────────
step("Connecting to the database");
const { default: pg } = await import("pg");

async function tryConnect() {
  const client = new pg.Client({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 3000 });
  try {
    await client.connect();
    await client.query("select 1");
    return { ok: true };
  } catch (e) {
    return { ok: false, code: e.code, message: e.message };
  } finally {
    await client.end().catch(() => {});
  }
}

let conn = await tryConnect();
if (!conn.ok && env.DATABASE_URL === LOCAL_DB && conn.code !== "28P01" && conn.code !== "3D000") {
  console.log("  Not running yet. Starting it with Docker…");
  const dockerReady = spawnSync("docker", ["info"], { stdio: "ignore", shell: process.platform === "win32" }).status === 0;
  if (!dockerReady) {
    fail(
      "Docker isn't running (or isn't installed).\n" +
        "  Install Docker Desktop from https://www.docker.com/products/docker-desktop,\n" +
        "  open it and wait until it says it's running, then run `npm run setup` again.",
    );
  }
  if (!run("docker", ["compose", "up", "-d"])) {
    fail(
      "Docker couldn't start the database. If it says port 5432 is already in use,\n" +
        "  another PostgreSQL is running on your computer: quit it (e.g. Postgres.app, or\n" +
        "  `brew services stop postgresql`) and run `npm run setup` again.",
    );
  }
  for (let i = 0; i < 30 && !conn.ok; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    conn = await tryConnect();
    if (conn.code === "28P01" || conn.code === "3D000") break;
  }
}

if (!conn.ok) {
  if (conn.code === "28P01" || conn.code === "3D000") {
    fail(
      "Something answered on port 5432, but it isn't this app's database\n" +
        "  (probably another PostgreSQL installed on your computer).\n" +
        "  Quit that one (e.g. Postgres.app, or `brew services stop postgresql`),\n" +
        "  then run `npm run setup` again.\n" +
        `  Details: ${conn.message}`,
    );
  }
  fail(`Couldn't reach the database: ${conn.message}`);
}
ok("Connected");

// ── 4. Migrations ──────────────────────────────────────────────────
step("Preparing the database tables");
if (!run("npx", ["prisma", "migrate", "deploy"])) fail("Migrations failed. Scroll up for the reason.");

// ── 5. Login, categories, funds ────────────────────────────────────
step("Setting up your login");
if (!run("npx", ["tsx", "prisma/seed.ts"], demo ? { SEED_DEMO: "1" } : {})) {
  fail("Setting up the login failed. Scroll up for the reason.");
}

// ── 6. Start ───────────────────────────────────────────────────────
console.log(`
\x1b[32m\x1b[1mAll set.\x1b[0m Open \x1b[1mhttp://localhost:3000\x1b[0m and sign in with:
  Email:    ${env.OWNER_EMAIL}
  Password: ${env.OWNER_PASSWORD}
(Both are in your .env file. Press Ctrl+C to stop the app; run \`npm run setup\` to start it again.)
`);
if (process.argv.includes("--no-start")) process.exit(0);
const dev = spawn("npm", ["run", "dev"], { stdio: "inherit", shell: process.platform === "win32" });
dev.on("exit", (code) => process.exit(code ?? 0));
