(() => {
  const root = document.documentElement;
  const button = document.getElementById("sharks-toggle");
  if (!button) return;

  const sync = () => button.setAttribute("aria-pressed", String(root.dataset.sharks !== "off"));
  sync();

  button.addEventListener("click", () => {
    const next = root.dataset.sharks === "off" ? "on" : "off";
    root.dataset.sharks = next;
    sync();
    try {
      localStorage.setItem("sharks", next);
    } catch (e) {}
  });
})();

// The theme button opens a small theme menu. "default" is pure black, "aqua" is the dark slate blue.
(() => {
  const root = document.documentElement;
  const button = document.getElementById("theme");
  if (!button) return;

  const THEMES = [["default", "black"], ["aqua", "dark"], ["light", "light"]];
  // keep the phone browser bar the same colour as the page
  const bar = document.querySelector('meta[name="theme-color"]');
  const syncBar = () => bar && bar.setAttribute("content", getComputedStyle(document.body).backgroundColor);
  syncBar();
  const menu = Object.assign(document.createElement("div"), { className: "theme-menu", role: "menu" });
  const items = THEMES.map(([label, value]) => {
    const b = Object.assign(document.createElement("button"), { textContent: label, type: "button" });
    b.setAttribute("role", "menuitemradio");
    b.addEventListener("click", () => {
      root.dataset.theme = value;
      // ios safari keeps stale colours built from var() (color-mix, the dot gradient, transitions) after the
      // theme flips; hiding and showing the page in the same frame forces a full restyle, no flash
      const y = scrollY;
      document.body.style.display = "none";
      void document.body.offsetHeight;
      document.body.style.display = "";
      scrollTo(0, y);
      syncBar();
      try { localStorage.setItem("theme", value); } catch (e) {}
      close();
      button.focus();
    });
    menu.append(b);
    return [b, value];
  });
  button.after(menu);

  button.setAttribute("aria-label", "theme");
  button.setAttribute("aria-haspopup", "menu");
  button.setAttribute("aria-expanded", "false");

  const isOpen = () => menu.classList.contains("open");
  const open = () => {
    const now = root.dataset.theme || "black";
    items.forEach(([b, v]) => b.setAttribute("aria-checked", String(v === now)));
    menu.classList.add("open");
    button.setAttribute("aria-expanded", "true");
  };
  const close = () => {
    menu.classList.remove("open");
    button.setAttribute("aria-expanded", "false");
  };

  button.addEventListener("click", (e) => {
    e.stopPropagation();
    isOpen() ? close() : open();
  });
  document.addEventListener("click", (e) => isOpen() && !menu.contains(e.target) && close());
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen()) { close(); button.focus(); }
  });
})();

(() => {
  const clock = document.getElementById("clock");
  const mood = document.getElementById("mood");
  if (!clock) return;

  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Toronto",
    hour: "numeric",
    minute: "2-digit",
  });

  const hourOf = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Toronto",
    hour: "numeric",
    hourCycle: "h23",
  });

  const guess = (h) =>
    h < 5 ? "probably still compiling" :
    h < 9 ? "coffee first" :
    h < 12 ? "in class or at work" :
    h < 17 ? "probably debugging" :
    h < 21 ? "documenting c++" :
    "up too late";

  const tick = () => {
    const now = new Date();
    clock.textContent = time.format(now).toLowerCase();
    if (mood) mood.textContent = guess(Number(hourOf.format(now)));
  };

  tick();
  setInterval(tick, 15000);
})();

(() => {
  const elements = [...document.querySelectorAll(
    ".bar, .hero, .status, .intro, .links, section, .aside, .aside-note, footer, article > *"
  )];
  if (!elements.length) return;

  const showAll = () => elements.forEach((el) => el.classList.add("visible"));
  const reducedMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Reduced motion still gets the staggered fade (CSS drops the slide); only parallax is skipped.
  elements.forEach((el) => el.setAttribute("data-animate", ""));

  // Keep the content usable in older browsers and if observer setup fails.
  if (typeof window.IntersectionObserver !== "function") {
    requestAnimationFrame(showAll);
    return;
  }

  let observer;
  let first = true;
  try {
    observer = new window.IntersectionObserver((entries) => {
      // Entries arrive in document order, so the stagger runs top to bottom.
      const visible = entries.filter((entry) => entry.isIntersecting);
      if (!visible.length) return;
      const step = first ? 80 : 50;
      const cap = first ? 1200 : 300;
      first = false;

      requestAnimationFrame(() => {
        visible.forEach((entry, i) => {
          const el = entry.target;
          el.style.transitionDelay = `${Math.min(i * step, cap)}ms`;
          el.classList.add("visible");
          observer.unobserve(el);
        });
      });
    }, { threshold: 0.05, rootMargin: "0px 0px -5% 0px" });

    elements.forEach((el) => observer.observe(el));
  } catch (e) {
    showAll();
  }

})();

// Articles: reading time and the "on this page" list, both built from the article itself.
(() => {
  const article = document.querySelector("article");
  if (!article) return;
  const time = article.querySelector(".read-time");
  if (time) time.textContent = `${Math.max(1, Math.round(article.textContent.split(/\s+/).length / 230))} min read`;
  const list = article.querySelector(".toc ol");
  if (!list) return;
  for (const h of article.querySelectorAll("h2")) {
    h.id ||= h.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const li = document.createElement("li");
    li.append(Object.assign(document.createElement("a"), { href: `#${h.id}`, textContent: h.textContent }));
    list.append(li);
  }
})();

// Views via a free shared counter. Nothing is stored in the browser.
(() => {
  const API = "https://abacus.jasoncameron.dev";
  const NS = "muadhkhan-dev";
  const count = (op, key) =>
    fetch(`${API}/${op}/${NS}/${key}`)
      .then((r) => (r.ok ? r.json() : { value: 0 }))
      .then((d) => d.value || 0)
      .catch(() => null);
  const fmt = (n) => (n == null ? "–" : n.toLocaleString("en-US"));

  // On a post: count the view once per page load.
  const post = location.pathname.match(/\/writing\/([\w-]+)\/?$/);
  if (post) addEventListener("load", () => count("hit", `views-${post[1]}`), { once: true });

  // Home footer: total visitors. 5361 is what the old third-party tracker counted before this one.
  const visitors = document.getElementById("visitors");
  if (visitors) count("hit", "visits-home").then((n) => n != null && (visitors.textContent = fmt(5361 + n)));

  // On the writing list: views per post. The offsets carry over counts from before this counter.
  const OFFSET = { "spsc-fifo": 4540, "rbc-fraud-training": 2921 };
  document.querySelectorAll("[data-slug]").forEach((a) => {
    const slug = a.dataset.slug;
    const views = Object.assign(document.createElement("span"), { className: "meta", textContent: "– views" });
    a.closest(".line").append(views);
    count("get", `views-${slug}`).then((n) => (views.textContent = `${fmt(n == null ? n : n + (OFFSET[slug] || 0))} views`));
  });
})();

window.addEventListener("load", () => {
  setTimeout(() => {
    const weight = document.getElementById("weight");
    const load = document.getElementById("load");

    if (!weight && !load) return;

    const nav = performance.getEntriesByType("navigation")[0];

    if (weight) {
      let bytes = nav ? nav.transferSize || nav.encodedBodySize || 0 : 0;

      for (const r of performance.getEntriesByType("resource")) {
        bytes += r.transferSize || r.encodedBodySize || 0;
      }

      if (bytes > 0) {
        weight.textContent = (bytes / 1024).toFixed(1) + " kb";
      }
    }

    if (load && nav && nav.loadEventEnd > 0) {
      load.textContent = Math.round(nav.loadEventEnd - nav.startTime) + " ms";
    }
  }, 0);
});
