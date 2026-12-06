import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium border",
  {
    variants: {
      variant: {
        default: "bg-[#F6EFE6] text-[#9A3412] border-[#E6DCCF]",
        success: "bg-emerald-50 text-[#15803D] border-emerald-200",
        warning: "bg-amber-50 text-[#B45309] border-amber-200",
        danger: "bg-red-50 text-[#B91C1C] border-red-200",
        neutral: "bg-stone-100 text-stone-700 border-stone-200",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}
