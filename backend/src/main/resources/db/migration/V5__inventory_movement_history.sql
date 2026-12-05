CREATE TABLE inventory_movements (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    inventory_id BIGINT UNSIGNED NULL,
    product_id BIGINT UNSIGNED NOT NULL,
    product_name_snapshot VARCHAR(180) NOT NULL,
    sku_snapshot VARCHAR(80) NOT NULL,
    size_system_snapshot VARCHAR(12) NOT NULL,
    size_value_snapshot DECIMAL(4,1) NOT NULL,
    color_name_snapshot VARCHAR(60) NOT NULL,
    movement_type VARCHAR(32) NOT NULL,
    quantity_change DECIMAL(10,2) NOT NULL,
    quantity_before DECIMAL(10,2) NOT NULL,
    quantity_after DECIMAL(10,2) NOT NULL,
    reference_type VARCHAR(24) NULL,
    reference_id BIGINT UNSIGNED NULL,
    note VARCHAR(500) NULL,
    changed_by BIGINT UNSIGNED NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_inventory_movements_inventory FOREIGN KEY (inventory_id) REFERENCES inventory (id) ON DELETE SET NULL,
    CONSTRAINT fk_inventory_movements_user FOREIGN KEY (changed_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_inventory_movement_type CHECK (movement_type IN (
        'OPENING', 'STOCK_ADDED', 'STOCK_REMOVED', 'STOCK_SET', 'MARK_UNAVAILABLE',
        'ORDER_PLACED', 'CANCEL_RESTOCK', 'THRESHOLD_UPDATED'
    )),
    CONSTRAINT chk_inventory_movement_quantities CHECK (
        quantity_before >= 0 AND quantity_after >= 0
    ),
    UNIQUE KEY uq_inventory_movement_reference (reference_type, reference_id, inventory_id, movement_type),
    INDEX idx_inventory_movements_product_created (product_id, created_at, id),
    INDEX idx_inventory_movements_inventory_created (inventory_id, created_at, id),
    INDEX idx_inventory_movements_type_created (movement_type, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO inventory_movements (
    inventory_id, product_id, product_name_snapshot, sku_snapshot, size_system_snapshot,
    size_value_snapshot, color_name_snapshot, movement_type, quantity_change,
    quantity_before, quantity_after, reference_type, note, created_at
)
SELECT i.id, i.product_id, p.name, i.sku, ps.size_system, ps.size_value, pc.color_name,
       'OPENING', i.stock_quantity, 0, i.stock_quantity, 'MIGRATION',
       'Opening stock recorded when inventory movement tracking was enabled.', i.created_at
FROM inventory i
JOIN products p ON p.id = i.product_id
JOIN product_sizes ps ON ps.id = i.product_size_id AND ps.product_id = i.product_id
JOIN product_colors pc ON pc.id = i.product_color_id AND pc.product_id = i.product_id;
