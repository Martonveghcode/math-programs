import type { DatasetConfig } from '../core/types'
import { Panel } from './Panel'

interface DatasetPanelProps {
  dataset: DatasetConfig
  issues: string[]
  onChange: (patch: Partial<DatasetConfig>) => void
}

const EXAMPLES = [
  {
    label: 'Reciprocal set',
    value: '0.3\n0.25\n0.2\n0.15\n0.009\n0.008',
  },
  {
    label: 'Mixed scales',
    value: '0.001\n0.01\n0.1\n1\n10',
  },
  {
    label: 'Fractions and percents',
    value: '1/3\n1/8\n12.5%\n20%\n0.45',
  },
]

export function DatasetPanel({ dataset, issues, onChange }: DatasetPanelProps) {
  return (
    <Panel title="Dataset" subtitle="Input source and generation">
      <div className="field-grid">
        <label className="field">
          <span>Dataset name</span>
          <input value={dataset.name} onChange={(event) => onChange({ name: event.target.value })} />
        </label>
      </div>

      <div className="segmented-control">
        {(['manual', 'linear', 'logarithmic'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            className={dataset.mode === mode ? 'active' : undefined}
            onClick={() => onChange({ mode })}
          >
            {mode}
          </button>
        ))}
      </div>

      {dataset.mode === 'manual' ? (
        <div className="stack">
          <label className="field">
            <span>Paste values</span>
            <textarea
              rows={12}
              value={dataset.manualInput}
              onChange={(event) => onChange({ manualInput: event.target.value })}
              placeholder="Enter decimals, fractions, percentages, or scientific notation"
            />
          </label>
          <div className="chip-row">
            {EXAMPLES.map((example) => (
              <button
                key={example.label}
                type="button"
                className="ghost-chip"
                onClick={() => onChange({ manualInput: example.value })}
              >
                {example.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {dataset.mode === 'linear' ? (
        <div className="field-grid">
          <label className="field">
            <span>Min / start</span>
            <input value={dataset.linearStart} onChange={(event) => onChange({ linearStart: event.target.value })} />
          </label>
          <label className="field">
            <span>Max / end</span>
            <input value={dataset.linearEnd} onChange={(event) => onChange({ linearEnd: event.target.value })} />
          </label>
          <label className="field">
            <span>Step</span>
            <input value={dataset.linearStep} onChange={(event) => onChange({ linearStep: event.target.value })} />
          </label>
          <label className="field">
            <span>Max values</span>
            <input
              type="number"
              min={1}
              value={dataset.linearCount}
              onChange={(event) => onChange({ linearCount: Number(event.target.value) || 1 })}
            />
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={dataset.linearIncludeEnd}
              onChange={(event) => onChange({ linearIncludeEnd: event.target.checked })}
            />
            <span>Force include end value</span>
          </label>
        </div>
      ) : null}

      {dataset.mode === 'logarithmic' ? (
        <div className="field-grid">
          <label className="field">
            <span>Min</span>
            <input
              value={dataset.logarithmicMin}
              onChange={(event) => onChange({ logarithmicMin: event.target.value })}
            />
          </label>
          <label className="field">
            <span>Max</span>
            <input
              value={dataset.logarithmicMax}
              onChange={(event) => onChange({ logarithmicMax: event.target.value })}
            />
          </label>
          <label className="field">
            <span>Count</span>
            <input
              type="number"
              min={2}
              value={dataset.logarithmicCount}
              onChange={(event) => onChange({ logarithmicCount: Number(event.target.value) || 2 })}
            />
          </label>
          <label className="field">
            <span>Base</span>
            <input
              value={dataset.logarithmicBase}
              onChange={(event) => onChange({ logarithmicBase: event.target.value })}
            />
          </label>
        </div>
      ) : null}

      {issues.length > 0 ? (
        <div className="issue-list">
          {issues.map((issue) => (
            <p key={issue}>{issue}</p>
          ))}
        </div>
      ) : null}
    </Panel>
  )
}
