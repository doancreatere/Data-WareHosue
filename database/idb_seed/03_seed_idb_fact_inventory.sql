USE QLBanHang;
GO

SET NOCOUNT ON;
/* Reset inventory fact source */
DELETE FROM dbo.mat_hang_luu_tru;
GO

/* 100 stores x 50 products = 5000 rows -> source for Fact_Ton_Kho */
INSERT INTO dbo.mat_hang_luu_tru (ma_ch, ma_mh, so_luong, thoi_gian_luu_tru)
SELECT
    ch.ma_ch,
    mh.ma_mh,
    20 + (ABS(CHECKSUM(ch.ma_ch, mh.ma_mh)) % 200) AS so_luong,
    DATEADD(DAY, ABS(CHECKSUM(ch.ma_ch, mh.ma_mh)) % 1826, CAST('2021-01-01' AS DATE)) AS thoi_gian_luu_tru
FROM dbo.cua_hang AS ch
CROSS JOIN dbo.mat_hang AS mh;
GO
