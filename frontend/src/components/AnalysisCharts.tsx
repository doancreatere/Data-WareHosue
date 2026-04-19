import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { buildChartSummary } from '../lib/chartData'
import type { ResultsTableData } from '../types/olap'
import { SectionCard } from './SectionCard'
import './AnalysisCharts.css'

type AnalysisChartsProps = ResultsTableData & {
  title?: string
}

const chartColors = ['#4d8fe8', '#6aa7f0', '#87bbf5', '#9bc6ef', '#7fa0d9', '#b8cee9']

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

export function AnalysisCharts({ columns, rows, title = 'Biểu đồ phân tích' }: AnalysisChartsProps) {
  const summary = buildChartSummary({ columns, rows })

  return (
    <SectionCard title={title}>
      {summary ? (
        <div className="analysis-charts">
          <div className="analysis-charts__summary-grid">
            <article className="analysis-charts__metric-card">
              <span className="analysis-charts__metric-label">Tổng {summary.valueLabel}</span>
              <strong>{formatNumber(summary.totalValue)}</strong>
            </article>
            <article className="analysis-charts__metric-card">
              <span className="analysis-charts__metric-label">Trung bình mỗi dòng</span>
              <strong>{formatNumber(summary.averageValue)}</strong>
            </article>
            <article className="analysis-charts__metric-card">
              <span className="analysis-charts__metric-label">Điểm cao nhất</span>
              <strong>{formatNumber(summary.peakValue)}</strong>
              <small>{summary.peakLabel}</small>
            </article>
          </div>

          <div className="analysis-charts__grid">
            <article className="analysis-charts__panel analysis-charts__panel--wide">
              <div className="analysis-charts__panel-header">
                <h3>Biểu đồ cột</h3>
                <span>{summary.categoryLabel}</span>
              </div>
              <div className="analysis-charts__canvas">
                <ResponsiveContainer height="100%" width="100%">
                  <BarChart data={summary.chartData.slice(0, 12)}>
                    <CartesianGrid stroke="rgba(123, 154, 196, 0.18)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#597395', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#597395', fontSize: 12 }} />
                    <Tooltip formatter={formatTooltipValue} />
                    <Legend />
                    <Bar dataKey="value" fill="#4d8fe8" name={summary.valueLabel} radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>

            <article className="analysis-charts__panel">
              <div className="analysis-charts__panel-header">
                <h3>{summary.isChronological ? 'Biểu đồ xu hướng' : 'Biểu đồ đường'}</h3>
                <span>{summary.valueLabel}</span>
              </div>
              <div className="analysis-charts__canvas">
                <ResponsiveContainer height="100%" width="100%">
                  <LineChart data={summary.chartData.slice(0, 12)}>
                    <CartesianGrid stroke="rgba(123, 154, 196, 0.18)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#597395', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#597395', fontSize: 12 }} />
                    <Tooltip formatter={formatTooltipValue} />
                    <Line dataKey="value" dot={{ fill: '#4d8fe8', r: 4 }} name={summary.valueLabel} stroke="#4d8fe8" strokeWidth={3} type="monotone" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </article>

            <article className="analysis-charts__panel">
              <div className="analysis-charts__panel-header">
                <h3>Biểu đồ cơ cấu</h3>
                <span>Top nhóm đóng góp</span>
              </div>
              <div className="analysis-charts__canvas">
                <ResponsiveContainer height="100%" width="100%">
                  <PieChart>
                    <Pie
                      cx="50%"
                      cy="50%"
                      data={summary.pieData}
                      dataKey="value"
                      innerRadius={58}
                      outerRadius={90}
                      nameKey="label"
                      paddingAngle={3}
                    >
                      {summary.pieData.map((entry, index) => (
                        <Cell fill={chartColors[index % chartColors.length]} key={entry.label} />
                      ))}
                    </Pie>
                    <Tooltip formatter={formatTooltipValue} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </article>
          </div>
        </div>
      ) : (
        <div className="analysis-charts__empty">Chưa đủ dữ liệu số để dựng biểu đồ. Hãy chạy truy vấn có ít nhất một cột chiều và một cột measure.</div>
      )}
    </SectionCard>
  )
}