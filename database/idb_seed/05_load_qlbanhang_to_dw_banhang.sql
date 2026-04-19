USE DW_BanHang;
GO

SET NOCOUNT ON;

/* Clear DW in FK-safe order */
DELETE FROM dbo.Fact_Order;
DELETE FROM dbo.Fact_Ton_Kho;
DELETE FROM dbo.Dim_Khach_Hang;
DELETE FROM dbo.Dim_Cua_Hang;
DELETE FROM dbo.Dim_Mat_Hang;
DELETE FROM dbo.Dim_Dia_Diem;
DELETE FROM dbo.Dim_Time;
GO

/* Dim_Time: month grain, years 2021-2025 */
;WITH all_dates AS
(
    SELECT CAST(d.ngay_dat_hang AS DATE) AS dt
    FROM QLBanHang.dbo.don_dat_hang AS d
    UNION
    SELECT CAST(i.thoi_gian_luu_tru AS DATE) AS dt
    FROM QLBanHang.dbo.mat_hang_luu_tru AS i
), month_dates AS
(
    SELECT DISTINCT
        DATEFROMPARTS(YEAR(dt), MONTH(dt), 1) AS month_start
    FROM all_dates
    WHERE YEAR(dt) BETWEEN 2021 AND 2025
)
INSERT INTO dbo.Dim_Time (Time_key, Thang, Quy, Nam)
SELECT
    YEAR(month_start) * 10000 + MONTH(month_start) * 100 + 1 AS Time_key,
    MONTH(month_start) AS Thang,
    CONCAT('Q', DATEPART(QUARTER, month_start)) AS Quy,
    YEAR(month_start) AS Nam
FROM month_dates;
GO

/* Dim_Dia_Diem */
INSERT INTO dbo.Dim_Dia_Diem (Ma_TP, Ten_TP, Bang)
SELECT
    TRY_CONVERT(INT, RIGHT(vp.ma_tp, 3)) AS Ma_TP,
    vp.ten_tp AS Ten_TP,
    vp.bang AS Bang
FROM QLBanHang.dbo.van_phong_dai_dien AS vp
WHERE TRY_CONVERT(INT, RIGHT(vp.ma_tp, 3)) IS NOT NULL;
GO

/* Dim_Cua_Hang */
INSERT INTO dbo.Dim_Cua_Hang (Ma_CH, Ma_TP, SDT, ThoiGianMoCua)
SELECT
    TRY_CONVERT(INT, RIGHT(ch.ma_ch, 4)) AS Ma_CH,
    TRY_CONVERT(INT, RIGHT(ch.ma_tp, 3)) AS Ma_TP,
    ch.so_dien_thoai AS SDT,
    CAST(ch.thoi_gian_mo_cua AS TIME) AS ThoiGianMoCua
FROM QLBanHang.dbo.cua_hang AS ch
WHERE TRY_CONVERT(INT, RIGHT(ch.ma_ch, 4)) IS NOT NULL
  AND TRY_CONVERT(INT, RIGHT(ch.ma_tp, 3)) IS NOT NULL;
GO

/* Dim_Khach_Hang: 750 rows */
INSERT INTO dbo.Dim_Khach_Hang (Ma_KH, Ten_KH, Ma_TP, Loai_KH)
SELECT
    TRY_CONVERT(INT, RIGHT(kh.ma_kh, 4)) AS Ma_KH,
    kh.ten_kh AS Ten_KH,
    TRY_CONVERT(INT, RIGHT(kh.ma_tp, 3)) AS Ma_TP,
    CASE
                WHEN kbd.ma_kh IS NOT NULL AND kdl.ma_kh IS NOT NULL THEN N'Buu dien-Du lich'
        WHEN kbd.ma_kh IS NOT NULL THEN N'Buu dien'
        WHEN kdl.ma_kh IS NOT NULL THEN N'Du lich'
    END AS Loai_KH
FROM QLBanHang.dbo.khach_hang AS kh
LEFT JOIN QLBanHang.dbo.khach_hang_buu_dien AS kbd ON kbd.ma_kh = kh.ma_kh
LEFT JOIN QLBanHang.dbo.khach_hang_du_lich AS kdl ON kdl.ma_kh = kh.ma_kh
WHERE TRY_CONVERT(INT, RIGHT(kh.ma_kh, 4)) IS NOT NULL
    AND (kbd.ma_kh IS NOT NULL OR kdl.ma_kh IS NOT NULL);
GO

/* Dim_Mat_Hang: 50 rows */
INSERT INTO dbo.Dim_Mat_Hang (Ma_MH, Mo_Ta, Kich_Co, Trong_Luong, Gia)
SELECT
    TRY_CONVERT(INT, RIGHT(mh.ma_mh, 3)) AS Ma_MH,
    mh.mo_ta,
    mh.kich_co,
    mh.trong_luong,
    mh.gia
FROM QLBanHang.dbo.mat_hang AS mh
WHERE TRY_CONVERT(INT, RIGHT(mh.ma_mh, 3)) IS NOT NULL;
GO

/* Fact_Order: monthly aggregated sales (customer-product-month grain) */
;WITH AggregatedOrders AS
(
    SELECT
        YEAR(ddh.ngay_dat_hang) * 10000 + MONTH(ddh.ngay_dat_hang) * 100 + 1 AS Time_key,
        TRY_CONVERT(INT, RIGHT(ddh.ma_kh, 4)) AS Ma_KH,
        TRY_CONVERT(INT, RIGHT(mhdd.ma_mh, 3)) AS Ma_MH,
        SUM(mhdd.so_luong_dat) AS So_Luong_Dat,
        CAST(SUM(mhdd.so_luong_dat * mhdd.gia_dat) AS DECIMAL(18,2)) AS Tong_Tien
    FROM QLBanHang.dbo.mat_hang_duoc_dat AS mhdd
    JOIN QLBanHang.dbo.don_dat_hang AS ddh ON ddh.ma_don = mhdd.ma_don
    WHERE YEAR(ddh.ngay_dat_hang) BETWEEN 2021 AND 2025
    GROUP BY
        YEAR(ddh.ngay_dat_hang),
        MONTH(ddh.ngay_dat_hang),
        TRY_CONVERT(INT, RIGHT(ddh.ma_kh, 4)),
        TRY_CONVERT(INT, RIGHT(mhdd.ma_mh, 3))
)
INSERT INTO dbo.Fact_Order (Time_key, Ma_KH, Ma_MH, So_Luong_Dat, Tong_Tien)
SELECT
    Time_key,
    Ma_KH,
    Ma_MH,
    So_Luong_Dat,
    Tong_Tien
FROM AggregatedOrders
WHERE Ma_KH IS NOT NULL
  AND Ma_MH IS NOT NULL;
GO

/* Fact_Ton_Kho: latest inventory snapshot per store-product-month */
;WITH RankedInventory AS
(
    SELECT
        mlt.ma_ch,
        mlt.ma_mh,
        mlt.so_luong,
        mlt.thoi_gian_luu_tru,
        ROW_NUMBER() OVER
        (
            PARTITION BY mlt.ma_ch, mlt.ma_mh, YEAR(mlt.thoi_gian_luu_tru), MONTH(mlt.thoi_gian_luu_tru)
            ORDER BY mlt.thoi_gian_luu_tru DESC
        ) AS rn
    FROM QLBanHang.dbo.mat_hang_luu_tru AS mlt
    WHERE YEAR(mlt.thoi_gian_luu_tru) BETWEEN 2021 AND 2025
)
INSERT INTO dbo.Fact_Ton_Kho (Time_key, Ma_CH, Ma_MH, So_Luong_Ton_Kho)
SELECT
    YEAR(ri.thoi_gian_luu_tru) * 10000 + MONTH(ri.thoi_gian_luu_tru) * 100 + 1 AS Time_key,
    TRY_CONVERT(INT, RIGHT(ri.ma_ch, 4)) AS Ma_CH,
    TRY_CONVERT(INT, RIGHT(ri.ma_mh, 3)) AS Ma_MH,
    ri.so_luong AS So_Luong_Ton_Kho
FROM RankedInventory AS ri
WHERE ri.rn = 1;
GO

/* Verification in DW */
SELECT 'Dim_Time' AS table_name, COUNT(*) AS row_count FROM dbo.Dim_Time
UNION ALL SELECT 'Dim_Dia_Diem', COUNT(*) FROM dbo.Dim_Dia_Diem
UNION ALL SELECT 'Dim_Cua_Hang', COUNT(*) FROM dbo.Dim_Cua_Hang
UNION ALL SELECT 'Dim_Khach_Hang', COUNT(*) FROM dbo.Dim_Khach_Hang
UNION ALL SELECT 'Dim_Mat_Hang', COUNT(*) FROM dbo.Dim_Mat_Hang
UNION ALL SELECT 'Fact_Order', COUNT(*) FROM dbo.Fact_Order
UNION ALL SELECT 'Fact_Ton_Kho', COUNT(*) FROM dbo.Fact_Ton_Kho;
GO

SELECT MIN(Nam) AS min_nam, MAX(Nam) AS max_nam FROM dbo.Dim_Time;
GO
