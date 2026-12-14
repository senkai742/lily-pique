import { cookies } from "next/headers";
import { orderDatabase } from "@/lib/order-database";
export const deviceCookie = "lp-admin-device";
export async function disconnectDevice() {
  const jar = await cookies();
  const id = jar.get(deviceCookie)?.value;
  if (!id) return;
  try {
    const { error } = await orderDatabase().from("admin_push_devices").delete().eq("id", id);
    if (error) throw error;
    jar.delete(deviceCookie);
  } catch {
    console.error("Could not disconnect notification device");
  }
}
