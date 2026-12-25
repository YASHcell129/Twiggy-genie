import React, { useState, useEffect } from "react";
export function Receipt({ bill }) {
  if (!bill?.discount) return null;
  return (
    <div className="fp-bill">
      <div className="line">
        <span>Subtotal</span>₹{bill.subtotal}
      </div>
      <div className="line">
        <strong>{bill.coupon} applied</strong>
        <b>−₹{bill.discount}</b>
      </div>
      <div className="line">
        <b>After discount</b>
        <strong>₹{bill.total}</strong>
      </div>
    </div>
  );
}
export function CouponPanel({
  api,
  act,
  busy,
  refresh,
  preview,
  subtotal,
  proceed,
}) {
  const [text, set] = useState(""),
    [deals, list] = useState([]),
    [error, notice] = useState("");
  useEffect(() => {
    let live = true;
    function load() {
      api("/offers")
        .then((x) => {
          if (live) list(x.coupons);
        })
        .catch(() => {});
    }
    load();
    const t = setInterval(load, 60000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);
  function apply(coupon) {
    act(async () => {
      notice("");
      try {
        const bill = await api("/api/tools/preview_order", { coupon });
        const u = await refresh();
        if (u.preview?.confirmation_id !== bill.confirmation_id)
          throw Error("Cart changed. Review again.");
        set("");
      } catch (e) {
        notice(e.message);
      }
    });
  }
  return (
    <>
      <div className="fp-coupon">
        <strong>✦ Offers for this order</strong>
        <div className="fp-choices">
          {deals.map((d) => {
            const gap = d.min - subtotal;
            return (
              <button
                type="button"
                key={d.code}
                disabled={busy || gap > 0 || preview?.coupon === d.code}
                onClick={() => apply(d.code)}
              >
                <b>
                  {d.code} · {d.percent}% off
                </b>
                <span>
                  Up to ₹{d.cap} · Min ₹{d.min}
                </span>
                <strong>
                  {gap > 0
                    ? "Add ₹" + gap + " more"
                    : preview?.coupon === d.code
                      ? "Applied ✓"
                      : "Save ₹" +
                        Math.min(
                          d.cap,
                          Math.floor((subtotal * d.percent) / 100),
                        ) +
                        " →"}
                </strong>
              </button>
            );
          })}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) apply(text.trim());
          }}
        >
          <input
            aria-label="Coupon code"
            placeholder="Coupon code"
            autoComplete="off"
            maxLength={32}
            value={text}
            onChange={(e) => {
              set(e.target.value);
              notice("");
            }}
          />
          <button disabled={busy || !text.trim()}>Apply</button>
        </form>
        {error && <div role="alert">{error}</div>}
        {preview?.coupon && (
          <button type="button" disabled={busy} onClick={() => apply("")}>
            Remove {preview.coupon} ×
          </button>
        )}
        <small>One code per order. Budget limits use the subtotal.</small>
      </div>
      <div aria-live="polite">
        <Receipt bill={preview} />
      </div>
      <button className="primary" disabled={busy || !preview} onClick={proceed}>
        Continue to demo payment · ₹{preview?.total ?? subtotal}
      </button>
    </>
  );
}
