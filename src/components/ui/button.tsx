"use client"

import React, { forwardRef } from "react"
import { Loader2 } from "lucide-react"

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "destructive"
export type ButtonSize = "sm" | "md" | "lg" | "icon"

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  isLoading?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-shadow text-parchment hover:bg-gunmetal active:scale-[0.99] border border-transparent shadow-xs",
  secondary:
    "bg-parchment text-shadow border border-bone hover:border-gunmetal/60 hover:bg-bone/30 active:scale-[0.99]",
  outline:
    "bg-surface text-shadow border border-bone hover:border-shadow hover:bg-parchment/40 active:scale-[0.99]",
  ghost:
    "bg-transparent text-shadow hover:bg-parchment/70 hover:text-shadow active:scale-[0.99]",
  destructive:
    "bg-status-danger-bg text-status-danger-text border border-status-danger-border hover:bg-rose-100 hover:border-rose-300 active:scale-[0.99]",
}

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-9 px-4 text-xs font-medium gap-2 rounded-lg",
  lg: "h-11 px-5 text-sm font-medium gap-2.5 rounded-lg",
  icon: "h-9 w-9 p-0 rounded-lg justify-center",
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      isLoading = false,
      leftIcon,
      rightIcon,
      disabled,
      className = "",
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || isLoading

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={isLoading || undefined}
        className={[
          "inline-flex items-center justify-center font-sans tracking-tight transition-all duration-150 cursor-pointer select-none",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shadow focus-visible:ring-offset-2 focus-visible:ring-offset-parchment",
          "disabled:opacity-45 disabled:pointer-events-none disabled:cursor-not-allowed",
          variantStyles[variant],
          sizeStyles[size],
          className,
        ].join(" ")}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 text-current" />
        ) : (
          leftIcon && <span className="shrink-0">{leftIcon}</span>
        )}
        {children}
        {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
      </button>
    )
  }
)

Button.displayName = "Button"
export default Button
