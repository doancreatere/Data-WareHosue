USE QLBanHang;
GO

SET NOCOUNT ON;

/* Reset order facts */
DELETE FROM dbo.mat_hang_duoc_dat;
DELETE FROM dbo.don_dat_hang;
GO

/* 5000 orders across years 2021-2025 */
;WITH N AS
(
    SELECT TOP (5000) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n
    FROM sys.all_objects a
    CROSS JOIN sys.all_objects b
)
INSERT INTO dbo.don_dat_hang (ma_don, ngay_dat_hang, ma_kh)
SELECT
    CONCAT('OD', RIGHT(CONCAT('00000', n), 5)) AS ma_don,
    DATEADD(DAY, (n - 1) % 1826, CAST('2021-01-01' AS DATE)) AS ngay_dat_hang,
    CONCAT('KH', RIGHT(CONCAT('0000', ((n - 1) % 750) + 1), 4)) AS ma_kh
FROM N;
GO

/* 5000 order lines -> source for Fact_Order */
INSERT INTO dbo.mat_hang_duoc_dat (ma_mh, ma_don, so_luong_dat, gia_dat, thoi_gian_duoc_dat)
SELECT
    mh.ma_mh,
    CONCAT('OD', RIGHT(CONCAT('00000', src.n), 5)) AS ma_don,
    ((src.n - 1) % 8) + 1 AS so_luong_dat,
    CAST(mh.gia * (1 + ((((src.n - 1) % 9) - 4) * 0.01)) AS DECIMAL(18,2)) AS gia_dat,
    DATEADD(MINUTE, src.n % 1440, CAST(DATEADD(DAY, (src.n - 1) % 1826, '2021-01-01') AS DATETIME2)) AS thoi_gian_duoc_dat
FROM
(
    SELECT TOP (5000) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n
    FROM sys.all_objects a
    CROSS JOIN sys.all_objects b
) AS src
JOIN dbo.mat_hang AS mh
    ON mh.ma_mh = CONCAT('MH', RIGHT(CONCAT('000', ((src.n - 1) % 50) + 1), 3));
GO
