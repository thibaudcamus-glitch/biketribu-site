/* ============================================================
   BIKE TRIBU – BOUTON WHATSAPP (contact direct avec Aurélie)
   ------------------------------------------------------------
   Pour changer le numéro : modifier NUMERO ci-dessous
   (format international, sans + ni espaces : 33 6 01 04 67 46 -> 33601046746)
   ============================================================ */
(function () {
  var NUMERO = "33601046746";
  var lang = (document.documentElement.lang || "fr").slice(0, 2).toLowerCase();
  var TXT = {
    fr: { label: "Contactez-nous sur WhatsApp", court: "Contactez-nous sur WhatsApp", msg: "Bonjour Aurélie, j'ai une question sur Bike Tribu : " },
    en: { label: "Contact us on WhatsApp", court: "Contact us on WhatsApp", msg: "Hello Aurélie, I have a question about Bike Tribu: " },
    es: { label: "Contáctenos por WhatsApp", court: "Contáctenos por WhatsApp", msg: "Hola Aurélie, tengo una pregunta sobre Bike Tribu: " },
    de: { label: "Kontaktieren Sie uns per WhatsApp", court: "Kontaktieren Sie uns per WhatsApp", msg: "Hallo Aurélie, ich habe eine Frage zu Bike Tribu: " },
    nl: { label: "Neem contact op via WhatsApp", court: "Neem contact op via WhatsApp", msg: "Hallo Aurélie, ik heb een vraag over Bike Tribu: " }
  };
  var t = TXT[lang] || TXT.fr;
  var inApp = location.pathname.indexOf("/app/") === 0;

  function add() {
    if (document.getElementById("bt-wa")) return;
    var css = document.createElement("style");
    css.textContent =
      "#bt-wa{position:fixed;" + (inApp ? "left:14px;bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:29;" : "right:18px;bottom:18px;z-index:9990;") + "display:flex;align-items:center;gap:10px;" +
      "background:#25D366;color:#fff;text-decoration:none;border-radius:999px;padding:12px 18px 12px 14px;font:600 15px/1.1 'DM Sans',system-ui,sans-serif;" +
      "box-shadow:0 6px 18px rgba(38,51,74,.28);transition:transform .15s ease,box-shadow .15s ease}" +
      "#bt-wa:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(38,51,74,.34);color:#fff}" +
      "#bt-wa svg{width:26px;height:26px;flex:0 0 auto}" +
      "@media (max-width:640px){#bt-wa{padding:13px}" + (inApp ? "" : "#bt-wa{right:14px}") + "#bt-wa span{display:none}}" +
      (inApp ? "@media (max-width:1099px){#bt-wa{padding:13px}#bt-wa span{display:none}}" : "") +
      "@media print{#bt-wa{display:none}}";
    document.head.appendChild(css);
    var a = document.createElement("a");
    a.id = "bt-wa";
    a.href = "https://wa.me/" + NUMERO + "?text=" + encodeURIComponent(t.msg);
    a.target = "_blank";
    a.rel = "noopener";
    a.title = t.label;
    a.setAttribute("aria-label", t.label);
    a.innerHTML =
      '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#fff" d="M16.04 3C8.86 3 3.03 8.82 3.03 16c0 2.3.6 4.53 1.74 6.5L3 29l6.68-1.75A13 13 0 0 0 16.04 29C23.2 29 29 23.18 29 16S23.2 3 16.04 3Zm0 23.74c-2 0-3.95-.54-5.65-1.55l-.4-.24-3.97 1.04 1.06-3.87-.26-.4A10.72 10.72 0 0 1 5.3 16c0-5.93 4.82-10.75 10.75-10.75 5.92 0 10.73 4.82 10.73 10.75S21.96 26.74 16.04 26.74Zm5.9-8.04c-.32-.16-1.91-.94-2.2-1.05-.3-.11-.51-.16-.73.16-.21.32-.83 1.05-1.02 1.27-.19.21-.38.24-.7.08-.32-.16-1.36-.5-2.58-1.6-.96-.85-1.6-1.9-1.79-2.22-.19-.32-.02-.5.14-.65.14-.14.32-.38.48-.56.16-.19.21-.32.32-.54.1-.21.05-.4-.03-.56-.08-.16-.72-1.74-.99-2.38-.26-.63-.53-.54-.72-.55h-.62c-.21 0-.56.08-.86.4-.29.32-1.12 1.1-1.12 2.68 0 1.58 1.15 3.1 1.31 3.32.16.21 2.26 3.45 5.48 4.84.77.33 1.37.53 1.83.68.77.24 1.47.21 2.02.13.62-.09 1.91-.78 2.18-1.53.27-.75.27-1.4.19-1.53-.08-.13-.29-.21-.61-.37Z"/></svg>' +
      "<span>" + t.court + "</span>";
    document.body.appendChild(a);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add);
  else add();
})();
