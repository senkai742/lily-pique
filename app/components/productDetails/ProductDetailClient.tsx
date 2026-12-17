"use client";

import { useState } from "react";
import BuyNow from "@/app/components/BuyNow";
import ProductGallery from "./ProductGallery";
import Link from "next/link";
import { Phone, MessageCircle, ShoppingBag, CalendarDays } from "lucide-react";
import { Product } from "@/app/types/product";
import { useCart } from "@/app/context/CartContext";
import ProductPrice from "@/app/components/ProductPrice";
import { siteConfig } from "@/config/site";

export default function ProductDetailClient({ product }: { product: Product }) {
  const [quantity, setQuantity] = useState(1);
  const { addToCart } = useCart();
  const [activeVariantIdx, setActiveVariantIdx] = useState(0);

  const variant = product.variants[activeVariantIdx];
  const images = variant.images;
  const regularPrice = Number(variant.price);

  const message = encodeURIComponent(
    `Hi LilyPique! I have a question about the ${product.name} (${variant.color}).`,
  );
  const description = product.description?.trim();

  const handleAddToCart = () => {
    addToCart(
      {
        id: `${product.id}-${variant.color}`,
        name: `${product.name} - ${variant.color}`,
        category: product.category,
        price: variant.price,
        image: images[0],
        color: variant.color,
        colorHex: variant.hex,
      },
      quantity,
    );
  };

  return (
    <>
      <div className="grid items-center gap-7 lg:grid-cols-2 lg:gap-16">
        <ProductGallery key={variant.color} images={images} name={`${product.name} – ${variant.color}`} />
        <div className="mx-auto w-full max-w-lg">
          <p className="mb-3 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#734770]">
            <span className="h-px w-8 bg-primary" />
            {product.category} collection
          </p>
          <h1 className="font-serif text-3xl leading-tight text-text sm:text-4xl xl:text-5xl">
            {product.name}
          </h1>
          <div className="my-6 border-b border-text/10 pb-6">
            <ProductPrice price={regularPrice} detail />
          </div>
          {product.variants.length === 1 && variant.color && (
            <p className="flex items-center gap-2 text-sm text-text">
              <span className="font-medium mr-2">Colour</span>
              <span
                className="size-4 rounded-full ring-1 ring-black/10"
                style={{ backgroundColor: variant.hex }}
              />
              {variant.color}
            </p>
          )}
          {product.variants.length > 1 && (
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-zinc-800 mb-3">Choose a colour</h3>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v, i) => {
                  const isActive = i === activeVariantIdx;
                  return (
                    <button
                      key={v.color}
                      aria-pressed={isActive}
                      onClick={() => setActiveVariantIdx(i)}
                      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all ${
                        isActive
                          ? "border-primary bg-primary/5 text-primary shadow-sm ring-1 ring-primary/20"
                          : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50"
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full shadow-inner border border-black/10"
                        style={{ backgroundColor: v.hex }}
                      />
                      {v.color}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <p className="my-6 flex items-start gap-2 text-sm text-text/80">
            <CalendarDays size={17} className="shrink-0 text-[#734770]" />
            <span>
              Order at least 4 days in advance · Cash on Delivery
              <Link href="/delivery-returns" className="mt-1 block w-fit text-[#734770] underline underline-offset-4">
                View delivery charges &amp; policies
              </Link>
            </span>
          </p>
          <div className="flex flex-col gap-3">
            <div className="flex items-stretch gap-2 sm:gap-3">
              <div
                role="group"
                aria-label="Quantity"
                className="flex items-center rounded-full border border-primary/40 bg-white"
              >
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={quantity === 1}
                  onClick={() => setQuantity((q) => q - 1)}
                  className="h-12 w-10 text-xl disabled:opacity-30"
                >
                  −
                </button>
                <output className="min-w-7 text-center text-sm font-semibold tabular-nums">{quantity}</output>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={quantity === 100}
                  onClick={() => setQuantity((q) => q + 1)}
                  className="h-12 w-10 text-xl disabled:opacity-30"
                >
                  +
                </button>
              </div>
              <button
                onClick={handleAddToCart}
                className="flex flex-1 items-center justify-center gap-2 rounded-full border border-text/30 px-2 text-xs font-semibold uppercase tracking-wide text-text transition hover:bg-white active:scale-[0.98] sm:text-sm"
              >
                <ShoppingBag size={17} className="hidden min-[380px]:block" />
                Add to Cart
              </button>
            </div>
            <BuyNow product={product.id} color={variant.color} quantity={quantity} detail />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-text/75">
            <span>Questions about this arrangement?</span>
            <a
              href={`https://wa.me/${siteConfig.socials.whatsapp.replace("+", "")}?text=${message}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 py-2 font-medium text-[#734770] hover:underline"
            >
              <MessageCircle size={16} /> WhatsApp
            </a>
            <a
              href={`tel:${siteConfig.phones[0]}`}
              className="inline-flex items-center gap-1.5 py-2 font-medium text-[#734770] hover:underline"
            >
              <Phone size={15} /> Call us
            </a>
          </div>
        </div>
      </div>

      {description && (
        <section className="mt-12 grid gap-4 border-t border-text/10 pt-10 text-text md:grid-cols-3">
          <h2 className="font-serif text-3xl">Product details</h2>
          <p className="whitespace-pre-line break-words leading-7 text-text/80 md:col-span-2">{description}</p>
        </section>
      )}
    </>
  );
}
