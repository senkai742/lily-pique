import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import ProductDetailClient from "@/app/components/productDetails/ProductDetailClient";
import RelatedProducts from "@/app/components/productDetails/RelatedProducts";
import { createClient } from "@/utils/supabase/server";
import { Product } from "@/app/types/product";

interface Props {
  params: Promise<{
    id: string;
  }>;
}

export default async function ProductDetailsPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  // Fetch product, variants, and category
  const [{ data: dbProduct }, { data: dbVariants }] = await Promise.all([
    supabase.from("products").select("*, categories(*)").eq("id", id).single(),
    supabase.from("product_variants").select("*").eq("product_id", id),
  ]);

  if (!dbProduct || !dbVariants || dbVariants.length === 0) {
    notFound();
  }

  const category = Array.isArray(dbProduct.categories) ? dbProduct.categories[0] : dbProduct.categories;

  const product: Product = {
    id: dbProduct.id,
    name: dbProduct.name,
    category: category?.name || "Uncategorized",
    categorySlug: category?.slug || "uncategorized",
    description: dbProduct.description || "",
    variants: dbVariants.map((v) => ({
      color: v.color,
      hex: v.hex_code,
      price: v.price,
      images: v.images || [],
    })),
  };

  return (
    <main className="relative py-6 lg:py-9 overflow-hidden min-h-screen bg-background/50">
      {/* Decorative blurred background blobs */}
      <div className="absolute top-[10%] right-[-5%] w-[400px] h-[400px] bg-secondary/30 rounded-full mix-blend-multiply blur-[100px] opacity-60 pointer-events-none" />
      <div className="absolute bottom-[20%] left-[-10%] w-[500px] h-[500px] bg-primary/10 rounded-full mix-blend-multiply blur-[100px] opacity-50 pointer-events-none" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 z-10">
        {/* Breadcrumb */}
        <Link
          href="/products"
          className="group mb-6 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-text/50 transition-colors hover:text-primary"
        >
          <div className="flex h-6 w-6 items-center justify-center rounded-full border border-text/20 transition-all group-hover:border-primary group-hover:bg-primary/5">
            <ArrowLeft size={12} className="transition-transform group-hover:-translate-x-0.5" />
          </div>
          Back to Collection
        </Link>

        {/* Product */}
        <ProductDetailClient product={product} />

        <section className="my-14 border-t border-text/10 pt-10 text-text">
          <h2 className="mb-8 font-serif text-3xl">How to care for your blooms</h2>
          <div className="grid gap-7 sm:grid-cols-3 sm:gap-12">
            {[
              ["Fresh water", "Clean the vase and change the water every two to three days."],
              [
                "A fresh cut",
                "Trim one to two inches off each stem at a 45° angle before placing it in water.",
              ],
              ["A cool spot", "Keep your flowers away from direct sunlight, heat and ripening fruit."],
            ].map(([title, text], i) => (
              <div key={title} className="flex gap-4">
                <span className="font-serif text-2xl italic text-[#734770]">0{i + 1}</span>
                <div>
                  <h3 className="font-serif text-xl">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-text/75">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Related Products */}
        <RelatedProducts
          currentId={product.id}
          categorySlug={product.categorySlug}
          category={product.category}
        />
      </div>
    </main>
  );
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: product } = await supabase.from("products").select("name, description").eq("id", id).single();

  if (!product) {
    return {
      title: "Product Not Found",
    };
  }

  return {
    title: `${product.name} | LilyPique`,
    description: product.description,
  };
}
