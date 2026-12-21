import { createClient } from "jsr:@supabase/supabase-js@2";
import { corsFor } from "../_shared/common.ts";

const ALLOWED = ["https://www.biketribu.com/", "https://biketribu.com/", "https://thibaudcamus-glitch.github.io/"];

Deno.serve(async (req) => {
  const cors = corsFor(req);
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const key = Deno.env.get("STRIPE_SECRET_KEY") || "";
    if (!key) return json({ error: "stripe_not_configured" }, 503);
    // Sécurité : clé de test uniquement, sauf feu vert explicite (STRIPE_LIVE_OK=1)
    if (!/^(sk|rk)_test_/.test(key) && Deno.env.get("STRIPE_LIVE_OK") !== "1") return json({ error: "live_key_refused" }, 503);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ error: "unauthorized" }, 401);

    const { orderId, paymentId, returnUrl } = await req.json();
    const back = String(returnUrl || "").split("#")[0];
    if (!ALLOWED.some((a) => back.startsWith(a))) return json({ error: "bad_return_url" }, 400);

    // Commande lue en base : depuis l'audit du 21/12/2026, seul le serveur (create-order) l'écrit, montants compris.
    const { data: doc } = await admin.from("docs").select("data").eq("col", "bookings").eq("id", user.id).maybeSingle();
    // deno-lint-ignore no-explicit-any
    const order = (doc?.data?.orders || []).find((o: any) => o.id === orderId);
    // deno-lint-ignore no-explicit-any
    const pay = order?.payments?.find((p: any) => p.id === paymentId);
    if (!pay) return json({ error: "not_found" }, 404);
    if (order.status === "annulee") return json({ error: "cancelled" }, 409);
    if (pay.status === "payé") return json({ error: "already_paid" }, 409);
    const cents = Math.round(Number(pay.amount) * 100);
    if (!(cents >= 50)) return json({ error: "bad_amount" }, 400);

    const ref = `${order.ref}-${pay.id}`.replace(/[^A-Za-z0-9_-]/g, "_");
    const meta = { uid: user.id, order: order.id, payment: pay.id, ref: order.ref };
    const p = new URLSearchParams();
    p.set("mode", "payment");
    p.set("locale", "auto");
    p.set("line_items[0][quantity]", "1");
    p.set("line_items[0][price_data][currency]", "eur");
    p.set("line_items[0][price_data][unit_amount]", String(cents));
    p.set("line_items[0][price_data][product_data][name]", `Bike Tribu ${order.ref} · ${pay.label} · ${order.modelName || ""}`.trim());
    p.set("client_reference_id", ref);
    p.set("customer_creation", "always");
    // Carte enregistrée pour le solde, la garantie et les loyers (cf. CGV art. 4 et 5)
    p.set("payment_intent_data[setup_future_usage]", "off_session");
    const email = String(order.customer?.email || "").trim();
    if (email) p.set("customer_email", email);
    for (const [k, v] of Object.entries(meta)) {
      p.set(`metadata[${k}]`, String(v));
      p.set(`payment_intent_data[metadata][${k}]`, String(v));
    }
    p.set("success_url", back + "#paye-{CHECKOUT_SESSION_ID}");
    p.set("cancel_url", back + "#annule-" + encodeURIComponent(order.id));

    const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": `${ref}-${cents}-${Math.floor(Date.now() / 60000)}` },
      body: p,
    });
    const s = await r.json();
    if (!r.ok) { console.error("stripe", s?.error); return json({ error: "stripe", message: "Le paiement n'a pas pu être préparé." }, 502); }
    return json({ url: s.url, id: s.id });
  } catch (e) {
    console.error("create-checkout", e);
    return json({ error: "server", message: "Erreur serveur, réessayez dans un instant." }, 500);
  }
});
