// theme toggle: flips light/dark and remembers the choice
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

// shark toggle: hides the ascii sharks and remembers the choice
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

// shark bloom: copy the shark canvas at quarter size into a blurred layer each frame
(() => {
  const src = document.querySelector("canvas.sharks");
  if (!src) return;
  const bloom = document.createElement("canvas");
  bloom.className = "sharks sharks-bloom";
  bloom.setAttribute("aria-hidden", "true");
  src.after(bloom);
  const ctx = bloom.getContext("2d");

  const draw = () => {
    if (src.width && document.documentElement.dataset.sharks !== "off") {
      const w = src.width >> 2, h = src.height >> 2;
      if (bloom.width !== w || bloom.height !== h) { bloom.width = w; bloom.height = h; }
      bloom.dataset.theme = src.dataset.theme || "";
      ctx.drawImage(src, 0, 0, w, h);
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
})();

// smooth wheel scrolling: glide toward the target and ease off as it gets close
(() => {
  let target = scrollY;
  let running = false;
  const max = () => document.documentElement.scrollHeight - innerHeight;

  const step = () => {
    const d = target - scrollY;
    if (Math.abs(d) < 0.5) {
      scrollTo({ top: target, behavior: "instant" });
      running = false;
      return;
    }
    // instant, or the css scroll-behavior would fight this loop. smaller factor = longer, softer deceleration
    scrollTo({ top: scrollY + d * 0.2, behavior: "instant" });
    requestAnimationFrame(step);
  };

  addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.defaultPrevented) return; // leave pinch/ctrl zoom alone
    e.preventDefault();
    if (!running) target = scrollY; // pick up keyboard/scrollbar moves
    const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1;
    target = Math.max(0, Math.min(max(), target + e.deltaY * unit));
    if (!running) {
      running = true;
      requestAnimationFrame(step);
    }
  }, { passive: false });
})();

// local time in toronto, plus a guess at what i'm doing right now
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

// a tiny spsc ring buffer: 8 slots, one producer, one consumer, never full
// or empty for long. the same idea as the queue in the write-up.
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
    // producer and consumer speeds drift, so the ring slowly fills and drains
    const produce = 0.5 + 0.35 * Math.sin(t / 23);
    const consume = 0.5 + 0.35 * Math.cos(t / 17);
    if (Math.random() < produce && push - pop < size) push += 1;
    if (Math.random() < consume && push > pop) pop += 1;
    draw();
  }, 220);
})();

// page weight and load time, measured by the browser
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
      if (bytes > 0) weight.textContent = (bytes / 1024).toFixed(1) + " kb";
    }
    if (load && nav && nav.loadEventEnd > 0) {
      load.textContent = Math.round(nav.loadEventEnd - nav.startTime) + " ms";
    }
  }, 0);
});
