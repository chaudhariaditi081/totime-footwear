async function insertInventoryMovement(connection, { inventory, movementType, before, after, quantityChange, adminId = null, referenceType = null, referenceId = null, note = null }) {
  await connection.execute(
    `INSERT INTO inventory_movements
       (inventory_id, product_id, product_name_snapshot, sku_snapshot, size_system_snapshot,
        size_value_snapshot, color_name_snapshot, movement_type, quantity_change,
        quantity_before, quantity_after, reference_type, reference_id, note, changed_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [inventory.id, inventory.productId, inventory.productName, inventory.sku, inventory.sizeSystem,
      inventory.sizeValue, inventory.colorName, movementType, quantityChange, before, after,
      referenceType, referenceId, note, adminId],
  );
}

module.exports = { insertInventoryMovement };
