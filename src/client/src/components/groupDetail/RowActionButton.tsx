import type { ReactNode } from "react";

interface RowActionButtonProps {
  children: ReactNode;
  onClick: () => void;
  tone?: "default" | "danger";
}

const TONE_CLASSES = {
  default: "hover:border-accent hover:text-accent",
  danger: "hover:border-danger hover:bg-danger-soft hover:text-danger",
};

export function RowActionButton({
  children,
  onClick,
  tone = "default",
}: RowActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-7 cursor-pointer rounded-md border border-line px-2.5 text-xs font-medium text-fg transition active:scale-[0.99] ${TONE_CLASSES[tone]}`}
    >
      {children}
    </button>
  );
}
