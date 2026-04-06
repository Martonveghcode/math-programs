declare module 'react-plotly.js/factory' {
  const factory: (plotly: unknown) => any
  export default factory
}

declare module 'plotly.js-dist-min' {
  const plotly: any
  export default plotly
}

declare module 'react-katex' {
  import type { ComponentType } from 'react'

  export const InlineMath: ComponentType<{ math: string }>
}
