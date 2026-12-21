// Outils communs aux fonctions de paiement (audit sécurité du 21/12/2026).
const ORIGINS = ["https://www.biketribu.com", "https://biketribu.com", "https://thibaudcamus-glitch.github.io"];

export function corsFor(req: Request): Record<string, string> {
  const o = req.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

export const parisDate = () => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());

// Passe un règlement à « payé » d'après une session Stripe Checkout, après contrôle du montant.
// Retourne "paid", "already", "mismatch" ou "not_found".
// deno-lint-ignore no-explicit-any
export async function markPaid(admin: any, s: any): Promise<string> {
  const m = s.metadata || {};
  if (!m.uid || !m.order || !m.payment) return "not_found";
  const { data: doc } = await admin.from("docs").select("data").eq("col", "bookings").eq("id", m.uid).maybeSingle();
  if (!doc) return "not_found";
  const data = doc.data;
  let result = "not_found";
  for (const o of data.orders || []) {
    if (o.id !== m.order) continue;
    for (const p of o.payments || []) {
      if (p.id !== m.payment) continue;
      if (p.status === "payé") { result = "already"; continue; }
      const expected = Math.round(Number(p.amount) * 100);
      if (s.currency !== "eur" || s.amount_total !== expected) {
        p.stripeMismatch = { session: s.id, amount: (s.amount_total || 0) / 100, currency: s.currency, at: new Date().toISOString() };
        result = "mismatch";
        continue;
      }
      if (s.customer) o.stripeCustomer = s.customer;
      p.status = "payé";
      p.paidOn = parisDate();
      p.paidAmount = s.amount_total / 100;
      p.stripeSession = s.id;
      p.stripePI = s.payment_intent || "";
      delete p.simulated;
      result = "paid";
    }
  }
  if (result === "paid" || result === "mismatch") {
    const { error } = await admin.from("docs").update({ data }).eq("col", "bookings").eq("id", m.uid);
    if (error) throw error;
  }
  return result;
}
