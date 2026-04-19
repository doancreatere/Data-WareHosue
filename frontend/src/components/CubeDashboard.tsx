import { useEffect, useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { executeCubeQuery } from '../api/olap'
import type { CubeMetadataDetail, CubeMetadataItem, OlapOperationId, TableCellValue } from '../types/olap'
import { SectionCard } from './SectionCard'
import './CubeDashboard.css'

type CubeDashboardProps = {
  metadata: CubeMetadataDetail | null
  operation: OlapOperationId
  selectedCube: string
  panelMode?: 'split' | 'view' | 'query'
}

type HierarchyMode = 'none' | 'rollup' | 'drilldown'

type CombinedOperationsState = {
  hierarchyMode: HierarchyMode
  slice: boolean
  dice: boolean
  pivot: boolean
}

type DrillState = {
  levelIndex: number
  path: string[]
  filters: Record<string, string>
}

type DashboardState = {
  trend: DrillState
  region: DrillState
  customerProduct: DrillState
  inventory: DrillState
}

type HierarchicalChartId = 'trend' | 'region' | 'inventory'

type TrendDatum = {
  label: string
  revenue: number
  quantity: number
}

type SingleValueDatum = {
  label: string
  value: number
}

type GroupedDatum = {
  category: string
  total: number
  [series: string]: string | number
}

type ChartResult =
  | { status: 'idle' | 'loading' }
  | { status: 'error'; message: string }
  | { status: 'trend'; data: TrendDatum[] }
  | { status: 'single'; data: SingleValueDatum[] }
  | { status: 'grouped'; data: GroupedDatum[]; seriesKeys: string[] }

type SliceSelection = {
  dimensionId: string
  hierarchyUniqueName: string
  value: string
}

type SliceDimensionOption = {
  id: string
  label: string
  hierarchies: CubeMetadataItem[]
}

type DiceSelection = {
  rowId: string
  dimensionId: string
  hierarchyUniqueName: string
  rawValue: string
  values: string[]
}

type ChartFilterChip = {
  label: string
  value: string
}

type InventoryPieLabelProps = {
  cx?: number
  cy?: number
  midAngle?: number
  outerRadius?: number
  percent?: number
  value?: number
  fill?: string
}

function parseManualValues(value: string) {
  return value
    .split(/[;,\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

const pieColors = ['#2563eb', '#f59e0b', '#10b981', '#ef4444', '#7c3aed', '#0f766e']
const inventoryPieColors = ['#db5a8d', '#f0c14b', '#55c5c1', '#4e8ccf', '#dd5a90', '#f1c24c', '#6366e0', '#1cbc84', '#ff7a18', '#9a7bea', '#50c2bd', '#4d88cf']
const trendRevenueColor = '#2563eb'
const trendQuantityColor = '#f59e0b'
const regionChartColor = '#0f766e'

function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function includesAny(value: string, patterns: string[]) {
  const normalized = normalizeText(value)
  return patterns.some((pattern) => normalized.includes(normalizeText(pattern)))
}

function filterHierarchies(metadata: CubeMetadataDetail | null, dimensionPatterns: string[], hierarchyPatterns: string[], excludedPatterns: string[] = []) {
  return (metadata?.hierarchies ?? []).filter((item) => {
    const haystack = `${item.dimensionUniqueName ?? ''} ${item.name}`
    return includesAny(haystack, dimensionPatterns)
      && includesAny(item.name, hierarchyPatterns)
      && !includesAny(item.name, excludedPatterns)
  })
}

function findHierarchy(metadata: CubeMetadataDetail | null, patterns: string[]) {
  return metadata?.hierarchies.find((item) => includesAny(item.name, patterns)) ?? null
}

function findMeasure(metadata: CubeMetadataDetail | null, patterns: string[]) {
  return metadata?.measures.find((item) => includesAny(item.name, patterns)) ?? null
}

function escapeMdxText(value: string) {
  return value.replace(/"/g, '""')
}

function buildBaseSet(uniqueName: string) {
  return `FILTER(${uniqueName}.MEMBERS, ${uniqueName}.CURRENTMEMBER.MEMBER_CAPTION <> "All")`
}

function buildFilterExpression(uniqueName: string, rawFilter: string, exact = false) {
  const values = rawFilter
    .split(';')
    .map((item) => item.trim())
    .filter(Boolean)

  const baseSet = buildBaseSet(uniqueName)

  if (values.length === 0) {
    return baseSet
  }

  const conditions = values.map((value) => {
    if (exact) {
      return `${uniqueName}.CURRENTMEMBER.MEMBER_CAPTION = "${escapeMdxText(value)}"`
    }

    return `InStr(1, ${uniqueName}.CURRENTMEMBER.MEMBER_CAPTION, "${escapeMdxText(value)}") > 0`
  })

  return `FILTER(${baseSet}, ${conditions.join(' OR ')})`
}

function buildRowAxis(hierarchies: CubeMetadataItem[]) {
  const sets = hierarchies.map((item) => buildBaseSet(item.uniqueName))

  if (sets.length === 0) {
    return ''
  }

  if (sets.length === 1) {
    return sets[0]
  }

  return sets.slice(1).reduce((left, right) => `CrossJoin(${left}, ${right})`, sets[0])
}

function buildSubcubeExpression(cubeName: string, filters: Array<{ hierarchy: CubeMetadataItem; value: string; exact?: boolean }>) {
  return filters.reduce((currentCube, filter) => {
    if (!filter.value.trim()) {
      return currentCube
    }

    return `(SELECT ${buildFilterExpression(filter.hierarchy.uniqueName, filter.value, filter.exact)} ON COLUMNS FROM ${currentCube})`
  }, `[${cubeName}]`)
}

function buildDashboardQuery(options: {
  cubeName: string
  measures: CubeMetadataItem[]
  rowHierarchies: CubeMetadataItem[]
  filters: Array<{ hierarchy: CubeMetadataItem; value: string; exact?: boolean }>
}) {
  if (options.measures.length === 0) {
    return ''
  }

  const rowAxis = buildRowAxis(options.rowHierarchies)
  const subcube = buildSubcubeExpression(options.cubeName, options.filters)
  const measureAxis = `{${options.measures.map((item) => item.uniqueName).join(', ')}}`

  if (!rowAxis) {
    return `SELECT\n  ${measureAxis} ON COLUMNS\nFROM ${subcube}`
  }

  return `SELECT\n  ${measureAxis} ON COLUMNS,\n  NON EMPTY ${rowAxis} ON ROWS\nFROM ${subcube}`
}

function toNumber(value: TableCellValue) {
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

function getInitialHierarchyLevel(operation: OlapOperationId, levelsCount: number) {
  if (operation !== 'rollup') {
    return 0
  }

  return Math.max(levelsCount - 1, 0)
}

function createInitialState(): DashboardState {
  return {
    trend: {
      levelIndex: 0,
      path: [],
      filters: {},
    },
    region: {
      levelIndex: 0,
      path: [],
      filters: {},
    },
    customerProduct: {
      levelIndex: 0,
      path: [],
      filters: {},
    },
    inventory: {
      levelIndex: 0,
      path: [],
      filters: {},
    },
  }
}

function createCombinedOperationsState(operation: OlapOperationId): CombinedOperationsState {
  return {
    hierarchyMode: operation === 'rollup' || operation === 'drilldown' ? operation : 'none',
    slice: operation === 'slice',
    dice: operation === 'dice',
    pivot: operation === 'pivot',
  }
}

function getHierarchyOperationId(hierarchyMode: HierarchyMode): OlapOperationId {
  return hierarchyMode === 'none' ? 'slice' : hierarchyMode
}

function createInitialStateForOperation(operation: OlapOperationId, dashboardKind: 'order' | 'inventory', timeLevelsCount: number, regionLevelsCount: number): DashboardState {
  const trendLevelIndex = getInitialHierarchyLevel(operation, timeLevelsCount)
  const regionLevelIndex = getInitialHierarchyLevel(operation, regionLevelsCount)

  return {
    trend: {
      levelIndex: dashboardKind === 'order' ? trendLevelIndex : 0,
      path: [],
      filters: {},
    },
    region: {
      levelIndex: dashboardKind === 'order' ? regionLevelIndex : 0,
      path: [],
      filters: {},
    },
    customerProduct: {
      levelIndex: 0,
      path: [],
      filters: {},
    },
    inventory: {
      levelIndex: dashboardKind === 'inventory' ? regionLevelIndex : 0,
      path: [],
      filters: {},
    },
  }
}

function getDashboardKind(cubeName: string) {
  return /ton[_\s-]*kho/i.test(cubeName) ? 'inventory' : 'order'
}

function buildTrendData(rows: TableCellValue[][]): TrendDatum[] {
  return rows
    .map((row) => ({
      label: String(row[0] ?? '-'),
      revenue: toNumber(row[1]) ?? 0,
      quantity: toNumber(row[2]) ?? 0,
    }))
    .filter((item) => item.label !== '-')
}

function buildSingleSeries(rows: TableCellValue[][]): SingleValueDatum[] {
  return rows
    .map((row) => ({
      label: String(row[0] ?? '-'),
      value: toNumber(row[row.length - 1]) ?? 0,
    }))
    .filter((item) => item.label !== '-')
}

function buildGroupedSeries(rows: TableCellValue[][]) {
  const groups = new Map<string, GroupedDatum>()
  const seriesKeys: string[] = []

  rows.forEach((row) => {
    const category = String(row[0] ?? '-')
    const series = String(row[1] ?? '-')
    const value = toNumber(row[2]) ?? 0

    if (!groups.has(category)) {
      groups.set(category, { category, total: 0 })
    }

    const current = groups.get(category)
    if (!current || category === '-' || series === '-') {
      return
    }

    current.total += value
    current[series] = value

    if (!seriesKeys.includes(series)) {
      seriesKeys.push(series)
    }
  })

  return {
    data: Array.from(groups.values())
      .sort((left, right) => Number(right.total) - Number(left.total))
      .slice(0, 8),
    seriesKeys: seriesKeys.slice(0, 6),
  }
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value)
}

function formatTooltipValue(value: string | number | ReadonlyArray<string | number> | undefined) {
  if (typeof value === 'number') {
    return formatNumber(value)
  }

  if (Array.isArray(value)) {
    return value.join(', ')
  }

  return value ?? '-'
}

function formatCompactMetric(value: number) {
  if (!Number.isFinite(value)) {
    return '0'
  }

  if (Math.abs(value) < 1000) {
    return formatNumber(value)
  }

  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value).toUpperCase()
}

function renderInventoryPieLabel({ cx, cy, midAngle, outerRadius, percent, value, fill }: InventoryPieLabelProps) {
  if (
    typeof cx !== 'number'
    || typeof cy !== 'number'
    || typeof midAngle !== 'number'
    || typeof outerRadius !== 'number'
    || typeof value !== 'number'
  ) {
    return null
  }

  const radius = outerRadius + 28
  const angleInRadians = Math.PI / 180
  const x = cx + radius * Math.cos(-midAngle * angleInRadians)
  const y = cy + radius * Math.sin(-midAngle * angleInRadians)
  const textAnchor = x >= cx ? 'start' : 'end'
  const percentage = ((percent ?? 0) * 100).toFixed(2)

  return (
    <text fill={fill ?? '#4f6b8a'} fontSize={12} fontWeight={500} textAnchor={textAnchor} x={x} y={y}>
      {`${formatCompactMetric(value)} (${percentage}%)`}
    </text>
  )
}

function renderInventoryLegendLabel(value: string) {
  return <span style={{ color: '#6a819d', fontWeight: 500 }}>{value}</span>
}

function getDiceInputPlaceholder(hierarchyName: string) {
  const normalized = normalizeText(hierarchyName)

  if (normalized.includes('quy') || normalized.includes('quarter')) {
    return 'Nhập tay, ví dụ: Q1,Q2'
  }

  if (normalized.includes('nam') || normalized.includes('year')) {
    return 'Nhập tay, ví dụ: 2021,2022'
  }

  if (normalized.includes('thang') || normalized.includes('month')) {
    return 'Nhập tay, ví dụ: Tháng 1,Tháng 2'
  }

  if (normalized.includes('loai kh')) {
    return 'Nhập tay, ví dụ: Du lich,Buu dien'
  }

  if (normalized.includes('ma kh')) {
    return 'Nhập tay, ví dụ: KH001,KH002'
  }

  if (normalized.includes('ten kh') || normalized.includes('khach hang')) {
    return 'Nhập tay theo Ten KH thực tế, ví dụ: Customer A,Customer B'
  }

  if (normalized.includes('ma tp')) {
    return 'Nhập tay, ví dụ: TP01,TP02'
  }

  if (normalized.includes('thanh pho') || normalized.includes('ten tp') || normalized.includes('city')) {
    return 'Nhập tay, ví dụ: Detroit,San Diego'
  }

  if (normalized.includes('bang') || normalized.includes('mien') || normalized.includes('region')) {
    return 'Nhập tay, ví dụ: Texas,California'
  }

  if (normalized.includes('mo ta') || normalized.includes('san pham') || normalized.includes('mat hang')) {
    return 'Nhập tay, ví dụ: Laundry Detergent 100 oz,Pet Food Chicken 4 lb'
  }

  if (normalized.includes('gia')) {
    return 'Nhập tay, ví dụ: 10000,20000'
  }

  if (normalized.includes('kich co')) {
    return 'Nhập tay, ví dụ: S,M hoặc 330ml,500ml'
  }

  if (normalized.includes('trong luong')) {
    return 'Nhập tay, ví dụ: 250g,500g'
  }

  if (normalized.includes('ma mh')) {
    return 'Nhập tay, ví dụ: MH001,MH002'
  }

  if (normalized.includes('ma ch')) {
    return 'Nhập tay, ví dụ: CH001,CH002'
  }

  return `Nhập tay các giá trị của ${hierarchyName}, ngăn cách bằng dấu phẩy`
}

function getSliceInputPlaceholder(hierarchyName: string) {
  const dicePlaceholder = getDiceInputPlaceholder(hierarchyName)
  return dicePlaceholder.replace('Nhập tay, ví dụ:', 'Nhập 1 giá trị, ví dụ:')
}

function buildMemberOptionsQuery(cubeName: string, hierarchyUniqueName: string, measureUniqueName: string) {
  return `SELECT\n  {${measureUniqueName}} ON COLUMNS,\n  NON EMPTY TopCount(${buildBaseSet(hierarchyUniqueName)}, 20, ${measureUniqueName}) ON ROWS\nFROM [${cubeName}]`
}

function createDiceSelection(dimension: SliceDimensionOption): DiceSelection {
  return {
    rowId: `${dimension.id}-${Math.random().toString(36).slice(2, 10)}`,
    dimensionId: dimension.id,
    hierarchyUniqueName: dimension.hierarchies[0]?.uniqueName ?? '',
    rawValue: '',
    values: [],
  }
}

export function CubeDashboard({ metadata, operation, selectedCube, panelMode = 'split' }: CubeDashboardProps) {
  const [combinedOperations, setCombinedOperations] = useState<CombinedOperationsState>(() => createCombinedOperationsState(operation))
  const [chartState, setChartState] = useState<DashboardState>(createInitialState)
  const [results, setResults] = useState<Record<string, ChartResult>>({})
  const [expandedChart, setExpandedChart] = useState<keyof DashboardState | null>(null)
  const [sliceSelection, setSliceSelection] = useState<SliceSelection | null>(null)
  const [diceSelections, setDiceSelections] = useState<DiceSelection[]>([])
  const [sliceMemberOptions, setSliceMemberOptions] = useState<Record<string, string[]>>({})

  const dashboardKind = getDashboardKind(selectedCube)
  const hierarchyOperation = getHierarchyOperationId(combinedOperations.hierarchyMode)
  const isSliceOperation = combinedOperations.slice
  const isDiceOperation = combinedOperations.dice
  const isPivotOperation = combinedOperations.pivot

  const context = useMemo(() => {
    const year = findHierarchy(metadata, ['nam', 'year'])
    const quarter = findHierarchy(metadata, ['quy', 'quarter'])
    const month = findHierarchy(metadata, ['thang', 'month'])
    const region = findHierarchy(metadata, ['bang', 'mien'])
    const city = findHierarchy(metadata, ['thanh pho', 'city', 'ten tp'])
    const customerType = findHierarchy(metadata, ['loai kh'])
    const customer = findHierarchy(metadata, ['khach hang', 'ten kh'])
    const product = findHierarchy(metadata, ['mat hang', 'san pham', 'mo ta'])
    const store = findHierarchy(metadata, ['cua hang', 'ma ch'])

    return {
      revenueMeasure: findMeasure(metadata, ['doanh thu', 'sales', 'revenue', 'tong tien']),
      quantityMeasure: findMeasure(metadata, ['so luong ban', 'so luong dat', 'quantity']),
      inventoryMeasure: findMeasure(metadata, ['ton kho', 'so luong ton', 'ton kho']),
      timeLevels: [year, quarter, month].filter((item): item is CubeMetadataItem => Boolean(item)),
      regionLevels: [region, city].filter((item): item is CubeMetadataItem => Boolean(item)),
      customerLevels: [customerType, customer].filter((item): item is CubeMetadataItem => Boolean(item)),
      customerType,
      customer,
      city,
      product,
      year,
      quarter,
      month,
      region,
      store,
    }
  }, [dashboardKind, metadata])

  const sliceDimensions = useMemo(() => {
    const dimensions: SliceDimensionOption[] = [
      {
        id: 'time',
        label: 'Thời gian',
        hierarchies: filterHierarchies(metadata, ['dim time', 'time'], ['nam', 'quy', 'thang'], ['hierarchy', 'time key', 'phan cap']),
      },
      {
        id: 'product',
        label: 'Mặt hàng',
        hierarchies: filterHierarchies(metadata, ['dim mat hang', 'mat hang'], ['mo ta', 'gia', 'kich co', 'trong luong', 'ma mh']),
      },
      {
        id: 'customer',
        label: 'Khách hàng',
        hierarchies: filterHierarchies(metadata, ['dim khach hang', 'khach hang'], ['loai kh', 'ten kh', 'ma kh']),
      },
      {
        id: 'location',
        label: 'Địa điểm',
        hierarchies: filterHierarchies(metadata, ['dim dia diem', 'dim cua hang', 'dia diem', 'cua hang'], ['bang', 'ten tp', 'ma tp', 'ma ch'], ['hierarchy', 'phan cap', 'sdt']),
      },
    ]

    return dimensions.filter((dimension) => dimension.hierarchies.length > 0)
  }, [metadata])

  const primaryMeasure = context.revenueMeasure ?? context.inventoryMeasure ?? context.quantityMeasure ?? metadata?.measures[0] ?? null

  useEffect(() => {
    setCombinedOperations(createCombinedOperationsState(operation))
    setChartState(createInitialStateForOperation(getHierarchyOperationId(createCombinedOperationsState(operation).hierarchyMode), dashboardKind, context.timeLevels.length, context.regionLevels.length))
    setResults({})
    setExpandedChart(null)
    setSliceSelection(null)
    setDiceSelections([])
    setSliceMemberOptions({})
  }, [context.regionLevels.length, context.timeLevels.length, dashboardKind, operation, selectedCube])

  useEffect(() => {
    setChartState(createInitialStateForOperation(hierarchyOperation, dashboardKind, context.timeLevels.length, context.regionLevels.length))
    setResults({})
    setExpandedChart(null)
  }, [context.regionLevels.length, context.timeLevels.length, dashboardKind, hierarchyOperation])

  useEffect(() => {
    if (!isSliceOperation || sliceDimensions.length === 0) {
      setSliceSelection(null)
      return
    }

    setSliceSelection((current) => {
      const currentDimension = current
        ? sliceDimensions.find((dimension) => dimension.id === current.dimensionId)
        : null
      const fallbackDimension = sliceDimensions[0]
      const nextDimension = currentDimension ?? fallbackDimension
      const nextHierarchy = nextDimension.hierarchies.find((hierarchy) => hierarchy.uniqueName === current?.hierarchyUniqueName) ?? nextDimension.hierarchies[0]

      if (!nextDimension || !nextHierarchy) {
        return null
      }

      const nextSelection = {
        dimensionId: nextDimension.id,
        hierarchyUniqueName: nextHierarchy.uniqueName,
        value: current?.hierarchyUniqueName === nextHierarchy.uniqueName ? current.value : '',
      }

      return current
        && current.dimensionId === nextSelection.dimensionId
        && current.hierarchyUniqueName === nextSelection.hierarchyUniqueName
        && current.value === nextSelection.value
        ? current
        : nextSelection
    })
  }, [isSliceOperation, sliceDimensions])

  useEffect(() => {
    if (!isDiceOperation || sliceDimensions.length === 0) {
      setDiceSelections([])
      return
    }

    setDiceSelections((current) => {
      const nextSelections = current
        .map((selection) => {
          const dimension = sliceDimensions.find((item) => item.id === selection.dimensionId)

          if (!dimension) {
            return null
          }

          const nextHierarchy = dimension.hierarchies.find((hierarchy) => hierarchy.uniqueName === selection.hierarchyUniqueName) ?? dimension.hierarchies[0]

          return {
            ...selection,
            hierarchyUniqueName: nextHierarchy.uniqueName,
            rawValue: selection.hierarchyUniqueName === nextHierarchy.uniqueName ? selection.rawValue : '',
            values: selection.hierarchyUniqueName === nextHierarchy.uniqueName ? selection.values : [],
          }
        })
        .filter((selection): selection is DiceSelection => Boolean(selection))

      if (nextSelections.length > 0) {
        return nextSelections
      }

      const firstDimension = sliceDimensions[0]

      if (!firstDimension) {
        return []
      }

      return [createDiceSelection(firstDimension)]
    })
  }, [isDiceOperation, sliceDimensions])

  useEffect(() => {
    const hierarchyNames = isSliceOperation
      ? [sliceSelection?.hierarchyUniqueName].filter((item): item is string => Boolean(item))
      : []

    if (!isSliceOperation || !primaryMeasure || hierarchyNames.length === 0) {
      return
    }

    let isMounted = true

    async function loadSliceMembers() {
      const measureUniqueName = primaryMeasure?.uniqueName
      if (!measureUniqueName) {
        return
      }

      const missingHierarchies = hierarchyNames.filter((hierarchyUniqueName) => !sliceMemberOptions[hierarchyUniqueName])

      if (missingHierarchies.length === 0) {
        return
      }

      const entries = await Promise.all(
        missingHierarchies.map(async (hierarchyUniqueName) => {
          const response = await executeCubeQuery(selectedCube, buildMemberOptionsQuery(selectedCube, hierarchyUniqueName, measureUniqueName))
          const values = response.data.detailRows
            .map((row) => String(row[0] ?? '').trim())
            .filter(Boolean)
            .slice(0, 20)

          return [hierarchyUniqueName, values] as const
        }),
      )

      if (!isMounted) {
        return
      }

      setSliceMemberOptions((current) => {
        const next = { ...current }
        entries.forEach(([hierarchyUniqueName, values]) => {
          next[hierarchyUniqueName] = values
        })
        return next
      })
    }

    void loadSliceMembers()

    return () => {
      isMounted = false
    }
  }, [isSliceOperation, primaryMeasure, selectedCube, sliceMemberOptions, sliceSelection])

  function updateChartState(chartId: keyof DashboardState, updater: (current: DrillState) => DrillState) {
    setChartState((current) => ({
      ...current,
      [chartId]: updater(current[chartId]),
    }))
  }

  function handleHierarchyModeChange(hierarchyMode: HierarchyMode) {
    setCombinedOperations((current) => ({
      ...current,
      hierarchyMode: current.hierarchyMode === hierarchyMode ? 'none' : hierarchyMode,
    }))
  }

  function handleCombinedToggle(key: 'slice' | 'dice' | 'pivot') {
    setCombinedOperations((current) => ({
      ...current,
      [key]: !current[key],
    }))
  }

  function handleSliceDimensionChange(dimensionId: string) {
    const dimension = sliceDimensions.find((item) => item.id === dimensionId)

    if (!dimension || dimension.hierarchies.length === 0) {
      return
    }

    setSliceSelection({
      dimensionId: dimension.id,
      hierarchyUniqueName: dimension.hierarchies[0].uniqueName,
      value: '',
    })
  }

  function handleSliceHierarchyChange(hierarchyUniqueName: string) {
    setSliceSelection((current) => current ? {
      ...current,
      hierarchyUniqueName,
      value: '',
    } : current)
  }

  function handleSliceValueChange(value: string) {
    setSliceSelection((current) => current ? {
      ...current,
      value,
    } : current)
  }

  function handleDiceDimensionChange(rowId: string, dimensionId: string) {
    const dimension = sliceDimensions.find((item) => item.id === dimensionId)

    if (!dimension || dimension.hierarchies.length === 0) {
      return
    }

    setDiceSelections((current) => current.map((selection) => {
      if (selection.rowId !== rowId) {
        return selection
      }

      return {
        ...selection,
        dimensionId,
        hierarchyUniqueName: dimension.hierarchies[0].uniqueName,
        rawValue: '',
        values: [],
      }
    }))
  }

  function handleDiceHierarchyChange(rowId: string, hierarchyUniqueName: string) {
    setDiceSelections((current) => current.map((selection) => {
      if (selection.rowId !== rowId) {
        return selection
      }

      return {
        ...selection,
        hierarchyUniqueName,
        rawValue: '',
        values: [],
      }
    }))
  }

  function handleDiceValuesChange(rowId: string, rawValue: string) {
    const values = parseManualValues(rawValue)

    setDiceSelections((current) => current.map((selection) => {
      if (selection.rowId !== rowId) {
        return selection
      }

      return {
        ...selection,
        rawValue,
        values,
      }
    }))
  }

  function handleAddDiceSelection() {
    const usedDimensionIds = new Set(diceSelections.map((selection) => selection.dimensionId))
    const nextDimension = sliceDimensions.find((dimension) => !usedDimensionIds.has(dimension.id))

    if (!nextDimension) {
      return
    }

    setDiceSelections((current) => [...current, createDiceSelection(nextDimension)])
  }

  function handleRemoveDiceSelection(rowId: string) {
    setDiceSelections((current) => current.filter((selection) => selection.rowId !== rowId))
  }

  const sliceFilters = useMemo(() => {
    if (!isSliceOperation) {
      return []
    }

    const hierarchy = metadata?.hierarchies.find((item) => item.uniqueName === sliceSelection?.hierarchyUniqueName)

    if (!hierarchy || !sliceSelection?.value) {
      return []
    }

    return [{
      hierarchy,
      value: sliceSelection.value,
      exact: true,
    }]
  }, [isSliceOperation, metadata, sliceSelection])

  const diceFilters = useMemo(() => {
    if (!isDiceOperation) {
      return []
    }

    return diceSelections
      .map((selection) => {
        const hierarchy = metadata?.hierarchies.find((item) => item.uniqueName === selection.hierarchyUniqueName)

        if (!hierarchy || selection.values.length === 0) {
          return null
        }

        return {
          hierarchy,
          value: selection.values.join(';'),
          exact: true,
        }
      })
      .filter((item): item is { hierarchy: CubeMetadataItem; value: string; exact: true } => Boolean(item))
  }, [diceSelections, isDiceOperation, metadata])

  function handleRollUp(chartId: HierarchicalChartId) {
    updateChartState(chartId, (current) => ({
      ...current,
      levelIndex: Math.max(current.levelIndex - 1, 0),
      path: current.path.slice(0, -1),
    }))
  }

  function handleDrillDown(chartId: HierarchicalChartId, label: string, maxLevel: number) {
    if (combinedOperations.hierarchyMode !== 'drilldown') {
      return
    }

    updateChartState(chartId, (current) => {
      if (current.levelIndex >= maxLevel - 1) {
        return current
      }

      return {
        ...current,
        levelIndex: current.levelIndex + 1,
        path: label ? [...current.path, label] : current.path,
      }
    })
  }

  function getPathSegments(levels: CubeMetadataItem[], state: DrillState) {
    return state.path
      .map((value, index) => {
        const levelName = levels[index]?.name

        if (!levelName || !value) {
          return null
        }

        return `${levelName} ${value}`
      })
      .filter((item): item is string => Boolean(item))
  }

  function getChartHeading(baseTitle: string, levels: CubeMetadataItem[], state: DrillState) {
    if (levels.length === 0) {
      return baseTitle
    }

    const currentLevelName = levels[Math.min(state.levelIndex, levels.length - 1)]?.name ?? levels[0].name
    const pathSegments = getPathSegments(levels, state)

    if (pathSegments.length === 0) {
      return `${baseTitle} (theo ${currentLevelName})`
    }

    return `${baseTitle} (${pathSegments.join(', ')} theo ${currentLevelName})`
  }

  function getActiveFilterChips(levels: CubeMetadataItem[], state: DrillState) {
    const chips: ChartFilterChip[] = []

    state.path.forEach((value, index) => {
      const level = levels[index]

      if (!level || !value) {
        return
      }

      chips.push({
        label: level.name,
        value,
      })
    })

    if (isSliceOperation && sliceSelection?.value) {
      const hierarchy = metadata?.hierarchies.find((item) => item.uniqueName === sliceSelection.hierarchyUniqueName)

      if (hierarchy) {
        chips.push({
          label: hierarchy.name,
          value: sliceSelection.value,
        })
      }
    }

    if (isDiceOperation) {
      diceSelections.forEach((selection) => {
        if (selection.values.length === 0) {
          return
        }

        const hierarchy = metadata?.hierarchies.find((item) => item.uniqueName === selection.hierarchyUniqueName)

        if (!hierarchy) {
          return
        }

        chips.push({
          label: hierarchy.name,
          value: selection.values.join(', '),
        })
      })
    }

    return chips
  }

  function renderChartDescription(options: {
    chartId: keyof DashboardState
    title: string
    levels: CubeMetadataItem[]
    state: DrillState
    isExpanded?: boolean
  }) {
    const rollUpLabel = options.state.levelIndex > 0 ? options.levels[options.state.levelIndex - 1]?.name ?? '' : undefined
    const chips = getActiveFilterChips(options.levels, options.state)

    return (
      <div className="cube-dashboard__chart-head">
        <div className="cube-dashboard__chart-toolbar">
          {renderActionGroup(options.chartId, rollUpLabel, options.isExpanded)}
        </div>
        <div className="cube-dashboard__chart-title-wrap">
          <h3 className="cube-dashboard__chart-title">{getChartHeading(options.title, options.levels, options.state)}</h3>
        </div>
        <div className="cube-dashboard__chart-toolbar cube-dashboard__chart-toolbar--ghost" />
        {chips.length > 0 ? (
          <div className="cube-dashboard__chart-chips">
            {chips.map((chip) => (
              <div className="cube-dashboard__chart-chip" key={`${chip.label}-${chip.value}`} title={`${chip.label}: ${chip.value}`}>
                <span className="cube-dashboard__chart-chip-prefix">+</span>
                <span className="cube-dashboard__chart-chip-label">{chip.label}</span>
                <span className="cube-dashboard__chart-chip-separator">:</span>
                <span className="cube-dashboard__chart-chip-value">{chip.value}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    )
  }

  function renderCombinationControls() {
    return (
      <SectionCard title="Phép phân tích">
        <div className="cube-dashboard__combination-panel">
          <div className="cube-dashboard__combination-group">
            <span className="cube-dashboard__combination-label">Phân cấp</span>
            <div className="cube-dashboard__combination-actions">
              <button
                className={`cube-dashboard__action${combinedOperations.hierarchyMode === 'rollup' ? ' cube-dashboard__action--active' : ''}`}
                onClick={() => handleHierarchyModeChange('rollup')}
                type="button"
              >
                Roll-up
              </button>
              <button
                className={`cube-dashboard__action${combinedOperations.hierarchyMode === 'drilldown' ? ' cube-dashboard__action--active' : ''}`}
                onClick={() => handleHierarchyModeChange('drilldown')}
                type="button"
              >
                Drill-down
              </button>
            </div>
          </div>
          <div className="cube-dashboard__combination-group">
            <span className="cube-dashboard__combination-label">Bộ lọc và góc nhìn</span>
            <div className="cube-dashboard__combination-actions">
              <button
                className={`cube-dashboard__action${combinedOperations.slice ? ' cube-dashboard__action--active' : ''}`}
                onClick={() => handleCombinedToggle('slice')}
                type="button"
              >
                Slice
              </button>
              <button
                className={`cube-dashboard__action${combinedOperations.dice ? ' cube-dashboard__action--active' : ''}`}
                onClick={() => handleCombinedToggle('dice')}
                type="button"
              >
                Dice
              </button>
              <button
                className={`cube-dashboard__action${combinedOperations.pivot ? ' cube-dashboard__action--active' : ''}`}
                onClick={() => handleCombinedToggle('pivot')}
                type="button"
              >
                Pivot
              </button>
            </div>
          </div>
        </div>
      </SectionCard>
    )
  }

  function renderAnalysisPanel() {
    return (
      <aside className="cube-dashboard__sidebar">
        {renderCombinationControls()}
        {renderSliceControls()}
        {renderDiceControls()}
      </aside>
    )
  }

  useEffect(() => {
    if (!metadata) {
      return
    }

    let isMounted = true

    async function loadCharts() {
      const nextResults: Record<string, ChartResult> = {
        trend: { status: 'idle' },
        region: { status: 'idle' },
        customerProduct: { status: 'idle' },
        inventory: { status: 'idle' },
      }

      const requests: Array<Promise<void>> = []

      if (dashboardKind === 'order' && context.timeLevels.length > 0 && context.revenueMeasure && context.quantityMeasure) {
        const currentLevel = context.timeLevels[Math.min(chartState.trend.levelIndex, context.timeLevels.length - 1)]
        nextResults.trend = { status: 'loading' }

        const trendFilters = [
          ...context.timeLevels.slice(0, chartState.trend.levelIndex).map((hierarchy, index) => ({
            hierarchy,
            value: chartState.trend.path[index] ?? '',
            exact: true,
          })),
          ...sliceFilters,
          ...diceFilters,
        ]

        requests.push(
          executeCubeQuery(
            selectedCube,
            buildDashboardQuery({
              cubeName: selectedCube,
              measures: [context.revenueMeasure, context.quantityMeasure],
              rowHierarchies: [currentLevel],
              filters: trendFilters,
            }),
          )
            .then((response) => {
              nextResults.trend = { status: 'trend', data: buildTrendData(response.data.detailRows) }
            })
            .catch((error) => {
              nextResults.trend = { status: 'error', message: error instanceof Error ? error.message : 'Không tải được biểu đồ xu hướng.' }
            }),
        )
      }

      if (dashboardKind === 'order' && context.regionLevels.length > 0 && context.revenueMeasure) {
        const currentLevel = context.regionLevels[Math.min(chartState.region.levelIndex, context.regionLevels.length - 1)]
        nextResults.region = { status: 'loading' }

        const regionFilters = [
          ...context.regionLevels.slice(0, chartState.region.levelIndex).map((hierarchy, index) => ({
            hierarchy,
            value: chartState.region.path[index] ?? '',
            exact: true,
          })),
          ...sliceFilters,
          ...diceFilters,
        ]

        requests.push(
          executeCubeQuery(
            selectedCube,
            buildDashboardQuery({
              cubeName: selectedCube,
              measures: [context.revenueMeasure],
              rowHierarchies: [currentLevel],
              filters: regionFilters,
            }),
          )
            .then((response) => {
              nextResults.region = { status: 'single', data: buildSingleSeries(response.data.detailRows) }
            })
            .catch((error) => {
              nextResults.region = { status: 'error', message: error instanceof Error ? error.message : 'Không tải được biểu đồ khu vực.' }
            }),
        )
      }

      if (dashboardKind === 'order' && context.customerLevels.length > 0 && context.product && context.revenueMeasure) {
        const currentLevel = context.customerLevels[Math.min(chartState.customerProduct.levelIndex, context.customerLevels.length - 1)]
        nextResults.customerProduct = { status: 'loading' }

        const customerFilters: Array<{ hierarchy: CubeMetadataItem; value: string; exact?: boolean }> = context.customerLevels.slice(0, chartState.customerProduct.levelIndex).map((hierarchy, index) => ({
          hierarchy,
          value: chartState.customerProduct.path[index] ?? '',
          exact: true,
        }))

        customerFilters.push(...sliceFilters)
        customerFilters.push(...diceFilters)

        const rowHierarchies = isPivotOperation
          ? [currentLevel, context.product]
          : [context.product, currentLevel]

        requests.push(
          executeCubeQuery(
            selectedCube,
            buildDashboardQuery({
              cubeName: selectedCube,
              measures: [context.revenueMeasure],
              rowHierarchies: rowHierarchies,
              filters: customerFilters,
            }),
          )
            .then((response) => {
              const grouped = buildGroupedSeries(response.data.detailRows)
              nextResults.customerProduct = { status: 'grouped', data: grouped.data, seriesKeys: grouped.seriesKeys }
            })
            .catch((error) => {
              nextResults.customerProduct = { status: 'error', message: error instanceof Error ? error.message : 'Không tải được biểu đồ mặt hàng theo khách hàng.' }
            }),
        )
      }

      if (dashboardKind === 'inventory' && context.regionLevels.length > 0 && context.inventoryMeasure) {
        const currentLevel = context.regionLevels[Math.min(chartState.inventory.levelIndex, context.regionLevels.length - 1)]
        nextResults.inventory = { status: 'loading' }

        const inventoryFilters = [
          ...context.regionLevels.slice(0, chartState.inventory.levelIndex).map((hierarchy, index) => ({
            hierarchy,
            value: chartState.inventory.path[index] ?? '',
            exact: true,
          })),
          ...sliceFilters,
          ...diceFilters,
        ]

        requests.push(
          executeCubeQuery(
            selectedCube,
            buildDashboardQuery({
              cubeName: selectedCube,
              measures: [context.inventoryMeasure],
              rowHierarchies: [currentLevel],
              filters: inventoryFilters,
            }),
          )
            .then((response) => {
              nextResults.inventory = { status: 'single', data: buildSingleSeries(response.data.detailRows) }
            })
            .catch((error) => {
              nextResults.inventory = { status: 'error', message: error instanceof Error ? error.message : 'Không tải được biểu đồ tồn kho.' }
            }),
        )
      }

      await Promise.all(requests)

      if (isMounted) {
        setResults(nextResults)
      }
    }

    void loadCharts()

    return () => {
      isMounted = false
    }
  }, [chartState, context, dashboardKind, diceFilters, isPivotOperation, metadata, selectedCube, sliceFilters])

  function renderActionGroup(chartId: keyof DashboardState, rollUpLabel?: string, isExpanded = false) {
    const canRollUp = (combinedOperations.hierarchyMode === 'rollup' || combinedOperations.hierarchyMode === 'drilldown')
      && (chartId === 'trend' || chartId === 'region' || chartId === 'inventory')
      && Boolean(rollUpLabel)

    return (
      <div className="cube-dashboard__action-group">
        {canRollUp ? (
          <button aria-label={`Quay lại ${rollUpLabel}`} className="cube-dashboard__action cube-dashboard__action--back" onClick={() => handleRollUp(chartId as HierarchicalChartId)} title={`Quay lại ${rollUpLabel}`} type="button">
            Quay lại
          </button>
        ) : null}
        <button className="cube-dashboard__action cube-dashboard__action--secondary" onClick={() => (isExpanded ? setExpandedChart(null) : setExpandedChart(chartId))} type="button">
          {isExpanded ? 'Thu nhỏ' : 'Phóng to'}
        </button>
      </div>
    )
  }

  function renderSliceControls() {
    if (!isSliceOperation || !sliceSelection || sliceDimensions.length === 0) {
      return null
    }

    const selectedDimension = sliceDimensions.find((dimension) => dimension.id === sliceSelection.dimensionId) ?? sliceDimensions[0]
    const selectedHierarchy = selectedDimension?.hierarchies.find((hierarchy) => hierarchy.uniqueName === sliceSelection.hierarchyUniqueName) ?? selectedDimension?.hierarchies[0]
    const values = selectedHierarchy ? (sliceMemberOptions[selectedHierarchy.uniqueName] ?? []) : []
    const datalistId = selectedHierarchy ? `slice-options-${selectedHierarchy.uniqueName.replace(/[^a-zA-Z0-9_-]/g, '-')}` : undefined

    return (
      <SectionCard title="Chọn 1 lát cắt theo chiều">
        <div className="cube-dashboard__slice-grid">
          <div className="cube-dashboard__slice-row">
            <select onChange={(event) => handleSliceDimensionChange(event.target.value)} value={sliceSelection.dimensionId}>
              {sliceDimensions.map((dimension) => (
                <option key={dimension.id} value={dimension.id}>
                  {dimension.label}
                </option>
              ))}
            </select>
            <select onChange={(event) => handleSliceHierarchyChange(event.target.value)} value={sliceSelection.hierarchyUniqueName}>
              {selectedDimension?.hierarchies.map((hierarchy) => (
                <option key={hierarchy.uniqueName} value={hierarchy.uniqueName}>
                  {hierarchy.name}
                </option>
              ))}
            </select>
            <input
              list={datalistId}
              onChange={(event) => handleSliceValueChange(event.target.value)}
              placeholder={selectedHierarchy ? getSliceInputPlaceholder(selectedHierarchy.name) : 'Nhập giá trị lát cắt'}
              value={sliceSelection.value}
            />
            {datalistId ? (
              <datalist id={datalistId}>
                {values.map((value) => (
                  <option key={value} value={value} />
                ))}
              </datalist>
            ) : null}
          </div>
        </div>
      </SectionCard>
    )
  }

  function renderDiceControls() {
    if (!isDiceOperation || diceSelections.length === 0) {
      return null
    }

    const canAddMoreDimensions = diceSelections.length < sliceDimensions.length

    return (
      <SectionCard title="Chọn khối con dữ liệu với Dice">
        <div className="cube-dashboard__dice-grid">
          {diceSelections.map((selection) => {
            const dimension = sliceDimensions.find((item) => item.id === selection.dimensionId)
            const usedDimensionIds = new Set(diceSelections.filter((item) => item.rowId !== selection.rowId).map((item) => item.dimensionId))

            if (!dimension) {
              return null
            }

            const selectedHierarchy = dimension.hierarchies.find((hierarchy) => hierarchy.uniqueName === selection.hierarchyUniqueName) ?? dimension.hierarchies[0]

            return (
              <div className="cube-dashboard__dice-row" key={selection.rowId}>
                <select onChange={(event) => handleDiceDimensionChange(selection.rowId, event.target.value)} value={selection.dimensionId}>
                  {sliceDimensions.map((option) => (
                    <option disabled={usedDimensionIds.has(option.id)} key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <select onChange={(event) => handleDiceHierarchyChange(selection.rowId, event.target.value)} value={selection.hierarchyUniqueName}>
                  {dimension.hierarchies.map((hierarchy) => (
                    <option key={hierarchy.uniqueName} value={hierarchy.uniqueName}>
                      {hierarchy.name}
                    </option>
                  ))}
                </select>
                <input
                  onChange={(event) => handleDiceValuesChange(selection.rowId, event.target.value)}
                  placeholder={getDiceInputPlaceholder(selectedHierarchy?.name ?? dimension.label)}
                  value={selection.rawValue}
                />
                <button className="cube-dashboard__action cube-dashboard__action--danger" onClick={() => handleRemoveDiceSelection(selection.rowId)} type="button">
                  Bỏ chiều
                </button>
              </div>
            )
          })}
          {canAddMoreDimensions ? (
            <button className="cube-dashboard__action cube-dashboard__action--add" onClick={handleAddDiceSelection} type="button">
              Thêm chiều để Dice
            </button>
          ) : null}
        </div>
      </SectionCard>
    )
  }

  function renderTrendSection(isExpanded = false) {
    return (
      <SectionCard>
        {renderChartDescription({
          chartId: 'trend',
          title: 'Xu Hướng Bán Hàng',
          levels: context.timeLevels,
          state: chartState.trend,
          isExpanded,
        })}
        {results.trend?.status === 'trend' ? (
          <div className={`cube-dashboard__canvas cube-dashboard__canvas--large${isExpanded ? ' cube-dashboard__canvas--expanded' : ''}`}>
            <ResponsiveContainer height="100%" width="100%">
              <ComposedChart data={results.trend.data} onClick={(state) => handleDrillDown('trend', String(state?.activeLabel ?? ''), context.timeLevels.length)}>
                <CartesianGrid stroke="rgba(123, 154, 196, 0.18)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#597395', fontSize: 12 }} />
                <YAxis tick={{ fill: '#597395', fontSize: 12 }} yAxisId="left" />
                <YAxis orientation="right" tick={{ fill: '#597395', fontSize: 12 }} yAxisId="right" />
                <Tooltip formatter={formatTooltipValue} />
                <Legend />
                <Bar dataKey="quantity" fill={trendQuantityColor} name="Số lượng bán" radius={[8, 8, 0, 0]} yAxisId="left" />
                <Line dataKey="revenue" dot={{ fill: trendRevenueColor, r: 4 }} name="Doanh thu" stroke={trendRevenueColor} strokeWidth={3} type="monotone" yAxisId="right" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        ) : results.trend?.status === 'error' ? (
          <div className="cube-dashboard__empty">{results.trend.message}</div>
        ) : (
          <div className="cube-dashboard__empty">Đang tải biểu đồ xu hướng...</div>
        )}
      </SectionCard>
    )
  }

  function renderRegionSection(isExpanded = false) {
    return (
      <SectionCard>
        {renderChartDescription({
          chartId: 'region',
          title: 'Doanh Thu Theo Khu Vực',
          levels: context.regionLevels,
          state: chartState.region,
          isExpanded,
        })}
        {results.region?.status === 'single' ? (
          <div className={`cube-dashboard__canvas${isExpanded ? ' cube-dashboard__canvas--expanded' : ''}`}>
            <ResponsiveContainer height="100%" width="100%">
              <BarChart data={[...results.region.data].slice(0, 10)} layout="vertical" onClick={(state) => handleDrillDown('region', String(state?.activeLabel ?? ''), context.regionLevels.length)}>
                <CartesianGrid stroke="rgba(123, 154, 196, 0.18)" horizontal={false} />
                <XAxis tick={{ fill: '#597395', fontSize: 12 }} type="number" />
                <YAxis dataKey="label" tick={{ fill: '#597395', fontSize: 12 }} type="category" width={isExpanded ? 140 : 96} />
                <Tooltip formatter={formatTooltipValue} />
                <Bar dataKey="value" fill={regionChartColor} name="Doanh thu" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : results.region?.status === 'error' ? (
          <div className="cube-dashboard__empty">{results.region.message}</div>
        ) : (
          <div className="cube-dashboard__empty">Đang tải biểu đồ khu vực...</div>
        )}
      </SectionCard>
    )
  }

  function renderCustomerProductSection(isExpanded = false) {
    return (
      <SectionCard>
        {renderChartDescription({
          chartId: 'customerProduct',
          title: isPivotOperation ? 'Pivot Doanh Thu Khách Hàng Và Mặt Hàng' : 'Doanh Thu Mặt Hàng Theo Khách Hàng',
          levels: context.customerLevels,
          state: chartState.customerProduct,
          isExpanded,
        })}
        {results.customerProduct?.status === 'grouped' ? (
          <div className={`cube-dashboard__canvas${isExpanded ? ' cube-dashboard__canvas--expanded' : ''}`}>
            <ResponsiveContainer height="100%" width="100%">
              <BarChart data={results.customerProduct.data}>
                <CartesianGrid stroke="rgba(123, 154, 196, 0.18)" vertical={false} />
                <XAxis dataKey="category" tick={{ fill: '#597395', fontSize: 12 }} />
                <YAxis tick={{ fill: '#597395', fontSize: 12 }} />
                <Tooltip formatter={formatTooltipValue} />
                <Legend />
                {results.customerProduct.seriesKeys.map((seriesKey, index) => (
                  <Bar
                    dataKey={seriesKey}
                    fill={pieColors[index % pieColors.length]}
                    key={seriesKey}
                    name={seriesKey}
                    radius={[6, 6, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : results.customerProduct?.status === 'error' ? (
          <div className="cube-dashboard__empty">{results.customerProduct.message}</div>
        ) : (
          <div className="cube-dashboard__empty">Đang tải biểu đồ mặt hàng theo khách hàng...</div>
        )}
      </SectionCard>
    )
  }

  function renderInventorySection(isExpanded = false) {
    return (
      <SectionCard>
        {renderChartDescription({
          chartId: 'inventory',
          title: 'Cơ Cấu Tồn Kho',
          levels: context.regionLevels,
          state: chartState.inventory,
          isExpanded,
        })}
        {results.inventory?.status === 'single' ? (
          <div className={`cube-dashboard__canvas cube-dashboard__canvas--large${isExpanded ? ' cube-dashboard__canvas--expanded' : ''}`}>
            <ResponsiveContainer height="100%" width="100%">
              <PieChart margin={{ top: 16, right: isExpanded ? 180 : 156, bottom: 16, left: 16 }}>
                <Pie
                  cx="50%"
                  cy="50%"
                  data={results.inventory.data}
                  dataKey="value"
                  innerRadius={0}
                  label={renderInventoryPieLabel}
                  labelLine
                  nameKey="label"
                  onClick={(data) => handleDrillDown('inventory', String(data?.name ?? ''), context.regionLevels.length)}
                  outerRadius={isExpanded ? 150 : 118}
                  paddingAngle={1}
                  stroke="#ffffff"
                  strokeWidth={2}
                >
                  {results.inventory.data.map((item, index) => (
                    <Cell fill={inventoryPieColors[index % inventoryPieColors.length]} key={item.label} />
                  ))}
                </Pie>
                <Tooltip formatter={formatTooltipValue} />
                <Legend
                  align="right"
                  formatter={renderInventoryLegendLabel}
                  iconType="square"
                  layout="vertical"
                  verticalAlign="middle"
                  wrapperStyle={{ paddingLeft: 16 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        ) : results.inventory?.status === 'error' ? (
          <div className="cube-dashboard__empty">{results.inventory.message}</div>
        ) : (
          <div className="cube-dashboard__empty">Đang tải biểu đồ cơ cấu tồn kho...</div>
        )}
      </SectionCard>
    )
  }

  function renderExpandedChart() {
    switch (expandedChart) {
      case 'trend':
        return renderTrendSection(true)
      case 'region':
        return renderRegionSection(true)
      case 'customerProduct':
        return renderCustomerProductSection(true)
      case 'inventory':
        return renderInventorySection(true)
      default:
        return null
    }
  }

  function renderDashboardContent() {
    return (
      <div className="cube-dashboard__content">
        {dashboardKind === 'order' ? (
          <>
            {renderTrendSection()}

            <div className="cube-dashboard__grid cube-dashboard__grid--dual">
              {renderRegionSection()}
              {renderCustomerProductSection()}
            </div>
          </>
        ) : null}

        {dashboardKind === 'inventory' ? (
          renderInventorySection()
        ) : null}
      </div>
    )
  }

  return (
    <>
    <div className="cube-dashboard">
      {panelMode === 'query' ? renderAnalysisPanel() : null}
      {panelMode === 'view' ? renderDashboardContent() : null}
      {panelMode === 'split' ? (
        <div className="cube-dashboard__layout">
          {renderAnalysisPanel()}
          {renderDashboardContent()}
        </div>
      ) : null}
    </div>
    {expandedChart ? (
      <div className="cube-dashboard__overlay" onClick={() => setExpandedChart(null)} role="presentation">
        <div className="cube-dashboard__modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
          {renderExpandedChart()}
        </div>
      </div>
    ) : null}
    </>
  )
}