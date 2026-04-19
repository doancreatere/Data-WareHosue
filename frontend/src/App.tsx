import { useEffect, useState } from 'react'
import { executeCubeQuery, getCubeList, getCubeMetadata } from './api/olap'
import { CubeDashboard } from './components/CubeDashboard'
import { MdxViewer } from './components/MdxViewer'
import { OlapOperationSelector } from './components/OlapOperationSelector'
import { ResultsTable } from './components/ResultsTable'
import { SectionCard } from './components/SectionCard'
import { Toolbar } from './components/Toolbar'
import { defaultDemoCube, demoCubes } from './data/demoCubes'
import { defaultOlapOperation, olapOperations } from './data/olapOperations'
import { buildMdxQuery } from './lib/mdx'
import type { CubeMetadataDetail, OlapOperationId, ResultsTableData, SelectorField, SelectOption } from './types/olap'
import './App.css'

const requestOptions: SelectOption[] = [
  { label: 'Phân tích động từ cube', value: 'builder' },
  { label: 'Soạn MDX thủ công', value: 'manual' },
]

const manualQueryOptions: SelectOption[] = [
  { label: 'Chọn truy vấn dựng sẵn', value: '' },
  { label: 'Cửa hàng và toàn bộ mặt hàng đang có trong kho', value: 'storeInventoryCatalog' },
  { label: 'Khách hàng theo loại: du lịch, bưu điện, cả hai', value: 'customerTypeSegments' },
  { label: 'Cửa hàng lưu kho một mặt hàng vượt ngưỡng', value: 'storesAboveInventoryThreshold' },
]

const storeInventoryCatalogCube = 'Fact_Ton_Kho'
const customerTypeSegmentsCube = 'Fact_Order'
const storesAboveInventoryThresholdCube = 'Fact_Ton_Kho'

const storeInventoryCatalogQuery = `SELECT
  {[Measures].[So Luong Ton Kho]} ON COLUMNS,
  NON EMPTY CrossJoin(
    FILTER([Dim Cua Hang].[Ma CH].MEMBERS, [Dim Cua Hang].[Ma CH].CURRENTMEMBER.MEMBER_CAPTION <> "All"),
    CrossJoin(
      FILTER([Dim Cua Hang].[Ten TP].MEMBERS, [Dim Cua Hang].[Ten TP].CURRENTMEMBER.MEMBER_CAPTION <> "All"),
      CrossJoin(
        FILTER([Dim Cua Hang].[Bang].MEMBERS, [Dim Cua Hang].[Bang].CURRENTMEMBER.MEMBER_CAPTION <> "All"),
        CrossJoin(
          FILTER([Dim Cua Hang].[SDT].MEMBERS, [Dim Cua Hang].[SDT].CURRENTMEMBER.MEMBER_CAPTION <> "All"),
          CrossJoin(
            FILTER([Dim Mat Hang].[Mo Ta].MEMBERS, [Dim Mat Hang].[Mo Ta].CURRENTMEMBER.MEMBER_CAPTION <> "All"),
            CrossJoin(
              FILTER([Dim Mat Hang].[Kich Co].MEMBERS, [Dim Mat Hang].[Kich Co].CURRENTMEMBER.MEMBER_CAPTION <> "All"),
              CrossJoin(
                FILTER([Dim Mat Hang].[Trong Luong].MEMBERS, [Dim Mat Hang].[Trong Luong].CURRENTMEMBER.MEMBER_CAPTION <> "All"),
                FILTER([Dim Mat Hang].[Gia].MEMBERS, [Dim Mat Hang].[Gia].CURRENTMEMBER.MEMBER_CAPTION <> "All")
              )
            )
          )
        )
      )
    )
  ) ON ROWS
FROM [Fact_Ton_Kho]`

const customerTypeSegmentsQuery = `SELECT
  {[Measures].[Tong Tien], [Measures].[So Luong Dat]} ON COLUMNS,
  NON EMPTY CrossJoin(
    FILTER(
      [Dim Khach Hang].[Loai KH].MEMBERS,
      [Dim Khach Hang].[Loai KH].CURRENTMEMBER.MEMBER_CAPTION <> "All"
      AND (
        [Dim Khach Hang].[Loai KH].CURRENTMEMBER.MEMBER_CAPTION = "Du lich"
        OR [Dim Khach Hang].[Loai KH].CURRENTMEMBER.MEMBER_CAPTION = "Buu dien"
        OR [Dim Khach Hang].[Loai KH].CURRENTMEMBER.MEMBER_CAPTION = "Buu dien-Du lich"
      )
    ),
    FILTER([Dim Khach Hang].[Ten KH].MEMBERS, [Dim Khach Hang].[Ten KH].CURRENTMEMBER.MEMBER_CAPTION <> "All")
  ) ON ROWS
FROM [Fact_Order]`

const storesAboveInventoryThresholdQuery = `SELECT
  {[Measures].[So Luong Ton Kho]} ON COLUMNS,
  NON EMPTY FILTER(
    CrossJoin(
      FILTER([Dim Cua Hang].[Ma CH].MEMBERS, [Dim Cua Hang].[Ma CH].CURRENTMEMBER.MEMBER_CAPTION <> "All"),
      CrossJoin(
        FILTER([Dim Cua Hang].[Ten TP].MEMBERS, [Dim Cua Hang].[Ten TP].CURRENTMEMBER.MEMBER_CAPTION <> "All"),
        CrossJoin(
          FILTER([Dim Cua Hang].[Bang].MEMBERS, [Dim Cua Hang].[Bang].CURRENTMEMBER.MEMBER_CAPTION <> "All"),
          FILTER([Dim Cua Hang].[SDT].MEMBERS, [Dim Cua Hang].[SDT].CURRENTMEMBER.MEMBER_CAPTION <> "All")
        )
      )
    ),
    [Measures].[So Luong Ton Kho] > 100
  ) ON ROWS
FROM
(
  SELECT
    {[Dim Mat Hang].[Mo Ta].&[Black Beans Canned 15 oz]} ON COLUMNS
  FROM [Fact_Ton_Kho]
)`

function getManualQueryTemplate(templateId: string) {
  switch (templateId) {
    case 'storeInventoryCatalog':
      return {
        cubeName: storeInventoryCatalogCube,
        mdx: storeInventoryCatalogQuery,
      }
    case 'customerTypeSegments':
      return {
        cubeName: customerTypeSegmentsCube,
        mdx: customerTypeSegmentsQuery,
      }
    case 'storesAboveInventoryThreshold':
      return {
        cubeName: storesAboveInventoryThresholdCube,
        mdx: storesAboveInventoryThresholdQuery,
      }
    default:
      return null
  }
}

function isTechnicalHierarchyName(name: string) {
  return /(hierarchy|measures|time key|ma tp|ma kh|ma mh|ma ch|phan cap|sdt|gia|trong luong|mo ta)/i.test(name)
}

function getPresentationHierarchies(metadata: CubeMetadataDetail) {
  return metadata.hierarchies.filter((item) => !isTechnicalHierarchyName(item.name))
}

function getDefaultDimensionSelections(metadata: CubeMetadataDetail) {
  const preferredHierarchies = getPresentationHierarchies(metadata)
  const usedDimensions = new Set<string>()
  const uniqueSelections = preferredHierarchies.filter((item) => {
    const dimensionKey = item.dimensionUniqueName ?? item.uniqueName
    if (usedDimensions.has(dimensionKey)) {
      return false
    }

    usedDimensions.add(dimensionKey)
    return true
  })

  return Array.from({ length: 3 }, (_, index) => uniqueSelections[index]?.uniqueName ?? '')
}

function normalizeResults(columns: string[], rows: ResultsTableData['rows']): ResultsTableData {
  if (columns.length > 0) {
    return { columns, rows }
  }

  if (rows.length === 0) {
    return { columns: ['Kết quả'], rows: [] }
  }

  const fallbackColumns = rows[0].map((_, index) => `Cột ${index + 1}`)
  return { columns: fallbackColumns, rows }
}

function getDemoCubeOptions(availableCubes: string[]) {
  const availableSet = new Set(availableCubes)

  return demoCubes.map((cube) => ({
    label: availableSet.has(cube.name) ? cube.label : `${cube.label} (chua kha dung)`,
    value: cube.name,
    disabled: !availableSet.has(cube.name),
  }))
}

function getCubeDisplayName(cubeName: string, cubeOptions: SelectOption[]) {
  const matchedOption = cubeOptions.find((option) => option.value === cubeName)

  if (!matchedOption) {
    return cubeName
  }

  return matchedOption.label.replace(/\s+\(chua kha dung\)$/i, '')
}

export default function App() {
  const [cubeOptions, setCubeOptions] = useState<SelectOption[]>([])
  const [selectedCube, setSelectedCube] = useState('')
  const [requestMode, setRequestMode] = useState('builder')
  const [selectedManualQuery, setSelectedManualQuery] = useState('storeInventoryCatalog')
  const [selectedOperation, setSelectedOperation] = useState<OlapOperationId>(defaultOlapOperation)
  const [metadata, setMetadata] = useState<CubeMetadataDetail | null>(null)
  const [selectedDimensions, setSelectedDimensions] = useState<string[]>(['', '', ''])
  const [selectedMeasure, setSelectedMeasure] = useState('')
  const [filters, setFilters] = useState<string[]>(['', '', ''])
  const [mdx, setMdx] = useState('-- Đang kết nối backend...')
  const [results, setResults] = useState<ResultsTableData>({ columns: ['Kết quả'], rows: [] })
  const [statusText, setStatusText] = useState('Đang tải danh sách cube từ backend...')
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoadingMetadata, setIsLoadingMetadata] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isTableVisible, setIsTableVisible] = useState(false)
  const [isTableWorkspaceOpen, setIsTableWorkspaceOpen] = useState(false)
  const [isMdxViewerOpen, setIsMdxViewerOpen] = useState(true)
  const selectedCubeDisplayName = getCubeDisplayName(selectedCube, cubeOptions)

  useEffect(() => {
    let isMounted = true

    async function loadCubes() {
      try {
        setErrorMessage('')
        const response = await getCubeList()
        if (!isMounted) {
          return
        }

        const nextCubeOptions = getDemoCubeOptions(response.cubes)
        setCubeOptions(nextCubeOptions)

        const availableCubeOptions = nextCubeOptions.filter((cube) => !cube.disabled)
        const unavailableCount = nextCubeOptions.length - availableCubeOptions.length

        if (availableCubeOptions.length > 0) {
          const preferredCube = availableCubeOptions.find((cube) => cube.value === defaultDemoCube)
          setSelectedCube(preferredCube?.value ?? availableCubeOptions[0].value)
          setStatusText(
            unavailableCount > 0
              ? `Đã kết nối backend. Có ${availableCubeOptions.length} cube demo khả dụng và ${unavailableCount} cube đang chưa truy cập được.`
              : `Đã kết nối backend. Đang dùng ${availableCubeOptions.length} cube phù hợp nhất cho demo.`,
          )
        } else {
          setStatusText('Backend phản hồi thành công nhưng chưa thấy các cube demo đã chọn.')
        }
      } catch (error) {
        if (!isMounted) {
          return
        }

        const message = error instanceof Error ? error.message : 'Không thể nạp danh sách cube.'
        setErrorMessage(message)
        setStatusText('Kết nối backend thất bại.')
      }
    }

    void loadCubes()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    if (!selectedCube) {
      setMetadata(null)
      return
    }

    let isMounted = true

    async function loadMetadata() {
      try {
        setIsLoadingMetadata(true)
        setErrorMessage('')
        setResults({ columns: ['Kết quả'], rows: [] })
        setStatusText(`Đang nạp metadata cho cube ${selectedCubeDisplayName}...`)

        const response = await getCubeMetadata(selectedCube)
        if (!isMounted) {
          return
        }

        const nextMetadata = response.metadata
        const nextSelectedDimensions = getDefaultDimensionSelections(nextMetadata)
        const nextSelectedMeasure = nextMetadata.measures[0]?.uniqueName ?? ''

        setMetadata(nextMetadata)
        setSelectedDimensions(nextSelectedDimensions)
        setSelectedMeasure(nextSelectedMeasure)
        setFilters(['', '', ''])
        setIsTableVisible(false)
        setStatusText(`Đã nạp metadata cho cube ${selectedCubeDisplayName}.`)
      } catch (error) {
        if (!isMounted) {
          return
        }

        const message = error instanceof Error ? error.message : `Không thể nạp metadata cho cube ${selectedCubeDisplayName}.`
        setErrorMessage(message)
        setStatusText(`Nạp metadata cho cube ${selectedCubeDisplayName} thất bại.`)
      } finally {
        if (isMounted) {
          setIsLoadingMetadata(false)
        }
      }
    }

    void loadMetadata()

    return () => {
      isMounted = false
    }
  }, [selectedCube])

  useEffect(() => {
    if (requestMode !== 'builder') {
      return
    }

    const presentationHierarchies = metadata ? getPresentationHierarchies(metadata) : []

    const selectedHierarchies = selectedDimensions
      .map((uniqueName, index) => {
        const hierarchy = presentationHierarchies.find((item) => item.uniqueName === uniqueName)
        if (!hierarchy) {
          return null
        }

        return {
          hierarchy,
          filterValue: filters[index] ?? '',
        }
      })
      .filter((item): item is { hierarchy: NonNullable<typeof item>['hierarchy']; filterValue: string } => item !== null)

    setMdx(
      buildMdxQuery({
        cubeName: selectedCube,
        measureUniqueName: selectedMeasure,
        operation: selectedOperation,
        selectedHierarchies,
      }),
    )
  }, [filters, metadata, requestMode, selectedCube, selectedDimensions, selectedMeasure, selectedOperation])

  const toolbarFields: SelectorField[] = [
    {
      id: 'request',
      label: 'Chế độ truy vấn:',
      value: requestMode,
      options: requestOptions,
      disabled: false,
    },
    ...(requestMode === 'manual'
      ? [{
          id: 'manualQuery',
          label: 'Truy vấn dựng sẵn:',
          value: selectedManualQuery,
          options: manualQueryOptions,
          disabled: false,
        }]
      : []),
  ]

  function handleToolbarChange(fieldId: string, value: string) {
    setErrorMessage('')

    if (fieldId === 'request') {
      if (value === 'manual') {
        const template = getManualQueryTemplate(selectedManualQuery)

        if (template) {
          setSelectedCube(template.cubeName)
          setMdx(template.mdx)
          setIsTableVisible(false)
        }
      }

      setRequestMode(value)
      return
    }

    if (fieldId === 'manualQuery') {
      setSelectedManualQuery(value)
      setIsTableVisible(false)

      const template = getManualQueryTemplate(value)
      if (template) {
        setSelectedCube(template.cubeName)
        setMdx(template.mdx)
      }
    }
  }

  function handleCubeChange(value: string) {
    setErrorMessage('')
    setSelectedCube(value)
  }

  async function handleSubmit() {
    if (!selectedCube || !mdx.trim() || mdx.startsWith('--')) {
      return
    }

    try {
      setIsSubmitting(true)
      setErrorMessage('')
      setStatusText(`Đang chạy truy vấn trên cube ${selectedCubeDisplayName}...`)

      const response = await executeCubeQuery(selectedCube, mdx)
      const normalizedResults = normalizeResults(response.data.detailColumns, response.data.detailRows)

      setResults(normalizedResults)
      setIsTableVisible(true)
      setStatusText(
        normalizedResults.rows.length > 0
          ? `Đã truy vấn thành công ${normalizedResults.rows.length} dòng từ cube ${selectedCubeDisplayName}.`
          : `Truy vấn thành công nhưng không có dòng dữ liệu cho cube ${selectedCubeDisplayName}.`,
      )
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Truy vấn backend thất bại.'
      setErrorMessage(message)
      setStatusText(`Truy vấn cube ${selectedCubeDisplayName} thất bại.`)
      setResults({ columns: ['Kết quả'], rows: [] })
    } finally {
      setIsSubmitting(false)
    }
  }

  const statusClassName = `hero-bar__status${errorMessage ? ' hero-bar__status--error' : isSubmitting || isLoadingMetadata ? ' hero-bar__status--busy' : ''}`
  const dotClassName = `status-dot${errorMessage ? ' status-dot--error' : isSubmitting || isLoadingMetadata ? ' status-dot--busy' : ''}`

  return (
    <main className="page-shell">
      <div className="app-chrome">
        <header className="hero-bar">
          <div className={statusClassName}>
            <span className={dotClassName} />
            <span>{errorMessage || statusText}</span>
          </div>
        </header>

        <SectionCard compact>
          <div className="cube-switcher">
            <label className="field-block cube-switcher__field">
              <span className="field-block__label">Danh sách cube</span>
              <select disabled={cubeOptions.length === 0} onChange={(event) => handleCubeChange(event.target.value)} value={selectedCube}>
                {cubeOptions.map((option) => (
                  <option disabled={option.disabled} key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              className={`cube-switcher__toggle${isTableWorkspaceOpen ? ' cube-switcher__toggle--active' : ''}`}
              onClick={() => setIsTableWorkspaceOpen((current) => !current)}
              type="button"
            >
              {isTableWorkspaceOpen ? 'Đóng tra cứu bảng, quay về biểu đồ' : 'Mở tra cứu bảng'}
            </button>
          </div>
        </SectionCard>

        {isTableWorkspaceOpen ? (
          <>
            <Toolbar
              fields={toolbarFields}
              isSubmitDisabled={!selectedCube || !mdx.trim() || mdx.startsWith('--')}
              isSubmitting={isSubmitting}
              onFieldChange={handleToolbarChange}
              onSubmit={() => {
                void handleSubmit()
              }}
            />
            {requestMode === 'builder' ? (
              <CubeDashboard metadata={metadata} operation={selectedOperation} panelMode="query" selectedCube={selectedCube} />
            ) : (
              <MdxViewer
                isOpen={isMdxViewerOpen}
                mdx={mdx}
                onChange={setMdx}
                onToggle={() => setIsMdxViewerOpen((current) => !current)}
                readOnly={false}
              />
            )}
            {isTableVisible ? (
              <>
                <div className="table-toggle-row">
                  <button className="table-toggle-row__button" onClick={() => setIsTableVisible(false)} type="button">
                    Ẩn bảng dữ liệu
                  </button>
                </div>
                <ResultsTable columns={results.columns} emptyMessage="Chưa có dữ liệu truy vấn." rows={results.rows} />
              </>
            ) : null}
          </>
        ) : (
          <>
            <OlapOperationSelector
              onSelect={setSelectedOperation}
              operations={olapOperations}
              selectedOperation={selectedOperation}
            />
            <CubeDashboard metadata={metadata} operation={selectedOperation} panelMode="split" selectedCube={selectedCube} />
          </>
        )}
      </div>
    </main>
  )
}
