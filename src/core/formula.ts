import jsep from 'jsep'

import { booleanCell, emptyCell, errorCell, isNumericCell, numericCell, textCell } from './cells'
import { powerRational } from './rational'
import type { CellValue, DecimalContext, EvaluationContext, NumericCell } from './types'

type FormulaValue = CellValue | CellValue[]

function asArray(value: FormulaValue): CellValue[] | undefined {
  return Array.isArray(value) ? value : undefined
}

function asScalar(value: FormulaValue): CellValue {
  return Array.isArray(value) ? errorCell('Series values cannot be used directly without an index') : value
}

function toBoolean(cell: CellValue): boolean | undefined {
  if (cell.kind === 'boolean') {
    return cell.value
  }
  if (cell.kind === 'numeric') {
    return !cell.decimal.isZero()
  }
  if (cell.kind === 'text') {
    return cell.value.length > 0
  }
  return undefined
}

function integerIndex(cell: CellValue): number | undefined {
  if (!isNumericCell(cell)) {
    return undefined
  }
  const value = cell.decimal.toNearest(1)
  const asNumber = value.toNumber()
  return Number.isInteger(asNumber) ? asNumber : undefined
}

function numericBinary(
  left: NumericCell,
  right: NumericCell,
  context: DecimalContext,
  operator: string,
): CellValue {
  try {
    switch (operator) {
      case '+':
        return numericCell(left.decimal.plus(right.decimal), context, {
          rational:
            left.rational && right.rational
              ? {
                  numerator:
                    left.rational.numerator * right.rational.denominator +
                    right.rational.numerator * left.rational.denominator,
                  denominator: left.rational.denominator * right.rational.denominator,
                }
              : undefined,
        })
      case '-':
        return numericCell(left.decimal.minus(right.decimal), context, {
          rational:
            left.rational && right.rational
              ? {
                  numerator:
                    left.rational.numerator * right.rational.denominator -
                    right.rational.numerator * left.rational.denominator,
                  denominator: left.rational.denominator * right.rational.denominator,
                }
              : undefined,
        })
      case '*':
        return numericCell(left.decimal.mul(right.decimal), context, {
          rational:
            left.rational && right.rational
              ? {
                  numerator: left.rational.numerator * right.rational.numerator,
                  denominator: left.rational.denominator * right.rational.denominator,
                }
              : undefined,
        })
      case '/':
        if (right.decimal.isZero()) {
          return errorCell('Division by zero')
        }
        return numericCell(left.decimal.div(right.decimal), context, {
          rational:
            left.rational && right.rational && right.rational.numerator !== 0n
              ? {
                  numerator: left.rational.numerator * right.rational.denominator,
                  denominator: left.rational.denominator * right.rational.numerator,
                }
              : undefined,
        })
      case '^': {
        const exponent = right.decimal.toNumber()
        const rational =
          left.rational && Number.isInteger(exponent)
            ? powerRational(left.rational, exponent)
            : undefined
        return numericCell(left.decimal.pow(right.decimal), context, {
          rational,
        })
      }
      default:
        return errorCell(`Unsupported numeric operator "${operator}"`)
    }
  } catch (error) {
    return errorCell(error instanceof Error ? error.message : 'Expression evaluation failed')
  }
}

function compareBinary(left: CellValue, right: CellValue, operator: string): CellValue {
  if (isNumericCell(left) && isNumericCell(right)) {
    const comparison = left.decimal.comparedTo(right.decimal)
    switch (operator) {
      case '==':
        return booleanCell(comparison === 0)
      case '!=':
        return booleanCell(comparison !== 0)
      case '>':
        return booleanCell(comparison > 0)
      case '>=':
        return booleanCell(comparison >= 0)
      case '<':
        return booleanCell(comparison < 0)
      case '<=':
        return booleanCell(comparison <= 0)
      default:
        return errorCell(`Unsupported comparator "${operator}"`)
    }
  }

  const leftDisplay = 'display' in left ? left.display : ''
  const rightDisplay = 'display' in right ? right.display : ''
  switch (operator) {
    case '==':
      return booleanCell(leftDisplay === rightDisplay)
    case '!=':
      return booleanCell(leftDisplay !== rightDisplay)
    default:
      return errorCell(`Comparator "${operator}" requires numeric inputs`)
  }
}

function logicalBinary(left: CellValue, right: CellValue, operator: string): CellValue {
  const leftBool = toBoolean(left)
  const rightBool = toBoolean(right)
  if (typeof leftBool !== 'boolean' || typeof rightBool !== 'boolean') {
    return errorCell(`Logical operator "${operator}" requires boolean-compatible inputs`)
  }

  return booleanCell(operator === '&&' ? leftBool && rightBool : leftBool || rightBool)
}

function unary(cell: CellValue, operator: string, context: DecimalContext): CellValue {
  if (operator === '!') {
    const bool = toBoolean(cell)
    return typeof bool === 'boolean' ? booleanCell(!bool) : errorCell('Logical negation requires a boolean-compatible value')
  }

  if (!isNumericCell(cell)) {
    return errorCell(`Unary operator "${operator}" requires a numeric value`)
  }

  switch (operator) {
    case '+':
      return cell
    case '-':
      return numericCell(cell.decimal.negated(), context, {
        rational: cell.rational
          ? {
              numerator: -cell.rational.numerator,
              denominator: cell.rational.denominator,
            }
          : undefined,
      })
    default:
      return errorCell(`Unsupported unary operator "${operator}"`)
  }
}

function builtinCall(name: string, args: CellValue[], context: DecimalContext): CellValue {
  const numericArgs = args.filter(isNumericCell)

  switch (name) {
    case 'abs':
      if (numericArgs[0]) {
        const cell = numericArgs[0]
        return numericCell(cell.decimal.abs(), context, {
          rational: cell.rational
            ? {
                numerator: cell.rational.numerator < 0n ? -cell.rational.numerator : cell.rational.numerator,
                denominator: cell.rational.denominator,
              }
            : undefined,
        })
      }
      break
    case 'sqrt':
      if (numericArgs[0]) {
        return numericCell(numericArgs[0].decimal.sqrt(), context)
      }
      break
    case 'ln':
      if (numericArgs[0]) {
        return numericCell(numericArgs[0].decimal.ln(), context)
      }
      break
    case 'log10':
      if (numericArgs[0]) {
        return numericCell(numericArgs[0].decimal.logarithm(10), context)
      }
      break
    case 'pow':
      if (numericArgs[0] && numericArgs[1]) {
        return numericBinary(numericArgs[0], numericArgs[1], context, '^')
      }
      break
    case 'round':
      if (numericArgs[0]) {
        const places = numericArgs[1]?.decimal.toNumber() ?? 0
        return numericCell(numericArgs[0].decimal.toDecimalPlaces(places), context)
      }
      break
    case 'min':
      if (numericArgs.length > 0) {
        const smallest = numericArgs.reduce((best, current) =>
          current.decimal.lessThan(best.decimal) ? current : best,
        )
        return smallest
      }
      break
    case 'max':
      if (numericArgs.length > 0) {
        const largest = numericArgs.reduce((best, current) =>
          current.decimal.greaterThan(best.decimal) ? current : best,
        )
        return largest
      }
      break
    case 'decimalPlaces':
      if (numericArgs[0]) {
        const places = numericArgs[0].analysis.decimalPlaces
        return places === undefined ? emptyCell() : numericCell(new context.Decimal(places), context)
      }
      break
    case 'cycleLength':
      if (numericArgs[0]) {
        const cycleLength = numericArgs[0].analysis.cycleLength
        return cycleLength === undefined ? emptyCell() : numericCell(new context.Decimal(cycleLength), context)
      }
      break
    case 'isRepeating':
      if (numericArgs[0]) {
        return booleanCell(numericArgs[0].analysis.classification === 'repeating')
      }
      break
    case 'isTerminating':
      if (numericArgs[0]) {
        return booleanCell(numericArgs[0].analysis.classification === 'terminating')
      }
      break
    case 'standard':
      if (numericArgs[0]) {
        return textCell(numericArgs[0].standard)
      }
      break
    case 'scientific':
      if (numericArgs[0]) {
        return textCell(numericArgs[0].scientific)
      }
      break
    default:
      return errorCell(`Unknown function "${name}"`)
  }

  return errorCell(`Function "${name}" received invalid arguments`)
}

function buildScope(evaluation: EvaluationContext): Record<string, FormulaValue> {
  const source = evaluation.sourceCells
  const rowIndex = evaluation.rowIndex
  const base = evaluation.baseCells
  const currentColumns: Record<string, FormulaValue> = {
    i: numericCell(new evaluation.precision.Decimal(rowIndex), evaluation.precision),
    index: numericCell(new evaluation.precision.Decimal(rowIndex), evaluation.precision),
    y: source,
    series: source,
    xSeries: base,
    baseSeries: base,
  }

  Object.entries(evaluation.currentColumns).forEach(([key, values]) => {
    currentColumns[key] = values[rowIndex] ?? emptyCell()
    currentColumns[`${key}_series`] = values
  })

  currentColumns.x = source[rowIndex] ?? emptyCell()
  currentColumns.prev = source[rowIndex - 1] ?? emptyCell()
  currentColumns.next = source[rowIndex + 1] ?? emptyCell()
  currentColumns.x_prev = currentColumns.prev
  currentColumns.x_next = currentColumns.next
  currentColumns.base = base[rowIndex] ?? emptyCell()
  currentColumns.base_prev = base[rowIndex - 1] ?? emptyCell()
  currentColumns.base_next = base[rowIndex + 1] ?? emptyCell()
  currentColumns.pi = numericCell(new evaluation.precision.Decimal('3.1415926535897932384626433832795'), evaluation.precision)
  currentColumns.e = numericCell(new evaluation.precision.Decimal('2.7182818284590452353602874713527'), evaluation.precision)

  return currentColumns
}

function evaluateNode(
  node: any,
  evaluation: EvaluationContext,
  scope: Record<string, FormulaValue>,
): FormulaValue {
  switch (node.type) {
    case 'Literal':
      if (typeof node.value === 'number') {
        return numericCell(new evaluation.precision.Decimal(node.value), evaluation.precision)
      }
      if (typeof node.value === 'string') {
        return textCell(node.value)
      }
      return errorCell('Unsupported literal')
    case 'Identifier':
      return scope[node.name] ?? errorCell(`Unknown identifier "${node.name}"`)
    case 'UnaryExpression':
      return unary(asScalar(evaluateNode(node.argument, evaluation, scope)), node.operator, evaluation.precision)
    case 'BinaryExpression':
    case 'LogicalExpression': {
      const left = asScalar(evaluateNode(node.left, evaluation, scope))
      const right = asScalar(evaluateNode(node.right, evaluation, scope))

      if (['+', '-', '*', '/', '^'].includes(node.operator) && isNumericCell(left) && isNumericCell(right)) {
        return numericBinary(left, right, evaluation.precision, node.operator)
      }
      if (['==', '!=', '<', '<=', '>', '>='].includes(node.operator)) {
        return compareBinary(left, right, node.operator)
      }
      if (['&&', '||'].includes(node.operator)) {
        return logicalBinary(left, right, node.operator)
      }
      return errorCell(`Unsupported operator "${node.operator}"`)
    }
    case 'CallExpression': {
      const callee = node.callee.type === 'Identifier' ? node.callee.name : undefined
      if (!callee) {
        return errorCell('Only named function calls are supported')
      }
      const args = node.arguments.map((argument: any) => asScalar(evaluateNode(argument, evaluation, scope)))
      return builtinCall(callee, args, evaluation.precision)
    }
    case 'MemberExpression': {
      const objectValue = asArray(evaluateNode(node.object, evaluation, scope))
      if (!objectValue) {
        return errorCell('Indexed access requires a series input')
      }

      const propertyNode = node.computed
        ? evaluateNode(node.property, evaluation, scope)
        : textCell(node.property.type === 'Identifier' ? node.property.name : '')
      const index = integerIndex(asScalar(propertyNode))
      if (index === undefined) {
        return errorCell('Indexed access requires an integer position')
      }
      return objectValue[index] ?? emptyCell()
    }
    default:
      return errorCell(`Unsupported expression node "${node.type}"`)
  }
}

export function evaluateFormula(
  expression: string,
  evaluation: EvaluationContext,
): CellValue {
  try {
    const parsed = jsep(expression)
    const scope = buildScope(evaluation)
    return asScalar(evaluateNode(parsed, evaluation, scope))
  } catch (error) {
    return errorCell(error instanceof Error ? error.message : 'Unable to evaluate expression')
  }
}
