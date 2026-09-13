import type { HTMLAttributes } from 'react'

export default function Card({ className = '', ...props }: HTMLAttributes<HTMLElement>) {
  return <section {...props} className={`border-2 border-bauhaus-foreground bg-white shadow-hard ${className}`} />
}
