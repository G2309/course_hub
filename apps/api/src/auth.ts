import { betterAuth } from "better-auth";
import { admin, twoFactor } from "better-auth/plugins";
import { PostgresDialect } from "kysely";
import { config } from "./config.js";
import { pool, query } from "./db.js";
import { escapeHtml, sendEmail } from "./email.js";

export const auth = betterAuth({
  appName: config.appName,
  secret: config.betterAuthSecret,
  baseURL: config.betterAuthUrl,
  basePath: "/api/auth",
  trustedOrigins: config.trustedOrigins,
  database: {
    dialect: new PostgresDialect({ pool }),
    type: "postgres",
    casing: "camel",
    schemaName: "auth",
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Password reset",
        html: `<p>Use this link to reset your password: <a href="${escapeHtml(url)}">Reset password</a></p>`,
      });
    },
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Verify your email",
        html: `<p>Use this link to verify your email: <a href="${escapeHtml(url)}">Verify email</a></p>`,
      });
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          await query('DELETE FROM auth.session WHERE "userId" = $1', [session.userId]);
        },
      },
    },
  },
  plugins: [admin(), twoFactor()],
});
