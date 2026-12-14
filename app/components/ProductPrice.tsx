"use client";
import { useCart } from "@/app/context/CartContext";
import { vipDiscount, VIP_DISCOUNT_PERCENT } from "@/config/vip";
import { money } from "@/lib/money";

export default function ProductPrice({
  price,
  detail = false,
  compact = false,
}: {
  price: number;
  detail?: boolean;
  compact?: boolean;
}) {
  const { vip } = useCart();
  const savings = vipDiscount(price, true);
  return (
    <div className="tabular-nums">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <strong className={detail ? "text-3xl text-[#684366]" : "text-base text-text"}>
          {money(vip ? price - savings : price)}
        </strong>
        {vip && <del className="text-xs text-text/65">{money(price)}</del>}
      </div>
      {(!compact || vip) && (
        <p className={`mt-1 text-xs font-medium ${vip ? "text-emerald-800" : "text-[#734770]"}`}>
          {vip
            ? `VIP · Save ${money(savings)}`
            : `VIP price ${money(price - savings)} · ${VIP_DISCOUNT_PERCENT}% off`}
        </p>
      )}
    </div>
  );
}
