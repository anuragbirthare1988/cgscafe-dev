/*!
 * /admin/nav.js — CGS common navigation bar (dark, minimal)
 * ---------------------------------------------------------------------------
 * One file renders the header navigation on every admin page, and on the
 * public /menu/ page ONLY for a signed-in staff member.
 *
 * To add / rename / re-order a link, edit CGS_NAV_ITEMS below. Nothing else.
 *
 * Usage on a page:   <script src="/admin/nav.js" defer></script>
 *
 * - Items with `perm` show only if the staff member has that permission
 *   (window.hasPermission from /admin/rbac.js, which this script loads itself
 *   if the page has not). Visibility is cosmetic; page guards are unchanged.
 * - The last known menu is cached so the bar paints instantly on the next page,
 *   then is verified against the live session in the background.
 * - Sign Out delegates to what the page already does:
 *   handleSignOutRequest() -> #btnPosLogout / #btnLogout click -> logout().
 */
(function () {
  "use strict";

  if (window.__cgsNavLoaded) return;
  window.__cgsNavLoaded = true;

  /* ------------------------------------------------------------------------
   * 1. MENU DEFINITION (single source of truth)
   * ---------------------------------------------------------------------- */
  var CGS_NAV_ITEMS = [
    { key: "pos", label: "POS", href: "/admin/pos.html", perm: "pos_access" },
    {
      key: "menu-group",
      label: "Menu",
      items: [
        { key: "menu-view", label: "Live Menu", desc: "View & print the current menu", href: "/menu/" },
        { key: "menu-edit", label: "Menu Editor", desc: "Sections, items & print layout", href: "/menu/edit/", perm: "menu_cost_access" },
        { key: "menu-cogs", label: "COGS", desc: "Costs, recipes & margins", href: "/menu/cogs.html", perm: "menu_cost_access" }
      ]
    },
    { key: "reports", label: "Reports and Analytics", href: "/admin/reports.html", perm: "view_analytics" },
    {
      key: "admin-group",
      label: "Administration",
      items: [
        { key: "admin-home", label: "Application Administration", desc: "Modules & overview", href: "/admin/" },
        { key: "admin-users", label: "User Access", desc: "Staff, roles & permissions", href: "/admin/users.html", perm: "manage_users" },
        { key: "admin-settings", label: "Site Settings", desc: "Address, timings & contact", href: "/admin/settings.html", perm: "edit_billing_rules" }
      ]
    }
  ];

  var CGS_NAV_ACCOUNT = [
    { key: "account", label: "Update Account", desc: "Password & sign-in", href: "/admin/account-setup.html" }
  ];

  var BRAND = { href: "/admin/", title: "Application Administration", logo: "/images/cgs-logo.webp", name: "CGS" };
  var LOGIN_URL = "/authorization/login.html";
  var BAR_ID = "cgs-common-admin-bar";
  var STYLE_ID = "cgs-common-admin-bar-style";
  var CACHE_KEY = "cgs-nav-cache-v1";

  /* ------------------------------------------------------------------------
   * 2. HELPERS
   * ---------------------------------------------------------------------- */
  function normPath(p) {
    p = String(p || "").split("?")[0].split("#")[0];
    p = p.replace(/\/index\.html$/i, "/").replace(/\.html$/i, "").replace(/\/+$/, "");
    return p === "" ? "/" : p;
  }
  var CURRENT = normPath(window.location.pathname);
  var IS_PUBLIC_PAGE = CURRENT === "/menu";
  var IS_ACCOUNT_SETUP = CURRENT === "/admin/account-setup";
  function isCurrent(href) { return normPath(href) === CURRENT; }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function getClient() {
    if (window.supabaseClient) return window.supabaseClient;
    try {
      /* eslint-disable-next-line no-undef */
      if (typeof supabaseClient !== "undefined") return supabaseClient;
    } catch (_) {}
    return null;
  }

  function waitForClient(timeoutMs) {
    return new Promise(function (resolve) {
      var started = Date.now();
      (function poll() {
        var c = getClient();
        if (c && c.auth) return resolve(c);
        if (Date.now() - started > timeoutMs) return resolve(null);
        setTimeout(poll, 50);
      })();
    });
  }

  function loadScriptOnce(src, readyCheck) {
    return new Promise(function (resolve) {
      if (readyCheck()) return resolve(true);
      var s = document.createElement("script");
      s.src = src;
      s.onload = function () { resolve(readyCheck()); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
  }

  function can(perm, profile) {
    if (!perm) return true;
    if (typeof window.hasPermission === "function") {
      try { return Boolean(window.hasPermission(perm, profile)); } catch (_) { return false; }
    }
    return false;
  }

  function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); } catch (_) { return null; }
  }
  function writeCache(obj) {
    try {
      if (obj) localStorage.setItem(CACHE_KEY, JSON.stringify(obj));
      else localStorage.removeItem(CACHE_KEY);
    } catch (_) {}
  }

  /* ------------------------------------------------------------------------
   * 3. STYLES — dark, minimal; bordered controls, Oswald caps
   * ---------------------------------------------------------------------- */
  var B = "#" + BAR_ID;
  var CSS = [
    B + "{--n-bg:#1d1613;--n-fill:#2a221e;--n-hover:#372d28;--n-line:#4a3d35;--n-line2:#5f4f44;--n-ink:#f6efe6;--n-soft:#d2c5b4;--n-mute:#aa9b8b;--n-gold:#dcbf92;--n-gold-d:#c9a56a;--n-danger:#ff8a80;",
    "position:sticky;top:0;z-index:10001;width:100%;box-sizing:border-box;background:var(--n-bg);color:var(--n-ink);border-bottom:1px solid var(--n-line);box-shadow:0 1px 0 rgba(220,191,146,.08),0 10px 30px rgba(0,0,0,.35);",
    "font-family:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;font-size:14px;line-height:1.2;-webkit-font-smoothing:antialiased;}",
    B + " *{box-sizing:border-box;}",
    "body.admin-auth-pending " + B + "{visibility:hidden;}",
    B + " ul{list-style:none;margin:0;padding:0;}",
    B + " a{text-decoration:none;}",
    B + " .cgsnav__inner{max-width:1560px;margin:0 auto;padding:0 24px;min-height:64px;display:flex;align-items:center;gap:22px;}",
    /* brand */
    B + " .cgsnav__brand{display:flex;align-items:center;gap:12px;color:var(--n-ink);flex-shrink:0;}",
    B + " .cgsnav__logo{width:36px;height:36px;border-radius:8px;object-fit:cover;display:block;background:#2a221e;box-shadow:0 0 0 1px var(--n-line2);}",
    B + " .cgsnav__name{font-family:'Oswald','Arial Narrow',sans-serif;font-weight:500;font-size:19px;letter-spacing:4px;text-transform:uppercase;color:var(--n-ink);padding-right:22px;border-right:1px solid var(--n-line);}",
    /* layout */
    B + " .cgsnav__menu{display:flex;align-items:center;flex:1;min-width:0;gap:10px;}",
    B + " .cgsnav__list{display:flex;align-items:center;gap:10px;}",
    B + " .cgsnav__spacer{flex:1;}",
    B + " .cgsnav__item{position:relative;}",
    /* top-level controls: bordered, filled, like the reference */
    B + " .cgsnav__link{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 18px;margin:0;border:1px solid var(--n-line);border-radius:6px;background:var(--n-fill);color:var(--n-soft);font-family:'Oswald','Arial Narrow',sans-serif;font-weight:400;font-size:13px;letter-spacing:1.6px;text-transform:uppercase;white-space:nowrap;cursor:pointer;position:relative;transition:color .18s ease,border-color .18s ease,background-color .18s ease;}",
    B + " .cgsnav__link:hover,.cgsnav__item.is-open>.cgsnav__link{color:var(--n-ink);border-color:var(--n-line2);background:var(--n-hover);}",
    B + " .cgsnav__link:focus-visible{outline:2px solid var(--n-gold);outline-offset:2px;}",
    B + " .cgsnav__link.is-current,.cgsnav__item.is-active>.cgsnav__link{color:var(--n-gold);border-color:var(--n-line2);background:var(--n-hover);}",
    B + " .cgsnav__link.is-current::after,.cgsnav__item.is-active>.cgsnav__link::after{content:'';position:absolute;left:18px;right:18px;bottom:-1px;height:2px;border-radius:2px;background:var(--n-gold-d);}",
    B + " .cgsnav__caret{width:6px;height:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:translateY(-2px) rotate(45deg);transition:transform .2s ease;opacity:.75;}",
    B + " .cgsnav__item.is-open>.cgsnav__link .cgsnav__caret{transform:translateY(1px) rotate(225deg);}",
    /* dropdown */
    B + " .cgsnav__drop{position:absolute;top:calc(100% + 10px);left:0;min-width:292px;padding:8px;background:var(--n-fill);border:1px solid var(--n-line2);border-radius:10px;box-shadow:0 22px 48px rgba(0,0,0,.6);opacity:0;visibility:hidden;transform:translateY(-6px);pointer-events:none;transition:opacity .16s ease,transform .16s ease,visibility 0s linear .16s;z-index:3;}",
    B + " .cgsnav__drop::before{content:'';position:absolute;left:0;right:0;top:-12px;height:12px;}",
    B + " .cgsnav__item.is-open>.cgsnav__drop{opacity:1;visibility:visible;transform:none;pointer-events:auto;transition-delay:0s;}",
    B + " .cgsnav__item--end .cgsnav__drop{left:auto;right:0;}",
    B + " .cgsnav__sub{display:flex;flex-direction:column;gap:5px;width:100%;padding:11px 14px;border-radius:7px;border-left:2px solid transparent;color:var(--n-ink);background:transparent;border-top:0;border-right:0;border-bottom:0;text-align:left;cursor:pointer;font:inherit;transition:background-color .15s ease,border-color .15s ease;}",
    B + " .cgsnav__sub:hover,.cgsnav__sub:focus-visible{background:var(--n-hover);border-left-color:var(--n-gold-d);outline:none;}",
    B + " .cgsnav__sub-t{font-family:'Oswald','Arial Narrow',sans-serif;font-weight:400;font-size:13px;letter-spacing:1.5px;text-transform:uppercase;color:var(--n-ink);}",
    B + " .cgsnav__sub-d{font-size:11.5px;letter-spacing:.1px;color:var(--n-mute);}",
    B + " .cgsnav__sub.is-current{border-left-color:var(--n-gold);background:rgba(220,191,146,.08);}",
    B + " .cgsnav__sub.is-current .cgsnav__sub-t{color:var(--n-gold);}",
    B + " .cgsnav__sub--danger .cgsnav__sub-t{color:var(--n-danger);}",
    B + " .cgsnav__sub--danger:hover{border-left-color:var(--n-danger);}",
    B + " .cgsnav__rule{height:1px;margin:6px 8px;background:var(--n-line);}",
    B + " .cgsnav__who{padding:10px 14px 12px;display:flex;flex-direction:column;gap:5px;}",
    B + " .cgsnav__who-n{font-size:13px;font-weight:600;color:var(--n-ink);word-break:break-word;}",
    B + " .cgsnav__who-r{font-family:'Oswald','Arial Narrow',sans-serif;font-size:10.5px;letter-spacing:2px;text-transform:uppercase;color:var(--n-gold-d);}",
    B + " .cgsnav__avatar{width:22px;height:22px;border-radius:50%;border:1px solid var(--n-gold-d);color:var(--n-gold);display:inline-flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:600;letter-spacing:0;font-family:'Plus Jakarta Sans',system-ui,sans-serif;}",
    /* hamburger */
    B + " .cgsnav__toggle{display:none;margin-left:auto;appearance:none;-webkit-appearance:none;width:42px;height:40px;border:1px solid var(--n-line);border-radius:6px;background:var(--n-fill);cursor:pointer;padding:0;position:relative;}",
    B + " .cgsnav__toggle span," + B + " .cgsnav__toggle span::before," + B + " .cgsnav__toggle span::after{content:'';position:absolute;left:12px;right:12px;height:1.5px;border-radius:2px;background:var(--n-soft);}",
    B + " .cgsnav__toggle span{top:19px;}",
    B + " .cgsnav__toggle span::before{left:0;right:0;top:-6px;}",
    B + " .cgsnav__toggle span::after{left:0;right:0;top:6px;}",
    B + "[data-state='pending'] .cgsnav__menu," + B + "[data-state='guest'] .cgsnav__menu," + B + "[data-state='pending'] .cgsnav__toggle," + B + "[data-state='guest'] .cgsnav__toggle{display:none;}",
    B + "[data-state='pending'] .cgsnav__name," + B + "[data-state='guest'] .cgsnav__name{border-right:0;}",
    /* mobile */
    "@media (max-width:980px){",
    B + " .cgsnav__inner{flex-wrap:wrap;gap:0 12px;padding:0 16px;min-height:60px;}",
    B + " .cgsnav__name{border-right:0;padding-right:0;}",
    B + " .cgsnav__toggle{display:block;}",
    B + "[data-state='ready'] .cgsnav__menu{display:none;order:3;flex:0 0 100%;flex-direction:column;align-items:stretch;gap:0;padding:6px 0 16px;border-top:1px solid var(--n-line);max-height:calc(100vh - 80px);overflow-y:auto;}",
    B + "[data-state='ready'].is-menu-open .cgsnav__menu{display:flex;animation:cgsnavIn .2s ease;}",
    "@keyframes cgsnavIn{from{opacity:0;transform:translateY(-6px);}to{opacity:1;transform:none;}}",
    B + " .cgsnav__list{flex-direction:column;align-items:stretch;gap:8px;margin-top:10px;}",
    B + " .cgsnav__spacer{display:none;}",
    B + " .cgsnav__link{width:100%;justify-content:flex-start;height:44px;}",
    B + " .cgsnav__link.is-current::after," + B + " .cgsnav__item.is-active>.cgsnav__link::after{display:none;}",
    B + " .cgsnav__item--group>.cgsnav__link{background:transparent;border-color:transparent;height:30px;padding:0 4px;color:var(--n-gold-d);font-size:11px;letter-spacing:2.4px;cursor:default;}",
    B + " .cgsnav__item--group>.cgsnav__link:hover{background:transparent;border-color:transparent;color:var(--n-gold-d);}",
    B + " .cgsnav__item--group>.cgsnav__link .cgsnav__caret{display:none;}",
    B + " .cgsnav__drop{position:static;min-width:0;opacity:1;visibility:visible;transform:none;pointer-events:auto;box-shadow:none;background:transparent;border:0;border-left:1px solid var(--n-line);border-radius:0;padding:0 0 0 6px;margin-left:6px;}",
    B + " .cgsnav__drop::before{display:none;}",
    B + " .cgsnav__sub-d{display:none;}",
    B + " .cgsnav__sub{padding:12px 14px;}",
    "}",
    "@media print{" + B + "{display:none!important;}}",
    "@media (prefers-reduced-motion:reduce){" + B + " *{transition:none!important;animation:none!important;}}"
  ].join("\n");

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    if (!document.querySelector('link[href*="fonts.googleapis.com"][href*="Oswald"]')) {
      var lk = document.createElement("link");
      lk.rel = "stylesheet";
      lk.href = "https://fonts.googleapis.com/css2?family=Oswald:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap";
      document.head.appendChild(lk);
    }
    var st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  /* ------------------------------------------------------------------------
   * 4. RENDER
   * ---------------------------------------------------------------------- */
  var bar = null;
  /* allowed: Set of item keys the person may see; name/role for the account menu */
  var state = { session: null, profile: null, allowed: null, name: "", role: "", fromCache: false };
  var lastSig = "";

  function ensureBar() {
    if (bar && document.body.contains(bar)) return bar;
    injectStyle();
    bar = document.createElement("div"); /* div, not <header>: some pages style the bare header tag */
    bar.id = BAR_ID;
    bar.setAttribute("role", "banner");
    bar.setAttribute("data-state", "pending");
    document.body.insertBefore(bar, document.body.firstChild);
    bar.innerHTML = brandHtml();
    bindLogo();
    syncHeightVar();
    return bar;
  }

  function removeBar() {
    if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
    bar = null;
    lastSig = "";
    setHeightVar(0);
  }

  function brandLink() {
    return (
      '<a class="cgsnav__brand" href="' + esc(BRAND.href) + '" title="' + esc(BRAND.title) + '">' +
        '<img class="cgsnav__logo" src="' + esc(BRAND.logo) + '" alt="" width="36" height="36">' +
        '<span class="cgsnav__name">' + esc(BRAND.name) + "</span>" +
      "</a>"
    );
  }
  function brandHtml() { return '<div class="cgsnav__inner">' + brandLink() + "</div>"; }

  function bindLogo() {
    if (!bar) return;
    var img = bar.querySelector(".cgsnav__logo");
    if (img) img.addEventListener("error", function () { img.style.display = "none"; });
  }

  function subHtml(c, extraClass) {
    var cur = isCurrent(c.href);
    return '<a class="cgsnav__sub' + (cur ? " is-current" : "") + (extraClass || "") + '" href="' + esc(c.href) + '"' +
      (cur ? ' aria-current="page"' : "") + ' data-nav-key="' + esc(c.key) + '">' +
      '<span class="cgsnav__sub-t">' + esc(c.label) + "</span>" +
      (c.desc ? '<span class="cgsnav__sub-d">' + esc(c.desc) + "</span>" : "") + "</a>";
  }

  function isAllowed(it) {
    if (!it.perm) return true;
    return state.allowed ? state.allowed.has(it.key) : false;
  }

  function visibleItems() {
    var out = [];
    CGS_NAV_ITEMS.forEach(function (it) {
      if (it.items) {
        var kids = it.items.filter(isAllowed);
        if (kids.length) out.push({ key: it.key, label: it.label, items: kids });
      } else if (isAllowed(it)) {
        out.push(it);
      }
    });
    return out;
  }

  function groupHtml(g, isEnd, id, labelHtml) {
    var active = g.items.some(function (c) { return isCurrent(c.href); });
    return (
      '<li class="cgsnav__item cgsnav__item--group' + (isEnd ? " cgsnav__item--end" : "") + (active ? " is-active" : "") + '">' +
        '<button type="button" class="cgsnav__link" aria-haspopup="true" aria-expanded="false" aria-controls="' + id + '">' +
          (labelHtml || esc(g.label)) + '<span class="cgsnav__caret" aria-hidden="true"></span></button>' +
        '<div class="cgsnav__drop" id="' + id + '" role="menu">' + g.body + "</div>" +
      "</li>"
    );
  }

  function renderReady() {
    ensureBar();
    var items = visibleItems();
    var sig = JSON.stringify([items.map(function (i) { return i.key + (i.items ? i.items.map(function (c) { return c.key; }).join(",") : ""); }), state.name, state.role]);
    if (sig === lastSig && bar.getAttribute("data-state") === "ready") return;   /* nothing changed: no repaint */
    lastSig = sig;

    var html = '<div class="cgsnav__inner">' + brandLink();
    html += '<button type="button" class="cgsnav__toggle" aria-label="Menu" aria-expanded="false" aria-controls="cgsnavMenu"><span></span></button>';
    html += '<nav class="cgsnav__menu" id="cgsnavMenu" aria-label="Admin navigation"><ul class="cgsnav__list">';
    items.forEach(function (it, i) {
      if (it.items) {
        html += groupHtml({ label: it.label, items: it.items, body: it.items.map(function (c) { return subHtml(c); }).join("") }, false, "cgsnavDrop" + i);
      } else {
        var cur = isCurrent(it.href);
        html += '<li class="cgsnav__item"><a class="cgsnav__link' + (cur ? " is-current" : "") + '" href="' + esc(it.href) + '"' +
          (cur ? ' aria-current="page"' : "") + ' data-nav-key="' + esc(it.key) + '">' + esc(it.label) + "</a></li>";
      }
    });
    html += '</ul><span class="cgsnav__spacer"></span>';

    var name = state.name || "Signed in";
    var initial = (name.trim().charAt(0) || "?").toUpperCase();
    var acct = {
      label: "Account",
      items: CGS_NAV_ACCOUNT,
      body:
        '<div class="cgsnav__who"><span class="cgsnav__who-n">' + esc(name) + "</span>" +
        (state.role ? '<span class="cgsnav__who-r">' + esc(state.role) + "</span>" : "") + "</div>" +
        '<div class="cgsnav__rule"></div>' +
        CGS_NAV_ACCOUNT.map(function (c) { return subHtml(c); }).join("") +
        '<button type="button" class="cgsnav__sub cgsnav__sub--danger" data-nav-action="signout">' +
          '<span class="cgsnav__sub-t">Sign Out</span><span class="cgsnav__sub-d">End this session</span></button>'
    };
    html += '<ul class="cgsnav__list">' + groupHtml(acct, true, "cgsnavAcct", '<span class="cgsnav__avatar" aria-hidden="true">' + esc(initial) + "</span>Account") + "</ul>";
    html += "</nav></div>";

    bar.innerHTML = html;
    bar.setAttribute("data-state", "ready");
    bar.classList.remove("is-menu-open");
    bindLogo();
    wire();
    syncHeightVar();
  }

  function renderGuest() {
    ensureBar();
    bar.innerHTML = brandHtml();
    bar.setAttribute("data-state", "guest");
    lastSig = "";
    bindLogo();
    syncHeightVar();
  }

  /* ------------------------------------------------------------------------
   * 5. BEHAVIOUR
   * ---------------------------------------------------------------------- */
  function setOpen(li, open) {
    li.classList.toggle("is-open", open);
    var b = li.querySelector(":scope > button");
    if (b) b.setAttribute("aria-expanded", open ? "true" : "false");
  }
  function closeAll(except) {
    if (!bar) return;
    bar.querySelectorAll(".cgsnav__item.is-open").forEach(function (li) { if (li !== except) setOpen(li, false); });
  }
  function hoverCapable() {
    return window.matchMedia && window.matchMedia("(hover:hover) and (min-width:981px)").matches;
  }

  function wire() {
    bar.querySelectorAll(".cgsnav__item--group").forEach(function (li) {
      var btn = li.querySelector(":scope > button");
      var timer = null;

      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var open = hoverCapable() ? true : !li.classList.contains("is-open");
        closeAll(li);
        setOpen(li, open);
      });
      btn.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown") {
          e.preventDefault(); closeAll(li); setOpen(li, true);
          var first = li.querySelector(".cgsnav__sub"); if (first) first.focus();
        }
      });
      li.addEventListener("keydown", function (e) {
        var subs = Array.prototype.slice.call(li.querySelectorAll(".cgsnav__sub"));
        var i = subs.indexOf(document.activeElement);
        if (i < 0) return;
        if (e.key === "ArrowDown") { e.preventDefault(); subs[(i + 1) % subs.length].focus(); }
        if (e.key === "ArrowUp") { e.preventDefault(); subs[(i - 1 + subs.length) % subs.length].focus(); }
        if (e.key === "Escape") { setOpen(li, false); btn.focus(); }
      });

      if (window.PointerEvent) {
        li.addEventListener("pointerenter", function (e) {
          if (e.pointerType !== "mouse" || !hoverCapable()) return;
          clearTimeout(timer); closeAll(li); setOpen(li, true);
        });
        li.addEventListener("pointerleave", function (e) {
          if (e.pointerType !== "mouse" || !hoverCapable()) return;
          timer = setTimeout(function () { setOpen(li, false); }, 150);
        });
      }
    });

    var toggle = bar.querySelector(".cgsnav__toggle");
    if (toggle) {
      toggle.addEventListener("click", function (e) {
        e.stopPropagation();
        var open = !bar.classList.contains("is-menu-open");
        bar.classList.toggle("is-menu-open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        syncHeightVar();
      });
    }

    var so = bar.querySelector('[data-nav-action="signout"]');
    if (so) so.addEventListener("click", function () { closeAll(); signOut(); });
  }

  if (!window.__cgsNavDocBound) {
    window.__cgsNavDocBound = true;
    document.addEventListener("click", function (e) { if (bar && !bar.contains(e.target)) closeAll(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && bar) { closeAll(); bar.classList.remove("is-menu-open"); }
    });
  }

  async function signOut() {
    writeCache(null);
    try {
      if (typeof window.handleSignOutRequest === "function") { await window.handleSignOutRequest(); return; }
      var stub = document.getElementById("btnPosLogout") || document.getElementById("btnLogout");
      if (stub) { stub.click(); return; }
      if (typeof window.logout === "function") { await window.logout(); return; }
    } catch (_) { /* fall through */ }

    var client = getClient();
    if (client && client.auth) { try { await client.auth.signOut(); } catch (_) {} }
    if (IS_PUBLIC_PAGE) window.location.reload(); else window.location.replace(LOGIN_URL);
  }

  function setHeightVar(px) { document.documentElement.style.setProperty("--cgs-nav-h", px + "px"); }
  function syncHeightVar() {
    if (!bar) return setHeightVar(0);
    setHeightVar(Math.round(bar.getBoundingClientRect().height));
  }
  window.addEventListener("resize", function () { if (bar) syncHeightVar(); });

  /* ------------------------------------------------------------------------
   * 6. BOOT
   * ---------------------------------------------------------------------- */
  function displayName(profile, session) {
    var p = profile || {};
    var n = p.full_name || [p.first_name, p.last_name].filter(Boolean).join(" ");
    if (!n && session && session.user) n = session.user.email || "";
    return n || "";
  }

  async function resolveProfile() {
    var ok = await loadScriptOnce("/admin/rbac.js", function () { return typeof window.loadCurrentStaffProfile === "function"; });
    if (!ok) return null;
    try { return await window.loadCurrentStaffProfile(); } catch (_) { return null; }
  }

  function computeAllowed(profile) {
    var set = new Set();
    CGS_NAV_ITEMS.forEach(function (it) {
      (it.items || [it]).forEach(function (c) { if (c.perm && can(c.perm, profile)) set.add(c.key); });
    });
    return set;
  }

  async function apply(session) {
    state.session = session || null;

    if (!session) {
      state.profile = null; state.allowed = null;
      writeCache(null);
      if (IS_PUBLIC_PAGE) return removeBar();
      if (IS_ACCOUNT_SETUP) return renderGuest();
      ensureBar();
      return;
    }

    if (IS_PUBLIC_PAGE) ensureBar();
    state.profile = await resolveProfile();
    state.allowed = computeAllowed(state.profile);
    state.name = displayName(state.profile, session);
    state.role = state.profile && state.profile.role ? String(state.profile.role).toUpperCase() : "";
    state.fromCache = false;
    writeCache({ allowed: Array.from(state.allowed), name: state.name, role: state.role });
    renderReady();
  }

  /* paint instantly from the last verified state, then confirm in the background */
  function paintFromCache() {
    var c = readCache();
    if (!c || !Array.isArray(c.allowed)) return false;
    state.allowed = new Set(c.allowed);
    state.name = c.name || "";
    state.role = c.role || "";
    state.fromCache = true;
    renderReady();
    return true;
  }

  async function boot() {
    setHeightVar(0);
    if (!IS_PUBLIC_PAGE) ensureBar();
    paintFromCache();

    var client = await waitForClient(4000);
    if (!client) {
      if (IS_ACCOUNT_SETUP && !state.fromCache) renderGuest();
      return;
    }

    var session = null;
    try {
      var res = await client.auth.getSession();
      session = res && res.data ? res.data.session : null;
    } catch (_) {}
    await apply(session);

    try {
      client.auth.onAuthStateChange(function (event, next) {
        if (Boolean(state.session) === Boolean(next)) return;
        apply(next);
      });
    } catch (_) {}
  }

  function start() { if (document.body) boot(); }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();

  window.CGSNav = { items: CGS_NAV_ITEMS };
})();
