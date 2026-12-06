import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";
import { env } from "./env.js";

function parseDatabaseUrl(urlStr: string): {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
} {
  try {
    const u = new URL(urlStr);
    return {
      host: u.hostname || env.DB_HOST,
      port: u.port ? Number(u.port) : env.DB_PORT,
      user: decodeURIComponent(u.username || env.DB_USER),
      password: decodeURIComponent(u.password || env.DB_PASSWORD),
      database: u.pathname.replace(/^\//, "") || env.DB_NAME,
    };
  } catch {
    return {
      host: env.DB_HOST,
      port: env.DB_PORT,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      database: env.DB_NAME,
    };
  }
}

const dbConfig = parseDatabaseUrl(env.DATABASE_URL);

const adapter = new PrismaMariaDb({
  host: dbConfig.host,
  port: dbConfig.port,
  user: dbConfig.user,
  password: dbConfig.password,
  database: dbConfig.database,
  connectionLimit: 10,
});

declare global {
  var __swaadsetuPrisma: PrismaClient | undefined;
}

export const prisma =
  globalThis.__swaadsetuPrisma ??
  new PrismaClient({
    adapter,
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (env.NODE_ENV !== "production") {
  globalThis.__swaadsetuPrisma = prisma;
}
