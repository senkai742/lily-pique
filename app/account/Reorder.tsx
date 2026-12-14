"use client";
import { useState, useTransition } from "react";
import LoadingButton from "@/app/components/LoadingButton";
import { useCart } from "@/app/context/CartContext";
import { reorderItems } from "./actions";

export default function Reorder({ id }: { id: string }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const { addToCart, setIsDrawerOpen, cart } = useCart();
  return (
    <div>
      <LoadingButton
        type="button"
        loading={busy}
        loadingText="Checking availability…"
        className="rounded-full bg-[#684366] px-4 py-2 text-sm font-medium text-white"
        onClick={() =>
          start(async () => {
            setError("");
            try {
              const items = await reorderItems(id);
              if (!items) return setError("Some items are unavailable. Your cart hasn’t changed.");
              if (
                items.some(
                  (item) => item.quantity + (cart.find((c) => c.id === item.id)?.quantity ?? 0) > 100,
                )
              )
                return setError("This would exceed the cart quantity limit.");
              for (const item of items) addToCart(item, item.quantity);
              setIsDrawerOpen(true);
            } catch {
              setError("Couldn’t load this order. Please try again.");
            }
          })
        }
      >
        Add to cart again
      </LoadingButton>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
