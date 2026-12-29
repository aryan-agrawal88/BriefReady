import type { ReactNode } from "react";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  actions?: ReactNode;
  headingLevel?: "h1" | "h2" | "h3";
}

export function EmptyState({
  icon = "◇",
  title,
  description,
  actions,
  headingLevel = "h2",
}: EmptyStateProps) {
  const Heading = headingLevel;
  return (
    <div className="br-empty">
      <div className="br-empty__icon" aria-hidden="true">
        {icon}
      </div>
      <Heading>{title}</Heading>
      <p>{description}</p>
      {actions && <div className="br-empty__actions">{actions}</div>}
    </div>
  );
}
