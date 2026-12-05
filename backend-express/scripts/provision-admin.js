const bcrypt = require('bcryptjs');
const { pool } = require('../src/config/database');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PASSWORD_BYTES = 72;
const LOCK_NAME = 'totime_footwear_first_admin_provisioning';

function askLine(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) return reject(new Error('Interactive input is unavailable; set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD in the process environment.'));
    process.stdout.write(question);
    let value = '';
    const onData = (chunk) => {
      const text = chunk.toString('utf8');
      if (text === '\u0003') {
        process.stdin.off('data', onData);
        process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdout.write('\n');
        return reject(new Error('Provisioning cancelled.'));
      }
      if (text === '\r' || text === '\n') {
        process.stdin.off('data', onData);
        process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdout.write('\n');
        return resolve(value);
      }
      if (text === '\u007f' || text === '\b') value = value.slice(0, -1);
      else if (text >= ' ') value += text;
    };
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on('data', onData);
  });
}

async function promptPassword(question) {
  const password = await askLine(question);
  process.stdout.write('\n');
  return password;
}

async function main() {
  const name = (process.env.ADMIN_NAME || await askLine('Admin full name: ')).trim();
  const email = (process.env.ADMIN_EMAIL || await askLine('Admin email: ')).trim().toLowerCase();
  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    password = await promptPassword('Admin password (input hidden): ');
    const confirmation = await promptPassword('Confirm password (input hidden): ');
    if (password !== confirmation) throw new Error('Passwords do not match.');
  }

  if (!name || name.length > 160) throw new Error('ADMIN_NAME must contain 1 to 160 characters.');
  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) throw new Error('ADMIN_EMAIL must be a valid email address up to 254 characters.');
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    throw new Error('Admin password must be at least 8 characters and no more than 72 UTF-8 bytes.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  password = '';
  const connection = await pool.getConnection();
  let namedLockAcquired = false;
  try {
    const [lockRows] = await connection.execute('SELECT GET_LOCK(?, 10) AS acquired', [LOCK_NAME]);
    if (Number(lockRows[0]?.acquired) !== 1) throw new Error('Could not acquire the admin provisioning lock; try again.');
    namedLockAcquired = true;

    await connection.beginTransaction();
    const [existingByEmail] = await connection.execute(
      'SELECT id, role, account_status FROM users WHERE email = ? LIMIT 1 FOR UPDATE', [email],
    );
    const [admins] = await connection.execute(
      "SELECT id, email, account_status FROM users WHERE role = 'ADMIN' ORDER BY id FOR UPDATE",
    );

    if (existingByEmail[0]?.role === 'ADMIN') {
      await connection.commit();
      const state = existingByEmail[0].account_status === 'ACTIVE' ? 'already provisioned and active' : 'already provisioned but is not active';
      console.log(`Admin account ${state}; no database changes were made.`);
      return;
    }
    if (admins.length) throw new Error('An ADMIN account already exists. Refusing to create another first-admin account.');
    if (existingByEmail.length) throw new Error('That email belongs to an existing non-admin account. Choose a different admin email.');

    await connection.execute(
      "INSERT INTO users (email, password_hash, full_name, phone, role, account_status) VALUES (?, ?, ?, NULL, 'ADMIN', 'ACTIVE')",
      [email, passwordHash, name],
    );
    await connection.commit();
    console.log('The first active ADMIN account was created successfully.');
  } catch (error) {
    try { await connection.rollback(); } catch { /* transaction may already be complete */ }
    throw error;
  } finally {
    if (namedLockAcquired) {
      try { await connection.execute('SELECT RELEASE_LOCK(?)', [LOCK_NAME]); } catch { /* connection close releases named lock */ }
    }
    connection.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Admin provisioning failed: ${error.message}`);
  process.exitCode = 1;
  pool.end().catch(() => {});
});
