import type Decimal from 'decimal.js'

import type { DecimalBehavior, DecimalContext, Rational } from './types'

function bigintAbs(value: bigint): bigint {
  return value < 0n ? -value : value
}

export function gcd(a: bigint, b: bigint): bigint {
  let x = bigintAbs(a)
  let y = bigintAbs(b)

  while (y !== 0n) {
    const temp = x % y
    x = y
    y = temp
  }

  return x === 0n ? 1n : x
}

export function normalizeRational(input: Rational): Rational {
  if (input.denominator === 0n) {
    throw new Error('Division by zero')
  }

  let numerator = input.numerator
  let denominator = input.denominator

  if (denominator < 0n) {
    numerator *= -1n
    denominator *= -1n
  }

  const factor = gcd(numerator, denominator)
  return {
    numerator: numerator / factor,
    denominator: denominator / factor,
  }
}

export function rationalFromInteger(value: bigint): Rational {
  return { numerator: value, denominator: 1n }
}

export function addRational(a: Rational, b: Rational): Rational {
  return normalizeRational({
    numerator: a.numerator * b.denominator + b.numerator * a.denominator,
    denominator: a.denominator * b.denominator,
  })
}

export function subtractRational(a: Rational, b: Rational): Rational {
  return normalizeRational({
    numerator: a.numerator * b.denominator - b.numerator * a.denominator,
    denominator: a.denominator * b.denominator,
  })
}

export function multiplyRational(a: Rational, b: Rational): Rational {
  return normalizeRational({
    numerator: a.numerator * b.numerator,
    denominator: a.denominator * b.denominator,
  })
}

export function divideRational(a: Rational, b: Rational): Rational {
  if (b.numerator === 0n) {
    throw new Error('Division by zero')
  }

  return normalizeRational({
    numerator: a.numerator * b.denominator,
    denominator: a.denominator * b.numerator,
  })
}

export function reciprocalRational(value: Rational): Rational {
  if (value.numerator === 0n) {
    throw new Error('Division by zero')
  }

  return normalizeRational({
    numerator: value.denominator,
    denominator: value.numerator,
  })
}

export function powerRational(value: Rational, exponent: number): Rational | undefined {
  if (!Number.isInteger(exponent)) {
    return undefined
  }

  if (exponent === 0) {
    return rationalFromInteger(1n)
  }

  const absExponent = Math.abs(exponent)
  const numerator = value.numerator ** BigInt(absExponent)
  const denominator = value.denominator ** BigInt(absExponent)

  const powered = normalizeRational({ numerator, denominator })
  return exponent > 0 ? powered : reciprocalRational(powered)
}

export function rationalToDecimal(value: Rational, context: DecimalContext): Decimal {
  const { Decimal } = context
  return new Decimal(value.numerator.toString()).div(value.denominator.toString())
}

export function rationalToFractionString(value: Rational): string {
  if (value.denominator === 1n) {
    return value.numerator.toString()
  }

  return `${value.numerator.toString()}/${value.denominator.toString()}`
}

export function compareRational(a: Rational, b: Rational): number {
  const lhs = a.numerator * b.denominator
  const rhs = b.numerator * a.denominator
  return lhs === rhs ? 0 : lhs > rhs ? 1 : -1
}

export function primeFactorization(value: bigint): string[] {
  const factors: string[] = []
  let n = bigintAbs(value)

  if (n < 2n) {
    return factors
  }

  let divisor = 2n
  while (divisor * divisor <= n) {
    let count = 0
    while (n % divisor === 0n) {
      count += 1
      n /= divisor
    }
    if (count > 0) {
      factors.push(count === 1 ? divisor.toString() : `${divisor.toString()}^${count}`)
    }
    divisor = divisor === 2n ? 3n : divisor + 2n
  }

  if (n > 1n) {
    factors.push(n.toString())
  }

  return factors
}

function stripFactor(value: bigint, factor: bigint): [bigint, number] {
  let current = value
  let count = 0
  while (current % factor === 0n) {
    current /= factor
    count += 1
  }
  return [current, count]
}

function multiplicativeOrder10(denominator: bigint): number | undefined {
  if (denominator === 1n) {
    return 0
  }

  if (denominator <= 0n) {
    return undefined
  }

  let remainder = 10n % denominator
  let order = 1

  while (remainder !== 1n) {
    remainder = (remainder * 10n) % denominator
    order += 1

    if (order > 5000) {
      return undefined
    }
  }

  return order
}

export function expandRational(
  value: Rational,
  limit = 64,
): { expansion: string; decimalPlaces?: number; cycleLength?: number } {
  const normalized = normalizeRational(value)
  const sign = normalized.numerator < 0n ? '-' : ''
  let numerator = bigintAbs(normalized.numerator)
  const denominator = normalized.denominator
  const integerPart = numerator / denominator
  let remainder = numerator % denominator

  if (remainder === 0n) {
    return {
      expansion: `${sign}${integerPart.toString()}`,
      decimalPlaces: 0,
      cycleLength: 0,
    }
  }

  const seen = new Map<bigint, number>()
  const digits: string[] = []

  while (remainder !== 0n && digits.length < limit) {
    if (seen.has(remainder)) {
      const cycleStart = seen.get(remainder) ?? 0
      const prefix = digits.slice(0, cycleStart).join('')
      const cycle = digits.slice(cycleStart).join('')
      return {
        expansion: `${sign}${integerPart.toString()}.${prefix}(${cycle})`,
        decimalPlaces: undefined,
        cycleLength: cycle.length,
      }
    }

    seen.set(remainder, digits.length)
    remainder *= 10n
    const digit = remainder / denominator
    digits.push(digit.toString())
    remainder %= denominator
  }

  if (remainder === 0n) {
    return {
      expansion: `${sign}${integerPart.toString()}.${digits.join('')}`,
      decimalPlaces: digits.length,
      cycleLength: 0,
    }
  }

  return {
    expansion: `${sign}${integerPart.toString()}.${digits.join('')}...`,
  }
}

export function analyzeRational(value: Rational, expansionDigits = 48): DecimalBehavior {
  const normalized = normalizeRational(value)
  const denominator = bigintAbs(normalized.denominator)
  const [withoutTwos, twos] = stripFactor(denominator, 2n)
  const [reduced, fives] = stripFactor(withoutTwos, 5n)
  const factors = primeFactorization(denominator)
  const expansion = expandRational(normalized, expansionDigits)

  if (reduced === 1n) {
    const decimalPlaces = Math.max(twos, fives)
    return {
      classification: 'terminating',
      exactFraction: rationalToFractionString(normalized),
      denominator: denominator.toString(),
      denominatorPrimeFactors: factors,
      decimalPlaces,
      cycleLength: 0,
      explanation:
        denominator === 1n
          ? 'The simplified denominator is 1, so the decimal is an integer.'
          : 'The simplified denominator factors only into 2s and 5s, so the decimal terminates in base 10.',
      expansion: expansion.expansion,
      isExact: true,
    }
  }

  const repeatingDenominator = reduced
  const cycleLength = multiplicativeOrder10(repeatingDenominator)
  return {
    classification: 'repeating',
    exactFraction: rationalToFractionString(normalized),
    denominator: denominator.toString(),
    denominatorPrimeFactors: factors,
    decimalPlaces: undefined,
    cycleLength,
    explanation:
      'The simplified denominator contains prime factors other than 2 or 5, so the decimal repeats in base 10.',
    expansion: expansion.expansion,
    isExact: true,
  }
}
