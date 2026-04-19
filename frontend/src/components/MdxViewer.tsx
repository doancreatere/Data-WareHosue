import { SectionCard } from './SectionCard'
import './FormControls.css'
import './MdxViewer.css'

type MdxViewerProps = {
  mdx: string
  readOnly?: boolean
  onChange?: (value: string) => void
  isOpen?: boolean
  onToggle?: () => void
}

export function MdxViewer({ mdx, readOnly = true, onChange, isOpen = true, onToggle }: MdxViewerProps) {
  return (
    <SectionCard collapsible isOpen={isOpen} onToggle={onToggle} title="MDX đang chạy:">
      <textarea className="mdx-viewer" onChange={(event) => onChange?.(event.target.value)} readOnly={readOnly} value={mdx} />
    </SectionCard>
  )
}