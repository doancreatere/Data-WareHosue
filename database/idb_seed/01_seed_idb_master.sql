USE QLBanHang;
GO

SET NOCOUNT ON;

/* Reset data in dependency order (master-related tables) */
DELETE FROM dbo.khach_hang_du_lich;
DELETE FROM dbo.khach_hang_buu_dien;
DELETE FROM dbo.mat_hang_luu_tru;
DELETE FROM dbo.mat_hang_duoc_dat;
DELETE FROM dbo.don_dat_hang;
DELETE FROM dbo.khach_hang;
DELETE FROM dbo.cua_hang;
DELETE FROM dbo.mat_hang;
DELETE FROM dbo.van_phong_dai_dien;
GO


/* 25 US city/office rows */
;WITH OfficeSeed AS
(
    SELECT *
    FROM (VALUES
        (1, 'New York', 'New York', '200 Madison Ave', CAST('2014-03-15' AS DATE)),
        (2, 'Los Angeles', 'California', '601 W 5th St', CAST('2015-06-01' AS DATE)),
        (3, 'Chicago', 'Illinois', '233 S Wacker Dr', CAST('2015-09-10' AS DATE)),
        (4, 'Houston', 'Texas', '609 Main St', CAST('2016-02-20' AS DATE)),
        (5, 'Phoenix', 'Arizona', '2 N Central Ave', CAST('2016-05-18' AS DATE)),
        (6, 'Philadelphia', 'Pennsylvania', '1650 Market St', CAST('2016-08-05' AS DATE)),
        (7, 'San Antonio', 'Texas', '112 E Pecan St', CAST('2017-01-12' AS DATE)),
        (8, 'San Diego', 'California', '401 B St', CAST('2017-04-24' AS DATE)),
        (9, 'Dallas', 'Texas', '1717 Main St', CAST('2017-07-14' AS DATE)),
        (10, 'San Jose', 'California', '99 S Almaden Blvd', CAST('2017-10-02' AS DATE)),
        (11, 'Austin', 'Texas', '111 Congress Ave', CAST('2018-01-19' AS DATE)),
        (12, 'Jacksonville', 'Florida', '50 N Laura St', CAST('2018-04-07' AS DATE)),
        (13, 'Fort Worth', 'Texas', '201 Main St', CAST('2018-07-21' AS DATE)),
        (14, 'Columbus', 'Ohio', '41 S High St', CAST('2018-10-13' AS DATE)),
        (15, 'Charlotte', 'North Carolina', '615 S College St', CAST('2019-01-08' AS DATE)),
        (16, 'San Francisco', 'California', '1 Market St', CAST('2019-04-03' AS DATE)),
        (17, 'Indianapolis', 'Indiana', '10 W Market St', CAST('2019-07-09' AS DATE)),
        (18, 'Seattle', 'Washington', '1301 5th Ave', CAST('2019-10-16' AS DATE)),
        (19, 'Denver', 'Colorado', '1801 California St', CAST('2020-01-11' AS DATE)),
        (20, 'Washington', 'District of Columbia', '1775 I St NW', CAST('2020-03-28' AS DATE)),
        (21, 'Boston', 'Massachusetts', '100 Federal St', CAST('2020-06-22' AS DATE)),
        (22, 'Nashville', 'Tennessee', '150 3rd Ave S', CAST('2020-09-17' AS DATE)),
        (23, 'Detroit', 'Michigan', '500 Woodward Ave', CAST('2021-01-05' AS DATE)),
        (24, 'Portland', 'Oregon', '121 SW Salmon St', CAST('2021-04-14' AS DATE)),
        (25, 'Miami', 'Florida', '701 Brickell Ave', CAST('2021-07-01' AS DATE))
    ) AS s(seq, ten_tp, bang, dia_chi_vp, thoi_gian_thanh_lap)
)
INSERT INTO dbo.van_phong_dai_dien (ma_tp, ten_tp, dia_chi_vp, bang, thoi_gian_thanh_lap)
SELECT
    CONCAT('TP', RIGHT(CONCAT('000', seq), 3)) AS ma_tp,
    ten_tp,
    dia_chi_vp,
    bang,
    thoi_gian_thanh_lap
FROM OfficeSeed;
GO

/* 100 stores (US-style phone numbers) */
;WITH N AS
(
    SELECT TOP (100) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n
    FROM sys.all_objects
), AreaCodes AS
(
    SELECT *
    FROM (VALUES
        ('TP001', '212'), ('TP002', '213'), ('TP003', '312'), ('TP004', '713'), ('TP005', '602'),
        ('TP006', '215'), ('TP007', '210'), ('TP008', '619'), ('TP009', '214'), ('TP010', '408'),
        ('TP011', '512'), ('TP012', '904'), ('TP013', '817'), ('TP014', '614'), ('TP015', '704'),
        ('TP016', '415'), ('TP017', '317'), ('TP018', '206'), ('TP019', '303'), ('TP020', '202'),
        ('TP021', '617'), ('TP022', '615'), ('TP023', '313'), ('TP024', '503'), ('TP025', '305')
    ) AS a(ma_tp, area_code)
)
INSERT INTO dbo.cua_hang (ma_ch, ma_tp, so_dien_thoai, thoi_gian_mo_cua)
SELECT
    CONCAT('CH', RIGHT(CONCAT('0000', n), 4)) AS ma_ch,
    c.ma_tp,
    CONCAT(c.area_code, '555', RIGHT(CONCAT('0000', n), 4)) AS so_dien_thoai,
    DATEADD(DAY, n * 6, CAST('2019-01-01' AS DATE)) AS thoi_gian_mo_cua
FROM N
CROSS APPLY
(
    SELECT
        CONCAT('TP', RIGHT(CONCAT('000', ((n - 1) % 25) + 1), 3)) AS ma_tp
) AS t
JOIN AreaCodes AS c ON c.ma_tp = t.ma_tp;
GO

/* 750 customers (real US first/last names) */
;WITH FirstNames AS
(
    SELECT *
    FROM (VALUES
        ('James'), ('Mary'), ('Robert'), ('Patricia'), ('John'), ('Jennifer'), ('Michael'), ('Linda'),
        ('William'), ('Elizabeth'), ('David'), ('Barbara'), ('Richard'), ('Susan'), ('Joseph'), ('Jessica'),
        ('Thomas'), ('Sarah'), ('Charles'), ('Karen'), ('Christopher'), ('Nancy'), ('Daniel'), ('Lisa'),
        ('Matthew'), ('Betty'), ('Anthony'), ('Margaret'), ('Mark'), ('Sandra')
    ) AS fn(first_name)
), LastNames AS
(
    SELECT *
    FROM (VALUES
        ('Smith'), ('Johnson'), ('Williams'), ('Brown'), ('Jones'), ('Garcia'), ('Miller'), ('Davis'),
        ('Rodriguez'), ('Martinez'), ('Hernandez'), ('Lopez'), ('Gonzalez'), ('Wilson'), ('Anderson'),
        ('Thomas'), ('Taylor'), ('Moore'), ('Jackson'), ('Martin'), ('Lee'), ('Perez'), ('Thompson'),
        ('White'), ('Harris')
    ) AS ln(last_name)
), CustomerSeed AS
(
    SELECT
        ROW_NUMBER() OVER (ORDER BY fn.first_name, ln.last_name) AS n,
        CONCAT(fn.first_name, ' ', ln.last_name) AS ten_kh
    FROM FirstNames AS fn
    CROSS JOIN LastNames AS ln
)
INSERT INTO dbo.khach_hang (ma_kh, ten_kh, ngay_dat_hang_dau_tien, ma_tp)
SELECT
    CONCAT('KH', RIGHT(CONCAT('0000', n), 4)) AS ma_kh,
    ten_kh,
    DATEADD(DAY, (n - 1) % 1826, CAST('2021-01-01' AS DATE)) AS ngay_dat_hang_dau_tien,
    CONCAT('TP', RIGHT(CONCAT('000', ((n - 1) % 25) + 1), 3)) AS ma_tp
FROM CustomerSeed
WHERE n <= 750;
GO

/* Customer subtype seed (no percentage rule):
   1-250 Du lich only, 251-500 Buu dien only, 501-750 Buu dien-Du lich */
;WITH CustomerBuckets AS
(
    SELECT
        kh.ma_kh,
        kh.ma_tp,
        ROW_NUMBER() OVER (ORDER BY TRY_CONVERT(INT, RIGHT(kh.ma_kh, 4))) AS rn
    FROM dbo.khach_hang AS kh
)
INSERT INTO dbo.khach_hang_du_lich (ma_kh, huong_dan_vien_du_lich, thoi_gian_them_kh)
SELECT
    cb.ma_kh,
    CONCAT('Guide_', RIGHT(cb.ma_kh, 4)) AS huong_dan_vien_du_lich,
    DATEADD(DAY, ABS(CHECKSUM(cb.ma_kh)) % 1826, CAST('2021-01-01' AS DATE)) AS thoi_gian_them_kh
FROM CustomerBuckets AS cb
WHERE cb.rn BETWEEN 1 AND 250
   OR cb.rn BETWEEN 501 AND 750;
GO

;WITH CustomerBuckets AS
(
    SELECT
        kh.ma_kh,
        kh.ma_tp,
        ROW_NUMBER() OVER (ORDER BY TRY_CONVERT(INT, RIGHT(kh.ma_kh, 4))) AS rn
    FROM dbo.khach_hang AS kh
)
INSERT INTO dbo.khach_hang_buu_dien (ma_kh, dia_chi_buu_dien, thoi_gian_them_khach_hang)
SELECT
    cb.ma_kh,
    CONCAT(
        100 + (ABS(CHECKSUM(cb.ma_kh)) % 8900),
        ' Main St, ',
        vp.ten_tp,
        ', ',
        vp.bang
    ) AS dia_chi_buu_dien,
    DATEADD(DAY, ABS(CHECKSUM(cb.ma_kh)) % 1826, CAST('2021-01-01' AS DATE)) AS thoi_gian_them_khach_hang
FROM CustomerBuckets AS cb
JOIN dbo.van_phong_dai_dien AS vp ON vp.ma_tp = cb.ma_tp
WHERE cb.rn BETWEEN 251 AND 500
   OR cb.rn BETWEEN 501 AND 750;
GO

/* 50 products with realistic US retail categories/prices */
;WITH ProductSeed AS
(
    SELECT *
    FROM (VALUES
        (1, 'Arabica Coffee Beans 12 oz', 'M', CAST(12.99 AS DECIMAL(18,2)), CAST(0.340 AS DECIMAL(18,3))),
        (2, 'Organic Green Tea 40 bags', 'M', CAST(8.49 AS DECIMAL(18,2)), CAST(0.220 AS DECIMAL(18,3))),
        (3, 'Peanut Butter Creamy 16 oz', 'M', CAST(4.29 AS DECIMAL(18,2)), CAST(0.454 AS DECIMAL(18,3))),
        (4, 'Strawberry Jam 18 oz', 'M', CAST(5.19 AS DECIMAL(18,2)), CAST(0.510 AS DECIMAL(18,3))),
        (5, 'Whole Wheat Bread Loaf', 'L', CAST(3.79 AS DECIMAL(18,2)), CAST(0.680 AS DECIMAL(18,3))),
        (6, 'Spaghetti Pasta 1 lb', 'M', CAST(2.49 AS DECIMAL(18,2)), CAST(0.454 AS DECIMAL(18,3))),
        (7, 'Marinara Sauce 24 oz', 'L', CAST(3.99 AS DECIMAL(18,2)), CAST(0.680 AS DECIMAL(18,3))),
        (8, 'Olive Oil Extra Virgin 1 L', 'L', CAST(11.49 AS DECIMAL(18,2)), CAST(0.920 AS DECIMAL(18,3))),
        (9, 'Basmati Rice 2 lb', 'L', CAST(6.99 AS DECIMAL(18,2)), CAST(0.907 AS DECIMAL(18,3))),
        (10, 'Black Beans Canned 15 oz', 'M', CAST(1.69 AS DECIMAL(18,2)), CAST(0.425 AS DECIMAL(18,3))),
        (11, 'Tomato Soup 10.75 oz', 'S', CAST(1.99 AS DECIMAL(18,2)), CAST(0.305 AS DECIMAL(18,3))),
        (12, 'Granola Bars Variety 24 ct', 'M', CAST(9.49 AS DECIMAL(18,2)), CAST(0.640 AS DECIMAL(18,3))),
        (13, 'Greek Yogurt Plain 32 oz', 'L', CAST(5.99 AS DECIMAL(18,2)), CAST(0.907 AS DECIMAL(18,3))),
        (14, 'Cheddar Cheese Block 8 oz', 'S', CAST(4.59 AS DECIMAL(18,2)), CAST(0.227 AS DECIMAL(18,3))),
        (15, 'Butter Unsalted 16 oz', 'M', CAST(4.49 AS DECIMAL(18,2)), CAST(0.454 AS DECIMAL(18,3))),
        (16, 'Almond Milk Unsweetened 64 oz', 'XL', CAST(3.69 AS DECIMAL(18,2)), CAST(1.900 AS DECIMAL(18,3))),
        (17, 'Orange Juice 52 oz', 'XL', CAST(4.29 AS DECIMAL(18,2)), CAST(1.530 AS DECIMAL(18,3))),
        (18, 'Eggs Cage Free 12 ct', 'M', CAST(4.99 AS DECIMAL(18,2)), CAST(0.680 AS DECIMAL(18,3))),
        (19, 'Chicken Breast Boneless 1 lb', 'L', CAST(6.99 AS DECIMAL(18,2)), CAST(0.454 AS DECIMAL(18,3))),
        (20, 'Ground Beef 85 15 1 lb', 'L', CAST(7.49 AS DECIMAL(18,2)), CAST(0.454 AS DECIMAL(18,3))),
        (21, 'Atlantic Salmon Fillet 1 lb', 'L', CAST(12.99 AS DECIMAL(18,2)), CAST(0.454 AS DECIMAL(18,3))),
        (22, 'Frozen Mixed Vegetables 16 oz', 'M', CAST(2.99 AS DECIMAL(18,2)), CAST(0.454 AS DECIMAL(18,3))),
        (23, 'Frozen Blueberries 24 oz', 'L', CAST(8.99 AS DECIMAL(18,2)), CAST(0.680 AS DECIMAL(18,3))),
        (24, 'Sparkling Water 12 pack', 'XL', CAST(6.49 AS DECIMAL(18,2)), CAST(4.500 AS DECIMAL(18,3))),
        (25, 'Cola Soft Drink 12 pack', 'XL', CAST(7.49 AS DECIMAL(18,2)), CAST(4.500 AS DECIMAL(18,3))),
        (26, 'Potato Chips Classic 8 oz', 'M', CAST(4.29 AS DECIMAL(18,2)), CAST(0.227 AS DECIMAL(18,3))),
        (27, 'Pretzels Mini Twists 16 oz', 'M', CAST(3.79 AS DECIMAL(18,2)), CAST(0.454 AS DECIMAL(18,3))),
        (28, 'Dark Chocolate Bar 3.5 oz', 'S', CAST(2.99 AS DECIMAL(18,2)), CAST(0.100 AS DECIMAL(18,3))),
        (29, 'Vanilla Ice Cream 1.5 qt', 'XL', CAST(5.49 AS DECIMAL(18,2)), CAST(1.300 AS DECIMAL(18,3))),
        (30, 'Maple Syrup 12.5 oz', 'M', CAST(9.99 AS DECIMAL(18,2)), CAST(0.355 AS DECIMAL(18,3))),
        (31, 'Dish Soap Lemon 19 oz', 'M', CAST(3.49 AS DECIMAL(18,2)), CAST(0.560 AS DECIMAL(18,3))),
        (32, 'Laundry Detergent 100 oz', 'XL', CAST(14.99 AS DECIMAL(18,2)), CAST(2.950 AS DECIMAL(18,3))),
        (33, 'Paper Towels 6 rolls', 'XL', CAST(9.49 AS DECIMAL(18,2)), CAST(1.700 AS DECIMAL(18,3))),
        (34, 'Toilet Paper 12 rolls', 'XL', CAST(11.99 AS DECIMAL(18,2)), CAST(2.100 AS DECIMAL(18,3))),
        (35, 'Trash Bags 13 gal 40 ct', 'L', CAST(8.29 AS DECIMAL(18,2)), CAST(1.100 AS DECIMAL(18,3))),
        (36, 'All Purpose Cleaner 32 oz', 'L', CAST(4.49 AS DECIMAL(18,2)), CAST(0.950 AS DECIMAL(18,3))),
        (37, 'Shampoo Moisture 12 oz', 'M', CAST(6.49 AS DECIMAL(18,2)), CAST(0.350 AS DECIMAL(18,3))),
        (38, 'Conditioner Repair 12 oz', 'M', CAST(6.49 AS DECIMAL(18,2)), CAST(0.350 AS DECIMAL(18,3))),
        (39, 'Body Wash Fresh 18 oz', 'M', CAST(5.99 AS DECIMAL(18,2)), CAST(0.530 AS DECIMAL(18,3))),
        (40, 'Toothpaste Fluoride 6 oz', 'S', CAST(3.29 AS DECIMAL(18,2)), CAST(0.170 AS DECIMAL(18,3))),
        (41, 'Mouthwash Mint 1 L', 'L', CAST(6.99 AS DECIMAL(18,2)), CAST(1.050 AS DECIMAL(18,3))),
        (42, 'Hand Soap Refill 50 oz', 'XL', CAST(7.49 AS DECIMAL(18,2)), CAST(1.480 AS DECIMAL(18,3))),
        (43, 'AA Batteries 16 pack', 'S', CAST(13.99 AS DECIMAL(18,2)), CAST(0.390 AS DECIMAL(18,3))),
        (44, 'LED Bulb 60W 4 pack', 'S', CAST(9.99 AS DECIMAL(18,2)), CAST(0.220 AS DECIMAL(18,3))),
        (45, 'Notebook College Ruled 5 ct', 'M', CAST(6.49 AS DECIMAL(18,2)), CAST(0.900 AS DECIMAL(18,3))),
        (46, 'Ballpoint Pen Black 12 ct', 'S', CAST(4.29 AS DECIMAL(18,2)), CAST(0.160 AS DECIMAL(18,3))),
        (47, 'Printer Paper 500 sheets', 'XL', CAST(7.99 AS DECIMAL(18,2)), CAST(2.500 AS DECIMAL(18,3))),
        (48, 'Pet Food Chicken 4 lb', 'XL', CAST(14.49 AS DECIMAL(18,2)), CAST(1.814 AS DECIMAL(18,3))),
        (49, 'Cat Litter Clumping 14 lb', 'XL', CAST(11.99 AS DECIMAL(18,2)), CAST(6.350 AS DECIMAL(18,3))),
        (50, 'Bottled Water 24 pack', 'XL', CAST(5.99 AS DECIMAL(18,2)), CAST(9.800 AS DECIMAL(18,3)))
    ) AS p(seq, mo_ta, kich_co, gia, trong_luong)
)
INSERT INTO dbo.mat_hang (ma_mh, mo_ta, kich_co, gia, trong_luong, thoi_gian_nhap_hang)
SELECT
    CONCAT('MH', RIGHT(CONCAT('000', seq), 3)) AS ma_mh,
    mo_ta,
    kich_co,
    gia,
    trong_luong,
    DATEADD(DAY, seq * 5, CAST('2021-01-01' AS DATE)) AS thoi_gian_nhap_hang
FROM ProductSeed;
GO
