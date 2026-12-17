import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import Checkout from "../Checkout";

type Params = Record<string, string | string[] | undefined>;

async function getSelection({ product, color, quantity }: Params) {
  const count = Number(quantity);
  if (
    typeof product !== "string" || !/^[0-9a-f-]{36}$/i.test(product) ||
    typeof color !== "string" || typeof quantity !== "string" ||
    !Number.isInteger(count) || count < 1 || count > 100
  ) return null;

  const db = await createClient();
  const [{ data: item }, { data: variant }] = await Promise.all([
    db.from("products").select("name, categories(name)").eq("id", product).eq("status", "active").single(),
    db.from("product_variants").select("price, images, hex_code").eq("product_id", product).eq("color", color).single(),
  ]);
  if (!item || !variant || !Number.isFinite(Number(variant.price)) || Number(variant.price) <= 0) return null;
  const category = Array.isArray(item.categories) ? item.categories[0] : item.categories;
  return {
    id: product + "-" + color,
    name: item.name,
    category: category?.name ?? "Uncategorized",
    color,
    colorHex: variant.hex_code,
    image: variant.images?.[0] || "/images/flowerlogo.png",
    price: Number(variant.price),
    quantity: count,
  };
}

export default async function BuyPage({ searchParams }: { searchParams: Promise<Params> }) {
  const selection = await getSelection(await searchParams);
  if (!selection) return (
    <main className="px-4 py-24 text-center">
      <h1 className="mb-4 font-serif text-2xl">This selection is unavailable</h1>
      <Link href="/products" className="underline">Browse flowers</Link>
    </main>
  );
  return <Checkout key={selection.id + ":" + selection.quantity} selection={selection} />;
}
