import type { FilterField } from '../types/olap'
import { SectionCard } from './SectionCard'
import './FormControls.css'
import './FilterGrid.css'

type FilterGridProps = {
  title?: string
  fields: FilterField[]
  onFieldChange: (fieldId: string, value: string) => void
  isOpen?: boolean
  onToggle?: () => void
}

export function FilterGrid({ title = "Bộ lọc dữ liệu (nhập nhiều giá trị phân cách bằng ';'):", fields, onFieldChange, isOpen = true, onToggle }: FilterGridProps) {
  return (
    <SectionCard collapsible isOpen={isOpen} onToggle={onToggle} title={title}>
      <div className="filter-grid">
        {fields.map((field) => (
          <label className="field-block" key={field.id}>
            <span className="field-block__label">{field.label}</span>
            <input
              disabled={field.disabled}
              onChange={(event) => onFieldChange(field.id, event.target.value)}
              placeholder={field.placeholder}
              value={field.value}
            />
          </label>
        ))}
      </div>
    </SectionCard>
  )
}