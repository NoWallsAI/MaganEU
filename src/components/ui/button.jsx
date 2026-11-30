import { forwardRef } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import { cn } from '../../lib/utils'

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap',
    'rounded-full font-semibold transition-all duration-150 cursor-pointer',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-app)]',
    'disabled:pointer-events-none disabled:opacity-50',
  ].join(' '),
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--blue)] text-white shadow-md shadow-[var(--blue-glow)] hover:brightness-110 active:brightness-95',
        success:
          'bg-[var(--green)] text-white shadow-md shadow-[var(--green-glow)] hover:brightness-110 active:brightness-95',
        danger:
          'bg-[var(--red)] text-white shadow-md shadow-[var(--red-glow)] hover:brightness-110 active:brightness-95',
        warning:
          'bg-[var(--amber)] text-white shadow-md hover:brightness-110',
        outline:
          'border border-[var(--border-default)] bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]',
        ghost:
          'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
        destructive:
          'border border-[var(--red-border)] bg-[var(--red-soft)] text-[var(--red)] hover:bg-[var(--red)] hover:text-white transition-colors',
      },
      size: {
        sm:      'h-8 px-5 text-xs',
        default: 'h-10 px-7 text-sm',
        lg:      'h-12 px-9 text-base',
        icon:    'h-9 w-9',
        icon_sm: 'h-8 w-8',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  }
)

const Button = forwardRef(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      {...props}
    />
  )
})
Button.displayName = 'Button'

export { Button, buttonVariants }
