import React from "react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", isLoading, children, disabled, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={twMerge(
          clsx(
            "inline-flex items-center justify-center font-semibold rounded-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.99]",
            {
              "bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white hover:opacity-95 shadow-lg shadow-indigo-500/25":
                variant === "primary",
              "bg-slate-800 text-slate-100 hover:bg-slate-700/90 border border-slate-700/60":
                variant === "secondary",
              "bg-rose-500 hover:bg-rose-600 text-white shadow-lg shadow-rose-500/10":
                variant === "danger",
              "border border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800/80 hover:text-slate-100":
                variant === "outline",
              "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 bg-transparent":
                variant === "ghost",
              "px-3.5 py-1.5 text-xs": size === "sm",
              "px-5 py-2.5 text-sm": size === "md",
              "px-7 py-3.5 text-base": size === "lg",
            },
            className
          )
        )}
        {...props}
      >
        {isLoading && (
          <svg
            className="animate-spin -ml-1 mr-2 h-4 w-4 text-current"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
