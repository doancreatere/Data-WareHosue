import type { SelectorField } from '../types/olap'
import { SectionCard } from './SectionCard'
import './FormControls.css'
import './Toolbar.css'

type ToolbarProps = {
  fields: SelectorField[]
  isSubmitting?: boolean
  isSubmitDisabled?: boolean
  onFieldChange: (fieldId: string, value: string) => void
  onSubmit: () => void
}

export function Toolbar({
  fields,
  isSubmitting = false,
  isSubmitDisabled = false,
  onFieldChange,
  onSubmit,
}: ToolbarProps) {
  return (
    <SectionCard compact>
      <div className="toolbar-grid">
        {fields.map((field) => (
          <label className="field-block" key={field.id}>
            <span className="field-block__label">{field.label}</span>
            <select disabled={field.disabled} onChange={(event) => onFieldChange(field.id, event.target.value)} value={field.value}>
              {field.options.map((option) => (
                <option disabled={option.disabled} key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ))}
        <div className="field-block toolbar-grid__action">
          <span className="field-block__label field-block__label--ghost">Truy xuất</span>
          <button className="primary-button toolbar-grid__button" disabled={isSubmitDisabled || isSubmitting} onClick={onSubmit} type="button">
            {isSubmitting ? 'Đang truy xuất...' : 'Truy xuất'}
          </button>
        </div>
      </div>
    </SectionCard>
  )
}