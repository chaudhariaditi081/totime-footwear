const { pool } = require('../config/database');
const { HttpError } = require('../utils/http-error');
const { parseId } = require('../utils/values');

async function listNotifications(request, response, next) {
  try {
    const userId = String(request.authenticatedUser.id);
    const [[countRows], [rows]] = await Promise.all([
      pool.execute('SELECT COUNT(*) AS unreadCount FROM customer_notifications WHERE user_id = ? AND is_read = 0', [userId]),
      pool.execute(
        `SELECT id, order_id AS orderId, payment_id AS paymentId, notification_type AS type,
                title, message, is_read AS isRead, created_at AS createdAt
         FROM customer_notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100`, [userId],
      ),
    ]);
    return response.status(200).json({
      status: 'success', unreadCount: Number(countRows[0]?.unreadCount || 0),
      notifications: rows.map((row) => ({ ...row, id: String(row.id), orderId: row.orderId === null ? null : String(row.orderId), paymentId: row.paymentId === null ? null : String(row.paymentId), isRead: Boolean(row.isRead) })),
    });
  } catch (error) { return next(error); }
}

async function markNotificationRead(request, response, next) {
  try {
    const id = parseId(request.params.id);
    if (!id) throw new HttpError(400, 'Notification id must be a positive integer.');
    const [result] = await pool.execute(
      'UPDATE customer_notifications SET is_read = 1 WHERE id = ? AND user_id = ?',
      [id, String(request.authenticatedUser.id)],
    );
    if (!result.affectedRows) {
      const [rows] = await pool.execute('SELECT id FROM customer_notifications WHERE id = ? AND user_id = ?', [id, String(request.authenticatedUser.id)]);
      if (!rows[0]) throw new HttpError(404, 'Notification not found.');
    }
    return response.status(200).json({ status: 'success', message: 'Notification marked as read.' });
  } catch (error) { return next(error); }
}

module.exports = { listNotifications, markNotificationRead };
