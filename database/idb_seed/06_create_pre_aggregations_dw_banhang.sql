USE DW_BanHang;
GO

SET NOCOUNT ON;
GO

/*
  Pre-aggregation tables for DW_BanHang.
  These tables store common summary levels to reduce repeated scans on Fact_Order and Fact_Ton_Kho.
*/

IF OBJECT_ID('dbo.Agg_Order_Nam_Bang', 'U') IS NOT NULL
    DROP TABLE dbo.Agg_Order_Nam_Bang;
GO

SELECT
    dt.Nam,
    dd.Bang,
    SUM(fo.So_Luong_Dat) AS Tong_So_Luong_Dat,
    CAST(SUM(fo.Tong_Tien) AS DECIMAL(18, 2)) AS Tong_Doanh_Thu
INTO dbo.Agg_Order_Nam_Bang
FROM dbo.Fact_Order AS fo
JOIN dbo.Dim_Time AS dt
    ON dt.Time_key = fo.Time_key
JOIN dbo.Dim_Khach_Hang AS kh
    ON kh.Ma_KH = fo.Ma_KH
JOIN dbo.Dim_Dia_Diem AS dd
    ON dd.Ma_TP = kh.Ma_TP
GROUP BY
    dt.Nam,
    dd.Bang;
GO

CREATE CLUSTERED INDEX IX_Agg_Order_Nam_Bang
ON dbo.Agg_Order_Nam_Bang (Nam, Bang);
GO

IF OBJECT_ID('dbo.Agg_Order_Nam_LoaiKH', 'U') IS NOT NULL
    DROP TABLE dbo.Agg_Order_Nam_LoaiKH;
GO

SELECT
    dt.Nam,
    kh.Loai_KH,
    SUM(fo.So_Luong_Dat) AS Tong_So_Luong_Dat,
    CAST(SUM(fo.Tong_Tien) AS DECIMAL(18, 2)) AS Tong_Doanh_Thu
INTO dbo.Agg_Order_Nam_LoaiKH
FROM dbo.Fact_Order AS fo
JOIN dbo.Dim_Time AS dt
    ON dt.Time_key = fo.Time_key
JOIN dbo.Dim_Khach_Hang AS kh
    ON kh.Ma_KH = fo.Ma_KH
GROUP BY
    dt.Nam,
    kh.Loai_KH;
GO

CREATE CLUSTERED INDEX IX_Agg_Order_Nam_LoaiKH
ON dbo.Agg_Order_Nam_LoaiKH (Nam, Loai_KH);
GO

IF OBJECT_ID('dbo.Agg_Order_Thang_ThanhPho', 'U') IS NOT NULL
    DROP TABLE dbo.Agg_Order_Thang_ThanhPho;
GO

SELECT
    dt.Nam,
    dt.Thang,
    dd.Ten_TP,
    SUM(fo.So_Luong_Dat) AS Tong_So_Luong_Dat,
    CAST(SUM(fo.Tong_Tien) AS DECIMAL(18, 2)) AS Tong_Doanh_Thu
INTO dbo.Agg_Order_Thang_ThanhPho
FROM dbo.Fact_Order AS fo
JOIN dbo.Dim_Time AS dt
    ON dt.Time_key = fo.Time_key
JOIN dbo.Dim_Khach_Hang AS kh
    ON kh.Ma_KH = fo.Ma_KH
JOIN dbo.Dim_Dia_Diem AS dd
    ON dd.Ma_TP = kh.Ma_TP
GROUP BY
    dt.Nam,
    dt.Thang,
    dd.Ten_TP;
GO

CREATE CLUSTERED INDEX IX_Agg_Order_Thang_ThanhPho
ON dbo.Agg_Order_Thang_ThanhPho (Nam, Thang, Ten_TP);
GO

IF OBJECT_ID('dbo.Agg_TonKho_Thang_CuaHang', 'U') IS NOT NULL
    DROP TABLE dbo.Agg_TonKho_Thang_CuaHang;
GO

SELECT
    dt.Nam,
    dt.Thang,
    ch.Ma_CH,
    SUM(ftk.So_Luong_Ton_Kho) AS Tong_Ton_Kho
INTO dbo.Agg_TonKho_Thang_CuaHang
FROM dbo.Fact_Ton_Kho AS ftk
JOIN dbo.Dim_Time AS dt
    ON dt.Time_key = ftk.Time_key
JOIN dbo.Dim_Cua_Hang AS ch
    ON ch.Ma_CH = ftk.Ma_CH
GROUP BY
    dt.Nam,
    dt.Thang,
    ch.Ma_CH;
GO

CREATE CLUSTERED INDEX IX_Agg_TonKho_Thang_CuaHang
ON dbo.Agg_TonKho_Thang_CuaHang (Nam, Thang, Ma_CH);
GO

IF OBJECT_ID('dbo.Agg_TonKho_Thang_MatHang', 'U') IS NOT NULL
    DROP TABLE dbo.Agg_TonKho_Thang_MatHang;
GO

SELECT
    dt.Nam,
    dt.Thang,
    mh.Mo_Ta,
    SUM(ftk.So_Luong_Ton_Kho) AS Tong_Ton_Kho
INTO dbo.Agg_TonKho_Thang_MatHang
FROM dbo.Fact_Ton_Kho AS ftk
JOIN dbo.Dim_Time AS dt
    ON dt.Time_key = ftk.Time_key
JOIN dbo.Dim_Mat_Hang AS mh
    ON mh.Ma_MH = ftk.Ma_MH
GROUP BY
    dt.Nam,
    dt.Thang,
    mh.Mo_Ta;
GO

CREATE CLUSTERED INDEX IX_Agg_TonKho_Thang_MatHang
ON dbo.Agg_TonKho_Thang_MatHang (Nam, Thang, Mo_Ta);
GO

/* Quick verification */
SELECT 'Agg_Order_Nam_Bang' AS table_name, COUNT(*) AS row_count FROM dbo.Agg_Order_Nam_Bang
UNION ALL
SELECT 'Agg_Order_Nam_LoaiKH', COUNT(*) FROM dbo.Agg_Order_Nam_LoaiKH
UNION ALL
SELECT 'Agg_Order_Thang_ThanhPho', COUNT(*) FROM dbo.Agg_Order_Thang_ThanhPho
UNION ALL
SELECT 'Agg_TonKho_Thang_CuaHang', COUNT(*) FROM dbo.Agg_TonKho_Thang_CuaHang
UNION ALL
SELECT 'Agg_TonKho_Thang_MatHang', COUNT(*) FROM dbo.Agg_TonKho_Thang_MatHang;
GO

/* Comparison examples */
SELECT
    dt.Nam,
    kh.Loai_KH,
    CAST(SUM(fo.Tong_Tien) AS DECIMAL(18, 2)) AS Tong_Doanh_Thu
FROM dbo.Fact_Order AS fo
JOIN dbo.Dim_Time AS dt
    ON dt.Time_key = fo.Time_key
JOIN dbo.Dim_Khach_Hang AS kh
    ON kh.Ma_KH = fo.Ma_KH
GROUP BY
    dt.Nam,
    kh.Loai_KH
ORDER BY
    dt.Nam,
    kh.Loai_KH;
GO

SELECT
    Nam,
    Loai_KH,
    Tong_Doanh_Thu
FROM dbo.Agg_Order_Nam_LoaiKH
ORDER BY
    Nam,
    Loai_KH;
GO