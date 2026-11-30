
(() => {
  const root = document.documentElement;
  const button = document.getElementById("theme");
  if (!button) return;

  const current = () =>
    root.dataset.theme ||
    (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

  button.addEventListener("click", () => {
    const next = current() === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch (e) {}
  });
})();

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

(() => {
  const src = document.querySelector("canvas.sharks");
  if (!src) return;

  const bloom = document.createElement("canvas");
  bloom.className = "sharks sharks-bloom";
  bloom.setAttribute("aria-hidden", "true");
  src.after(bloom);

  const ctx = bloom.getContext("2d");
  if (!ctx) return;

  const draw = () => {
    if (src.width && document.documentElement.dataset.sharks !== "off") {
      const w = Math.max(1, src.width >> 2);
      const h = Math.max(1, src.height >> 2);

      if (bloom.width !== w || bloom.height !== h) {
        bloom.width = w;
        bloom.height = h;
      }

      const theme = src.dataset.theme || "";
      if (bloom.dataset.theme !== theme) bloom.dataset.theme = theme;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(src, 0, 0, w, h);
    }

    requestAnimationFrame(draw);
  };

  requestAnimationFrame(draw);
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
  const slots = [...document.querySelectorAll(".ring circle")];
  if (!slots.length) return;

  const size = slots.length;
  let push = 3;
  let pop = 0;

  const draw = () => {
    slots.forEach((s, i) => {
      const filled = (i - (pop % size) + size) % size < push - pop;
      s.classList.toggle("full", filled);
    });
  };

  draw();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let t = 0;

  setInterval(() => {
    t += 1;

    const produce = 0.5 + 0.35 * Math.sin(t / 23);
    const consume = 0.5 + 0.35 * Math.cos(t / 17);

    if (Math.random() < produce && push - pop < size) push += 1;
    if (Math.random() < consume && push > pop) pop += 1;

    draw();
  }, 220);
})();

(() => {
  const elements = [...document.querySelectorAll(
    ".bar, .hero, .status, .intro, .aside, .aside-note, .row, footer, article > *"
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

// Views + hearts via a free shared counter. Nothing is stored in the browser.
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

  // On the writing list: show views + a heart per post.
  document.querySelectorAll("a[data-slug]").forEach((a) => {
    const slug = a.dataset.slug;
    const meta = document.createElement("span");
    meta.className = "meta";
    meta.innerHTML =
      `<span class="views">– views</span>` +
      `<button class="heart" type="button" aria-label="like this post" aria-pressed="false">` +
      `<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path d="M8 14s-5.5-3.4-5.5-7.4A3 3 0 0 1 8 4.2a3 3 0 0 1 5.5 2.4C13.5 10.6 8 14 8 14z"/></svg>` +
      `<span class="likes">–</span></button>`;
    a.closest(".line").append(meta);

    const views = meta.querySelector(".views");
    const likes = meta.querySelector(".likes");
    const heart = meta.querySelector(".heart");
    count("get", `views-${slug}`).then((n) => (views.textContent = `${fmt(n)} views`));
    count("get", `likes-${slug}`).then((n) => (likes.textContent = fmt(n)));

    // One like per page load; the counter can't go down, so no unlike.
    heart.addEventListener("click", () => {
      if (heart.disabled) return;
      heart.disabled = true;
      heart.setAttribute("aria-pressed", "true");
      count("hit", `likes-${slug}`).then((n) => n != null && (likes.textContent = fmt(n)));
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
