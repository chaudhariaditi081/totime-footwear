CREATE TABLE store_settings (
    id TINYINT UNSIGNED NOT NULL,
    store_name VARCHAR(160) NOT NULL,
    website_title VARCHAR(180) NOT NULL,
    business_logo_url VARCHAR(500) NULL,
    contact_person VARCHAR(160) NULL,
    contact_phone VARCHAR(32) NULL,
    support_email VARCHAR(254) NULL,
    whatsapp_phone VARCHAR(32) NULL,
    business_address TEXT NULL,
    announcement VARCHAR(255) NULL,
    store_description TEXT NULL,
    footer_information TEXT NULL,
    social_links JSON NOT NULL,
    estimated_delivery_days SMALLINT UNSIGNED NOT NULL DEFAULT 7,
    delivery_charge DECIMAL(10,2) NOT NULL DEFAULT 79.00,
    free_delivery_threshold DECIMAL(10,2) NULL DEFAULT 999.00,
    service_available BOOLEAN NOT NULL DEFAULT TRUE,
    cod_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    upi_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    upi_id VARCHAR(120) NULL,
    payment_instructions TEXT NULL,
    privacy_policy LONGTEXT NULL,
    terms_conditions LONGTEXT NULL,
    return_refund_policy LONGTEXT NULL,
    shipping_policy LONGTEXT NULL,
    updated_by BIGINT UNSIGNED NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT chk_store_settings_singleton CHECK (id = 1),
    CONSTRAINT chk_store_settings_estimate CHECK (estimated_delivery_days BETWEEN 1 AND 90),
    CONSTRAINT chk_store_settings_shipping CHECK (delivery_charge >= 0 AND (free_delivery_threshold IS NULL OR free_delivery_threshold >= 0)),
    CONSTRAINT fk_store_settings_updated_by FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO store_settings (
    id, store_name, website_title, contact_person, contact_phone, support_email,
    whatsapp_phone, business_address, store_description, social_links,
    estimated_delivery_days, delivery_charge, free_delivery_threshold,
    service_available, cod_enabled, upi_enabled, upi_id, payment_instructions
) VALUES (
    1, 'TIKE FOOTWEAR', 'TIKE FOOTWEAR | Premium Footwear', 'Pradeep Tike',
    '+91 98927 69060', 'support@tikefootwear.com', '+91 98927 69060',
    'Shop No. 6, Jawaharlal Road, Pant Nagar, Opposite Pant Nagar Railway Station, Ghatkopar East, Mumbai - 400075, Maharashtra, India.',
    'Comfort for every day. Confidence in every step.', JSON_OBJECT(),
    7, 79.00, 999.00, TRUE, TRUE, TRUE, '+91 98927 69060',
    'Pay using Google Pay or UPI to the configured payment contact, then enter your transaction reference. Your order remains pending until an administrator verifies the payment.'
);
