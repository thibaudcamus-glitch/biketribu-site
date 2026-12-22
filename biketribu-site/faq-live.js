/* ============================================================
   BIKE TRIBU – FAQ MODIFIABLE : affichage
   ------------------------------------------------------------
   Le texte de base est dans faq/index.html (et en|es|de|nl/faq/).
   Les textes reformulés par l'équipe sont dans Supabase
   (table docs, col = "faq", id = "langue:question", ex. "fr:essai-2")
   et REMPLACENT le texte de base. Sans réseau, le texte de base s'affiche.
   Pour modifier : www.biketribu.com/faq/#modifier (compte équipe).
   ============================================================ */
(function () {
  var URL_ = "https://fvnpfnbpwlsdkcdwzvgv.supabase.co";
  var KEY = "sb_publishable_RUBORwIwP7m1GAHYtkDoXw_OygRY_Yu";
  var lang = (document.documentElement.lang || "fr").slice(0, 2).toLowerCase();

  // Seuls le gras, les liens sûrs et les retours à la ligne sont conservés.
  function clean(html) {
    var doc = new DOMParser().parseFromString("<body>" + (html || "") + "</body>", "text/html");
    var out = document.createElement("div");
    function walk(from, to) {
      from.childNodes.forEach(function (n) {
        if (n.nodeType === 3) { to.appendChild(document.createTextNode(n.data.replace(/\s*\n\s*/g, " "))); return; }
        if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT|SVG|MATH)$/i.test(n.nodeName)) return;
        var el = to, name = n.nodeName;
        if (name === "BR") { to.appendChild(document.createElement("br")); return; }
        if (/^(P|DIV|LI)$/.test(name) && to.childNodes.length && to.lastChild.nodeName !== "BR") to.appendChild(document.createElement("br"));
        if (name === "STRONG" || name === "B") el = to.appendChild(document.createElement("strong"));
        if (name === "A" && okUrl(n.getAttribute("href"))) {
          el = to.appendChild(document.createElement("a"));
          el.setAttribute("href", n.getAttribute("href").trim());
        }
        walk(n, el);
      });
    }
    walk(doc.body, out);
    while (out.lastChild && (out.lastChild.nodeName === "BR" || (out.lastChild.nodeType === 3 && !out.lastChild.data.trim()))) out.removeChild(out.lastChild);
    return out.innerHTML.trim();
  }
  function okUrl(u) { return /^(https:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test((u || "").trim()); }

  function read(root) {
    var o = {};
    root.querySelectorAll(".faq-q[data-q]").forEach(function (d) {
      o[d.dataset.q] = { q: d.querySelector("summary").textContent.trim(), a: clean(d.querySelector(".faq-a").innerHTML) };
    });
    return o;
  }
  function show(id, t) {
    var d = document.querySelector('.faq-q[data-q="' + id + '"]');
    if (!d) return;
    (d.querySelector(".faq-t") || d.querySelector("summary")).textContent = t.q;
    d.querySelector(".faq-a").innerHTML = "<p>" + clean(t.a) + "</p>";
  }
  function plain(n) { var c = n.cloneNode(true); c.querySelectorAll("br").forEach(function (b) { b.replaceWith(" "); }); return c.textContent.replace(/\s+/g, " ").trim(); }
  // Données lues par Google : à garder identiques au texte affiché.
  function seo() {
    var s = document.querySelector('script[type="application/ld+json"]');
    if (!s) return;
    var j = JSON.parse(s.textContent);
    j.mainEntity = Array.prototype.map.call(document.querySelectorAll(".faq-q[data-q]"), function (d) {
      return { "@type": "Question", name: (d.querySelector(".faq-t") || d.querySelector("summary")).textContent.trim(),
        acceptedAnswer: { "@type": "Answer", text: plain(d.querySelector(".faq-a")) } };
    });
    s.textContent = JSON.stringify(j);
  }

  var base = read(document);
  var F = window.btFaq = { url: URL_, key: KEY, lang: lang, base: base, clean: clean, okUrl: okUrl, read: read, show: show, seo: seo };

  F.ready = fetch(URL_ + "/rest/v1/docs?col=eq.faq&id=like." + lang + ":*&select=id,data", { headers: { apikey: KEY }, cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (rows) {
      rows.forEach(function (r) {
        var id = r.id.slice(3);
        if (base[id] && r.data && r.data.q && r.data.a) show(id, r.data);
      });
      if (rows.length) seo();
    })
    .catch(function () {});

  // L'éditeur n'est chargé que pour l'équipe : adresse #modifier, ou compte équipe déjà connecté sur cet appareil.
  function team() {
    try { var s = JSON.parse(localStorage.getItem("bt-app-auth")); return !!(s && s.user && !s.user.is_anonymous && s.user.email); } catch (e) { return false; }
  }
  var loaded = false;
  function editor() {
    if (loaded || !(location.hash === "#modifier" || team())) return;
    loaded = true;
    var s = document.createElement("script"); s.src = "/faq-edit.js"; document.body.appendChild(s);
  }
  editor();
  window.addEventListener("hashchange", editor);
})();
