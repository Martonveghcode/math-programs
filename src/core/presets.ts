import Decimal from 'decimal.js'

import { DEFAULT_PRECISION } from './decimal'
import type { ChartConfig, SessionState, TransformDefinition } from './types'

function chart(id: string, title: string, xColumnId: string, yColumnId: string): ChartConfig {
  return {
    id,
    title,
    type: 'line',
    xColumnId,
    yColumnId,
    xScale: 'linear',
    yScale: 'linear',
    zScale: 'linear',
    showRegression: false,
  }
}

function transform(
  definition: Partial<TransformDefinition> & Pick<TransformDefinition, 'id' | 'label' | 'type'>,
): TransformDefinition {
  return {
    sourceColumnId: 'x',
    enabled: true,
    ...definition,
  }
}

export const PRESET_LIBRARY: Record<string, SessionState> = {
  reciprocal: {
    name: 'Reciprocal Analysis',
    description: 'Inspect exact reciprocal behavior, jump sizes, and decimal repetition.',
    dataset: {
      name: 'Reciprocal set',
      mode: 'manual',
      manualInput: '0.3\n0.25\n0.2\n0.15\n0.009\n0.008',
      linearStart: '0.01',
      linearEnd: '1',
      linearStep: '0.01',
      linearCount: 100,
      linearIncludeEnd: true,
      logarithmicMin: '0.001',
      logarithmicMax: '1',
      logarithmicCount: 24,
      logarithmicBase: '10',
    },
    transforms: [
      transform({ id: 'reciprocal', label: '1/x', type: 'reciprocal' }),
      transform({
        id: 'reciprocal_jump',
        label: 'Jump(1/x)',
        type: 'difference',
        sourceColumnId: 'reciprocal',
      }),
      transform({
        id: 'cycle_probe',
        label: 'Cycle length',
        type: 'custom',
        sourceColumnId: 'reciprocal',
        expression: 'cycleLength(x)',
      }),
    ],
    precision: DEFAULT_PRECISION,
    inspectColumnId: 'reciprocal',
    primaryChart: {
      ...chart('primary', 'Value vs Reciprocal', 'x', 'reciprocal'),
      type: 'scatter',
      showRegression: true,
    },
    secondaryChart: {
      ...chart('secondary', 'Value vs Jump', 'x', 'reciprocal_jump'),
      type: 'bar',
    },
    showSecondaryChart: true,
    table: {
      globalFilter: '',
      showAnalysisColumns: true,
      selectedRowIndex: 0,
    },
    theme: 'dark',
  },
  percentage: {
    name: 'Percentage-to-Multiplier Analysis',
    description: 'Convert percentages to decimals, then inspect reciprocal multipliers and rate changes.',
    dataset: {
      name: 'Percentages',
      mode: 'manual',
      manualInput: '5%\n10%\n12.5%\n20%\n33.3333%\n50%',
      linearStart: '0%',
      linearEnd: '50%',
      linearStep: '5%',
      linearCount: 12,
      linearIncludeEnd: true,
      logarithmicMin: '0.1%',
      logarithmicMax: '50%',
      logarithmicCount: 18,
      logarithmicBase: '10',
    },
    transforms: [
      transform({ id: 'multiplier', label: '1/x', type: 'multiplierToOne' }),
      transform({
        id: 'pct_change_multiplier',
        label: 'Pct change(1/x)',
        type: 'percentChange',
        sourceColumnId: 'multiplier',
      }),
    ],
    precision: DEFAULT_PRECISION,
    inspectColumnId: 'multiplier',
    primaryChart: {
      ...chart('primary', 'Percentage vs Multiplier', 'x', 'multiplier'),
      type: 'line',
    },
    secondaryChart: {
      ...chart('secondary', 'Percentage vs Percent Change', 'x', 'pct_change_multiplier'),
      type: 'scatter',
    },
    showSecondaryChart: true,
    table: {
      globalFilter: '',
      showAnalysisColumns: true,
      selectedRowIndex: 0,
    },
    theme: 'dark',
  },
  termination: {
    name: 'Decimal Termination vs Repetition',
    description: 'Why some reciprocals terminate and others repeat after simplification.',
    dataset: {
      name: 'Termination comparison',
      mode: 'manual',
      manualInput: '0.3\n0.25\n0.2\n0.125\n0.009\n1/7\n1/8',
      linearStart: '0.1',
      linearEnd: '1',
      linearStep: '0.1',
      linearCount: 10,
      linearIncludeEnd: true,
      logarithmicMin: '0.001',
      logarithmicMax: '1',
      logarithmicCount: 16,
      logarithmicBase: '10',
    },
    transforms: [transform({ id: 'reciprocal', label: '1/x', type: 'reciprocal' })],
    precision: DEFAULT_PRECISION,
    inspectColumnId: 'reciprocal',
    primaryChart: {
      ...chart('primary', 'Denominator vs Cycle Length', 'inspect_denominator', 'inspect_cycle_length'),
      type: 'scatter',
    },
    secondaryChart: {
      ...chart('secondary', 'Value vs Decimal Places', 'reciprocal', 'inspect_decimal_places'),
      type: 'bar',
    },
    showSecondaryChart: true,
    table: {
      globalFilter: '',
      showAnalysisColumns: true,
      selectedRowIndex: 0,
    },
    theme: 'dark',
  },
  jump: {
    name: 'Small-Number Jump Discrepancy Explorer',
    description: 'Use a fine-grained range close to zero and quantify jump escalation.',
    dataset: {
      name: 'Near-zero explorer',
      mode: 'linear',
      manualInput: '0.001\n0.002\n0.003',
      linearStart: '0.001',
      linearEnd: '0.05',
      linearStep: '0.001',
      linearCount: 250,
      linearIncludeEnd: true,
      logarithmicMin: '0.001',
      logarithmicMax: '1',
      logarithmicCount: 20,
      logarithmicBase: '10',
    },
    transforms: [
      transform({ id: 'reciprocal', label: '1/x', type: 'reciprocal' }),
      transform({ id: 'jump', label: 'Jump(1/x)', type: 'difference', sourceColumnId: 'reciprocal' }),
      transform({
        id: 'curvature',
        label: 'Curvature(1/x)',
        type: 'secondDerivative',
        sourceColumnId: 'reciprocal',
      }),
    ],
    precision: DEFAULT_PRECISION,
    inspectColumnId: 'reciprocal',
    primaryChart: {
      ...chart('primary', 'Near-Zero Reciprocal Curve', 'x', 'reciprocal'),
      type: 'line',
    },
    secondaryChart: {
      ...chart('secondary', 'Value vs Jump Discrepancy', 'x', 'jump'),
      type: 'line',
    },
    showSecondaryChart: true,
    table: {
      globalFilter: '',
      showAnalysisColumns: true,
      selectedRowIndex: 0,
    },
    theme: 'dark',
  },
  precision: {
    name: 'Precision and Rounding Comparison',
    description: 'Stress-test repeating decimals and inspect how display settings change the presentation.',
    dataset: {
      name: 'Precision demo',
      mode: 'manual',
      manualInput: '1/3\n2/7\n0.1\n0.125\n0.142857',
      linearStart: '0.1',
      linearEnd: '1',
      linearStep: '0.1',
      linearCount: 10,
      linearIncludeEnd: true,
      logarithmicMin: '0.001',
      logarithmicMax: '1',
      logarithmicCount: 16,
      logarithmicBase: '10',
    },
    transforms: [
      transform({ id: 'reciprocal', label: '1/x', type: 'reciprocal' }),
      transform({
        id: 'rounded_probe',
        label: 'decimalPlaces(1/x)',
        type: 'custom',
        sourceColumnId: 'reciprocal',
        expression: 'decimalPlaces(x)',
      }),
    ],
    precision: {
      ...DEFAULT_PRECISION,
      precision: 32,
      displayDigits: 12,
      rounding: Decimal.ROUND_HALF_EVEN,
    },
    inspectColumnId: 'reciprocal',
    primaryChart: {
      ...chart('primary', 'Exact vs Displayed Magnitude', 'reciprocal', 'inspect_display_delta'),
      type: 'bar',
    },
    secondaryChart: {
      ...chart('secondary', 'Cycle Length Probe', 'x', 'inspect_cycle_length'),
      type: 'scatter',
    },
    showSecondaryChart: true,
    table: {
      globalFilter: '',
      showAnalysisColumns: true,
      selectedRowIndex: 0,
    },
    theme: 'dark',
  },
}

export const PRESET_OPTIONS = Object.entries(PRESET_LIBRARY).map(([key, value]) => ({
  key,
  label: value.name,
  description: value.description,
}))

export function clonePreset(key: string): SessionState {
  const preset = PRESET_LIBRARY[key] ?? PRESET_LIBRARY.reciprocal
  return structuredClone(preset)
}
