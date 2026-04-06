import { ROUNDING_OPTIONS } from '../core/decimal'
import type { ComputedColumn, PrecisionConfig, TableConfig } from '../core/types'
import { Panel } from './Panel'

interface PrecisionPanelProps {
  precision: PrecisionConfig
  inspectColumnId: string
  theme: 'dark' | 'light'
  table: TableConfig
  numericColumns: ComputedColumn[]
  onPrecisionChange: (patch: Partial<PrecisionConfig>) => void
  onInspectChange: (inspectColumnId: string) => void
  onTableChange: (patch: Partial<TableConfig>) => void
  onThemeChange: (theme: 'dark' | 'light') => void
}

export function PrecisionPanel({
  precision,
  inspectColumnId,
  theme,
  table,
  numericColumns,
  onPrecisionChange,
  onInspectChange,
  onTableChange,
  onThemeChange,
}: PrecisionPanelProps) {
  return (
    <Panel title="Precision" subtitle="Numeric handling and inspection">
      <div className="field-grid">
        <label className="field">
          <span>Internal precision</span>
          <input
            type="number"
            min={8}
            max={400}
            value={precision.precision}
            onChange={(event) => onPrecisionChange({ precision: Number(event.target.value) || 8 })}
          />
        </label>
        <label className="field">
          <span>Displayed digits</span>
          <input
            type="number"
            min={4}
            max={80}
            value={precision.displayDigits}
            onChange={(event) => onPrecisionChange({ displayDigits: Number(event.target.value) || 4 })}
          />
        </label>
        <label className="field">
          <span>Expansion preview digits</span>
          <input
            type="number"
            min={12}
            max={200}
            value={precision.expansionDigits}
            onChange={(event) => onPrecisionChange({ expansionDigits: Number(event.target.value) || 12 })}
          />
        </label>
        <label className="field">
          <span>Notation</span>
          <select
            value={precision.notation}
            onChange={(event) => onPrecisionChange({ notation: event.target.value as PrecisionConfig['notation'] })}
          >
            <option value="auto">Auto</option>
            <option value="standard">Standard</option>
            <option value="scientific">Scientific</option>
          </select>
        </label>
        <label className="field">
          <span>Rounding</span>
          <select
            value={precision.rounding}
            onChange={(event) =>
              onPrecisionChange({ rounding: Number(event.target.value) as PrecisionConfig['rounding'] })
            }
          >
            {ROUNDING_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Inspect column</span>
          <select value={inspectColumnId} onChange={(event) => onInspectChange(event.target.value)}>
            {numericColumns.map((column) => (
              <option key={column.id} value={column.id}>
                {column.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="field-grid">
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={table.showAnalysisColumns}
            onChange={(event) => onTableChange({ showAnalysisColumns: event.target.checked })}
          />
          <span>Show inspection metadata columns in the table</span>
        </label>
      </div>

      <div className="segmented-control">
        {(['dark', 'light'] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={theme === value ? 'active' : undefined}
            onClick={() => onThemeChange(value)}
          >
            {value}
          </button>
        ))}
      </div>
    </Panel>
  )
}
