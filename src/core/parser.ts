import { numericCell } from './cells'
import {
  addRational,
  compareRational,
  divideRational,
  multiplyRational,
  normalizeRational,
  rationalFromInteger,
  rationalToDecimal,
  subtractRational,
} from './rational'
import type { DecimalContext, NumericCell, Rational } from './types'

function pow10(exponent: number): bigint {
  return 10n ** BigInt(exponent)
}

export function parseNumericString(raw: string): Rational {
  const trimmed = raw.trim()
  if (!trimmed) {
    throw new Error('Empty input')
  }

  if (trimmed.endsWith('%')) {
    const inner = parseNumericString(trimmed.slice(0, -1))
    return divideRational(inner, rationalFromInteger(100n))
  }

  if (trimmed.includes('/')) {
    const [left, right] = trimmed.split('/')
    if (!left || !right || trimmed.split('/').length !== 2) {
      throw new Error(`Invalid fraction "${trimmed}"`)
    }
    return divideRational(parseNumericString(left), parseNumericString(right))
  }

  const scientificMatch = trimmed.match(/^([+-]?(?:\d+\.?\d*|\.\d+))(?:[eE]([+-]?\d+))?$/u)
  if (!scientificMatch) {
    throw new Error(`Invalid numeric input "${trimmed}"`)
  }

  const [, basePart, exponentPart] = scientificMatch
  const exponent = exponentPart ? Number(exponentPart) : 0
  const negative = basePart.startsWith('-')
  const unsigned = basePart.replace(/^[+-]/u, '')
  const [intPart, fracPart = ''] = unsigned.split('.')
  const digits = `${intPart}${fracPart}`.replace(/^0+(?=\d)/u, '') || '0'
  const scale = fracPart.length - exponent
  let numerator = BigInt(digits)
  if (negative) {
    numerator *= -1n
  }

  if (scale <= 0) {
    return normalizeRational({
      numerator: numerator * pow10(Math.abs(scale)),
      denominator: 1n,
    })
  }

  return normalizeRational({
    numerator,
    denominator: pow10(scale),
  })
}

export function parseToNumericCell(raw: string, context: DecimalContext): NumericCell {
  const rational = parseNumericString(raw)
  return numericCell(rationalToDecimal(rational, context), context, {
    rational,
    rawInput: raw.trim(),
  })
}

export function tokenizeManualInput(value: string): string[] {
  return value
    .split(/[\s,;\t]+/u)
    .map((token) => token.trim())
    .filter(Boolean)
}

export function generateLinearSequence(config: {
  start: string
  end: string
  step: string
  count: number
  includeEnd: boolean
}): Rational[] {
  const start = parseNumericString(config.start)
  const end = parseNumericString(config.end)
  const step = parseNumericString(config.step)

  if (step.numerator === 0n) {
    throw new Error('Step must be non-zero')
  }

  const sequence: Rational[] = []
  const maxCount = Math.max(1, config.count)
  const positiveStep = step.numerator > 0n
  let current = start

  while (sequence.length < maxCount) {
    const relation = compareRational(current, end)
    const beyondEnd = positiveStep ? relation > 0 : relation < 0
    const onEnd = relation === 0

    if (beyondEnd || (onEnd && !config.includeEnd && sequence.length > 0)) {
      break
    }

    sequence.push(current)
    if (onEnd) {
      break
    }
    current = addRational(current, step)
  }

  return sequence
}

export function generateLogarithmicSequence(config: {
  min: string
  max: string
  count: number
  base: string
  context: DecimalContext
}): NumericCell[] {
  const min = parseToNumericCell(config.min, config.context)
  const max = parseToNumericCell(config.max, config.context)
  const base = parseToNumericCell(config.base, config.context)
  const count = Math.max(2, config.count)
  const { Decimal } = config.context

  if (min.decimal.lte(0) || max.decimal.lte(0) || base.decimal.lte(0) || base.decimal.eq(1)) {
    throw new Error('Logarithmic generation requires positive min/max and a base different from 1')
  }

  const logMin = min.decimal.ln().div(base.decimal.ln())
  const logMax = max.decimal.ln().div(base.decimal.ln())
  const step = logMax.minus(logMin).div(count - 1)

  return Array.from({ length: count }, (_, index) => {
    const exponent = logMin.plus(step.mul(index))
    const value = new Decimal(base.decimal).pow(exponent)
    return numericCell(value, config.context, {
      exactDisplay: value.toString(),
    })
  })
}

export function rationalSequenceToCells(values: Rational[], context: DecimalContext): NumericCell[] {
  return values.map((value) =>
    numericCell(rationalToDecimal(value, context), context, {
      rational: value,
    }),
  )
}

export function addOptionalEndValue(
  sequence: Rational[],
  end: string,
  context: DecimalContext,
): NumericCell[] {
  const endValue = parseNumericString(end)
  if (!sequence.length || compareRational(sequence[sequence.length - 1], endValue) === 0) {
    return rationalSequenceToCells(sequence, context)
  }

  return rationalSequenceToCells([...sequence, endValue], context)
}

export function parseColumnAsRational(cell: NumericCell): Rational | undefined {
  return cell.rational
}

export function parseFormulaConstant(value: string, context: DecimalContext): NumericCell {
  return parseToNumericCell(value, context)
}

export function subtractRationals(a?: Rational, b?: Rational): Rational | undefined {
  if (!a || !b) {
    return undefined
  }
  return subtractRational(a, b)
}

export function multiplyRationals(a?: Rational, b?: Rational): Rational | undefined {
  if (!a || !b) {
    return undefined
  }
  return multiplyRational(a, b)
}
