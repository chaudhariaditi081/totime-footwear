ALTER TABLE orders
    ADD COLUMN expected_delivery_at DATE NULL AFTER internal_note;

UPDATE orders
SET expected_delivery_at = DATE_ADD(DATE(created_at), INTERVAL 7 DAY)
WHERE expected_delivery_at IS NULL;

ALTER TABLE payments
    ADD COLUMN verification_status VARCHAR(16) NOT NULL DEFAULT 'NOT_REQUIRED' AFTER customer_payment_reference,
    ADD COLUMN verification_note VARCHAR(1000) NULL AFTER verification_status,
    ADD COLUMN rejection_reason VARCHAR(500) NULL AFTER verification_note,
    ADD COLUMN reviewed_by BIGINT UNSIGNED NULL AFTER rejection_reason,
    ADD COLUMN reviewed_at TIMESTAMP(6) NULL AFTER reviewed_by,
    ADD CONSTRAINT fk_payments_reviewed_by FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL,
    ADD CONSTRAINT chk_payments_verification_status CHECK (verification_status IN ('NOT_REQUIRED', 'PENDING', 'VERIFIED', 'REJECTED'));

UPDATE payments
SET verification_status = 'PENDING'
WHERE payment_method = 'UPI' AND payment_status IN ('PENDING', 'FAILED');

CREATE TABLE order_status_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id BIGINT UNSIGNED NOT NULL,
    previous_status VARCHAR(24) NULL,
    new_status VARCHAR(24) NOT NULL,
    changed_by BIGINT UNSIGNED NULL,
    change_note VARCHAR(500) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_order_status_history_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
    CONSTRAINT fk_order_status_history_user FOREIGN KEY (changed_by) REFERENCES users (id) ON DELETE SET NULL,
    INDEX idx_order_status_history_order_created (order_id, created_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO order_status_history (order_id, previous_status, new_status, changed_by, change_note, created_at)
SELECT id, NULL, order_status, NULL, 'Status recorded during order-processing migration.', created_at
FROM orders;

CREATE TABLE customer_notifications (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    order_id BIGINT UNSIGNED NULL,
    payment_id BIGINT UNSIGNED NULL,
    notification_type VARCHAR(40) NOT NULL,
    title VARCHAR(160) NOT NULL,
    message VARCHAR(500) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_customer_notifications_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_customer_notifications_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE SET NULL,
    CONSTRAINT fk_customer_notifications_payment FOREIGN KEY (payment_id) REFERENCES payments (id) ON DELETE SET NULL,
    INDEX idx_customer_notifications_user_created (user_id, created_at, id),
    INDEX idx_customer_notifications_user_unread (user_id, is_read)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
