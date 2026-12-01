interface VisibilityBadgeProps {
  isPrivate: boolean;
}

export function VisibilityBadge({ isPrivate }: VisibilityBadgeProps) {
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
        isPrivate
          ? "bg-warning-soft text-warning"
          : "bg-success-soft text-success"
      }`}
    >
      {isPrivate ? "Private" : "Public"}
    </span>
  );
}
