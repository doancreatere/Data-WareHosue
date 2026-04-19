export type SelectOption = {
  label: string
  value: string
  disabled?: boolean
}

export type SelectorField = {
  id: string
  label: string
  value: string
  options: SelectOption[]
  disabled?: boolean
}

export type FilterField = {
  id: string
  label: string
  placeholder: string
  value: string
  disabled?: boolean
}

export type TableCellValue = string | number | null

export type ResultsTableData = {
  columns: string[]
  rows: TableCellValue[][]
}

export type CubeMetadataItem = {
  uniqueName: string
  name: string
  dimensionUniqueName?: string | null
}

export type CubeMetadataDetail = {
  cubeName: string
  hierarchies: CubeMetadataItem[]
  measures: CubeMetadataItem[]
}

export type CubeListResponse = {
  success: boolean
  cubes: string[]
}

export type CubeMetadataResponse = {
  success: boolean
  metadata: CubeMetadataDetail
}

export type CubeQueryData = {
  detailColumns: string[]
  detailRows: TableCellValue[][]
}

export type CubeQueryResponse = {
  success: boolean
  cubeName: string
  data: CubeQueryData
}

export type OlapOperationId = 'rollup' | 'drilldown' | 'slice' | 'dice' | 'pivot'