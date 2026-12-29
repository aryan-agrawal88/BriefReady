import type { ReactNode } from "react";

export type BadgeTone =
  | "neutral"
  | "accent"
  | "confirmed"
  | "unclear"
  | "missing"
  | "cyan";

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function Badge({
  tone = "neutral",
  children,
  className = "",
}: BadgeProps) {
  return (
    <span className={`br-badge br-badge--${tone} ${className}`.trim()}>
      {children}
    </span>
  );
}
