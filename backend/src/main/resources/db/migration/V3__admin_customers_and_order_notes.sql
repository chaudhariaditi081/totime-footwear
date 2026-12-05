ALTER TABLE orders
    ADD COLUMN internal_note VARCHAR(1000) NULL AFTER customer_note,
    DROP CHECK chk_orders_payment_method,
    ADD CONSTRAINT chk_orders_payment_method CHECK (payment_method IN ('COD', 'RAZORPAY', 'UPI'));

ALTER TABLE payments
    ADD COLUMN customer_payment_reference VARCHAR(80) NULL AFTER payment_status,
    DROP CHECK chk_payments_method,
    ADD CONSTRAINT chk_payments_method CHECK (payment_method IN ('COD', 'RAZORPAY', 'UPI'));
