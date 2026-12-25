import jwt from 'jsonwebtoken';
import { HttpError } from '../errors.js';

export const createAuth = ({ db, jwtSecret }) => {
  const requireAuth = async (req, res, next) => {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Authentication required');

    let payload;
    try {
      payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
    } catch {
      throw new HttpError(401, 'Invalid or expired token');
    }

    const { rows } = await db.query('SELECT id, name, email, role FROM users WHERE id = $1', [payload.sub]);
    if (!rows[0]) throw new HttpError(401, 'User no longer exists');
    req.user = rows[0];
    next();
  };

  const requireRole = (...roles) => (req, res, next) => {
    if (!roles.includes(req.user.role)) throw new HttpError(403, 'Forbidden');
    next();
  };

  return { requireAuth, requireRole };
};
