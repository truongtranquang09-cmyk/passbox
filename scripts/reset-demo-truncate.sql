-- PassBox demo: xóa dữ liệu cũ nhưng GIỮ schema và PostGIS.
-- Giữ schema giúp backend đang chạy không phải khởi động lại (OID của kiểu geography/PostGIS
-- không đổi), tránh lỗi "no spatial operator found for st_dwithin" sau khi reset.
-- Chạy trước contracts/db/seed.sql.
BEGIN;
TRUNCATE TABLE
    fee_policies,
    hub_partners,
    hubs,
    users,
    wallets,
    wallet_transactions,
    listings,
    wanted_requests,
    offers,
    swap_requests,
    orders,
    storage_slots,
    handovers,
    payments,
    disputes,
    evidences,
    reviews,
    credit_events
RESTART IDENTITY CASCADE;
COMMIT;
