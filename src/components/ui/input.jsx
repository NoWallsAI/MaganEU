import { forwardRef } from 'react'
import { cn } from '../../lib/utils'

const Input = forwardRef(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        'flex h-11 w-full rounded-xl border border-[var(--border-default)]',
        'bg-[var(--bg-input)] px-4 py-2.5 text-sm text-[var(--text-primary)]',
        'placeholder:text-[var(--text-muted)] transition-colors duration-150',
        'focus:outline-none focus:ring-2 focus:ring-[var(--ring)]/35 focus:border-[var(--blue)]',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'file:border-0 file:bg-transparent file:text-sm file:font-medium',
        className
      )}
      ref={ref}
      {...props}
    />
  )
})
Input.displayName = 'Input'

export { Input }
