import type { ComputedColumn, TransformDefinition, TransformType } from '../core/types'
import { defaultTransformLabel } from '../core/session'
import { FormulaBadge } from './FormulaBadge'
import { Panel } from './Panel'

interface TransformsPanelProps {
  transforms: TransformDefinition[]
  sourceColumns: ComputedColumn[]
  onAdd: (type: TransformType) => void
  onUpdate: (id: string, patch: Partial<TransformDefinition>) => void
  onRemove: (id: string) => void
}

const TRANSFORM_OPTIONS: { value: TransformType; label: string }[] = [
  { value: 'reciprocal', label: 'Reciprocal 1/x' },
  { value: 'multiplierToOne', label: 'Multiplier to 1' },
  { value: 'difference', label: 'Difference' },
  { value: 'ratio', label: 'Ratio' },
  { value: 'percentChange', label: 'Percent change' },
  { value: 'log10', label: 'log10' },
  { value: 'ln', label: 'ln' },
  { value: 'power', label: 'Power' },
  { value: 'root', label: 'Root' },
  { value: 'normalize', label: 'Normalize' },
  { value: 'movingAverage', label: 'Moving average' },
  { value: 'firstDerivative', label: 'First derivative' },
  { value: 'secondDerivative', label: 'Second derivative' },
  { value: 'custom', label: 'Custom formula' },
]

export function TransformsPanel({
  transforms,
  sourceColumns,
  onAdd,
  onUpdate,
  onRemove,
}: TransformsPanelProps) {
  return (
    <Panel
      title="Transforms"
      subtitle="Derived columns and formulas"
      actions={
        <div className="chip-row">
          {TRANSFORM_OPTIONS.slice(0, 5).map((option) => (
            <button key={option.value} type="button" className="ghost-chip" onClick={() => onAdd(option.value)}>
              {option.label}
            </button>
          ))}
        </div>
      }
    >
      <details className="accordion" open>
        <summary>Add more transform types</summary>
        <div className="chip-row compact">
          {TRANSFORM_OPTIONS.slice(5).map((option) => (
            <button key={option.value} type="button" className="ghost-chip" onClick={() => onAdd(option.value)}>
              {option.label}
            </button>
          ))}
        </div>
      </details>

      <div className="stack">
        {transforms.map((transform, index) => (
          <article key={transform.id} className="transform-card">
            <div className="transform-card__head">
              <div>
                <h3>{transform.label}</h3>
                <FormulaBadge formula={transform.expression ?? defaultTransformLabel(transform.type, index + 1)} />
              </div>
              <div className="chip-row compact">
                <label className="checkbox-field mini">
                  <input
                    type="checkbox"
                    checked={transform.enabled}
                    onChange={(event) => onUpdate(transform.id, { enabled: event.target.checked })}
                  />
                  <span>Enabled</span>
                </label>
                <button type="button" className="ghost-chip danger" onClick={() => onRemove(transform.id)}>
                  Remove
                </button>
              </div>
            </div>

            <div className="field-grid">
              <label className="field">
                <span>Label</span>
                <input value={transform.label} onChange={(event) => onUpdate(transform.id, { label: event.target.value })} />
              </label>
              <label className="field">
                <span>Type</span>
                <select
                  value={transform.type}
                  onChange={(event) => onUpdate(transform.id, { type: event.target.value as TransformType })}
                >
                  {TRANSFORM_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Source column</span>
                <select
                  value={transform.sourceColumnId}
                  onChange={(event) => onUpdate(transform.id, { sourceColumnId: event.target.value })}
                >
                  {sourceColumns
                    .filter((column) => column.numeric)
                    .map((column) => (
                      <option key={column.id} value={column.id}>
                        {column.label}
                      </option>
                    ))}
                </select>
              </label>
            </div>

            {transform.type === 'power' ? (
              <label className="field">
                <span>Exponent</span>
                <input value={transform.power ?? '2'} onChange={(event) => onUpdate(transform.id, { power: event.target.value })} />
              </label>
            ) : null}

            {transform.type === 'root' ? (
              <label className="field">
                <span>Root order</span>
                <input value={transform.root ?? '2'} onChange={(event) => onUpdate(transform.id, { root: event.target.value })} />
              </label>
            ) : null}

            {transform.type === 'movingAverage' ? (
              <label className="field">
                <span>Window</span>
                <input
                  type="number"
                  min={2}
                  value={transform.window ?? 3}
                  onChange={(event) => onUpdate(transform.id, { window: Number(event.target.value) || 2 })}
                />
              </label>
            ) : null}

            {transform.type === 'custom' ? (
              <label className="field">
                <span>Expression</span>
                <textarea
                  rows={4}
                  value={transform.expression ?? '1 / x'}
                  onChange={(event) => onUpdate(transform.id, { expression: event.target.value })}
                  placeholder="Use x, prev, next, i, y[i+1], decimalPlaces(...), isRepeating(...)"
                />
              </label>
            ) : null}
          </article>
        ))}
      </div>
    </Panel>
  )
}
