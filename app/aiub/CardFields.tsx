"use client";
import { cardLimit } from "@/config/aiub";

export default function CardFields() {
  return (
    <div className="space-y-3 text-sm leading-6">
      <label className="block font-medium">
        AIUB student ID number
        <input
          name="aiubNumber"
          required
          pattern="[0-9]{2}-[0-9]{5}-[0-9]"
          placeholder="XX-XXXXX-X"
          title="Use the format XX-XXXXX-X"
          maxLength={10}
          className="mt-1 block w-full rounded-xl border border-primary/30 bg-white p-3 text-base"
        />
      </label>
      <label className="block font-medium">
        Full AIUB ID card
        <input
          name="card"
          type="file"
          required
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const input = e.currentTarget;
            input.setCustomValidity(
              (input.files?.[0]?.size ?? 0) > cardLimit ? "Choose a photo under 3 MB." : "",
            );
            input.reportValidity();
          }}
          className="mt-1 block w-full rounded-xl border border-dashed border-primary/60 bg-white p-3 file:mr-2 file:rounded-lg file:bg-secondary/50 file:px-3 file:py-2"
        />
      </label>
      <p>
        Show the entire front of your card, including all four corners, your name, photo and ID number. Use an
        unedited JPG, PNG or WebP up to 3 MB.
      </p>
      <label className="flex items-start gap-2">
        <input type="checkbox" name="consent" required className="mt-1.5 size-4 shrink-0" />I agree to private
        review of my ID by LilyPique for this order only. The photo and ID number are deleted after review or
        during daily cleanup after 7 days.
      </label>
    </div>
  );
}
