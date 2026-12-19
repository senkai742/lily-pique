import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { money } from "@/lib/money";
import type { Order } from "./OrdersTable";

const link = "font-medium text-purple-800 underline underline-offset-4";
const heading = "mb-2 text-base font-semibold text-zinc-900";
const panel = "rounded-xl border border-zinc-200 bg-white p-4";

function Contact({ name, phone }: { name: string; phone: string }) {
  const digits = phone.replace(/\D/g, "");
  const whatsapp = digits.replace(/^01(?=\d{9}$)/, "8801");
  return (
    <>
      <p className="font-medium">{name}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 py-2">
        <a className={link} href={`tel:${phone}`}>
          {phone}
        </a>
        {whatsapp && (
          <a className={link} href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
        )}
      </div>
    </>
  );
}

export default function OrderDetails({
  order,
  close,
  onSaved,
}: {
  order: Order;
  close: () => void;
  onSaved: (value: string | null) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [copy, setCopy] = useState("Copy address");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const address = [order.address, order.city, order.district, order.postal_code].filter(Boolean).join(", ");
  const total = Number(order.grand_total);
  const closed = ["cancelled", "delivered"].includes(order.status.toLowerCase());
  const hasRecipient = order.recipient_name && order.recipient_phone;
  const name = order.first_name + " " + order.last_name;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const time = new FormData(event.currentTarget).get("time");
    setMessage("");
    setSaving(true);
    try {
      const response = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed_delivery_time: time }),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      onSaved(data.confirmed_delivery_time);
      setMessage(data.confirmed_delivery_time ? "Time saved." : "Confirmation cleared.");
    } catch {
      setMessage("Couldn’t save the time. Refresh the order and try again.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <dialog
      ref={ref}
      onClose={close}
      aria-labelledby="order-title"
      className="fixed inset-0 m-auto max-h-[92dvh] w-[94vw] max-w-3xl overflow-y-auto overscroll-contain rounded-2xl bg-zinc-50 text-sm text-zinc-700 shadow-xl backdrop:bg-black/40 [overflow-wrap:anywhere]"
    >
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200 bg-white px-5 py-3">
        <div>
          <h2 id="order-title" className="text-lg font-semibold text-zinc-900">
            Order #{order.id.slice(0, 8).toUpperCase()} {order.vip_member && "· VIP priority"}
          </h2>
          <p className="text-xs capitalize">
            {order.status} ·{" "}
            {new Date(order.created_at).toLocaleString("en-GB", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Dhaka",
            })}{" "}
            (Dhaka)
          </p>
        </div>
        <button
          className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-zinc-100"
          aria-label="Close order"
          onClick={() => ref.current?.close()}
        >
          <X size={20} />
        </button>
      </header>
      <div className="grid gap-4 p-3 sm:grid-cols-2 sm:p-5">
        <section className={panel}>
          <h3 className={heading}>Delivery · {order.delivery_date || "Unscheduled"}</h3>
          <p className="whitespace-pre-line">{address || "Address unavailable"}</p>
          {order.delivery_zone && (
            <p className="mt-1 capitalize text-zinc-500">{order.delivery_zone} Dhaka</p>
          )}
          {address && (
            <div className="my-3 flex flex-wrap gap-3">
              <button
                className={link}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(address);
                    setCopy("Copied");
                  } catch {
                    setCopy("Select address to copy");
                  }
                }}
              >
                {copy}
              </button>
              <a
                className={link}
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address + ", Bangladesh")}`}
                target="_blank"
                rel="noreferrer"
              >
                Google Maps
              </a>
            </div>
          )}
          <p className="mt-3 border-t border-zinc-100 pt-3">
            Requested time · {order.preferred_delivery_time || "No preference"}
          </p>
          <p className="mt-1 font-medium">Confirmed time · {order.confirmed_delivery_time || "Not set"}</p>
          {!closed && (
            <form onSubmit={save} className="mt-3">
              <label className="text-xs">
                Agreed time in Dhaka (leave blank to clear)
                <input
                  name="time"
                  maxLength={120}
                  defaultValue={order.confirmed_delivery_time || ""}
                  placeholder="e.g. 2–4 PM"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-base"
                />
              </label>
              <button
                disabled={saving}
                className="mt-2 rounded-lg bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save time"}
              </button>
              <p role="status" className="mt-1 text-xs">
                {message}
              </p>
            </form>
          )}
        </section>
        <section className={panel}>
          <h3 className={heading}>Customer</h3>
          <Contact name={name} phone={order.phone} />
          <a className={link} href={`mailto:${order.email}`}>
            {order.email}
          </a>
          <h3 className={heading + " mt-5"}>Recipient</h3>
          {hasRecipient ? (
            <Contact name={order.recipient_name!} phone={order.recipient_phone!} />
          ) : (
            <p>Use customer contact</p>
          )}
          <h3 className={heading + " mt-5"}>Special instructions</h3>
          <p className="whitespace-pre-wrap">{order.note || "None"}</p>
          {order.vip_member && (
            <>
              <h3 className={heading + " mt-5"}>VIP note card</h3>
              <p className="whitespace-pre-wrap">{order.note_card_message || "No message provided"}</p>
            </>
          )}
        </section>
        <section className={panel}>
          <h3 className={heading}>Ordered products</h3>
          {order.order_items?.map((item) => (
            <div key={item.id} className="flex items-center gap-3 border-t border-zinc-100 py-3">
              {item.image && (
                <Image
                  src={item.image}
                  alt=""
                  width={44}
                  height={56}
                  className="h-14 w-11 rounded-lg object-cover"
                />
              )}
              <div className="flex-1">
                <p className="font-medium">{item.product_name}</p>
                {item.color}
                <p>
                  {item.quantity} × {money(Number(item.price))}
                </p>
              </div>
              <strong>{money(item.price * item.quantity)}</strong>
            </div>
          ))}
        </section>
        <section className={panel}>
          <h3 className={heading}>Payment</h3>
          <p className="mb-3 capitalize">
            {order.payment_method === "cod" ? "Cash on delivery" : order.payment_method} ·{" "}
            {order.payment_status}
          </p>
          <dl className="space-y-2 tabular-nums">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{money(Number(order.subtotal))}</dd>
            </div>
            {order.vip_discount > 0 && (
              <div className="flex justify-between">
                <dt>VIP discount</dt>
                <dd>−{money(Number(order.vip_discount))}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt>Delivery</dt>
              <dd>{money(Number(order.shipping))}</dd>
            </div>
            <div className="flex justify-between border-t border-zinc-200 pt-2">
              <dt>Total</dt>
              <dd>{money(total)}</dd>
            </div>
            <div className="flex justify-between font-semibold">
              <dt>Balance due</dt>
              <dd>{money(order.status === "cancelled" || order.payment_status === "paid" ? 0 : total)}</dd>
            </div>
          </dl>
        </section>
      </div>
    </dialog>
  );
}
