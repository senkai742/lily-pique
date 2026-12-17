"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { useRef, useState } from "react";

export default function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const viewer = useRef<HTMLDialogElement>(null);
  const multiple = images.length > 1;
  const src = images[index] || "/images/flowerlogo.png";

  function move(step: number) {
    setIndex((current) => (current + step + images.length) % images.length);
  }

  const controls = multiple && (
    <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center rounded-full border border-white/30 bg-[#30212e]/70 text-white shadow-sm backdrop-blur-md">
      <button
        type="button"
        aria-label="Previous photo"
        onClick={() => move(-1)}
        className="grid size-11 place-items-center rounded-full hover:bg-white/15"
      >
        <ChevronLeft size={19} />
      </button>
      <span
        aria-live="polite"
        aria-atomic="true"
        className="whitespace-nowrap px-1 text-xs font-medium tabular-nums"
      >
        {index + 1} <span className="mx-1 opacity-60">/</span> {images.length}
      </span>
      <button
        type="button"
        aria-label="Next photo"
        onClick={() => move(1)}
        className="grid size-11 place-items-center rounded-full hover:bg-white/15"
      >
        <ChevronRight size={19} />
      </button>
    </div>
  );

  return (
    <section
      aria-label="Product photos"
      className="mx-auto flex w-full min-w-0 max-w-md flex-col gap-3 lg:max-w-none lg:flex-row-reverse lg:items-start"
      onKeyDown={(event) => {
        if (!multiple) return;
        if (event.key === "ArrowLeft") move(-1);
        if (event.key === "ArrowRight") move(1);
      }}
    >
      <div className="relative aspect-[3/4] w-full min-w-0 overflow-hidden rounded-[1.4rem] bg-secondary/20 shadow-sm">
        <button
          type="button"
          aria-label="View full photo"
          aria-haspopup="dialog"
          className="absolute inset-0 cursor-zoom-in focus-visible:outline-offset-[-4px]"
          onClick={() => {
            setExpanded(true);
            viewer.current?.showModal();
          }}
        >
          <Image
            src={src}
            alt={name}
            fill
            priority
            sizes="(max-width: 500px) 100vw, 550px"
            className="object-cover"
          />
          <span className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-white/90 text-text shadow-sm">
            <Expand size={17} />
          </span>
        </button>
        {controls}
      </div>
      {multiple && (
        <div className="flex gap-2 overflow-x-auto lg:max-h-[min(46vw,38rem)] lg:w-20 lg:shrink-0 lg:flex-col lg:overflow-y-auto">
          {images.map((image, i) => (
            <button
              key={image + i}
              type="button"
              aria-label={`Show photo ${i + 1}`}
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
              className={`aspect-[3/4] w-16 shrink-0 rounded-2xl border-2 p-0.5 transition lg:w-full focus-visible:outline-offset-[-2px] ${
                index === i ? "border-[#734770]" : "border-transparent opacity-75 hover:opacity-100"
              }`}
            >
              <span className="relative block size-full overflow-hidden rounded-xl">
                <Image src={image} alt="" fill sizes="80px" className="object-cover" />
              </span>
            </button>
          ))}
        </div>
      )}
      <dialog
        ref={viewer}
        aria-label={name}
        onClose={() => setExpanded(false)}
        className="fixed inset-0 m-auto h-dvh max-h-none w-screen max-w-none bg-black/90 text-white backdrop:bg-black/70"
      >
        {expanded && <Image src={src} alt={name} fill sizes="100vw" className="object-contain" />}
        <button
          type="button"
          aria-label="Close photo"
          onClick={() => viewer.current?.close()}
          className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-black/60"
        >
          <X size={22} />
        </button>
        {controls}
      </dialog>
    </section>
  );
}
