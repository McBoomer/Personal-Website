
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
  // bloom: a tiny copy of the sharks, stretched back up by the gpu. the stretch itself is the blur,
  // so there's no css filter to recompute on every frame or every scroll
  const src = document.querySelector("canvas.sharks");
  if (!src) return;

  const bloom = document.createElement("canvas");
  bloom.className = "sharks sharks-bloom";
  bloom.setAttribute("aria-hidden", "true");
  src.after(bloom);

  const ctx = bloom.getContext("2d");
  if (!ctx) return;

  // only copy when the engine actually painted a new frame
  src.addEventListener("paint", () => {
    if (!src.width || document.documentElement.dataset.sharks === "off") return;
    const w = Math.max(1, src.width >> 3);
    const h = Math.max(1, src.height >> 3);
    if (bloom.width !== w || bloom.height !== h) {
      bloom.width = w;
      bloom.height = h;
    }
    bloom.dataset.theme = src.dataset.theme || "";
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(src, 0, 0, w, h);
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
  // reveal: things fade in and slide down into place one at a time, in page order
  const root = document.documentElement;
  const items = [...document.querySelectorAll("main > :not(article), article > *")];
  const showAll = () => items.forEach((el) => el.classList.add("in"));

  if (!items.length || !root.classList.contains("js")) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
    showAll();
    return;
  }

  const order = new Map(items.map((el, i) => [el, i]));
  const queue = [];
  let timer = 0;

  const next = () => {
    const el = queue.shift();
    if (!el) {
      timer = 0;
      return;
    }
    el.classList.add("in");
    // drop the gpu hint once it has landed so we don't keep dozens of layers around
    el.addEventListener("transitionend", () => (el.style.willChange = "auto"), { once: true });
    // a long backlog (fast scrolling) drains faster so nothing lags behind the scroll
    timer = setTimeout(next, queue.length > 5 ? 30 : 85);
  };

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      e.target.style.willChange = "opacity, transform";
      queue.push(e.target);
    }
    queue.sort((x, y) => order.get(x) - order.get(y));
    if (!timer && queue.length) timer = setTimeout(next, 0);
  }, { rootMargin: "0px 0px -6% 0px" });

  items.forEach((el) => io.observe(el));
  // safety net: never leave anything invisible
  addEventListener("pagehide", showAll);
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
