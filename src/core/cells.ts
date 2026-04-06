import type Decimal from 'decimal.js'

import { formatDecimal } from './format'
import { analyzeRational, rationalToFractionString } from './rational'
import type {
  BooleanCell,
  CellValue,
  DecimalBehavior,
  DecimalContext,
  EmptyCell,
  ErrorCell,
  NumericCell,
  Rational,
  TextCell,
} from './types'

export function emptyCell(): EmptyCell {
  return { kind: 'empty', display: '—' }
}

export function textCell(value: string): TextCell {
  return { kind: 'text', value, display: value }
}

export function booleanCell(value: boolean): BooleanCell {
  return { kind: 'boolean', value, display: value ? 'Yes' : 'No' }
}

export function errorCell(message: string): ErrorCell {
  return { kind: 'error', message, display: `Error: ${message}` }
}

export function numericCell(
  decimal: Decimal,
  context: DecimalContext,
  options?: { rational?: Rational; rawInput?: string; analysis?: DecimalBehavior; exactDisplay?: string },
): NumericCell {
  const formatted = formatDecimal(decimal, context)
  const rational = options?.rational
  const analysis =
    options?.analysis ??
    (rational
      ? analyzeRational(rational, context.precision.expansionDigits)
      : {
          classification: 'approximate',
          explanation:
            'This value is represented with arbitrary precision, but no exact rational form is available for decimal-termination analysis.',
          isExact: false,
        })

  return {
    kind: 'numeric',
    decimal,
    rational,
    rawInput: options?.rawInput,
    display: formatted.chosen,
    scientific: formatted.scientific,
    standard: formatted.standard,
    exactDisplay: options?.exactDisplay ?? (rational ? rationalToFractionString(rational) : formatted.standard),
    approxNumber: decimal.isFinite() ? decimal.toNumber() : null,
    analysis,
  }
}

export function isNumericCell(cell?: CellValue): cell is NumericCell {
  return cell?.kind === 'numeric'
}
