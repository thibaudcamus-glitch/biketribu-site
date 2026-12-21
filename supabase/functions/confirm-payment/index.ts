import { createClient } from "jsr:@supabase/supabase-js@2";
import { corsFor, markPaid } from "../_shared/common.ts";

Deno.serve(async (req) => {
  const cors = corsFor(req);
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const key = Deno.env.get("STRIPE_SECRET_KEY") || "";
    if (!key) return json({ error: "stripe_not_configured" }, 503);
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ error: "unauthorized" }, 401);

    const { sessionId } = await req.json();
    if (!/^cs_[A-Za-z0-9_]+$/.test(String(sessionId || ""))) return json({ error: "bad_session" }, 400);
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions/" + sessionId, { headers: { Authorization: "Bearer " + key } });
    const s = await r.json();
    if (!r.ok) { console.error("stripe", s?.error); return json({ error: "stripe", message: "Paiement introuvable." }, 502); }
    const m = s.metadata || {};
    const { data: isAdm } = await admin.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
    if (m.uid !== user.id && !isAdm) return json({ error: "forbidden" }, 403);
    if (s.payment_status !== "paid") return json({ paid: false, orderId: m.order, status: s.payment_status });

    const res = await markPaid(admin, s);
    if (res === "not_found") return json({ error: "not_found" }, 404);
    if (res === "mismatch") return json({ error: "amount_mismatch", orderId: m.order }, 409);
    return json({ paid: true, orderId: m.order, paymentId: m.payment });
  } catch (e) {
    console.error("confirm-payment", e);
    return json({ error: "server", message: "Erreur serveur, réessayez dans un instant." }, 500);
  }
});
