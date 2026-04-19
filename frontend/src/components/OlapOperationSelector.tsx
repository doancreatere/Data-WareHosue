import { SectionCard } from './SectionCard'
import type { OlapOperationDefinition } from '../data/olapOperations'
import type { OlapOperationId } from '../types/olap'
import './OlapOperationSelector.css'

type OlapOperationSelectorProps = {
  operations: OlapOperationDefinition[]
  selectedOperation: OlapOperationId
  onSelect: (operation: OlapOperationId) => void
}

export function OlapOperationSelector({ operations, selectedOperation, onSelect }: OlapOperationSelectorProps) {
  return (
    <SectionCard title="Phép toán OLAP">
      <div className="operation-grid">
        {operations.map((operation) => {
          const isSelected = operation.id === selectedOperation

          return (
            <button
              className={`operation-card${isSelected ? ' operation-card--active' : ''}`}
              key={operation.id}
              onClick={() => onSelect(operation.id)}
              type="button"
            >
              <span className="operation-card__title">{operation.title}</span>
            </button>
          )
        })}
      </div>
    </SectionCard>
  )
}