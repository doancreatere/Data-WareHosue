export type DemoCubeDefinition = {
  name: string
  label: string
  description: string
  demoFocus: string
}

export const demoCubes: DemoCubeDefinition[] = [
  {
    name: 'Fact_Order',
    label: '4D - Thời gian × Địa điểm × Khách hàng × Mặt hàng -> Doanh thu',
    description: '',
    demoFocus: '',
  },
  {
    name: 'Fact_Ton_Kho',
    label: '3D - Cửa hàng × Mặt hàng × Năm -> Tồn kho',
    description: '',
    demoFocus: '',
  },
  {
    name: 'Order_MatHang_KhachHang_Time',
    label: '3D - Thời gian × Mặt hàng × Khách hàng -> Đơn hàng',
    description: '',
    demoFocus: '',
  },
  {
    name: 'Order_Time_DiaDiem_KhachHang',
    label: '3D - Thời gian × Địa điểm × Khách hàng -> Đơn hàng',
    description: '',
    demoFocus: '',
  },
  {
    name: 'KhachHang_DiaDiem',
    label: '2D - Khách hàng × Địa điểm',
    description: '',
    demoFocus: '',
  },
]

export const defaultDemoCube = demoCubes[0].name