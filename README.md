# Precision Lab

Precision Lab is a local React + TypeScript application for serious numeric analysis. It focuses on arbitrary-precision transformations, reciprocal behavior, decimal termination vs repetition, inspection metadata, and interactive plotting.

## What it does

- Accepts pasted values, decimal lists, percentages, fractions, scientific notation, linear ranges, and logarithmic sequences.
- Uses exact rational parsing with `BigInt` where possible, then evaluates decimal output with `decimal.js`.
- Lets you stack derived columns such as `1/x`, differences, ratios, percent change, logs, powers, roots, normalization, moving averages, and discrete derivatives.
- Supports custom expressions with row-aware variables such as `x`, `prev`, `next`, `i`, and series access like `y[i+1]`.
- Detects terminating vs repeating decimals, shows simplified denominator factors, estimates cycle length, and explains why a reciprocal terminates or repeats.
- Renders interactive Plotly views including scatter, line, bar, histogram, heatmap, 3D scatter, surface, and dual-axis charts.
- Includes a sortable grid, correlation cards, summary stats, local session snapshots, JSON session import/export, and preset analyses.

## Run locally

```bash
npm install
npm run dev
```

Vite serves the app locally, usually at `http://localhost:5173`.

Production build:

```bash
npm run build
npm run preview
```

## Built-in presets

- `Reciprocal Analysis`
- `Percentage-to-Multiplier Analysis`
- `Decimal Termination vs Repetition`
- `Small-Number Jump Discrepancy Explorer`
- `Precision and Rounding Comparison`

These are available from the preset chips in the left sidebar and from the sessions panel.

## Architecture

```text
src/
  components/
    ChartWorkspace.tsx
    DataTable.tsx
    DatasetPanel.tsx
    InsightsWorkspace.tsx
    Panel.tsx
    PrecisionPanel.tsx
    SessionPanel.tsx
    TransformsPanel.tsx
  core/
    cells.ts
    decimal.ts
    engine.ts
    formula.ts
    insights.ts
    parser.ts
    presets.ts
    rational.ts
    session.ts
    stats.ts
    types.ts
  App.tsx
  main.tsx
  styles.css
```

### Precision model

Precision Lab separates exact/internal math from rendered display:

1. Inputs are parsed into exact rational values when possible.
   - Decimals become exact `numerator / denominator` pairs.
   - Fractions stay rational.
   - Percentages divide by 100 exactly.
   - Rational math uses `BigInt`, not JavaScript floating point.
2. A `decimal.js` clone is created from the current precision and rounding settings.
   - All numeric transforms run through this arbitrary-precision decimal context.
   - Display formatting is independent from internal precision.
3. Decimal behavior analysis is derived from the simplified rational denominator.
   - Denominators with only factors `2` and `5` terminate in base 10.
   - Any remaining prime factor produces a repeating decimal.
   - Cycle length is estimated from the multiplicative order of 10 modulo the repeating denominator when feasible.
4. Plotly receives ordinary JS numbers only at the visualization boundary.
   - This is deliberate: core math remains high precision, while charts use approximate numeric coordinates for rendering.

### Transform engine

`src/core/engine.ts` builds a dataset in four stages:

1. Generate the base `x` column from pasted/manual input, linear sequences, or logarithmic sequences.
2. Apply each transform in order, so later transforms can use earlier derived columns.
3. Build inspection metadata columns for the currently selected numeric column.
4. Compute summary stats, narrative insights, and correlation values.

Custom formulas are parsed with `jsep` and evaluated against `Decimal` values plus exact-rational metadata when available.

### Charting

- Plot rendering is handled by `react-plotly.js` with `plotly.js-dist-min`.
- Each chart panel lets you map `x`, `y`, `z`, color, size, labels, secondary axis, and log scaling.
- Regression overlays are available for scatter and line views.
- Plotly’s built-in zoom, pan, hover, selection, and export controls are enabled.

## Example workflow

1. Load `Reciprocal Analysis`.
2. Inspect the `1/x` column in the precision panel.
3. Open the chart tab and compare `x` vs `1/x` beside `x` vs jump size.
4. Open the insights tab and click rows in the table to inspect denominator factors, cycle length, and expansion previews.
5. Save a snapshot or export the session as JSON.

## Notes

- Session snapshots are stored in browser `localStorage`.
- Table export supports CSV and JSON.
- The production bundle is large because Plotly is included locally for full interactive charting.
