import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  children: ReactNode;
}

export function Card({
  interactive = false,
  className = "",
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={`br-card ${interactive ? "br-card--interactive" : ""} ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
}
