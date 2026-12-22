"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import CardFields from "../CardFields";
import { money } from "@/lib/money";

type Details = {
  code: string;
  rejected: boolean;
  pickup: boolean;
  zone: string;
  subtotal: number;
  inside: number;
  outside: number;
  original: number;
};
const field = "block w-full rounded-xl border border-primary/40 bg-white p-3 text-base";
async function respond(action: string, form = new FormData()) {
  form.set("token", location.hash.slice(1));
  form.set("action", action);
  const res = await fetch("/api/aiub/respond", { method: "POST", body: form });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || "We couldn’t process your request. Try again.");
  return data;
}
export default function ResponsePage() {
  const [order, setOrder] = useState<Details | null>(null);
  const [zone, setZone] = useState("inside");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    respond("read")
      .then((data) => {
        if (active) {
          setOrder(data);
          setZone(data.zone);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  async function send(action: string, form?: FormData) {
    if (busy || (action === "cancel" && !confirm("Cancel this entire order?"))) return;
    setBusy(true);
    setError("");
    try {
      const data = await respond(action, form);
      setMessage(data.message);
      setOrder(null);
      history.replaceState(history.state, "", location.pathname);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  const shipping = order ? (zone === "inside" ? order.inside : order.outside) : 0;
  const total = order ? Math.round((order.subtotal + shipping) * 100) / 100 : 0;
  return (
    <main className="mx-auto max-w-lg px-4 py-12">
      <h1 className="mb-4 font-serif text-3xl">AIUBian Offer</h1>
      {order ? (
        <form
          className="space-y-5 rounded-2xl bg-white p-5 shadow-sm"
          onSubmit={(e) => {
            e.preventDefault();
            void send(order.rejected ? "accept" : "replace", new FormData(e.currentTarget));
          }}
        >
          <p className="text-sm font-semibold">Order #{order.code}</p>
          {order.rejected ? (
            <>
              <h2 className="font-serif text-2xl">Review your revised total</h2>
              <p>
                We couldn’t verify your AIUB ID. Your order is on hold until you decide. Any VIP discount
                stays in place.
              </p>
              {order.pickup && (
                <>
                  <p>
                    Free campus pickup is unavailable. Choose a delivery area and enter your address to
                    continue.
                  </p>
                  <select
                    aria-label="Delivery area"
                    className={field}
                    name="zone"
                    value={zone}
                    onChange={(e) => setZone(e.target.value)}
                  >
                    <option value="inside">Inside Dhaka</option>
                    <option value="outside">Outside Dhaka</option>
                  </select>
                  {Object.entries({
                    address: "Street address",
                    city: "City",
                    district: "District",
                    postal_code: "Postal code",
                  }).map(([key, label]) => (
                    <label key={key} className="block">
                      {label}
                      <input className={field} name={key} required maxLength={500} />
                    </label>
                  ))}
                </>
              )}
              <div className="space-y-2 rounded-xl bg-secondary/25 p-4">
                <p>Original total · {money(order.original)}</p>
                <p>Products · {money(order.subtotal)}</p>
                <p>Delivery · {money(shipping)}</p>
                <strong>New total · {money(total)}</strong>
              </div>
              <input type="hidden" name="total" value={total} />
            </>
          ) : (
            <>
              <p>Please upload a clearer photo of your full AIUB ID for this order.</p>
              <CardFields />
            </>
          )}
          <button
            disabled={busy}
            className="w-full rounded-full bg-text px-4 py-3 font-semibold text-white disabled:opacity-60"
          >
            {busy
              ? "Please wait…"
              : order.rejected
                ? "Accept " + money(total) + " and continue"
                : "Submit new photo"}
          </button>
          <button
            type="button"
            disabled={busy}
            className="w-full py-2 text-red-800"
            onClick={() => send("cancel")}
          >
            Cancel order
          </button>
        </form>
      ) : (
        <p role="status">{message || (!error && "Checking your link…")}</p>
      )}
      {error && (
        <p className="mt-4 text-red-800" role="alert">
          {error}
        </p>
      )}
      <Link href="/contact" className="mt-6 inline-block underline">
        Contact LilyPique
      </Link>
    </main>
  );
}
