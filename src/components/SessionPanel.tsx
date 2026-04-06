import { useRef } from 'react'

import type { SessionState } from '../core/types'
import type { SavedSnapshot } from '../core/session'
import { PRESET_OPTIONS } from '../core/presets'
import { Panel } from './Panel'

interface SessionPanelProps {
  session: SessionState
  snapshots: SavedSnapshot[]
  onSessionChange: (patch: Partial<SessionState>) => void
  onApplyPreset: (key: string) => void
  onSaveSnapshot: () => void
  onLoadSnapshot: (snapshot: SavedSnapshot) => void
  onDeleteSnapshot: (snapshot: SavedSnapshot) => void
  onExportSession: () => void
  onImportSession: (file: File) => void
}

export function SessionPanel({
  session,
  snapshots,
  onSessionChange,
  onApplyPreset,
  onSaveSnapshot,
  onLoadSnapshot,
  onDeleteSnapshot,
  onExportSession,
  onImportSession,
}: SessionPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  return (
    <Panel title="Sessions" subtitle="Presets, snapshots, and portability">
      <div className="field-grid">
        <label className="field">
          <span>Analysis name</span>
          <input value={session.name} onChange={(event) => onSessionChange({ name: event.target.value })} />
        </label>
        <label className="field">
          <span>Preset library</span>
          <select defaultValue="" onChange={(event) => event.target.value && onApplyPreset(event.target.value)}>
            <option value="" disabled>
              Apply built-in preset
            </option>
            {PRESET_OPTIONS.map((preset) => (
              <option key={preset.key} value={preset.key}>
                {preset.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="field">
        <span>Description</span>
        <textarea
          rows={4}
          value={session.description}
          onChange={(event) => onSessionChange({ description: event.target.value })}
        />
      </label>

      <div className="chip-row">
        <button type="button" className="primary-action" onClick={onSaveSnapshot}>
          Save snapshot
        </button>
        <button type="button" className="ghost-chip" onClick={onExportSession}>
          Export session JSON
        </button>
        <button type="button" className="ghost-chip" onClick={() => fileInputRef.current?.click()}>
          Import session JSON
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) {
            onImportSession(file)
            event.target.value = ''
          }
        }}
      />

      <div className="stack">
        {snapshots.length === 0 ? (
          <p className="subtle-copy">No saved snapshots yet.</p>
        ) : (
          snapshots.map((snapshot) => (
            <article key={snapshot.id} className="snapshot-card">
              <div>
                <h3>{snapshot.name}</h3>
                <p>{new Date(snapshot.savedAt).toLocaleString()}</p>
              </div>
              <div className="chip-row compact">
                <button type="button" className="ghost-chip" onClick={() => onLoadSnapshot(snapshot)}>
                  Load
                </button>
                <button type="button" className="ghost-chip danger" onClick={() => onDeleteSnapshot(snapshot)}>
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </Panel>
  )
}
