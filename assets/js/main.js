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

// The theme button opens a small theme menu. "slate" (the default) is claude desktop's warm charcoal, "night" is pure black.
(() => {
  const root = document.documentElement;
  const button = document.getElementById("theme");
  if (!button) return;

  const THEMES = [["slate", "dark"], ["night", "black"], ["light", "light"]];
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
    const now = root.dataset.theme || "dark";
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
  const slug = (h) => h.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (list) for (const h of article.querySelectorAll("h2")) {
    h.id ||= slug(h);
    const li = document.createElement("li");
    li.append(Object.assign(document.createElement("a"), { href: `#${h.id}`, textContent: h.textContent }));
    list.append(li);
  }

  // Wide screens: a fixed contents rail on the right, numbered, with a progress bar and the current section lit.
  const heads = [...article.querySelectorAll("h2, h3")];
  const rail = document.createElement("nav");
  rail.className = "rail";
  rail.setAttribute("aria-label", "on this page");
  const ol = document.createElement("ol");
  let n2 = 0, n3 = 0;
  const links = heads.map((h) => {
    h.id ||= slug(h);
    const sub = h.tagName === "H3";
    sub ? n3++ : (n2++, (n3 = 0));
    const a = Object.assign(document.createElement("a"), { href: `#${h.id}`, className: sub ? "sub" : "" });
    a.append(Object.assign(document.createElement("i"), { textContent: sub ? `${n2}.${n3}` : n2 }), h.textContent);
    const li = document.createElement("li");
    li.append(a);
    ol.append(li);
    return a;
  });
  rail.innerHTML = `<div class="rail-head"><span>on this page</span><span>${n2} sections</span></div><div class="rail-bar"><b></b></div>`;
  rail.append(ol);
  document.body.append(rail);

  const bar = rail.querySelector(".rail-bar b");
  let on = null, queued = false;
  const update = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 1})`;
    let i = -1;
    while (i + 1 < heads.length && heads[i + 1].getBoundingClientRect().top < 140) i++;
    const a = links[i] || null;
    if (a === on) return;
    on?.classList.remove("on");
    on = a;
    if (!a) return;
    a.classList.add("on");
    // keep the lit entry visible when the list is taller than the screen
    if (a.offsetTop < ol.scrollTop || a.offsetTop > ol.scrollTop + ol.clientHeight - 24) ol.scrollTop = a.offsetTop - ol.clientHeight / 2;
  };
  const queue = () => queued || ((queued = true), requestAnimationFrame(update));
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  update();
})();

// Views via a free shared counter. The only thing stored in a browser is the "me" flag on the owner's own devices.
(() => {
  const API = "https://abacus.jasoncameron.dev";
  const NS = "muadhkhan-dev";
  const count = (op, key) =>
    fetch(`${API}/${op}/${NS}/${key}`)
      .then((r) => (r.ok ? r.json() : { value: 0 }))
      .then((d) => d.value || 0)
      .catch(() => null);
  const fmt = (n) => (n == null ? "–" : n.toLocaleString("en-US"));

  // Owner's devices: open any page once with ?me to flag that browser (?notme undoes it). Flagged browsers
  // still count toward the public numbers; every other browser also bumps an "ext-" counter, shown only to flagged ones.
  let me = false;
  try {
    const q = new URLSearchParams(location.search);
    if (q.has("me")) localStorage.setItem("me", "1");
    if (q.has("notme")) localStorage.removeItem("me");
    me = localStorage.getItem("me") === "1";
  } catch (e) {}
  const hit = (key) => {
    if (!me) count("hit", `ext-${key}`);
    return count("hit", key);
  };
  const notMe = (key) => (me ? count("get", `ext-${key}`) : Promise.resolve(null));

  // On a post: count the view once per page load.
  const post = location.pathname.match(/\/writing\/([\w-]+)\/?$/);
  if (post) addEventListener("load", () => hit(`views-${post[1]}`), { once: true });

  // Home footer: total visitors. 5361 is what the old third-party tracker counted before this one.
  const visitors = document.getElementById("visitors");
  if (visitors) {
    hit("visits-home").then((n) => n != null && (visitors.textContent = fmt(5361 + n)));
    notMe("visits-home").then((n) => n != null && visitors.after(` (${fmt(n)} not you)`));
  }

  // On the writing list: views per post. The offsets carry over counts from before this counter.
  const OFFSET = { "cuda-h2d-ring": 3871, "spsc-fifo": 4540, "rbc-fraud-training": 2921 };
  document.querySelectorAll("[data-slug]").forEach((a) => {
    const slug = a.dataset.slug;
    const views = Object.assign(document.createElement("span"), { className: "meta", textContent: "– views" });
    a.closest(".line").append(views);
    Promise.all([count("get", `views-${slug}`), notMe(`views-${slug}`)]).then(([n, ext]) => {
      views.textContent = `${fmt(n == null ? n : n + (OFFSET[slug] || 0))} views`;
      if (ext != null) views.textContent += ` · ${fmt(ext)} not you`;
    });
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

// toronto clock next to the name
(() => {
  const clock = document.getElementById("clock");
  if (!clock) return;
  const time = new Intl.DateTimeFormat("en-US", { timeZone: "America/Toronto", hour: "numeric", minute: "2-digit" });
  const tick = () => { clock.textContent = time.format(new Date()).toLowerCase(); };
  tick();
  setInterval(tick, 15000);
})();

// the background dot grid, redrawn on a canvas so the cursor can push the dots around:
// a soft lens follows the pointer and bulges them outward, on every page and theme
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; // css dots stay, still
  const GAP = 22; // grid px (was the css background-size)
  const root = document.documentElement;
  const c = Object.assign(document.createElement("canvas"), { className: "ripples" });
  c.setAttribute("aria-hidden", "true");
  document.body.prepend(c);
  root.classList.add("ripple-grid"); // hides the css dots this canvas replaces
  const ctx = c.getContext("2d");
  let raf = 0, px = -1e9, py = -1e9;

  const size = () => {
    const d = devicePixelRatio || 1;
    c.width = innerWidth * d;
    c.height = innerHeight * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    frame();
  };
  const frame = () => { if (!raf) raf = requestAnimationFrame(draw); };

  addEventListener("pointermove", (e) => {
    px = e.clientX;
    py = e.clientY;
    frame();
  }, { passive: true });
  root.addEventListener("pointerleave", () => { px = py = -1e9; frame(); });
  addEventListener("scroll", frame, { passive: true });
  addEventListener("resize", size);
  new MutationObserver(frame).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", frame);

  function draw() {
    raf = 0;
    const w = innerWidth, h = innerHeight, sx = scrollX, sy = scrollY;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = getComputedStyle(root).getPropertyValue("--rule");
    ctx.globalAlpha = 0.75; // a touch softer than the old css dots
    ctx.beginPath();
    for (let x = Math.floor((sx - GAP) / GAP) * GAP + GAP / 2 - sx; x < w + GAP; x += GAP) {
      for (let y = Math.floor((sy - GAP) / GAP) * GAP + GAP / 2 - sy; y < h + GAP; y += GAP) {
        let dx = 0, dy = 0;
        // lens: dots bulge away from the pointer
        const lx = x - px, ly = y - py, ld = Math.hypot(lx, ly) || 1;
        if (ld < 160) {
          const k = 10 * Math.exp(-((ld / 60) ** 2));
          dx += (lx / ld) * k;
          dy += (ly / ld) * k;
        }
        ctx.moveTo(x + dx + 1.5, y + dy);
        ctx.arc(x + dx, y + dy, 1.5, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }
  size();
})();
