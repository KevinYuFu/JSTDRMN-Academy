/**
 * The only module that reads process.env. Everything else calls env().
 * env() reads process.env on every call, so a test that sets a variable sees it on the next call.
 * Values are trimmed, and a blank value counts as unset. Older alias names are folded in here and nowhere else.
 * Scripts and prisma/seed.ts run as their own processes and read their own env.
 */
import { z } from "zod";

/** Trimmed. Blank counts as unset. */
const text = z
  .string()
  .optional()
  .transform((value) => value?.trim() || undefined);

/** Untouched. The local-review guards compare these exactly. */
const raw = z.string().optional();

const cents = text.transform((value) => {
  if (value === undefined) return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount) : null;
});

const schema = z.object({
  NODE_ENV: raw,

  APP_URL: text,
  HEADLINER_PRICE_CENTS: cents,

  AUTH_SECRET: text,
  NEXTAUTH_SECRET: text,
  AUTH_GOOGLE_ID: text,
  GOOGLE_CLIENT_ID: text,
  AUTH_GOOGLE_SECRET: text,
  GOOGLE_CLIENT_SECRET: text,
  AUTH_URL: text,
  NEXTAUTH_URL: text,
  LEAD_EMAILS: text,
  TEACHER_EMAILS: text,

  STRIPE_SECRET_KEY: text,
  STRIPE_WEBHOOK_SECRET: text,

  HUBSPOT_PRIVATE_APP_TOKEN: text,
  HUBSPOT_CLIENT_SECRET: text,
  HUBSPOT_LIVE: text.transform((value) => value === "true"),
  HUBSPOT_ACCEPTED_DEAL_STAGES: text,
  HUBSPOT_DJ_BOOTCAMP_URL: text,
  HUBSPOT_PRODUCTION_BOOTCAMP_URL: text,
  HUBSPOT_MASHUP_BOOTCAMP_URL: text,

  DISCORD_BOT_TOKEN: text,
  DISCORD_GUILD_ID: text,
  DISCORD_HEADLINER_ROLE_ID: text,
  DISCORD_CLIENT_ID: text,
  DISCORD_CLIENT_SECRET: text,
  DISCORD_REDIRECT_URI: text,
  DISCORD_HEADLINER_INVITE_URL: text,

  CRON_SECRET: text,

  BUNNY_STREAM_LIBRARY_ID: text,
  BUNNY_STREAM_TOKEN_KEY: text,

  DATABASE_URL: raw,
  LOCAL_REVIEW: raw,
  LOCAL_REVIEW_TOKEN: raw,
  LOCAL_REVIEW_PGDATA: raw,
  LOCAL_REVIEW_HOST: raw,
  VERCEL: raw,
  VERCEL_ENV: raw,
  VERCEL_URL: raw,
});

export function env() {
  const {
    NEXTAUTH_SECRET,
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    NEXTAUTH_URL,
    TEACHER_EMAILS,
    ...values
  } = schema.parse(process.env);
  return {
    ...values,
    AUTH_SECRET: values.AUTH_SECRET ?? NEXTAUTH_SECRET,
    AUTH_GOOGLE_ID: values.AUTH_GOOGLE_ID ?? GOOGLE_CLIENT_ID,
    AUTH_GOOGLE_SECRET: values.AUTH_GOOGLE_SECRET ?? GOOGLE_CLIENT_SECRET,
    AUTH_URL: values.AUTH_URL ?? NEXTAUTH_URL,
    /** LEAD_EMAILS and the older TEACHER_EMAILS, comma-joined. */
    LEAD_EMAILS: [values.LEAD_EMAILS, TEACHER_EMAILS].filter(Boolean).join(",") || undefined,
  };
}

export type Env = ReturnType<typeof env>;

export function isProduction() {
  return env().NODE_ENV === "production";
}
