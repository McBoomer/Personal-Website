// The cpu on the writing page: a flat svg drawn to look 3d. Each labelled trace is a skill area;
// hover, click, focus or scroll past it to see what i picked up and where.
(() => {
  const svg = document.getElementById("cpu");
  if (!svg) return;

  // side: 0 top, 1 right, 2 bottom, 3 left. pin: 0..10 along that side.
  const NODES = [
    { side: 0, pin: 1, name: "concurrency", icon: "amd", read: "spsc-fifo/",
      skills: ["lock-free and wait-free queue design", "single-producer / single-consumer protocols", "pinning threads to cores (5.5x faster)"],
      from: [["spsc fifo", "spsc-fifo/"]] },
    { side: 0, pin: 5, name: "c++20", icon: "cplusplus", read: "spsc-fifo/",
      skills: ["atomics", "raii handles and if constexpr", "alignas and aligned operator new / delete"],
      from: [["spsc fifo", "spsc-fifo/"], ["amd rocm", "https://github.com/ROCm/rocm-systems"]] },
    { side: 0, pin: 9, name: "caches", icon: "amd", read: "spsc-fifo/",
      skills: ["false sharing and cache-line padding", "cached cursors to cut cross-core traffic", "keeping hot data on its own line"],
      from: [["spsc fifo", "spsc-fifo/"]] },
    { side: 1, pin: 1, name: "gpu programming", icon: "nvidia", read: "cuda-h2d-ring/",
      skills: ["cuda on an nvidia cloud gpu", "mapped pinned host memory shared by cpu and gpu", "atomics on both sides of pcie"],
      from: [["cuda h2d ring", "https://github.com/McBoomer/cuda_h2d_ring"]] },
    { side: 1, pin: 5, name: "gpu architecture", icon: "nsight", read: "cuda-h2d-ring/",
      skills: ["warps: 32 threads taking a whole batch at once", "a persistent kernel instead of a launch per batch", "profiling with nvidia's tools"],
      from: [["cuda h2d ring", "https://github.com/McBoomer/cuda_h2d_ring"]] },
    { side: 1, pin: 9, name: "performance", icon: "amd", read: "spsc-fifo/",
      skills: ["benchmarking throughput (3.39b items/s)", "batching pushes and pops (33x faster)", "throughput and tail latency, 10 runs per test"],
      from: [["spsc fifo", "spsc-fifo/"], ["cuda h2d ring", "https://github.com/McBoomer/cuda_h2d_ring"]] },
    { side: 2, pin: 1, name: "open source", icon: "amd", read: "https://github.com/ROCm/rocm-systems",
      skills: ["run-time log filtering in rocjitsu, amd's gpu emulator", "15 googletest unit tests, 3 in child processes", "no regression across 66 benchmarks on 4 amd gpu architectures"],
      from: [["amd rocm", "https://github.com/ROCm/rocm-systems"]] },
    { side: 2, pin: 5, name: "sanitizers", icon: "cplusplus", read: "spsc-fifo/",
      skills: ["threadsanitizer for data races", "addresssanitizer for memory errors", "ubsanitizer for undefined behaviour"],
      from: [["spsc fifo", "spsc-fifo/"]] },
    { side: 2, pin: 9, name: "toolchain", icon: "neovim", read: "spsc-fifo/",
      skills: ["linux, bash and neovim", "gcc / g++ and msvc", "git, and getting a pr through review"],
      from: [["spsc fifo", "spsc-fifo/"], ["amd rocm", "https://github.com/ROCm/rocm-systems"]] },
    { side: 3, pin: 1, name: "systems design", icon: "rbc", read: "rbc-fraud-training/",
      skills: ["designing a training simulator as a team of 5", "data security and role-based access control", "requirements analysis with rbc's fraud team"],
      from: [["rbc fraud training", "rbc-fraud-training/"]] },
    { side: 3, pin: 5, name: "operating systems", icon: "tux", read: "https://pages.cs.wisc.edu/~remzi/OSTEP/",
      skills: ["processes, scheduling and virtual memory", "locks, condition variables and semaphores", "how the kernel sits under everything above"],
      from: [["ostep (reading now)", "https://pages.cs.wisc.edu/~remzi/OSTEP/"]] },
    { side: 3, pin: 9, name: "memory ordering", icon: "cplusplus", read: "spsc-fifo/",
      skills: ["acquire / release vs seq_cst", "data races and happens-before", "what the compiler and cpu may reorder"],
      from: [["spsc fifo", "spsc-fifo/"]] },
  ];

  const NS = "http://www.w3.org/2000/svg";
  const CX = 400, CY = 300, H = 112, PINS = 11, STEP = (2 * H) / (PINS + 1);
  const D = 10; // depth of the fake 3d edge, down and to the right

  const el = (name, attrs, parent = svg) => {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    parent.appendChild(e);
    return e;
  };

  // (u along the edge, v out from the centre) -> screen point, per side
  const map = (side, u, v) =>
    side === 0 ? [CX + u, CY - v] :
    side === 1 ? [CX + v, CY + u] :
    side === 2 ? [CX - u, CY + v] :
                 [CX - v, CY - u];

  // straight out, 45° to fan away from the chip, then straight out again; parallel so nothing crosses
  const route = (side, u, len) => {
    const s = u * 0.6, a = H + 16;
    const pts = [[u, H + 4], [u, a], [u + s, a + Math.abs(s)], [u + s, len]];
    return { d: "M" + pts.map((p) => map(side, p[0], p[1]).join(" ")).join("L"), end: map(side, u + s, len), ue: u + s };
  };

  const pad = (g, [x, y], r) => {
    el("circle", { cx: x, cy: y, r: r + 1.5, class: "pad" }, g);
    el("circle", { cx: x, cy: y, r, class: "pad-ring" }, g);
    el("circle", { cx: x, cy: y, r: r * 0.38, class: "pad-hole" }, g);
  };

  const layers = { traces: el("g", {}), pins: el("g", {}), chip: el("g", {}) };
  const nodeEls = [], nodePads = [];

  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < PINS; i++) {
      const u = -H + (i + 1) * STEP;
      const node = NODES.findIndex((n) => n.side === side && n.pin === i);
      const len = node >= 0 ? 252 : 168 + ((i * 37 + side * 23) % 62);
      const r = route(side, u, len);
      const g = el("g", { class: node >= 0 ? "node" : "deco" }, layers.traces);

      // pathLength 1 lets css grow every trace from the chip outwards with the same dash numbers
      el("path", { d: r.d, class: "trace-o", pathLength: 1 }, g);
      el("path", { d: r.d, class: "trace", pathLength: 1 }, g);
      g.style.setProperty("--d", node >= 0 ? `${0.55 + side * 0.08}s` : `${((i * 7 + side * 3) % 11) * 0.045}s`);
      pad(g, r.end, node >= 0 ? 7 : 4.5);

      // the pin under the package edge
      const [x1, y1] = map(side, u - 3, H - 2);
      const [x2, y2] = map(side, u + 3, H + 9);
      el("rect", { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), class: "pin" }, layers.pins);

      if (node < 0) continue;
      el("path", { d: r.d, class: "pulse" }, g);
      const n = NODES[node];
      const L = len + 16;
      const [tx, ty] =
        side === 0 ? [CX + r.ue, CY - L] :
        side === 1 ? [CX + L, CY + r.ue + 5] :
        side === 2 ? [CX - r.ue, CY + L + 10] :
                     [CX - L, CY - r.ue + 5];
      const anchor = side === 1 ? "start" : side === 3 ? "end" : "middle";
      el("text", { x: tx, y: ty, "text-anchor": anchor, class: "node-label" }, g).textContent = n.name;
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", n.name);
      g.dataset.i = node;
      nodeEls[node] = g;
      nodePads[node] = g.querySelector(".pad");
    }
  }

  // ---- the package: a 3d edge, the top, a heat spreader, the die and the logo ----
  const c = layers.chip;
  const P = (x, y) => `${CX + x},${CY + y}`;
  el("polygon", { points: [P(-H, H), P(H, H), P(H + D, H + D), P(-H + D, H + D)].join(" "), class: "side" }, c);
  el("polygon", { points: [P(H, -H), P(H + D, -H + D), P(H + D, H + D), P(H, H)].join(" "), class: "side" }, c);
  for (let t = -H + 6; t < H; t += 6) {
    el("line", { x1: CX + t, y1: CY + H, x2: CX + t + D, y2: CY + H + D, class: "mesh" }, c);
    el("line", { x1: CX + H, y1: CY + t, x2: CX + H + D, y2: CY + t + D, class: "mesh" }, c);
  }
  el("rect", { x: CX - H, y: CY - H, width: 2 * H, height: 2 * H, rx: 3, class: "pkg" }, c);
  el("rect", { x: CX - H + 4, y: CY - H + 4, width: 2 * H - 8, height: 2 * H - 8, rx: 2, class: "wire" }, c);

  // ball-grid dots in the band between the edge and the heat spreader
  const dots = (x0, y0, cols, rows) => {
    for (let a = 0; a < cols; a++)
      for (let b = 0; b < rows; b++)
        el("circle", { cx: CX + x0 + a * 5, cy: CY + y0 + b * 5, r: 1.2, class: "ball" }, c);
  };
  dots(-70, -H + 9, 12, 2);
  dots(15, H - 14, 12, 2);
  dots(-H + 9, 15, 2, 12);
  dots(H - 14, -70, 2, 12);
  el("circle", { cx: CX - H + 10, cy: CY - H + 10, r: 2.5, class: "wire" }, c); // pin-1 mark

  // heat spreader: concentric rings, like a mesh fillet
  [[22, 14], [25, 12], [28, 10]].forEach(([inset, rx]) =>
    el("rect", { x: CX - H + inset, y: CY - H + inset, width: 2 * (H - inset), height: 2 * (H - inset), rx, class: "wire" }, c));

  // die: its corners sit on the centres of the inner ring's corner arcs, so radial lines fan into them
  const die = H - 38;
  el("rect", { x: CX - die, y: CY - die, width: 2 * die, height: 2 * die, class: "die" }, c);
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * (Math.PI / 2);
      el("line", {
        x1: CX + sx * die, y1: CY + sy * die,
        x2: CX + sx * (die + 10 * Math.cos(a)), y2: CY + sy * (die + 10 * Math.sin(a)),
        class: "mesh",
      }, c);
    }
  }
  el("line", { x1: CX - die, y1: CY - die, x2: CX + die, y2: CY + die, class: "mesh" }, c);
  el("line", { x1: CX + die, y1: CY - die, x2: CX - die, y2: CY + die, class: "mesh" }, c);

  // the logo (same fin as the favicon), facing the screen
  el("path", {
    d: "M1 13h14M3.5 13c2-1 4-4.5 4.5-10 1.5 3 4 6.5 6 10",
    transform: `translate(${CX - 48} ${CY - 50}) scale(6)`,
    class: "logo",
  }, c);

  // traces crawl out of the chip the first time it scrolls into view
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    svg.classList.add("pre");
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      svg.classList.replace("pre", "grow");
    }, { threshold: 0.3 });
    io.observe(svg);
  }

  // the same swing-in as the article boards: on first view it comes in from yaw -28°, pitch +10° and settles flat
  // facing the screen over 1.8s, then stays put. reduced motion just stays flat
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let start = 0, looping = false, done = still;
  const tilt = (now) => {
    if (svg.classList.contains("idle")) return void (looping = false);
    start ||= now;
    const t = Math.min(1, (now - start) / 1800), left = (1 - t) ** 3; // ease-out cubic
    svg.style.transform = t < 1 ? `perspective(1400px) rotateX(${10 * left}deg) rotateZ(${-28 * left}deg)` : "";
    if (t < 1) requestAnimationFrame(tilt);
    else done = true;
  };
  const wake = () => done || looping || ((looping = true), requestAnimationFrame(tilt));

  // pause the moving signal and the camera while the chip is off screen, so the svg stops repainting
  if ("IntersectionObserver" in window)
    new IntersectionObserver(([e]) => (svg.classList.toggle("idle", !e.isIntersecting), e.isIntersecting && wake())).observe(svg);
  else wake();

  // ---- interaction ----
  const name = document.getElementById("skill-name");
  const list = document.getElementById("skill-list");
  const from = document.getElementById("skill-from");
  const read = document.getElementById("skill-read");
  const stack = document.getElementById("skill-icons");
  let active = -1;

  // one logo tile per company, stacked; --k is depth, 0 at the front
  const tiles = {};
  for (const n of NODES) if (n.icon && !tiles[n.icon]) {
    const t = Object.assign(document.createElement("span"), { className: "app" });
    t.append(Object.assign(document.createElement("img"), { src: `../assets/img/${n.icon}.svg`, alt: "" }));
    stack.append((tiles[n.icon] = t));
  }
  let order = Object.keys(tiles);

  const show = (i) => {
    if (i === active) return;
    active = i;
    nodeEls.forEach((g, j) => g.classList.toggle("on", j === i));
    const n = NODES[i];
    name.textContent = n.name;
    list.replaceChildren(...n.skills.map((s) => Object.assign(document.createElement("li"), { textContent: s })));
    from.replaceChildren(document.createTextNode("from "));
    n.from.forEach(([label, href], k) => {
      if (k) from.append(" · ");
      from.append(Object.assign(document.createElement("a"), { href, textContent: label }, href.startsWith("http") ? { target: "_blank", rel: "noopener" } : {}));
    });
    // every node links somewhere: my article when there is one, otherwise a good page elsewhere, in a new tab
    read.href = n.read;
    const out = n.read.startsWith("http");
    read.target = out ? "_blank" : "";
    read.rel = out ? "noopener" : "";
    order = [n.icon, ...order.filter((k) => k !== n.icon)]; // the node's logo shuffles to the front
    order.forEach((k, d) => tiles[k].style.setProperty("--k", d));
  };

  nodeEls.forEach((g, i) => {
    g.addEventListener("mouseenter", () => show(i));
    g.addEventListener("focus", () => show(i));
    g.addEventListener("click", () => show(i));
    g.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), show(i)));
  });

  // scrolling past the chip steps through the skills, top to bottom
  const onScroll = () => {
    if (svg.classList.contains("idle")) return; // off screen: skip the layout read
    const r = svg.getBoundingClientRect();
    const vh = innerHeight;
    if (r.bottom < 0 || r.top > vh) return;
    const p = Math.min(0.999, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
    show(Math.floor(p * NODES.length));
  };
  addEventListener("scroll", onScroll, { passive: true });

  // the mouse anywhere on the page lights the node whose pad is nearest on screen
  // (measured from the pads' boxes, which include the swing-in; getScreenCTM ignores css 3d transforms)
  // it waits for the mouse to rest a moment and holds still over the panel, so you can reach the panel's links
  const panel = document.querySelector(".cpu-panel");
  let rest;
  addEventListener("pointermove", (e) => {
    clearTimeout(rest);
    if (e.pointerType !== "mouse" || svg.classList.contains("idle") || panel.contains(e.target)) return;
    const { clientX: x, clientY: y } = e;
    rest = setTimeout(() => {
      let best = 0, bd = Infinity;
      nodePads.forEach((p, i) => {
        const r = p.getBoundingClientRect();
        const d = (r.left + r.width / 2 - x) ** 2 + (r.top + r.height / 2 - y) ** 2;
        if (d < bd) bd = d, best = i;
      });
      show(best);
    }, 120);
  }, { passive: true });
  show(0);
})();
