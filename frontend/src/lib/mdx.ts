import type { CubeMetadataItem, OlapOperationId } from '../types/olap'

type HierarchySelection = {
  hierarchy: CubeMetadataItem
  filterValue: string
}

type BuildMdxOptions = {
  cubeName: string
  measureUniqueName: string
  operation: OlapOperationId
  selectedHierarchies: HierarchySelection[]
}

function escapeMdxText(value: string) {
  return value.replace(/"/g, '""')
}

function buildBaseSet(uniqueName: string) {
  return `FILTER(${uniqueName}.MEMBERS, ${uniqueName}.CURRENTMEMBER.MEMBER_CAPTION <> "All")`
}

function buildFilterExpression(uniqueName: string, rawFilter: string) {
  const values = rawFilter
    .split(';')
    .map((item) => item.trim())
    .filter(Boolean)

  const baseSet = buildBaseSet(uniqueName)

  if (values.length === 0) {
    return baseSet
  }

  const conditions = values.map(
    (value) => `InStr(1, ${uniqueName}.CURRENTMEMBER.MEMBER_CAPTION, "${escapeMdxText(value)}") > 0`,
  )

  return `FILTER(${baseSet}, ${conditions.join(' OR ')})`
}

function buildRowAxis(selections: HierarchySelection[]) {
  const sets = selections.map(({ hierarchy, filterValue }) => buildFilterExpression(hierarchy.uniqueName, filterValue))

  if (sets.length === 0) {
    return ''
  }

  if (sets.length === 1) {
    return sets[0]
  }

  return sets.slice(1).reduce((left, right) => `CrossJoin(${left}, ${right})`, sets[0])
}

function buildSubcubeExpression(cubeName: string, selections: HierarchySelection[]) {
  return selections.reduce((currentCube, selection) => {
    if (!selection.filterValue.trim()) {
      return currentCube
    }

    return `(SELECT ${buildFilterExpression(selection.hierarchy.uniqueName, selection.filterValue)} ON COLUMNS FROM ${currentCube})`
  }, `[${cubeName}]`)
}

function getOperationSelections(operation: OlapOperationId, selections: HierarchySelection[]) {
  switch (operation) {
    case 'rollup':
      return {
        rowSelections: selections.slice(0, 2),
        slicerSelections: [] as HierarchySelection[],
      }
    case 'drilldown':
      return {
        rowSelections: selections.slice(0, 3),
        slicerSelections: [] as HierarchySelection[],
      }
    case 'slice':
      return {
        rowSelections: selections.slice(0, 1),
        slicerSelections: selections.slice(1, 2),
      }
    case 'dice':
      return {
        rowSelections: selections.slice(0, 2),
        slicerSelections: selections.slice(2),
      }
    case 'pivot':
      return {
        rowSelections: [selections[1], selections[0], selections[2]].filter((item): item is HierarchySelection => Boolean(item)),
        slicerSelections: [],
      }
    default:
      return {
        rowSelections: selections,
        slicerSelections: [] as HierarchySelection[],
      }
  }
}

export function buildMdxQuery({ cubeName, measureUniqueName, operation, selectedHierarchies }: BuildMdxOptions) {
  if (!cubeName || !measureUniqueName) {
    return '-- Chọn cube và measure để tạo truy vấn MDX.'
  }

  const { rowSelections, slicerSelections } = getOperationSelections(operation, selectedHierarchies)
  const rowAxis = buildRowAxis(rowSelections)
  const subcube = buildSubcubeExpression(cubeName, slicerSelections)

  if (!rowAxis) {
    return `SELECT\n  {${measureUniqueName}} ON COLUMNS\nFROM ${subcube}`
  }

  return `SELECT\n  {${measureUniqueName}} ON COLUMNS,\n  NON EMPTY ${rowAxis} ON ROWS\nFROM ${subcube}`
}