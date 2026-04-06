import { emptyCell, errorCell, isNumericCell, numericCell, textCell } from './cells'
import { createDecimalContext } from './decimal'
import { evaluateFormula } from './formula'
import { buildInsights } from './insights'
import {
  addOptionalEndValue,
  generateLinearSequence,
  generateLogarithmicSequence,
  parseFormulaConstant,
  parseToNumericCell,
  rationalSequenceToCells,
  tokenizeManualInput,
} from './parser'
import { reciprocalRational } from './rational'
import { computeCorrelations, computeSummaryStats } from './stats'
import type {
  CellValue,
  ComputedColumn,
  ComputedDataset,
  ComputedRow,
  DecimalContext,
  NumericCell,
  SessionState,
  TransformDefinition,
} from './types'

function seriesFromColumn(column?: ComputedColumn): NumericCell[] {
  return (column?.values ?? []).filter(isNumericCell)
}

function safeNumeric(values: CellValue[]): NumericCell[] {
  return values.filter(isNumericCell)
}

function computeBaseColumns(session: SessionState, context: DecimalContext): { columns: ComputedColumn[]; issues: string[] } {
  const issues: string[] = []
  const indexValues: NumericCell[] = []
  const inputValues: CellValue[] = []
  let xValues: CellValue[] = []

  try {
    if (session.dataset.mode === 'manual') {
      const tokens = tokenizeManualInput(session.dataset.manualInput)
      xValues = tokens.map((token) => {
        try {
          return parseToNumericCell(token, context)
        } catch (error) {
          return errorCell(error instanceof Error ? error.message : 'Invalid input')
        }
      })
      inputValues.push(...tokens.map((token) => textCell(token)))
    } else if (session.dataset.mode === 'linear') {
      const generated = generateLinearSequence({
        start: session.dataset.linearStart,
        end: session.dataset.linearEnd,
        step: session.dataset.linearStep,
        count: session.dataset.linearCount,
        includeEnd: session.dataset.linearIncludeEnd,
      })
      xValues = session.dataset.linearIncludeEnd
        ? addOptionalEndValue(generated, session.dataset.linearEnd, context)
        : rationalSequenceToCells(generated, context)
      inputValues.push(
        ...xValues.map((cell) => textCell(isNumericCell(cell) ? cell.exactDisplay : cell.display)),
      )
    } else {
      xValues = generateLogarithmicSequence({
        min: session.dataset.logarithmicMin,
        max: session.dataset.logarithmicMax,
        count: session.dataset.logarithmicCount,
        base: session.dataset.logarithmicBase,
        context,
      })
      inputValues.push(
        ...xValues.map((cell) => textCell(isNumericCell(cell) ? cell.exactDisplay : cell.display)),
      )
    }
  } catch (error) {
    issues.push(error instanceof Error ? error.message : 'Unable to generate dataset')
  }

  xValues.forEach((_, index) => {
    indexValues.push(numericCell(new context.Decimal(index), context))
  })

  return {
    columns: [
      {
        id: 'row',
        label: 'Row',
        kind: 'numeric',
        role: 'base',
        values: indexValues,
        numeric: true,
      },
      {
        id: 'input',
        label: 'Input',
        kind: 'text',
        role: 'base',
        values: inputValues,
        numeric: false,
      },
      {
        id: 'x',
        label: 'x',
        kind: 'numeric',
        role: 'base',
        formula: 'source value',
        values: xValues,
        numeric: true,
      },
    ],
    issues,
  }
}

function computeDifference(source: CellValue[], context: DecimalContext): CellValue[] {
  return source.map((cell, index) => {
    const current = isNumericCell(cell) ? cell : undefined
    const previous = isNumericCell(source[index - 1]) ? (source[index - 1] as NumericCell) : undefined
    if (!current || !previous) {
      return emptyCell()
    }
    return numericCell(current.decimal.minus(previous.decimal), context)
  })
}

function computeRatio(source: CellValue[], context: DecimalContext): CellValue[] {
  return source.map((cell, index) => {
    const current = isNumericCell(cell) ? cell : undefined
    const previous = isNumericCell(source[index - 1]) ? (source[index - 1] as NumericCell) : undefined
    if (!current || !previous) {
      return emptyCell()
    }
    if (previous.decimal.isZero()) {
      return errorCell('Ratio against zero is undefined')
    }
    return numericCell(current.decimal.div(previous.decimal), context)
  })
}

function computePercentChange(source: CellValue[], context: DecimalContext): CellValue[] {
  return source.map((cell, index) => {
    const current = isNumericCell(cell) ? cell : undefined
    const previous = isNumericCell(source[index - 1]) ? (source[index - 1] as NumericCell) : undefined
    if (!current || !previous) {
      return emptyCell()
    }
    if (previous.decimal.isZero()) {
      return errorCell('Percent change from zero is undefined')
    }
    return numericCell(current.decimal.minus(previous.decimal).div(previous.decimal).mul(100), context)
  })
}

function computeNormalize(source: CellValue[], context: DecimalContext): CellValue[] {
  const numerics = safeNumeric(source)
  if (numerics.length === 0) {
    return source.map(() => emptyCell())
  }

  const min = numerics.reduce((best, current) => (current.decimal.lessThan(best.decimal) ? current : best))
  const max = numerics.reduce((best, current) => (current.decimal.greaterThan(best.decimal) ? current : best))
  const span = max.decimal.minus(min.decimal)

  return source.map((cell) => {
    if (!isNumericCell(cell)) {
      return emptyCell()
    }
    if (span.isZero()) {
      return numericCell(new context.Decimal(0), context)
    }
    return numericCell(cell.decimal.minus(min.decimal).div(span), context)
  })
}

function computeMovingAverage(source: CellValue[], context: DecimalContext, windowSize: number): CellValue[] {
  const window = Math.max(2, windowSize)
  return source.map((cell, index) => {
    if (!isNumericCell(cell)) {
      return emptyCell()
    }
    const slice = source.slice(Math.max(0, index - window + 1), index + 1).filter(isNumericCell)
    if (slice.length === 0) {
      return emptyCell()
    }
    const total = slice.reduce((acc, entry) => acc.plus(entry.decimal), new context.Decimal(0))
    return numericCell(total.div(slice.length), context)
  })
}

function computeDerivative(
  source: CellValue[],
  base: ComputedColumn,
  context: DecimalContext,
  order: 1 | 2,
): CellValue[] {
  const baseValues = base.values

  return source.map((cell, index) => {
    const current = isNumericCell(cell) ? cell : undefined
    const left = isNumericCell(source[index - 1]) ? (source[index - 1] as NumericCell) : undefined
    const right = isNumericCell(source[index + 1]) ? (source[index + 1] as NumericCell) : undefined
    const baseLeft = isNumericCell(baseValues[index - 1]) ? (baseValues[index - 1] as NumericCell) : undefined
    const baseCurrent = isNumericCell(baseValues[index]) ? (baseValues[index] as NumericCell) : undefined
    const baseRight = isNumericCell(baseValues[index + 1]) ? (baseValues[index + 1] as NumericCell) : undefined

    if (!current || !baseCurrent) {
      return emptyCell()
    }

    if (order === 1) {
      if (left && right && baseLeft && baseRight) {
        const dy = right.decimal.minus(left.decimal)
        const dx = baseRight.decimal.minus(baseLeft.decimal)
        if (dx.isZero()) {
          return errorCell('Derivative denominator is zero')
        }
        return numericCell(dy.div(dx), context)
      }
      return emptyCell()
    }

    if (left && right && baseLeft && baseRight) {
      const leftDx = baseCurrent.decimal.minus(baseLeft.decimal)
      const rightDx = baseRight.decimal.minus(baseCurrent.decimal)
      if (leftDx.isZero() || rightDx.isZero()) {
        return errorCell('Curvature denominator is zero')
      }

      const leftSlope = current.decimal.minus(left.decimal).div(leftDx)
      const rightSlope = right.decimal.minus(current.decimal).div(rightDx)
      const center = baseRight.decimal.minus(baseLeft.decimal).div(2)
      if (center.isZero()) {
        return errorCell('Curvature denominator is zero')
      }
      return numericCell(rightSlope.minus(leftSlope).div(center), context)
    }

    return emptyCell()
  })
}

function transformFormula(transform: TransformDefinition): string {
  switch (transform.type) {
    case 'reciprocal':
    case 'multiplierToOne':
      return '1 / x'
    case 'difference':
      return 'x[i] - x[i-1]'
    case 'ratio':
      return 'x[i] / x[i-1]'
    case 'percentChange':
      return '100 * (x[i] - x[i-1]) / x[i-1]'
    case 'log10':
      return 'log10(x)'
    case 'ln':
      return 'ln(x)'
    case 'power':
      return `x^${transform.power ?? '2'}`
    case 'root':
      return `${transform.root ?? '2'} root of x`
    case 'normalize':
      return '(x - min) / (max - min)'
    case 'movingAverage':
      return `moving average window ${transform.window ?? 3}`
    case 'firstDerivative':
      return 'dy/dx'
    case 'secondDerivative':
      return 'd²y/dx²'
    case 'custom':
      return transform.expression ?? 'custom formula'
    default:
      return transform.type
  }
}

function computeTransformValues(
  transform: TransformDefinition,
  source: ComputedColumn,
  base: ComputedColumn,
  context: DecimalContext,
  currentColumns: Record<string, CellValue[]>,
): CellValue[] {
  if (!transform.enabled) {
    return source.values.map(() => emptyCell())
  }

  switch (transform.type) {
    case 'reciprocal':
    case 'multiplierToOne':
      return source.values.map((cell) => {
        if (!isNumericCell(cell)) {
          return emptyCell()
        }
        if (cell.decimal.isZero()) {
          return errorCell('Division by zero')
        }
        return numericCell(new context.Decimal(1).div(cell.decimal), context, {
          rational: cell.rational ? reciprocalRational(cell.rational) : undefined,
        })
      })
    case 'difference':
      return computeDifference(source.values, context)
    case 'ratio':
      return computeRatio(source.values, context)
    case 'percentChange':
      return computePercentChange(source.values, context)
    case 'log10':
      return source.values.map((cell) =>
        isNumericCell(cell)
          ? cell.decimal.lte(0)
            ? errorCell('Log10 requires positive values')
            : numericCell(cell.decimal.logarithm(10), context)
          : emptyCell(),
      )
    case 'ln':
      return source.values.map((cell) =>
        isNumericCell(cell)
          ? cell.decimal.lte(0)
            ? errorCell('Natural log requires positive values')
            : numericCell(cell.decimal.ln(), context)
          : emptyCell(),
      )
    case 'power': {
      const exponent = parseFormulaConstant(transform.power ?? '2', context)
      return source.values.map((cell) =>
        isNumericCell(cell) && isNumericCell(exponent)
          ? numericCell(cell.decimal.pow(exponent.decimal), context)
          : emptyCell(),
      )
    }
    case 'root': {
      const root = parseFormulaConstant(transform.root ?? '2', context)
      return source.values.map((cell) =>
        isNumericCell(cell) && isNumericCell(root)
          ? numericCell(cell.decimal.pow(new context.Decimal(1).div(root.decimal)), context)
          : emptyCell(),
      )
    }
    case 'normalize':
      return computeNormalize(source.values, context)
    case 'movingAverage':
      return computeMovingAverage(source.values, context, transform.window ?? 3)
    case 'firstDerivative':
      return computeDerivative(source.values, base, context, 1)
    case 'secondDerivative':
      return computeDerivative(source.values, base, context, 2)
    case 'custom':
      return source.values.map((_, rowIndex) =>
        evaluateFormula(transform.expression ?? 'x', {
          rowIndex,
          baseCells: seriesFromColumn(base),
          sourceCells: source.values,
          currentColumns,
          precision: context,
        }),
      )
    default:
      return source.values.map(() => emptyCell())
  }
}

function buildInspectColumns(
  inspectColumn: ComputedColumn | undefined,
  context: DecimalContext,
): ComputedColumn[] {
  if (!inspectColumn) {
    return []
  }

  const values = inspectColumn.values

  return [
    {
      id: 'inspect_exact_fraction',
      label: 'Inspect fraction',
      kind: 'text',
      role: 'analysis',
      values: values.map((cell) =>
        isNumericCell(cell)
          ? textCell(cell.analysis.exactFraction ?? cell.exactDisplay)
          : textCell(cell.display),
      ),
      numeric: false,
      description: `Exact fraction or canonical display for ${inspectColumn.label}`,
    },
    {
      id: 'inspect_classification',
      label: 'Inspect class',
      kind: 'text',
      role: 'analysis',
      values: values.map((cell) =>
        isNumericCell(cell) ? textCell(cell.analysis.classification) : textCell(cell.display),
      ),
      numeric: false,
      description: 'Terminating, repeating, approximate, or undefined',
    },
    {
      id: 'inspect_denominator',
      label: 'Inspect denominator',
      kind: 'numeric',
      role: 'analysis',
      values: values.map((cell) =>
        isNumericCell(cell) && cell.analysis.denominator
          ? numericCell(new context.Decimal(cell.analysis.denominator), context)
          : emptyCell(),
      ),
      numeric: true,
      description: 'Simplified denominator for exact rational values',
    },
    {
      id: 'inspect_decimal_places',
      label: 'Inspect decimal places',
      kind: 'numeric',
      role: 'analysis',
      values: values.map((cell) =>
        isNumericCell(cell) && typeof cell.analysis.decimalPlaces === 'number'
          ? numericCell(new context.Decimal(cell.analysis.decimalPlaces), context)
          : emptyCell(),
      ),
      numeric: true,
      description: 'Decimal places for terminating values',
    },
    {
      id: 'inspect_cycle_length',
      label: 'Inspect cycle length',
      kind: 'numeric',
      role: 'analysis',
      values: values.map((cell) =>
        isNumericCell(cell) && typeof cell.analysis.cycleLength === 'number'
          ? numericCell(new context.Decimal(cell.analysis.cycleLength), context)
          : emptyCell(),
      ),
      numeric: true,
      description: 'Estimated repeating cycle length',
    },
    {
      id: 'inspect_is_terminating',
      label: 'Inspect is terminating',
      kind: 'numeric',
      role: 'analysis',
      values: values.map((cell) =>
        isNumericCell(cell)
          ? numericCell(
              new context.Decimal(cell.analysis.classification === 'terminating' ? 1 : 0),
              context,
            )
          : emptyCell(),
      ),
      numeric: true,
      description: '1 for terminating values, 0 otherwise',
    },
    {
      id: 'inspect_prime_factor_count',
      label: 'Inspect prime factor count',
      kind: 'numeric',
      role: 'analysis',
      values: values.map((cell) =>
        isNumericCell(cell)
          ? numericCell(new context.Decimal(cell.analysis.denominatorPrimeFactors?.length ?? 0), context)
          : emptyCell(),
      ),
      numeric: true,
      description: 'Number of prime-factor groups in the simplified denominator',
    },
    {
      id: 'inspect_prime_factors',
      label: 'Inspect prime factors',
      kind: 'text',
      role: 'analysis',
      values: values.map((cell) =>
        isNumericCell(cell)
          ? textCell(cell.analysis.denominatorPrimeFactors?.join(' · ') ?? '—')
          : textCell(cell.display),
      ),
      numeric: false,
      description: 'Prime factorization of the simplified denominator',
    },
    {
      id: 'inspect_display_delta',
      label: 'Inspect display delta',
      kind: 'numeric',
      role: 'analysis',
      values: values.map((cell) => {
        if (!isNumericCell(cell)) {
          return emptyCell()
        }
        try {
          const displayed = new context.Decimal(cell.display)
          return numericCell(cell.decimal.minus(displayed).abs(), context)
        } catch {
          return emptyCell()
        }
      }),
      numeric: true,
      description:
        'Absolute difference between the internal arbitrary-precision value and the displayed rounded value',
    },
    {
      id: 'inspect_expansion',
      label: 'Inspect expansion',
      kind: 'text',
      role: 'analysis',
      values: values.map((cell) =>
        isNumericCell(cell) ? textCell(cell.analysis.expansion ?? cell.exactDisplay) : textCell(cell.display),
      ),
      numeric: false,
      description: 'Decimal expansion preview',
    },
  ]
}

export function computeDataset(session: SessionState): ComputedDataset {
  const context = createDecimalContext(session.precision)
  const { columns: baseColumns, issues } = computeBaseColumns(session, context)
  const baseX = baseColumns.find((column) => column.id === 'x')
  const computedColumns: ComputedColumn[] = [...baseColumns]
  const currentColumns: Record<string, CellValue[]> = Object.fromEntries(
    baseColumns.map((column) => [column.id, column.values]),
  )

  session.transforms.forEach((transform) => {
    const source = computedColumns.find((column) => column.id === transform.sourceColumnId) ?? baseX
    if (!source || !baseX) {
      return
    }

    const values = computeTransformValues(transform, source, baseX, context, currentColumns)
    const numeric = values.some(isNumericCell)
    const column: ComputedColumn = {
      id: transform.id,
      label: transform.label,
      kind: numeric ? 'numeric' : 'text',
      role: 'transform',
      formula: transformFormula(transform),
      values,
      numeric,
      description: `${transform.label} derived from ${source.label}`,
    }

    computedColumns.push(column)
    currentColumns[column.id] = column.values
  })

  const inspectColumn = computedColumns.find((column) => column.id === session.inspectColumnId) ?? baseX
  const analysisColumns = buildInspectColumns(inspectColumn, context)
  analysisColumns.forEach((column) => {
    computedColumns.push(column)
    currentColumns[column.id] = column.values
  })

  const rows: ComputedRow[] = Array.from(
    { length: Math.max(...computedColumns.map((column) => column.values.length), 0) },
    (_, rowIndex) => ({
      rowIndex,
      cells: Object.fromEntries(computedColumns.map((column) => [column.id, column.values[rowIndex] ?? emptyCell()])),
    }),
  )

  const numericColumns = computedColumns.filter((column) => column.numeric)
  const inspectSeries = inspectColumn ? seriesFromColumn(inspectColumn) : []
  const summaryStats = computeSummaryStats(inspectSeries, context)
  const correlations = computeCorrelations(
    numericColumns.map((column) => ({
      id: column.id,
      label: column.label,
      values: seriesFromColumn(column),
    })),
  )
  const insights = buildInsights({
    inspectColumn,
    baseColumn: baseX,
    summaryStats,
    displayDigits: session.precision.displayDigits,
  })

  if (!rows.length) {
    issues.push('No values are available for the current dataset configuration.')
  }

  return {
    rows,
    columns: computedColumns,
    numericColumns,
    inspectColumn,
    summaryStats,
    insights,
    correlations,
    issues,
  }
}
