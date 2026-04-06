import { startTransition, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { BarChart3, Database, Gauge, Lightbulb, SaveAll, Sigma } from 'lucide-react'

import { ChartWorkspace } from './components/ChartWorkspace'
import { DataTable } from './components/DataTable'
import { DatasetPanel } from './components/DatasetPanel'
import { InsightsWorkspace } from './components/InsightsWorkspace'
import { PrecisionPanel } from './components/PrecisionPanel'
import { SessionPanel } from './components/SessionPanel'
import { TransformsPanel } from './components/TransformsPanel'
import { computeDataset } from './core/engine'
import { clonePreset, PRESET_OPTIONS } from './core/presets'
import { createTransform, defaultSession, deleteSnapshot, loadSnapshots, saveSnapshot } from './core/session'
import type {
  DatasetConfig,
  PrecisionConfig,
  SessionState,
  SidebarTab,
  TableConfig,
  TransformDefinition,
  TransformType,
  WorkspaceTab,
} from './core/types'

function exportJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

const SIDEBAR_TABS: { id: SidebarTab; label: string; icon: typeof Database }[] = [
  { id: 'dataset', label: 'Dataset', icon: Database },
  { id: 'transforms', label: 'Transforms', icon: Sigma },
  { id: 'precision', label: 'Precision', icon: Gauge },
  { id: 'sessions', label: 'Sessions', icon: SaveAll },
]

const WORKSPACE_TABS: { id: WorkspaceTab; label: string; icon: typeof BarChart3 }[] = [
  { id: 'charts', label: 'Charts', icon: BarChart3 },
  { id: 'insights', label: 'Insights', icon: Lightbulb },
  { id: 'table', label: 'Table', icon: Database },
  { id: 'sessions', label: 'Session', icon: SaveAll },
]

export default function App() {
  const [session, setSession] = useState<SessionState>(() => defaultSession())
  const [snapshots, setSnapshots] = useState(() => loadSnapshots())
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('dataset')
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('charts')
  const deferredSession = useDeferredValue(session)
  const dataset = useMemo(() => computeDataset(deferredSession), [deferredSession])

  useEffect(() => {
    if (!dataset.numericColumns.some((column) => column.id === session.inspectColumnId)) {
      setSession((current) => ({ ...current, inspectColumnId: dataset.numericColumns[0]?.id ?? 'x' }))
    }
  }, [dataset.numericColumns, session.inspectColumnId])

  const updateDataset = (patch: Partial<DatasetConfig>) => {
    setSession((current) => ({ ...current, dataset: { ...current.dataset, ...patch } }))
  }

  const updatePrecision = (patch: Partial<PrecisionConfig>) => {
    setSession((current) => ({ ...current, precision: { ...current.precision, ...patch } }))
  }

  const updateTable = (patch: Partial<TableConfig>) => {
    setSession((current) => ({ ...current, table: { ...current.table, ...patch } }))
  }

  const updateTransform = (id: string, patch: Partial<TransformDefinition>) => {
    setSession((current) => ({
      ...current,
      transforms: current.transforms.map((transform) =>
        transform.id === id ? { ...transform, ...patch } : transform,
      ),
    }))
  }

  const addTransform = (type: TransformType) => {
    setSession((current) => ({
      ...current,
      transforms: [...current.transforms, createTransform(type, current.transforms.length)],
    }))
    setSidebarTab('transforms')
  }

  const removeTransform = (id: string) => {
    setSession((current) => ({
      ...current,
      transforms: current.transforms.filter((transform) => transform.id !== id),
    }))
  }

  const applyPreset = (key: string) => {
    startTransition(() => {
      setSession(clonePreset(key))
      setSidebarTab('dataset')
      setWorkspaceTab('charts')
    })
  }

  const saveCurrentSnapshot = () => {
    const saved = saveSnapshot({
      id: crypto.randomUUID(),
      name: session.name,
      savedAt: new Date().toISOString(),
      state: session,
    })
    setSnapshots(saved)
  }

  const loadSnapshotState = (nextSession: SessionState) => {
    startTransition(() => {
      setSession(structuredClone(nextSession))
      setWorkspaceTab('charts')
    })
  }

  const deleteSnapshotEntry = (id: string) => {
    setSnapshots(deleteSnapshot(id))
  }

  const importSession = async (file: File) => {
    const raw = await file.text()
    const parsed = JSON.parse(raw) as SessionState
    loadSnapshotState(parsed)
  }

  return (
    <div className={`app-shell theme-${session.theme}`}>
      <aside className="sidebar">
        <div className="brand-card">
          <div className="brand-card__copy">
            <p className="eyebrow">Precision Lab</p>
            <h1>High-precision number analysis</h1>
            <p>
              Explore reciprocals, repeating decimals, transformation pipelines, and multi-axis charts without relying
              on normal floating point for core calculations.
            </p>
          </div>
          <div className="status-strip">
            <article>
              <strong>{dataset.rows.length}</strong>
              <span>rows</span>
            </article>
            <article>
              <strong>{dataset.numericColumns.length}</strong>
              <span>numeric columns</span>
            </article>
            <article>
              <strong>{session.precision.precision}</strong>
              <span>precision</span>
            </article>
          </div>
          <div className="preset-row">
            {PRESET_OPTIONS.map((preset) => (
              <button key={preset.key} type="button" className="ghost-chip" onClick={() => applyPreset(preset.key)}>
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <nav className="tab-strip">
          {SIDEBAR_TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                type="button"
                className={sidebarTab === tab.id ? 'active' : undefined}
                onClick={() => setSidebarTab(tab.id)}
              >
                <Icon size={16} />
                {tab.label}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-content">
          {sidebarTab === 'dataset' ? (
            <DatasetPanel dataset={session.dataset} issues={dataset.issues} onChange={updateDataset} />
          ) : null}
          {sidebarTab === 'transforms' ? (
            <TransformsPanel
              transforms={session.transforms}
              sourceColumns={dataset.columns.filter((column) => column.numeric)}
              onAdd={addTransform}
              onUpdate={updateTransform}
              onRemove={removeTransform}
            />
          ) : null}
          {sidebarTab === 'precision' ? (
            <PrecisionPanel
              precision={session.precision}
              inspectColumnId={session.inspectColumnId}
              theme={session.theme}
              table={session.table}
              numericColumns={dataset.numericColumns}
              onPrecisionChange={updatePrecision}
              onInspectChange={(inspectColumnId) => setSession((current) => ({ ...current, inspectColumnId }))}
              onTableChange={updateTable}
              onThemeChange={(theme) => setSession((current) => ({ ...current, theme }))}
            />
          ) : null}
          {sidebarTab === 'sessions' ? (
            <SessionPanel
              session={session}
              snapshots={snapshots}
              onSessionChange={(patch) => setSession((current) => ({ ...current, ...patch }))}
              onApplyPreset={applyPreset}
              onSaveSnapshot={saveCurrentSnapshot}
              onLoadSnapshot={(snapshot) => loadSnapshotState(snapshot.state)}
              onDeleteSnapshot={(snapshot) => deleteSnapshotEntry(snapshot.id)}
              onExportSession={() => exportJson('precision-lab-session.json', session)}
              onImportSession={importSession}
            />
          ) : null}
        </div>
      </aside>

      <main className="workspace">
        <header className="workspace-topbar">
          <div>
            <p className="eyebrow">{session.name}</p>
            <h2>{session.description || 'Interactive arbitrary-precision analysis workspace'}</h2>
          </div>
          <div className="chip-row">
            <span className="info-pill">Inspecting: {dataset.inspectColumn?.label ?? 'x'}</span>
            <span className="info-pill">
              {session.precision.displayDigits} display digits / {session.precision.notation}
            </span>
          </div>
        </header>

        <nav className="tab-strip workspace-tabs">
          {WORKSPACE_TABS.filter((tab) => tab.id !== 'sessions').map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                type="button"
                className={workspaceTab === tab.id ? 'active' : undefined}
                onClick={() => setWorkspaceTab(tab.id)}
              >
                <Icon size={16} />
                {tab.label}
              </button>
            )
          })}
        </nav>

        <div className="workspace-content">
          {workspaceTab === 'charts' ? (
            <>
              <ChartWorkspace
                dataset={dataset}
                primaryChart={session.primaryChart}
                secondaryChart={session.secondaryChart}
                showSecondaryChart={session.showSecondaryChart}
                theme={session.theme}
                onChartChange={(slot, patch) =>
                  setSession((current) => ({
                    ...current,
                    [slot === 'primary' ? 'primaryChart' : 'secondaryChart']: {
                      ...(slot === 'primary' ? current.primaryChart : current.secondaryChart),
                      ...patch,
                    },
                  }))
                }
                onToggleSecondary={(showSecondaryChart) =>
                  setSession((current) => ({ ...current, showSecondaryChart }))
                }
              />
              <DataTable dataset={dataset} tableConfig={session.table} onTableChange={updateTable} />
            </>
          ) : null}

          {workspaceTab === 'insights' ? (
            <>
              <InsightsWorkspace dataset={dataset} session={session} />
              <DataTable dataset={dataset} tableConfig={session.table} onTableChange={updateTable} />
            </>
          ) : null}

          {workspaceTab === 'table' ? (
            <DataTable dataset={dataset} tableConfig={session.table} onTableChange={updateTable} />
          ) : null}
        </div>
      </main>
    </div>
  )
}
