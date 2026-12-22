import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { orderDatabase } from "@/lib/order-database";
import { cardLimit } from "@/config/aiub";

export const cards = () => orderDatabase().storage.from("aiub-verification");

export async function uploadCard(file: FormDataEntryValue | null, number: unknown) {
  if (
    typeof number !== "string" ||
    !/^\d{2}-\d{5}-\d$/.test(number.trim()) ||
    !file ||
    typeof file === "string" ||
    !file.size ||
    file.size > cardLimit ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    return null;
  let photo: string;
  try {
    const input = Buffer.from(await file.arrayBuffer());
    const image = sharp(input, { limitInputPixels: 25000000, failOn: "warning" });
    const meta = await image.metadata();
    if (
      !["jpeg", "png", "webp"].includes(meta.format) ||
      (meta.pages ?? 1) > 1 ||
      Math.min(meta.width, meta.height) < 300
    )
      return null;
    photo = (
      await image
        .rotate()
        .resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 90 })
        .toBuffer()
    ).toString("base64");
  } catch {
    return null;
  }
  const ref = randomUUID();
  const { error } = await cards().upload(
    ref + ".json",
    Buffer.from(JSON.stringify({ number: number.trim(), photo })),
    { contentType: "application/json", cacheControl: "0" },
  );
  if (error) throw new Error("Private card upload failed");
  return ref;
}

export async function removeCard(ref: string) {
  // Daily cleanup retries orphaned uploads and interrupted deletions.
  try {
    const { error } = await cards().remove([ref + ".json"]);
    if (error) console.error("AIUB card deletion pending");
  } catch {
    console.error("AIUB card deletion pending");
  }
}
