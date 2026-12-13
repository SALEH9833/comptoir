// Réglages lus dans .env (voir .env.example)
import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT ?? 3001),
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://comptoir:comptoir@localhost:5432/comptoir',
  databaseSsl: process.env.DATABASE_SSL === 'true',
  jwtSecret: process.env.JWT_SECRET ?? 'secret-de-developpement',
  appUrl: process.env.APP_URL ?? 'http://localhost:5173',
  geminiKey: process.env.GEMINI_API_KEY || null,
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.6-flash',
  smtpUrl: process.env.SMTP_URL || null,
  expediteur: process.env.EMAIL_EXPEDITEUR ?? 'Comptoir <commandes@comptoir.example>',
  production: process.env.NODE_ENV === 'production',
};
