import React from "react";
import { twMerge } from "tailwind-merge";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {}

export const Card = ({ className, children, ...props }: CardProps) => {
  return (
    <div
      className={twMerge(
        "glass-panel rounded-2xl p-6 shadow-xl relative overflow-hidden",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};
