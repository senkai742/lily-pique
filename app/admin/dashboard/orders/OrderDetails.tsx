import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CalendarDays, ChevronDown, Copy, MapPin, MessageCircle, Phone, X } from "lucide-react";
import { money } from "@/lib/money";
import type { Order } from "./OrdersTable";

const action = "inline-flex min-h-11 items-center gap-2 font-medium text-[#70416b] hover:underline";
const summary =
  "group flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-zinc-900 [&::-webkit-details-marker]:hidden";
const chevron = <ChevronDown size={17} className="shrink-0 text-zinc-500 group-open:rotate-180" />;

export function deliveryDate(date: string | null) {
  if (!date) return "Unscheduled";
  return new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function Contact({ name, phone }: { name: string; phone: string }) {
  const whatsapp = phone.replace(/\D/g, "").replace(/^01(?=\d{9}$)/, "8801");
  return (
    <div>
      <p className="text-base font-semibold text-zinc-900">{name}</p>
      <div className="flex flex-wrap gap-x-5">
        <a className={action} href={`tel:${phone}`}>
          <Phone size={16} />
          {phone}
        </a>
        {whatsapp && (
          <a className={action} href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">
            <MessageCircle size={16} />
            WhatsApp
          </a>
        )}
      </div>
    </div>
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
  const [editing, setEditing] = useState(false);
  const [copy, setCopy] = useState("Copy address");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    ref.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  const address = [
    order.address,
    order.city,
    order.city?.trim().toLowerCase() === order.district?.trim().toLowerCase() ? null : order.district,
    order.postal_code,
  ]
    .filter(Boolean)
    .join(", ");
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
      setEditing(false);
      setMessage(data.confirmed_delivery_time ? "Time saved." : "Confirmation cleared.");
    } catch {
      setMessage("Couldn’t save the time. Refresh the order and try again.");
    } finally {
      setSaving(false);
    }
  }
  const due = order.status === "cancelled" || order.payment_status === "paid" ? 0 : total;
  const confirmed = order.confirmed_delivery_time;
  const requested = order.preferred_delivery_time;
  return (
    <dialog
      ref={ref}
      onClose={close}
      aria-labelledby="order-title"
      className="fixed inset-0 m-auto h-dvh max-h-dvh w-screen max-w-none overflow-y-auto overscroll-contain bg-white text-sm text-zinc-700 shadow-xl outline-none backdrop:bg-black/40 sm:h-auto sm:max-h-[90dvh] sm:max-w-xl sm:rounded-2xl [overflow-wrap:anywhere]"
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-zinc-100 bg-white px-4 py-3 sm:px-6">
        <div>
          <h2 id="order-title" className="text-lg font-semibold text-zinc-900">
            Order #{order.id.slice(0, 8).toUpperCase()}
          </h2>
          <p className="capitalize text-zinc-600">
            {order.status}
            {order.vip_member && <span className="font-medium text-purple-800"> · VIP priority</span>}
          </p>
        </div>
        <button
          aria-label="Close order"
          onClick={() => ref.current?.close()}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-zinc-100 focus-visible:ring-2 focus-visible:ring-purple-500"
        >
          <X size={19} />
        </button>
      </header>
      <div className="divide-y divide-zinc-200 px-4 pb-8 sm:px-6">
        <section className="py-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-900">
              <CalendarDays size={18} className="shrink-0 text-[#70416b]" />
              {deliveryDate(order.delivery_date)}
            </h3>
            {!closed && !editing && (
              <button
                className={action + " shrink-0"}
                onClick={() => {
                  setMessage("");
                  setEditing(true);
                }}
              >
                {confirmed ? "Edit time" : "Set time"}
              </button>
            )}
          </div>
          {confirmed && <p className="font-medium text-emerald-800">Confirmed · {confirmed}</p>}
          {requested && <p>Requested · {requested}</p>}
          {!closed && editing && (
            <form onSubmit={save} className="my-2 space-y-2 rounded-xl bg-zinc-50 p-3">
              <label className="block font-medium">
                Confirmed time (Dhaka)
                <input
                  name="time"
                  maxLength={120}
                  defaultValue={confirmed || ""}
                  placeholder="e.g. 2–4 PM"
                  required={!confirmed}
                  className="mt-2 block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base"
                />
              </label>
              {confirmed && <p>Leave blank to clear the time.</p>}
              <button
                disabled={saving}
                className="min-h-11 rounded-lg bg-zinc-900 px-4 text-white disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save time"}
              </button>
              <button
                type="button"
                disabled={saving}
                className="ml-4 min-h-11"
                onClick={() => {
                  setEditing(false);
                  setMessage("");
                }}
              >
                Cancel
              </button>
            </form>
          )}
          <p role="status">{message}</p>
          <div className="mt-3">
            {hasRecipient && <p className="mb-1 text-zinc-500">Recipient</p>}
            <Contact name={order.recipient_name || name} phone={order.recipient_phone || order.phone} />
          </div>
          <p className="mt-1 whitespace-pre-line text-base leading-6 text-zinc-900">
            {address || "Address unavailable"}
          </p>
          {order.delivery_zone && (
            <p className="mt-1 capitalize text-zinc-500">{order.delivery_zone} Dhaka</p>
          )}
          {address && (
            <div className="flex flex-wrap gap-x-5">
              <button
                className={action}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(address);
                    setCopy("Copied");
                  } catch {
                    setCopy("Select address to copy");
                  }
                }}
              >
                <Copy size={15} />
                {copy}
              </button>
              <a
                className={action}
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address + ", Bangladesh")}`}
                target="_blank"
                rel="noreferrer"
              >
                <MapPin size={16} />
                Maps
              </a>
            </div>
          )}
          {order.note && (
            <p className="mt-2 whitespace-pre-wrap rounded-xl bg-amber-50 p-3 text-amber-950">
              <strong className="block">Instructions</strong>
              {order.note}
            </p>
          )}
        </section>
        <section className="py-4">
          <h3 className="mb-3 font-semibold text-zinc-900">Items to prepare</h3>
          <ul className="space-y-3">
            {order.order_items?.map((item) => (
              <li key={item.id} className="flex items-center gap-3">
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
                  <p className="font-medium text-zinc-900">
                    {item.quantity} × {item.product_name}
                  </p>
                  <p className="text-zinc-600">
                    {item.color}
                    {item.quantity > 1 && ` · ${money(Number(item.price))} each`}
                  </p>
                </div>
                <span>{money(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>
          {order.note_card_message && (
            <p className="mt-3 whitespace-pre-wrap rounded-xl bg-purple-50 p-3">
              <strong className="block">VIP note card</strong>
              {order.note_card_message}
            </p>
          )}
        </section>
        <details>
          <summary className={summary}>
            <span>
              {due ? "Balance due" : "Order total"}
              <span className="block text-sm font-normal capitalize text-zinc-600">
                {order.payment_method === "cod" ? "Cash on delivery" : order.payment_method} ·{" "}
                {order.payment_status}
              </span>
            </span>
            <span className="ml-auto text-lg">{money(due || total)}</span>
            {chevron}
          </summary>
          <dl className="space-y-2 pb-4 tabular-nums">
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
              <dd>{money(due)}</dd>
            </div>
          </dl>
        </details>
        <details>
          <summary className={summary}>
            {hasRecipient ? "Ordered by " + name : "Customer & order details"}
            {chevron}
          </summary>
          {hasRecipient && <Contact name={name} phone={order.phone} />}
          <a className={action} href={`mailto:${order.email}`}>
            {order.email}
          </a>
          <p>
            Placed{" "}
            {new Date(order.created_at).toLocaleString("en-GB", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Dhaka",
            })}{" "}
            (Dhaka)
          </p>
        </details>
      </div>
    </dialog>
  );
}
