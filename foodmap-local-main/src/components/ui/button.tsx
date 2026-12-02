import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  // isolate + overflow-hidden keep the light sweep (before:) and the ripple inside the button.
  "relative isolate inline-flex select-none items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-full text-sm font-bold cursor-pointer transition-[transform,background-color,color,box-shadow,border-color,opacity,filter] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:-translate-x-full before:bg-gradient-to-r before:from-transparent before:via-white/30 before:to-transparent before:transition-transform before:duration-700 hover:before:translate-x-full hover:-translate-y-0.5 hover:scale-[1.03] active:translate-y-0 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-300 hover:[&_svg:not(.btn-arrow)]:rotate-[-8deg] hover:[&_svg:not(.btn-arrow)]:scale-110",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-soft hover:shadow-lift hover:bg-primary/95",
        destructive: "bg-destructive text-destructive-foreground shadow-soft hover:bg-destructive/90",
        outline: "border border-input bg-card text-foreground hover:border-primary/60 hover:bg-secondary/70 hover:shadow-soft",
        secondary: "bg-secondary text-secondary-foreground hover:bg-accent hover:shadow-soft",
        ghost: "text-foreground hover:bg-secondary/80 hover:before:translate-x-0 before:hidden",
        link: "rounded-md text-primary underline-offset-4 hover:underline before:hidden hover:scale-100 hover:translate-y-0",
        hero: "bg-lime-gradient text-lime-foreground shadow-glow hover:brightness-105",
        whatsapp: "bg-whatsapp text-whatsapp-foreground shadow-whatsapp animate-ring hover:brightness-110",
        glass: "border border-forest-foreground/25 bg-forest-foreground/10 text-forest-foreground backdrop-blur-md hover:bg-forest-foreground/20",
        dark: "bg-forest text-forest-foreground shadow-soft hover:bg-forest-soft hover:shadow-lift",
        lime: "bg-lime text-lime-foreground shadow-glow hover:brightness-105",
      },
      size: {
        default: "h-10 px-5",
        sm: "h-8 px-3.5 text-xs",
        lg: "h-12 px-7 text-base",
        xl: "h-14 px-8 text-base",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, onPointerDown, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    // Tap ripple: a short expanding circle from the pointer position.
    const ripple = (e: React.PointerEvent<HTMLButtonElement>) => {
      onPointerDown?.(e);
      const el = e.currentTarget;
      if (!(el instanceof HTMLElement) || (el as HTMLButtonElement).disabled) return;
      const rect = el.getBoundingClientRect();
      const d = Math.max(rect.width, rect.height) / 2;
      const dot = document.createElement("span");
      dot.className = "fm-ripple";
      dot.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - rect.left - d / 2}px;top:${e.clientY - rect.top - d / 2}px;z-index:-1`;
      el.appendChild(dot);
      window.setTimeout(() => dot.remove(), 700);
    };
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} onPointerDown={ripple} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
