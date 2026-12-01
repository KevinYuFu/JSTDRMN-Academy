import Stripe from "stripe";
import { env } from "./env";

export function stripeClient() {
  const key = env().STRIPE_SECRET_KEY;
  if (!key) return null;
  return new Stripe(key);
}
