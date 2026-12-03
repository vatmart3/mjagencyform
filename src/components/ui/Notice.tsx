import type { ReactNode } from "react";

type Props = { tone: "error" | "success" | "info"; children: ReactNode; className?: string };

export function Notice({ tone, children, className = "" }: Props) {
  const styles = {
    error: "bg-danger-soft text-[#9f0012]",
    success: "bg-[#ecf8f1] text-[#14663a]",
    info: "bg-blue-soft text-blue-deep",
  }[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-2xl px-4 py-3 text-[0.875rem] leading-relaxed ${styles} ${className}`}
    >
      {children}
    </div>
  );
}
