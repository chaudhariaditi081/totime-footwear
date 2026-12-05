const { pool } = require('../config/database');
const { HttpError } = require('../utils/http-error');

const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'];

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

async function getRange(query) {
  const allowed = new Set(['dateFrom', 'dateTo', 'granularity']);
  const unknown = Object.keys(query).find((key) => !allowed.has(key));
  if (unknown) throw new HttpError(400, `Unsupported analytics filter: ${unknown}.`);
  for (const field of ['dateFrom', 'dateTo']) {
    if (query[field] !== undefined && !validDate(query[field])) throw new HttpError(400, `${field} must be a valid date in YYYY-MM-DD format.`);
  }
  if (query.dateFrom && query.dateTo && query.dateFrom > query.dateTo) throw new HttpError(400, 'dateFrom cannot be after dateTo.');
  const granularity = query.granularity || 'day';
  if (!['day', 'week', 'month'].includes(granularity)) throw new HttpError(400, 'granularity must be day, week, or month.');

  const [[todayRow]] = await pool.query("SELECT DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d') AS today");
  const today = todayRow.today;
  const defaultFrom = new Date(`${today}T00:00:00Z`);
  defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 29);
  if (!query.dateFrom && query.dateTo) {
    defaultFrom.setTime(Date.parse(`${query.dateTo}T00:00:00Z`));
    defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 29);
  }
  const dateFrom = query.dateFrom || defaultFrom.toISOString().slice(0, 10);
  const dateTo = query.dateTo || today;
  if (dateFrom > dateTo) throw new HttpError(400, 'dateFrom cannot be after dateTo.');
  const days = (Date.parse(`${dateTo}T00:00:00Z`) - Date.parse(`${dateFrom}T00:00:00Z`)) / 86400000;
  if (days > 3660) throw new HttpError(400, 'Date range cannot exceed 10 years.');
  return { dateFrom, dateTo, granularity };
}

function rowsToObjects(rows, keyName = 'name') {
  return rows.map((row) => ({
    ...row,
    [keyName]: row[keyName],
    quantity: row.quantity === undefined ? undefined : Number(row.quantity),
    orders: row.orders === undefined ? undefined : Number(row.orders),
    customers: row.customers === undefined ? undefined : Number(row.customers),
  }));
}

function enumerateBuckets(range) {
  const cursor = new Date(`${range.dateFrom}T00:00:00Z`);
  const end = new Date(`${range.dateTo}T00:00:00Z`);
  if (range.granularity === 'week') cursor.setUTCDate(cursor.getUTCDate() - ((cursor.getUTCDay() + 6) % 7));
  if (range.granularity === 'month') cursor.setUTCDate(1);
  const buckets = [];
  while (cursor <= end) {
    buckets.push(range.granularity === 'month'
      ? cursor.toISOString().slice(0, 7)
      : cursor.toISOString().slice(0, 10));
    if (range.granularity === 'month') cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + (range.granularity === 'week' ? 7 : 1));
  }
  return buckets;
}

async function getAnalytics(request, response, next) {
  try {
    const range = await getRange(request.query);
    const dates = [range.dateFrom, range.dateTo];
    const bucketSql = range.granularity === 'month'
      ? "DATE_FORMAT(bucket_date, '%Y-%m')"
      : range.granularity === 'week'
        ? "DATE_FORMAT(DATE_SUB(bucket_date, INTERVAL WEEKDAY(bucket_date) DAY), '%Y-%m-%d')"
        : "DATE_FORMAT(bucket_date, '%Y-%m-%d')";

    const [summaryRows, trendRows, orderTrendRows, statusRows, paymentRows, productRows, leastProductRows, sizeRows, colorRows, customerRows, topCustomerRows] = await Promise.all([
      pool.query(`
        SELECT
          COALESCE(SUM(CASE WHEN p.payment_status = 'CAPTURED' AND (p.payment_method <> 'UPI' OR p.verification_status = 'VERIFIED') THEN p.amount ELSE 0 END), 0) AS totalRevenue,
          COALESCE(SUM(CASE WHEN p.payment_status = 'CAPTURED' AND (p.payment_method <> 'UPI' OR p.verification_status = 'VERIFIED') AND DATE(p.paid_at) = CURRENT_DATE THEN p.amount ELSE 0 END), 0) AS todaysRevenue,
          COALESCE(SUM(CASE WHEN p.payment_status = 'CAPTURED' AND (p.payment_method <> 'UPI' OR p.verification_status = 'VERIFIED') AND YEARWEEK(p.paid_at, 3) = YEARWEEK(CURRENT_DATE, 3) THEN p.amount ELSE 0 END), 0) AS thisWeekRevenue,
          COALESCE(SUM(CASE WHEN p.payment_status = 'CAPTURED' AND (p.payment_method <> 'UPI' OR p.verification_status = 'VERIFIED') AND YEAR(p.paid_at) = YEAR(CURRENT_DATE) AND MONTH(p.paid_at) = MONTH(CURRENT_DATE) THEN p.amount ELSE 0 END), 0) AS thisMonthRevenue,
          COUNT(DISTINCT CASE WHEN p.payment_status = 'CAPTURED' AND (p.payment_method <> 'UPI' OR p.verification_status = 'VERIFIED') THEN p.order_id END) AS paidOrders,
          COALESCE(SUM(p.payment_status = 'PENDING' AND o.order_status <> 'CANCELLED'), 0) AS pendingPayments,
          (SELECT COUNT(*) FROM orders) AS totalOrders
        FROM payments p JOIN orders o ON o.id = p.order_id`),
      pool.query(`
        SELECT ${bucketSql.replaceAll('bucket_date', 'DATE(paid_at)')} AS bucket,
               COALESCE(SUM(amount), 0) AS revenue,
               COUNT(DISTINCT order_id) AS orders
        FROM payments
        WHERE payment_status = 'CAPTURED' AND (payment_method <> 'UPI' OR verification_status = 'VERIFIED')
          AND paid_at >= ? AND paid_at < DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY bucket ORDER BY bucket`, dates),
      pool.query(`
        SELECT ${bucketSql.replaceAll('bucket_date', 'DATE(created_at)')} AS bucket, COUNT(*) AS orders
        FROM orders WHERE created_at >= ? AND created_at < DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY bucket ORDER BY bucket`, dates),
      pool.query(`
        SELECT order_status AS status, COUNT(*) AS count FROM orders
        WHERE created_at >= ? AND created_at < DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY order_status`, dates),
      pool.query(`
        SELECT p.payment_method AS method,
          COUNT(*) AS attempts,
          COALESCE(SUM(CASE WHEN p.payment_status = 'CAPTURED' AND (p.payment_method <> 'UPI' OR p.verification_status = 'VERIFIED') THEN p.amount ELSE 0 END), 0) AS capturedAmount,
          COALESCE(SUM(p.payment_method = 'UPI' AND p.verification_status = 'VERIFIED' AND p.payment_status = 'CAPTURED'), 0) AS verifiedUpi,
          COALESCE(SUM(p.payment_method = 'UPI' AND p.verification_status = 'PENDING' AND p.payment_status = 'PENDING'), 0) AS pendingUpi,
          COALESCE(SUM(p.payment_method = 'UPI' AND p.verification_status = 'REJECTED'), 0) AS rejectedUpi,
          COALESCE(SUM(p.payment_method = 'COD' AND p.payment_status = 'PENDING' AND o.order_status <> 'CANCELLED'), 0) AS pendingCod,
          COALESCE(SUM(p.payment_method = 'COD' AND p.payment_status = 'CAPTURED'), 0) AS collectedCod
        FROM payments p JOIN orders o ON o.id = p.order_id
        WHERE p.created_at >= ? AND p.created_at < DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY p.payment_method`, dates),
      pool.query(`
        SELECT p.id AS productId, p.name,
          COALESCE(SUM(CASE WHEN o.id IS NOT NULL THEN oi.quantity ELSE 0 END), 0) AS quantity,
          COALESCE(SUM(CASE WHEN o.id IS NOT NULL AND EXISTS (
            SELECT 1 FROM payments paid WHERE paid.order_id = o.id AND paid.payment_status = 'CAPTURED'
              AND paid.paid_at >= ? AND paid.paid_at < DATE_ADD(?, INTERVAL 1 DAY)
              AND (paid.payment_method <> 'UPI' OR paid.verification_status = 'VERIFIED')
          ) THEN oi.line_total ELSE 0 END), 0) AS revenue,
          COUNT(DISTINCT o.id) AS orders
        FROM products p
        LEFT JOIN order_items oi ON oi.product_id = p.id
        LEFT JOIN orders o ON o.id = oi.order_id AND o.order_status <> 'CANCELLED'
          AND o.created_at >= ? AND o.created_at < DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY p.id, p.name
        ORDER BY quantity DESC, revenue DESC LIMIT 100`, [...dates, ...dates]),
      pool.query(`
        SELECT p.id AS productId, p.name,
          COALESCE(SUM(CASE WHEN o.id IS NOT NULL THEN oi.quantity ELSE 0 END), 0) AS quantity,
          COALESCE(SUM(CASE WHEN o.id IS NOT NULL AND EXISTS (
            SELECT 1 FROM payments paid WHERE paid.order_id = o.id AND paid.payment_status = 'CAPTURED'
              AND paid.paid_at >= ? AND paid.paid_at < DATE_ADD(?, INTERVAL 1 DAY)
              AND (paid.payment_method <> 'UPI' OR paid.verification_status = 'VERIFIED')
          ) THEN oi.line_total ELSE 0 END), 0) AS revenue,
          COUNT(DISTINCT o.id) AS orders
        FROM products p
        LEFT JOIN order_items oi ON oi.product_id = p.id
        LEFT JOIN orders o ON o.id = oi.order_id AND o.order_status <> 'CANCELLED'
          AND o.created_at >= ? AND o.created_at < DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY p.id, p.name
        ORDER BY quantity ASC, revenue ASC, p.name LIMIT 10`, [...dates, ...dates]),
      pool.query(`
        SELECT CONCAT(COALESCE(oi.size_system_snapshot, '—'), ' ', COALESCE(oi.size_snapshot, '—')) AS name,
          SUM(oi.quantity) AS quantity
        FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE o.order_status <> 'CANCELLED' AND o.created_at >= ? AND o.created_at < DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY oi.size_system_snapshot, oi.size_snapshot ORDER BY quantity DESC LIMIT 20`, dates),
      pool.query(`
        SELECT COALESCE(oi.color_name_snapshot, 'Unspecified') AS name, SUM(oi.quantity) AS quantity
        FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE o.order_status <> 'CANCELLED' AND o.created_at >= ? AND o.created_at < DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY oi.color_name_snapshot ORDER BY quantity DESC LIMIT 20`, dates),
      pool.query(`
        SELECT COUNT(*) AS totalCustomers,
          COALESCE(SUM(u.created_at >= ? AND u.created_at < DATE_ADD(?, INTERVAL 1 DAY)), 0) AS newCustomers,
          (SELECT COUNT(*) FROM (
            SELECT current_orders.user_id FROM orders current_orders
            WHERE current_orders.user_id IS NOT NULL AND current_orders.order_status <> 'CANCELLED'
              AND current_orders.created_at >= ? AND current_orders.created_at < DATE_ADD(?, INTERVAL 1 DAY)
            GROUP BY current_orders.user_id
            HAVING COUNT(*) > 1 OR EXISTS (
              SELECT 1 FROM orders earlier
              WHERE earlier.user_id = current_orders.user_id AND earlier.order_status <> 'CANCELLED'
                AND earlier.created_at < ?
            )
          ) returning_customers) AS returningCustomers
        FROM users u WHERE u.role = 'CUSTOMER'`, [...dates, ...dates, range.dateFrom]),
      pool.query(`
        SELECT u.id AS customerId, u.full_name AS name, u.email,
          COUNT(DISTINCT o.id) AS orders,
          COALESCE(SUM(p.amount), 0) AS spending
        FROM users u JOIN orders o ON o.user_id = u.id
        JOIN payments p ON p.order_id = o.id AND p.payment_status = 'CAPTURED'
          AND (p.payment_method <> 'UPI' OR p.verification_status = 'VERIFIED')
          AND p.paid_at >= ? AND p.paid_at < DATE_ADD(?, INTERVAL 1 DAY)
        WHERE u.role = 'CUSTOMER' AND o.order_status <> 'CANCELLED'
        GROUP BY u.id, u.full_name, u.email ORDER BY spending DESC, orders DESC LIMIT 20`, dates),
    ]);

    const summary = summaryRows[0][0];
    const paidRevenue = Number(summary.totalRevenue || 0);
    const paidOrders = Number(summary.paidOrders || 0);
    const orderCounts = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]));
    for (const row of statusRows[0]) orderCounts[row.status] = Number(row.count);
    const orderTrendMap = new Map(orderTrendRows[0].map((row) => [row.bucket, Number(row.orders)]));
    const revenueTrendMap = new Map(trendRows[0].map((row) => [row.bucket, Number(row.revenue)]));
    const trend = enumerateBuckets(range).map((date) => ({
      date,
      revenue: revenueTrendMap.get(date) || 0,
      orders: orderTrendMap.get(date) || 0,
    }));
    const productPerformance = rowsToObjects(productRows[0]);
    const customers = customerRows[0][0];
    const payments = Object.fromEntries(paymentRows[0].map((row) => [row.method, row]));

    return response.status(200).json({
      status: 'success', range,
      summary: {
        totalRevenue: summary.totalRevenue,
        todaysRevenue: summary.todaysRevenue,
        thisWeekRevenue: summary.thisWeekRevenue,
        thisMonthRevenue: summary.thisMonthRevenue,
        totalOrders: Number(summary.totalOrders),
        totalCustomers: Number(customers.totalCustomers),
        pendingPayments: Number(summary.pendingPayments),
        averageOrderValue: paidOrders ? (paidRevenue / paidOrders).toFixed(2) : '0.00',
      },
      trend,
      orderStatus: orderCounts,
      payments: Object.fromEntries(['UPI', 'COD'].map((method) => {
        const row = payments[method] || {};
        return [method, {
          attempts: Number(row.attempts || 0), capturedAmount: row.capturedAmount || '0.00',
          verified: Number(row.verifiedUpi || 0), pendingVerification: Number(row.pendingUpi || 0),
          rejected: Number(row.rejectedUpi || 0), pendingCollection: Number(row.pendingCod || 0),
          collected: Number(row.collectedCod || 0),
        }];
      })),
      products: {
        bestSelling: productPerformance.slice(0, 10),
        leastSelling: rowsToObjects(leastProductRows[0]),
        sizes: rowsToObjects(sizeRows[0]), colours: rowsToObjects(colorRows[0]),
      },
      customers: {
        total: Number(customers.totalCustomers), new: Number(customers.newCustomers),
        returning: Number(customers.returningCustomers), topSpenders: topCustomerRows[0].map((row) => ({
          ...row, orders: Number(row.orders), spending: row.spending,
        })),
      },
    });
  } catch (error) { return next(error); }
}

function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^\s*[-=+@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function sendCsv(response, filename, headers, rows) {
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  response.setHeader('Content-Type', 'text/csv; charset=utf-8');
  response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return response.status(200).send(`\uFEFF${csv}`);
}

async function exportReport(request, response, next) {
  try {
    const report = request.params.report;
    const allowed = new Set(['sales', 'orders', 'inventory']);
    if (!allowed.has(report)) throw new HttpError(404, 'Report not found.');
    const range = await getRange(request.query);
    if (report === 'inventory') {
      const [rows] = await pool.execute(`
        SELECT p.id AS productId, p.name AS product, p.is_active AS active, i.sku,
          ps.size_system AS sizeSystem, ps.size_value AS size, pc.color_name AS colour,
          i.stock_quantity AS onHand, i.reserved_quantity AS reserved,
          (i.stock_quantity - i.reserved_quantity) AS available, i.reorder_level AS minimumStock,
          COALESCE(movement_summary.movementCount, 0) AS movementCount,
          COALESCE(movement_summary.netStockChange, 0) AS netStockChange
        FROM inventory i JOIN products p ON p.id = i.product_id
        JOIN product_sizes ps ON ps.id = i.product_size_id JOIN product_colors pc ON pc.id = i.product_color_id
        LEFT JOIN (
          SELECT inventory_id, COUNT(*) AS movementCount, SUM(quantity_change) AS netStockChange
          FROM inventory_movements WHERE created_at >= ? AND created_at < DATE_ADD(?, INTERVAL 1 DAY)
          GROUP BY inventory_id
        ) movement_summary ON movement_summary.inventory_id = i.id
        ORDER BY p.name, ps.size_system, ps.size_value, pc.color_name`, [range.dateFrom, range.dateTo]);
      return sendCsv(response, 'inventory-report.csv', Object.keys(rows[0] || {
        productId: '', product: '', active: '', sku: '', sizeSystem: '', size: '', colour: '', onHand: '', reserved: '', available: '', minimumStock: '', movementCount: '', netStockChange: '',
      }), rows.map((row) => Object.values(row)));
    }

    if (report === 'orders') {
      const [rows] = await pool.execute(`
        SELECT o.order_number AS orderNumber, o.created_at AS orderDate, o.order_status AS orderStatus,
          o.payment_method AS paymentMethod, o.payment_status AS paymentStatus,
          o.customer_name AS customerName, o.customer_email AS customerEmail, o.customer_phone AS customerPhone,
          o.total_amount AS orderTotal, oi.product_name_snapshot AS product, oi.size_system_snapshot AS sizeSystem,
          oi.size_snapshot AS size, oi.color_name_snapshot AS colour, oi.quantity, oi.unit_price AS unitPrice,
          oi.line_total AS lineTotal
        FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
        WHERE o.created_at >= ? AND o.created_at < DATE_ADD(?, INTERVAL 1 DAY)
        ORDER BY o.created_at DESC, o.id DESC, oi.id`, [range.dateFrom, range.dateTo]);
      return sendCsv(response, 'orders-report.csv', Object.keys(rows[0] || {
        orderNumber: '', orderDate: '', orderStatus: '', paymentMethod: '', paymentStatus: '', customerName: '', customerEmail: '', customerPhone: '', orderTotal: '', product: '', sizeSystem: '', size: '', colour: '', quantity: '', unitPrice: '', lineTotal: '',
      }), rows.map((row) => Object.values(row)));
    }

    const [rows] = await pool.execute(`
      SELECT o.order_number AS orderNumber, p.payment_method AS paymentMethod,
        p.payment_status AS paymentStatus, p.verification_status AS verificationStatus,
        p.amount AS transactionAmount,
        CASE WHEN p.payment_status = 'CAPTURED' AND (p.payment_method <> 'UPI' OR p.verification_status = 'VERIFIED') THEN p.amount ELSE 0 END AS capturedRevenue,
        p.currency, p.customer_payment_reference AS paymentReference,
        p.paid_at AS paidAt, p.created_at AS paymentDate,
        o.customer_name AS customerName, o.customer_email AS customerEmail
      FROM payments p JOIN orders o ON o.id = p.order_id
      WHERE p.created_at >= ? AND p.created_at < DATE_ADD(?, INTERVAL 1 DAY)
      ORDER BY p.created_at DESC, p.id DESC`, [range.dateFrom, range.dateTo]);
    return sendCsv(response, 'sales-report.csv', Object.keys(rows[0] || {
      orderNumber: '', paymentMethod: '', paymentStatus: '', verificationStatus: '', transactionAmount: '', capturedRevenue: '', currency: '', paymentReference: '', paidAt: '', paymentDate: '', customerName: '', customerEmail: '',
    }), rows.map((row) => Object.values(row)));
  } catch (error) { return next(error); }
}

module.exports = { getAnalytics, exportReport };
