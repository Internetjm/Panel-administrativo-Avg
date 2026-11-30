// Frontend shared types, method styles, country flags, and client-side validators for Archivos AVG Multi-VPS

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
}

export interface AvgVpnProfile {
  id: string;
  name: string;
  country: string;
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
  wallpaper_id?: number | null;
  wallpaper_nombre?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface WallpaperOption {
  cod_wallpaper: number;
  nombre: string;
  categoria: string;
  es_premium: number;
  activo: number;
  profile_id: string | null;
}

export interface GenerationHistoryItem {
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

export interface AvgMetaResponse {
  stats: {
    vps_total: number;
    vps_active: number;
    profiles_total: number;
    profiles_active: number;
    generations_today: number;
  };
  public_api: {
    configured: boolean;
    api_key_masked: string;
    endpoints: {
      profiles: string;
      generate: string;
      generate_many: string;
    };
  };
  seed_file_available: boolean;
}

export const METHOD_INFO: Record<
  AvgMethod,
  { label: string; short: string; colorClass: string; fieldsHint: string }
> = {
  ssh_direct: {
    label: 'SSH Direct',
    short: 'SSH Direct',
    colorClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    fieldsHint: 'front, port, payload',
  },
  ssh_proxy: {
    label: 'SSH Proxy',
    short: 'SSH Proxy',
    colorClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    fieldsHint: 'front, port, proxy_host, proxy_port, payload',
  },
  ssh_ssl: {
    label: 'SSH SSL',
    short: 'SSL',
    colorClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    fieldsHint: 'front, port, sni',
  },
  payload_ssl: {
    label: 'Payload + SSL',
    short: 'Payload+SSL',
    colorClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    fieldsHint: 'front, port, sni, payload',
  },
  slowdns: {
    label: 'SlowDNS',
    short: 'SlowDNS',
    colorClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    fieldsHint: 'dns_resolver (NS y llave salen del VPS)',
  },
  udp: {
    label: 'UDP / Hysteria',
    short: 'UDP',
    colorClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    fieldsHint: 'host/puertos/obfs del VPS · opcional udp_up/udp_down',
  },
  v2ray: {
    label: 'V2Ray / Xray',
    short: 'V2Ray',
    colorClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    fieldsHint: 'front, v2 (protocol, security, port, host, sni, path)',
  },
};

export const ALL_METHODS: AvgMethod[] = [
  'ssh_direct',
  'ssh_proxy',
  'ssh_ssl',
  'payload_ssl',
  'slowdns',
  'udp',
  'v2ray',
];

export const STRATEGY_OPTIONS: Array<{ value: VpsStrategy; label: string; desc: string }> = [
  { value: 'fixed', label: 'Fijo (fixed)', desc: 'Usa siempre el primer VPS activo de la lista.' },
  { value: 'round_robin', label: 'Rotación (round_robin)', desc: 'Turna equitativamente entre los VPS activos.' },
  { value: 'random', label: 'Aleatorio (random)', desc: 'Elige un VPS activo al azar en cada solicitud.' },
  { value: 'weighted', label: 'Por peso (weighted)', desc: 'Distribuye según el peso configurado en cada VPS.' },
];

export const PAYLOAD_TOKENS = [
  '[crlf]',
  '[lf]',
  '[split]',
  '[ua]',
  '[rotate=a;b]',
  '[host_port]',
  '[protocol]',
  '{DOMAIN}',
  '{FRONT}',
  '{USER}',
  '{PASS}',
  '{UUID}',
];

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
  DO: { name: 'Rep. Dominicana', flag: '🇩🇴' },
  GT: { name: 'Guatemala', flag: '🇬🇹' },
  HN: { name: 'Honduras', flag: '🇭🇳' },
  SV: { name: 'El Salvador', flag: '🇸🇻' },
  NI: { name: 'Nicaragua', flag: '🇳🇮' },
  CR: { name: 'Costa Rica', flag: '🇨🇷' },
  BO: { name: 'Bolivia', flag: '🇧🇴' },
  PY: { name: 'Paraguay', flag: '🇵🇾' },
  UY: { name: 'Uruguay', flag: '🇺🇾' },
  ES: { name: 'España', flag: '🇪🇸' },
};

export function getCountryDisplay(code: string): { name: string; flag: string } {
  const upper = (code || '').toUpperCase();
  if (COUNTRY_META[upper]) return COUNTRY_META[upper];
  let flag = '🌐';
  if (/^[A-Z]{2}$/.test(upper)) {
    flag = String.fromCodePoint(...[...upper].map(c => 127397 + c.charCodeAt(0)));
  }
  return { name: upper || 'Sin país', flag };
}

export function createEmptyProfile(defaultVpsIds: string[] = []): AvgVpnProfile {
  return {
    id: '',
    name: '',
    country: 'CO',
    carrier: '',
    method: 'ssh_ssl',
    enabled: true,
    vps_ids: defaultVpsIds,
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
      sni: '',
      path: 'auto',
    },
    notes: '',
  };
}

export function slugifyId(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 64);
}

export function validateProfileClient(p: AvgVpnProfile): string[] {
  const errors: string[] = [];
  if (!/^[a-z0-9_-]{3,64}$/.test(p.id || '')) {
    errors.push('El ID debe tener de 3 a 64 caracteres (solo a-z, 0-9, _ y -).');
  }
  if (!p.name?.trim()) {
    errors.push('El nombre del perfil es obligatorio.');
  }
  if (!/^[A-Z]{2}$/.test((p.country || '').trim().toUpperCase())) {
    errors.push('El país debe tener exactamente 2 letras ISO (ej. CO, MX).');
  }
  if (!p.carrier?.trim()) {
    errors.push('La compañía (operador) es obligatoria.');
  }
  if (!ALL_METHODS.includes(p.method)) {
    errors.push('Método inválido.');
  }
  if (!Number.isInteger(p.port) || p.port < 0 || p.port > 65535) {
    errors.push('El puerto debe estar entre 0 y 65535.');
  }
  if (!Number.isInteger(p.proxy_port) || p.proxy_port < 0 || p.proxy_port > 65535) {
    errors.push('El puerto proxy debe estar entre 0 y 65535.');
  }
  if ((p.payload || '').length > 3000) {
    errors.push('El payload supera el máximo de 3000 caracteres.');
  }
  if (p.method === 'v2ray') {
    if (!['vmess', 'vless', 'trojan'].includes(p.v2?.protocol)) {
      errors.push('v2.protocol debe ser vmess, vless o trojan.');
    }
    if (!['none', 'tls'].includes(p.v2?.security)) {
      errors.push('v2.security debe ser none o tls.');
    }
    if (!Number.isInteger(p.v2?.port) || p.v2.port < 0 || p.v2.port > 65535) {
      errors.push('v2.port debe estar entre 0 y 65535.');
    }
    const v2Path = (p.v2?.path || '').trim();
    if (v2Path !== 'auto' && !v2Path.startsWith('/')) {
      errors.push('v2.path debe ser "auto" o comenzar con "/".');
    }
  }
  return errors;
}
