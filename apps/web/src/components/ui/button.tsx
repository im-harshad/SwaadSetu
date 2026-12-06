import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-[#9A3412] text-white hover:bg-[#7C2D12] shadow-xs",
        secondary: "bg-[#F6EFE6] text-[#1C1917] hover:bg-[#EDE2D4] border border-[#E6DCCF]",
        outline: "border border-[#E6DCCF] bg-white text-[#1C1917] hover:bg-[#FCF9F4]",
        ghost: "text-[#1C1917] hover:bg-[#F6EFE6]",
        destructive: "bg-[#B91C1C] text-white hover:bg-[#991B1B]",
        success: "bg-[#15803D] text-white hover:bg-[#166534]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-12 px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);
Button.displayName = "Button";
