/* ============================================================
   BIKE TRIBU – PAGE PROVISOIRE D'OUVERTURE
   ------------------------------------------------------------
   POUR OUVRIR LE SITE AU PUBLIC :
   remplacer  ACTIVE = true  par  ACTIVE = false  (ligne ci-dessous)
   puis enregistrer (Commit). C'est tout : plus aucune page
   provisoire, plus de code, le site est ouvert à tous.
   ------------------------------------------------------------
   POUR CHANGER / AJOUTER UN CODE : demander à Claude (le code en clair n'est jamais publié ici)
   ============================================================ */
(function () {
  // Anti-clickjacking (audit sécurité 21/12/2026) : le site et l'appli refusent d'être affichés dans le cadre d'un autre site
  if (window.top !== window.self) {
    try { window.top.location.replace(window.location.href); }
    catch (e) { document.documentElement.style.display = "none"; }
  }
})();
(function () {
  var ACTIVE = true;                       // true = page provisoire + code | false = site ouvert à tous
  var HASHES = [                           // empreintes SHA-256 des codes valides (jamais les codes en clair)
    "07a609707a28b93b702b480729c5f5e6a8b671c4b909cbee832318d6f914b3a5"
  ];
  var DAYS = 30;                           // durée de l'accès mémorisé sur l'appareil du testeur
  var KEY = "bt_acces";
  var HOME = "/bientot/";

  function norm(c) { return String(c || "").trim().toUpperCase().replace(/\s+/g, ""); }
  function sha(c) {
    var b = new TextEncoder().encode(norm(c));
    return crypto.subtle.digest("SHA-256", b).then(function (d) {
      return Array.prototype.map.call(new Uint8Array(d), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    });
  }
  function granted() {
    try { var t = +localStorage.getItem(KEY); return !!t && Date.now() - t < DAYS * 864e5; } catch (e) { return false; }
  }
  function grant() { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {} }
  function check(code) {
    return sha(code).then(function (h) { return HASHES.indexOf(h) !== -1; });
  }
  window.btGate = { active: ACTIVE, check: check, grant: grant, granted: granted };

  var onTeaser = location.pathname.indexOf(HOME) === 0;

  if (!ACTIVE) {                           // site ouvert : la page provisoire redirige vers l'accueil
    if (onTeaser) location.replace("/");
    return;
  }
  if (onTeaser) return;                    // la page provisoire reste toujours visible
  if (granted()) return;

  // Page protégée : on masque tout le temps de vérifier
  var st = document.createElement("style");
  st.id = "bt-gate-hide";
  st.textContent = "html{visibility:hidden!important}";
  document.documentElement.appendChild(st);
  var m = document.createElement("meta"); m.name = "robots"; m.content = "noindex,nofollow";
  document.head && document.head.appendChild(m);

  function deny() {
    var u = new URLSearchParams(location.search); u.delete("acces"); var us = u.toString();
    var next = location.pathname + (us ? "?" + us : "") + location.hash;
    location.replace(HOME + "?next=" + encodeURIComponent(next));
  }
  // Lien direct pour un testeur :  https://www.biketribu.com/?acces=LECODE
  var q = new URLSearchParams(location.search), c = q.get("acces");
  if (c) {
    check(c).then(function (ok) {
      if (!ok) return deny();
      grant(); q.delete("acces");
      var s = q.toString();
      history.replaceState(null, "", location.pathname + (s ? "?" + s : "") + location.hash);
      st.remove();
    }).catch(deny);
  } else { deny(); }
})();
