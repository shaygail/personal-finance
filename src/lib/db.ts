import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function createClient(): PrismaClient {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    // On Vercel every request can run in its own short-lived copy of the app,
    // so each copy keeps one connection to stay under the database's limit.
    max: process.env.VERCEL ? 1 : 5,
    idleTimeoutMillis: 20_000,
    keepAlive: true,
  });
  // The server closed an idle connection; the pool drops that socket.
  pool.on("error", () => {});
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

/** Lazy, so `next build` does not open a connection while evaluating modules. */
export const db = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    globalForPrisma.prisma ??= createClient();
    const client = globalForPrisma.prisma;
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
