const { pool } = require('../config/database');
const { verifyAccessToken } = require('../config/jwt');

async function authenticateToken(request, response, next) {
  const authorization = request.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return response.status(401).json({ status: 'error', message: 'A valid bearer token is required.' });
  }

  let claims;
  try {
    claims = verifyAccessToken(match[1].trim());
  } catch (_error) {
    return response.status(401).json({ status: 'error', message: 'The access token is invalid or expired.' });
  }

  if (typeof claims.sub !== 'string' || !/^\d+$/.test(claims.sub)) {
    return response.status(401).json({ status: 'error', message: 'The access token is invalid or expired.' });
  }

  try {
    const [users] = await pool.execute(
      `SELECT id, full_name, email, phone, role, account_status
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [claims.sub],
    );
    const user = users[0];

    if (!user || user.account_status !== 'ACTIVE') {
      return response.status(401).json({ status: 'error', message: 'The account is unavailable.' });
    }

    request.authenticatedUser = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireAdmin(request, response, next) {
  if (request.authenticatedUser?.role !== 'ADMIN') {
    return response.status(403).json({ status: 'error', message: 'Administrator access is required.' });
  }
  return next();
}

function requireCustomer(request, response, next) {
  if (request.authenticatedUser?.role !== 'CUSTOMER') {
    return response.status(403).json({ status: 'error', message: 'Customer access is required.' });
  }
  return next();
}

module.exports = { authenticateToken, requireAdmin, requireCustomer };
