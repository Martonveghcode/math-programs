import Decimal from 'decimal.js'

import type { DecimalContext, PrecisionConfig } from './types'

export const ROUNDING_OPTIONS = [
  { value: Decimal.ROUND_UP, label: 'Round up' },
  { value: Decimal.ROUND_DOWN, label: 'Round down' },
  { value: Decimal.ROUND_CEIL, label: 'Round toward +inf' },
  { value: Decimal.ROUND_FLOOR, label: 'Round toward -inf' },
  { value: Decimal.ROUND_HALF_UP, label: 'Half up' },
  { value: Decimal.ROUND_HALF_DOWN, label: 'Half down' },
  { value: Decimal.ROUND_HALF_EVEN, label: 'Half even' },
  { value: Decimal.ROUND_HALF_CEIL, label: 'Half toward +inf' },
  { value: Decimal.ROUND_HALF_FLOOR, label: 'Half toward -inf' },
] as const

export const DEFAULT_PRECISION: PrecisionConfig = {
  precision: 60,
  displayDigits: 18,
  notation: 'auto',
  rounding: Decimal.ROUND_HALF_UP,
  expansionDigits: 48,
}

export function createDecimalContext(precision: PrecisionConfig): DecimalContext {
  const DecimalClone = Decimal.clone({
    precision: precision.precision,
    rounding: precision.rounding,
    toExpNeg: -precision.displayDigits,
    toExpPos: precision.displayDigits,
  })

  return {
    Decimal: DecimalClone,
    precision,
  }
}
