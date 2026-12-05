async function addOrderStatusHistory(connection, { orderId, previousStatus, newStatus, changedBy, note = null }) {
  await connection.execute(
    `INSERT INTO order_status_history (order_id, previous_status, new_status, changed_by, change_note)
     VALUES (?, ?, ?, ?, ?)`,
    [orderId, previousStatus, newStatus, changedBy || null, note],
  );
}

async function addCustomerNotification(connection, { userId, orderId, paymentId = null, type, title, message }) {
  if (!userId) return;
  await connection.execute(
    `INSERT INTO customer_notifications (user_id, order_id, payment_id, notification_type, title, message)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, orderId || null, paymentId, type, title, message],
  );
}

module.exports = { addOrderStatusHistory, addCustomerNotification };
