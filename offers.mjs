// Campaigns use Indian calendar days. Lead and tail are inclusive day offsets.
const day = 86400000,
  ist = 19800000;
const campaigns = [
  [
    1,
    1,
    6,
    2,
    "New Year",
    "NY",
    "New year, new cravings. Save the first bite for someone you love.",
    "fireworks",
  ],
  [
    1,
    13,
    5,
    0,
    "Lohri",
    "LOHRI",
    "A warm bowl, a crackling fire and one more bite of gajak.",
    "ember",
  ],
  [
    1,
    26,
    5,
    0,
    "Republic Day",
    "INDIA",
    "Six cities, one table. Try a taste of another city.",
    "garden",
  ],
  [
    2,
    14,
    7,
    0,
    "Valentine’s Day",
    "HEART",
    "Two spoons, one brownie. Who gets the last bite?",
    "heart",
  ],
  [
    5,
    28,
    5,
    0,
    "Burger Day",
    "STACK",
    "Build a tall burger and bring a bigger appetite.",
    "ember",
  ],
  [
    8,
    15,
    6,
    0,
    "Independence Day",
    "AZADI",
    "Celebrate the flavours of India, one thali at a time.",
    "garden",
  ],
  [
    10,
    31,
    6,
    0,
    "Halloween",
    "TREAT",
    "No tricks tonight. Just a little extra dessert.",
    "ember",
  ],
  [
    12,
    25,
    10,
    0,
    "Christmas",
    "MERRY",
    "Pass the cake around. There’s always room for one more.",
    "garden",
  ],
];
// India dates (MM-DD), Holi and Diwali. Extend after 2030.
// https://www.timeanddate.com/holidays/india/holi
// https://www.timeanddate.com/holidays/india/diwali
const dates = {
  2026: ["03-04", "11-08"],
  2027: ["03-22", "10-29"],
  2028: ["03-11", "10-17"],
  2029: ["03-01", "11-05"],
  2030: ["03-20", "10-26"],
};
export function offers(now = Date.now()) {
  const regular = recurring(now);
  const local = new Date(now + ist).toISOString();
  const year = local.slice(0, 4);
  const index = dates[year]?.indexOf(local.slice(5, 10)) ?? -1;
  if (index < 0) return regular;
  const holi = index === 0;
  return {
    name: (holi ? "Holi " : "Diwali ") + year,
    theme: holi ? "holi" : "diwali",
    when: "Today",
    quote: holi ? "Rang on your cheeks, gujiya on your plate. Happy Holi!"
      : "Light the diyas, pass the mithai. Happy Diwali!",
    end: (Math.floor((now + ist) / day) + 1) * day - ist,
    // Keep overlapping promotions redeemable until their own expiry.
    coupons: [
      { code: holi ? "HOLI20" : "DIWALI20", percent: 20, min: 299, cap: 150 },
      ...regular.coupons,
    ],
  };
}
function recurring(now) {
  const year = new Date(now + ist).getUTCFullYear();
  const standard = { code: "PEACH10", percent: 10, min: 199, cap: 60 };
  let next = Infinity;
  for (const y of [year, year + 1]) {
    for (const [
      month,
      date,
      lead,
      tail,
      name,
      stem,
      quote,
      theme,
    ] of campaigns) {
      const event = Date.UTC(y, month - 1, date) - ist,
        start = event - lead * day,
        end = event + (tail + 1) * day;
      if (now < start) next = Math.min(next, start);
      if (now < start || now >= end) continue;
      const days = Math.ceil((event - now) / day);
      const code = month === 1 && date === 1 ? stem + y : stem + "20";
      return {
        name: name + " " + y,
        quote,
        theme,
        when:
          days > 0
            ? "In " + days + " day" + (days === 1 ? "" : "s")
            : days === 0
              ? "Today"
              : "Celebration continues",
        end,
        coupons: [{ code, percent: 20, min: 299, cap: 150 }, standard],
      };
    }
  }
  return {
    name: "Peach Kitchen",
    quote: "Something delicious is always in season.",
    theme: "peach",
    when: "Everyday offer",
    end: next,
    coupons: [standard],
  };
}
export function price(subtotal, code, now = Date.now()) {
  if (code === undefined || code === "")
    return { subtotal, discount: 0, total: subtotal };
  const deal = offers(now).coupons.find(
    (o) => o.code === code.trim().toUpperCase(),
  );
  if (!deal) throw Error("Unknown or expired coupon. Choose a current offer.");
  if (subtotal < deal.min)
    throw Error(
      "Minimum order ₹" +
        deal.min +
        ". Add ₹" +
        (deal.min - subtotal) +
        " more.",
    );
  const discount = Math.min(
    deal.cap,
    Math.floor((subtotal * deal.percent) / 100),
  );
  return { subtotal, coupon: deal.code, discount, total: subtotal - discount };
}
export function verifyPrice(subtotal, preview, now) {
  const bill = price(subtotal, preview.coupon, now);
  if (
    preview.total !== bill.total ||
    (preview.subtotal ?? preview.total) !== subtotal ||
    (preview.discount ?? 0) !== bill.discount
  )
    throw Error("Total changed. Review again.");
  return bill;
}
// Round cumulative shares so the last payer absorbs at most the rounding remainder.
export function splitCharge(order) {
  let before = 0;
  const net = (x) =>
    order.discount ? Math.round((x * order.total) / order.subtotal) : x;
  return (amount) => {
    const due = net(before + amount) - net(before);
    before += amount;
    return due;
  };
}
