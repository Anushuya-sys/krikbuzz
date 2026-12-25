import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { HttpError } from '../errors.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUMMY_HASH = bcrypt.hashSync('timing-placeholder', 10);

const readCredentials = (body = {}) => {
  const { email, password } = body;
  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new HttpError(400, 'Email and password are required');
  }
  return { email: email.trim().toLowerCase(), password };
};

export const authRouter = ({ db, jwtSecret }) => {
  const router = Router();

  const session = ({ id, name, email, role }) => ({
    token: jwt.sign({}, jwtSecret, { subject: String(id), expiresIn: '7d' }),
    user: { id, name, email, role },
  });

  router.post('/signup', async (req, res) => {
    const { email, password } = readCredentials(req.body);
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!EMAIL.test(email)) throw new HttpError(400, 'Invalid email');
    if (password.length < 8 || Buffer.byteLength(password) > 72) {
      throw new HttpError(400, 'Password must be 8 to 72 characters');
    }
    if (!name || name.length > 50) throw new HttpError(400, 'Name must be 1 to 50 characters');

    try {
      const { rows } = await db.query(
        'INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, role',
        [email, name, await bcrypt.hash(password, 10)],
      );
      res.status(201).json(session(rows[0]));
    } catch (err) {
      if (err.code === '23505') throw new HttpError(409, 'Email already registered');
      throw err;
    }
  });

  router.post('/login', async (req, res) => {
    const { email, password } = readCredentials(req.body);
    const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
    const valid = await bcrypt.compare(password, rows[0]?.password_hash ?? DUMMY_HASH);
    if (!rows[0] || !valid) throw new HttpError(401, 'Invalid email or password');
    res.json(session(rows[0]));
  });

  return router;
};
