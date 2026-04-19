USE QLBanHang;
GO

SET NOCOUNT ON;

SELECT 'khach_hang_count' AS metric, COUNT(*) AS actual_value, 750 AS expected_value
FROM dbo.khach_hang
UNION ALL
SELECT 'mat_hang_count', COUNT(*), 50
FROM dbo.mat_hang
UNION ALL
SELECT 'order_line_count_for_fact_order', COUNT(*), 5000
FROM dbo.mat_hang_duoc_dat
UNION ALL
SELECT 'inventory_row_count_for_fact_ton_kho', COUNT(*), 5000
FROM dbo.mat_hang_luu_tru;

SELECT
    MIN(YEAR(ngay_dat_hang)) AS min_year_order,
    MAX(YEAR(ngay_dat_hang)) AS max_year_order,
    MIN(YEAR(thoi_gian_luu_tru)) AS min_year_inventory,
    MAX(YEAR(thoi_gian_luu_tru)) AS max_year_inventory
FROM dbo.don_dat_hang, dbo.mat_hang_luu_tru;
GO
