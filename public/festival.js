class FestivalPass extends HTMLElement {
  connectedCallback() {
    this.load();
    this.timer = setInterval(() => this.load(), 60000);
  }
  disconnectedCallback() {
    clearInterval(this.timer);
  }
  async load() {
    try {
      const r = await fetch("/offers", { cache: "no-store" });
      if (!r.ok) return;
      const offer = await r.json();
      const key = JSON.stringify(offer);
      if (!this.isConnected || key === this.last) return;
      this.last = key;
      const {
        name,
        when,
        theme,
        quote,
        end,
        coupons: [deal],
      } = offer;
      this.dataset.theme = theme;
      this.innerHTML =
        '<div class="fp-ticket"><div class="fp-art" aria-hidden="true"><i></i><i></i><i></i><span></span></div><div class="fp-copy"><strong></strong><div></div></div><div class="fp-deal"><b></b><small></small></div><button type="button"><span></span><small aria-live="polite">Copy code</small></button></div>';
      const el = (s) => this.querySelector(s);
      el(".fp-art span").textContent =
        theme === "diwali" ? "🪔" : theme === "holi" ? "❀" : theme === "heart"
          ? "♥"
          : theme === "garden"
            ? "❀"
            : theme === "ember"
              ? "☀"
              : "✦";
      el("strong").textContent = name + "  ·  " + when;
      el(".fp-copy div").textContent = quote;
      el(".fp-deal b").textContent =
        deal.percent + "% off · up to ₹" + deal.cap;
      const until = new Date(end - 1).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        month: "short",
        day: "numeric",
      });
      el(".fp-deal small").textContent =
        "On ₹" +
        deal.min +
        "+" +
        (theme === "peach" ? "" : " · Through " + until + " IST");
      el("button span").textContent = deal.code;
      el("button").onclick = async () => {
        const label = el("button small");
        try {
          await navigator.clipboard.writeText(deal.code);
          label.textContent = "Copied ✓";
        } catch {
          label.textContent = "Tap at checkout";
        }
        setTimeout(() => (label.textContent = "Copy code"), 2400);
      };
    } catch {}
  }
}
customElements.define("festival-pass", FestivalPass);

// Festive motion is isolated from React and the order lifecycle.
(() => {
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const palettes = {
    holi: ["#ea2881", "#078fbb", "#8c43d2", "#ff9c07"],
    diwali: ["#fcac19", "#e8591c", "#db9829", "#af295c"],
    fireworks: ["#ed9d1e", "#bd3b36", "#ff7f47", "#9a4974"],
    heart: ["#de3464", "#be5072", "#f87b7c", "#d99738"],
    ember: ["#ea7521", "#df4122", "#d6a01d", "#a4322d"],
    garden: ["#228058", "#e68a1e", "#e5a931", "#438978"],
    snow: ["#be303f", "#208062", "#ce871c", "#6998c0"],
  };
  const root = document.documentElement;
  let pass,
    kind,
    layer,
    ctx,
    watch,
    frame,
    previous = 0,
    travel = 0,
    lastY = 0,
    w = 0,
    h = 0,
    particles = [],
    side = 0,
    blocked = false;
  let muted = false;
  try {
    muted = localStorage.getItem("twiggy.festive.off") === "1";
  } catch {}
  const rand = (a, b) => a + (b - a) * Math.random();
  const tau = Math.PI * 2;
  const selectors =
    ".hero,.strip,#demo,#features,#steps,.steps article,.stats,.chat,.foodCard,.shelf,.turn,.item,.tracker,.fp-bill,.success,#feature img,.result";
  const animations = new Set();
  function animate(el, frames, options) {
    const anim = el.animate(frames, options);
    animations.add(anim);
    anim.oncancel = anim.onfinish = () => animations.delete(anim);
  }
  function spark(c, x, y, r, angle, color, shape) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(r, r);
    c.fillStyle = color;
    c.strokeStyle = color;
    c.beginPath();
    if (shape === "holi") {
      c.arc(0, 0, 0.8, 0, tau);
      for (let i = 0; i < 7; i++) {
        c.rotate(tau / 7);
        c.moveTo(1.3, 0);
        c.arc(1.1, 0, i % 2 ? 0.22 : 0.13, 0, tau);
      }
    } else if (shape === "heart") {
      c.moveTo(0, 1);
      c.bezierCurveTo(-2, -0.3, -0.55, -1.6, 0, -0.54);
      c.bezierCurveTo(0.55, -1.6, 2, -0.3, 0, 1);
    } else if (shape === "garden") {
      for (let i = 0; i < 6; i++) {
        c.rotate(tau / 6);
        c.moveTo(0.28, 0.57);
        c.ellipse(0, 0.57, 0.28, 0.48, 0, 0, tau);
      }
    } else if (shape === "snow") {
      c.lineWidth = 0.14;
      for (let i = 0; i < 6; i++) {
        c.rotate(tau / 6);
        c.moveTo(0, 0);
        c.lineTo(0, 1);
        c.moveTo(-0.3, 0.5);
        c.lineTo(0, 0.77);
        c.lineTo(0.3, 0.5);
      }
      c.stroke();
    } else if (shape === "ember") {
      c.moveTo(0, -1.35);
      c.bezierCurveTo(2, 1.5, -1.6, 1.8, 0, -1.35);
    } else if (shape === "foil") {
      c.rect(-0.34, -1, 0.68, 2);
    } else {
      c.moveTo(0, -1.25);
      for (let i = 0; i < 4; i++) {
        c.quadraticCurveTo(0.12, -0.12, 1.25, 0);
        c.rotate(tau / 4);
      }
    }
    c.fill();
    c.restore();
  }
  function size() {
    w = document.documentElement.clientWidth;
    h = innerHeight;
    const scale = Math.min(devicePixelRatio, 1.5);
    layer.width = w * scale;
    layer.height = h * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  function burst(right, y) {
    if (!layer || particles.length > 85) return;
    const x = right ? w - 12 : 12;
    const n = w < 650 ? 10 : 20;
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n,
        distance = rand(32, w < 650 ? 68 : 120);
      particles.push({
        x,
        y,
        dx: distance * Math.cos(a),
        dy: distance * Math.sin(a),
        a,
        life: 0,
        duration: rand(0.86, 1.55),
        color: palettes[kind][i % 4],
        shape: i % 3 ? kind : "foil",
      });
    }
  }
  function scroll() {
    const y = Math.max(0, scrollY);
    travel += Math.abs(y - lastY);
    lastY = y;
    if (travel > Math.max(270, h * 0.54)) {
      travel = 0;
      burst(++side % 2, rand(h * 0.24, h * 0.7));
    }
  }
  function paint(time) {
    frame = requestAnimationFrame(paint);
    if (time - previous < 32) return;
    const dt = Math.min(0.08, (time - previous) / 1000);
    previous = time;
    const c = ctx,
      t = time / 1000,
      colors = palettes[kind];
    c.clearRect(0, 0, w, h);
    const margin =
      w < 700
        ? 12
        : Math.min(w * (pass.closest(".kitchen") ? 0.018 : 0.039), 54);
    const depth = Math.max(1, document.documentElement.scrollHeight - h);
    c.fillStyle = colors[0];
    c.fillRect(0, 0, w * Math.min(1, lastY / depth), 2.5);
    for (let j = 0; j < 2; j++) {
      c.save();
      if (j) {
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      // Different depths drift at different speeds as the user scrolls.
      for (let i = 0; i < (w < 700 ? 8 : 15); i++) {
        const k = i + 17 * j,
          offset = lastY * (0.16 + 0.08 * (i % 4));
        const y =
          ((((k * 137 + t * (8 + (i % 5) * 3) - offset) % (h + 100)) +
            h +
            100) %
            (h + 100)) -
          50;
        const x = margin * (0.46 + 0.34 * Math.sin(k * 4 + t * 0.68));
        c.globalAlpha = 0.54 + 0.22 * Math.cos(t * 1.7 + i);
        const radius = (w < 700 ? 3 : 5) + (i % 4 === 0 ? margin * 0.13 : 0);
        if (i % 5 === 3 && w > 700) {
          c.save();
          c.translate(x, y);
          c.rotate(0.34 * Math.sin(t * 0.7 + i));
          c.lineWidth = 2.7;
          for (let l = 0; l < 4; l++) {
            c.beginPath();
            c.moveTo(0, l * 9);
            c.bezierCurveTo(-13, 5 + l * 9, 13, 4 + l * 9, 0, 9 + l * 9);
            c.strokeStyle = colors[(l + j) % 2];
            c.stroke();
          }
          c.restore();
        } else
          spark(
            c,
            x,
            y,
            radius,
            i % 3 ? t * 0.28 + k : 0.12 * Math.sin(t),
            colors[k % 4],
            i % 3 === 1 ? "foil" : kind,
          );
      }
      c.restore();
    }
    particles = particles.filter((p) => {
      p.life += dt;
      const q = p.life / p.duration;
      if (q >= 1) return false;
      const dist = 1 - (1 - q) ** 3,
        x = p.x + p.dx * dist,
        y = p.y + p.dy * dist + q * q * 52;
      c.globalAlpha = (1 - q) * 0.9;
      if ((kind === "fireworks" || kind === "diwali") && q < 0.45) {
        c.strokeStyle = p.color;
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - p.dx * 0.2, y - p.dy * 0.2);
        c.stroke();
      }
      spark(
        c,
        x,
        y,
        (w < 650 ? 3 : 5) * (1 - q * 0.6),
        p.a + q * 3,
        p.color,
        p.shape,
      );
      return true;
    });
    c.globalAlpha = 1;
  }
  function enter(entries) {
    if (!layer) return;
    let index = 0;
    for (const e of entries) {
      const el = e.target;
      if (!e.isIntersecting) {
        el.classList.remove("fp-lit");
        continue;
      }
      if (el.matches(".foodCard,.steps article,.item,.result,.turn")) {
        animate(
          el,
          [
            { opacity: 0.48, translate: "0 14px", scale: ".98" },
            { opacity: 1, translate: "0 0", scale: "1" },
          ],
          {
            duration: 470,
            delay: Math.min(4, index++) * 62,
            easing: "cubic-bezier(.16,1,.3,1)",
            fill: "backwards",
          },
        );
      }
      el.classList.add("fp-lit");
      if (el.matches("#demo,#steps,#features,.shelf,.stats,.tracker,.hero")) {
        burst(
          ++side % 2,
          Math.min(h * 0.77, Math.max(h * 0.2, e.boundingClientRect.top + 60)),
        );
      }
    }
  }
  function scan(node, remove = false) {
    if (!watch || node.nodeType !== 1) return;
    const take = (el) => (remove ? watch.unobserve(el) : watch.observe(el));
    if (node.matches(selectors)) take(node);
    node.querySelectorAll(selectors).forEach(take);
  }
  function stop() {
    cancelAnimationFrame(frame);
    watch?.disconnect();
    watch = null;
    removeEventListener("scroll", scroll);
    removeEventListener("resize", size);
    layer?.remove();
    layer = null;
    particles = [];
    animations.forEach((a) => a.cancel());
    animations.clear();
    document
      .querySelectorAll(".fp-lit")
      .forEach((e) => e.classList.remove("fp-lit"));
    delete root.dataset.fest;
  }
  function sync() {
    const next = document.querySelector("festival-pass");
    const style =
      next?.querySelector("button span")?.textContent === "MERRY20"
        ? "snow"
        : next?.dataset.theme;
    const enabled = !!palettes[style] && !media.matches;
    if (next && enabled && !next.querySelector(".fp-motion")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fp-motion";
      btn.onclick = () => {
        muted = !muted;
        try {
          localStorage.setItem("twiggy.festive.off", muted ? "1" : "0");
        } catch {}
        sync();
      };
      next.append(btn);
    }
    const btn = next?.querySelector(".fp-motion");
    if (btn) {
      btn.hidden = !enabled;
      const title = muted ? "Enable festive effects" : "Pause festive effects";
      btn.title = title;
      btn.setAttribute("aria-label", title);
      const icon = muted ? "✦" : "";
      btn.dataset.off = String(muted);
      if (btn.textContent !== icon) btn.textContent = icon;
    }
    blocked =
      !enabled ||
      muted ||
      document.body.classList.contains("paused") ||
      document.hidden;
    root.classList.toggle("fp-quiet", muted || media.matches);
    if (layer && (blocked || next !== pass || style !== kind)) stop();
    if (blocked || layer) return;
    pass = next;
    kind = style;
    layer = document.createElement("canvas");
    layer.className = "fp-sky";
    layer.setAttribute("aria-hidden", "true");
    ctx = layer.getContext("2d");
    if (!ctx) {
      layer = null;
      return;
    }
    document.body.append(layer);
    root.dataset.fest = kind;
    size();
    lastY = scrollY;
    travel = 0;
    watch = new IntersectionObserver(enter, { rootMargin: "0px 0px -4% 0px" });
    scan(document.body);
    addEventListener("resize", size);
    addEventListener("scroll", scroll, { passive: true });
    frame = requestAnimationFrame(paint);
  }
  const observer = new MutationObserver((changes) => {
    let needs = false;
    for (const m of changes) {
      if (m.type === "attributes" || m.target.closest?.("festival-pass"))
        needs = true;
      for (const el of m.removedNodes) {
        scan(el, true);
        if (el === pass || el.contains?.(pass)) needs = true;
      }
      for (const el of m.addedNodes) {
        scan(el);
        if (
          el.matches?.("festival-pass") ||
          el.querySelector?.("festival-pass")
        )
          needs = true;
      }
    }
    if (needs) sync();
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  new MutationObserver(sync).observe(document.body, {
    attributes: true,
    attributeFilter: ["class"],
  });
  media.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  document.addEventListener("click", (e) => {
    if (
      !layer ||
      !e.target.closest(
        ".fp-ticket button,.addDish,.love,#surprise,#stack,#tabs button",
      )
    )
      return;
    burst(e.clientX > w / 2, e.clientY);
  });
  sync();
})();
