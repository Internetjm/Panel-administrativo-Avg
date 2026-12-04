import crypto from 'crypto';
import { XMLParser } from 'fast-xml-parser';

// ==============================================================================
// 1. TIPOS Y DEFINICIONES DE PROTOCOLOS
// ==============================================================================

export interface ProtocolDefinition {
  tunnelType: number;
  nombre: string;
  codigo: string;
  descripcion: string;
  isV2ray?: boolean;
  puertoDefault: number;
  camposRequeridos: string[];
  camposOpcionales: string[];
}

export const PROTOCOLOS_AVG: Record<number, ProtocolDefinition> = {
  1: {
    tunnelType: 1,
    nombre: 'SSH Direct',
    codigo: 'SSH_DIRECT',
    descripcion: 'Conexión SSH directa estándar al servidor sin intermediarios ni proxy.',
    puertoDefault: 22,
    camposRequeridos: ['ServerIP', 'ServerPort', 'ServerUser', 'ServerPass'],
    camposOpcionales: ['file.msg', 'Name', 'Info', 'FLAG']
  },
  2: {
    tunnelType: 2,
    nombre: 'SSH Proxy / Inject',
    codigo: 'SSH_PROXY_INJECT',
    descripcion: 'SSH inyectando un payload HTTP mediante un proxy intermedio (puertos 80, 8080, etc.).',
    puertoDefault: 22,
    camposRequeridos: ['ServerIP', 'ServerPort', 'ServerUser', 'ServerPass', 'ProxyIP', 'ProxyPort', 'Payload'],
    camposOpcionales: ['file.msg', 'Name', 'Info', 'FLAG']
  },
  3: {
    tunnelType: 3,
    nombre: 'SSL',
    codigo: 'SSL',
    descripcion: 'SSH encapsulado sobre túnel TLS / SSL (stunnel/nginx, puerto 443).',
    puertoDefault: 443,
    camposRequeridos: ['ServerIP', 'ServerPort', 'SNI', 'ServerUser', 'ServerPass'],
    camposOpcionales: ['file.msg', 'Name', 'Info', 'FLAG']
  },
  4: {
    tunnelType: 4,
    nombre: 'Payload + SSL',
    codigo: 'PAYLOAD_SSL',
    descripcion: 'SSH sobre TLS con inyección de payload HTTP personalizada dentro del túnel seguro.',
    puertoDefault: 443,
    camposRequeridos: ['ServerIP', 'ServerPort', 'SNI', 'ServerUser', 'ServerPass', 'Payload'],
    camposOpcionales: ['file.msg', 'Name', 'Info', 'FLAG']
  },
  5: {
    tunnelType: 5,
    nombre: 'SlowDNS',
    codigo: 'SLOWDNS',
    descripcion: 'Túnel SSH transmitido a través de consultas y respuestas DNS (DNSTunnelThread).',
    puertoDefault: 22,
    camposRequeridos: ['Slowdns', 'Slowchave', 'Nameserver', 'ServerUser', 'ServerPass', 'ServerIP', 'ServerPort'],
    camposOpcionales: ['file.msg', 'Name', 'Info', 'FLAG']
  },
  6: {
    tunnelType: 6,
    nombre: 'UDP / Hysteria',
    codigo: 'UDP_HYSTERIA',
    descripcion: 'Túnel de alto rendimiento sobre UDP / Hysteria con autenticación combinada.',
    puertoDefault: 443,
    camposRequeridos: ['ServerIP', 'ServerPort', 'UdpAuth', 'UdpObfs', 'UdpUp', 'UdpDown'],
    camposOpcionales: ['UdpServer', 'UdpPort', 'file.msg', 'Name', 'Info', 'FLAG']
  },
  7: {
    tunnelType: 7,
    nombre: 'V2Ray / Xray',
    codigo: 'V2RAY_XRAY',
    descripcion: 'Protocolo V2Ray / VMESS / VLESS con transporte WebSocket + TLS (compatible Xray 26.x).',
    isV2ray: true,
    puertoDefault: 443,
    camposRequeridos: ['ServerIP', 'ServerPort', 'Json'],
    camposOpcionales: ['file.msg', 'Name', 'Info', 'FLAG']
  },
  8: {
    tunnelType: 8,
    nombre: 'BHTTP',
    codigo: 'BHTTP',
    descripcion: 'SSH mediante relevo HTTP→SSH que conmuta con código HTTP 101 Switching Protocols.',
    puertoDefault: 22,
    camposRequeridos: ['ServerIP', 'ServerPort', 'ProxyIP', 'ProxyPort', 'Payload', 'ServerUser', 'ServerPass'],
    camposOpcionales: ['file.msg', 'Name', 'Info', 'FLAG']
  },
  9: {
    tunnelType: 9,
    nombre: 'HCR',
    codigo: 'HCR',
    descripcion: 'HTTP Custom Request con tokens avanzados y encapsulación de proxy hacia SSH.',
    puertoDefault: 22,
    camposRequeridos: ['ProxyIP', 'ProxyPort', 'Payload', 'ServerIP', 'ServerPort', 'ServerUser', 'ServerPass'],
    camposOpcionales: ['file.msg', 'Name', 'Info', 'FLAG']
  }
};

// ==============================================================================
// 2. PLANTILLAS BASE DE EJEMPLO POR PROTOCOLO
// ==============================================================================

export const V2RAY_BASE_XRAY_JSON = {
  dns: {
    hosts: { "domain:googleapis.cn": "googleapis.com" },
    servers: ["1.1.1.1"]
  },
  inbounds: [
    {
      listen: "127.0.0.1",
      port: 10808,
      protocol: "socks",
      settings: { auth: "noauth", udp: true, userLevel: 8 },
      sniffing: { destOverride: ["http", "tls"], enabled: false },
      tag: "socks"
    },
    {
      listen: "127.0.0.1",
      port: 10809,
      protocol: "http",
      settings: { userLevel: 8 },
      tag: "http"
    }
  ],
  log: { loglevel: "warning" },
  outbounds: [
    {
      tag: "proxy",
      protocol: "vmess",
      mux: { concurrency: 8, enabled: false },
      settings: {
        vnext: [
          {
            address: "153.75.230.42",
            port: 443,
            users: [
              {
                alterId: 0,
                encryption: "auto",
                id: "fb2a44a3-9d61-4119-8527-af3e60acfe89",
                flow: "",
                level: 8,
                security: "auto"
              }
            ]
          }
        ]
      },
      streamSettings: {
        network: "ws",
        security: "tls",
        tlsSettings: { serverName: "m.nequi.co" },
        wsSettings: {
          headers: { Host: "rayvps2.jmdeveloper19.online" },
          path: "/vmess"
        }
      }
    },
    { tag: "direct", protocol: "freedom", settings: {} },
    { tag: "block", protocol: "blackhole", settings: { response: { type: "http" } } }
  ],
  policy: {
    levels: {
      "8": { connIdle: 300, downlinkOnly: 1, handshake: 4, uplinkOnly: 1 }
    },
    system: { statsOutboundUplink: true, statsOutboundDownlink: true }
  },
  routing: {
    domainStrategy: "IPIfNonMatch",
    rules: [
      {
        type: "field",
        ip: ["1.1.1.1"],
        port: "53",
        outboundTag: "proxy"
      }
    ]
  },
  stats: {}
};

// ==============================================================================
// 3. UTILIDADES DE ESCAPADO Y FORMATEO XML
// ==============================================================================

/**
 * Escapa caracteres XML reservados (&, <, >, ", ')
 */
export function escapeXml(value: any): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Desescapa caracteres XML
 */
export function unescapeXml(value: any): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/**
 * Convierte un identificador de dispositivo en un UUID estable v5-like
 * para el campo id de usuarios V2Ray/VMESS
 */
export function deviceUuidToV2rayId(deviceUuid: string): string {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (uuidRegex.test(deviceUuid)) {
    return deviceUuid.toLowerCase();
  }
  const hash = crypto.createHash('sha256').update(deviceUuid).digest('hex');
  const p1 = hash.substring(0, 8);
  const p2 = hash.substring(8, 12);
  const p3 = '5' + hash.substring(13, 16);
  const p4 = ((parseInt(hash.substring(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, '0') + hash.substring(18, 20);
  const p5 = hash.substring(20, 32);
  return `${p1}-${p2}-${p3}-${p4}-${p5}`;
}

// ==============================================================================
// 4. SANITIZACIÓN Y VALIDACIÓN DEL JSON DE V2RAY / XRAY
// ==============================================================================

export interface SanitizeV2rayResult {
  json: any;
  jsonString: string;
  warnings: string[];
  isValid: boolean;
  error?: string;
}

/**
 * Valida y sanea el JSON de Xray / V2Ray conforme a las 7 reglas obligatorias
 * de Xray 26.x para evitar que el núcleo falle en el dispositivo móvil:
 * 1. PROHIBIDO allowInsecure en tlsSettings (se elimina automáticamente y se advierte).
 * 2. Outbound principal "tag": "proxy", más "direct" y "block".
 * 3. DNS por el túnel: 1.1.1.1:53 -> proxy.
 * 4. En vmess: security: "auto" y encryption: "auto".
 * 5. Inbounds fijos: socks 127.0.0.1:10808 (udp true, level 8) y http 10809 (level 8).
 * 6. mux desactivado, loglevel warning, policy nivel 8, stats vacío.
 */
export function sanitizeV2rayJson(rawInput: string | object): SanitizeV2rayResult {
  const warnings: string[] = [];
  let parsed: any;

  try {
    if (typeof rawInput === 'string') {
      parsed = JSON.parse(rawInput);
    } else {
      parsed = JSON.parse(JSON.stringify(rawInput));
    }
  } catch (err: any) {
    return {
      json: null,
      jsonString: '',
      warnings: [],
      isValid: false,
      error: 'El campo JSON de V2Ray no tiene un formato JSON válido: ' + err.message
    };
  }

  // Regla 1: PROHIBIDO allowInsecure en tlsSettings
  const stripAllowInsecure = (obj: any) => {
    if (!obj || typeof obj !== 'object') return;
    if (obj.tlsSettings && typeof obj.tlsSettings === 'object') {
      if ('allowInsecure' in obj.tlsSettings) {
        delete obj.tlsSettings.allowInsecure;
        warnings.push("Se eliminó el parámetro prohibido 'allowInsecure' en tlsSettings (incompatible con Xray 26.x).");
      }
    }
    for (const key of Object.keys(obj)) {
      if (typeof obj[key] === 'object') {
        stripAllowInsecure(obj[key]);
      }
    }
  };
  stripAllowInsecure(parsed);

  // Regla 2: Outbound principal "tag": "proxy"
  if (!Array.isArray(parsed.outbounds) || parsed.outbounds.length === 0) {
    return {
      json: null,
      jsonString: '',
      warnings,
      isValid: false,
      error: 'El JSON de V2Ray debe contener un array "outbounds" con al menos el outbound "proxy".'
    };
  }

  const proxyOutbound = parsed.outbounds.find((o: any) => o.tag === 'proxy') || parsed.outbounds[0];
  proxyOutbound.tag = 'proxy';

  // Asegurar outbounds direct y block
  if (!parsed.outbounds.find((o: any) => o.tag === 'direct')) {
    parsed.outbounds.push({ tag: 'direct', protocol: 'freedom', settings: {} });
    warnings.push('Se agregó el outbound "direct" (freedom) requerido.');
  }
  if (!parsed.outbounds.find((o: any) => o.tag === 'block')) {
    parsed.outbounds.push({ tag: 'block', protocol: 'blackhole', settings: { response: { type: 'http' } } });
    warnings.push('Se agregó el outbound "block" (blackhole) requerido.');
  }

  // Regla 3: DNS por el túnel
  if (!parsed.dns) parsed.dns = {};
  if (!Array.isArray(parsed.dns.servers) || parsed.dns.servers.length === 0) {
    parsed.dns.servers = ['1.1.1.1'];
  }
  if (!parsed.routing) parsed.routing = { domainStrategy: 'IPIfNonMatch', rules: [] };
  if (!Array.isArray(parsed.routing.rules)) parsed.routing.rules = [];
  const hasDnsRule = parsed.routing.rules.some((r: any) => r.port === '53' || (Array.isArray(r.port) && r.port.includes('53')));
  if (!hasDnsRule) {
    parsed.routing.rules.unshift({
      type: 'field',
      ip: ['1.1.1.1'],
      port: '53',
      outboundTag: 'proxy'
    });
  }

  // Regla 4: En vmess, security: auto y encryption: auto
  if (proxyOutbound.protocol === 'vmess' && proxyOutbound.settings?.vnext?.[0]?.users?.[0]) {
    const user = proxyOutbound.settings.vnext[0].users[0];
    if (!user.security || user.security === '') user.security = 'auto';
    if (!user.encryption || user.encryption === '') user.encryption = 'auto';
    user.alterId = 0;
    user.level = 8;
  }

  // Regla 5: Inbounds fijos
  parsed.inbounds = [
    {
      listen: '127.0.0.1',
      port: 10808,
      protocol: 'socks',
      settings: { auth: 'noauth', udp: true, userLevel: 8 },
      sniffing: { destOverride: ['http', 'tls'], enabled: false },
      tag: 'socks'
    },
    {
      listen: '127.0.0.1',
      port: 10809,
      protocol: 'http',
      settings: { userLevel: 8 },
      tag: 'http'
    }
  ];

  // Regla 6: mux desactivado, loglevel warning, policy nivel 8, stats
  if (!proxyOutbound.mux) proxyOutbound.mux = {};
  proxyOutbound.mux.enabled = false;
  proxyOutbound.mux.concurrency = 8;
  parsed.log = { loglevel: 'warning' };
  parsed.policy = {
    levels: {
      '8': { connIdle: 300, downlinkOnly: 1, handshake: 4, uplinkOnly: 1 }
    },
    system: { statsOutboundUplink: true, statsOutboundDownlink: true }
  };
  if (!parsed.stats) parsed.stats = {};

  return {
    json: parsed,
    jsonString: JSON.stringify(parsed, null, 1),
    warnings,
    isValid: true
  };
}

// ==============================================================================
// 5. GENERACIÓN DE ARCHIVOS .AVG (XML JAVA PROPERTIES)
// ==============================================================================

export interface AvgTemplateFields {
  tunnelType: number;
  nombre: string;
  flag?: string;
  info?: string;
  fileMsg?: string;
  serverIp?: string;
  serverPort?: number;
  serverUser?: string;
  serverPass?: string;
  proxyIp?: string;
  proxyPort?: number;
  sslPort?: number;
  payload?: string;
  sni?: string;
  slowdns?: string;
  slowchave?: string;
  nameserver?: string;
  udpServer?: string;
  udpPort?: number;
  udpAuth?: string;
  udpObfs?: string;
  udpUp?: string;
  udpDown?: string;
  jsonV2ray?: string;
  isV2ray?: boolean;
  appVersionCode?: number;
  proteger?: number;
  pedirLogin?: number;
  bloquearRoot?: number;
  validade?: number; // epoch ms
}

/**
 * Construye el string XML completo con la especificación Java Properties
 */
export function buildAvgXml(fields: AvgTemplateFields): string {
  const tunnelType = fields.tunnelType || 7;
  const isV2ray = Boolean(fields.isV2ray || tunnelType === 7);
  const nowMs = Date.now();
  const validade = fields.validade || (nowMs + 24 * 60 * 60 * 1000);
  const appVersionCode = fields.appVersionCode ?? 1;
  const proteger = fields.proteger ?? 1;
  const pedirLogin = fields.pedirLogin ?? 0;
  const bloquearRoot = fields.bloquearRoot ?? 0;

  const flag = (fields.flag || 'co').toLowerCase().trim();
  const name = fields.nombre || 'AVG Config';
  const info = fields.info || fields.nombre || '';
  const fileMsg = fields.fileMsg || fields.nombre || '';

  const serverIp = fields.serverIp || '';
  const serverPort = fields.serverPort ? String(fields.serverPort) : '';
  const serverUser = (tunnelType === 6) ? '' : (fields.serverUser || ''); // UDP usa UdpAuth, User/Pass vacíos
  const serverPass = (tunnelType === 6) ? '' : (fields.serverPass || '');
  const proxyIp = fields.proxyIp || '';
  const proxyPort = fields.proxyPort ? String(fields.proxyPort) : '';
  const sslPort = fields.sslPort ? String(fields.sslPort) : '';
  const payload = fields.payload || '';
  const sni = fields.sni || '';
  const slowdns = fields.slowdns || '';
  const slowchave = fields.slowchave || '';
  const nameserver = fields.nameserver || '';

  const udpServer = fields.udpServer || '';
  const udpPort = fields.udpPort ? String(fields.udpPort) : '';
  const udpAuth = fields.udpAuth || '';
  const udpObfs = fields.udpObfs || '';
  const udpUp = fields.udpUp || '';
  const udpDown = fields.udpDown || '';

  let v2rayJsonString = '';
  if (isV2ray) {
    if (fields.jsonV2ray) {
      const sanitized = sanitizeV2rayJson(fields.jsonV2ray);
      v2rayJsonString = sanitized.isValid ? sanitized.jsonString : fields.jsonV2ray;
    } else {
      v2rayJsonString = JSON.stringify(V2RAY_BASE_XRAY_JSON, null, 1);
    }
  }

  // Lista ordenada de entradas de Java Properties
  const entries: Array<[string, string]> = [
    ['file.appVersionCode', String(appVersionCode)],
    ['file.validade', String(validade)],
    ['file.proteger', String(proteger)],
    ['file.pedirLogin', String(pedirLogin)],
    ['bloquearRoot', String(bloquearRoot)],
    ['file.msg', fileMsg],
    ['Name', name],
    ['Info', info],
    ['FLAG', flag],
    ['tunnelType', String(tunnelType)],
    ['isV2ray', isV2ray ? 'true' : 'false'],
    ['ServerIP', serverIp],
    ['ServerPort', serverPort],
    ['ServerUser', serverUser],
    ['ServerPass', serverPass],
    ['ProxyIP', proxyIp],
    ['ProxyPort', proxyPort],
    ['SSLPort', sslPort],
    ['Payload', payload],
    ['SNI', sni],
    ['Slowdns', slowdns],
    ['Slowchave', slowchave],
    ['Nameserver', nameserver],
    ['UdpServer', udpServer],
    ['UdpPort', udpPort],
    ['UdpAuth', udpAuth],
    ['UdpObfs', udpObfs],
    ['UdpUp', udpUp],
    ['UdpDown', udpDown],
    ['Json', isV2ray ? v2rayJsonString : ''],
    ['v2rayJson', isV2ray ? v2rayJsonString : ''],
    ['ZYuHTCH', isV2ray ? v2rayJsonString : '']
  ];

  const xmlEntries = entries
    .map(([key, value]) => {
      if (!value) {
        return `<entry key="${escapeXml(key)}"></entry>`;
      }
      return `<entry key="${escapeXml(key)}">${escapeXml(value)}</entry>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE properties SYSTEM "http://java.sun.com/dtd/properties.dtd">
<properties>
${xmlEntries}
</properties>`;
}

// ==============================================================================
// 6. PARSER DE ARCHIVOS .AVG IMPORTADOS
// ==============================================================================

export interface ParsedAvgResult {
  ok: boolean;
  tunnelType: number;
  protocoloNombre: string;
  fields: AvgTemplateFields;
  entries: Record<string, string>;
  warnings: string[];
  error?: string;
  originalXml: string;
}

/**
 * Parsea un archivo .avg (XML Java Properties) con una librería XML real
 */
export function parseAvgXml(xmlContent: string): ParsedAvgResult {
  const warnings: string[] = [];

  if (!xmlContent || !xmlContent.trim()) {
    return {
      ok: false,
      tunnelType: 7,
      protocoloNombre: 'Desconocido',
      fields: {} as any,
      entries: {},
      warnings: [],
      error: 'El contenido del archivo está vacío.',
      originalXml: ''
    };
  }

  try {
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      trimValues: false,
      isArray: (_name, jpath) => jpath === 'properties.entry'
    });

    const parsed = parser.parse(xmlContent);

    if (!parsed || !parsed.properties || !Array.isArray(parsed.properties.entry)) {
      return {
        ok: false,
        tunnelType: 7,
        protocoloNombre: 'Desconocido',
        fields: {} as any,
        entries: {},
        warnings: [],
        error: 'El archivo no tiene el formato Java Properties XML válido (<properties><entry key="...">...</entry></properties>).',
        originalXml: xmlContent
      };
    }

    const rawEntries: Record<string, string> = {};
    for (const item of parsed.properties.entry) {
      const key = item['@_key'];
      if (!key) continue;
      const textVal = item['#text'];
      const strVal = textVal === undefined || textVal === null ? '' : String(textVal);
      rawEntries[key] = strVal;
    }

    // Detectar tunnelType
    let tunnelType = parseInt(rawEntries['tunnelType'] || '', 10);
    const isV2rayExplicit = rawEntries['isV2ray'] === 'true' || Boolean(rawEntries['Json'] || rawEntries['v2rayJson']);

    if (isNaN(tunnelType) || tunnelType < 1 || tunnelType > 9) {
      if (isV2rayExplicit) {
        tunnelType = 7;
        warnings.push('tunnelType no especificado; inferido como 7 (V2Ray / Xray).');
      } else if (rawEntries['Slowdns'] || rawEntries['Nameserver']) {
        tunnelType = 5;
        warnings.push('tunnelType inferido como 5 (SlowDNS).');
      } else if (rawEntries['UdpAuth'] || rawEntries['UdpObfs']) {
        tunnelType = 6;
        warnings.push('tunnelType inferido como 6 (UDP / Hysteria).');
      } else if (rawEntries['SNI']) {
        tunnelType = rawEntries['Payload'] ? 4 : 3;
        warnings.push(`tunnelType inferido como ${tunnelType} (${tunnelType === 4 ? 'Payload + SSL' : 'SSL'}).`);
      } else if (rawEntries['ProxyIP']) {
        tunnelType = 2;
        warnings.push('tunnelType inferido como 2 (SSH Proxy / Inject).');
      } else {
        tunnelType = 1;
        warnings.push('tunnelType no especificado; inferido como 1 (SSH Direct).');
      }
    }

    const protoDef = PROTOCOLOS_AVG[tunnelType] || PROTOCOLOS_AVG[7];

    // Procesar V2Ray JSON si aplica
    let jsonV2ray = rawEntries['Json'] || rawEntries['v2rayJson'] || rawEntries['ZYuHTCH'] || '';
    if (tunnelType === 7 || isV2rayExplicit) {
      if (jsonV2ray) {
        const san = sanitizeV2rayJson(jsonV2ray);
        if (san.warnings.length > 0) {
          warnings.push(...san.warnings);
        }
        if (san.isValid) {
          jsonV2ray = san.jsonString;
        } else if (san.error) {
          warnings.push(san.error);
        }
      }
    }

    // Extraer campos
    const validade = parseInt(rawEntries['file.validade'] || '', 10) || undefined;
    const appVersionCode = parseInt(rawEntries['file.appVersionCode'] || '1', 10) || 1;
    const proteger = parseInt(rawEntries['file.proteger'] || '1', 10) || 1;
    const pedirLogin = parseInt(rawEntries['file.pedirLogin'] || '0', 10) || 0;
    const bloquearRoot = parseInt(rawEntries['bloquearRoot'] || '0', 10) || 0;

    const fields: AvgTemplateFields = {
      tunnelType,
      nombre: rawEntries['Name'] || rawEntries['file.msg'] || `Perfil ${protoDef.nombre}`,
      flag: (rawEntries['FLAG'] || 'co').toLowerCase().trim(),
      info: rawEntries['Info'] || rawEntries['file.msg'] || protoDef.nombre,
      fileMsg: rawEntries['file.msg'] || rawEntries['Name'] || '',
      serverIp: rawEntries['ServerIP'] || '',
      serverPort: parseInt(rawEntries['ServerPort'] || '', 10) || protoDef.puertoDefault,
      serverUser: rawEntries['ServerUser'] || '',
      serverPass: rawEntries['ServerPass'] || '',
      proxyIp: rawEntries['ProxyIP'] || '',
      proxyPort: parseInt(rawEntries['ProxyPort'] || '', 10) || undefined,
      sslPort: parseInt(rawEntries['SSLPort'] || '', 10) || undefined,
      payload: rawEntries['Payload'] || '',
      sni: rawEntries['SNI'] || '',
      slowdns: rawEntries['Slowdns'] || '',
      slowchave: rawEntries['Slowchave'] || '',
      nameserver: rawEntries['Nameserver'] || '',
      udpServer: rawEntries['UdpServer'] || '',
      udpPort: parseInt(rawEntries['UdpPort'] || '', 10) || undefined,
      udpAuth: rawEntries['UdpAuth'] || '',
      udpObfs: rawEntries['UdpObfs'] || '',
      udpUp: rawEntries['UdpUp'] || '',
      udpDown: rawEntries['UdpDown'] || '',
      jsonV2ray,
      isV2ray: Boolean(isV2rayExplicit || tunnelType === 7),
      appVersionCode,
      proteger,
      pedirLogin,
      bloquearRoot,
      validade
    };

    // Validar campos requeridos por protocolo
    for (const reqField of protoDef.camposRequeridos) {
      if (reqField === 'Json' && !fields.jsonV2ray) {
        warnings.push(`Falta el campo obligatorio '${reqField}' para el protocolo ${protoDef.nombre}.`);
      } else if (reqField !== 'Json' && !rawEntries[reqField] && !((fields as any)[reqField.toLowerCase()])) {
        warnings.push(`El campo '${reqField}' está vacío o ausente (requerido para ${protoDef.nombre}).`);
      }
    }

    return {
      ok: true,
      tunnelType,
      protocoloNombre: protoDef.nombre,
      fields,
      entries: rawEntries,
      warnings,
      originalXml: xmlContent
    };
  } catch (err: any) {
    return {
      ok: false,
      tunnelType: 7,
      protocoloNombre: 'Error',
      fields: {} as any,
      entries: {},
      warnings: [],
      error: 'Error al procesar el XML: ' + err.message,
      originalXml: xmlContent
    };
  }
}

// ==============================================================================
// 7. GENERACIÓN PERSONALIZADA PARA DISPOSITIVOS (VALIDEZ 24H)
// ==============================================================================

export interface PlantillaAvgRow {
  id: number;
  nombre: string;
  protocolo: string;
  tunnel_type: number;
  operador_id?: number | null;
  operador_nombre?: string;
  operador_bandera?: string;
  flag?: string;
  info?: string;
  file_msg?: string;
  server_ip?: string;
  server_port?: number;
  server_user?: string;
  server_pass?: string;
  proxy_ip?: string;
  proxy_port?: number;
  ssl_port?: number;
  payload?: string;
  sni?: string;
  slowdns?: string;
  slowchave?: string;
  nameserver?: string;
  udp_server?: string;
  udp_port?: number;
  udp_auth?: string;
  udp_obfs?: string;
  udp_up?: string;
  udp_down?: string;
  json_v2ray?: string;
  is_v2ray?: number;
  app_version_code?: number;
  proteger?: number;
  pedir_login?: number;
  bloquear_root?: number;
  contenido_xml?: string;
  notas?: string;
  activo?: number;
}

export interface GeneratedDeviceAvg {
  nombreArchivo: string;
  contenido: string;
  contenidoBase64: string;
  protocolo: string;
  operador: string;
  expiraEn: number;
  expiraEnIso: string;
}

/**
 * Genera el archivo .avg personalizado para un dispositivo:
 * - Validez: exactamente 24 horas (`expiraEnMs`).
 * - file.proteger = 1, file.pedirLogin = 0.
 * - SSH (1..5, 8, 9): ServerUser = usuario, ServerPass = clave.
 * - UDP (6): UdpAuth = usuario:clave, ServerUser y ServerPass vacíos.
 * - V2Ray (7): inyecta UUID derivado o real en el outbounds de Xray.
 */
export function generateAvgXmlForDevice(
  plantilla: PlantillaAvgRow,
  usuario: string,
  clave: string,
  expiraEnMs: number,
  deviceUuid: string
): GeneratedDeviceAvg {
  const tunnelType = plantilla.tunnel_type || 7;
  const isV2ray = Boolean(plantilla.is_v2ray || tunnelType === 7);

  // Copia de campos base
  const fields: AvgTemplateFields = {
    tunnelType,
    nombre: plantilla.nombre,
    flag: plantilla.flag || 'co',
    info: plantilla.info || plantilla.nombre,
    fileMsg: plantilla.file_msg || plantilla.nombre,
    serverIp: plantilla.server_ip || '',
    serverPort: plantilla.server_port || PROTOCOLOS_AVG[tunnelType]?.puertoDefault || 22,
    serverUser: plantilla.server_user || '',
    serverPass: plantilla.server_pass || '',
    proxyIp: plantilla.proxy_ip || '',
    proxyPort: plantilla.proxy_port || undefined,
    sslPort: plantilla.ssl_port || undefined,
    payload: plantilla.payload || '',
    sni: plantilla.sni || '',
    slowdns: plantilla.slowdns || '',
    slowchave: plantilla.slowchave || '',
    nameserver: plantilla.nameserver || '',
    udpServer: plantilla.udp_server || '',
    udpPort: plantilla.udp_port || undefined,
    udpAuth: plantilla.udp_auth || '',
    udpObfs: plantilla.udp_obfs || '',
    udpUp: plantilla.udp_up || '',
    udpDown: plantilla.udp_down || '',
    jsonV2ray: plantilla.json_v2ray || '',
    isV2ray,
    appVersionCode: 1,
    proteger: 1, // OBLIGATORIO: sin 1 la app ignora la validez y expone datos
    pedirLogin: 0,
    bloquearRoot: plantilla.bloquear_root ?? 0,
    validade: expiraEnMs
  };

  // Ajustes de credenciales por protocolo
  if ([1, 2, 3, 4, 5, 8, 9].includes(tunnelType)) {
    fields.serverUser = usuario;
    fields.serverPass = clave;
  } else if (tunnelType === 6) {
    // UDP Hysteria: la app sobrescribe UdpAuth si ServerUser no está vacío
    fields.udpAuth = `${usuario}:${clave}`;
    fields.serverUser = '';
    fields.serverPass = '';
  } else if (tunnelType === 7 || isV2ray) {
    // V2Ray: asignar usuario en ServerUser para validación y UUID del dispositivo en Xray
    fields.serverUser = usuario;
    const v2rayId = deviceUuidToV2rayId(deviceUuid);
    let xrayJson: any;

    try {
      xrayJson = JSON.parse(fields.jsonV2ray || '{}');
    } catch {
      xrayJson = JSON.parse(JSON.stringify(V2RAY_BASE_XRAY_JSON));
    }

    if (xrayJson.outbounds?.[0]?.settings?.vnext?.[0]?.users?.[0]) {
      xrayJson.outbounds[0].settings.vnext[0].users[0].id = v2rayId;
    }

    const sanitized = sanitizeV2rayJson(xrayJson);
    fields.jsonV2ray = sanitized.isValid ? sanitized.jsonString : JSON.stringify(xrayJson);
  }

  const xml = buildAvgXml(fields);
  const base64 = Buffer.from(xml, 'utf8').toString('base64');

  // Nombre de archivo seguro
  const cleanName = (plantilla.nombre || 'config')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 32);

  const cleanOp = (plantilla.operador_nombre || 'global')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 16);

  const nombreArchivo = `${cleanName}_${cleanOp}_24h.avg`;

  return {
    nombreArchivo,
    contenido: xml,
    contenidoBase64: base64,
    protocolo: plantilla.protocolo || PROTOCOLOS_AVG[tunnelType]?.nombre || 'V2Ray / Xray',
    operador: plantilla.operador_nombre || 'Global',
    expiraEn: expiraEnMs,
    expiraEnIso: new Date(expiraEnMs).toISOString()
  };
}
