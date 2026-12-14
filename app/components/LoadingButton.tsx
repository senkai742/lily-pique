"use client";

import type { ButtonHTMLAttributes } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  loadingText: string;
};

export default function LoadingButton({ loading = false, loadingText, disabled, children, className = "", type = "submit", ...props }: Props) {
  const { pending } = useFormStatus();
  const busy = loading || pending;
  return <button {...props} type={type} disabled={disabled || busy} aria-busy={busy}
    className={`inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}>
    {busy && <Loader2 size={18} className="shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
    <span aria-live="polite">{busy ? loadingText : children}</span>
  </button>;
}
