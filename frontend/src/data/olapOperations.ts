import type { OlapOperationId } from '../types/olap'

export type OlapOperationDefinition = {
  id: OlapOperationId
  title: string
  summary: string
  description: string
  dimensionTitle: string
  filterTitle: string
  dimensionLabels: string[]
  filterLabels: string[]
}

export const olapOperations: OlapOperationDefinition[] = [
  {
    id: 'rollup',
    title: 'Roll-up',
    summary: 'Tổng hợp lên mức cao hơn',
    description: 'Phù hợp khi cần xem dữ liệu ở mức tổng hợp như Năm, Bang hoặc Loại khách hàng.',
    dimensionTitle: '3.Cấu hình Roll-up:',
    filterTitle: 'Bộ lọc Roll-up:',
    dimensionLabels: ['Chiều tổng hợp chính', 'Chiều so sánh phụ', 'Measure'],
    filterLabels: ['Giới hạn cho chiều tổng hợp', 'Giới hạn cho chiều phụ'],
  },
  {
    id: 'drilldown',
    title: 'Drill-down',
    summary: 'Đi sâu xuống mức chi tiết hơn',
    description: 'Dùng để đi từ mức tổng hợp xuống mức chi tiết hơn như Năm -> Quý -> Tháng hoặc nhóm khách hàng -> khách hàng.',
    dimensionTitle: '3. Cấu hình Drill-down:',
    filterTitle: 'Bộ lọc Drill-down:',
    dimensionLabels: ['Chiều cấp 1', 'Chiều cấp 2', 'Chiều cấp 3', 'Measure'],
    filterLabels: ['Lọc cấp 1', 'Lọc cấp 2', 'Lọc cấp 3'],
  },
  {
    id: 'slice',
    title: 'Slice',
    summary: 'Cắt dữ liệu theo một điều kiện',
    description: 'Dùng khi muốn lấy một lát cắt dữ liệu, ví dụ chỉ xem một loại khách hàng hoặc một năm cụ thể.',
    dimensionTitle: '3. Cấu hình Slice:',
    filterTitle: 'Giá trị Slice:',
    dimensionLabels: ['Chiều hiển thị', 'Chiều dùng để cắt', 'Measure'],
    filterLabels: ['Giá trị chiều hiển thị', 'Giá trị dùng để cắt'],
  },
  {
    id: 'dice',
    title: 'Dice',
    summary: 'Lọc đa chiều nhiều điều kiện',
    description: 'Dùng khi cần khoanh vùng dữ liệu theo nhiều chiều cùng lúc, ví dụ vừa theo thời gian, vừa theo địa điểm, vừa theo khách hàng.',
    dimensionTitle: '3. Cấu hình Dice:',
    filterTitle: 'Điều kiện Dice:',
    dimensionLabels: ['Chiều hiển thị 1', 'Chiều hiển thị 2', 'Chiều điều kiện', 'Measure'],
    filterLabels: ['Điều kiện chiều 1', 'Điều kiện chiều 2', 'Điều kiện chiều 3'],
  },
  {
    id: 'pivot',
    title: 'Pivot',
    summary: 'Đảo góc nhìn phân tích',
    description: 'Dùng để đổi thứ tự ưu tiên hiển thị giữa các chiều, giúp nhìn cùng dữ liệu theo góc khác mà không đổi measure.',
    dimensionTitle: '3. Cấu hình Pivot:',
    filterTitle: 'Bộ lọc Pivot:',
    dimensionLabels: ['Trục hàng', 'Trục đảo chiều', 'Chiều phụ', 'Measure'],
    filterLabels: ['Lọc trục hàng', 'Lọc trục đảo chiều', 'Lọc chiều phụ'],
  },
]

export const defaultOlapOperation: OlapOperationId = 'rollup'