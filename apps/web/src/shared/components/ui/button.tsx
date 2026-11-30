import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/shared/lib/cn.ts'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'solid' | 'quiet'
}

export function Button({ variant = 'solid', className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        't-botao inline-flex min-h-12 items-center justify-center rounded-full border px-5 text-base font-medium disabled:opacity-50',
        variant === 'solid'
          ? 'border-chuva bg-chuva text-cerca'
          : 'border-linha bg-transparent text-tinta',
        className,
      )}
      {...props}
    />
  )
}
