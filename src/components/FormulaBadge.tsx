import * as ReactKatex from 'react-katex'

interface FormulaBadgeProps {
  formula?: string
}

function toLatex(formula: string): string {
  return formula
    .replaceAll('1 / x', '\\frac{1}{x}')
    .replaceAll('dy/dx', '\\frac{dy}{dx}')
    .replaceAll('d²y/dx²', '\\frac{d^2y}{dx^2}')
}

export function FormulaBadge({ formula }: FormulaBadgeProps) {
  if (!formula) {
    return null
  }

  const looksLatexFriendly = !/[()[\]]/u.test(formula) || formula.includes('/')
  const InlineMath = ReactKatex.InlineMath

  return (
    <span className="formula-badge">
      {looksLatexFriendly && InlineMath ? <InlineMath math={toLatex(formula)} /> : <code>{formula}</code>}
    </span>
  )
}
