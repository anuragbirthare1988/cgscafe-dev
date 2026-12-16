(function () {
  if (window.CgsLoader) return;

  const STYLE_ID = "cgs-loader-styles";
  const OVERLAY_ID = "cgs-brand-loader-overlay";
  const PILL_ID = "cgs-brand-activity-pill";

  const TAGLINES = [
    "Jumpstart Your Mood",
    "Crafted Fresh for You",
    "Syncing Your Space",
    "Warmth in Every Detail"
  ];

  let activeCurtainCount = 0;
  let activeBackgroundCount = 0;
  let taglineIdx = 0;
  let taglineTimer = null;
  let safetyTimer = null;
  let boostUntil = 0;

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${OVERLAY_ID} {
        position: fixed;
        inset: 0;
        z-index: 99990;
        display: none;
        align-items: center;
        justify-content: center;
        background: rgba(27, 20, 18, 0.82);
        backdrop-filter: blur(4px);
        opacity: 0;
        transition: opacity 0.22s ease;
        user-select: none;
      }
      #${OVERLAY_ID}.is-visible {
        display: flex;
        opacity: 1;
      }
      .cgs-loader-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 14px;
        padding: 28px 34px;
        border-radius: 16px;
        background: #241d1a;
        border: 1px solid rgba(124, 144, 112, 0.45);
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
        color: #f0e8dc;
        max-width: 340px;
        text-align: center;
        cursor: pointer;
        transition: transform 0.2s ease, border-color 0.2s ease;
      }
      .cgs-loader-card:hover {
        transform: translateY(-2px);
        border-color: #7c9070;
      }
      .cgs-emblem-wrap {
        position: relative;
        width: 74px;
        height: 74px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .cgs-ring-sage {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        border: 2px solid transparent;
        border-top-color: #7c9070;
        border-right-color: rgba(124, 144, 112, 0.45);
        animation: cgsLoaderSpin 1.5s linear infinite;
      }
      .cgs-ring-gold {
        position: absolute;
        inset: 7px;
        border-radius: 50%;
        border: 1.5px solid transparent;
        border-bottom-color: #dcbf92;
        animation: cgsLoaderSpinReverse 2.2s linear infinite;
      }
      .cgs-emblem-core {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        background: #1b1412;
        border: 1px solid rgba(220, 191, 146, 0.35);
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: 'Bebas Neue', 'Oswald', system-ui, sans-serif;
        font-size: 19px;
        letter-spacing: 1.5px;
        color: #dcbf92;
        animation: cgsLoaderPulse 1.8s ease-in-out infinite;
      }
      .cgs-loader-card.is-boosted .cgs-ring-sage {
        animation-duration: 0.55s;
        border-top-color: #9bb38c;
      }
      .cgs-loader-card.is-boosted .cgs-emblem-core {
        border-color: #7c9070;
        color: #ffffff;
      }
      .cgs-loader-title {
        font-size: 14px;
        font-weight: 600;
        letter-spacing: 0.4px;
        color: #f6efe6;
      }
      .cgs-loader-sub {
        font-size: 11.5px;
        color: #9eb391;
        font-style: italic;
        min-height: 16px;
      }
      .cgs-loader-tip {
        font-size: 10.5px;
        color: #b3a391;
        opacity: 0.8;
      }

      #${PILL_ID} {
        position: fixed;
        right: 18px;
        bottom: 18px;
        z-index: 99985;
        display: none;
        align-items: center;
        gap: 9px;
        padding: 9px 14px;
        border-radius: 999px;
        background: #241d1a;
        border: 1px solid rgba(124, 144, 112, 0.55);
        box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);
        color: #f0e8dc;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      #${PILL_ID}.is-visible {
        display: inline-flex;
      }
      .cgs-pill-dot {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: #7c9070;
        box-shadow: 0 0 0 0 rgba(124, 144, 112, 0.7);
        animation: cgsPillPing 1.4s infinite;
      }

      @keyframes cgsLoaderSpin {
        to { transform: rotate(360deg); }
      }
      @keyframes cgsLoaderSpinReverse {
        to { transform: rotate(-360deg); }
      }
      @keyframes cgsLoaderPulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.06); }
      }
      @keyframes cgsPillPing {
        0% { box-shadow: 0 0 0 0 rgba(124, 144, 112, 0.75); }
        70% { box-shadow: 0 0 0 8px rgba(124, 144, 112, 0); }
        100% { box-shadow: 0 0 0 0 rgba(124, 144, 112, 0); }
      }

      @media print {
        #${OVERLAY_ID}, #${PILL_ID} {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function ensureDom() {
    ensureStyles();
    if (!document.body) return;

    if (!document.getElementById(OVERLAY_ID)) {
      const overlay = document.createElement("div");
      overlay.id = OVERLAY_ID;
      overlay.setAttribute("role", "status");
      overlay.setAttribute("aria-live", "polite");
      overlay.innerHTML = `
        <div class="cgs-loader-card" id="cgs-loader-card" title="Click to interact">
          <div class="cgs-emblem-wrap">
            <div class="cgs-ring-sage"></div>
            <div class="cgs-ring-gold"></div>
            <div class="cgs-emblem-core">CGS</div>
          </div>
          <div class="cgs-loader-title" id="cgs-loader-title">Loading...</div>
          <div class="cgs-loader-sub" id="cgs-loader-sub">${TAGLINES[0]}</div>
          <div class="cgs-loader-tip" id="cgs-loader-tip">Tap badge to boost</div>
        </div>
      `;
      overlay.querySelector("#cgs-loader-card").addEventListener("click", () => {
        boostUntil = Date.now() + 900;
        const card = document.getElementById("cgs-loader-card");
        if (card) {
          card.classList.add("is-boosted");
          setTimeout(() => {
            if (Date.now() >= boostUntil) card.classList.remove("is-boosted");
          }, 950);
        }
        taglineIdx = (taglineIdx + 1) % TAGLINES.length;
        const sub = document.getElementById("cgs-loader-sub");
        if (sub) sub.textContent = TAGLINES[taglineIdx];
      });
      document.body.appendChild(overlay);
    }

    if (!document.getElementById(PILL_ID)) {
      const pill = document.createElement("div");
      pill.id = PILL_ID;
      pill.setAttribute("role", "status");
      pill.setAttribute("aria-live", "polite");
      pill.innerHTML = `
        <span class="cgs-pill-dot"></span>
        <span id="cgs-pill-text">Syncing...</span>
      `;
      pill.addEventListener("click", () => {
        taglineIdx = (taglineIdx + 1) % TAGLINES.length;
        const pillText = document.getElementById("cgs-pill-text");
        if (pillText && activeBackgroundCount > 0) {
          pillText.dataset.custom = TAGLINES[taglineIdx];
        }
      });
      document.body.appendChild(pill);
    }
  }

  function startTaglineRotation() {
    if (taglineTimer) return;
    taglineTimer = setInterval(() => {
      taglineIdx = (taglineIdx + 1) % TAGLINES.length;
      const sub = document.getElementById("cgs-loader-sub");
      if (sub) sub.textContent = TAGLINES[taglineIdx];
    }, 2400);
  }

  function stopTaglineRotation() {
    if (taglineTimer) {
      clearInterval(taglineTimer);
      taglineTimer = null;
    }
  }

  function syncOverlayView() {
    ensureDom();
    const overlay = document.getElementById(OVERLAY_ID);
    const tip = document.getElementById("cgs-loader-tip");
    if (!overlay) return;

    if (activeCurtainCount > 0) {
      overlay.classList.add("is-visible");
      startTaglineRotation();
      if (!safetyTimer) {
        safetyTimer = setTimeout(() => {
          if (activeCurtainCount > 0 && tip) {
            tip.textContent = "Still working in the background — click badge to nudge";
          }
        }, 10000);
      }
    } else {
      overlay.classList.remove("is-visible");
      stopTaglineRotation();
      if (tip) tip.textContent = "Tap badge to boost";
      if (safetyTimer) {
        clearTimeout(safetyTimer);
        safetyTimer = null;
      }
    }
  }

  function syncPillView(label = "Syncing...") {
    ensureDom();
    const pill = document.getElementById(PILL_ID);
    const textEl = document.getElementById("cgs-pill-text");
    if (!pill) return;

    if (activeBackgroundCount > 0) {
      if (textEl) textEl.textContent = label;
      pill.classList.add("is-visible");
    } else {
      pill.classList.remove("is-visible");
    }
  }

  const CgsLoader = {
    show(message = "Loading...") {
      activeCurtainCount += 1;
      ensureDom();
      const titleEl = document.getElementById("cgs-loader-title");
      if (titleEl && message) titleEl.textContent = message;
      syncOverlayView();
    },

    setMessage(message) {
      const titleEl = document.getElementById("cgs-loader-title");
      if (titleEl && message) titleEl.textContent = message;
    },

    hide(force = false) {
      activeCurtainCount = force ? 0 : Math.max(0, activeCurtainCount - 1);
      syncOverlayView();
    },

    activityStart(label = "Syncing in background...") {
      activeBackgroundCount += 1;
      syncPillView(label);
    },

    activityEnd() {
      activeBackgroundCount = Math.max(0, activeBackgroundCount - 1);
      syncPillView();
    },

    async wrap(promiseOrFn, { message = "Loading...", background = false } = {}) {
      if (background) {
        this.activityStart(message);
      } else {
        this.show(message);
      }
      try {
        const fnOrPromise = typeof promiseOrFn === "function" ? promiseOrFn() : promiseOrFn;
        return await fnOrPromise;
      } finally {
        if (background) {
          this.activityEnd();
        } else {
          this.hide();
        }
      }
    }
  };

  window.CgsLoader = CgsLoader;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensureDom, { once: true });
  } else {
    ensureDom();
  }
const DATA_FN_NAMES = [
    "loadDynamicMenu",
    "loadMenuData",
    "loadMenuFromSupabase",
    "loadStructureFromSupabase",
    "loadAppSettings",
    "loadDisplaySettings",
    "loadDisplaySettingsMaster",
    "hydratePosFromSupabase",
    "loadMenu",
    "fetchHistoryRange"
  ];

  function hookPageDataFunctions() {
    DATA_FN_NAMES.forEach((fnName) => {
      const orig = window[fnName];
      if (typeof orig !== "function" || orig.__cgsWrapped) return;

      const wrapped = async function (...args) {
        const useOverlay = document.readyState !== "complete";
        if (useOverlay) {
          CgsLoader.show("Loading data...");
        } else {
          CgsLoader.activityStart("Syncing data...");
        }
        try {
          return await orig.apply(this, args);
        } finally {
          if (useOverlay) {
            CgsLoader.hide();
          } else {
            CgsLoader.activityEnd();
          }
        }
      };
      wrapped.__cgsWrapped = true;
      window[fnName] = wrapped;
    });
  }

  window.addEventListener("DOMContentLoaded", hookPageDataFunctions);
  window.addEventListener("load", hookPageDataFunctions);

  window.CgsLoader = CgsLoader;
})();