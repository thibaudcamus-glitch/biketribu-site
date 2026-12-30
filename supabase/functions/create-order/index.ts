// Création de commande côté serveur (audit sécurité du 21/12/2026).
// Le navigateur n'envoie que les choix du client ; le prix, les règlements, les créneaux
// et le texte du contrat sont recalculés ici, avec le même code que l'appli (core.js, généré).
import { createClient } from "jsr:@supabase/supabase-js@2";
// @ts-ignore module JS généré
import { makeCore } from "./core.js";
import { corsFor } from "../_shared/common.ts";

const TYPES = ["lld", "essai", "jours", "weekend", "semaine"];
const str = (v: unknown, max = 300) => String(v ?? "").slice(0, max);
const strArr = (v: unknown, max = 40) => (Array.isArray(v) ? v.slice(0, max).map((x) => str(x, 80)) : []);

Deno.serve(async (req) => {
  const cors = corsFor(req);
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
  const fail = (msg: string, s = 400) => json({ error: "invalid", message: msg }, s);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ error: "unauthorized" }, 401);

    const body = await req.json().catch(() => ({}));
    const raw = body?.flow || {};
    const lang = str(body?.lang, 5) || "fr";

    // --- Choix du client, nettoyés ---
    const d = raw.delivery || {}, p = raw.party || {}, c = raw.customer || {};
    const f: any = {
      type: str(raw.type, 10), months: Number(raw.months) || 36, modelId: str(raw.modelId, 80), from: str(raw.from, 10),
      days: Number(raw.days) || 2, extraDays: Number(raw.extraDays) || 0,
      accs: strArr(raw.accs), equips: strArr(raw.equips), color: str(raw.color, 80),
      trialWe: !!raw.trialWe, mob: str(raw.type, 10) === "lld" && !!raw.mob, partyOpen: !!raw.partyOpen,
      party: { adults: Math.max(1, Math.min(4, Number(p.adults) || 1)), kids: (Array.isArray(p.kids) ? p.kids.slice(0, 6) : []).map((k: unknown) => (k === "" || k == null ? "" : Math.max(0, Math.min(17, Number(k) || 0)))) },
      delivery: { mode: d.mode === "domicile" ? "domicile" : "atelier", address: str(d.address, 200), zip: str(d.zip, 10), city: str(d.city, 100), slot: str(d.slot, 60), notes: str(d.notes, 500) },
      promoCode: str(raw.promoCode, 40),
    };
    const cust: any = { name: str(c.name, 120).trim(), email: str(c.email, 160).trim(), phone: str(c.phone, 40).trim(), pro: !!c.pro, siret: c.pro ? str(c.siret, 20).replace(/\s/g, "") : "", company: c.pro ? str(c.company, 160).trim() : "" };
    const sig = str(raw.sig, 400000);

    if (!TYPES.includes(f.type)) return fail("Formule inconnue.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.from)) return fail("Choisissez une date de début.");
    if (cust.name.length < 3) return fail("Indiquez votre nom et prénom.");
    if (!/^\S+@\S+\.\S+$/.test(cust.email)) return fail("Indiquez une adresse e-mail valide.");
    if (cust.phone.replace(/\D/g, "").length < 9) return fail("Indiquez un numéro de téléphone valide.");
    if (cust.pro && (!/^\d{14}$/.test(cust.siret) || cust.company.length < 2)) return fail("Indiquez votre SIRET (14 chiffres) et la dénomination de facturation.");
    if (!raw.cgv || !raw.agree || !raw.sos) return fail("Acceptez les CGV, le contrat et la consigne SOS.");
    if (!/^data:image\/(png|jpeg|svg\+xml);base64,/.test(sig)) return fail("Signez dans le cadre prévu.");
    if (f.delivery.mode === "domicile" && (!f.delivery.address.trim() || !/^\d{5}$/.test(f.delivery.zip.trim()) || !f.delivery.city.trim())) return fail("Indiquez l'adresse de livraison, un code postal à 5 chiffres et la commune.");

    // --- Données de référence lues en base (jamais celles du navigateur) ---
    const cols = ["catalog", "accessories", "equip", "promos", "stock", "slots", "settings"];
    const { data: rows, error: e1 } = await admin.from("docs").select("col,id,data").in("col", cols);
    if (e1) throw e1;
    const by = (col: string) => (rows || []).filter((r: any) => r.col === col).map((r: any) => ({ id: r.id, ...r.data }));
    const setRow = (rows || []).find((r: any) => r.col === "settings" && r.id === "main");
    // deno-lint-ignore no-explicit-any
    const core: any = makeCore({ accessories: by("accessories"), equip: by("equip"), promos: by("promos"), stock: by("stock"), slots: by("slots"), settings: setRow ? setRow.data : {} });
    core.S.d.catalog = by("catalog").map(core.applyShort);

    const m = core.S.d.catalog.find((x: any) => x.id === f.modelId);
    if (!m || m.active === false) return fail("Ce vélo n'est pas proposé.");
    if (f.type === "lld") {
      // Offre 12, 24 ou 36 mois (22/12/2026) : seules les durées ouvertes en ligne (réglage lldOnline) sont acceptées
      if (![12, 24, 36].includes(f.months)) return fail("Durée de contrat inconnue.");
      if (!core.lldOnline(f.months)) return fail("Ce contrat de " + f.months + " mois se commande pour l'instant sur demande. Contactez-nous.");
      if (!(Number(core.lldPrice(m, f.months)) > 0)) return fail("Ce vélo n'est pas proposé sur cette durée.");
    }
    if ((f.type === "lld" && !(Number(m.lld) > 0)) || (f.type === "essai" && m.trial === false) || (["jours", "weekend", "semaine"].includes(f.type) && m.short === false)) return fail("Ce vélo n'est pas proposé dans cette formule.");
    if (f.type !== "lld" && f.type !== "essai" && f.promoCode && !core.S.d.promos.find((x: any) => x.active !== false && String(x.code).toUpperCase() === f.promoCode.trim().toUpperCase())) return fail("Le code de réduction n'est pas valable.");
    const er = core.dateRule(f.type, f.from, f.days);
    if (er) return fail(er);
    f.model = m;
    const q = core.quote(f);
    if (!(q.base > 0) || !(q.total > 0)) return fail("Tarif indisponible pour cette formule.");
    if (core.availability(m.id, f.from, q.to, f.type) <= 0) return fail("Ce vélo vient d'être réservé pour ces dates. Choisissez une autre date ou un autre modèle.", 409);
    const itemIds = [...q.eqs, ...(f.type === "lld" ? q.accs.filter((x: any) => x.buy != null && x.buy !== "") : [])];
    const gone = itemIds.find((it: any) => core.itemLeft(it) <= 0);
    if (gone) return fail("« " + gone.name + " » vient de partir. Retirez-le de votre sélection ou revenez plus tard.", 409);

    // --- Commande construite côté serveur (même structure que l'appli) ---
    const { ceil, todayISO, addDays, clone, sha256 } = core;
    const id = core.uid8(), ref = "BT-" + todayISO().slice(2).replace(/-/g, "") + "-" + id.slice(0, 3).toUpperCase();
    const text = core.contractText(f, q, cust, ref), tlg = core.legalLang(lang), textTr = tlg !== "fr" ? core.contractText(f, q, cust, ref, tlg) : "";
    const order: any = {
      id, ref, createdAt: new Date().toISOString(), uid: user.id, type: f.type, modelId: m.id, modelName: m.name, color: f.type === "lld" ? (f.color || "") : "", from: f.from, to: q.to, lastDay: f.type === "lld" ? "" : addDays(q.to, -1), monthly: q.monthly, ...(f.type === "lld" ? { months: q.months } : {}),
      accessories: q.accs.map((a: any) => ({ id: a.id, name: a.name, buy: a.buy == null ? null : a.buy, week: a.week == null ? null : a.week, weekend: a.weekend == null ? null : a.weekend, day: a.day == null ? null : a.day, trial: a.trial == null ? null : a.trial, price: core.accShortPrice(a, f.type, f.from, q.extra), lldMonthly: a.lldMonthly == null ? null : a.lldMonthly })),
      party: f.type !== "lld" && f.partyOpen ? { adults: f.party.adults, kids: f.party.kids.map(Number) } : null, trialExt: !!q.trialExt,
      equipments: q.eqs.map((e: any) => ({ id: e.id, name: e.name, monthly: ceil(f.type === "lld" ? (core.eqPrice ? core.eqPrice(e, q.months) : e.monthly) : e.monthly) })), extraDays: q.extra,
      delivery: clone(f.delivery), promo: q.promo ? { code: q.promo.code, kind: q.promo.kind, value: q.promo.value } : null,
      pricing: { base: q.base, fee: q.fee, disc: q.disc, total: q.total, deposit: q.deposit, balance: q.balance, caution: q.caution == null ? null : q.caution },
      caution: q.cautionApplies ? { amount: q.caution == null ? null : q.caution, status: "à déposer", due: q.balanceDue, retained: 0 } : null,
      payments: f.type === "lld"
        ? [{ id: "p1", label: "Apport initial", amount: q.total, due: todayISO(), status: "à payer" }]
        : [{ id: "p1", label: "Acompte", amount: q.deposit, due: todayISO(), status: "à payer" }, { id: "p2", label: "Solde", amount: q.balance, due: q.balanceDue, status: q.balance > 0 ? "à payer" : "payé" }],
      status: "attente", customer: clone(cust), maintenance: { lastDone: "" }, unitId: "", invoices: {},
      contract: { text, hash: await sha256(text), signedAt: new Date().toISOString(), signer: cust.name, signature: sig, cgv: core.CGV_VERSION, cgvHash: await sha256(core.cgvText()), server: true, ...(textTr ? { lang: tlg, textTr } : {}) },
    };

    const mine: string[] = [];
    const slot = async (sid: string, data: unknown) => {
      const { error } = await admin.from("docs").insert({ col: "slots", id: sid, data, owner: user.id });
      if (error) throw error;
      mine.push(sid);
    };
    try {
      if (f.type !== "lld") await slot(id, { modelId: m.id, from: f.from, to: q.to });
      for (const it of itemIds as any[]) await slot(id + "~" + it.id, { itemId: it.id, orderId: id });
      const { data: cur } = await admin.from("docs").select("data").eq("col", "bookings").eq("id", user.id).maybeSingle();
      const orders = [...((cur?.data?.orders) || []), order];
      const doc = { customer: cur?.data?.customer || cust, orders };
      const { error } = await admin.from("docs").upsert({ col: "bookings", id: user.id, data: doc, owner: user.id }, { onConflict: "col,id" });
      if (error) throw error;
    } catch (e) {
      if (mine.length) await admin.from("docs").delete().eq("col", "slots").in("id", mine);
      throw e;
    }
    return json({ id, ref, total: q.total, deposit: q.deposit });
  } catch (e) {
    console.error("create-order", e);
    return json({ error: "server", message: "Erreur serveur, réessayez dans un instant." }, 500);
  }
});
