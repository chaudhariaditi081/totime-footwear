const jwt = require('jsonwebtoken');

const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 bytes in backend-express/.env.');
}

const issuer = process.env.JWT_ISSUER || 'totime-footwear-express';
const expiresIn = process.env.JWT_EXPIRES_IN || '15m';

function createAccessToken(user) {
  return jwt.sign(
    { role: user.role },
    secret,
    {
      algorithm: 'HS256',
      subject: String(user.id),
      issuer,
      expiresIn,
    },
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, secret, {
    algorithms: ['HS256'],
    issuer,
  });
}

module.exports = { createAccessToken, verifyAccessToken, expiresIn };
