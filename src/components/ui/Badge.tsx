import React from "react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "success" | "warning" | "error" | "info" | "neutral";
}

export const Badge = ({ className, variant = "neutral", children, ...props }: BadgeProps) => {
  return (
    <span
      className={twMerge(
        clsx(
          "inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border",
          {
            "bg-emerald-500/10 text-emerald-400 border-emerald-500/20": variant === "success",
            "bg-amber-500/10 text-amber-400 border-amber-500/20": variant === "warning",
            "bg-rose-500/10 text-rose-400 border-rose-500/20": variant === "error",
            "bg-indigo-500/10 text-indigo-400 border-indigo-500/20": variant === "info",
            "bg-slate-800 text-slate-400 border-slate-700/60": variant === "neutral",
          }
        ),
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
};
