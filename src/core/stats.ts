import { formatDecimal } from './format'
import { isNumericCell } from './cells'
import type { CorrelationEntry, DecimalContext, NumericCell, SummaryStats } from './types'

function percentile(sorted: NumericCell[], fraction: number, context: DecimalContext): string {
  if (sorted.length === 0) {
    return '—'
  }

  const position = (sorted.length - 1) * fraction
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  if (lower === upper) {
    return sorted[lower].display
  }

  const weight = position - lower
  const Decimal = context.Decimal
  const interpolated = sorted[lower].decimal
    .mul(new Decimal(1 - weight))
    .plus(sorted[upper].decimal.mul(new Decimal(weight)))

  return formatDecimal(interpolated, context).chosen
}

export function computeSummaryStats(cells: NumericCell[], context: DecimalContext): SummaryStats | null {
  const values = cells.filter(isNumericCell)
  if (values.length === 0) {
    return null
  }

  const sorted = [...values].sort((a, b) => a.decimal.comparedTo(b.decimal))
  const Decimal = context.Decimal
  const count = values.length
  const sum = values.reduce((acc, cell) => acc.plus(cell.decimal), new Decimal(0))
  const mean = sum.div(count)
  const median =
    count % 2 === 1
      ? sorted[(count - 1) / 2].decimal
      : sorted[count / 2 - 1].decimal.plus(sorted[count / 2].decimal).div(2)

  const frequencies = new Map<string, number>()
  values.forEach((cell) => {
    const key = cell.exactDisplay
    frequencies.set(key, (frequencies.get(key) ?? 0) + 1)
  })

  const [modeValue] = [...frequencies.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['No repeated value']
  const variance = values.reduce((acc, cell) => {
    const diff = cell.decimal.minus(mean)
    return acc.plus(diff.pow(2))
  }, new Decimal(0)).div(count)
  const standardDeviation = variance.sqrt()

  const skewness =
    count < 3 || standardDeviation.isZero()
      ? '—'
      : formatDecimal(
          values.reduce((acc, cell) => {
            const diff = cell.decimal.minus(mean)
            return acc.plus(diff.pow(3))
          }, new Decimal(0)).div(count).div(standardDeviation.pow(3)),
          context,
        ).chosen

  return {
    count,
    mean: formatDecimal(mean, context).chosen,
    median: formatDecimal(median, context).chosen,
    mode: modeValue,
    variance: formatDecimal(variance, context).chosen,
    standardDeviation: formatDecimal(standardDeviation, context).chosen,
    min: sorted[0].display,
    max: sorted[sorted.length - 1].display,
    q1: percentile(sorted, 0.25, context),
    q3: percentile(sorted, 0.75, context),
    skewness,
  }
}

function correlationPair(a: NumericCell[], b: NumericCell[]): number {
  const pairs = a
    .map((cell, index) => [cell.approxNumber, b[index]?.approxNumber] as const)
    .filter((pair): pair is readonly [number, number] => pair[0] !== null && pair[1] !== null)

  if (pairs.length < 2) {
    return 0
  }

  const meanA = pairs.reduce((sum, [value]) => sum + value, 0) / pairs.length
  const meanB = pairs.reduce((sum, [, value]) => sum + value, 0) / pairs.length

  let numerator = 0
  let denomA = 0
  let denomB = 0
  pairs.forEach(([valueA, valueB]) => {
    const diffA = valueA - meanA
    const diffB = valueB - meanB
    numerator += diffA * diffB
    denomA += diffA * diffA
    denomB += diffB * diffB
  })

  if (denomA === 0 || denomB === 0) {
    return 0
  }

  return numerator / Math.sqrt(denomA * denomB)
}

export function computeCorrelations(
  columns: { id: string; label: string; values: NumericCell[] }[],
): CorrelationEntry[] {
  const entries: CorrelationEntry[] = []

  columns.forEach((column, index) => {
    for (let nextIndex = index + 1; nextIndex < columns.length; nextIndex += 1) {
      const next = columns[nextIndex]
      entries.push({
        a: column.label,
        b: next.label,
        value: correlationPair(column.values, next.values),
      })
    }
  })

  return entries
}

export function regressionLine(
  xCells: NumericCell[],
  yCells: NumericCell[],
): { slope: number; intercept: number } | null {
  const pairs = xCells
    .map((x, index) => [x.approxNumber, yCells[index]?.approxNumber] as const)
    .filter((pair): pair is readonly [number, number] => pair[0] !== null && pair[1] !== null)

  if (pairs.length < 2) {
    return null
  }

  const meanX = pairs.reduce((sum, [value]) => sum + value, 0) / pairs.length
  const meanY = pairs.reduce((sum, [, value]) => sum + value, 0) / pairs.length
  let numerator = 0
  let denominator = 0

  pairs.forEach(([x, y]) => {
    numerator += (x - meanX) * (y - meanY)
    denominator += (x - meanX) * (x - meanX)
  })

  if (denominator === 0) {
    return null
  }

  const slope = numerator / denominator
  const intercept = meanY - slope * meanX
  return { slope, intercept }
}
