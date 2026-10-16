import { getDb } from '../config/db';
import { env } from '../config/env';

export interface DarkTunnelConfig {
  apiUrl: string;
  apiKey: string;
}

/**
 * Default standard template for V2Ray / VMESS WebSocket TLS configuration (.dark)
 */
export const DEFAULT_V2RAY_VMESS_TEMPLATE = {
  "type": "VMESS",
  "name": "Configuracion",
  "encryptedLockedConfig": {
    "LockedAppConfig": {
      "VersionCode": 32,
      "VersionName": "1.0.26",
      "Message": "AVG Wallpapers VIP",
      "ConnectedMessage": [],
      "ExpiredAtTimestamp": 1791608400000,
      "HardwareIdList": [],
      "TunnelType": "VMESS",
      "IsSshLocked": true
    },
    "EncryptedLockedConfig": {
      "InjectConfig": {
        "IsEncrypted": true,
        "EncryptedMode": "DIRECT",
        "EncryptedProxyHost": "localhost",
        "EncryptedProxyPort": "8080",
        "EncryptedServerNameIndication": [],
        "EncryptedPayload": "[method] [host_port] [protocol][crlf]Host: [host][crlf]Service: SSH[crlf]Mode: Bypass[crlf][crlf]",
        "EncryptedDnsttDnsHost": "1.1.1.1",
        "EncryptedDnsttDnsPort": "53",
        "EncryptedDnsttServerName": [],
        "EncryptedDnsttPubkey": []
      },
      "SshConfig": {
        "IsEncrypted": true,
        "IsLocked": true,
        "EncryptedHost": [],
        "EncryptedPort": "80",
        "EncryptedUsername": [],
        "EncryptedPassword": []
      },
      "V2RayConfig": {
        "IsEncrypted": true,
        "IsInjectModeEnabled": false,
        "EncryptedConfig": {
          "inbounds": [
            { "listen": "$SOCKS5_LISTEN_HOST", "port": "$SOCKS5_LISTEN_PORT", "protocol": "socks", "settings": { "auth": "noauth", "udp": true, "userLevel": 8 } },
            { "listen": "$HTTP_LISTEN_HOST", "port": "$HTTP_LISTEN_PORT", "protocol": "http", "settings": { "userLevel": 8 } }
          ],
          "log": { "loglevel": "none" },
          "outbounds": [
            {
              "mux": { "concurrency": 8, "enabled": "$MUX_ENABLED" },
              "protocol": "vmess",
              "settings": {
                "vnext": [
                  {
                    "address": "153.75.230.42",
                    "port": 443,
                    "users": [
                      {
                        "alterId": 0,
                        "encryption": "",
                        "id": "fb2a44a3-9d61-4119-8527-af3e60acfe89",
                        "flow": "",
                        "level": 8,
                        "security": "chacha20-poly1305"
                      }
                    ]
                  }
                ]
              },
              "streamSettings": {
                "network": "ws",
                "security": "tls",
                "tlsSettings": { "allowInsecure": true, "serverName": "m.nequi.co" },
                "wsSettings": {
                  "headers": { "Host": "rayvps2.jmdeveloper19.online" },
                  "path": "/vmess"
                }
              }
            }
          ],
          "policy": {
            "levels": { "8": { "connIdle": 300, "downlinkOnly": 1, "handshake": 4, "uplinkOnly": 1 } },
            "system": { "statsOutboundUplink": false, "statsOutboundDownlink": false }
          },
          "stats": {}
        }
      }
    }
  }
};

/**
 * Retrieve Dark Tunnel configuration with priority: DB (configuracion) > env
 */
export function getDarkTunnelConfig(): DarkTunnelConfig {
  let apiUrl = 'http://127.0.0.1:8000';
  let apiKey = '';

  try {
    const db = getDb();
    const urlRow = db.prepare("SELECT valor FROM configuracion WHERE clave = 'darktunnel_api_url'").get() as any;
    if (urlRow && urlRow.valor && urlRow.valor.trim() !== '') {
      apiUrl = urlRow.valor.trim();
    }
    const keyRow = db.prepare("SELECT valor FROM configuracion WHERE clave = 'darktunnel_api_key'").get() as any;
    if (keyRow && keyRow.valor !== undefined && keyRow.valor !== null) {
      apiKey = keyRow.valor.trim();
    }
  } catch (err: any) {
    console.warn('[DarkTunnel] Error leyendo config de DB:', err.message);
  }

  // Ensure trailing slash removed
  if (apiUrl.endsWith('/')) {
    apiUrl = apiUrl.slice(0, -1);
  }

  return { apiUrl, apiKey };
}

/**
 * Tokenizes a path string like 'a.b[0].c' or 'x[1][2].y' into path segments.
 */
function tokenizePath(pathStr: string): Array<string | number> {
  const normalized = pathStr.replace(/\[(\d+)\]/g, '.$1');
  const rawParts = normalized.split('.').filter(p => p !== '');
  return rawParts.map(p => (/^\d+$/.test(p) ? parseInt(p, 10) : p));
}

/**
 * Helper to get a nested value by path (supports arrays and objects)
 */
export function getByPath(obj: any, path: string): any {
  if (!obj || !path) return undefined;
  const tokens = tokenizePath(path);
  let current = obj;
  for (const token of tokens) {
    if (current === null || current === undefined) return undefined;
    current = current[token];
  }
  return current;
}

/**
 * Helper to set a nested value by path (supports arrays and objects)
 */
export function setByPath(obj: any, path: string, value: any): boolean {
  if (!obj || !path) return false;
  const tokens = tokenizePath(path);
  let current = obj;

  for (let i = 0; i < tokens.length - 1; i++) {
    const token = tokens[i];
    const nextToken = tokens[i + 1];

    if (current[token] === undefined || current[token] === null) {
      current[token] = typeof nextToken === 'number' ? [] : {};
    }
    current = current[token];
  }

  const lastToken = tokens[tokens.length - 1];
  
  // Specific normalization for ExpiredAtTimestamp to ensure it is always an integer number
  if (lastToken === 'ExpiredAtTimestamp' || (typeof lastToken === 'string' && lastToken.toLowerCase().includes('timestamp'))) {
    const num = Number(value);
    current[lastToken] = isNaN(num) ? value : Math.floor(num);
  } else {
    current[lastToken] = value;
  }

  return true;
}

/**
 * Check connectivity and latency to the external Dark Tunnel API
 */
export async function pingDarkTunnel(): Promise<{
  ok: boolean;
  latencyMs: number;
  apiUrl: string;
  configured: boolean;
  error?: string;
}> {
  const { apiUrl, apiKey } = getDarkTunnelConfig();
  const configured = Boolean(apiUrl && apiUrl !== '');

  if (!configured) {
    return { ok: false, latencyMs: 0, apiUrl, configured: false, error: 'URL de Dark Tunnel no configurada.' };
  }

  const start = Date.now();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);

  try {
    const headers: Record<string, string> = {};
    if (apiKey) {
      headers['X-API-Key'] = apiKey;
    }

    // Try a lightweight request to the root or OpenAPI docs
    const res = await fetch(`${apiUrl}/docs`, {
      method: 'GET',
      headers,
      signal: controller.signal
    });

    clearTimeout(timeoutId);
    const latencyMs = Date.now() - start;

    return {
      ok: res.status < 500,
      latencyMs,
      apiUrl,
      configured: true,
      error: res.status >= 400 ? `Respuesta HTTP ${res.status}` : undefined
    };
  } catch (err: any) {
    clearTimeout(timeoutId);
    const latencyMs = Date.now() - start;
    const isTimeout = err.name === 'AbortError';
    return {
      ok: false,
      latencyMs,
      apiUrl,
      configured: true,
      error: isTimeout ? 'Tiempo de espera agotado (timeout 6s)' : (err.message || 'Error de conexión')
    };
  }
}

/**
 * Encrypt a full configuration JSON into a .dark string using the external FastAPI service.
 * Responds with raw text starting with 'darktunnel://...'.
 */
export async function encryptDark(configJson: any): Promise<{
  content: string;
  filename: string;
}> {
  const { apiUrl, apiKey } = getDarkTunnelConfig();

  if (!apiUrl) {
    throw new Error('DARKTUNNEL_API_URL no configurada.');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (apiKey) {
      headers['X-API-Key'] = apiKey;
    }

    const res = await fetch(`${apiUrl}/encrypt-dark`, {
      method: 'POST',
      headers,
      body: JSON.stringify(configJson),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      let errorDetail = `Error ${res.status}`;
      try {
        const errJson = await res.json();
        if (errJson && errJson.detail) {
          errorDetail = String(errJson.detail);
        }
      } catch (_) {
        try {
          const txt = await res.text();
          if (txt) errorDetail = txt.slice(0, 200);
        } catch (_) {}
      }
      throw new Error(`Fallo en servicio de cifrado: ${errorDetail}`);
    }

    // Response 200 is text/plain containing the encrypted content
    const textContent = (await res.text()).trim();

    if (!textContent.startsWith('darktunnel://')) {
      throw new Error('La respuesta del servicio de cifrado no tiene el formato darktunnel:// esperado.');
    }

    // Extract filename from Content-Disposition header if available
    let filename = `${configJson.name || 'config'}.dark`;
    const disposition = res.headers.get('content-disposition');
    if (disposition) {
      const match = disposition.match(/filename=["']?([^"';]+)["']?/i);
      if (match && match[1]) {
        filename = match[1].trim();
      }
    }

    return {
      content: textContent,
      filename
    };
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error('El servicio de generación de archivos tardó demasiado en responder (timeout 15s).');
    }
    throw err;
  }
}

/**
 * Decrypt a .dark raw string (darktunnel://...) back into the configuration JSON.
 */
export async function decryptDark(rawText: string): Promise<any> {
  const { apiUrl, apiKey } = getDarkTunnelConfig();

  if (!apiUrl) {
    throw new Error('DARKTUNNEL_API_URL no configurada.');
  }

  const cleanText = rawText.trim();
  if (!cleanText.startsWith('darktunnel://')) {
    throw new Error('El contenido proporcionado no es un archivo .dark válido (debe iniciar con darktunnel://).');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'text/plain'
    };
    if (apiKey) {
      headers['X-API-Key'] = apiKey;
    }

    const res = await fetch(`${apiUrl}/decrypt-dark`, {
      method: 'POST',
      headers,
      body: cleanText,
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      let errorDetail = `Error ${res.status}`;
      try {
        const errJson = await res.json();
        if (errJson && errJson.detail) {
          errorDetail = String(errJson.detail);
        }
      } catch (_) {
        try {
          const txt = await res.text();
          if (txt) errorDetail = txt.slice(0, 200);
        } catch (_) {}
      }
      throw new Error(`No se pudo descifrar el archivo .dark: ${errorDetail}`);
    }

    const data = await res.json();
    return data;
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error('El servicio de descifrado tardó demasiado en responder (timeout 15s).');
    }
    throw err;
  }
}
