import * as PlotlyFactoryModule from 'react-plotly.js/factory'
import * as PlotlyModule from 'plotly.js-dist-min'
import type { Data, Layout } from 'plotly.js'

import { isNumericCell } from '../core/cells'
import { regressionLine } from '../core/stats'
import type { AxisScale, ChartConfig, ComputedDataset } from '../core/types'
import { Panel } from './Panel'

function unwrapDefault<T>(moduleValue: unknown): T {
  let current = moduleValue as { default?: unknown } | undefined

  while (current && typeof current === 'object' && 'default' in current) {
    current = current.default as { default?: unknown } | undefined
  }

  return current as T
}

const createPlotlyComponent = unwrapDefault<(plotly: unknown) => typeof import('react')['Component']>(
  PlotlyFactoryModule,
)
const Plotly = unwrapDefault<unknown>(PlotlyModule)
const Plot = createPlotlyComponent(Plotly)

interface ChartWorkspaceProps {
  dataset: ComputedDataset
  primaryChart: ChartConfig
  secondaryChart: ChartConfig
  showSecondaryChart: boolean
  theme: 'dark' | 'light'
  onChartChange: (slot: 'primary' | 'secondary', patch: Partial<ChartConfig>) => void
  onToggleSecondary: (value: boolean) => void
}

type RowAxisValue = string | number

function normalizeAxisValue(value: unknown): RowAxisValue | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }
  if (typeof value === 'string' && value) {
    return value
  }
  return undefined
}

function chartLayout(title: string, theme: 'dark' | 'light', chart: ChartConfig): Partial<Layout> {
  const light = theme === 'light'
  return {
    title: { text: title },
    autosize: true,
    margin: { l: 56, r: 56, t: 54, b: 52 },
    paper_bgcolor: 'transparent',
    plot_bgcolor: light ? 'rgba(247, 249, 255, 0.75)' : 'rgba(11, 18, 32, 0.45)',
    font: {
      color: light ? '#10203a' : '#d6def6',
      family: '"IBM Plex Sans", sans-serif',
    },
    xaxis: {
      title: { text: chart.xColumnId },
      type: chart.xScale,
      gridcolor: light ? 'rgba(16, 32, 58, 0.08)' : 'rgba(203, 213, 225, 0.08)',
      zerolinecolor: light ? 'rgba(16, 32, 58, 0.14)' : 'rgba(203, 213, 225, 0.14)',
    },
    yaxis: {
      title: { text: chart.yColumnId },
      type: chart.yScale,
      gridcolor: light ? 'rgba(16, 32, 58, 0.08)' : 'rgba(203, 213, 225, 0.08)',
      zerolinecolor: light ? 'rgba(16, 32, 58, 0.14)' : 'rgba(203, 213, 225, 0.14)',
    },
    yaxis2: {
      overlaying: 'y',
      side: 'right',
      showgrid: false,
      title: chart.secondaryYColumnId ? { text: chart.secondaryYColumnId } : undefined,
    },
    scene: {
      xaxis: { title: { text: chart.xColumnId }, type: chart.xScale as AxisScale },
      yaxis: { title: { text: chart.yColumnId }, type: chart.yScale as AxisScale },
      zaxis: { title: chart.zColumnId ? { text: chart.zColumnId } : undefined, type: chart.zScale as AxisScale },
      bgcolor: light ? 'rgba(247, 249, 255, 0.75)' : 'rgba(11, 18, 32, 0.45)',
    },
    legend: { orientation: 'h', yanchor: 'bottom', y: 1.02, x: 0 },
    hoverlabel: {
      bgcolor: light ? '#ffffff' : '#091223',
      bordercolor: light ? '#aac0f5' : '#1f315d',
    },
  }
}

function buildCartesianSeries(dataset: ComputedDataset, chart: ChartConfig) {
  const points = dataset.rows.flatMap((row) => {
    const xCell = row.cells[chart.xColumnId]
    const yCell = row.cells[chart.yColumnId]
    const labelCell = chart.labelColumnId ? row.cells[chart.labelColumnId] : undefined
    const colorCell = chart.colorColumnId ? row.cells[chart.colorColumnId] : undefined
    const sizeCell = chart.sizeColumnId ? row.cells[chart.sizeColumnId] : undefined

    if (!yCell || !isNumericCell(yCell)) {
      return []
    }

    const xValue = isNumericCell(xCell) ? xCell.approxNumber : xCell?.display
    const normalizedX = normalizeAxisValue(xValue)
    if (normalizedX === undefined) {
      return []
    }

    return [
      {
        x: normalizedX,
        y: yCell.approxNumber,
        xDisplay: xCell?.display ?? '',
        yDisplay: yCell.display,
        label: labelCell?.display,
        color: isNumericCell(colorCell) ? colorCell.approxNumber ?? undefined : undefined,
        size: isNumericCell(sizeCell) ? sizeCell.approxNumber ?? undefined : undefined,
      },
    ]
  })

  return {
    x: points.map((point) => point.x),
    y: points.map((point) => point.y),
    text: points.map((point) => point.label ?? ''),
    color: points.map((point) => point.color),
    size: points.map((point) => point.size),
    hoverText: points.map(
      (point) => `x = ${point.xDisplay}<br>y = ${point.yDisplay}${point.label ? `<br>${point.label}` : ''}`,
    ),
  }
}

function build3dSeries(dataset: ComputedDataset, chart: ChartConfig) {
  const points = dataset.rows.flatMap((row) => {
    const xCell = row.cells[chart.xColumnId]
    const yCell = row.cells[chart.yColumnId]
    const zCell = chart.zColumnId ? row.cells[chart.zColumnId] : undefined
    if (!isNumericCell(xCell) || !isNumericCell(yCell) || !isNumericCell(zCell)) {
      return []
    }
    return [
      {
        x: xCell.approxNumber,
        y: yCell.approxNumber,
        z: zCell.approxNumber,
        hoverText: `x = ${xCell.display}<br>y = ${yCell.display}<br>z = ${zCell.display}`,
      },
    ]
  })

  return {
    x: points.map((point) => point.x),
    y: points.map((point) => point.y),
    z: points.map((point) => point.z),
    hoverText: points.map((point) => point.hoverText),
  }
}

function buildHeatmapMatrix(dataset: ComputedDataset, chart: ChartConfig) {
  const xLabels = new Set<string>()
  const yLabels = new Set<string>()
  const pointMap = new Map<string, number>()

  dataset.rows.forEach((row) => {
    const xCell = row.cells[chart.xColumnId]
    const yCell = row.cells[chart.yColumnId]
    const zCell = chart.zColumnId ? row.cells[chart.zColumnId] : undefined
    if (!xCell || !yCell || !isNumericCell(zCell)) {
      return
    }
    const xLabel = xCell.display
    const yLabel = yCell.display
    xLabels.add(xLabel)
    yLabels.add(yLabel)
    pointMap.set(`${xLabel}___${yLabel}`, zCell.approxNumber ?? 0)
  })

  const xs = [...xLabels]
  const ys = [...yLabels]
  const z = ys.map((yLabel) => xs.map((xLabel) => pointMap.get(`${xLabel}___${yLabel}`) ?? null))
  return { xs, ys, z }
}

function buildSurfaceMatrix(dataset: ComputedDataset, chart: ChartConfig) {
  const xs = Array.from(
    new Set(
      dataset.rows
        .map((row) => row.cells[chart.xColumnId])
        .filter(isNumericCell)
        .map((cell) => cell.approxNumber)
        .filter((value): value is number => value !== null),
    ),
  ).sort((a, b) => a - b)
  const ys = Array.from(
    new Set(
      dataset.rows
        .map((row) => row.cells[chart.yColumnId])
        .filter(isNumericCell)
        .map((cell) => cell.approxNumber)
        .filter((value): value is number => value !== null),
    ),
  ).sort((a, b) => a - b)

  const z = ys.map(() => xs.map(() => null as number | null))
  dataset.rows.forEach((row) => {
    const xCell = row.cells[chart.xColumnId]
    const yCell = row.cells[chart.yColumnId]
    const zCell = chart.zColumnId ? row.cells[chart.zColumnId] : undefined
    if (!isNumericCell(xCell) || !isNumericCell(yCell) || !isNumericCell(zCell)) {
      return
    }
    const xIndex = xs.indexOf(xCell.approxNumber ?? Number.NaN)
    const yIndex = ys.indexOf(yCell.approxNumber ?? Number.NaN)
    if (xIndex >= 0 && yIndex >= 0) {
      z[yIndex][xIndex] = zCell.approxNumber
    }
  })

  return { xs, ys, z }
}

function chartData(dataset: ComputedDataset, chart: ChartConfig): Partial<Data>[] {
  const cartesian = buildCartesianSeries(dataset, chart)

  switch (chart.type) {
    case 'scatter':
      return [
        {
          type: 'scatter',
          mode: 'markers',
          x: cartesian.x,
          y: cartesian.y,
          text: cartesian.text,
          hovertemplate: '%{customdata}<extra></extra>',
          customdata: cartesian.hoverText,
          marker: {
            size: cartesian.size.some(Boolean) ? cartesian.size.map((value) => (value ? 8 + value * 2 : 8)) : 10,
            color: cartesian.color.some((value) => value !== undefined) ? cartesian.color : '#7dd3fc',
            colorscale: 'Turbo',
            opacity: 0.88,
            line: { width: 1, color: 'rgba(255,255,255,0.18)' },
          },
        },
      ]
    case 'line':
      return [
        {
          type: 'scatter',
          mode: 'lines+markers',
          x: cartesian.x,
          y: cartesian.y,
          text: cartesian.text,
          hovertemplate: '%{customdata}<extra></extra>',
          customdata: cartesian.hoverText,
          line: { color: '#38bdf8', width: 3 },
          marker: { size: 7, color: '#f97316' },
        },
      ]
    case 'bar':
      return [
        {
          type: 'bar',
          x: cartesian.x,
          y: cartesian.y,
          hovertemplate: '%{customdata}<extra></extra>',
          customdata: cartesian.hoverText,
          marker: { color: '#22c55e' },
        },
      ]
    case 'histogram':
      return [
        {
          type: 'histogram',
          x: cartesian.x,
          marker: { color: '#f59e0b' },
        },
      ]
    case 'heatmap': {
      const matrix = buildHeatmapMatrix(dataset, chart)
      return [
        {
          type: 'heatmap',
          x: matrix.xs,
          y: matrix.ys,
          z: matrix.z,
          colorscale: 'Viridis',
        },
      ]
    }
    case 'scatter3d': {
      const series = build3dSeries(dataset, chart)
      return [
        {
          type: 'scatter3d',
          mode: 'markers',
          x: series.x,
          y: series.y,
          z: series.z,
          text: series.hoverText,
          hovertemplate: '%{text}<extra></extra>',
          marker: { size: 4, color: series.z, colorscale: 'Turbo', opacity: 0.85 },
        },
      ]
    }
    case 'surface': {
      const surface = buildSurfaceMatrix(dataset, chart)
      return [
        {
          type: 'surface',
          x: surface.xs,
          y: surface.ys,
          z: surface.z,
          colorscale: 'Turbo',
        },
      ]
    }
    case 'dualAxis': {
      const secondary = buildCartesianSeries(dataset, {
        ...chart,
        yColumnId: chart.secondaryYColumnId ?? chart.yColumnId,
      })
      return [
        {
          type: 'scatter',
          mode: 'lines+markers',
          x: cartesian.x,
          y: cartesian.y,
          name: chart.yColumnId,
          line: { color: '#38bdf8', width: 3 },
          marker: { size: 6 },
        },
        {
          type: 'scatter',
          mode: 'lines+markers',
          x: secondary.x,
          y: secondary.y,
          name: chart.secondaryYColumnId ?? chart.yColumnId,
          yaxis: 'y2',
          line: { color: '#fb7185', width: 3 },
          marker: { size: 6 },
        },
      ]
    }
    default:
      return []
  }
}

function regressionTrace(dataset: ComputedDataset, chart: ChartConfig): Partial<Data> | null {
  if (!chart.showRegression || !['scatter', 'line'].includes(chart.type)) {
    return null
  }

  const xColumn = dataset.columns.find((column) => column.id === chart.xColumnId)
  const yColumn = dataset.columns.find((column) => column.id === chart.yColumnId)
  const xCells = xColumn?.values.filter(isNumericCell) ?? []
  const yCells = yColumn?.values.filter(isNumericCell) ?? []
  const line = regressionLine(xCells, yCells)
  if (!line || xCells.length === 0) {
    return null
  }

  const sortedX = xCells
    .map((cell) => cell.approxNumber)
    .filter((value): value is number => value !== null)
    .sort((a, b) => a - b)

  if (sortedX.length === 0) {
    return null
  }

  return {
    type: 'scatter',
    mode: 'lines',
    name: 'Regression',
    x: [sortedX[0], sortedX[sortedX.length - 1]],
    y: [line.slope * sortedX[0] + line.intercept, line.slope * sortedX[sortedX.length - 1] + line.intercept],
    line: { color: '#f97316', width: 2, dash: 'dot' },
  }
}

function ChartCard({
  dataset,
  chart,
  theme,
  title,
  onChange,
}: {
  dataset: ComputedDataset
  chart: ChartConfig
  theme: 'dark' | 'light'
  title: string
  onChange: (patch: Partial<ChartConfig>) => void
}) {
  const numericOptions = dataset.numericColumns
  const allColumns = dataset.columns
  const traces = chartData(dataset, chart)
  const regression = regressionTrace(dataset, chart)
  const data = regression ? [...traces, regression] : traces

  return (
    <Panel title="Chart" subtitle={title}>
      <div className="field-grid chart-grid">
        <label className="field">
          <span>Title</span>
          <input value={chart.title} onChange={(event) => onChange({ title: event.target.value })} />
        </label>
        <label className="field">
          <span>Chart type</span>
          <select value={chart.type} onChange={(event) => onChange({ type: event.target.value as ChartConfig['type'] })}>
            <option value="scatter">Scatter</option>
            <option value="line">Line</option>
            <option value="bar">Bar</option>
            <option value="histogram">Histogram</option>
            <option value="heatmap">Heatmap</option>
            <option value="scatter3d">3D scatter</option>
            <option value="surface">3D surface</option>
            <option value="dualAxis">Dual axis</option>
          </select>
        </label>
        <label className="field">
          <span>X</span>
          <select value={chart.xColumnId} onChange={(event) => onChange({ xColumnId: event.target.value })}>
            {allColumns.map((column) => (
              <option key={column.id} value={column.id}>
                {column.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Y</span>
          <select value={chart.yColumnId} onChange={(event) => onChange({ yColumnId: event.target.value })}>
            {numericOptions.map((column) => (
              <option key={column.id} value={column.id}>
                {column.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Z</span>
          <select value={chart.zColumnId ?? ''} onChange={(event) => onChange({ zColumnId: event.target.value || undefined })}>
            <option value="">None</option>
            {numericOptions.map((column) => (
              <option key={column.id} value={column.id}>
                {column.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Color</span>
          <select
            value={chart.colorColumnId ?? ''}
            onChange={(event) => onChange({ colorColumnId: event.target.value || undefined })}
          >
            <option value="">None</option>
            {numericOptions.map((column) => (
              <option key={column.id} value={column.id}>
                {column.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Point size</span>
          <select
            value={chart.sizeColumnId ?? ''}
            onChange={(event) => onChange({ sizeColumnId: event.target.value || undefined })}
          >
            <option value="">None</option>
            {numericOptions.map((column) => (
              <option key={column.id} value={column.id}>
                {column.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Labels</span>
          <select
            value={chart.labelColumnId ?? ''}
            onChange={(event) => onChange({ labelColumnId: event.target.value || undefined })}
          >
            <option value="">None</option>
            {allColumns.map((column) => (
              <option key={column.id} value={column.id}>
                {column.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Secondary Y</span>
          <select
            value={chart.secondaryYColumnId ?? ''}
            onChange={(event) => onChange({ secondaryYColumnId: event.target.value || undefined })}
          >
            <option value="">None</option>
            {numericOptions.map((column) => (
              <option key={column.id} value={column.id}>
                {column.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>X scale</span>
          <select value={chart.xScale} onChange={(event) => onChange({ xScale: event.target.value as AxisScale })}>
            <option value="linear">Linear</option>
            <option value="log">Log</option>
          </select>
        </label>
        <label className="field">
          <span>Y scale</span>
          <select value={chart.yScale} onChange={(event) => onChange({ yScale: event.target.value as AxisScale })}>
            <option value="linear">Linear</option>
            <option value="log">Log</option>
          </select>
        </label>
        <label className="field">
          <span>Z scale</span>
          <select value={chart.zScale} onChange={(event) => onChange({ zScale: event.target.value as AxisScale })}>
            <option value="linear">Linear</option>
            <option value="log">Log</option>
          </select>
        </label>
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={chart.showRegression}
            onChange={(event) => onChange({ showRegression: event.target.checked })}
          />
          <span>Regression line</span>
        </label>
      </div>

      <div className="plot-shell">
        <Plot
          data={data}
          layout={chartLayout(chart.title || title, theme, chart)}
          config={{
            responsive: true,
            displaylogo: false,
            modeBarButtonsToRemove: ['lasso2d'],
            toImageButtonOptions: {
              filename: chart.title.toLowerCase().replace(/\s+/gu, '-'),
              format: 'png',
              scale: 2,
            },
          }}
          style={{ width: '100%', height: '100%' }}
          useResizeHandler
        />
      </div>
    </Panel>
  )
}

export function ChartWorkspace({
  dataset,
  primaryChart,
  secondaryChart,
  showSecondaryChart,
  theme,
  onChartChange,
  onToggleSecondary,
}: ChartWorkspaceProps) {
  return (
    <section className="workspace-stack">
      <div className="workspace-header">
        <div>
          <p className="panel-kicker">Visualization</p>
          <h2>Interactive chart workspace</h2>
        </div>
        <label className="checkbox-field mini">
          <input
            type="checkbox"
            checked={showSecondaryChart}
            onChange={(event) => onToggleSecondary(event.target.checked)}
          />
          <span>Side-by-side comparison</span>
        </label>
      </div>

      <div className={showSecondaryChart ? 'chart-workspace two-up' : 'chart-workspace'}>
        <ChartCard
          dataset={dataset}
          chart={primaryChart}
          theme={theme}
          title="Primary chart"
          onChange={(patch) => onChartChange('primary', patch)}
        />
        {showSecondaryChart ? (
          <ChartCard
            dataset={dataset}
            chart={secondaryChart}
            theme={theme}
            title="Secondary chart"
            onChange={(patch) => onChartChange('secondary', patch)}
          />
        ) : null}
      </div>
    </section>
  )
}
