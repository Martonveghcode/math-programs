import type Decimal from 'decimal.js'

export type DatasetMode = 'manual' | 'linear' | 'logarithmic'
export type NotationMode = 'auto' | 'standard' | 'scientific'
export type WorkspaceTab = 'charts' | 'insights' | 'table' | 'sessions'
export type SidebarTab = 'dataset' | 'transforms' | 'precision' | 'sessions'
export type CellKind = 'numeric' | 'text' | 'boolean' | 'error' | 'empty'
export type DecimalClassification =
  | 'terminating'
  | 'repeating'
  | 'approximate'
  | 'undefined'
export type TransformType =
  | 'reciprocal'
  | 'multiplierToOne'
  | 'difference'
  | 'ratio'
  | 'percentChange'
  | 'log10'
  | 'ln'
  | 'power'
  | 'root'
  | 'normalize'
  | 'movingAverage'
  | 'firstDerivative'
  | 'secondDerivative'
  | 'custom'
export type ChartType =
  | 'scatter'
  | 'line'
  | 'bar'
  | 'histogram'
  | 'heatmap'
  | 'scatter3d'
  | 'surface'
  | 'dualAxis'
export type AxisScale = 'linear' | 'log'

export interface Rational {
  numerator: bigint
  denominator: bigint
}

export interface PrecisionConfig {
  precision: number
  displayDigits: number
  notation: NotationMode
  rounding: Decimal.Rounding
  expansionDigits: number
}

export interface DatasetConfig {
  name: string
  mode: DatasetMode
  manualInput: string
  linearStart: string
  linearEnd: string
  linearStep: string
  linearCount: number
  linearIncludeEnd: boolean
  logarithmicMin: string
  logarithmicMax: string
  logarithmicCount: number
  logarithmicBase: string
}

export interface TransformDefinition {
  id: string
  label: string
  type: TransformType
  sourceColumnId: string
  enabled: boolean
  power?: string
  root?: string
  logBase?: string
  window?: number
  expression?: string
}

export interface ChartConfig {
  id: string
  title: string
  type: ChartType
  xColumnId: string
  yColumnId: string
  zColumnId?: string
  colorColumnId?: string
  sizeColumnId?: string
  labelColumnId?: string
  secondaryYColumnId?: string
  xScale: AxisScale
  yScale: AxisScale
  zScale: AxisScale
  showRegression: boolean
}

export interface TableConfig {
  globalFilter: string
  showAnalysisColumns: boolean
  selectedRowIndex: number
}

export interface SessionState {
  name: string
  description: string
  dataset: DatasetConfig
  transforms: TransformDefinition[]
  precision: PrecisionConfig
  inspectColumnId: string
  primaryChart: ChartConfig
  secondaryChart: ChartConfig
  showSecondaryChart: boolean
  table: TableConfig
  theme: 'dark' | 'light'
}

export interface DecimalBehavior {
  classification: DecimalClassification
  exactFraction?: string
  denominator?: string
  denominatorPrimeFactors?: string[]
  decimalPlaces?: number
  cycleLength?: number
  explanation: string
  expansion?: string
  isExact: boolean
}

export interface NumericCell {
  kind: 'numeric'
  decimal: Decimal
  rational?: Rational
  rawInput?: string
  display: string
  scientific: string
  standard: string
  exactDisplay: string
  approxNumber: number | null
  analysis: DecimalBehavior
}

export interface TextCell {
  kind: 'text'
  value: string
  display: string
}

export interface BooleanCell {
  kind: 'boolean'
  value: boolean
  display: string
}

export interface ErrorCell {
  kind: 'error'
  message: string
  display: string
}

export interface EmptyCell {
  kind: 'empty'
  display: string
}

export type CellValue = NumericCell | TextCell | BooleanCell | ErrorCell | EmptyCell

export interface ComputedColumn {
  id: string
  label: string
  kind: CellKind
  role: 'base' | 'transform' | 'analysis'
  formula?: string
  values: CellValue[]
  numeric: boolean
  description?: string
}

export interface ComputedRow {
  rowIndex: number
  cells: Record<string, CellValue>
}

export interface SummaryStats {
  count: number
  mean: string
  median: string
  mode: string
  variance: string
  standardDeviation: string
  min: string
  max: string
  q1: string
  q3: string
  skewness: string
}

export interface CorrelationEntry {
  a: string
  b: string
  value: number
}

export interface ComputedDataset {
  rows: ComputedRow[]
  columns: ComputedColumn[]
  numericColumns: ComputedColumn[]
  inspectColumn?: ComputedColumn
  summaryStats: SummaryStats | null
  insights: string[]
  correlations: CorrelationEntry[]
  issues: string[]
}

export interface DecimalContext {
  Decimal: typeof Decimal
  precision: PrecisionConfig
}

export interface EvaluationContext {
  rowIndex: number
  baseCells: NumericCell[]
  sourceCells: CellValue[]
  currentColumns: Record<string, CellValue[]>
  precision: DecimalContext
}
