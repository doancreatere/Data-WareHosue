import { useEffect, useMemo, useState } from 'react'
import type { TableCellValue } from '../types/olap'
import { SectionCard } from './SectionCard'
import './ResultsTable.css'

type ResultsTableProps = {
  columns: string[]
  rows: TableCellValue[][]
  emptyMessage?: string
}

function normalizeFilterText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function getFilterPlaceholder(column: string) {
  const normalized = normalizeFilterText(column)

  if (normalized === 'ma ch') {
    return 'Lọc Mã Cửa Hàng'
  }

  if (normalized === 'ten tp') {
    return 'Lọc Thành Phố'
  }

  if (normalized === 'bang') {
    return 'Lọc Bang/Tỉnh'
  }

  if (normalized === 'sdt') {
    return 'Lọc Số Điện Thoại'
  }

  if (normalized === 'mo ta') {
    return 'Lọc Mô Tả'
  }

  if (normalized === 'kich co') {
    return 'Lọc Kích Cỡ'
  }

  if (normalized === 'trong luong') {
    return 'Lọc Trọng Lượng'
  }

  if (normalized === 'gia') {
    return 'Lọc Đơn Giá'
  }

  if (normalized.includes('so luong ton kho')) {
    return 'Lọc Số Lượng Tồn Kho'
  }

  return `Lọc ${column}`
}

function formatCellValue(value: TableCellValue) {
  if (value === null) {
    return '-'
  }

  return String(value)
}

export function ResultsTable({ columns, rows, emptyMessage = 'Chưa có dữ liệu truy vấn.' }: ResultsTableProps) {
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({})

  useEffect(() => {
    setColumnFilters((current) => {
      const nextFilters = Object.fromEntries(columns.map((column) => [column, current[column] ?? '']))
      const hasChanged = columns.some((column) => current[column] !== nextFilters[column])
        || Object.keys(current).length !== columns.length

      return hasChanged ? nextFilters : current
    })
  }, [columns])

  const filteredRows = useMemo(() => {
    return rows.filter((row) => columns.every((column, columnIndex) => {
      const filterValue = normalizeFilterText(columnFilters[column] ?? '')
      if (!filterValue) {
        return true
      }

      const cellValue = normalizeFilterText(formatCellValue(row[columnIndex] ?? null))
      return cellValue.includes(filterValue)
    }))
  }, [columnFilters, columns, rows])

  function handleFilterChange(column: string, value: string) {
    setColumnFilters((current) => ({
      ...current,
      [column]: value,
    }))
  }

  return (
    <SectionCard>
      {columns.length > 0 ? (
        <div className="results-table__filters">
          {columns.map((column) => (
            <input
              className="results-table__filter-input"
              key={`filter-${column}`}
              onChange={(event) => handleFilterChange(column, event.target.value)}
              placeholder={getFilterPlaceholder(column)}
              type="text"
              value={columnFilters[column] ?? ''}
            />
          ))}
        </div>
      ) : null}
      <div className="table-shell">
        <table className="results-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredRows.length > 0 ? (
              filteredRows.map((row, rowIndex) => (
                <tr key={`row-${rowIndex}`}>
                  {columns.map((column, columnIndex) => (
                    <td key={`${column}-${rowIndex}-${columnIndex}`}>{formatCellValue(row[columnIndex] ?? null)}</td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td className="results-table__empty" colSpan={Math.max(columns.length, 1)}>
                  {rows.length > 0 ? 'Không có dữ liệu phù hợp với bộ lọc hiện tại.' : emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </SectionCard>
  )
}