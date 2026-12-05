const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const { createAccessToken, expiresIn } = require('../config/jwt');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_MAX_BYTES = 72;

function publicUser(user) {
  return {
    id: String(user.id),
    name: user.full_name,
    email: user.email,
    phone: user.phone,
    role: user.role,
  };
}

function validateRegistration(body) {
  const errors = {};
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!name) errors.name = 'Name is required.';
  else if (name.length > 160) errors.name = 'Name must be 160 characters or fewer.';

  if (!email) errors.email = 'Email is required.';
  else if (email.length > 254 || !EMAIL_PATTERN.test(email)) errors.email = 'Enter a valid email address.';

  if (!phone) errors.phone = 'Phone number is required.';
  else if (phone.length > 32) errors.phone = 'Phone number must be 32 characters or fewer.';

  if (!password) errors.password = 'Password is required.';
  else if (password.length < 8) errors.password = 'Password must be at least 8 characters.';
  else if (Buffer.byteLength(password, 'utf8') > BCRYPT_MAX_BYTES) {
    errors.password = 'Password must be no more than 72 UTF-8 bytes.';
  }

  return { errors, values: { name, email, phone, password } };
}

function validateLogin(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const errors = {};

  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) errors.email = 'Enter a valid email address.';
  if (!password) errors.password = 'Password is required.';
  else if (Buffer.byteLength(password, 'utf8') > BCRYPT_MAX_BYTES) errors.password = 'Invalid email or password.';

  return { errors, values: { email, password } };
}

async function register(request, response, next) {
  const { errors, values } = validateRegistration(request.body);
  if (Object.keys(errors).length > 0) {
    return response.status(400).json({ status: 'error', message: 'Validation failed.', errors });
  }

  try {
    const [existingUsers] = await pool.execute(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [values.email],
    );
    if (existingUsers.length > 0) {
      return response.status(409).json({ status: 'error', message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(values.password, 12);
    const [result] = await pool.execute(
      `INSERT INTO users (email, password_hash, full_name, phone, role, account_status)
       VALUES (?, ?, ?, ?, 'CUSTOMER', 'ACTIVE')`,
      [values.email, passwordHash, values.name, values.phone],
    );

    return response.status(201).json({
      status: 'success',
      message: 'Customer account created.',
      user: publicUser({
        id: result.insertId,
        email: values.email,
        full_name: values.name,
        phone: values.phone,
        role: 'CUSTOMER',
      }),
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return response.status(409).json({ status: 'error', message: 'An account with this email already exists.' });
    }
    return next(error);
  }
}

async function login(request, response, next) {
  const { errors, values } = validateLogin(request.body);
  if (Object.keys(errors).length > 0) {
    return response.status(400).json({ status: 'error', message: 'Validation failed.', errors });
  }

  try {
    const [users] = await pool.execute(
      `SELECT id, email, password_hash, full_name, phone, role, account_status
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [values.email],
    );
    const user = users[0];

    if (!user || user.account_status !== 'ACTIVE' || !(await bcrypt.compare(values.password, user.password_hash))) {
      return response.status(401).json({ status: 'error', message: 'Invalid email or password.' });
    }

    const accessToken = createAccessToken(user);
    return response.status(200).json({
      status: 'success',
      accessToken,
      tokenType: 'Bearer',
      expiresIn,
      user: publicUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

function me(request, response) {
  return response.status(200).json({ status: 'success', user: publicUser(request.authenticatedUser) });
}

module.exports = { register, login, me };
