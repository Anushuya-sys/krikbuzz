import 'dotenv/config';

const missing = ['DATABASE_URL', 'JWT_SECRET'].filter((name) => !process.env[name]?.trim());

if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}. See backend/.env.example.`);
  process.exit(1);
}

const origins = process.env.ALLOWED_ORIGINS || process.env.FRONTEND_URL || 'http://localhost:5173';

export const config = {
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  allowedOrigins: origins.split(',').map((origin) => origin.trim().replace(/\/$/, '')).filter(Boolean),
  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
};
