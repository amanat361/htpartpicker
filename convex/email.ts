/** Outgoing email, through Resend's HTTP API. Only sign-in codes for now. */
import { v } from "convex/values";
import { env, internalAction } from "./_generated/server";
import { signInEmail } from "./lib/signInEmail";

const FROM = "HT Part Picker <signin@htpartpicker.com>";
/** Waits before the second and third tries. Codes last 10 minutes, so no longer. */
const RETRY_DELAYS_MS = [1_000, 5_000];

/**
 * Scheduled by `requestEmailCode` (convex/auth.ts). Retries when Resend is busy
 * or down; the idempotency key keeps a retry from sending twice.
 */
export const sendSignInCode = internalAction({
  args: { to: v.string(), code: v.string() },
  returns: v.null(),
  handler: async (_ctx, { to, code }) => {
    const body = JSON.stringify({ from: FROM, to: [to], ...signInEmail(env.SITE_URL, code) });
    const idempotencyKey = crypto.randomUUID();
    for (let attempt = 0; ; attempt++) {
      let problem: string;
      let retry = true;
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
            "Idempotency-Key": idempotencyKey,
          },
          body,
        });
        if (res.ok) return null;
        retry = res.status === 429 || res.status >= 500;
        problem = `${res.status} ${(await res.text()).slice(0, 300)}`;
      } catch (error) {
        problem = String(error);
      }
      const delay = RETRY_DELAYS_MS[attempt];
      if (!retry || delay === undefined) throw new Error(`Sign-in email not sent: ${problem}`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  },
});
