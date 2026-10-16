import { Router, Response } from 'express';
import multer from 'multer';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';
import { searchAndAiRateLimiter } from '../middlewares/rateLimit';
import { analyzeWallpaperWithGemini } from '../services/geminiService';
import { getDb } from '../config/db';
import { env } from '../config/env';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024 }
});

// POST /api/admin/ai/analyze-wallpaper
router.post(
  '/analyze-wallpaper',
  requireAdminAuth,
  searchAndAiRateLimiter,
  upload.single('imagen'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      let buffer: Buffer | undefined;
      let mimeType = 'image/jpeg';
      const contextHint = req.body.hint || req.body.nombre || '';

      if (req.file) {
        buffer = req.file.buffer;
        mimeType = req.file.mimetype;
      } else if (req.body.imagen_base64) {
        const raw = req.body.imagen_base64;
        const matches = raw.match(/^data:(image\/[a-zA-Z0-9.+]+);base64,(.+)$/);
        if (matches) {
          mimeType = matches[1];
          buffer = Buffer.from(matches[2], 'base64');
        } else {
          buffer = Buffer.from(raw, 'base64');
        }
      } else if (req.body.url_imagen) {
        // Fetch remote image into buffer for Gemini analysis
        try {
          const fetchRes = await fetch(req.body.url_imagen);
          if (fetchRes.ok) {
            const arr = await fetchRes.arrayBuffer();
            buffer = Buffer.from(arr);
            mimeType = fetchRes.headers.get('content-type') || 'image/jpeg';
          }
        } catch (fetchErr) {
          console.warn('[AdminAI] No se pudo descargar imagen remota para análisis:', fetchErr);
        }
      }

      // Query real existing categories from SQLite database
      const db = getDb();
      const activeCats = db.prepare('SELECT nombre FROM categorias WHERE activo = 1 ORDER BY orden ASC, nombre ASC').all() as { nombre: string }[];
      const availableCategories = activeCats.map(c => c.nombre);

      const result = await analyzeWallpaperWithGemini(buffer, mimeType, contextHint, availableCategories);

      return res.json({
        codigo: 0,
        mensaje: 'Wallpaper analizado con éxito por Google Gemini.',
        data: result
      });
    } catch (err: any) {
      console.error('[AdminAI] Error en analyze-wallpaper:', err);
      return res.status(500).json({
        codigo: 1,
        mensaje: `Error al analizar imagen con Gemini: ${err.message}`
      });
    }
  }
);

export default router;
