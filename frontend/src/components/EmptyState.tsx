import { Scissors } from 'lucide-react'
import type { ReactNode } from 'react'

export default function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="empty-wrap">
      <Scissors size={36} className="empty-icon" />
      <h3 style={{ color: '#fff' }}>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  )
}
