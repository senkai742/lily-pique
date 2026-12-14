"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MessageCircle, ShoppingBag, Truck } from "lucide-react";
import { useCart } from "@/app/context/CartContext";
import { siteConfig } from "@/config/site";
import { VIP_DISCOUNT_PERCENT } from "@/config/vip";

export default function EmptyOrders({ active }: { active: boolean }) {
  const { cartCount, setIsDrawerOpen } = useCart();
  const action =
    "inline-flex items-center justify-center gap-2 rounded-full bg-[#684366] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#50314f]";
  return (
    <>
      <div className="grid overflow-hidden rounded-3xl border border-primary/15 bg-[#f5e9ef] sm:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col items-start justify-center p-6 sm:p-8">
          <h3 className="font-serif text-3xl leading-tight">No orders yet</h3>
          <p className="mt-3 text-sm leading-6 text-text/80">
            Your first order will appear here with delivery updates.
            {active && <> Your {VIP_DISCOUNT_PERCENT}% VIP discount applies automatically at checkout.</>}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            {cartCount > 0 ? (
              <button type="button" className={action} onClick={() => setIsDrawerOpen(true)}>
                <ShoppingBag size={17} /> View cart ({cartCount})
              </button>
            ) : (
              <Link href="/products" className={action}>
                Browse flowers <ArrowRight size={17} />
              </Link>
            )}
          </div>
        </div>
        <div className="relative -order-1 h-40 sm:order-none sm:h-auto sm:min-h-64">
          <Image
            src="/images/hero-floral.png"
            alt=""
            fill
            sizes="(min-width: 640px) 320px, 100vw"
            className="object-cover"
          />
        </div>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Link
          href="/track-order"
          className="group rounded-2xl border border-primary/20 bg-white p-5 transition hover:border-primary"
        >
          <Truck className="mb-3 text-[#784e75]" />
          <span className="flex items-center justify-between font-semibold">
            Track a guest order <ArrowRight size={17} />
          </span>
          <p className="mt-1 text-sm text-text/75">Use your order ID or phone number.</p>
        </Link>
        <a
          href={`https://wa.me/${siteConfig.socials.whatsapp}`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-2xl border border-primary/20 bg-white p-5 transition hover:border-emerald-600"
        >
          <MessageCircle className="mb-3 text-emerald-700" />
          <span className="flex items-center justify-between font-semibold">
            Chat on WhatsApp <ArrowRight size={17} />
          </span>
          <p className="mt-1 text-sm text-text/75">Ask about flowers or delivery.</p>
        </a>
      </div>
    </>
  );
}
