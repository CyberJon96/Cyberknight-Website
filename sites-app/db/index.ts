import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

type RuntimeEnv = {
  DB?: D1Database;
  ANALYTICS_SALT?: string;
  CONTACT_TO?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
};

export function getRuntimeEnv(): RuntimeEnv {
  return env as RuntimeEnv;
}

export function getDb() {
  const runtimeEnv = getRuntimeEnv();
  if (!runtimeEnv.DB) {
    throw new Error("The Sentinel Keep database binding is unavailable.");
  }
  return drizzle(runtimeEnv.DB, { schema });
}
