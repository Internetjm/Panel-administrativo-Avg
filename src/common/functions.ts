import { Response } from 'express';

export function responseOk<T>(res: Response, mensaje: string, datos?: T, statusCode = 200) {
  return res.status(statusCode).json({ codigo: 0, mensaje, data: datos ?? null });
}

export function responseError(res: Response, mensaje: string, statusCode = 500, traceId?: string, datos?: any) {
  return res.status(statusCode).json({ codigo: 1, mensaje, traceId: traceId ?? null, data: datos ?? null });
}

export function validateSqlInjection(obj: any, res: Response, traceId?: string, keysToExclude: string[] = []): any {
  const detect = (val: any, keyName?: string): boolean => {
    if (!val) return false;
    
    // Ignore specific keys like imagen_base64 or url_imagen to prevent false positives with base64 data / long URLs
    if (keyName && keysToExclude.includes(keyName)) {
      return false;
    }

    if (typeof val === 'string') {
      // Regex patterns requested:
      // \bSELECT\b \bINSERT\b \bUPDATE\b \bDELETE\b \bDROP\b \bALTER\b \bCREATE\b
      // \bEXEC\b \bEXECUTE\b \bUNION\b -- ; \* \bOR\b.*=.* \bAND\b.*=.*
      const sqlRegexes = [
        /\bSELECT\b/i,
        /\bINSERT\b/i,
        /\bUPDATE\b/i,
        /\bDELETE\b/i,
        /\bDROP\b/i,
        /\bALTER\b/i,
        /\bCREATE\b/i,
        /\bEXEC\b/i,
        /\bEXECUTE\b/i,
        /\bUNION\b/i,
        /--/,
        /;/,
        /\*/,
        /\bOR\b.*=.*|and\b.*=.*/i
      ];
      return sqlRegexes.some(regex => regex.test(val));
    }
    
    if (Array.isArray(val)) {
      return val.some((v) => detect(v));
    }
    
    if (typeof val === 'object') {
      return Object.entries(val).some(([k, v]) => detect(v, k));
    }
    
    return false;
  };

  if (detect(obj)) {
    return res.status(400).json({
      codigo: 1,
      mensaje: "El modelo contiene caracteres o comandos SQL no permitidos.",
      traceId: traceId ?? null,
      data: null
    });
  }
  return null;
}
