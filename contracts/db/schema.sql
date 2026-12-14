-- PassBox PostgreSQL 16 + PostGIS Schema Contract
-- Sources: Bảng 4.3 (18 thực thể), Bảng 4.4 (Quan hệ và toàn vẹn),
--          Bảng 4.6 (Order states), Mục 5.1.3 & 5.1.4 (PostgreSQL 16 + PostGIS, GiST)
-- Decisions referenced: D-02, D-03, D-04, D-07, D-11, D-13, D-14, D-16, D-17, D-18, D-19, D-20, D-21, D-22

CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. FeePolicy (Bảng 4.3, QT03, QT09, QT13, QT17; x-decision: D-04)
CREATE TABLE fee_policies (
    policy_id            VARCHAR(64) PRIMARY KEY,
    fee_rate             NUMERIC(6, 4) NOT NULL CHECK (fee_rate >= 0 AND fee_rate <= 1),
    vat_rate             NUMERIC(6, 4) NOT NULL CHECK (vat_rate >= 0 AND vat_rate <= 1),
    hub_share_rate       NUMERIC(6, 4) NOT NULL CHECK (hub_share_rate >= 0 AND hub_share_rate <= 1),
    storage_fee_per_day  BIGINT NOT NULL CHECK (storage_fee_per_day >= 0),
    storage_fee_cap_rate NUMERIC(6, 4) NOT NULL CHECK (storage_fee_cap_rate >= 0 AND storage_fee_cap_rate <= 1),
    min_score            INTEGER NOT NULL CHECK (min_score >= 0),
    high_value_limit     BIGINT NOT NULL CHECK (high_value_limit >= 0),
    valid_from           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by           VARCHAR(64),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. HubPartner (Bảng 4.3, P07, FR09, FR10; x-decision: D-21)
-- Note: owner_user_id FK added after users table is created to avoid circular DDL order.
CREATE TABLE hub_partners (
    partner_id        VARCHAR(64) PRIMARY KEY,
    owner_user_id     VARCHAR(64) NOT NULL UNIQUE,
    organization_name VARCHAR(255) NOT NULL,
    approval_status   VARCHAR(32) NOT NULL CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    reject_reason     TEXT,
    submitted_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    reviewed_by       VARCHAR(64),
    reviewed_at       TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Hub (Bảng 4.3, QT14, NFR01; x-decision: D-22)
CREATE TABLE hubs (
    hub_id         VARCHAR(64) PRIMARY KEY,
    partner_id     VARCHAR(64) NOT NULL REFERENCES hub_partners(partner_id),
    name           VARCHAR(255) NOT NULL,
    address        TEXT NOT NULL,
    location       GEOGRAPHY(Point, 4326) NOT NULL,
    facilities     JSONB NOT NULL DEFAULT '[]'::jsonb,
    opening_hours  VARCHAR(128) NOT NULL,
    total_slots    INTEGER NOT NULL CHECK (total_slots >= 0),
    status         VARCHAR(32) NOT NULL CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_hubs_location_gist ON hubs USING GIST (location);
CREATE INDEX idx_hubs_status ON hubs (status);

-- 4. User (Bảng 4.3, QT01, QT13, UC26; x-decision: D-19, D-22)
CREATE TABLE users (
    user_id        VARCHAR(64) PRIMARY KEY,
    full_name      VARCHAR(255) NOT NULL,
    phone          VARCHAR(32) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    cccd_encrypted TEXT,
    ekyc_status    VARCHAR(32) NOT NULL DEFAULT 'UNVERIFIED'
                   CHECK (ekyc_status IN ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED')),
    role           VARCHAR(32) NOT NULL
                   CHECK (role IN ('USER', 'PARTNER', 'HUB_STAFF', 'ADMIN', 'ARBITRATOR')),
    hub_id         VARCHAR(64) REFERENCES hubs(hub_id),
    credit_score   INTEGER NOT NULL DEFAULT 80,
    is_active      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_hub_staff_has_hub CHECK (role <> 'HUB_STAFF' OR hub_id IS NOT NULL)
);

ALTER TABLE hub_partners
    ADD CONSTRAINT fk_hub_partners_owner FOREIGN KEY (owner_user_id) REFERENCES users(user_id),
    ADD CONSTRAINT fk_hub_partners_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(user_id);

ALTER TABLE fee_policies
    ADD CONSTRAINT fk_fee_policies_created_by FOREIGN KEY (created_by) REFERENCES users(user_id);

-- 5. Wallet (Bảng 4.3, Bảng 4.4, NFR05; x-decision: D-17)
CREATE TABLE wallets (
    wallet_id         VARCHAR(64) PRIMARY KEY,
    user_id           VARCHAR(64) UNIQUE REFERENCES users(user_id),
    owner_type        VARCHAR(32) NOT NULL CHECK (owner_type IN ('USER', 'PLATFORM')),
    available_balance BIGINT NOT NULL DEFAULT 0 CHECK (available_balance >= 0),
    holding_balance   BIGINT NOT NULL DEFAULT 0 CHECK (holding_balance >= 0),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_wallet_owner_match CHECK (
        (owner_type = 'USER' AND user_id IS NOT NULL) OR
        (owner_type = 'PLATFORM' AND user_id IS NULL)
    )
);

CREATE UNIQUE INDEX uq_wallets_single_platform ON wallets (owner_type) WHERE owner_type = 'PLATFORM';

-- 6. WalletTransaction (Bảng 4.3, Bảng 4.4, QT10, NFR05 - append-only)
CREATE TABLE wallet_transactions (
    tx_id      VARCHAR(64) PRIMARY KEY,
    wallet_id  VARCHAR(64) NOT NULL REFERENCES wallets(wallet_id),
    type       VARCHAR(32) NOT NULL CHECK (type IN (
        'TOPUP', 'WITHDRAW', 'HOLD', 'RELEASE', 'REFUND',
        'FEE', 'HUB_SHARE', 'STORAGE_FEE', 'PENALTY'
    )),
    amount     BIGINT NOT NULL CHECK (amount > 0),
    direction  VARCHAR(16) NOT NULL CHECK (direction IN ('CREDIT', 'DEBIT', 'HOLD_LOCK', 'HOLD_RELEASE')),
    ref        VARCHAR(128) NOT NULL,
    note       TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_wallet_transactions_wallet_created ON wallet_transactions (wallet_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_wallet_tx_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'wallet_transactions is append-only; % is forbidden', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_wallet_transactions_immutable
    BEFORE UPDATE OR DELETE ON wallet_transactions
    FOR EACH ROW EXECUTE FUNCTION prevent_wallet_tx_mutation();

-- 7. Listing (Bảng 4.3, QT02, NFR01; x-decision: D-20)
CREATE TABLE listings (
    listing_id      VARCHAR(64) PRIMARY KEY,
    seller_id       VARCHAR(64) NOT NULL REFERENCES users(user_id),
    category        VARCHAR(32) NOT NULL CHECK (category IN (
        'ELECTRONICS', 'COMPUTERS', 'PHONES', 'HOME_APPLIANCES', 'FASHION', 'OTHER'
    )),
    title           VARCHAR(255) NOT NULL,
    description     TEXT,
    price           BIGINT NOT NULL CHECK (price > 0),
    wear_percent    INTEGER NOT NULL CHECK (wear_percent >= 0 AND wear_percent <= 100),
    serial_or_imei  VARCHAR(128),
    accessories     TEXT NOT NULL,
    size_class      VARCHAR(4) NOT NULL CHECK (size_class IN ('S', 'M', 'L')),
    video_url       TEXT NOT NULL,
    image_urls      JSONB NOT NULL DEFAULT '[]'::jsonb,
    location        GEOGRAPHY(Point, 4326) NOT NULL,
    status          VARCHAR(32) NOT NULL DEFAULT 'OPEN'
                    CHECK (status IN ('OPEN', 'RESERVED', 'SOLD', 'CLOSED')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_electronic_serial CHECK (
        category NOT IN ('ELECTRONICS', 'COMPUTERS', 'PHONES') OR
        (serial_or_imei IS NOT NULL AND LENGTH(TRIM(serial_or_imei)) > 0)
    )
);

CREATE INDEX idx_listings_location_gist ON listings USING GIST (location);
CREATE INDEX idx_listings_status_category ON listings (status, category);

-- 8. WantedRequest (Bảng 4.3, FR07, UC07; x-decision: D-22)
CREATE TABLE wanted_requests (
    request_id  VARCHAR(64) PRIMARY KEY,
    buyer_id    VARCHAR(64) NOT NULL REFERENCES users(user_id),
    category    VARCHAR(32) NOT NULL CHECK (category IN (
        'ELECTRONICS', 'COMPUTERS', 'PHONES', 'HOME_APPLIANCES', 'FASHION', 'OTHER'
    )),
    title       VARCHAR(255) NOT NULL,
    specs       TEXT NOT NULL,
    budget      BIGINT NOT NULL CHECK (budget > 0),
    location    GEOGRAPHY(Point, 4326),
    status      VARCHAR(32) NOT NULL DEFAULT 'OPEN'
                CHECK (status IN ('OPEN', 'FULFILLED', 'CLOSED')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Offer (Bảng 4.3, Bảng 4.4, QT05; x-decision: D-16)
CREATE TABLE offers (
    offer_id           VARCHAR(64) PRIMARY KEY,
    listing_id         VARCHAR(64) NOT NULL REFERENCES listings(listing_id),
    wanted_request_id  VARCHAR(64) REFERENCES wanted_requests(request_id),
    buyer_id           VARCHAR(64) NOT NULL REFERENCES users(user_id),
    seller_id          VARCHAR(64) NOT NULL REFERENCES users(user_id),
    proposer_id        VARCHAR(64) NOT NULL REFERENCES users(user_id),
    responder_id       VARCHAR(64) NOT NULL REFERENCES users(user_id),
    parent_offer_id    VARCHAR(64) REFERENCES offers(offer_id),
    price              BIGINT NOT NULL CHECK (price > 0),
    round              INTEGER NOT NULL CHECK (round >= 1 AND round <= 6),
    buyer_round_count  INTEGER NOT NULL DEFAULT 0 CHECK (buyer_round_count >= 0 AND buyer_round_count <= 3),
    seller_round_count INTEGER NOT NULL DEFAULT 0 CHECK (seller_round_count >= 0 AND seller_round_count <= 3),
    status             VARCHAR(32) NOT NULL DEFAULT 'PENDING'
                       CHECK (status IN ('PENDING', 'ACCEPTED', 'DECLINED', 'COUNTERED', 'EXPIRED', 'CONSUMED')),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at         TIMESTAMPTZ NOT NULL,
    order_deadline     TIMESTAMPTZ,
    CONSTRAINT chk_offer_parties_distinct CHECK (buyer_id <> seller_id AND proposer_id <> responder_id)
);

CREATE UNIQUE INDEX uq_offers_one_accepted_per_listing
    ON offers (listing_id) WHERE status = 'ACCEPTED';

-- 10. SwapRequest (Bảng 4.3, FR08, UC09; x-decision: D-18, D-22)
CREATE TABLE swap_requests (
    swap_id            VARCHAR(64) PRIMARY KEY,
    proposer_id        VARCHAR(64) NOT NULL REFERENCES users(user_id),
    offered_listing_id VARCHAR(64) NOT NULL REFERENCES listings(listing_id),
    target_listing_id  VARCHAR(64) NOT NULL REFERENCES listings(listing_id),
    top_up_amount      BIGINT NOT NULL DEFAULT 0 CHECK (top_up_amount >= 0),
    status             VARCHAR(32) NOT NULL DEFAULT 'PENDING'
                       CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED')),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_swap_distinct_listings CHECK (offered_listing_id <> target_listing_id)
);

-- 11. Order (Bảng 4.3, Bảng 4.4, Bảng 4.6, QT03, QT04, QT07; x-decision: D-02, D-03, D-14)
CREATE TABLE orders (
    order_id                 VARCHAR(64) PRIMARY KEY,
    offer_id                 VARCHAR(64) NOT NULL UNIQUE REFERENCES offers(offer_id),
    listing_id               VARCHAR(64) NOT NULL REFERENCES listings(listing_id),
    buyer_id                 VARCHAR(64) NOT NULL REFERENCES users(user_id),
    seller_id                VARCHAR(64) NOT NULL REFERENCES users(user_id),
    fee_policy_id            VARCHAR(64) NOT NULL REFERENCES fee_policies(policy_id),
    agreed_price             BIGINT NOT NULL CHECK (agreed_price > 0),
    platform_fee             BIGINT NOT NULL CHECK (platform_fee >= 0),
    vat                      BIGINT NOT NULL CHECK (vat >= 0),
    total_amount             BIGINT NOT NULL CHECK (total_amount = agreed_price + platform_fee + vat),
    storage_fee              BIGINT NOT NULL DEFAULT 0 CHECK (storage_fee >= 0),
    status                   VARCHAR(32) NOT NULL DEFAULT 'PENDING_PAYMENT' CHECK (status IN (
        'PENDING_PAYMENT', 'ESCROWED', 'STORED', 'INSPECTING',
        'HOLDING', 'DISPUTED', 'RETURNING',
        'COMPLETED', 'REFUNDED', 'CANCELLED'
    )),
    created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    payment_expires_at       TIMESTAMPTZ NOT NULL,
    seller_deadline          TIMESTAMPTZ,
    buyer_deadline           TIMESTAMPTZ,
    inspection_deadline      TIMESTAMPTZ,
    hold_until               TIMESTAMPTZ,
    return_deadline          TIMESTAMPTZ,
    evidence_return_deadline TIMESTAMPTZ,
    idempotency_key          VARCHAR(128) UNIQUE,
    CONSTRAINT chk_order_buyer_not_seller CHECK (buyer_id <> seller_id)
);

-- Partial unique index: mỗi tin đăng chỉ có tối đa 1 Order đang xử lý (QT07)
CREATE UNIQUE INDEX uq_orders_one_active_per_listing
    ON orders (listing_id)
    WHERE status NOT IN ('COMPLETED', 'REFUNDED', 'CANCELLED');

CREATE INDEX idx_orders_status_deadlines ON orders (status, payment_expires_at, seller_deadline, buyer_deadline, hold_until, return_deadline);

-- 12. StorageSlot (Bảng 4.3, Bảng 4.4, QT14 - mỗi ngăn Hub chứa 1 đơn tại một thời điểm)
CREATE TABLE storage_slots (
    slot_id          VARCHAR(64) PRIMARY KEY,
    hub_id           VARCHAR(64) NOT NULL REFERENCES hubs(hub_id),
    code             VARCHAR(32) NOT NULL,
    size             VARCHAR(4) NOT NULL CHECK (size IN ('S', 'M', 'L')),
    status           VARCHAR(16) NOT NULL DEFAULT 'FREE' CHECK (status IN ('FREE', 'OCCUPIED')),
    current_order_id VARCHAR(64) UNIQUE REFERENCES orders(order_id),
    CONSTRAINT uq_storage_slot_hub_code UNIQUE (hub_id, code),
    CONSTRAINT chk_slot_occupancy CHECK (
        (status = 'FREE' AND current_order_id IS NULL) OR
        (status = 'OCCUPIED' AND current_order_id IS NOT NULL)
    )
);

-- 13. Handover (Bảng 4.3, Bảng 4.4)
CREATE TABLE handovers (
    handover_id    VARCHAR(64) PRIMARY KEY,
    order_id       VARCHAR(64) NOT NULL UNIQUE REFERENCES orders(order_id),
    type           VARCHAR(16) NOT NULL CHECK (type IN ('HUB', 'P2P')),
    hub_id         VARCHAR(64) REFERENCES hubs(hub_id),
    slot_id        VARCHAR(64) REFERENCES storage_slots(slot_id),
    pickup_code    VARCHAR(32),
    seal_code      VARCHAR(64),
    qr_token       VARCHAR(128) UNIQUE,
    qr_consumed_at TIMESTAMPTZ,
    checked_in_at  TIMESTAMPTZ,
    picked_up_at   TIMESTAMPTZ,
    CONSTRAINT chk_handover_hub_required CHECK (
        (type = 'HUB' AND hub_id IS NOT NULL) OR
        (type = 'P2P' AND hub_id IS NULL)
    )
);

-- 14. Payment (Bảng 4.3, Bảng 4.4, UC22; x-decision: D-17)
CREATE TABLE payments (
    payment_id      VARCHAR(64) PRIMARY KEY,
    purpose         VARCHAR(24) NOT NULL DEFAULT 'ORDER_ESCROW' CHECK (purpose IN ('ORDER_ESCROW', 'TOPUP')),
    order_id        VARCHAR(64) REFERENCES orders(order_id),
    user_id         VARCHAR(64) NOT NULL REFERENCES users(user_id),
    method          VARCHAR(16) NOT NULL CHECK (method IN ('QR', 'WALLET')),
    amount          BIGINT NOT NULL CHECK (amount > 0),
    status          VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID', 'EXPIRED', 'FAILED')),
    transaction_ref VARCHAR(128) UNIQUE,
    qr_content      TEXT,
    idempotency_key VARCHAR(128) UNIQUE,
    expires_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    paid_at         TIMESTAMPTZ,
    CONSTRAINT chk_payment_order_for_escrow CHECK (
        (purpose = 'ORDER_ESCROW' AND order_id IS NOT NULL) OR
        (purpose = 'TOPUP' AND order_id IS NULL)
    )
);

-- Tối đa 1 Payment PAID mỗi Order (Bảng 4.4)
CREATE UNIQUE INDEX uq_payments_one_paid_per_order
    ON payments (order_id)
    WHERE status = 'PAID' AND order_id IS NOT NULL;

-- 15. Dispute (Bảng 4.3, Bảng 4.4, UC20; x-decision: D-11, D-13)
CREATE TABLE disputes (
    dispute_id       VARCHAR(64) PRIMARY KEY,
    order_id         VARCHAR(64) NOT NULL UNIQUE REFERENCES orders(order_id),
    opened_by        VARCHAR(64) NOT NULL REFERENCES users(user_id),
    reason           TEXT NOT NULL,
    status           VARCHAR(32) NOT NULL CHECK (status IN (
        'OPEN', 'AWAITING_RETURN', 'AWAITING_EVIDENCE', 'DECIDED', 'APPEALED', 'CLOSED'
    )),
    item_at_hub      BOOLEAN NOT NULL DEFAULT TRUE,
    decision         VARCHAR(32) CHECK (decision IN ('REFUND_BUYER', 'RELEASE_SELLER', 'PARTIAL_REFUND')),
    decision_reason  TEXT,
    refund_amount    BIGINT CHECK (refund_amount IS NULL OR refund_amount > 0),
    penalized_party  VARCHAR(16) CHECK (penalized_party IN ('SELLER', 'BUYER', 'HUB', 'NONE')),
    decided_by       VARCHAR(64) REFERENCES users(user_id),
    decided_at       TIMESTAMPTZ,
    appeal_until     TIMESTAMPTZ,
    appealed_by      VARCHAR(64) REFERENCES users(user_id),
    appeal_reason    TEXT,
    appealed_at      TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Evidence (Bảng 4.3, Bảng 4.4)
CREATE TABLE evidences (
    evidence_id  VARCHAR(64) PRIMARY KEY,
    dispute_id   VARCHAR(64) REFERENCES disputes(dispute_id),
    order_id     VARCHAR(64) NOT NULL REFERENCES orders(order_id),
    uploaded_by  VARCHAR(64) NOT NULL REFERENCES users(user_id),
    type         VARCHAR(32) NOT NULL CHECK (type IN (
        'HUB_REPORT', 'CHECKIN_PHOTO', 'BUYER_VIDEO', 'CHAT_LOG', 'PHOTO'
    )),
    url          TEXT NOT NULL,
    note         TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. Review (Bảng 4.3, Bảng 4.4 - mỗi bên đánh giá 1 lần sau COMPLETED)
CREATE TABLE reviews (
    review_id   VARCHAR(64) PRIMARY KEY,
    order_id    VARCHAR(64) NOT NULL REFERENCES orders(order_id),
    reviewer_id VARCHAR(64) NOT NULL REFERENCES users(user_id),
    reviewee_id VARCHAR(64) NOT NULL REFERENCES users(user_id),
    stars       INTEGER NOT NULL CHECK (stars >= 1 AND stars <= 5),
    comment     TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_review_one_per_party_per_order UNIQUE (order_id, reviewer_id),
    CONSTRAINT chk_review_distinct_parties CHECK (reviewer_id <> reviewee_id)
);

-- 18. CreditEvent (Bảng 4.3, Bảng 4.4, QT13, UC24)
CREATE TABLE credit_events (
    event_id   VARCHAR(64) PRIMARY KEY,
    user_id    VARCHAR(64) NOT NULL REFERENCES users(user_id),
    order_id   VARCHAR(64) REFERENCES orders(order_id),
    delta      INTEGER NOT NULL,
    reason     VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_credit_events_user ON credit_events (user_id, created_at DESC);
