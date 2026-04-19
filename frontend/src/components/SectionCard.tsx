import type { PropsWithChildren, ReactNode } from 'react'
import './SectionCard.css'

type SectionCardProps = PropsWithChildren<{
  title?: string
  action?: ReactNode
  compact?: boolean
  collapsible?: boolean
  isOpen?: boolean
  onToggle?: () => void
}>

export function SectionCard({ title, action, compact = false, collapsible = false, isOpen = true, onToggle, children }: SectionCardProps) {
  return (
    <section className={`section-card${compact ? ' section-card--compact' : ''}`}>
      {(title || action) && (
        <header className="section-card__header">
          {title ? <h2>{title}</h2> : <span />}
          <div className="section-card__actions">
            {action}
            {collapsible ? (
              <button className="section-card__toggle" onClick={onToggle} type="button">
                {isOpen ? 'Ẩn' : 'Mở'}
              </button>
            ) : null}
          </div>
        </header>
      )}
      {isOpen ? children : null}
    </section>
  )
}