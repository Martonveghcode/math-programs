import { clonePreset } from './presets'
import type { ChartConfig, SessionState, TransformDefinition, TransformType } from './types'

const STORAGE_KEY = 'precision-lab-snapshots'

export interface SavedSnapshot {
  id: string
  name: string
  savedAt: string
  state: SessionState
}

export function defaultSession(): SessionState {
  return clonePreset('reciprocal')
}

export function createTransform(type: TransformType, index: number): TransformDefinition {
  return {
    id: `${type}_${index + 1}`,
    label: defaultTransformLabel(type, index + 1),
    type,
    sourceColumnId: 'x',
    enabled: true,
    power: '2',
    root: '2',
    window: 3,
    expression: '1 / x',
  }
}

export function defaultTransformLabel(type: TransformType, order: number): string {
  const base = {
    reciprocal: '1/x',
    multiplierToOne: 'Multiplier to 1',
    difference: 'Difference',
    ratio: 'Ratio',
    percentChange: 'Percent change',
    log10: 'log10',
    ln: 'ln',
    power: 'Power',
    root: 'Root',
    normalize: 'Normalize',
    movingAverage: 'Moving average',
    firstDerivative: 'First derivative',
    secondDerivative: 'Second derivative',
    custom: 'Custom formula',
  } satisfies Record<TransformType, string>

  return `${base[type]} ${order}`
}

export function createChart(id: string): ChartConfig {
  return {
    id,
    title: id === 'primary' ? 'Primary chart' : 'Secondary chart',
    type: 'scatter',
    xColumnId: 'x',
    yColumnId: 'x',
    xScale: 'linear',
    yScale: 'linear',
    zScale: 'linear',
    showRegression: false,
  }
}

export function loadSnapshots(): SavedSnapshot[] {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    return []
  }

  try {
    return JSON.parse(raw) as SavedSnapshot[]
  } catch {
    return []
  }
}

export function saveSnapshot(snapshot: SavedSnapshot): SavedSnapshot[] {
  const existing = loadSnapshots().filter((entry) => entry.id !== snapshot.id)
  const next = [snapshot, ...existing].slice(0, 12)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  return next
}

export function deleteSnapshot(id: string): SavedSnapshot[] {
  const remaining = loadSnapshots().filter((entry) => entry.id !== id)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining))
  return remaining
}
