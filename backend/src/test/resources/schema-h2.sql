CREATE ALIAS IF NOT EXISTS ST_GeogFromText FOR "com.passbox.testsupport.H2PostgisFunctions.stGeogFromText";
CREATE ALIAS IF NOT EXISTS ST_AsText FOR "com.passbox.testsupport.H2PostgisFunctions.stAsText";
CREATE ALIAS IF NOT EXISTS ST_Distance FOR "com.passbox.testsupport.H2PostgisFunctions.stDistance";
CREATE ALIAS IF NOT EXISTS ST_DWithin FOR "com.passbox.testsupport.H2PostgisFunctions.stDWithin";

CREATE TABLE IF NOT EXISTS fee_policies (
    policy_id            VARCHAR(64) PRIMARY KEY,
    fee_rate             NUMERIC(6, 4) NOT NULL,
    vat_rate             NUMERIC(6, 4) NOT NULL,
    hub_share_rate       NUMERIC(6, 4) NOT NULL,
    storage_fee_per_day  BIGINT NOT NULL,
    storage_fee_cap_rate NUMERIC(6, 4) NOT NULL,
    min_score            INTEGER NOT NULL,
    high_value_limit     BIGINT NOT NULL,
    valid_from           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by           VARCHAR(64),
    created_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hub_partners (
    partner_id        VARCHAR(64) PRIMARY KEY,
    owner_user_id     VARCHAR(64) NOT NULL UNIQUE,
    organization_name VARCHAR(255) NOT NULL,
    approval_status   VARCHAR(32) NOT NULL,
    reject_reason     CLOB,
    submitted_payload CLOB NOT NULL DEFAULT '{}',
    reviewed_by       VARCHAR(64),
    reviewed_at       TIMESTAMP WITH TIME ZONE,
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hubs (
    hub_id        VARCHAR(64) PRIMARY KEY,
    partner_id    VARCHAR(64) NOT NULL REFERENCES hub_partners(partner_id),
    name          VARCHAR(255) NOT NULL,
    address       CLOB NOT NULL,
    location      VARCHAR(128) NOT NULL,
    facilities    CLOB NOT NULL DEFAULT '[]',
    opening_hours VARCHAR(128) NOT NULL,
    total_slots   INTEGER NOT NULL,
    status        VARCHAR(32) NOT NULL,
    created_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    user_id        VARCHAR(64) PRIMARY KEY,
    full_name      VARCHAR(255) NOT NULL,
    phone          VARCHAR(32) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    cccd_encrypted CLOB,
    ekyc_status    VARCHAR(32) NOT NULL DEFAULT 'UNVERIFIED',
    role           VARCHAR(32) NOT NULL,
    hub_id         VARCHAR(64) REFERENCES hubs(hub_id),
    credit_score   INTEGER NOT NULL DEFAULT 80,
    is_active      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS wallets (
    wallet_id         VARCHAR(64) PRIMARY KEY,
    user_id           VARCHAR(64) UNIQUE REFERENCES users(user_id),
    owner_type        VARCHAR(32) NOT NULL,
    available_balance BIGINT NOT NULL DEFAULT 0 CHECK (available_balance >= 0),
    holding_balance   BIGINT NOT NULL DEFAULT 0 CHECK (holding_balance >= 0),
    updated_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
    tx_id      VARCHAR(64) PRIMARY KEY,
    wallet_id  VARCHAR(64) NOT NULL REFERENCES wallets(wallet_id),
    type       VARCHAR(32) NOT NULL,
    amount     BIGINT NOT NULL CHECK (amount > 0),
    direction  VARCHAR(16) NOT NULL,
    ref        VARCHAR(128) NOT NULL,
    note       CLOB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS listings (
    listing_id     VARCHAR(64) PRIMARY KEY,
    seller_id      VARCHAR(64) NOT NULL REFERENCES users(user_id),
    category       VARCHAR(32) NOT NULL,
    title          VARCHAR(255) NOT NULL,
    description    CLOB,
    price          BIGINT NOT NULL CHECK (price > 0),
    wear_percent   INTEGER NOT NULL,
    serial_or_imei VARCHAR(128),
    accessories    CLOB NOT NULL,
    size_class     VARCHAR(4) NOT NULL,
    video_url      CLOB NOT NULL,
    image_urls     CLOB NOT NULL DEFAULT '[]',
    location       VARCHAR(128) NOT NULL,
    status         VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS wanted_requests (
    request_id VARCHAR(64) PRIMARY KEY,
    buyer_id   VARCHAR(64) NOT NULL REFERENCES users(user_id),
    category   VARCHAR(32) NOT NULL,
    title      VARCHAR(255) NOT NULL,
    specs      CLOB NOT NULL,
    budget     BIGINT NOT NULL CHECK (budget > 0),
    location   VARCHAR(128),
    status     VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS offers (
    offer_id           VARCHAR(64) PRIMARY KEY,
    listing_id         VARCHAR(64) NOT NULL REFERENCES listings(listing_id),
    wanted_request_id  VARCHAR(64) REFERENCES wanted_requests(request_id),
    buyer_id           VARCHAR(64) NOT NULL REFERENCES users(user_id),
    seller_id          VARCHAR(64) NOT NULL REFERENCES users(user_id),
    proposer_id        VARCHAR(64) NOT NULL REFERENCES users(user_id),
    responder_id       VARCHAR(64) NOT NULL REFERENCES users(user_id),
    parent_offer_id    VARCHAR(64) REFERENCES offers(offer_id),
    price              BIGINT NOT NULL CHECK (price > 0),
    round              INTEGER NOT NULL,
    buyer_round_count  INTEGER NOT NULL DEFAULT 0,
    seller_round_count INTEGER NOT NULL DEFAULT 0,
    status             VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    created_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at         TIMESTAMP WITH TIME ZONE NOT NULL,
    order_deadline     TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS swap_requests (
    swap_id            VARCHAR(64) PRIMARY KEY,
    proposer_id        VARCHAR(64) NOT NULL REFERENCES users(user_id),
    offered_listing_id VARCHAR(64) NOT NULL REFERENCES listings(listing_id),
    target_listing_id  VARCHAR(64) NOT NULL REFERENCES listings(listing_id),
    top_up_amount      BIGINT NOT NULL DEFAULT 0,
    status             VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    created_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
    order_id                 VARCHAR(64) PRIMARY KEY,
    offer_id                 VARCHAR(64) NOT NULL UNIQUE REFERENCES offers(offer_id),
    listing_id               VARCHAR(64) NOT NULL REFERENCES listings(listing_id),
    buyer_id                 VARCHAR(64) NOT NULL REFERENCES users(user_id),
    seller_id                VARCHAR(64) NOT NULL REFERENCES users(user_id),
    fee_policy_id            VARCHAR(64) NOT NULL REFERENCES fee_policies(policy_id),
    agreed_price             BIGINT NOT NULL,
    platform_fee             BIGINT NOT NULL,
    vat                      BIGINT NOT NULL,
    total_amount             BIGINT NOT NULL,
    storage_fee              BIGINT NOT NULL DEFAULT 0,
    status                   VARCHAR(32) NOT NULL DEFAULT 'PENDING_PAYMENT',
    created_at               TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    payment_expires_at       TIMESTAMP WITH TIME ZONE NOT NULL,
    seller_deadline          TIMESTAMP WITH TIME ZONE,
    buyer_deadline           TIMESTAMP WITH TIME ZONE,
    inspection_deadline      TIMESTAMP WITH TIME ZONE,
    hold_until               TIMESTAMP WITH TIME ZONE,
    return_deadline          TIMESTAMP WITH TIME ZONE,
    evidence_return_deadline TIMESTAMP WITH TIME ZONE,
    idempotency_key          VARCHAR(128) UNIQUE
);

CREATE TABLE IF NOT EXISTS storage_slots (
    slot_id          VARCHAR(64) PRIMARY KEY,
    hub_id           VARCHAR(64) NOT NULL REFERENCES hubs(hub_id),
    code             VARCHAR(32) NOT NULL,
    size             VARCHAR(4) NOT NULL,
    status           VARCHAR(16) NOT NULL DEFAULT 'FREE',
    current_order_id VARCHAR(64) UNIQUE REFERENCES orders(order_id)
);

CREATE TABLE IF NOT EXISTS handovers (
    handover_id    VARCHAR(64) PRIMARY KEY,
    order_id       VARCHAR(64) NOT NULL UNIQUE REFERENCES orders(order_id),
    type           VARCHAR(16) NOT NULL,
    hub_id         VARCHAR(64) REFERENCES hubs(hub_id),
    slot_id        VARCHAR(64) REFERENCES storage_slots(slot_id),
    pickup_code    VARCHAR(32),
    seal_code      VARCHAR(64),
    qr_token       VARCHAR(128) UNIQUE,
    qr_consumed_at TIMESTAMP WITH TIME ZONE,
    checked_in_at  TIMESTAMP WITH TIME ZONE,
    picked_up_at   TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS payments (
    payment_id      VARCHAR(64) PRIMARY KEY,
    purpose         VARCHAR(24) NOT NULL DEFAULT 'ORDER_ESCROW',
    order_id        VARCHAR(64) REFERENCES orders(order_id),
    user_id         VARCHAR(64) NOT NULL REFERENCES users(user_id),
    method          VARCHAR(16) NOT NULL,
    amount          BIGINT NOT NULL,
    status          VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    transaction_ref VARCHAR(128) UNIQUE,
    qr_content      CLOB,
    idempotency_key VARCHAR(128) UNIQUE,
    expires_at      TIMESTAMP WITH TIME ZONE,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    paid_at         TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS disputes (
    dispute_id      VARCHAR(64) PRIMARY KEY,
    order_id        VARCHAR(64) NOT NULL UNIQUE REFERENCES orders(order_id),
    opened_by       VARCHAR(64) NOT NULL REFERENCES users(user_id),
    reason          CLOB NOT NULL,
    status          VARCHAR(32) NOT NULL,
    item_at_hub     BOOLEAN NOT NULL DEFAULT TRUE,
    decision        VARCHAR(32),
    decision_reason CLOB,
    refund_amount   BIGINT,
    penalized_party VARCHAR(16),
    decided_by      VARCHAR(64) REFERENCES users(user_id),
    decided_at      TIMESTAMP WITH TIME ZONE,
    appeal_until    TIMESTAMP WITH TIME ZONE,
    appealed_by     VARCHAR(64) REFERENCES users(user_id),
    appeal_reason   CLOB,
    appealed_at     TIMESTAMP WITH TIME ZONE,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS evidences (
    evidence_id VARCHAR(64) PRIMARY KEY,
    dispute_id  VARCHAR(64) REFERENCES disputes(dispute_id),
    order_id    VARCHAR(64) NOT NULL REFERENCES orders(order_id),
    uploaded_by VARCHAR(64) NOT NULL REFERENCES users(user_id),
    type        VARCHAR(32) NOT NULL,
    url         CLOB NOT NULL,
    note        CLOB,
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reviews (
    review_id   VARCHAR(64) PRIMARY KEY,
    order_id    VARCHAR(64) NOT NULL REFERENCES orders(order_id),
    reviewer_id VARCHAR(64) NOT NULL REFERENCES users(user_id),
    reviewee_id VARCHAR(64) NOT NULL REFERENCES users(user_id),
    stars       INTEGER NOT NULL,
    comment     CLOB,
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS credit_events (
    event_id   VARCHAR(64) PRIMARY KEY,
    user_id    VARCHAR(64) NOT NULL REFERENCES users(user_id),
    order_id   VARCHAR(64) REFERENCES orders(order_id),
    delta      INTEGER NOT NULL,
    reason     VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
