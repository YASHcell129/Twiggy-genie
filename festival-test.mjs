import assert from "node:assert/strict";
import { offers, price, verifyPrice, splitCharge } from "./offers.mjs";
const at = (day) => Date.parse(day + "T00:00:00+05:30");
const t = at("2026-12-26");
assert.equal(offers(t - 1).coupons[0].code, "MERRY20");
assert.equal(offers(t).coupons[0].code, "NY2027");
assert.equal(offers(at("2027-01-01")).when, "Today");
assert.equal(offers(at("2027-01-04")).coupons.length, 1);
assert.equal(offers(at("2027-12-26")).coupons[0].code, "NY2028");
assert.equal(price(544, " ny2027 ", t).total, 436);
assert.equal(price(299, "NY2027", t).discount, 59);
assert.equal(price(1200, "NY2027", t).discount, 150);
assert.equal(price(1000, "PEACH10", t).discount, 60);
assert.throws(() => price(298, "NY2027", t));
assert.throws(() =>
  verifyPrice(544, price(544, "NY2027", t), at("2027-01-04")),
);
const split = splitCharge(price(544, "NY2027", t));
assert.equal(split(221) + split(180) + split(143), 436);
console.log(
  "PASS calendar, midnight IST, coupon minimum, expiry, cap, rounding and split",
);
const pg = process.argv.includes("--postgres-test");
if (pg && !process.env.DATABASE_URL)
  throw Error("Use a disposable PostgreSQL test database.");
Object.assign(process.env, {
  PORT: "3392",
  DB_PATH: ":memory:",
  OTP_MODE: "terminal",
  GEMINI_API_KEY: "",
});
await import(pg ? "./neon/server.mjs" : "./server.mjs");
const base = "http://127.0.0.1:3392/";
async function req(path, body, token, status = 200) {
  const r = await fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  assert.equal(r.status, status, JSON.stringify(data).slice(0, 100));
  return data;
}
async function test() {
  const user = async () =>
    (
      await req("api/eval/token", {
        city: "Bengaluru",
        budget: 5000,
        diet: "veg",
        allergens: [],
      })
    ).token;
  const a = await user(),
    b = await user();
  const tool = (name, args, status) =>
    req("api/tools/" + name, args, a, status);
  const preview = (coupon) => tool("preview_order", { coupon });
  const place = (p, status) =>
    tool("place_order", { confirmation_id: p.confirmation_id }, status);
  await tool("add_to_cart", { dish_id: "D2101", quantity: 2 });
  const first = await preview("PEACH10");
  assert.equal(first.total, 490);
  await tool("preview_order", { coupon: "FAKE" }, 400);
  const full = await preview("");
  assert.equal(full.total, 544);
  await place(first, 400);
  const net = await preview("peach10");
  await place(full, 400);
  const done = await req(
    "chat",
    { text: "yes", checkout: { id: net.confirmation_id, method: "Demo UPI" } },
    a,
  );
  assert.equal(done.order?.total, 490, done.message);
  assert.equal((await req("me", null, a)).orders[0].discount, 54);
  await place(net, 400);
  await tool("add_to_cart", { dish_id: "D2101", quantity: 2 });
  const old = await preview("PEACH10");
  await tool("add_to_cart", { dish_id: "D2101", quantity: 1 });
  await place(old, 400);
  await tool("add_to_cart", { dish_id: "D2101", quantity: 0 });
  const party = (token, data) => req("party", data, token);
  const { key, choices } = await party(a, { action: "create" });
  const dish = choices.find((d) => d.price >= 150).id;
  await party(b, { key, action: "join" });
  await party(a, { key, action: "add", dish });
  const { version } = await party(b, { key, action: "add", dish });
  await party(a, { key, action: "finish", version });
  const bill = await preview("PEACH10");
  const group = await place(bill);
  const share = Math.round(group.total / 2);
  assert.equal((await req("balances", null, b)).owe, share);
  assert.equal((await req("balances", null, a)).due, share);
  await tool("cancel_order", { order_id: group.order_id });
  assert.equal((await req("balances", null, b)).owe, 0);
  await tool("add_to_cart", { dish_id: "D2101", quantity: 8 });
  const high = await preview("PEACH10");
  assert.equal((await place(high)).ask_again, true);
  console.log(
    "PASS apply, invalid code, remove, stale previews, demo payment, receipt, replay, group shares, cancel and high value confirmation",
  );
}
test()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
