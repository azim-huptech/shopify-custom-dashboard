import "server-only";

import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function buildPrisma(): PrismaClient {
  const databaseUrl = process.env.DATABASE_URL;
  const logLevels: ("warn" | "error")[] =
    process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"];

  // On Vercel (and any Neon-backed deployment) use the serverless driver via
  // Prisma's Neon adapter so cold-start lambdas reuse pooled HTTP connections
  // instead of exhausting Postgres with new TCP sockets. Locally, if the URL
  // doesn't look like Neon, fall back to Prisma's default engine.
  const isNeon = databaseUrl ? /neon\.tech|neon\.build/i.test(databaseUrl) : false;

  if (isNeon) {
    const adapter = new PrismaNeon({ connectionString: databaseUrl });
    return new PrismaClient({ adapter, log: logLevels });
  }

  return new PrismaClient({ log: logLevels });
}

export const prisma = globalForPrisma.prisma ?? buildPrisma();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
