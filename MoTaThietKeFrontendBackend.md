1. Tổng quan hệ thống

Hệ thống được xây dựng nhằm phục vụ việc tra cứu, phân tích và trực quan hóa dữ liệu từ các cube trên OLAP Server. Toàn bộ hệ thống được chia thành 2 phần chính gồm Backend và Frontend.

- Backend chịu trách nhiệm kết nối tới OLAP Server, thực hiện truy vấn dữ liệu bằng câu lệnh MDX, xử lý dữ liệu phân tích và cung cấp dữ liệu qua Web API.
- Frontend chịu trách nhiệm hiển thị giao diện, biểu đồ, bảng dữ liệu và các bộ lọc để người dùng tương tác và khai thác dữ liệu.

Mô hình hoạt động tổng quát:

- Người dùng thao tác trên giao diện web.
- Frontend gửi yêu cầu đến Backend thông qua HTTP API.
- Backend thực hiện truy vấn dữ liệu từ SSAS/OLAP Server.
- Dữ liệu sau khi xử lý được trả về Frontend.
- Frontend hiển thị dữ liệu dưới dạng biểu đồ, bảng hoặc kết quả phân tích.

2. Thiết kế Backend

2.1. Tổng quan Backend

Hệ thống Backend sử dụng ngôn ngữ C# để truy vấn dữ liệu từ các cube trong OLAP Server thông qua các câu lệnh MDX (MultiDimensional eXpressions), từ đó cung cấp dữ liệu phân tích cho Frontend hoặc các hệ thống báo cáo.

- Ngôn ngữ lập trình: C#
- Framework: ASP.NET Core Web API
- Thư viện truy vấn SSAS: Microsoft.AnalysisServices.AdomdClient
- Kiến trúc triển khai: Controller - Service - Repository
- Chức năng chính:
  - Truy vấn dữ liệu từ các cube OLAP.
  - Lấy metadata của cube như danh sách cube, hierarchy, level, measure.
  - Trả dữ liệu phân tích theo từng nghiệp vụ bán hàng, tồn kho, dashboard.
  - Hỗ trợ truy vấn động cho màn hình Browser OLAP.

2.2. Cấu trúc Backend

Backend được tổ chức theo các lớp chính như sau:

- Controllers:
  - DashboardController: cung cấp API tổng quan dashboard.
  - SalesController: cung cấp API liên quan đến phân tích bán hàng.
  - InventoryController: cung cấp API liên quan đến phân tích tồn kho.
  - CubeController: cung cấp API truy vấn động cube và metadata OLAP.
- Services:
  - DashboardService
  - SalesService
  - InventoryService
  - CubeService
- Repositories:
  - CubeOlapRepository: thực hiện truy vấn dữ liệu từ cube OLAP.
- Models / DTOs:
  - Chứa các model lọc dữ liệu, DTO trả về cho frontend.

2.3. Cấu hình hệ thống Backend

Backend sử dụng ASP.NET Core Web API với một số cấu hình chính:

- Cấu hình CORS để cho phép Frontend truy cập API.
- Đăng ký Dependency Injection cho các Service và Repository.
- Sử dụng Swagger trong môi trường Development để kiểm thử API.
- Tổ chức endpoint theo từng nhóm nghiệp vụ.

2.4. Kết nối và truy vấn dữ liệu OLAP

Backend kết nối tới OLAP Server thông qua thư viện ADOMD.NET.

- Sử dụng AdomdConnection để mở kết nối tới SSAS.
- Sử dụng câu lệnh MDX để truy vấn dữ liệu từ cube.
- Kết quả truy vấn được xử lý thành các trục dữ liệu (axes), cellset và các danh sách giá trị cần thiết cho frontend.

Một số chức năng chính của tầng truy vấn:

- Lấy danh sách cube đang có trong OLAP Server.
- Lấy metadata của cube:
  - tên cube
  - danh sách hierarchy
  - danh sách level
  - danh sách measure
- Truy vấn dữ liệu động theo câu lệnh MDX.
- Truy vấn dữ liệu tổng hợp phục vụ dashboard và các trang nghiệp vụ.

2.5. Cấu trúc API Backend

Backend cung cấp các API để:

- Truy vấn dữ liệu phân tích theo chiều (dimension) và điều kiện lọc (filter).
- Lấy danh sách các thành phần OLAP để phục vụ dropdown, filter và browser.
- Truy vấn dữ liệu động từ cube để phục vụ tra cứu nâng cao.

Một số nhóm API chính:

- Nhóm Dashboard:
  - API lấy số liệu tổng quan.
  - API drilldown theo năm, quý, tháng.
  - API top cửa hàng.
- Nhóm Sales:
  - API xu hướng doanh thu.
  - API top sản phẩm.
  - API top khách hàng.
  - API doanh thu theo khu vực.
  - API location options phục vụ filter thành phố, bang.
- Nhóm Inventory:
  - API tồn kho theo cửa hàng.
  - API top sản phẩm tồn kho.
  - API xu hướng tồn kho.
  - API tồn kho theo khu vực.
- Nhóm Cube:
  - GET /api/cube/list: lấy danh sách cube.
  - GET /api/cube/metadata?cubeName=...: lấy metadata của cube.
  - POST /api/cube/query?cubeName=...: truy vấn dữ liệu động bằng MDX.

2.6. API lấy danh sách các giá trị của Dimension

Backend hỗ trợ lấy danh sách các giá trị dimension để phục vụ cho các bộ lọc trên Frontend.

- Phương thức: GET
- Ví dụ:
  - /api/dashboard/filter-options
  - /api/sales/location-options
  - /api/sales/{tên hàm nghiệp vụ}
  - /api/inventory/{tên hàm nghiệp vụ}
- Kết quả trả về:
  - danh sách năm
  - danh sách thành phố / bang
  - danh sách khách hàng
  - danh sách sản phẩm
  - các giá trị dimension cần thiết cho filter

2.7. Ưu điểm thiết kế Backend

- Tách biệt rõ giữa tầng API, tầng xử lý nghiệp vụ và tầng truy vấn dữ liệu.
- Dễ mở rộng thêm API mới theo từng nghiệp vụ.
- Hỗ trợ truy vấn dữ liệu động trên cube thông qua MDX.
- Có thể tái sử dụng chung dữ liệu OLAP cho dashboard, browser và báo cáo.

3. Thiết kế Frontend

3.1. Tổng quan Frontend

Frontend được xây dựng để trực quan hóa dữ liệu phân tích từ hệ thống OLAP, đồng thời hỗ trợ người dùng tra cứu dữ liệu theo nhiều chiều khác nhau.

- Thư viện giao diện: React.js
- Ngôn ngữ phát triển: TypeScript
- Công cụ build: Vite
- Điều hướng trang: React Router DOM
- Thư viện biểu đồ: Recharts

Frontend có nhiệm vụ:

- Gửi yêu cầu tới Backend thông qua các API.
- Hiển thị biểu đồ phân tích.
- Hiển thị bảng dữ liệu tra cứu.
- Cung cấp các bộ lọc để người dùng chọn điều kiện phân tích.
- Hiển thị kết quả truy vấn OLAP dạng trực quan và dễ theo dõi.

3.2. Cấu trúc Frontend

Frontend được tổ chức theo các thành phần chính:

- App.tsx:
  - cấu hình router toàn hệ thống.
  - điều hướng tới các trang nghiệp vụ.
- pages:
  - FactOrderPage.tsx: trang phân tích bán hàng.
  - FactTonKhoPage.tsx: trang phân tích tồn kho.
  - OlapBrowserDemoPage.tsx: trang tra cứu động dữ liệu OLAP.
- services:
  - api.ts: định nghĩa các hàm gọi API Backend.
- App.css và các file CSS:
  - định nghĩa giao diện dùng chung cho toàn hệ thống.

3.3. Tổng quan giao diện

Giao diện hệ thống gồm các khu vực chính:

- Thanh điều hướng phía trên:
  - Fact Order
  - Fact Ton Kho
  - Browser OLAP
- Khu vực nội dung chính:
  - hiển thị dashboard, biểu đồ hoặc bảng tùy theo từng trang.
- Khu vực bộ lọc dữ liệu:
  - cho phép người dùng nhập hoặc chọn điều kiện lọc.

3.4. Chi tiết giao diện

a. Trang phân tích bán hàng

Trang Fact Order dùng để hiển thị dữ liệu bán hàng dưới dạng trực quan.

- Các chỉ số tổng quan:
  - tổng doanh thu
  - tổng số đơn hàng
  - tổng khách hàng
  - tổng sản phẩm
- Biểu đồ đường thể hiện doanh thu và số lượng bán theo thời gian.
- Biểu đồ theo khu vực hoặc theo khách hàng / sản phẩm.
- Bộ lọc:
  - năm
  - quý
  - tháng
  - bang / tỉnh
  - thành phố
  - top N

b. Trang phân tích tồn kho

Trang Fact Ton Kho dùng để hiển thị dữ liệu tồn kho.

- Biểu đồ cột hoặc biểu đồ đường thể hiện số lượng tồn theo thời gian.
- Bảng hoặc biểu đồ top sản phẩm tồn kho.
- Bảng hoặc biểu đồ tồn kho theo địa điểm.
- Bộ lọc theo thời gian và phạm vi phân tích.

c. Trang Browser OLAP

Trang Browser OLAP dùng để tra cứu dữ liệu trực tiếp từ cube.

- Chọn cube cần truy vấn.
- Chọn các phân cấp OLAP để hiển thị trên bảng.
- Chọn measure cần phân tích.
- Nhập các điều kiện lọc dữ liệu như:
  - năm
  - quý
  - tháng
  - thành phố
  - loại khách hàng
  - mô tả sản phẩm
  - top N
- Hệ thống sinh câu lệnh MDX tương ứng.
- Kết quả được hiển thị dưới dạng bảng dữ liệu.

3.5. Biểu đồ và trực quan hóa dữ liệu

Frontend sử dụng thư viện Recharts để hiển thị các biểu đồ phục vụ phân tích.

- Biểu đồ đường:
  - thể hiện doanh thu hoặc số lượng theo thời gian.
- Biểu đồ cột:
  - thể hiện tồn kho, top sản phẩm, top địa điểm.
- Bảng dữ liệu:
  - thể hiện dữ liệu phân tích chi tiết theo các chiều đã chọn.

3.6. Cơ chế gọi API từ Frontend

Frontend sử dụng file api.ts để tập trung toàn bộ logic gọi API.

- Mỗi nhóm API được đóng gói thành hàm riêng.
- Hệ thống hỗ trợ truyền filter qua query string.
- Kết quả trả về được ánh xạ sang các kiểu dữ liệu TypeScript.
- Nếu API lỗi, frontend hiển thị thông báo lỗi để người dùng biết trạng thái truy xuất dữ liệu.

3.7. Ưu điểm thiết kế Frontend

- Tách biệt rõ giữa giao diện, trang nghiệp vụ và service gọi API.
- Dễ mở rộng thêm trang phân tích mới.
- Hỗ trợ trực quan hóa dữ liệu bằng biểu đồ và bảng.
- Cho phép người dùng tra cứu dữ liệu động từ cube thông qua giao diện Browser OLAP.

4. Luồng xử lý dữ liệu từ Frontend đến Backend

Luồng xử lý tổng quát của hệ thống như sau:

- Bước 1: Người dùng chọn trang cần xem dữ liệu.
- Bước 2: Người dùng nhập bộ lọc hoặc chọn điều kiện phân tích.
- Bước 3: Frontend gửi request tới Backend qua API.
- Bước 4: Backend nhận request và chuyển tới Service tương ứng.
- Bước 5: Service gọi Repository hoặc CubeService để truy vấn dữ liệu OLAP bằng MDX.
- Bước 6: Kết quả truy vấn được xử lý và trả về dạng JSON.
- Bước 7: Frontend nhận dữ liệu và hiển thị lên biểu đồ hoặc bảng.

5. Kết luận

Thiết kế hệ thống Frontend - Backend của đề tài đảm bảo tách biệt rõ giữa phần giao diện và phần xử lý dữ liệu phân tích. Backend đóng vai trò trung gian kết nối tới OLAP Server và truy vấn dữ liệu bằng MDX, trong khi Frontend cung cấp giao diện trực quan để người dùng dễ dàng tra cứu và phân tích dữ liệu.

Kiến trúc hiện tại phù hợp với các bài toán phân tích dữ liệu đa chiều, có khả năng mở rộng thêm nghiệp vụ, thêm cube và thêm màn hình báo cáo trong tương lai.