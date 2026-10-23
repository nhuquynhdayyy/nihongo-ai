import type { ReactNode } from 'react'

interface BadgeProps {
  children: ReactNode
  color?: 'red' | 'blue' | 'yellow' | 'muted'
}

export default function Badge({ children, color = 'yellow' }: BadgeProps) {
  return <span className={`inline-flex rounded-full border-2 border-bauhaus-foreground px-3 py-1 text-xs font-bold ${color === 'red' ? 'bg-bauhaus-red text-white' : color === 'blue' ? 'bg-bauhaus-blue text-white' : color === 'muted' ? 'bg-bauhaus-muted text-bauhaus-foreground' : 'bg-bauhaus-yellow text-bauhaus-foreground'}`}>{children}</span>
}
