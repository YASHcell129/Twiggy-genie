const $ = (s) => document.querySelector(s);
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const paused = () =>
  reduce.matches || document.body.classList.contains("paused");
const image = (n) => "/plate" + n + ".webp";
const samples = [
  ["Masala Dosa", 0],
  ["Paneer Tikka Salad", 1],
  ["Biryani", 2],
  ["Hakka Noodles", 3],
  ["Pav Bhaji", 6],
  ["Pani Puri", 7],
  ["Gulab Jamun", 12],
  ["Butter Chicken", 11],
];
const features = [
  [
    "Voice ordering",
    "Say it in your own words",
    "Speak in Hindi, English or Hinglish. Try “Ek masala dosa aur do veg thali add karo.”",
    0,
  ],
  [
    "Food memory",
    "Pick up where you left off",
    "Let past meals guide your next pick. Pause memory whenever you want.",
    2,
  ],
  [
    "Budget planner",
    "Make every rupee count",
    "Choose a spending limit and explore combinations that leave room for dessert.",
    12,
  ],
  [
    "Group table",
    "One link, one table",
    "Invite friends to add their own dishes to a shared order.",
    6,
  ],
  [
    "Split bills",
    "Keep track of who owes what",
    "See individual shares and record settlements after the host pays in the demo.",
    3,
  ],
  [
    "Safety shield",
    "Set your preferences",
    "Genie checks menu labels against your diet and listed allergens. Always verify ingredients yourself.",
    10,
  ],
  [
    "Live tracking",
    "Follow every step",
    "See each simulated order move from preparation to delivery on an animated map.",
    11,
  ],
  [
    "Mystery box",
    "Leave the choice to Genie",
    "Open a surprise pick based on your profile and spending limit.",
    7,
  ],
];
function button(text, fn) {
  const b = document.createElement("button");
  b.textContent = text;
  b.onclick = fn;
  return b;
}
const stage = $("#stage");
if (!reduce.matches)
  import("/burger.min.js").catch(() => ($("#stack").hidden = true));
else $("#stack").hidden = true;
$("#stack").onclick = (e) => {
  stage.dataset.open = stage.dataset.open === "1" ? "0" : "1";
  e.currentTarget.textContent =
    stage.dataset.open === "1" ? "↓ Stack it" : "↑ Unstack";
};
$("#pause").onclick = (e) => {
  const stop = document.body.classList.toggle("paused");
  e.currentTarget.textContent = stop ? "Resume" : "II";
  e.currentTarget.setAttribute(
    "aria-label",
    stop ? "Resume animations" : "Pause animations",
  );
};
fetch("/me")
  .then((r) => {
    if (r.ok && r.headers.get("content-type")?.includes("application/json"))
      $("#signin").textContent = "Dashboard";
  })
  .catch(() => {});
for (let i = 0; i < 2; i++)
  for (const [name, n] of samples) {
    const b = button(name, () => {
      $("#demo").scrollIntoView();
      search(name, true);
    });
    const img = new Image();
    img.alt = "";
    img.src = image(n);
    b.prepend(img);
    if (i) {
      b.tabIndex = -1;
      b.setAttribute("aria-hidden", "true");
    }
    $("#belt").append(b);
  }
features.forEach(([label, title, about, img], i) => {
  const b = button(label, () => {
    for (const tab of $("#tabs").children)
      tab.setAttribute("aria-pressed", String(tab === b));
    $("#feature").innerHTML =
      '<img alt="" src="' +
      image(img) +
      '"><div><h3>' +
      title +
      "</h3><p>" +
      about +
      "</p></div>";
    const examples = [
      "Listening · Hindi + English",
      "Recent favourite · Masala Dosa",
      "₹500 budget · ₹272 meal · ₹228 left",
      "Yash + Sneha · 2 dishes",
      "₹480 shared equally · ₹240 each",
      "Peanut listed · Dish blocked",
      "Preparing → On the way → Delivered",
      "Tap for a surprise pick",
    ];
    const visual = document.createElement("div");
    visual.className = "visual v" + i;
    if (i === 7)
      visual.append(
        button(examples[i], () => {
          $("#demo").scrollIntoView();
          $("#surprise").click();
        }),
      );
    else {
      visual.textContent = examples[i];
      const bar = document.createElement("span");
      for (let n = 0; n < 7; n++) {
        const line = document.createElement("i");
        line.style.animationDelay = -n * 0.17 + "s";
        bar.append(line);
      }
      visual.prepend(bar);
    }
    $("#feature div").append(visual);
  });
  $("#tabs").append(b);
  if (!i) b.click();
});
const observer = new IntersectionObserver((entries) => {
  for (const e of entries)
    if (e.isIntersecting) {
      observer.unobserve(e.target);
      if (paused()) continue;
      e.target.animate(
        [
          { opacity: 0, transform: "translateY(26px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 650, easing: "ease-out" },
      );
      if (e.target.matches(".stats"))
        for (const s of e.target.querySelectorAll("strong")) {
          const total = Number(s.textContent),
            start = performance.now();
          function count(t) {
            const q = Math.max(0, Math.min(1, (t - start) / 1000));
            s.textContent = Math.round(
              total * (1 - (1 - q) ** 3),
            ).toLocaleString("en-IN");
            if (q < 1) requestAnimationFrame(count);
          }
          requestAnimationFrame(count);
        }
    }
});
document
  .querySelectorAll(".reveal,.stats")
  .forEach((el) => observer.observe(el));
let menu,
  latest = "Dosa under ₹300",
  timer;
const city = $("#city"),
  reply = $("#reply");
function search(text, switchCity = false) {
  latest = text;
  if (!menu) return;
  const q = text
    .toLowerCase()
    .replace(/panner/g, "paneer")
    .replace(/(\d),(?=\d{3})/g, "$1");
  const max = Number(q.match(/\d+/)?.[0] ?? Infinity);
  const random = q.includes("surprise");
  const words =
    q
      .replace(/non[ -]?veg(etarian)?/g, "")
      .match(/[a-z]+/g)
      ?.filter(
        (w) =>
          !"show me a an some please under below up to rs rupees ke andar mein mai ki dishes dish dikhao veg vegetarian spicy spicywala chahiye"
            .split(" ")
            .includes(w),
      ) || [];
  function matches(c) {
    const unique = new Map();
    for (const d of menu[c]
      .slice()
      .sort((a, b) => b[4] - a[4] || a[1] - b[1])) {
      const [name, price, spice, diet] = d;
      if (
        !random &&
        (price >= max ||
          (/spicy/.test(q) && spice < 4) ||
          (/non[ -]?veg/.test(q)
            ? diet === "veg"
            : /\bveg/.test(q) && diet !== "veg") ||
          !words.every((w) => name.toLowerCase().includes(w)))
      )
        continue;
      const key = name.split(" (")[0];
      if (!unique.has(key)) unique.set(key, d);
    }
    return Array.from(unique.values());
  }
  let rows = matches(city.value);
  if (switchCity && !rows.length) {
    const c = Object.keys(menu).find((c) => matches(c).length);
    if (c) {
      city.value = c;
      rows = matches(c);
    }
  }
  if (random && rows.length)
    rows = [rows[Math.floor(Math.random() * rows.length)]];
  $("#question").textContent = text + " · " + city.value;
  clearTimeout(timer);
  reply.textContent = "✦ Checking the menu…";
  timer = setTimeout(
    () => {
      reply.textContent = rows.length
        ? random
          ? "✦ Your surprise pick"
          : "✦ " +
            (rows.length > 2
              ? "Two of " + rows.length + " matches"
              : "Here’s what I found")
        : "No match here. Try another dish, city or budget.";
      for (const [name, price, spice, diet, rating] of rows.slice(0, 2)) {
        const div = document.createElement("div");
        div.className = "result";
        const line = document.createElement("div");
        line.textContent = name;
        const small = document.createElement("small");
        small.textContent =
          "★ " + rating + " · " + diet + " · Spice " + spice + "/5";
        line.append(document.createElement("br"), small);
        const b = document.createElement("b");
        b.textContent = "₹" + price;
        const pic = [
          ...samples,
          ["Dosa", 0],
          ["Idli", 4],
          ["Medu Vada", 5],
          ["Brownie", 13],
          ["Dal Makhani", 8],
          ["Rice", 15],
          ["Salad", 10],
          ["Paneer Butter", 14],
        ].find(([key]) => name.includes(key));
        if (pic) {
          const img = new Image();
          img.src = image(pic[1]);
          img.alt = "";
          div.append(img);
        }
        div.append(line, b);
        reply.append(div);
      }
    },
    paused() ? 0 : 380,
  );
}
fetch("/tasting.json")
  .then((r) => r.json())
  .then((data) => {
    menu = data;
    for (const c of Object.keys(menu)) city.add(new Option(c, c));
    search(latest);
  })
  .catch(() => (reply.textContent = "Menu unavailable. Refresh to retry."));
city.onchange = () => search(latest);
$("#ask").onsubmit = (e) => {
  e.preventDefault();
  const q = $("#query");
  if (q.value.trim()) search(q.value.trim());
  q.value = "";
};
for (const b of document.querySelectorAll(".chips button"))
  b.onclick = () => search(b.textContent);
function sparkle(source) {
  if (paused()) return;
  const { x, y, width, height } = source.getBoundingClientRect();
  for (let i = 0; i < 14; i++) {
    const dot = document.createElement("span");
    dot.textContent = i % 2 ? "✦" : "•";
    const angle = (2 * Math.PI * i) / 14;
    Object.assign(dot.style, {
      position: "fixed",
      left: x + width / 2 + "px",
      top: y + height / 2 + "px",
      pointerEvents: "none",
      color: ["#ff6732", "#f3a01e", "#8c391a"][i % 3],
      zIndex: 5,
    });
    document.body.append(dot);
    const a = dot.animate(
      [
        { opacity: 1 },
        {
          opacity: 0,
          transform:
            "translate(" +
            Math.cos(angle) * 115 +
            "px," +
            Math.sin(angle) * 95 +
            "px) rotate(100deg)",
        },
      ],
      { duration: 650, easing: "ease-out" },
    );
    a.onfinish = () => dot.remove();
  }
}
for (const el of document.querySelectorAll("#stack,#surprise"))
  el.addEventListener("click", () => sparkle(el));
