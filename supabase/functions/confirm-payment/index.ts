import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const parisDate = () => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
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
    if (!r.ok) return json({ error: "stripe", message: s?.error?.message || "Stripe" }, 502);
    const m = s.metadata || {};
    const { data: isAdm } = await admin.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
    if (m.uid !== user.id && !isAdm) return json({ error: "forbidden" }, 403);
    if (s.payment_status !== "paid") return json({ paid: false, orderId: m.order, status: s.payment_status });

    const { data: doc } = await admin.from("docs").select("data").eq("col", "bookings").eq("id", m.uid).maybeSingle();
    if (!doc) return json({ error: "not_found" }, 404);
    const data = doc.data;
    let changed = false;
    for (const o of data.orders || []) {
      if (o.id !== m.order) continue;
      if (s.customer) o.stripeCustomer = s.customer;
      for (const p of o.payments || []) {
        if (p.id !== m.payment || p.status === "payé") continue;
        p.status = "payé";
        p.paidOn = parisDate();
        p.paidAmount = (s.amount_total || 0) / 100;
        p.stripeSession = s.id;
        p.stripePI = s.payment_intent || "";
        delete p.simulated;
        changed = true;
      }
    }
    if (changed) {
      const { error } = await admin.from("docs").update({ data }).eq("col", "bookings").eq("id", m.uid);
      if (error) return json({ error: "db", message: error.message }, 500);
    }
    return json({ paid: true, orderId: m.order, paymentId: m.payment });
  } catch (e) {
    return json({ error: "server", message: String((e as Error)?.message || e) }, 500);
  }
});
