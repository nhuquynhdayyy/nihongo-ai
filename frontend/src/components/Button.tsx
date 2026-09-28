import type { ButtonHTMLAttributes } from 'react'

type ButtonVariant = 'primary' | 'secondary' | 'yellow' | 'danger' | 'outline' | 'ghost'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
}

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-bauhaus-blue text-white hover:bg-blue-800',
  secondary: 'bg-bauhaus-red text-white hover:bg-red-800',
  yellow: 'bg-bauhaus-yellow text-bauhaus-foreground hover:bg-yellow-300',
  danger: 'bg-bauhaus-red text-white hover:bg-red-800',
  outline: 'bg-white text-bauhaus-foreground hover:bg-bauhaus-muted',
  ghost: 'bg-transparent text-bauhaus-foreground hover:bg-bauhaus-muted',
}

export default function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return <button {...props} className={`bauhaus-focus rounded-none border-2 border-bauhaus-foreground px-4 py-2 font-bold shadow-hard transition duration-200 ease-out active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`} />
}
