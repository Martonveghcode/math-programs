import { isNumericCell } from './cells'
import type { ComputedColumn, NumericCell, SummaryStats } from './types'

function monotonicity(values: NumericCell[]): 'increasing' | 'decreasing' | 'flat' | 'mixed' {
  let up = false
  let down = false

  for (let index = 1; index < values.length; index += 1) {
    const relation = values[index].decimal.comparedTo(values[index - 1].decimal)
    if (relation > 0) {
      up = true
    }
    if (relation < 0) {
      down = true
    }
  }

  if (!up && !down) {
    return 'flat'
  }
  if (up && !down) {
    return 'increasing'
  }
  if (down && !up) {
    return 'decreasing'
  }
  return 'mixed'
}

function median(numbers: number[]): number {
  if (numbers.length === 0) {
    return 0
  }
  const sorted = [...numbers].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle]
}

export function buildInsights(args: {
  inspectColumn?: ComputedColumn
  baseColumn?: ComputedColumn
  summaryStats: SummaryStats | null
  displayDigits: number
}): string[] {
  const insights: string[] = []
  const inspectValues = args.inspectColumn?.values.filter(isNumericCell) ?? []
  const baseValues = args.baseColumn?.values.filter(isNumericCell) ?? []

  if (inspectValues.length > 1) {
    const monotone = monotonicity(inspectValues)
    if (monotone === 'increasing' || monotone === 'decreasing') {
      insights.push(
        `${args.inspectColumn?.label ?? 'The inspected series'} is ${monotone} across the current dataset.`,
      )
    } else if (monotone === 'mixed') {
      insights.push(
        `${args.inspectColumn?.label ?? 'The inspected series'} changes direction across the dataset, which usually signals nonlinearity or alternating local behavior.`,
      )
    }

    const jumps = inspectValues
      .slice(1)
      .map((cell, index) => Math.abs(cell.decimal.minus(inspectValues[index].decimal).toNumber()))
      .filter((value) => Number.isFinite(value))
    const maxJump = Math.max(0, ...jumps)
    const medianJump = median(jumps)
    if (medianJump > 0 && maxJump > medianJump * 8) {
      insights.push(
        'Jump sizes are highly uneven. Large local discrepancies dominate the series rather than a steady rate of change.',
      )
    }
  }

  const repeatingCount = inspectValues.filter((cell) => cell.analysis.classification === 'repeating').length
  const terminatingCount = inspectValues.filter((cell) => cell.analysis.classification === 'terminating').length
  if (repeatingCount > 0 && terminatingCount > 0) {
    insights.push(
      'The current view mixes terminating and repeating decimals. That usually means some simplified denominators contain only 2 and 5, while others retain different prime factors.',
    )
  } else if (repeatingCount > 0) {
    insights.push(
      'Every exact rational value in the inspected column repeats in base 10, which means the simplified denominators retain prime factors other than 2 or 5.',
    )
  } else if (terminatingCount > 0) {
    insights.push(
      'The inspected exact rational values terminate in base 10 because their simplified denominators reduce to powers of 2 and 5 only.',
    )
  }

  if (baseValues.length > 0 && inspectValues.length > 0) {
    const nearZero = baseValues.some((cell) => cell.decimal.abs().lessThan('0.01'))
    const largeMagnitude = inspectValues.some((cell) => cell.decimal.abs().greaterThan('100'))
    if (nearZero && largeMagnitude) {
      insights.push(
        'The dataset includes values close to zero while the inspected outputs become large. That pattern is typical of reciprocal-style transforms and other asymptotic behavior.',
      )
    }
  }

  if (args.summaryStats) {
    insights.push(
      `Mean = ${args.summaryStats.mean}, median = ${args.summaryStats.median}, standard deviation = ${args.summaryStats.standardDeviation}. Use the gap between mean and median to judge skew.`,
    )
  }

  const approximateCount = inspectValues.filter((cell) => cell.analysis.classification === 'approximate').length
  if (approximateCount > 0) {
    insights.push(
      `Some inspected values are approximate rather than exact rational forms. The displayed decimal length can therefore reflect the current precision (${args.displayDigits} digits), not the true mathematical expansion.`,
    )
  }

  return insights
}
