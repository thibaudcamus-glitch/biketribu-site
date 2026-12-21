// Webhook Stripe (audit sécurité du 21/12/2026) : enregistre le paiement même si le client
// ferme la page avant le retour sur l'appli. Signature Stripe vérifiée (STRIPE_WEBHOOK_SECRET).
// À déployer SANS vérification JWT (Stripe n'envoie pas de jeton Supabase).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { markPaid } from "../_shared/common.ts";

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
function safeEq(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function verify(payload: string, header: string, secret: string, tolerance = 300) {
  const parts = Object.fromEntries(header.split(",").map((kv) => kv.split("=")).filter((x) => x.length === 2).map(([k, v]) => [k.trim(), v]));
  const t = Number(parts.t);
  const sigs = header.split(",").filter((kv) => kv.startsWith("v1=")).map((kv) => kv.slice(3));
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > tolerance) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = hex(await crypto.subtle.sign("HMAC", key, enc.encode(`${t}.${payload}`)));
  return sigs.some((s) => safeEq(s, expected));
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET") || "";
  if (!secret) return new Response("not configured", { status: 503 });
  const payload = await req.text();
  if (!(await verify(payload, req.headers.get("Stripe-Signature") || "", secret))) return new Response("bad signature", { status: 400 });
  try {
    const evt = JSON.parse(payload);
    if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(evt.type)) {
      const s = evt.data?.object || {};
      if (s.payment_status === "paid") {
        const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
        const res = await markPaid(admin, s);
        console.log("webhook", evt.type, s.id, res);
      }
    }
    return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error("stripe-webhook", e);
    return new Response("error", { status: 500 });
  }
});
