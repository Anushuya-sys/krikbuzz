import bcrypt from 'bcryptjs';
import { config } from '../src/config.js';
import { createPool } from '../src/db.js';

const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = 'Admin' } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env');

const db = createPool(config.databaseUrl);
await db.query(
  `INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, 'admin')
   ON CONFLICT (email) DO UPDATE SET name = $2, password_hash = $3, role = 'admin'`,
  [ADMIN_EMAIL.trim().toLowerCase(), ADMIN_NAME, await bcrypt.hash(ADMIN_PASSWORD, 10)],
);
await db.end();
console.log(`Admin ready: ${ADMIN_EMAIL}`);
