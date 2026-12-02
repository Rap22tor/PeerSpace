import type { ReactNode } from "react";

interface ButtonProps {
  children: ReactNode;
  type?: "submit" | "button";
  variant?: "primary" | "secondary" | "danger";
  fullWidth?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

const BASE_CLASSES =
  "h-10 cursor-pointer rounded-md font-medium active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60";

const VARIANT_CLASSES = {
  primary: "bg-fg text-page",
  secondary: "border border-line text-fg hover:border-field",
  danger: "border border-danger text-danger hover:bg-danger-soft",
};

export function Button({
  children,
  type = "submit",
  variant = "primary",
  fullWidth = true,
  disabled = false,
  onClick,
}: ButtonProps) {
  const widthClasses = fullWidth ? "w-full" : "px-4";

  return (
    <button
      type={type}
      className={`${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${widthClasses}`}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
