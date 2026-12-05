const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');
const { pool, databaseName, hasDatabaseCredentials } = require('./config/database');
const authRoutes = require('./routes/auth.routes');
const adminRoutes = require('./routes/admin.routes');
const categoryRoutes = require('./routes/category.routes');
const productRoutes = require('./routes/product.routes');
const cartRoutes = require('./routes/cart.routes');
const addressRoutes = require('./routes/address.routes');
const orderRoutes = require('./routes/order.routes');
const notificationRoutes = require('./routes/notification.routes');
const settingsRoutes = require('./routes/settings.routes');
const razorpayPaymentRoutes = require('./routes/razorpay-payment.routes');
const { webhook: razorpayWebhook } = require('./controllers/razorpay-payment.controller');
const { authenticateToken, requireAdmin } = require('./middleware/auth.middleware');
const { errorHandler } = require('./middleware/error.middleware');

const app = express();
const port = Number(process.env.PORT || 5000);
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins }));
// Razorpay signs the exact bytes sent by its servers; this route must run before
// the JSON parser so signature verification receives the original request body.
app.post('/api/payments/razorpay/webhook', express.raw({ type: 'application/json', limit: '1mb' }), razorpayWebhook);
app.use(express.json({ limit: '8mb' }));
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads'), { dotfiles: 'deny', index: false, fallthrough: false }));

app.get('/api/health', (_request, response) => {
  response.status(200).json({ status: 'ok', service: 'backend-express' });
});

app.get('/api/db-test', async (_request, response) => {
  if (!hasDatabaseCredentials()) {
    return response.status(503).json({
      status: 'error',
      message: 'Database credentials are not configured. Copy .env.example to .env and set DB_USER and DB_PASSWORD.',
    });
  }

  try {
    const [rows] = await pool.query('SELECT DATABASE() AS databaseName');
    const connectedDatabase = rows[0]?.databaseName;

    if (connectedDatabase !== databaseName) {
      return response.status(503).json({
        status: 'error',
        message: `Connected to an unexpected database; expected ${databaseName}.`,
      });
    }

    return response.status(200).json({ status: 'ok', database: connectedDatabase });
  } catch (error) {
    console.error('Database check failed:', error.code || 'UNKNOWN_DATABASE_ERROR');
    return response.status(503).json({
      status: 'error',
      message: 'Could not connect to the configured MySQL database. Check the DB settings in .env.',
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', authenticateToken, requireAdmin, adminRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/payments/razorpay', razorpayPaymentRoutes);

// A single-origin production deployment can serve the Vite build from Express.
// Local development keeps using Vite's dev server and its /api proxy.
if (process.env.SERVE_FRONTEND === 'true') {
  const frontendDirectory = path.resolve(__dirname, '../../dist');
  const publicSiteOrigin = () => {
    try {
      const configured = new URL(process.env.PUBLIC_SITE_URL || '');
      return configured.protocol === 'https:' || configured.hostname === 'localhost' ? configured.origin : '';
    } catch {
      return '';
    }
  };

  app.get('/robots.txt', (_request, response) => {
    const origin = publicSiteOrigin();
    const sitemapLine = origin ? `Sitemap: ${origin}/sitemap.xml\n` : '';
    response.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /cart\nDisallow: /checkout\nDisallow: /profile\nDisallow: /notifications\nDisallow: /login\nDisallow: /order-confirmation/\n${sitemapLine}`);
  });

  app.get('/sitemap.xml', async (_request, response, next) => {
    const origin = publicSiteOrigin();
    if (!origin) return response.status(503).type('text/plain').send('Set PUBLIC_SITE_URL to the public HTTPS site address.');
    try {
      const [products] = await pool.execute(
        "SELECT id, updated_at AS updatedAt FROM products WHERE is_active = 1 ORDER BY id",
      );
      const staticPaths = ['/', '/shop', '/about', '/contact', '/policy/privacy', '/policy/terms', '/policy/returns', '/policy/shipping', '/policy/cancellation', '/policy/refunds', '/policy/faqs', '/policy/tracking'];
      const productUrls = products.map((product) => {
        const lastModified = product.updatedAt instanceof Date ? product.updatedAt.toISOString().slice(0, 10) : '';
        return { path: `/product/${product.id}`, lastModified };
      });
      const entries = [
        ...staticPaths.map((route) => ({ path: route, lastModified: '' })),
        ...productUrls,
      ].map(({ path: route, lastModified }) => `  <url><loc>${origin}${route}</loc>${lastModified ? `<lastmod>${lastModified}</lastmod>` : ''}</url>`).join('\n');
      response.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`);
    } catch (error) {
      return next(error);
    }
  });

  app.use(express.static(frontendDirectory, { index: false, fallthrough: true }));
  app.get(/.*/, (request, response, next) => {
    if (request.path.startsWith('/api/')) return next();
    return response.sendFile(path.join(frontendDirectory, 'index.html'), (error) => {
      if (error) next(error);
    });
  });
}

app.use(errorHandler);

const server = app.listen(port, () => {
  console.log(`Express backend listening on port ${port}`);
});

async function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
