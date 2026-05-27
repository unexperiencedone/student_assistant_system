import type { PropsWithChildren } from "react";

type CardProps = PropsWithChildren<{ className?: string }>;

export default function Card({ children, className = "" }: CardProps) {
  return (
    <div className={`rounded-3xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-950 dark:shadow-none ${className}`.trim()}>
      {children}
    </div>
  );
}
