import dotenv from 'dotenv';
dotenv.config();

export interface EnvConfig {
  PORT: number;
  NODE_ENV: string;
  DB_PATH: string;
  JWT_KEY: string;
  JWT_ISSUER: string;
  JWT_AUDIENCE: string;
  JWT_ACCESS_MINUTES: number;
  JWT_REFRESH_DAYS: number;
  ADMIN_USER: string;
  ADMIN_PASSWORD_HASH?: string;
  ADMIN_INITIAL_PASSWORD?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  TELEGRAM_STORAGE_MODE: 'document' | 'photo';
  GEMINI_API_KEY?: string;
  CORS_ORIGINS: string[];
  MAX_FILE_SIZE_MB: number;
  PROVISION_MODE: 'disabled' | 'bot';
  BOT_API_KEY: string;
  SESSION_SECRET: string;
  PANEL_API_KEY: string;
  ADMIN_PASSWORD?: string;
  ALLOW_PRIVATE_VPS_URLS: boolean;
}

const parseOrigins = (raw?: string): string[] => {
  if (!raw || raw.trim() === '') return [];
  return raw.split(',').map(o => o.trim()).filter(Boolean);
};

export const env: EnvConfig = {
  PORT: parseInt(process.env.PORT || '3000', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
  DB_PATH: process.env.DB_PATH || './data/avg_wallpapers.db',
  JWT_KEY: process.env.JWT_KEY || 'avg-wallpapers-production-secret-jwt-key-2026',
  JWT_ISSUER: process.env.JWT_ISSUER || 'AvgWallpapersApi',
  JWT_AUDIENCE: process.env.JWT_AUDIENCE || 'AvgWallpapersClients',
  JWT_ACCESS_MINUTES: parseInt(process.env.JWT_ACCESS_MINUTES || '60', 10),
  JWT_REFRESH_DAYS: parseInt(process.env.JWT_REFRESH_DAYS || '14', 10),
  ADMIN_USER: process.env.ADMIN_USER || 'admin',
  ADMIN_PASSWORD_HASH: process.env.ADMIN_PASSWORD_HASH,
  ADMIN_INITIAL_PASSWORD: process.env.ADMIN_PASSWORD || process.env.ADMIN_INITIAL_PASSWORD || 'admin123',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
  TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID,
  TELEGRAM_STORAGE_MODE: (process.env.TELEGRAM_STORAGE_MODE === 'photo' ? 'photo' : 'document'),
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  CORS_ORIGINS: parseOrigins(process.env.CORS_ORIGINS),
  MAX_FILE_SIZE_MB: parseInt(process.env.MAX_FILE_SIZE_MB || '15', 10),
  PROVISION_MODE: (process.env.PROVISION_MODE === 'bot' ? 'bot' : 'disabled'),
  BOT_API_KEY: process.env.BOT_API_KEY || 'avg_bot_secret_token_change_me',
  SESSION_SECRET: process.env.SESSION_SECRET || process.env.JWT_KEY || '',
  PANEL_API_KEY: process.env.PANEL_API_KEY || '',
  ALLOW_PRIVATE_VPS_URLS: process.env.ALLOW_PRIVATE_VPS_URLS === 'true',
};
