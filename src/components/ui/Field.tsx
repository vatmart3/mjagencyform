"use client";

import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: ReactNode;
  /** Élément à droite du libellé (ex. « Mot de passe oublié ? »). */
  aside?: ReactNode;
};

export function Field({ label, error, hint, aside, type = "text", className = "", ...input }: FieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const describedBy = [error && `${id}-err`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`group/field ${className}`} data-field>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[0.8125rem] font-medium text-ink-soft">
          {label}
        </label>
        {aside}
      </div>
      <div className="relative">
        <input
          id={id}
          type={isPassword && visible ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={[
            "h-12 w-full rounded-[var(--radius-field)] px-4 text-[0.9375rem] text-ink",
            "placeholder:text-faint outline-none",
            "ring-1 ring-transparent transition-[box-shadow,background-color] duration-200",
            "hover:bg-[#efeff2] focus:bg-white focus:ring-2 focus:ring-blue focus:shadow-[0_0_0_5px_rgb(0_113_227/0.12)]",
            error ? "bg-danger-soft ring-danger/40" : "bg-mist",
            isPassword ? "pr-12" : "",
          ].join(" ")}
          {...input}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            aria-pressed={visible}
            className="absolute inset-y-0 right-0.5 my-auto grid size-11 place-items-center rounded-full text-faint transition hover:bg-black/5 hover:text-ink"
          >
            <EyeIcon open={visible} />
          </button>
        )}
      </div>
      {error ? (
        <p id={`${id}-err`} className="mt-2 text-[0.8125rem] text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-2 text-[0.8125rem] text-faint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {!open && <path d="M4 4l16 16" />}
    </svg>
  );
}
