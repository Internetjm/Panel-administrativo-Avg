// Shared types, validation, country metadata, and default seed catalog for AVG VPN Multi-VPS Catalog

export type AvgMethod =
  | 'ssh_direct'
  | 'ssh_proxy'
  | 'ssh_ssl'
  | 'payload_ssl'
  | 'slowdns'
  | 'udp'
  | 'v2ray';

export type VpsStrategy = 'fixed' | 'round_robin' | 'random' | 'weighted';

export type V2Protocol = 'vmess' | 'vless' | 'trojan';
export type V2Security = 'none' | 'tls';

export interface AvgV2Config {
  protocol: V2Protocol;
  security: V2Security;
  port: number;
  host: string;
  sni: string;
  path: string;
}

export interface VpsServerRecord {
  id: string;
  name: string;
  url: string;
  api_key_enc: string;
  api_key_hint: string;
  enabled: number;
  weight: number;
  notes: string;
  last_info_json: string | null;
  last_checked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface VpsServerPublic {
  id: string;
  name: string;
  url: string;
  has_api_key: boolean;
  api_key_masked: string;
  enabled: boolean;
  weight: number;
  notes: string;
  last_info: Record<string, any> | null;
  last_checked_at: string | null;
  profile_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface AvgVpnProfile {
  id: string;
  name: string;
  country: string; // 2-letter ISO uppercase
  carrier: string;
  method: AvgMethod;
  enabled: boolean;
  vps_ids: string[];
  strategy: VpsStrategy;
  front: string;
  port: number;
  sni: string;
  payload: string;
  proxy_host: string;
  proxy_port: number;
  dns_resolver: string;
  udp_up: string;
  udp_down: string;
  v2: AvgV2Config;
  notes: string;
  created_at?: string;
  updated_at?: string;
}

export interface AvgVpnProfileRow {
  id: string;
  name: string;
  country: string;
  carrier: string;
  method: string;
  enabled: number;
  vps_ids_json: string;
  strategy: string;
  rr_cursor: number;
  front: string;
  port: number;
  sni: string;
  payload: string;
  proxy_host: string;
  proxy_port: number;
  dns_resolver: string;
  udp_up: string;
  udp_down: string;
  v2_json: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface GenerationHistoryRow {
  id: number;
  created_at: string;
  profile_id: string;
  profile_name: string;
  country: string;
  carrier: string;
  method: string;
  vps_id: string;
  vps_name: string;
  username: string;
  expires_at: string;
  source: string;
}

export const VALID_METHODS: AvgMethod[] = [
  'ssh_direct',
  'ssh_proxy',
  'ssh_ssl',
  'payload_ssl',
  'slowdns',
  'udp',
  'v2ray',
];

export const VALID_STRATEGIES: VpsStrategy[] = [
  'fixed',
  'round_robin',
  'random',
  'weighted',
];

export const METHOD_LABELS: Record<AvgMethod, string> = {
  ssh_direct: 'SSH Direct',
  ssh_proxy: 'SSH Proxy',
  ssh_ssl: 'SSL',
  payload_ssl: 'Payload + SSL',
  slowdns: 'SlowDNS',
  udp: 'UDP',
  v2ray: 'V2Ray',
};

export const COUNTRY_META: Record<string, { name: string; flag: string }> = {
  CO: { name: 'Colombia', flag: '🇨🇴' },
  MX: { name: 'México', flag: '🇲🇽' },
  PE: { name: 'Perú', flag: '🇵🇪' },
  EC: { name: 'Ecuador', flag: '🇪🇨' },
  CL: { name: 'Chile', flag: '🇨🇱' },
  AR: { name: 'Argentina', flag: '🇦🇷' },
  VE: { name: 'Venezuela', flag: '🇻🇪' },
  BR: { name: 'Brasil', flag: '🇧🇷' },
  US: { name: 'Estados Unidos', flag: '🇺🇸' },
  PA: { name: 'Panamá', flag: '🇵🇦' },
  DO: { name: 'República Dominicana', flag: '🇩🇴' },
  GT: { name: 'Guatemala', flag: '🇬🇹' },
  HN: { name: 'Honduras', flag: '🇭🇳' },
  SV: { name: 'El Salvador', flag: '🇸🇻' },
  NI: { name: 'Nicaragua', flag: '🇳🇮' },
  CR: { name: 'Costa Rica', flag: '🇨🇷' },
  BO: { name: 'Bolivia', flag: '🇧🇴' },
  PY: { name: 'Paraguay', flag: '🇵🇾' },
  UY: { name: 'Uruguay', flag: '🇺🇾' },
  ES: { name: 'España', flag: '🇪🇸' },
  CA: { name: 'Canadá', flag: '🇨🇦' },
  GB: { name: 'Reino Unido', flag: '🇬🇧' },
  DE: { name: 'Alemania', flag: '🇩🇪' },
  FR: { name: 'Francia', flag: '🇫🇷' },
  NL: { name: 'Países Bajos', flag: '🇳🇱' },
};

export function getCountryName(code: string): string {
  const upper = (code || '').toUpperCase();
  return COUNTRY_META[upper]?.name || upper;
}

export function getCountryFlag(code: string): string {
  const upper = (code || '').toUpperCase();
  if (COUNTRY_META[upper]?.flag) return COUNTRY_META[upper].flag;
  if (/^[A-Z]{2}$/.test(upper)) {
    const codePoints = [...upper].map(c => 127397 + c.charCodeAt(0));
    return String.fromCodePoint(...codePoints);
  }
  return '🌐';
}

export const DEFAULT_V2_CONFIG: AvgV2Config = {
  protocol: 'vmess',
  security: 'tls',
  port: 443,
  host: '{DOMAIN}',
  sni: '',
  path: 'auto',
};

export function rowToProfile(row: AvgVpnProfileRow): AvgVpnProfile {
  let vpsIds: string[] = [];
  try {
    const parsed = JSON.parse(row.vps_ids_json || '[]');
    if (Array.isArray(parsed)) vpsIds = parsed.map(String).filter(Boolean);
  } catch {
    vpsIds = [];
  }

  let v2: AvgV2Config = { ...DEFAULT_V2_CONFIG };
  try {
    const parsed = JSON.parse(row.v2_json || '{}');
    if (parsed && typeof parsed === 'object') {
      v2 = {
        protocol: (['vmess', 'vless', 'trojan'].includes(parsed.protocol) ? parsed.protocol : 'vmess') as V2Protocol,
        security: (['none', 'tls'].includes(parsed.security) ? parsed.security : 'tls') as V2Security,
        port: Number.isFinite(Number(parsed.port)) ? Number(parsed.port) : 443,
        host: typeof parsed.host === 'string' ? parsed.host : '{DOMAIN}',
        sni: typeof parsed.sni === 'string' ? parsed.sni : '',
        path: typeof parsed.path === 'string' && parsed.path.trim() ? parsed.path.trim() : 'auto',
      };
    }
  } catch {
    v2 = { ...DEFAULT_V2_CONFIG };
  }

  return {
    id: row.id,
    name: row.name,
    country: (row.country || 'CO').toUpperCase(),
    carrier: row.carrier || '',
    method: (VALID_METHODS.includes(row.method as AvgMethod) ? row.method : 'ssh_ssl') as AvgMethod,
    enabled: row.enabled === 1,
    vps_ids: vpsIds,
    strategy: (VALID_STRATEGIES.includes(row.strategy as VpsStrategy) ? row.strategy : 'round_robin') as VpsStrategy,
    front: row.front ?? '',
    port: Number(row.port) || 0,
    sni: row.sni ?? '',
    payload: row.payload ?? '',
    proxy_host: row.proxy_host ?? '',
    proxy_port: Number(row.proxy_port) || 0,
    dns_resolver: row.dns_resolver ?? '',
    udp_up: row.udp_up ?? '',
    udp_down: row.udp_down ?? '',
    v2,
    notes: row.notes ?? '',
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function rowToVpsPublic(row: VpsServerRecord, profileCount?: number): VpsServerPublic {
  let lastInfo: Record<string, any> | null = null;
  if (row.last_info_json) {
    try {
      lastInfo = JSON.parse(row.last_info_json);
    } catch {
      lastInfo = null;
    }
  }
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    has_api_key: Boolean(row.api_key_enc && row.api_key_enc.length > 0),
    api_key_masked: row.api_key_hint || (row.api_key_enc ? '••••••••' : ''),
    enabled: row.enabled === 1,
    weight: Number(row.weight) || 1,
    notes: row.notes || '',
    last_info: lastInfo,
    last_checked_at: row.last_checked_at || null,
    profile_count: profileCount,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function slugifyProfileId(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 64);
}

/**
 * Validates and normalizes an AVG VPN Profile according to the exact panel & jm_api.py rules.
 */
export function validateAndNormalizeProfile(input: any): {
  valid: boolean;
  profile?: AvgVpnProfile;
  errors: string[];
} {
  const errors: string[] = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['El perfil debe ser un objeto JSON válido.'] };
  }

  const id = String(input.id || '').trim();
  if (!/^[a-z0-9_-]{3,64}$/.test(id)) {
    errors.push('id debe tener entre 3 y 64 caracteres usando solo a-z, 0-9, _ y -.');
  }

  const name = String(input.name || '').trim();
  if (!name || name.length > 120) {
    errors.push('name es obligatorio (máximo 120 caracteres).');
  }

  const country = String(input.country || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) {
    errors.push('country debe ser un código ISO de exactamente 2 letras (ej. CO, MX, PE).');
  }

  const carrier = String(input.carrier || '').trim();
  if (!carrier || carrier.length > 80) {
    errors.push('carrier (compañía) es obligatorio.');
  }

  const method = String(input.method || '').trim() as AvgMethod;
  if (!VALID_METHODS.includes(method)) {
    errors.push(`method inválido. Valores permitidos: ${VALID_METHODS.join(', ')}.`);
  }

  const strategy = (String(input.strategy || 'round_robin').trim() || 'round_robin') as VpsStrategy;
  if (!VALID_STRATEGIES.includes(strategy)) {
    errors.push(`strategy inválida. Valores permitidos: ${VALID_STRATEGIES.join(', ')}.`);
  }

  const enabled = input.enabled === undefined ? true : Boolean(input.enabled);

  const rawVpsIds = Array.isArray(input.vps_ids) ? input.vps_ids : [];
  const vps_ids: string[] = Array.from(
    new Set(rawVpsIds.map((v: any) => String(v || '').trim()).filter(Boolean))
  );

  const front = String(input.front ?? '').trim();
  const port = input.port === '' || input.port === undefined || input.port === null ? 0 : Number(input.port);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    errors.push('port debe ser un entero entre 0 y 65535.');
  }

  const sni = String(input.sni ?? '').trim();
  const payload = String(input.payload ?? '');
  if (payload.length > 3000) {
    errors.push('payload no puede superar 3000 caracteres.');
  }

  const proxy_host = String(input.proxy_host ?? '').trim();
  const proxy_port =
    input.proxy_port === '' || input.proxy_port === undefined || input.proxy_port === null
      ? 0
      : Number(input.proxy_port);
  if (!Number.isInteger(proxy_port) || proxy_port < 0 || proxy_port > 65535) {
    errors.push('proxy_port debe ser un entero entre 0 y 65535.');
  }

  const dns_resolver = String(input.dns_resolver ?? '').trim();
  const udp_up = String(input.udp_up ?? '').trim();
  const udp_down = String(input.udp_down ?? '').trim();
  const notes = String(input.notes ?? '').trim();

  const rawV2 = input.v2 && typeof input.v2 === 'object' ? input.v2 : {};
  const v2Protocol = String(rawV2.protocol || 'vmess').trim() as V2Protocol;
  const v2Security = String(rawV2.security || 'tls').trim() as V2Security;
  const v2Port =
    rawV2.port === '' || rawV2.port === undefined || rawV2.port === null
      ? v2Security === 'none'
        ? 80
        : 443
      : Number(rawV2.port);
  const v2Host = String(rawV2.host ?? '{DOMAIN}').trim();
  const v2Sni = String(rawV2.sni ?? '').trim();
  const v2Path = String(rawV2.path ?? 'auto').trim() || 'auto';

  if (method === 'v2ray') {
    if (!['vmess', 'vless', 'trojan'].includes(v2Protocol)) {
      errors.push('v2.protocol debe ser vmess, vless o trojan.');
    }
    if (!['none', 'tls'].includes(v2Security)) {
      errors.push('v2.security debe ser none o tls.');
    }
    if (!Number.isInteger(v2Port) || v2Port < 0 || v2Port > 65535) {
      errors.push('v2.port debe ser un entero entre 0 y 65535.');
    }
    if (v2Path !== 'auto' && !v2Path.startsWith('/')) {
      errors.push('v2.path debe ser "auto" o comenzar con "/".');
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    profile: {
      id,
      name,
      country,
      carrier,
      method,
      enabled,
      vps_ids,
      strategy,
      front,
      port,
      sni,
      payload,
      proxy_host,
      proxy_port,
      dns_resolver,
      udp_up,
      udp_down,
      v2: {
        protocol: ['vmess', 'vless', 'trojan'].includes(v2Protocol) ? v2Protocol : 'vmess',
        security: ['none', 'tls'].includes(v2Security) ? v2Security : 'tls',
        port: Number.isInteger(v2Port) && v2Port >= 0 && v2Port <= 65535 ? v2Port : 443,
        host: v2Host,
        sni: v2Sni,
        path: v2Path === 'auto' || v2Path.startsWith('/') ? v2Path : 'auto',
      },
      notes,
    },
  };
}

/**
 * Serializes a profile into the exact clean payload sent to jm_api.py (/api/v1/preview & /api/v1/render).
 */
export function buildProfilePayloadForVps(profile: AvgVpnProfile): Record<string, any> {
  const payload: Record<string, any> = {
    id: profile.id,
    name: profile.name,
    country: profile.country,
    carrier: profile.carrier,
    method: profile.method,
    front: profile.front,
    port: profile.port,
    sni: profile.sni,
    payload: profile.payload,
    proxy_host: profile.proxy_host,
    proxy_port: profile.proxy_port,
    dns_resolver: profile.dns_resolver,
    udp_up: profile.udp_up,
    udp_down: profile.udp_down,
  };

  if (profile.method === 'v2ray') {
    payload.v2 = {
      protocol: profile.v2.protocol,
      security: profile.v2.security,
      port: profile.v2.port,
      host: profile.v2.host,
      sni: profile.v2.sni,
      path: profile.v2.path,
    };
  }

  return payload;
}

/**
 * Formats a human-readable title for public API responses.
 * Example: "Movistar Sin redes (nequi) · Colombia · SSL"
 */
export function buildPublicProfileTitle(profile: Pick<AvgVpnProfile, 'name' | 'country' | 'method'>): string {
  const countryName = getCountryName(profile.country);
  const methodLabel = METHOD_LABELS[profile.method] || profile.method;
  return `${profile.name} · ${countryName} · ${methodLabel}`;
}

/**
 * Built-in fallback seed catalog used when avg_catalog_seed.json is not placed on disk yet.
 */
export const DEFAULT_AVG_CATALOG_SEED: AvgVpnProfile[] = [
  {
    id: 'co-movistar-ssh-ssl-movistar-sin-redes-nequi',
    name: 'Movistar Sin redes (nequi)',
    country: 'CO',
    carrier: 'Movistar',
    method: 'ssh_ssl',
    enabled: true,
    vps_ids: ['vps1'],
    strategy: 'round_robin',
    front: '{DOMAIN}',
    port: 443,
    sni: 'm.nequi.co',
    payload: '',
    proxy_host: '',
    proxy_port: 0,
    dns_resolver: '',
    udp_up: '',
    udp_down: '',
    v2: { ...DEFAULT_V2_CONFIG },
    notes: 'Perfil SSL estándar para Movistar Colombia vía SNI Nequi.',
  },
  {
    id: 'co-movistar-v2ray-vmess-tls-nequi',
    name: 'Movistar Vmess TLS (nequi)',
    country: 'CO',
    carrier: 'Movistar',
    method: 'v2ray',
    enabled: true,
    vps_ids: ['vps1'],
    strategy: 'round_robin',
    front: '{DOMAIN}',
    port: 443,
    sni: '',
    payload: '',
    proxy_host: '',
    proxy_port: 0,
    dns_resolver: '',
    udp_up: '',
    udp_down: '',
    v2: {
      protocol: 'vmess',
      security: 'tls',
      port: 443,
      host: '{DOMAIN}',
      sni: 'm.nequi.co',
      path: 'auto',
    },
    notes: 'V2Ray VMess WS TLS.',
  },
  {
    id: 'co-claro-payload-ssl-redes',
    name: 'Claro Redes Payload + SSL',
    country: 'CO',
    carrier: 'Claro',
    method: 'payload_ssl',
    enabled: true,
    vps_ids: ['vps1'],
    strategy: 'fixed',
    front: '{DOMAIN}',
    port: 443,
    sni: 'm.whatsapp.net',
    payload: 'GET / HTTP/1.1[crlf]Host: {DOMAIN}[crlf]Upgrade: websocket[crlf]Connection: Upgrade[crlf][crlf]',
    proxy_host: '',
    proxy_port: 0,
    dns_resolver: '',
    udp_up: '',
    udp_down: '',
    v2: { ...DEFAULT_V2_CONFIG },
    notes: 'Claro Colombia con payload WS sobre TLS.',
  },
  {
    id: 'co-tigo-ssh-proxy-ws80',
    name: 'Tigo WebSocket Puerto 80',
    country: 'CO',
    carrier: 'Tigo',
    method: 'ssh_proxy',
    enabled: true,
    vps_ids: ['vps1'],
    strategy: 'weighted',
    front: '{DOMAIN}',
    port: 22,
    sni: '',
    payload: 'GET / HTTP/1.1[crlf]Host: [rotate=tigo.com.co;mi.tigo.com.co][crlf]Upgrade: websocket[crlf]Connection: Upgrade[crlf][crlf]',
    proxy_host: '{DOMAIN}',
    proxy_port: 80,
    dns_resolver: '',
    udp_up: '',
    udp_down: '',
    v2: { ...DEFAULT_V2_CONFIG },
    notes: 'Inyección HTTP puerto 80 con rotación de host.',
  },
  {
    id: 'co-wom-udp-hysteria',
    name: 'WOM UDP Hysteria Rápido',
    country: 'CO',
    carrier: 'WOM',
    method: 'udp',
    enabled: true,
    vps_ids: ['vps1'],
    strategy: 'random',
    front: '{DOMAIN}',
    port: 0,
    sni: '',
    payload: '',
    proxy_host: '',
    proxy_port: 0,
    dns_resolver: '',
    udp_up: '100 Mbps',
    udp_down: '100 Mbps',
    v2: { ...DEFAULT_V2_CONFIG },
    notes: 'Usa rango de puertos, obfs y credenciales del VPS.',
  },
  {
    id: 'mx-telcel-slowdns-basico',
    name: 'Telcel SlowDNS Respaldo',
    country: 'MX',
    carrier: 'Telcel',
    method: 'slowdns',
    enabled: true,
    vps_ids: ['vps1'],
    strategy: 'fixed',
    front: '',
    port: 0,
    sni: '',
    payload: '',
    proxy_host: '',
    proxy_port: 0,
    dns_resolver: '1.1.1.1',
    udp_up: '',
    udp_down: '',
    v2: { ...DEFAULT_V2_CONFIG },
    notes: 'NS y llave pública provistos automáticamente por el VPS.',
  },
];
