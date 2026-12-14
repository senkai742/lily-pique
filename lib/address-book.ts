import type { customerContext } from "@/lib/customer";

export type Address = {
  id: string;
  label: string;
  address: string;
  city: string;
  district: string;
  postal_code: string;
  delivery_zone: "inside" | "outside";
};
export type Contact = { first_name: string; last_name: string; email: string; phone: string };

export async function customerDetails(context: Awaited<ReturnType<typeof customerContext>>) {
  const { db, user, membership } = context;
  if (!user) return null;
  const { data, error } = await db
    .from("customer_addresses")
    .select("id,label,address,city,district,postal_code,delivery_zone")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  const metadata = user.user_metadata;
  const [first, ...rest] = String(metadata.full_name || membership?.full_name || "")
    .trim()
    .split(/\s+/);
  const contact: Contact = {
    first_name: String(metadata.first_name ?? first ?? ""),
    last_name: String(metadata.last_name ?? rest.join(" ")),
    email: user.email ?? "",
    phone: String(metadata.contact_phone ?? membership?.phone ?? user.phone ?? ""),
  };
  return { userId: user.id, contact, addresses: (data ?? []) as Address[], addressError: !!error };
}
export type Details = NonNullable<Awaited<ReturnType<typeof customerDetails>>>;
