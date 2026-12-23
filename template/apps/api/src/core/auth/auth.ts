import { randomUUID } from "node:crypto";
import { passkey } from "@better-auth/passkey";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { betterAuth } from "better-auth/minimal";
import { customSession, oneTap } from "better-auth/plugins";
import type { AppConfig } from "#src/core/config/app.config.js";
import { isTest } from "#src/core/config/env.js";
import type { MailService } from "#src/core/mail/mail.service.js";
import type { Prisma, PrismaClient } from "#src/generated/prisma/client.js";

/**
 * App fields merged onto the session user via the {@link customSession}
 * plugin. Better Auth only returns its own core columns, so the app fields are
 * selected explicitly here.
 */
const USER_SESSION_SELECT = {
  role: true,
} satisfies Prisma.UserSelect;

/**
 * Builds the better-auth instance.
 *
 * Better Auth owns the Prisma `User`, `Session`, `Account` and `Verification`
 * models. The prisma adapter resolves a model via `prisma[modelName]`, so the
 * names must match the camelCase Prisma client accessors.
 *
 * @param prisma - The app's PrismaService, or a bare client for the better-auth CLI.
 * @param config - The `auth` and `security` sections of the app configuration.
 * @param mail - Delivers the verification and password-reset mails.
 */
export const createAuth = (
  prisma: PrismaClient,
  { auth, security }: Pick<AppConfig, "auth" | "security">,
  mail: Pick<MailService, "sendPasswordResetEmail" | "sendVerificationEmail">,
) => {
  const { baseUrl, cookieDomain, googleClientId, googleClientSecret, secret } = auth;

  return betterAuth({
    account: {
      // A Google sign-in with the email of an existing account links to it instead of failing.
      accountLinking: { enabled: true, trustedProviders: ["google"] },
    },
    advanced: {
      crossSubDomainCookies: { domain: cookieDomain, enabled: Boolean(cookieDomain) },
      database: { generateId: () => randomUUID() },
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"] },
    },
    baseURL: baseUrl,
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    // E2E runs (NODE_ENV=test) skip the verification mail round-trip.
    databaseHooks: isTest()
      ? { user: { create: { before: () => Promise.resolve({ data: { emailVerified: true } }) } } }
      : {},
    emailAndPassword: {
      enabled: true,
      sendResetPassword: ({ url, user }) => mail.sendPasswordResetEmail(user.email, url),
    },
    emailVerification: {
      autoSignInAfterVerification: true,
      sendOnSignUp: true,
      sendVerificationEmail: ({ url, user }) => mail.sendVerificationEmail(user.email, url),
    },
    plugins: [
      passkey({
        origin: security.allowedOrigins,
        // Passkeys are bound to the registrable domain the web app runs on (the API sits on
        // a subdomain), so the relying party is the cookie domain, not the API host.
        rpID: cookieDomain?.replace(/^\./, "") ?? new URL(baseUrl).hostname,
        rpName: "Nexst",
      }),
      oneTap(),
      customSession(async ({ session, user }) => {
        const profile = await prisma.user.findUniqueOrThrow({
          select: USER_SESSION_SELECT,
          where: { id: user.id },
        });
        return { session, user: { ...user, ...profile } };
      }),
    ],
    secret,
    // Google sign-in (button, One Tap, account linking) is on only when both credentials are set.
    socialProviders:
      googleClientId && googleClientSecret
        ? { google: { clientId: googleClientId, clientSecret: googleClientSecret } }
        : {},
    trustedOrigins: security.allowedOrigins,
  });
};

/**
 * Type of the configured better-auth instance, for injection sites.
 */
export type AuthInstance = ReturnType<typeof createAuth>;
