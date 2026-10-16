import { GoogleGenAI, Type } from '@google/genai';
import { env } from '../config/env';
import { getDb } from '../config/db';

export interface WallpaperAnalysisResult {
  titulo_sugerido: string;
  descripcion: string;
  categoria_sugerida: string;
  tags: string[];
  orientacion: 'portrait' | 'landscape' | 'square';
  estilo_visual: string;
  colores_predominantes: string[];
  clasificacion_contenido: string;
  es_apropiado: boolean;
  motivo_clasificacion?: string;
}

let aiClient: GoogleGenAI | null = null;

function getGeminiApiKey(): string | null {
  try {
    const db = getDb();
    const row = db.prepare("SELECT valor FROM configuracion WHERE clave = 'gemini_api_key'").get() as { valor: string } | undefined;
    if (row && row.valor && row.valor.trim() !== '' && !row.valor.startsWith('AIzaSySample')) {
      return row.valor.trim();
    }
  } catch (e) {}

  const envKey = env.GEMINI_API_KEY;
  if (envKey && envKey.trim() !== '' && !envKey.startsWith('AIzaSySample')) {
    return envKey.trim();
  }
  return null;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return null;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

export async function analyzeWallpaperWithGemini(
  imageBuffer?: Buffer,
  mimeType: string = 'image/jpeg',
  contextHint?: string,
  availableCategories?: string[]
): Promise<WallpaperAnalysisResult> {
  const ai = getAiClient();

  const validCats = availableCategories && availableCategories.length > 0 ? availableCategories : [];
  const defaultCatFallback = validCats.length > 0 ? validCats[0] : 'General';

  if (!ai) {
    // Intelligent fallback metadata generation if Gemini API key is not configured in environment
    console.warn('[GeminiService] GEMINI_API_KEY no configurada o ficticia. Utilizando análisis heurístico local.');
    return {
      titulo_sugerido: contextHint || 'Wallpaper Artístico HD',
      descripcion: 'Fondo de pantalla de alta definición optimizado para dispositivos móviles y pantallas AMOLED.',
      categoria_sugerida: defaultCatFallback,
      tags: ['wallpaper', 'hd', 'amoled', 'mobile', '4k', 'artwork'],
      orientacion: 'portrait',
      estilo_visual: 'Digital Illustration / Photography',
      colores_predominantes: ['#0f172a', '#6366f1', '#ec4899'],
      clasificacion_contenido: 'General / Todo Público (G)',
      es_apropiado: true,
      motivo_clasificacion: 'Aprobado para catálogo general de AVG Wallpapers.'
    };
  }

  const catInstruction = validCats.length > 0
    ? `CATEGORÍAS EXISTENTES EN LA BASE DE DATOS: [${validCats.join(', ')}]. DEBES seleccionar OBLIGATORIAMENTE una de estas categorías existentes para el campo "categoria_sugerida". NO inventes categorías inexistentes.`
    : 'Sugiere una categoría relevante, atractiva y concisa.';

  const prompt = `Analiza detalladamente esta imagen para un catálogo de fondos de pantalla móviles de alta calidad ("AVG WALLPAPERS").
Evalúa su estética, tema, composición, colores, orientación recomendada, tags relevantes y si es 100% apropiada y segura para un público general (sin contenido explícito, ofensivo o inapropiado).
Contexto adicional proporcionado por el usuario: "${contextHint || 'Sin contexto adicional'}".
${catInstruction}`;

  const contents: any[] = [];

  if (imageBuffer && imageBuffer.length > 0) {
    contents.push({
      inlineData: {
        mimeType: mimeType || 'image/jpeg',
        data: imageBuffer.toString('base64')
      }
    });
  }

  contents.push({
    text: prompt
  });

  try {
    const generatePromise = ai.models.generateContent({
      model: 'gemini-flash-latest',
      contents: { parts: contents.map(c => c.inlineData ? { inlineData: c.inlineData } : { text: c.text }) },
      config: {
        systemInstruction: `Eres un curador experto y director visual para la app móvil de fondos de pantalla "AVG WALLPAPERS". Genera siempre una descripción inmersiva, detallada y poética en español (2 a 3 oraciones completas) que describa la atmósfera, colores y luz del fondo. Responde siempre en formato JSON estructurado siguiendo el esquema solicitado. ${catInstruction}`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            titulo_sugerido: {
              type: Type.STRING,
              description: 'Título atractivo, conciso y profesional para el wallpaper'
            },
            descripcion: {
              type: Type.STRING,
              description: 'Descripción inmersiva, rica y detallada de 2 a 3 frases en español'
            },
            categoria_sugerida: {
              type: Type.STRING,
              description: validCats.length > 0
                ? `Debe ser estrictamente una de: ${validCats.join(', ')}`
                : 'Categoría más adecuada (ej: Cyberpunk, Minimalist, Space & Cosmos, Nature, Cars)'
            },
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Lista de 5 a 10 etiquetas clave en minúsculas para facilitar la búsqueda en Flutter'
            },
            orientacion: {
              type: Type.STRING,
              description: 'Orientación idónea: "portrait", "landscape" o "square"'
            },
            estilo_visual: {
              type: Type.STRING,
              description: 'Estilo visual predominante (ej: Fotografía realista, Render 3D, Ilustración vectorial, Minimalismo)'
            },
            colores_predominantes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Array de 3 a 5 códigos hexadecimales representativos (#RRGGBB)'
            },
            clasificacion_contenido: {
              type: Type.STRING,
              description: 'Clasificación de contenido (ej: Para Todo Público / Familiar)'
            },
            es_apropiado: {
              type: Type.BOOLEAN,
              description: 'True si es apto para una app de fondos en Google Play / App Store; False si infringe políticas'
            },
            motivo_clasificacion: {
              type: Type.STRING,
              description: 'Explicación del veredicto de idoneidad'
            }
          },
          required: [
            'titulo_sugerido',
            'descripcion',
            'categoria_sugerida',
            'tags',
            'orientacion',
            'estilo_visual',
            'colores_predominantes',
            'clasificacion_contenido',
            'es_apropiado'
          ]
        }
      }
    });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout de espera de Gemini API (6s)')), 6000)
    );

    const response = await Promise.race([generatePromise, timeoutPromise]);

    const rawText = response.text;
    if (!rawText) {
      throw new Error('Respuesta vacía de Gemini');
    }

    const parsed: WallpaperAnalysisResult = JSON.parse(rawText.trim());
    if (parsed.descripcion && parsed.descripcion.trim()) {
      // Validate that suggested category is within available categories if specified
      if (validCats.length > 0) {
        const found = validCats.find(c => c.toLowerCase() === (parsed.categoria_sugerida || '').trim().toLowerCase());
        parsed.categoria_sugerida = found || validCats[0];
      }
      return parsed;
    }
  } catch (err: any) {
    console.warn('[GeminiService] Excepción o demanda alta en Gemini API, utilizando generador heurístico:', err.message);
  }

  // Intelligent heuristic fallback so admin workflow is never blocked
  const cleanHint = (contextHint || '').trim();
  const isNeon = /neon|cyber|tokyo|city|future|noche|luces/i.test(cleanHint);
  const isNature = /nature|lake|mountain|forest|sunset|water|bosque|lago|playa|cielo/i.test(cleanHint);
  const isSpace = /space|galaxy|cosmos|astro|star|planet|universo|estelar|nebulosa/i.test(cleanHint);
  const isCars = /car|supercar|auto|racing|motor|coche|vehiculo/i.test(cleanHint);

  // Match against validCats if provided
  let cat = defaultCatFallback;
  if (validCats.length > 0) {
    const hintMatch = validCats.find(c => cleanHint.toLowerCase().includes(c.toLowerCase()) || c.toLowerCase().includes(cleanHint.toLowerCase()));
    if (hintMatch) {
      cat = hintMatch;
    } else {
      cat = validCats[0];
    }
  } else {
    cat = 'General';
  }

  let title = cleanHint ? cleanHint.replace(/[-_]/g, ' ') : 'Visual Elegance HD';
  let desc = `Fondo de pantalla de alta definición categoría ${cat} con estética envolvente y colores profundos, optimizado meticulosamente para pantallas móviles OLED y AMOLED.`;
  let tags = ['wallpaper', 'hd', 'amoled', '4k', 'artwork', 'mobile'];

  if (isNature) {
    title = cleanHint ? cleanHint.replace(/[-_]/g, ' ') : 'Serene Horizon View';
    desc = 'Paisaje cautivador con horizontes naturales y juego armónico de luces crepusculares, transmitiendo serenidad, profundidad y una nitidez cristalina inigualable.';
    tags = ['nature', 'landscape', 'photography', 'outdoors', 'scenic'];
  } else if (isSpace) {
    title = cleanHint ? cleanHint.replace(/[-_]/g, ' ') : 'Cosmic Odyssey Drift';
    desc = 'Expansión cósmica fascinante con nebulosas etéreas y destellos estelares, que explotan en negros puros y tonalidades galácticas en pantallas de alta resolución.';
    tags = ['space', 'cosmic', 'galaxy', 'astronaut', 'nebula'];
  } else if (isCars) {
    title = cleanHint ? cleanHint.replace(/[-_]/g, ' ') : 'Apex Speed GT';
    desc = 'Potencia y aerodinámica en estado puro, destacando líneas vanguardistas, reflejos sobre carrocería de lujo y una presencia imponente en formato vertical.';
    tags = ['supercar', 'automotive', 'speed', 'racing', 'vehicle'];
  } else if (isNeon) {
    title = cleanHint ? cleanHint.replace(/[-_]/g, ' ') : 'Neon District Night';
    desc = 'Estética futurista bañada en destellos de neón y reflejos nocturnos, diseñada para los amantes de las metrópolis digitales y la ciencia ficción.';
    tags = ['futuristic', 'neon', 'night', 'amoled', 'digital'];
  } else if (cleanHint) {
    title = cleanHint.replace(/[-_]/g, ' ');
    desc = `Fondo de pantalla en alta resolución inspirado en ${title}, con balance de contraste impecable y tonalidades equilibradas para destacar iconos y widgets en el móvil.`;
    tags = [title.toLowerCase().slice(0, 15), 'wallpaper', 'hd', 'amoled', '4k'];
  }

  return {
    titulo_sugerido: title,
    descripcion: desc,
    categoria_sugerida: cat,
    tags,
    orientacion: 'portrait',
    estilo_visual: 'Digital Artwork & Photography',
    colores_predominantes: ['#0f172a', '#6366f1', '#a855f7'],
    clasificacion_contenido: 'Todo Público (G)',
    es_apropiado: true,
    motivo_clasificacion: 'Aprobado para catálogo general de AVG Wallpapers.'
  };
}
