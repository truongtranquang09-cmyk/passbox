-- PassBox: đưa database demo về đúng trạng thái bắt đầu kịch bản mua/bán.
-- Được chạy SAU contracts/db/schema.sql + contracts/db/seed.sql (xem scripts/reset-demo.sh/.ps1).
-- Chỉ dùng cho môi trường dev local; không chạy trên dữ liệu thật.

BEGIN;

-- 1. Mật khẩu demo: hash BCrypt thật của "PassBox@2026" (seed.sql chỉ có placeholder).
--    Nhờ vậy không cần khởi động lại backend để DevSeedPasswordInitializer sửa hash.
UPDATE users
SET password_hash = '$2a$10$KpK5E/ujVEveA5H9a9UVBuCQDmwUbTeBLxUOTKlWzO.mVR1auOQQG',
    is_active = TRUE,
    ekyc_status = 'VERIFIED'
WHERE user_id IN (
    'USR-ADMIN-01', 'USR-ARBIT-01', 'USR-PARTNER-01',
    'USR-BUYER-01', 'USR-SELLER-01', 'USR-STAFF-01', 'USR-UNVERIFIED-01'
);

-- 2. Ví: người mua đúng 1.000.000 ₫, người bán 0 ₫, không có tiền đang giữ.
UPDATE wallets
SET available_balance = 1000000,
    holding_balance = 0,
    updated_at = NOW()
WHERE wallet_id = 'WLT-BUYER-01';

UPDATE wallets
SET available_balance = 0,
    holding_balance = 0,
    updated_at = NOW()
WHERE wallet_id IN ('WLT-SELLER-01', 'WLT-PLATFORM', 'WLT-PARTNER-01', 'WLT-STAFF-01');

-- 3. Tin đăng demo: mở lại, ảnh dùng asset local trong frontend/public/demo.
UPDATE listings
SET status = 'OPEN',
    created_at = NOW()
WHERE seller_id = 'USR-SELLER-01';

UPDATE listings SET image_urls = '["/demo/tai-nghe.jpg"]'::jsonb WHERE listing_id = 'LST-0001';
UPDATE listings SET image_urls = '["/demo/dien-thoai.jpg"]'::jsonb WHERE listing_id = 'LST-0002';
UPDATE listings SET image_urls = '["/demo/noi-chien.jpg"]'::jsonb WHERE listing_id = 'LST-0003';

-- 4. Thêm vài tin để trang tìm kiếm sinh động (cùng người bán demo).
INSERT INTO listings (
    listing_id, seller_id, category, title, description, price, wear_percent,
    serial_or_imei, accessories, size_class, video_url, image_urls, location, status
) VALUES
    (
        'LST-D03', 'USR-SELLER-01', 'FASHION', 'Áo khoác gió nam size L',
        'Mặc vài lần, không rách, không phai màu.', 200000, 10,
        NULL, 'Túi đựng', 'M', 'https://example.com/demo.mp4',
        '["/demo/ao-khoac.jpg"]'::jsonb,
        ST_GeogFromText('SRID=4326;POINT(105.842 21.0052)'), 'OPEN'
    ),
    (
        'LST-D05', 'USR-SELLER-01', 'HOME_APPLIANCES', 'Quạt cây Senko 3 cấp gió',
        'Chạy êm, còn đủ lồng và chân đế.', 180000, 25,
        NULL, 'Không', 'L', 'https://example.com/demo.mp4',
        '["/demo/quat.jpg"]'::jsonb,
        ST_GeogFromText('SRID=4326;POINT(105.8475 21.0082)'), 'OPEN'
    ),
    (
        'LST-D06', 'USR-SELLER-01', 'OTHER', 'Đèn bàn học chống cận',
        'Còn mới, ánh sáng vàng và trắng.', 120000, 5,
        NULL, 'Dây nguồn', 'M', 'https://example.com/demo.mp4',
        '["/demo/den-ban.jpg"]'::jsonb,
        ST_GeogFromText('SRID=4326;POINT(105.8398 21.0021)'), 'OPEN'
    )
ON CONFLICT (listing_id) DO NOTHING;

-- 5. Không còn đề xuất/đơn cũ; seed.sql có sẵn OFR-0031 nên xóa hết.
DELETE FROM offers;

-- 6. Ngăn ký gửi trống hoàn toàn.
UPDATE storage_slots
SET status = 'FREE',
    current_order_id = NULL
WHERE hub_id = 'HUB-0007';

COMMIT;
