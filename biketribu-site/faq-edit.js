/* ============================================================
   BIKE TRIBU – FAQ MODIFIABLE : éditeur de l'équipe
   Chargé par faq-live.js. Les droits sont contrôlés par Supabase
   (is_admin, double authentification comprise), pas par ce fichier.
   ============================================================ */
(function () {
  var F = window.btFaq, LANGS = ["fr", "en", "es", "de", "nl"], sb, rows = {}, fr = {}, open = null, bar;
  var NOMS = { fr: "Français", en: "Anglais", es: "Espagnol", de: "Allemand", nl: "Néerlandais" };

  var css = document.createElement("style");
  css.textContent =
    "body.fe-on{padding-bottom:120px}body.fe-on #bt-wa{display:none!important}" +
    ".fe-btn{font:600 14px 'DM Sans',system-ui,sans-serif;border:1.5px solid #2F4668;background:#fff;color:#2F4668;border-radius:999px;padding:9px 16px;cursor:pointer;text-decoration:none;display:inline-block}" +
    ".fe-btn.main{background:#2F4668;color:#fff}.fe-btn[disabled]{opacity:.5;cursor:default}" +
    ".fe-btn:focus-visible,.fe-in:focus-visible{outline:3px solid #FFCEA6;outline-offset:2px}" +
    ".fe-bar{position:fixed;left:0;right:0;bottom:0;z-index:60;background:#2F4668;color:#E6F2FE;padding:12px 20px;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:center;font-size:14.5px}" +
    ".fe-bar a.on{background:#FFCEA6;border-color:#FFCEA6}.fe-start{position:fixed;left:50%;transform:translateX(-50%);bottom:20px;z-index:60;box-shadow:0 4px 14px rgba(38,51,74,.3)}" +
    "body.fe-on .faq-q summary{padding-right:150px}.fe-edit{position:absolute;right:54px;top:50%;transform:translateY(-50%);padding:6px 13px;font-size:13px}" +
    ".fe-tag{display:inline-block;margin-left:8px;font:600 12px 'DM Sans',sans-serif;background:#FFCEA6;color:#2F4668;border-radius:999px;padding:2px 9px;vertical-align:middle}.fe-tag.todo{background:#B3261E;color:#fff}" +
    ".fe-form{background:#fff;border:2px solid #2F4668;border-radius:18px;padding:20px;display:flex;flex-direction:column;gap:12px}" +
    ".fe-form label{font-weight:700;font-size:14px;color:#2F4668}.fe-in{width:100%;box-sizing:border-box;border:1.5px solid #9DB2CC;border-radius:12px;padding:12px 14px;font:16px/1.55 'DM Sans',system-ui,sans-serif;color:#26334A;background:#fff}" +
    "div.fe-in{min-height:110px}.fe-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.fe-ref{background:#E6F2FE;border-radius:12px;padding:12px 14px;font-size:15px;line-height:1.5}" +
    ".fe-msg{font-size:14.5px;line-height:1.45}.fe-msg.err{color:#B3261E;font-weight:600}.fe-dlg{border:0;border-radius:22px;padding:26px;width:min(400px,88vw);box-sizing:border-box;color:#26334A}.fe-dlg::backdrop{background:rgba(38,51,74,.55)}.fe-dlg form{display:flex;flex-direction:column;gap:12px}.fe-dlg h2{font-size:22px}" +
    "@media (max-width:640px){body.fe-on .faq-q summary{padding:14px 52px 52px 18px}.fe-edit{right:auto;left:18px;top:auto;bottom:12px;transform:none}.fe-bar{padding:10px 12px;flex-wrap:nowrap;justify-content:flex-start;overflow-x:auto}.fe-bar>*{flex:0 0 auto}.fe-bar .fe-btn{padding:7px 11px;font-size:13px}body.fe-on{padding-bottom:90px}}";
  document.head.appendChild(css);

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === "text") e.textContent = attrs[k]; else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function btn(text, fn, cls) { return el("button", { type: "button", class: "fe-btn " + (cls || ""), text: text, onclick: fn }); }
  function lib() {
    if (window.supabase) return Promise.resolve();
    return new Promise(function (ok, ko) {
      var s = el("script", { src: "/app/vendor/supabase-2.120.0.js" }); s.onload = ok; s.onerror = function () { ko(new Error("chargement")); }; document.head.appendChild(s);
    });
  }
  function client() {
    return lib().then(function () {
      // Même session que l'espace équipe de l'appli (bt-app-auth) : une seule connexion pour les deux.
      if (!sb) sb = window.supabase.createClient(F.url, F.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "bt-app-auth", lock: async function (n, t, fn) { return await fn(); } } });
      return sb;
    });
  }
  async function isAdmin() { var r = await sb.rpc("is_admin"); if (r.error) throw r.error; return r.data === true; }

  /* ---------- connexion ---------- */
  // Étape restante après la connexion : double authentification ("code"), puis code d'accès équipe ("team", 30 jours par compte).
  async function missing() {
    var lv = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (lv.data && lv.data.nextLevel === "aal2" && lv.data.currentLevel !== "aal2") return "code";
    var t = await sb.rpc("team_status"); if (t.error) throw t.error;
    return t.data === "locked" || t.data === "blocked" ? "team" : "";
  }
  var TITRE = { pass: "Modifier la FAQ", code: "Code de vérification", team: "Code d'accès équipe" };
  var AIDE = {
    pass: "Connectez-vous avec votre compte équipe, le même que dans l'application.",
    code: "Saisissez le code à 6 chiffres de votre application d'authentification.",
    team: "Saisissez le code d'accès de l'espace équipe Bike Tribu. Il est demandé une fois tous les 30 jours."
  };
  async function login() {
    var s = (await sb.auth.getSession()).data.session;
    if (s && !s.user.is_anonymous) {
      if (await isAdmin()) return true;
      var step = await missing();
      if (step) return dialog(step);
    }
    return dialog("pass");
  }
  function dialog(step) {
    return new Promise(function (done) {
      var d = el("dialog", { class: "fe-dlg", "aria-label": "Connexion équipe" }), result = false;
      function draw(step) {
        d.textContent = "";
        var msg = el("div", { class: "fe-msg err", role: "alert" }), go = el("button", { class: "fe-btn main", text: step === "pass" ? "Se connecter" : "Valider" });
        var a = step === "pass" ? el("input", { class: "fe-in", id: "fe-mail", type: "email", autocomplete: "username", required: "" }) : el("input", step === "code" ? { class: "fe-in", id: "fe-code", inputmode: "numeric", autocomplete: "one-time-code", required: "" } : { class: "fe-in", id: "fe-team", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", required: "" });
        var p = step === "pass" ? el("input", { class: "fe-in", id: "fe-pass", type: "password", autocomplete: "current-password", required: "" }) : null;
        d.appendChild(el("form", { onsubmit: async function (ev) {
          ev.preventDefault(); go.disabled = true; msg.textContent = "";
          try {
            if (step === "pass") {
              var r = await sb.auth.signInWithPassword({ email: a.value.trim(), password: p.value });
              if (r.error) { msg.textContent = "Connexion refusée : vérifiez l'e-mail et le mot de passe."; return; }
            } else if (step === "team") {
              var u = await sb.rpc("team_unlock", { code: a.value.trim().toUpperCase() });
              if (u.error) throw u.error;
              if (u.data === "blocked") { msg.textContent = "Trop d'essais : réessayez dans 15 minutes."; return; }
              if (u.data === "locked") { msg.textContent = "Code incorrect."; return; }
            } else {
              var f = await sb.auth.mfa.listFactors(), fac = f.data && f.data.totp && f.data.totp[0];
              var c = fac ? await sb.auth.mfa.challengeAndVerify({ factorId: fac.id, code: a.value.replace(/\s/g, "") }) : { error: true };
              if (c.error) { msg.textContent = "Code refusé, essayez le code suivant."; return; }
            }
            var rest = await missing();
            if (rest) return draw(rest);
            if (!(await isAdmin())) { msg.textContent = "Ce compte n'a pas les droits de l'équipe."; return; }
            result = true; d.close();
          } catch (e) { msg.textContent = "Connexion impossible pour le moment. Vérifiez votre réseau et réessayez."; }
          finally { go.disabled = false; }
        } }, [
          el("h2", { text: TITRE[step] }),
          el("div", { class: "fe-msg", text: AIDE[step] }),
          el("label", { for: a.id, text: step === "pass" ? "E-mail" : "Code" }), a,
          p && el("label", { for: "fe-pass", text: "Mot de passe" }), p, msg,
          el("div", { class: "fe-row" }, [go, btn("Annuler", function () { d.close(); })])
        ]));
        a.focus();
      }
      d.addEventListener("close", function () { d.remove(); done(result); });
      document.body.appendChild(d); d.showModal(); draw(step);
    });
  }

  /* ---------- état des textes ---------- */
  async function load() {
    var r = await sb.from("docs").select("id,data,updated_at").eq("col", "faq");
    if (r.error) throw r.error;
    rows = {}; r.data.forEach(function (x) { rows[x.id] = x; });
  }
  function same(a, b) { return a.q === b.q && F.clean(a.a) === F.clean(b.a); }
  function text(id) { var r = rows[F.lang + ":" + id]; return r ? r.data : F.base[id]; }
  function french(id) { var r = rows["fr:" + id]; return r ? r.data : fr[id]; }
  // Traduction à revoir : le français a été modifié après la dernière validation de cette langue.
  function stale(lang, id) {
    var f = rows["fr:" + id], t = rows[lang + ":" + id];
    if (lang === "fr" || !f) return false;
    if (t) return Date.parse(t.updated_at) < Date.parse(f.updated_at);
    return !fr[id] || !same(f.data, fr[id]);
  }
  function count(lang) { return Object.keys(F.base).filter(function (id) { return stale(lang, id); }).length; }

  /* ---------- mode modification ---------- */
  function paint() {
    document.querySelectorAll(".faq-q[data-q]").forEach(function (d) {
      var id = d.dataset.q, s = d.querySelector("summary"), t = text(id), r = rows[F.lang + ":" + id];
      s.textContent = "";
      s.appendChild(el("span", { class: "faq-t", text: t.q }));
      F.show(id, t);
      if (stale(F.lang, id)) s.appendChild(el("span", { class: "fe-tag todo", text: "Traduction à revoir" }));
      else if (r && !same(r.data, F.base[id])) s.appendChild(el("span", { class: "fe-tag", text: "Modifiée" }));
      s.appendChild(btn("Modifier", function (ev) { ev.preventDefault(); ev.stopPropagation(); form(d); }, "fe-edit"));
    });
    bar.textContent = "";
    bar.appendChild(el("strong", { text: "Mode modification" }));
    LANGS.forEach(function (l) {
      var n = count(l);
      bar.appendChild(el("a", { class: "fe-btn" + (l === F.lang ? " on" : ""), href: (l === "fr" ? "" : "/" + l) + "/faq/#modifier", text: NOMS[l] + (n ? " (" + n + " à revoir)" : "") }));
    });
    bar.appendChild(btn("Quitter", quit));
    F.seo();
  }
  function dirty() { return open && open.dirty(); }
  function quit() {
    if (dirty()) return open.warn("Enregistrez ou annulez d'abord cette modification.");
    location.href = location.pathname;
  }

  function form(d) {
    if (dirty()) return open.warn("Enregistrez ou annulez d'abord cette modification.");
    if (open) open.close();
    var id = d.dataset.q, key = F.lang + ":" + id, t = text(id), seen = rows[key] && rows[key].updated_at;
    var q = el("textarea", { class: "fe-in", id: "fe-q", rows: "2", maxlength: "300" }); q.value = t.q;
    var a = el("div", { class: "fe-in", id: "fe-a", contenteditable: "true", role: "textbox", "aria-multiline": "true", "aria-label": "Réponse" }); a.innerHTML = F.clean(t.a);
    var msg = el("div", { class: "fe-msg", role: "status" }), linkRow = el("div", { class: "fe-row", hidden: "" }), range = null;
    function say(m, err) { msg.textContent = m; msg.className = "fe-msg" + (err ? " err" : ""); }
    a.addEventListener("paste", function (ev) { ev.preventDefault(); document.execCommand("insertText", false, ev.clipboardData.getData("text/plain")); });
    a.addEventListener("drop", function (ev) { ev.preventDefault(); });
    var start = { q: t.q, a: F.clean(t.a) };
    function val() { return { q: q.value.replace(/\s+/g, " ").trim(), a: F.clean(a.innerHTML) }; }

    var url = el("input", { class: "fe-in", style: "flex:1 1 220px;width:auto", "aria-label": "Adresse du lien", placeholder: "https://… ou /location-longue/" });
    linkRow.style.display = "none";
    linkRow.appendChild(url);
    linkRow.appendChild(btn("Ajouter le lien", function () {
      if (!F.okUrl(url.value)) return say("L'adresse doit commencer par https://, /, mailto: ou tel:", true);
      a.focus(); var s = getSelection(); s.removeAllRanges(); s.addRange(range);
      document.execCommand("createLink", false, url.value.trim()); linkRow.style.display = "none"; url.value = ""; say("");
    }));
    function tool(label, fn) { var b = btn(label, fn); b.addEventListener("mousedown", function (e) { e.preventDefault(); }); return b; }
    var tools = el("div", { class: "fe-row" }, [
      tool("Gras", function () { a.focus(); document.execCommand("bold"); }),
      tool("Lien", function () {
        var s = getSelection();
        if (!s.rangeCount || s.isCollapsed || !a.contains(s.anchorNode) || !a.contains(s.focusNode)) return say("Sélectionnez d'abord les mots à transformer en lien.", true);
        range = s.getRangeAt(0).cloneRange(); say(""); linkRow.style.display = "flex"; url.focus();
      }),
      tool("Retirer le lien", function () { a.focus(); document.execCommand("unlink"); })
    ]);

    async function store(v, remove) {
      box.querySelectorAll("button").forEach(function (b) { b.disabled = true; }); say("Enregistrement…");
      try {
        await load();
        var now = rows[key] && rows[key].updated_at;
        if (now !== seen) { seen = now; return say("Quelqu'un vient de modifier cette question : « " + text(id).q + " ». Cliquez de nouveau pour remplacer sa version par la vôtre.", true); }
        var r = remove ? await sb.from("docs").delete().eq("col", "faq").eq("id", key).select("id")
                       : await sb.from("docs").upsert({ col: "faq", id: key, data: v, owner: null }, { onConflict: "col,id" }).select("id");
        if (r.error) throw r.error;
        if (!r.data.length) throw { code: "42501" };
        await load(); close(); paint(); d.open = true;
        toast(F.lang === "fr" && LANGS.some(function (l) { return stale(l, id); }) ? "C'est en ligne. Les autres langues gardent leur ancien texte : elles sont marquées « à revoir » en bas." : "C'est en ligne.");
      } catch (e) {
        say(e && (e.code === "42501" || e.code === "PGRST301") ? "Enregistrement refusé : votre connexion a expiré. Copiez votre texte puis rechargez la page." : "Enregistrement impossible, rien n'a été perdu. Vérifiez votre réseau et réessayez.", true);
      } finally { box.querySelectorAll("button").forEach(function (b) { b.disabled = false; }); }
    }
    function save() {
      var v = val();
      if (!v.q || !a.textContent.trim()) return say("La question et la réponse doivent être remplies.", true);
      if (same(v, start) && !stale(F.lang, id)) return close();
      store(v);
    }
    function revert() {
      // Si des traductions ont suivi, on garde une ligne datée pour qu'elles repassent « à revoir ».
      var followed = F.lang === "fr" && LANGS.some(function (l) { return l !== "fr" && rows[l + ":" + id]; });
      if (followed || stale(F.lang, id)) store(F.base[id]); else store(null, true);
    }
    var ref = null;
    if (F.lang !== "fr" && french(id)) {
      ref = el("div", { class: "fe-ref" }, [el("strong", { text: "Texte français : " + french(id).q }), el("div")]);
      ref.lastChild.innerHTML = F.clean(french(id).a);
    }
    var box = el("div", { class: "fe-form" }, [
      ref, el("label", { for: "fe-q", text: "Question" }), q, el("label", { text: "Réponse" }), a, tools, linkRow, msg,
      el("div", { class: "fe-row" }, [
        btn(stale(F.lang, id) ? "Enregistrer et valider la traduction" : "Enregistrer et mettre en ligne", save, "main"), btn("Annuler", function () { close(); }),
        rows[key] && !same(rows[key].data, F.base[id]) ? btn("Revenir au texte d'origine", revert) : null
      ])
    ]);
    function close() { box.remove(); d.style.display = ""; open = null; }
    d.style.display = "none"; d.after(box); q.focus();
    open = { close: close, dirty: function () { return !same(val(), start); }, warn: function (m) { say(m, true); box.scrollIntoView({ block: "center" }); } };
  }

  function toast(m) {
    var t = el("div", { class: "fe-btn main fe-start", role: "status", style: "bottom:130px;cursor:default;max-width:86vw;background:#1E6B45;border-color:#1E6B45", text: m });
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 7000);
  }

  var busy = false, active = false;
  async function begin() {
    if (busy || active) return; busy = true;
    try {
      await client();
      if (!(await login())) return;
      await F.ready;
      fr = F.lang === "fr" ? F.base : F.read(new DOMParser().parseFromString(await (await fetch("/faq/", { cache: "no-store" })).text(), "text/html"));
      await load();
      active = true;
      document.body.classList.add("fe-on");
      if (startBtn) startBtn.remove();
      document.body.appendChild(bar = el("div", { class: "fe-bar" }));
      paint();
    } catch (e) { console.warn("faq", e); toast("La FAQ ne peut pas être modifiée pour le moment. Réessayez dans un instant."); }
    finally { busy = false; }
  }
  window.addEventListener("beforeunload", function (e) { if (dirty()) e.preventDefault(); });
  window.addEventListener("hashchange", function () { if (location.hash === "#modifier") begin(); });

  var startBtn = btn("Modifier la FAQ", begin, "main fe-start");
  document.body.appendChild(startBtn);
  if (location.hash === "#modifier") begin();
})();
