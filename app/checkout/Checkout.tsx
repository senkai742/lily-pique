"use client";

import type { Details } from "@/lib/address-book";
import { writeAddress } from "@/app/account/actions";
import { money } from "@/lib/money";
import LoadingButton from "@/app/components/LoadingButton";
import { type CartItem, useCart } from "@/app/context/CartContext";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  additionalItemDeliveryMessage,
  deliveryCharges,
  freeDeliveryMessage,
  getDeliveryCharge,
  orderPolicies,
} from "@/config/order-policy";
import { earliestDeliveryDate, vipDiscount } from "@/config/vip";
import { ArrowLeft, ShoppingBag, CheckCircle2 } from "lucide-react";

function FormField({
  label,
  id,
  type = "text",
  placeholder,
  required = true,
  maxLength,
  half = false,
  defaultValue,
}: {
  label: string;
  id: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  half?: boolean;
  defaultValue?: string;
}) {
  return (
    <div className={half ? "col-span-1" : "col-span-2"}>
      <label htmlFor={id} className="block text-sm font-medium text-text/70 mb-1.5">
        {label} {required && <span className="text-primary">*</span>}
      </label>
      <input
        id={id}
        name={id}
        defaultValue={defaultValue}
        type={type}
        placeholder={placeholder}
        maxLength={maxLength}
        required={required}
        className="w-full rounded-xl border border-primary/20 bg-white px-4 py-3 text-sm text-text outline-none transition-all focus:ring-2 focus:ring-primary/20"
      />
    </div>
  );
}

function SectionHeading({ number, title }: { number: string; title: string }) {
  return (
    <div className="flex items-center gap-3 mb-6">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
        {number}
      </span>
      <h2 className="text-lg font-serif font-semibold text-text">{title}</h2>
    </div>
  );
}

export default function Checkout({ selection }: { selection?: CartItem }) {
  const basket = useCart();
  const cart = selection ? [selection] : basket.cart;
  const cartTotal = selection ? selection.price * selection.quantity : basket.cartTotal;
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deliveryZone, setDeliveryZone] = useState<keyof typeof deliveryCharges>("inside");
  const [account, setAccount] = useState<{ signedIn: boolean; vip: boolean; details: Details | null } | null>(
    null,
  );
  const [gift, setGift] = useState(false);
  const [addressId, setAddressId] = useState("");
  const [save, setSave] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const details = account?.details;
  const address = details?.addresses.find((item) => item.id === addressId);
  const [accountError, setAccountError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let identity: string | undefined;
    async function refreshAccount() {
      try {
        const response = await fetch("/api/account?checkout=1", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Unable to check membership. Refresh checkout before paying.");
        const result = await response.json();
        if (controller.signal.aborted) return;
        const next = result.details?.userId ?? "guest";
        if (identity !== undefined && identity !== next) {
          window.location.reload();
          return;
        }
        if (identity === undefined) {
          const first = result.details?.addresses[0];
          if (first) {
            setAddressId(first.id);
            setDeliveryZone(first.delivery_zone);
          }
        }
        identity = next;
        setAccount(result);
        setAccountError("");
      } catch (error) {
        if (!controller.signal.aborted)
          setAccountError(error instanceof Error ? error.message : "Unable to check membership.");
      }
    }
    void refreshAccount();
    window.addEventListener("focus", refreshAccount);
    return () => {
      controller.abort();
      window.removeEventListener("focus", refreshAccount);
    };
  }, []);
  const discount = vipDiscount(cartTotal, account?.vip === true);
  const unitCount = cart.reduce((count, item) => count + item.quantity, 0);
  const insideCharge = getDeliveryCharge("inside", cartTotal - discount, unitCount);
  const outsideCharge = getDeliveryCharge("outside", cartTotal - discount, unitCount);
  const shipping = deliveryZone === "inside" ? insideCharge : outsideCharge;
  const grandTotal = Math.round((cartTotal - discount + shipping) * 100) / 100;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading || !account || accountError) return;
    setError("");
    setLoading(true);

    const form = e.currentTarget;
    const data = new FormData(form);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: data.get("first_name"),
          last_name: data.get("last_name"),
          email: data.get("email"),
          phone: data.get("phone"),
          address: data.get("address"),
          city: data.get("city"),
          district: data.get("district"),
          postal_code: data.get("postal_code"),
          note: data.get("note"),
          delivery_zone: deliveryZone,
          policy_accepted: data.get("policy_accepted") === "on",
          subtotal: cartTotal,
          shipping,
          grand_total: grandTotal,
          items: cart,
          payment_method: "cod",
          delivery_date: data.get("delivery_date"),
          note_card_message: data.get("note_card_message") ?? "",
          recipient_name: data.get("recipient_name"),
          recipient_phone: data.get("recipient_phone"),
          preferred_delivery_time: data.get("preferred_delivery_time") ?? "",
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Order failed");
      if (result.orderId) {
        setCreatedOrderId(result.orderId);
      }

      if (!selection) basket.clearCart();
      setSubmitted(true);
      if (save && details) {
        data.set("userId", details.userId);
        const selected = new FormData();
        for (const key of ["userId", "label", "address", "city", "district", "postal_code", "delivery_zone"])
          selected.set(key, String(data.get(key) ?? ""));
        const outcome = await writeAddress(selected).catch(() => "error");
        setSaveMessage(
          outcome === "address"
            ? "Delivery address saved."
            : outcome === "duplicate"
              ? "Order placed. That address label is already in use. Add the address in My Account with a different label."
              : "Order placed. We couldn’t save the address. Please try again in My Account.",
        );
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyId = () => {
    if (!createdOrderId) return;
    navigator.clipboard.writeText(createdOrderId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (submitted) {
    const displayId = createdOrderId ? `#${createdOrderId.slice(0, 8).toUpperCase()}` : "";

    return (
      <div className="flex min-h-[75vh] flex-col items-center justify-center gap-6 px-4 py-12 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/50">
          <CheckCircle2 size={40} className="text-emerald-500" />
        </div>
        <div>
          <span className="inline-block rounded-full bg-primary/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
            Order Confirmed
          </span>
          <h1 className="mt-3 text-3xl sm:text-4xl font-serif font-bold text-text">
            Thank You for Your Order!
          </h1>
          <p className="mt-2 text-text/60 max-w-md mx-auto">
            We&apos;ve received your request and will call you soon to confirm delivery details.
          </p>
        </div>

        {saveMessage && <p role="status">{saveMessage}</p>}
        {createdOrderId && (
          <div className="w-full max-w-md rounded-2xl border border-primary/20 bg-white/80 p-5 backdrop-blur-sm shadow-sm text-left">
            <div className="text-xs font-semibold uppercase tracking-wider text-text/50">
              Your Order Reference
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-zinc-50 border border-zinc-200/80 px-4 py-3">
              <div>
                <span className="font-mono text-lg font-bold text-text">{displayId}</span>
                <span className="block text-[11px] text-text/40 font-mono break-all">{createdOrderId}</span>
              </div>
              <button
                type="button"
                onClick={handleCopyId}
                className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-text border border-zinc-200 hover:bg-zinc-100 transition-colors shadow-2xs"
              >
                {copied ? "Copied!" : "Copy ID"}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-text/50">
              Save this ID or your phone number to track your order anytime.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
          {saveMessage && <p role="status">{saveMessage}</p>}
          {createdOrderId && (
            <Link
              href={`/track-order?id=${createdOrderId}`}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white transition-all hover:bg-text hover:-translate-y-0.5 shadow-md"
            >
              Track Order Status
            </Link>
          )}
          <Link
            href="/products"
            className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-white/80 px-6 py-3 text-sm font-semibold text-text transition-all hover:bg-zinc-50 shadow-2xs"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-6 px-4 text-center">
        <ShoppingBag size={56} className="text-primary/30" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-text">Your cart is empty</h1>
          <p className="mt-2 text-text/60">Add some items before checking out.</p>
        </div>
        <Link
          href="/products"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white shadow-md transition-all hover:bg-text hover:-translate-y-0.5"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen aesthetic-bg py-12 px-4">
      <div className="mx-auto max-w-6xl">
        {/* Back */}
        <Link
          href="/products"
          className="mb-8 inline-flex items-center gap-2 text-sm text-text/50 hover:text-primary transition-colors"
        >
          <ArrowLeft size={16} />
          Back to shopping
        </Link>

        <h1 className="mb-10 text-4xl font-serif font-bold text-text">Checkout</h1>

        <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-3">
          {/* Left — Forms */}
          <div className="lg:col-span-2 space-y-8">
            {/* Contact */}
            <div className="rounded-2xl border border-primary/10 bg-white/80 backdrop-blur-sm p-7 shadow-sm">
              <SectionHeading number="1" title="Contact Information" />
              <div
                className={`mb-5 rounded-xl p-4 text-sm ${account?.vip ? "bg-emerald-50 text-emerald-900" : "bg-primary/5 text-text/80"}`}
              >
                {accountError ? (
                  <p role="alert" className="text-red-600">
                    {accountError}
                  </p>
                ) : !account ? (
                  "Checking membership…"
                ) : account.vip ? (
                  "VIP Bloom Club · Your 15% product discount is active."
                ) : account.signedIn ? (
                  <Link href="/vip-membership" className="text-primary underline">
                    Join VIP Bloom Club for 15% off products.
                  </Link>
                ) : (
                  <>
                    <Link href="/account" className="text-primary underline">
                      Sign in
                    </Link>{" "}
                    to use your VIP benefits or save this order to your account.
                  </>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  label="First Name"
                  id="first_name"
                  defaultValue={details?.contact.first_name}
                  placeholder="Sarah"
                  half
                />
                <FormField
                  label="Last Name"
                  id="last_name"
                  defaultValue={details?.contact.last_name}
                  placeholder="Johnson"
                  half
                />
                <FormField
                  label="Email Address"
                  id="email"
                  defaultValue={details?.contact.email}
                  type="email"
                  placeholder="sarah@example.com"
                />
                <FormField
                  label="Phone Number"
                  id="phone"
                  defaultValue={details?.contact.phone}
                  type="tel"
                  placeholder="+880 1700 000000"
                />
              </div>
            </div>

            {/* Delivery */}
            <div className="rounded-2xl border border-primary/10 bg-white/80 backdrop-blur-sm p-7 shadow-sm">
              <SectionHeading number="2" title="Delivery Address" />

              <div className="mb-5">
                {details && details.addresses.length > 0 && (
                  <label className="mb-4 block text-sm font-medium">
                    Saved address
                    <select
                      className="mt-1 block w-full rounded-xl border border-primary/25 bg-white p-3"
                      value={addressId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setAddressId(id);
                        setSave(false);
                        setDeliveryZone(
                          details.addresses.find((a) => a.id === id)?.delivery_zone ?? "inside",
                        );
                      }}
                    >
                      <option value="">Use a new address</option>
                      {details.addresses.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label} · {item.address}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label htmlFor="delivery_zone" className="mb-1.5 block text-sm font-medium text-text/70">
                  Delivery area
                </label>
                <select
                  id="delivery_zone"
                  name="delivery_zone"
                  value={deliveryZone}
                  onChange={(event) => setDeliveryZone(event.target.value as keyof typeof deliveryCharges)}
                  className="w-full rounded-xl border border-primary/20 bg-white px-4 py-3 text-sm text-text focus:outline-2 focus:outline-primary"
                >
                  <option value="inside">
                    Inside Dhaka — {insideCharge === 0 ? "Free delivery" : `৳${insideCharge}`}
                  </option>
                  <option value="outside">Outside Dhaka — ৳{outsideCharge}</option>
                </select>
                <p className="mt-2 text-sm text-text/70">{freeDeliveryMessage}</p>
                <p className="mt-1 text-sm text-text/70">{additionalItemDeliveryMessage}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label htmlFor="delivery_date" className="mb-1.5 block text-sm font-medium text-text/70">
                    Delivery or event date <span className="text-primary">*</span>
                  </label>
                  <input
                    id="delivery_date"
                    name="delivery_date"
                    type="date"
                    required
                    min={earliestDeliveryDate()}
                    className="w-full rounded-xl border border-primary/20 bg-white px-4 py-3 text-sm text-text"
                  />
                  <p className="mt-2 text-xs text-text/60">
                    Please allow at least 4 days. We’ll confirm delivery arrangements with you.
                  </p>
                </div>
                <FormField
                  label="Preferred delivery time (optional, subject to availability)"
                  id="preferred_delivery_time"
                  placeholder="e.g. 2–5 PM"
                  maxLength={120}
                  required={false}
                />
                <label className="col-span-2 flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={gift} onChange={(e) => setGift(e.target.checked)} />
                  Deliver to someone else
                </label>
                {gift && (
                  <>
                    <FormField
                      label="Recipient name"
                      id="recipient_name"
                      maxLength={120}
                      placeholder="Full name"
                    />
                    <FormField
                      label="Recipient phone"
                      id="recipient_phone"
                      type="tel"
                      maxLength={30}
                      placeholder="01XXXXXXXXX"
                    />
                  </>
                )}
                {account?.vip && (
                  <div className="col-span-2">
                    <label
                      htmlFor="note_card_message"
                      className="mb-1.5 block text-sm font-medium text-text/70"
                    >
                      Complimentary VIP note card
                    </label>
                    <textarea
                      id="note_card_message"
                      name="note_card_message"
                      maxLength={500}
                      rows={3}
                      placeholder="Your personal message (optional)"
                      className="w-full rounded-xl border border-primary/20 bg-white px-4 py-3 text-sm text-text"
                    />
                  </div>
                )}
                <FormField
                  label="Street Address"
                  id="address"
                  key={addressId + "address"}
                  defaultValue={address?.address}
                  placeholder="123 Rose Garden Lane"
                />
                <FormField
                  label="City"
                  id="city"
                  key={addressId + "city"}
                  defaultValue={address?.city}
                  placeholder="Dhaka"
                  half
                />
                <FormField
                  label="District"
                  id="district"
                  key={addressId + "district"}
                  defaultValue={address?.district}
                  placeholder="Dhaka"
                  half
                />
                <FormField
                  label="Postal Code"
                  id="postal_code"
                  key={addressId + "postal_code"}
                  defaultValue={address?.postal_code}
                  placeholder="1200"
                  half
                />
                {details && !details.addressError && !addressId && (
                  <div className="col-span-2 text-sm">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />{" "}
                      Save this address to my account
                    </label>
                    {save && (
                      <input
                        name="label"
                        required
                        maxLength={60}
                        aria-label="Address label"
                        className="mt-2 w-full rounded-xl border p-3"
                        placeholder="Address label (Home, Office…)"
                      />
                    )}
                  </div>
                )}
                <FormField
                  label="Delivery Note"
                  id="note"
                  placeholder="e.g. Ring the bell"
                  required={false}
                  half
                />
              </div>
            </div>
          </div>

          {/* Right — Order Summary */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-primary/10 bg-white/90 backdrop-blur-sm p-6 shadow-sm sticky top-6">
              <h2 className="mb-5 text-lg font-serif font-semibold text-text">Order Summary</h2>

              <div className="space-y-4 max-h-72 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div key={item.id} className="flex items-center gap-3">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-secondary/20 ring-1 ring-primary/10">
                      <Image src={item.image} alt={item.name} fill sizes="56px" className="object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-medium text-text">
                        {item.name.replace(` - ${item.color || item.name.split(" - ").pop()}`, "")}
                      </p>

                      {(item.color || item.name.includes(" - ")) && (
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-500">
                          <span
                            className="w-2 h-2 rounded-full border border-black/10"
                            style={{ backgroundColor: item.colorHex || "#ccc" }}
                          />
                          <span>{item.color || item.name.split(" - ").pop()}</span>
                        </div>
                      )}

                      <p className="mt-0.5 text-xs text-text/50">Qty: {item.quantity}</p>
                    </div>
                    <p className="text-sm font-semibold text-text shrink-0">
                      {money(item.price * item.quantity)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-5 space-y-2 border-t border-primary/10 pt-5 text-sm text-text/70">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{money(cartTotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-800">
                    <span>VIP product savings (15%)</span>
                    <span>− {money(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span className={shipping === 0 ? "font-semibold text-emerald-700" : undefined}>
                    {shipping === 0 ? "Free delivery" : money(shipping)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-primary/10 pt-3 text-base font-bold text-text">
                  <span>Total</span>
                  <span>{money(grandTotal)}</span>
                </div>
              </div>

              <div className="mt-6 rounded-xl border border-primary/15 bg-primary/5 p-4">
                <p className="text-sm font-semibold">Cash on Delivery</p>
                <p className="mt-1 text-xs text-text/60">Pay the total amount when your order arrives.</p>
              </div>
              <div className="mt-5 rounded-xl border border-primary/15 bg-primary/5 p-4">
                <p className="mb-3 text-sm font-semibold text-text">Before placing your order</p>
                <ul className="space-y-2 text-xs leading-relaxed text-text/70">
                  {orderPolicies.map(({ title, text }) => (
                    <li key={title}>
                      <strong>{title}:</strong> {text}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-4 flex items-start gap-2.5 text-xs leading-relaxed text-text/70">
                <input
                  id="policy_accepted"
                  name="policy_accepted"
                  type="checkbox"
                  required
                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                />
                <label htmlFor="policy_accepted">
                  I agree to the{" "}
                  <Link
                    href="/delivery-returns"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-primary underline"
                  >
                    delivery, payment and return policies
                  </Link>
                  .
                </label>
              </div>
              {error && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                  {error}
                </p>
              )}

              <LoadingButton
                loading={loading}
                loadingText={"Placing order…"}
                type="submit"
                disabled={loading || !account || !!accountError}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-bold uppercase tracking-widest text-white shadow-md transition-all hover:bg-text hover:-translate-y-0.5 hover:shadow-lg disabled:opacity-70 active:scale-95"
              >
                Place Order
              </LoadingButton>

              <p className="mt-3 text-center text-xs text-text/40">
                By placing an order you agree to our terms &amp; conditions.
              </p>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
