import multer from 'multer';
import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';

// Memory storage keeps file buffers ready for Telegram upload or Gemini analysis
const storage = multer.memoryStorage();

const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp'];

const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const extension = '.' + file.originalname.split('.').pop()?.toLowerCase();
  
  if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(extension)) {
    cb(null, true);
  } else {
    cb(new Error(`Tipo de archivo no permitido: ${file.mimetype}. Formatos admitidos: JPG, PNG, WEBP.`));
  }
};

const maxSizeBytes = env.MAX_FILE_SIZE_MB * 1024 * 1024;

export const uploadSingleImage = multer({
  storage,
  limits: { fileSize: maxSizeBytes },
  fileFilter
}).single('imagen');

export const uploadMultipleImages = multer({
  storage,
  limits: { fileSize: maxSizeBytes, files: 25 },
  fileFilter
}).array('imagenes', 25);

// Error wrapper middleware for multer exceptions
export function handleMulterErrors(err: any, req: Request, res: Response, next: NextFunction) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        codigo: 1,
        mensaje: `El archivo excede el tamaño máximo permitido de ${env.MAX_FILE_SIZE_MB}MB.`
      });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        codigo: 1,
        mensaje: 'Se excedió el número máximo de archivos permitidos simultáneamente (25).'
      });
    }
    return res.status(400).json({ codigo: 1, mensaje: `Error en la subida: ${err.message}` });
  } else if (err) {
    return res.status(400).json({ codigo: 1, mensaje: err.message });
  }
  next();
}
