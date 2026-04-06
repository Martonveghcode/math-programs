import type Decimal from 'decimal.js'

import type { DecimalContext, NotationMode } from './types'

export function formatDecimal(
  value: Decimal,
  context: DecimalContext,
  mode: NotationMode = context.precision.notation,
): { standard: string; scientific: string; chosen: string } {
  const digits = context.precision.displayDigits
  const standard = value.toFixed(Math.max(0, digits))
  const scientific = value.toExponential(Math.max(1, digits - 1))

  let chosen = standard
  if (mode === 'scientific') {
    chosen = scientific
  } else if (mode === 'auto') {
    const abs = value.abs()
    if (!abs.isZero() && (abs.greaterThan('1e12') || abs.lessThan('1e-8'))) {
      chosen = scientific
    } else {
      chosen = trimTrailingZeros(standard)
    }
  } else {
    chosen = trimTrailingZeros(standard)
  }

  return {
    standard: trimTrailingZeros(standard),
    scientific,
    chosen,
  }
}

export function trimTrailingZeros(value: string): string {
  if (!value.includes('.')) {
    return value
  }

  return value.replace(/(\.\d*?[1-9])0+$/u, '$1').replace(/\.0+$/u, '')
}
