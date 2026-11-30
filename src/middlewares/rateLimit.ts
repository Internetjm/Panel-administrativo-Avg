import rateLimit from 'express-rate-limit';

// Strict limiter for authentication attempts (prevents brute-force)
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15, // 15 attempts per 15 minutes per IP
  standardHeaders: true,
  legacyHeaders: false,
  validate: {
    xForwardedForHeader: false,
    forwardedHeader: false
  },
  message: {
    codigo: 1,
    mensaje: 'Demasiados intentos de autenticación. Por favor intente nuevamente en 15 minutos.'
  }
});

// General public API limiter
export const publicApiRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 180, // 180 requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  validate: {
    xForwardedForHeader: false,
    forwardedHeader: false
  },
  message: {
    codigo: 1,
    mensaje: 'Límite de peticiones excedido. Espere un momento antes de reintentar.'
  }
});

// Wallpaper image streaming limiter (higher threshold for smooth browsing)
export const imageStreamRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 400, // 400 image fetches per minute
  standardHeaders: true,
  legacyHeaders: false,
  validate: {
    xForwardedForHeader: false,
    forwardedHeader: false
  },
  message: {
    codigo: 1,
    mensaje: 'Demasiadas solicitudes de imágenes en corto tiempo.'
  }
});

// Search & AI limiter (computationally heavier)
export const searchAndAiRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 45, // 45 search or AI analyses per minute
  standardHeaders: true,
  legacyHeaders: false,
  validate: {
    xForwardedForHeader: false,
    forwardedHeader: false
  },
  message: {
    codigo: 1,
    mensaje: 'Límite de solicitudes de búsqueda o IA alcanzado.'
  }
});

// Public AVG VPN generation API limiter (header X-API-Key)
export const publicVpnApiRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 90, // 90 requests per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  validate: {
    xForwardedForHeader: false,
    forwardedHeader: false
  },
  message: {
    ok: false,
    error: 'Límite de peticiones excedido. Intenta nuevamente en unos segundos.'
  }
});

// Admin AVG VPN management limiter
export const adminAvgRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  validate: {
    xForwardedForHeader: false,
    forwardedHeader: false
  },
  message: {
    ok: false,
    error: 'Demasiadas operaciones administrativas en corto tiempo. Espera un momento.'
  }
});

