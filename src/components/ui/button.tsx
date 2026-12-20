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
    "bg-brand-action text-brand-action-ink hover:bg-brand-action-hover active:scale-[0.99] border border-transparent shadow-xs",
  secondary:
    "bg-surface-subtle text-text-primary border border-border-default hover:border-border-strong/60 hover:bg-surface-subtle/30 active:scale-[0.99]",
  outline:
    "bg-surface text-text-primary border border-border-default hover:border-border-strong hover:bg-surface-subtle/40 active:scale-[0.99]",
  ghost:
    "bg-transparent text-text-primary hover:bg-surface-subtle/70 hover:text-text-primary active:scale-[0.99]",
  destructive:
    "bg-status-danger-bg text-status-danger-text border border-status-danger-border hover:bg-status-danger-bg hover:border-status-danger-border active:scale-[0.99]",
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
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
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
