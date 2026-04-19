import type { SelectorField } from '../types/olap'
import { SectionCard } from './SectionCard'
import './FormControls.css'
import './ParameterGrid.css'

type ParameterGridProps = {
  title: string
  fields: SelectorField[]
  onFieldChange: (fieldId: string, value: string) => void
  showAllLabels?: boolean
  isOpen?: boolean
  onToggle?: () => void
}

export function ParameterGrid({ title, fields, onFieldChange, showAllLabels = false, isOpen = true, onToggle }: ParameterGridProps) {
  return (
    <SectionCard collapsible isOpen={isOpen} onToggle={onToggle} title={title}>
      <div className="parameter-grid">
        {fields.map((field, index) => (
          <label className="field-block" key={field.id}>
            <span className={`field-block__label${showAllLabels || index === 0 ? '' : ' field-block__label--ghost'}`}>{field.label}</span>
            <select disabled={field.disabled} onChange={(event) => onFieldChange(field.id, event.target.value)} value={field.value}>
              {field.options.map((option) => (
                <option disabled={option.disabled} key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </SectionCard>
  )
}