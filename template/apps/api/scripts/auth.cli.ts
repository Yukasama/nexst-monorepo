import { PrismaPg } from "@prisma/adapter-pg";
import { createAuth } from "#src/core/auth/auth.js";
import { loadConfig } from "#src/core/config/app.config.js";
import type { MailService } from "#src/core/mail/mail.service.js";
import { PrismaClient } from "#src/generated/prisma/client.js";

/**
 * Standalone better-auth instance used **only** by the better-auth CLI
 * (`pnpm run auth:generate`) to derive the database schema.
 *
 * The CLI cannot construct the NestJS PrismaService (it needs the DI container),
 * so it gets a bare client here. `generate` only inspects the config and never
 * connects to the database; the adapter is required because the Prisma 7
 * driver-adapter client refuses to be constructed without one. No mail is ever sent.
 */
const config = loadConfig();
const adapter = new PrismaPg({ connectionString: config.db.url });

export const auth = createAuth(new PrismaClient({ adapter }), config, {} as MailService);
