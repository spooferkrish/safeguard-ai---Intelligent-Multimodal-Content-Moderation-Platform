import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

export function Button({
  className,
  type = "button",
  variant = "primary",
  ...props
}: ComponentProps<"button"> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
}) {
  return (
    <button
      type={type}
      data-slot="button"
      className={cn("button", `button-${variant}`, className)}
      {...props}
    />
  );
}
