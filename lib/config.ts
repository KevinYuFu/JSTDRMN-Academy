import { env } from "./env";

/** Headliner stays null until Yu sets HEADLINER_PRICE_CENTS. Other programs store priceCents on the course row. */
export const prices = {
  currency: "cad" as const,
  headlinerMonthlyCents: env().HEADLINER_PRICE_CENTS,
};

export const appUrl = env().APP_URL || "http://127.0.0.1:43123";

/** Bootcamp apply URLs on the HubSpot marketing site. The academy menu does not use these. */
export const hubspotLinks = {
  site: "https://www.jstdrmn.com",
  dj: env().HUBSPOT_DJ_BOOTCAMP_URL || "https://www.jstdrmn.com/bootcamp",
  production: env().HUBSPOT_PRODUCTION_BOOTCAMP_URL || "https://www.jstdrmn.com/bootcamp",
  mashup: env().HUBSPOT_MASHUP_BOOTCAMP_URL || "https://www.jstdrmn.com/bootcamp",
};

export function formatCad(cents: number | null, cadence?: "month" | "once") {
  if (cents === null) return cadence === "month" ? "$X/month" : "$X";
  const amount = new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
  return cadence === "month" ? `${amount}/month` : amount;
}

export function stripeLive() {
  return Boolean(env().STRIPE_SECRET_KEY);
}

/** Previews share the production database, so no payment there (mock or Stripe) may grant real access. */
export function paymentsAllowed() {
  return env().VERCEL_ENV !== "preview";
}

export const paymentsOffMessage = "Payments are off on preview sites.";

export function hubspotApplyUrl(url: string | null | undefined) {
  return url || hubspotLinks.dj;
}

/** Null hides the price. Headliner reads the env placeholder. Everything else reads the program record. */
export function programPriceLabel(course: { access: string; priceCents: number | null; billing: string }) {
  if (course.access === "headliner") return formatCad(prices.headlinerMonthlyCents, "month");
  if (course.priceCents == null) return null;
  if (course.billing === "monthly") return formatCad(course.priceCents, "month");
  if (course.billing === "once") return formatCad(course.priceCents);
  return null;
}
