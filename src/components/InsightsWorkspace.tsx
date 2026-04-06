import { isNumericCell } from '../core/cells'
import type { ComputedDataset, SessionState } from '../core/types'
import { Panel } from './Panel'

interface InsightsWorkspaceProps {
  dataset: ComputedDataset
  session: SessionState
}

function correlationTone(value: number): string {
  const opacity = Math.min(0.92, Math.abs(value))
  return value >= 0
    ? `rgba(34, 197, 94, ${opacity})`
    : `rgba(244, 63, 94, ${opacity})`
}

export function InsightsWorkspace({ dataset, session }: InsightsWorkspaceProps) {
  const inspectColumn = dataset.inspectColumn
  const selectedRow = dataset.rows[session.table.selectedRowIndex]
  const selectedCell = inspectColumn ? selectedRow?.cells[inspectColumn.id] : undefined

  return (
    <section className="workspace-stack">
      <div className="workspace-header">
        <div>
          <p className="panel-kicker">Insights</p>
          <h2>Auto-generated findings and exact decimal inspection</h2>
        </div>
      </div>

      <div className="insight-grid">
        <Panel title="Narrative" subtitle="What the current configuration suggests">
          <div className="stack">
            {dataset.insights.length === 0 ? (
              <p className="subtle-copy">Generate or transform a dataset to populate insights.</p>
            ) : (
              dataset.insights.map((insight) => <article key={insight} className="insight-card">{insight}</article>)
            )}
            {dataset.issues.length > 0 ? (
              <div className="issue-list">
                {dataset.issues.map((issue) => (
                  <p key={issue}>{issue}</p>
                ))}
              </div>
            ) : null}
          </div>
        </Panel>

        <Panel title="Inspector" subtitle="Selected row and exact decimal behavior">
          {isNumericCell(selectedCell) ? (
            <div className="stack">
              <div className="stat-grid inspector-grid">
                <article className="stat-card">
                  <p>Displayed</p>
                  <strong>{selectedCell.display}</strong>
                </article>
                <article className="stat-card">
                  <p>Exact fraction</p>
                  <strong>{selectedCell.analysis.exactFraction ?? selectedCell.exactDisplay}</strong>
                </article>
                <article className="stat-card">
                  <p>Classification</p>
                  <strong>{selectedCell.analysis.classification}</strong>
                </article>
                <article className="stat-card">
                  <p>Cycle length</p>
                  <strong>{selectedCell.analysis.cycleLength ?? '—'}</strong>
                </article>
              </div>
              <div className="field">
                <span>Expansion preview</span>
                <code className="expansion-preview">{selectedCell.analysis.expansion ?? selectedCell.exactDisplay}</code>
              </div>
              <div className="field">
                <span>Prime factors</span>
                <p className="subtle-copy">{selectedCell.analysis.denominatorPrimeFactors?.join(' · ') ?? '—'}</p>
              </div>
              <div className="field">
                <span>Explanation</span>
                <p className="subtle-copy">{selectedCell.analysis.explanation}</p>
              </div>
            </div>
          ) : (
            <p className="subtle-copy">Select a row whose inspected column is numeric to view exact decimal analysis.</p>
          )}
        </Panel>
      </div>

      <div className="insight-grid">
        <Panel title="Statistics" subtitle={inspectColumn ? `${inspectColumn.label} summary` : 'Summary'}>
          {dataset.summaryStats ? (
            <div className="stat-grid">
              {Object.entries(dataset.summaryStats).map(([key, value]) => (
                <article key={key} className="stat-card">
                  <p>{key}</p>
                  <strong>{String(value)}</strong>
                </article>
              ))}
            </div>
          ) : (
            <p className="subtle-copy">No numeric summary is available for the current inspected column.</p>
          )}
        </Panel>

        <Panel title="Correlations" subtitle="Numeric column relationships">
          <div className="correlation-grid">
            {dataset.correlations.slice(0, 18).map((entry) => (
              <article
                key={`${entry.a}-${entry.b}`}
                className="correlation-card"
                style={{ background: correlationTone(entry.value) }}
              >
                <p>
                  {entry.a} vs {entry.b}
                </p>
                <strong>{entry.value.toFixed(4)}</strong>
              </article>
            ))}
          </div>
        </Panel>
      </div>
    </section>
  )
}
