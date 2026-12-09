-- PassBox PostgreSQL 16 + PostGIS Seed Data
-- Includes: Default FeePolicy, Platform Wallet, Sample Users for all 5 roles,
--           1 Approved HubPartner + Hub (HUB-0007) + StorageSlots, Sample Listings & Offer (OFR-0031)

BEGIN;

-- 1. Default FeePolicy (x-decision: D-04, QT03, QT09, QT13, QT17)
INSERT INTO fee_policies (
    policy_id, fee_rate, vat_rate, hub_share_rate,
    storage_fee_per_day, storage_fee_cap_rate, min_score, high_value_limit, valid_from
) VALUES (
    'POL-DEFAULT-001', 0.0500, 0.0800, 0.4000,
    10000, 0.2000, 50, 1000000, NOW()
);

-- 2. Platform Wallet (x-decision: D-17)
INSERT INTO wallets (wallet_id, user_id, owner_type, available_balance, holding_balance)
VALUES ('WLT-PLATFORM', NULL, 'PLATFORM', 0, 0);

-- 3. Sample Users for all 5 roles (USER, PARTNER, HUB_STAFF, ADMIN, ARBITRATOR)
-- Password hash placeholder represents BCrypt("PassBox@2026") for local dev/testing
INSERT INTO users (user_id, full_name, phone, password_hash, ekyc_status, role, hub_id, credit_score)
VALUES
    ('USR-ADMIN-01', 'Nguyen Quan Tri', '0901000001', '$2a$10$demoHashPassBoxAdmin000000000000000000000000000000', 'VERIFIED', 'ADMIN', NULL, 80),
    ('USR-ARBIT-01', 'Tran Trong Tai', '0901000002', '$2a$10$demoHashPassBoxArbitrator000000000000000000000000', 'VERIFIED', 'ARBITRATOR', NULL, 80),
    ('USR-PARTNER-01', 'Le Doi Tac Hub', '0901000003', '$2a$10$demoHashPassBoxPartner000000000000000000000000000', 'VERIFIED', 'PARTNER', NULL, 80),
    ('USR-BUYER-01', 'Pham Nguoi Mua', '0901000004', '$2a$10$demoHashPassBoxBuyer00000000000000000000000000000', 'VERIFIED', 'USER', NULL, 80),
    ('USR-SELLER-01', 'Hoang Nguoi Ban', '0901000005', '$2a$10$demoHashPassBoxSeller0000000000000000000000000000', 'VERIFIED', 'USER', NULL, 80),
    ('USR-UNVERIFIED-01', 'Do Chua Ekyc', '0901000006', '$2a$10$demoHashPassBoxUnverified000000000000000000000000', 'UNVERIFIED', 'USER', NULL, 80);

-- 4. Approved HubPartner and Hub (HUB-0007 at Bach Khoa, Hanoi)
INSERT INTO hub_partners (
    partner_id, owner_user_id, organization_name, approval_status, reviewed_by, reviewed_at
) VALUES (
    'PTR-0001', 'USR-PARTNER-01', 'Cua hang Tien loi PassBox Bach Khoa', 'APPROVED', 'USR-ADMIN-01', NOW()
);

INSERT INTO hubs (
    hub_id, partner_id, name, address, location, facilities, opening_hours, total_slots, status
) VALUES (
    'HUB-0007',
    'PTR-0001',
    'PassBox Hub Bach Khoa - Ta Quang Buu',
    'So 15 Ta Quang Buu, Hai Ba Trung, Ha Noi',
    ST_GeogFromText('SRID=4326;POINT(105.8431 21.0045)'),
    '["TEST_TABLE", "POWER_OUTLET", "CAMERA_24_7", "THERMAL_PRINTER"]'::jsonb,
    '07:00-22:00',
    4,
    'ACTIVE'
);

-- HUB_STAFF user linked to HUB-0007
INSERT INTO users (user_id, full_name, phone, password_hash, ekyc_status, role, hub_id, credit_score)
VALUES (
    'USR-STAFF-01', 'Vu Nhan Vien Hub', '0901000007', '$2a$10$demoHashPassBoxStaff00000000000000000000000000000', 'VERIFIED', 'HUB_STAFF', 'HUB-0007', 80
);

-- StorageSlots at HUB-0007 (matching Mục 5.2.3d example slotId A-12)
INSERT INTO storage_slots (slot_id, hub_id, code, size, status, current_order_id)
VALUES
    ('SLT-0007-S01', 'HUB-0007', 'S-01', 'S', 'FREE', NULL),
    ('SLT-0007-A12', 'HUB-0007', 'A-12', 'M', 'FREE', NULL),
    ('SLT-0007-M02', 'HUB-0007', 'M-02', 'M', 'FREE', NULL),
    ('SLT-0007-L01', 'HUB-0007', 'L-01', 'L', 'FREE', NULL);

-- 5. Wallets for all users (Buyer seeded with 1.000.000 VND available balance for testing WALLET flow)
INSERT INTO wallets (wallet_id, user_id, owner_type, available_balance, holding_balance)
VALUES
    ('WLT-ADMIN-01', 'USR-ADMIN-01', 'USER', 0, 0),
    ('WLT-ARBIT-01', 'USR-ARBIT-01', 'USER', 0, 0),
    ('WLT-PARTNER-01', 'USR-PARTNER-01', 'USER', 0, 0),
    ('WLT-STAFF-01', 'USR-STAFF-01', 'USER', 0, 0),
    ('WLT-BUYER-01', 'USR-BUYER-01', 'USER', 1000000, 0),
    ('WLT-SELLER-01', 'USR-SELLER-01', 'USER', 0, 0),
    ('WLT-UNVERIFIED-01', 'USR-UNVERIFIED-01', 'USER', 0, 0);

INSERT INTO wallet_transactions (tx_id, wallet_id, type, amount, direction, ref, note)
VALUES (
    'WTX-SEED-TOPUP-01', 'WLT-BUYER-01', 'TOPUP', 1000000, 'CREDIT', 'SEED-INIT', 'Seed balance for testing wallet payment'
);

-- 6. Sample Listings (both electronic with serialOrImei and non-electronic)
INSERT INTO listings (
    listing_id, seller_id, category, title, description, price, wear_percent,
    serial_or_imei, accessories, size_class, video_url, image_urls, location, status
) VALUES
    (
        'LST-0001',
        'USR-SELLER-01',
        'ELECTRONICS',
        'Tai nghe Bluetooth Sony WH-CH720N cu',
        'Su dung 6 thang, pin tot, chong on hoat dong on dinh.',
        300000,
        15,
        'SN-SONY-720N-8812',
        'Hop dung, cap sac USB-C, day 3.5mm',
        'M',
        'https://minio.local/passbox/videos/lst-0001-demo.mp4',
        '["https://minio.local/passbox/images/lst-0001-1.jpg"]'::jsonb,
        ST_GeogFromText('SRID=4326;POINT(105.8450 21.0060)'),
        'OPEN'
    ),
    (
        'LST-0002',
        'USR-SELLER-01',
        'PHONES',
        'iPhone 13 128GB VN/A cu',
        'Nguyen zin, pin 88%, man hinh khong tray xuoc.',
        8500000,
        10,
        '356938035643809',
        'Hop, cap Lightning zin',
        'S',
        'https://minio.local/passbox/videos/lst-0002-demo.mp4',
        '["https://minio.local/passbox/images/lst-0002-1.jpg"]'::jsonb,
        ST_GeogFromText('SRID=4326;POINT(105.8410 21.0030)'),
        'OPEN'
    ),
    (
        'LST-0003',
        'USR-SELLER-01',
        'HOME_APPLIANCES',
        'Noi chien khong dau Lock&Lock 5.2L',
        'Hoat dong binh thuong, long noi con chong dinh tot.',
        650000,
        20,
        NULL,
        'Khay hung dau, sach huong dan',
        'L',
        'https://minio.local/passbox/videos/lst-0003-demo.mp4',
        '["https://minio.local/passbox/images/lst-0003-1.jpg"]'::jsonb,
        ST_GeogFromText('SRID=4326;POINT(105.8475 21.0082)'),
        'OPEN'
    );

-- 7. Sample ACCEPTED Offer matching Mục 5.2.3a (OFR-0031, agreed price 300.000 VND)
INSERT INTO offers (
    offer_id, listing_id, wanted_request_id, buyer_id, seller_id, proposer_id, responder_id,
    parent_offer_id, price, round, buyer_round_count, seller_round_count,
    status, created_at, expires_at, order_deadline
) VALUES (
    'OFR-0031',
    'LST-0001',
    NULL,
    'USR-BUYER-01',
    'USR-SELLER-01',
    'USR-BUYER-01',
    'USR-SELLER-01',
    NULL,
    300000,
    1,
    1,
    0,
    'ACCEPTED',
    NOW(),
    NOW() + INTERVAL '24 hours',
    NOW() + INTERVAL '2 hours'
);

COMMIT;
