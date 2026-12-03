"use client";

import { useState } from "react";

export function CopyLinkButton({ url, label }: { url: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      window.prompt("Votre lien de parrainage :", url);
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="flex h-11 w-full items-center justify-center rounded-full bg-mist text-[14px] font-semibold transition hover:bg-[#ebebef] active:scale-[0.97]"
    >
      <span aria-live="polite">{copied ? "Lien de parrainage copié" : label}</span>
    </button>
  );
}
