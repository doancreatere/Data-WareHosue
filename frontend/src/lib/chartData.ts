import type { ResultsTableData } from '../types/olap'

export type ChartDatum = {
  label: string
  value: number
}

export type ChartSummary = {
  categoryLabel: string
  valueLabel: string
  totalValue: number
  averageValue: number
  peakValue: number
  peakLabel: string
  chartData: ChartDatum[]
  pieData: ChartDatum[]
  isChronological: boolean
}

function toNumber(value: ResultsTableData['rows'][number][number]) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }

  if (typeof value !== 'string') {
    return null
  }

  const normalized = value.replace(/,/g, '').trim()
  if (!normalized) {
    return null
  }

  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

function formatCategoryLabel(values: Array<ResultsTableData['rows'][number][number]>, rowIndex: number) {
  const label = values
    .map((value) => (value === null ? '' : String(value).trim()))
    .filter(Boolean)
    .join(' / ')

  return label || `Dòng ${rowIndex + 1}`
}

function buildPieData(chartData: ChartDatum[]) {
  const sorted = [...chartData].sort((left, right) => right.value - left.value)
  if (sorted.length <= 6) {
    return sorted
  }

  const visibleItems = sorted.slice(0, 5)
  const remainingTotal = sorted.slice(5).reduce((sum, item) => sum + item.value, 0)

  return [...visibleItems, { label: 'Khác', value: remainingTotal }]
}

function findNumericColumnIndex(results: ResultsTableData) {
  for (let columnIndex = results.columns.length - 1; columnIndex >= 0; columnIndex -= 1) {
    if (results.rows.some((row) => toNumber(row[columnIndex]) !== null)) {
      return columnIndex
    }
  }

  return -1
}

export function buildChartSummary(results: ResultsTableData): ChartSummary | null {
  if (results.columns.length < 2 || results.rows.length === 0) {
    return null
  }

  const numericColumnIndex = findNumericColumnIndex(results)

  if (numericColumnIndex < 0) {
    return null
  }

  const categoryColumnIndexes = results.columns
    .map((_, index) => index)
    .filter((index) => index !== numericColumnIndex)

  const chartData = results.rows
    .map((row, rowIndex) => {
      const value = toNumber(row[numericColumnIndex])
      if (value === null) {
        return null
      }

      return {
        label: formatCategoryLabel(
          categoryColumnIndexes.map((columnIndex) => row[columnIndex]),
          rowIndex,
        ),
        value,
      }
    })
    .filter((item): item is ChartDatum => item !== null)

  if (chartData.length === 0) {
    return null
  }

  const totalValue = chartData.reduce((sum, item) => sum + item.value, 0)
  const peakEntry = chartData.reduce((currentPeak, item) => (item.value > currentPeak.value ? item : currentPeak), chartData[0])
  const primaryCategoryColumn = categoryColumnIndexes[0]
  const primaryCategoryLabel = primaryCategoryColumn === undefined ? 'Hạng mục' : results.columns[primaryCategoryColumn]

  return {
    categoryLabel: categoryColumnIndexes.map((index) => results.columns[index]).join(' / ') || primaryCategoryLabel,
    valueLabel: results.columns[numericColumnIndex],
    totalValue,
    averageValue: totalValue / chartData.length,
    peakValue: peakEntry.value,
    peakLabel: peakEntry.label,
    chartData,
    pieData: buildPieData(chartData),
    isChronological: /(nam|quy|thang|time|ngay|date|year|month|quarter)/i.test(primaryCategoryLabel),
  }
}