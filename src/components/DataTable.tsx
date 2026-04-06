import { useMemo, useState } from 'react'
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type FilterFn,
  type SortingState,
} from '@tanstack/react-table'

import { isNumericCell } from '../core/cells'
import type { ComputedColumn, ComputedDataset, ComputedRow, TableConfig } from '../core/types'
import { Panel } from './Panel'

interface DataTableProps {
  dataset: ComputedDataset
  tableConfig: TableConfig
  onTableChange: (patch: Partial<TableConfig>) => void
}

const globalFilterFn: FilterFn<ComputedRow> = (row, _columnId, value) => {
  const query = String(value).trim().toLowerCase()
  if (!query) {
    return true
  }
  return Object.values(row.original.cells).some((cell) => cell.display.toLowerCase().includes(query))
}

function exportBlob(filename: string, contents: string, type: string) {
  const blob = new Blob([contents], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function toCsv(columns: ComputedColumn[], rows: ComputedRow[]): string {
  const headers = columns.map((column) => `"${column.label.replaceAll('"', '""')}"`)
  const lines = rows.map((row) =>
    columns.map((column) => `"${row.cells[column.id]?.display.replaceAll('"', '""') ?? ''}"`).join(','),
  )
  return [headers.join(','), ...lines].join('\n')
}

export function DataTable({ dataset, tableConfig, onTableChange }: DataTableProps) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({})

  const visibleColumns = useMemo(
    () =>
      dataset.columns.filter(
        (column) => tableConfig.showAnalysisColumns || column.role !== 'analysis',
      ),
    [dataset.columns, tableConfig.showAnalysisColumns],
  )

  const columns = useMemo<ColumnDef<ComputedRow>[]>(
    () =>
      visibleColumns.map((column) => ({
        id: column.id,
        accessorFn: (row) => row.cells[column.id]?.display ?? '',
        header: column.label,
        cell: ({ row }) => {
          const cell = row.original.cells[column.id]
          return (
            <span className={isNumericCell(cell) ? 'numeric-text' : undefined}>
              {cell?.display ?? '—'}
            </span>
          )
        },
        sortingFn: (rowA, rowB) => {
          const a = rowA.original.cells[column.id]
          const b = rowB.original.cells[column.id]
          if (isNumericCell(a) && isNumericCell(b)) {
            return a.decimal.comparedTo(b.decimal)
          }
          return (a?.display ?? '').localeCompare(b?.display ?? '')
        },
      })),
    [visibleColumns],
  )

  const table = useReactTable({
    data: dataset.rows,
    columns,
    state: {
      sorting,
      globalFilter: tableConfig.globalFilter,
      rowSelection,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: (value) => onTableChange({ globalFilter: String(value) }),
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    globalFilterFn,
  })

  const selectedRows = table.getFilteredRowModel().rows

  return (
    <Panel
      title="Table"
      subtitle="Sortable dataset and metadata grid"
      actions={
        <div className="chip-row compact">
          <button
            type="button"
            className="ghost-chip"
            onClick={() =>
              navigator.clipboard.writeText(
                toCsv(
                  visibleColumns,
                  table.getFilteredRowModel().rows.map((row) => row.original),
                ),
              )
            }
          >
            Copy visible
          </button>
          <button
            type="button"
            className="ghost-chip"
            onClick={() =>
              exportBlob(
                'precision-lab.csv',
                toCsv(
                  visibleColumns,
                  table.getFilteredRowModel().rows.map((row) => row.original),
                ),
                'text/csv;charset=utf-8',
              )
            }
          >
            Export CSV
          </button>
          <button
            type="button"
            className="ghost-chip"
            onClick={() =>
              exportBlob(
                'precision-lab.json',
                JSON.stringify(
                  table.getFilteredRowModel().rows.map((row) =>
                    Object.fromEntries(
                      visibleColumns.map((column) => [column.label, row.original.cells[column.id]?.display ?? '']),
                    ),
                  ),
                  null,
                  2,
                ),
                'application/json;charset=utf-8',
              )
            }
          >
            Export JSON
          </button>
        </div>
      }
    >
      <div className="table-toolbar">
        <label className="field">
          <span>Filter visible rows</span>
          <input
            value={tableConfig.globalFilter}
            onChange={(event) => onTableChange({ globalFilter: event.target.value })}
            placeholder="Search values, classes, factors, or formulas"
          />
        </label>
        <p className="subtle-copy">
          {selectedRows.length} visible rows, {visibleColumns.length} visible columns
        </p>
      </div>

      <div className="table-shell">
        <table>
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header, index) => (
                  <th
                    key={header.id}
                    className={index < 3 ? `sticky-col sticky-col-${index + 1}` : undefined}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <span>
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </span>
                    <small>
                      {{
                        asc: '↑',
                        desc: '↓',
                      }[header.column.getIsSorted() as string] ?? ''}
                    </small>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className={row.original.rowIndex === tableConfig.selectedRowIndex ? 'selected' : undefined}
                onClick={() => onTableChange({ selectedRowIndex: row.original.rowIndex })}
              >
                {row.getVisibleCells().map((cell, index) => (
                  <td key={cell.id} className={index < 3 ? `sticky-col sticky-col-${index + 1}` : undefined}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
