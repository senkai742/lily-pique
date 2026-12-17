import Link from "next/link";

type Props = { product: string; color: string; quantity?: number; detail?: boolean };

export default function BuyNow({ product, color, quantity = 1, detail }: Props) {
  const query = new URLSearchParams({ product, color, quantity: String(quantity) });
  return (
    <Link
      href={`/checkout/buy?${query}`}
      prefetch={false}
      className={`relative flex w-full items-center justify-center rounded-full bg-text font-bold uppercase text-white shadow-sm transition hover:bg-[#663f63] active:scale-[0.98] ${detail ? "min-h-14 text-sm tracking-widest" : "min-h-11 whitespace-nowrap text-[11px] tracking-wide"}`}
    >
      Buy Now
    </Link>
  );
}
