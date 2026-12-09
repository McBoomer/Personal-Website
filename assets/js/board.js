// 3d wireframe of a gpu board for the cuda article: boxes drawn back to front with filled faces so hidden lines
// stay hidden, small parts blink green, and the camera eases toward the pointer.
(() => {
  const cv = document.querySelector("canvas.board");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const RAD = Math.PI / 180;
  const GREEN = "#3fb950";

  // ---- model: the board is 100 x 64 with its centre at the origin, z up
  const boxes = [];
  const box = (x, y, w, h, z, d, o = {}) => {
    const b = { x0: x, y0: y, x1: x + w, y1: y + h, z0: z, z1: z + d, ...o };
    boxes.push(b);
    return b;
  };
  // data-model="cpu" (the spsc article) swaps the gpu for a square cpu with short traces and signals running out
  const cpu = cv.dataset.model === "cpu";
  const board = cpu ? box(-31, -31, 62, 62, -2.2, 2.2) : box(-50, -32, 100, 64, -2.2, 2.2);
  boxes.pop(); // drawn first, on its own
  const sideY = [], traces = [];
  if (cpu) {
    // (u along the edge, v out from the centre) -> board point, per side; the same fan-out as the writing page's svg
    const map = (s, u, v) => (s === 0 ? [u, v] : s === 1 ? [v, -u] : s === 2 ? [-u, -v] : [-v, u]);
    for (let s = 0; s < 4; s++) for (let i = 0; i < 7; i++) {
      const u = -12 + i * 4, k = u * 0.35;
      const pts = [[u, 15], [u, 18], [u + k, 18 + Math.abs(k)], [u + k, 26]].map(([a, v]) => map(s, a, v));
      const segs = pts.slice(1).map((p, j) => Math.hypot(p[0] - pts[j][0], p[1] - pts[j][1]));
      traces.push({ pts, segs, len: segs.reduce((a, b) => a + b), phase: Math.random() * 1.5, speed: 0.45 + Math.random() * 0.4 });
      const [px, py] = map(s, u, 16.6);
      box(px - 0.6, py - 0.6, 1.2, 1.2, 0, 0.5); // the pin under the package edge
    }
    box(-16, -16, 32, 32, 0, 1.4, { pkg: true });
    box(-11, -11, 22, 22, 1.4, 1.8, { die: true });
  }
  for (let i = 0; i < 6 && !cpu; i++) {
    const y = -21 + i * 8.2;
    sideY.push(y + 2.8);
    box(-46.5, y, 5.5, 5, 0, 3.2, { chip: true });
    box(41, y, 5.5, 5, 0, 3.2, { chip: true });
    box(-38.5, y + 1.2, 2.6, 3.2, 0, 1.4, { chip: true });
    box(35.9, y + 1.2, 2.6, 3.2, 0, 1.4, { chip: true });
  }
  if (!cpu) {
    for (let i = 0; i < 16; i++) {
      const x = -30.4 + i * 3.9;
      box(x, -28.6, 2.4, 1.6, 0, 1, { chip: true });
      box(x, 27, 2.4, 1.6, 0, 1, { chip: true });
    }
    box(-22, -18, 44, 36, 0, 1.2); // substrate
    box(-17, -14, 34, 28, 1.2, 1, { lid: true });
    box(-7.5, -7.5, 15, 15, 2.2, 1.8, { die: true });
    for (const x of [-14.5, 9.5]) for (let i = 0; i < 4; i++) box(x, -10.6 + i * 5.4, 5, 4.6, 2.2, 1.4, { hbm: true });
  }
  // a point a fraction t of the way along a trace
  const along = (tr, t) => {
    let d = Math.max(0, Math.min(1, t)) * tr.len, j = 0;
    while (j < tr.segs.length - 1 && d > tr.segs[j]) d -= tr.segs[j++];
    const [a, b] = [tr.pts[j], tr.pts[j + 1]], r = d / tr.segs[j];
    return [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
  };
  const chips = boxes.filter((b) => b.chip);
  for (const c of chips) (c.on = 0), (c.next = Math.random() * 2000);

  // ---- camera
  const D = 300; // distance to the eye, in board units
  const BASE = { yaw: -13, pitch: 44 };
  let yaw = BASE.yaw, pitch = BASE.pitch, tYaw = yaw, tPitch = pitch;
  // on load the board swings in from this offset and settles (cleared when motion is reduced)
  let introYaw = -28, introPitch = 10, introStart = 0;
  let cy_, sy_, cp, sp, W = 0, H = 0, cx, cy, f;
  const view = (x, y, z) => {
    const X = x * cy_ - y * sy_, Y0 = -(x * sy_ + y * cy_);
    return [X, Y0 * cp + z * sp, -Y0 * sp + z * cp];
  };
  const proj = (x, y, z) => {
    const [X, Y, Z] = view(x, y, z);
    const s = f / (D - Z);
    return [cx + X * s, cy - Y * s];
  };

  let fg = "#fff", bg = "#000";
  const readColors = () => {
    fg = getComputedStyle(cv).color;
    bg = getComputedStyle(document.body).backgroundColor;
  };

  // ---- drawing helpers
  const path = (pts, close) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (close) ctx.closePath();
  };
  const line = (a, b, z, alpha = 1, w = 0.7) => {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = w;
    path([proj(a[0], a[1], z), proj(b[0], b[1], z)]);
    ctx.stroke();
  };
  const rect = (x0, y0, x1, y1, z, alpha, w) => {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = w;
    path([proj(x0, y0, z), proj(x1, y0, z), proj(x1, y1, z), proj(x0, y1, z)], true);
    ctx.stroke();
  };
  const ring = (x, y, r, z, alpha) => {
    const pts = [];
    for (let i = 0; i < 28; i++) pts.push(proj(x + r * Math.cos((i / 28) * 2 * Math.PI), y + r * Math.sin((i / 28) * 2 * Math.PI), z));
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 0.8;
    path(pts, true);
    ctx.stroke();
  };
  const FACES = [
    // [normal, corner picker]
    [[0, 0, 1], (b) => [[b.x0, b.y0, b.z1], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]]],
    [[-1, 0, 0], (b) => [[b.x0, b.y0, b.z0], [b.x0, b.y1, b.z0], [b.x0, b.y1, b.z1], [b.x0, b.y0, b.z1]]],
    [[1, 0, 0], (b) => [[b.x1, b.y0, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x1, b.y0, b.z1]]],
    [[0, -1, 0], (b) => [[b.x0, b.y0, b.z0], [b.x1, b.y0, b.z0], [b.x1, b.y0, b.z1], [b.x0, b.y0, b.z1]]],
    [[0, 1, 0], (b) => [[b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]]],
  ];
  const drawBox = (b, stroke, fill, w, alpha) => {
    const c = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2];
    for (const [n, corners] of FACES) {
      const fc = [c[0] + (n[0] * (b.x1 - b.x0)) / 2, c[1] + (n[1] * (b.y1 - b.y0)) / 2, c[2] + (n[2] * (b.z1 - b.z0)) / 2];
      const [nx, ny, nz] = view(...n);
      const [fx, fy, fz] = view(...fc);
      if (-nx * fx - ny * fy + nz * (D - fz) <= 0) continue; // faces away from the eye
      path(corners(b).map((p) => proj(...p)), true);
      ctx.globalAlpha = 1;
      ctx.fillStyle = bg;
      ctx.fill();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      ctx.globalAlpha = alpha;
      ctx.lineWidth = w;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
    ctx.strokeStyle = fg;
  };
  const cubic = (p0, p1, p2, p3, n = 14) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, u = 1 - t;
      return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
    });

  // ---- one frame
  const draw = (now) => {
    cy_ = Math.cos((yaw + introYaw) * RAD); sy_ = Math.sin((yaw + introYaw) * RAD);
    cp = Math.cos((pitch + introPitch) * RAD); sp = Math.sin((pitch + introPitch) * RAD);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = "round";
    ctx.strokeStyle = fg;

    drawBox(board, fg, null, 1.6, 0.95);
    if (cpu) {
      // board surface: inner outline, mounting holes, then each trace with a signal running out to its pad
      rect(-29, -29, 29, 29, 0, 0.3, 0.6);
      for (const x of [-27, 27]) for (const y of [-27, 27]) ring(x, y, 1.6, 0, 0.8), ring(x, y, 0.9, 0, 0.5);
      for (const tr of traces) {
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 0.7;
        path(tr.pts.map(([x, y]) => proj(x, y, 0)));
        ctx.stroke();
        // t runs 0..1 along the trace, then 1..1.5 is a rest; the pad lights as the signal lands
        const t = still ? 9 : ((now / 1000) * tr.speed + tr.phase) % 1.5;
        if (t < 1) {
          ctx.shadowColor = fg;
          ctx.shadowBlur = 8;
          ctx.globalAlpha = 1;
          ctx.lineWidth = 1.3;
          ctx.lineCap = "round";
          path(Array.from({ length: 6 }, (_, k) => proj(...along(tr, t - 0.16 + (k / 5) * 0.16), 0)));
          ctx.stroke();
          ctx.lineCap = "butt";
        }
        const lit = t >= 1 && t < 1.2;
        if (lit) (ctx.shadowColor = fg), (ctx.shadowBlur = 10);
        const [ex, ey] = tr.pts[3];
        ring(ex, ey, 1.1, 0, lit ? 1 : 0.75);
        ring(ex, ey, 0.45, 0, lit ? 1 : 0.5);
        ctx.shadowBlur = 0;
      }
    } else {
    // board surface: inner outline, mounting holes, vias, traces
    rect(-48, -30, 48, 30, 0, 0.3, 0.6);
    for (const x of [-46, 46]) for (const y of [-28, 28]) ring(x, y, 2, 0, 0.8), ring(x, y, 1.2, 0, 0.5);
    ctx.fillStyle = fg;
    ctx.globalAlpha = 0.45;
    for (let x = -20; x <= 20; x += 1.6) for (const y of [-20.2, 20.2]) {
      const [px, py] = proj(x, y, 0);
      ctx.fillRect(px - 0.6, py - 0.6, 1.2, 1.2);
    }
    for (const y of sideY) {
      line([-35.9, y], [-22, y * 0.62], 0, 0.32, 0.6);
      line([35.9, y], [22, y * 0.62], 0, 0.32, 0.6);
    }
    }

    // parts, farthest first
    const order = boxes
      .map((b) => [b, view((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, b.z1)[2]])
      .sort((a, b) => a[1] - b[1]);
    for (const [b] of order) {
      if (b.chip) {
        if (!still && now > b.next) (b.on = now + 60 + Math.random() * 110), (b.next = now + 180 + Math.random() * 2400);
        const lit = now < b.on;
        if (lit) (ctx.shadowColor = GREEN), (ctx.shadowBlur = 10);
        drawBox(b, lit ? GREEN : fg, lit ? "rgba(63,185,80,.22)" : null, 0.9, lit ? 1 : 0.85);
        ctx.shadowBlur = 0;
        continue;
      }
      drawBox(b, fg, null, 1, 0.9);
      if (b.pkg) {
        // ball-grid dots in the band between the package edge and the die
        ctx.fillStyle = fg;
        ctx.globalAlpha = 0.45;
        for (let u = -13; u <= 13; u += 2) for (const v of [12.8, 14.4]) for (const [x, y] of [[u, v], [u, -v], [v, u], [-v, u]]) {
          const [px, py] = proj(x, y, b.z1);
          ctx.fillRect(px - 0.6, py - 0.6, 1.2, 1.2);
        }
        rect(b.x0 + 0.8, b.y0 + 0.8, b.x1 - 0.8, b.y1 - 0.8, b.z1, 0.35, 0.6);
      }
      if (b.lid) rect(b.x0 + 1.4, b.y0 + 1.4, b.x1 - 1.4, b.y1 - 1.4, b.z1, 0.35, 0.6);
      if (b.hbm) for (const t of [0.2, 0.4, 0.6, 0.8]) line([b.x0 + 0.6, b.y0 + (b.y1 - b.y0) * t], [b.x1 - 0.6, b.y0 + (b.y1 - b.y0) * t], b.z1, 0.45, 0.5);
      if (b.die) {
        const z = b.z1, i = 2.2;
        rect(b.x0 + i, b.y0 + i, b.x1 - i, b.y1 - i, z, 0.4, 0.6);
        for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]]) line([x, y], [x * 0.4, y * 0.4], z, 0.3, 0.5);
        // the shark fin, from the favicon, with a soft glow
        const k = (b.x1 - b.x0) / 24; // 0.62 on the gpu's 15-wide die
        const m = (px, py) => [(px - 8) * k, (py - 7.5) * k];
        const fin = [...cubic(m(3.5, 13), m(5.5, 12), m(7.5, 8.5), m(8, 3)), ...cubic(m(8, 3), m(9.5, 6), m(12, 9.5), m(14, 13)).slice(1)];
        ctx.shadowColor = fg;
        ctx.shadowBlur = 12;
        ctx.globalAlpha = 1;
        ctx.lineWidth = 1.4;
        ctx.lineCap = "round";
        path([proj(...m(1, 13), z), proj(...m(15, 13), z)]);
        ctx.stroke();
        path(fin.map(([x, y]) => proj(x, y, z)));
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.lineCap = "butt";
      }
    }
    ctx.globalAlpha = 1;
  };

  // ---- sizing, theme, pointer, loop
  const dpr = () => Math.min(2, devicePixelRatio || 1);
  const resize = () => {
    W = cv.clientWidth;
    H = cv.clientHeight;
    cv.width = W * dpr();
    cv.height = H * dpr();
    ctx.setTransform(dpr(), 0, 0, dpr(), 0, 0);
    // fit: projection is linear in f, so project the board's corners at f = 1 and scale the box into the canvas,
    // leaving room for the pointer tilt
    cy_ = Math.cos(BASE.yaw * RAD); sy_ = Math.sin(BASE.yaw * RAD);
    cp = Math.cos(BASE.pitch * RAD); sp = Math.sin(BASE.pitch * RAD);
    (cx = 0), (cy = 0), (f = 1);
    const pts = [];
    for (const x of [board.x0, board.x1]) for (const y of [board.y0, board.y1]) for (const z of [board.z0, 4]) pts.push(proj(x, y, z));
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    f = Math.min((W * 0.9) / (maxX - minX), (H * 0.86) / (maxY - minY));
    cx = W / 2 - ((minX + maxX) / 2) * f;
    cy = H / 2 - ((minY + maxY) / 2) * f;
    draw(performance.now());
  };
  readColors();
  new ResizeObserver(resize).observe(cv);
  new MutationObserver(() => (readColors(), draw(performance.now()))).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  cv.addEventListener("pointermove", (e) => {
    const r = cv.getBoundingClientRect();
    tYaw = BASE.yaw + ((e.clientX - r.left) / r.width - 0.5) * 16;
    tPitch = BASE.pitch + ((e.clientY - r.top) / r.height - 0.5) * 12;
  });
  cv.addEventListener("pointerleave", () => ((tYaw = BASE.yaw), (tPitch = BASE.pitch)));

  let running = false;
  const tick = (now) => {
    if (!running) return;
    introStart ||= now;
    const t = Math.min(1, (now - introStart) / 1800), left = (1 - t) ** 3; // ease-out cubic
    introYaw = -28 * left;
    introPitch = 10 * left;
    yaw += (tYaw - yaw) * 0.08;
    pitch += (tPitch - pitch) * 0.08;
    draw(now);
    requestAnimationFrame(tick);
  };
  if (still) {
    introYaw = introPitch = 0;
    return draw(performance.now());
  }
  new IntersectionObserver(([e]) => {
    const was = running;
    running = e.isIntersecting;
    if (running && !was) requestAnimationFrame(tick);
  }).observe(cv);
})();
