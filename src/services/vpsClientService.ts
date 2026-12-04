import crypto from 'crypto';
import zlib from 'zlib';
import { getDb } from '../config/db';
import { decryptSecret, validateVpsUrl } from './avgSecretCrypto';
import {
  AvgVpnProfile,
  AvgVpnProfileRow,
  VpsServerRecord,
  buildProfilePayloadForVps,
  buildPublicProfileTitle,
  rowToProfile,
} from './avgCatalogTypes';

const VPS_TIMEOUT_MS = 10_000;

export class VpsRequestError extends Error {
  status: number;
  retryable: boolean;
  details?: any;

  constructor(message: string, status: number, retryable: boolean, details?: any) {
    super(message);
    this.name = 'VpsRequestError';
    this.status = status;
    this.retryable = retryable;
    this.details = details;
  }
}

/**
 * Generates panel-managed account credentials so the same credentials work across multiple VPS servers.
 * Username: "u" + 8 hex chars (e.g. ua1b2c3d4)
 * Password: 8 lowercase alphanumeric chars (e.g. k3m9x2pq)
 */
export function generatePanelCredentials(): { username: string; password: string } {
  const username = `u${crypto.randomBytes(4).toString('hex')}`;
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(8);
  let password = '';
  for (let i = 0; i < 8; i++) {
    password += alphabet[bytes[i] % alphabet.length];
  }
  return { username, password };
}

/**
 * Internal fetch wrapper to jm_api.py with X-API-Key, 10s AbortController timeout, and clean error classification.
 * Never logs or exposes the VPS API key.
 */
async function callVpsEndpoint<T = any>(
  vps: VpsServerRecord,
  endpointPath: string,
  method: 'GET' | 'POST',
  body?: Record<string, any>
): Promise<T> {
  const urlCheck = validateVpsUrl(vps.url);
  if (!urlCheck.valid || !urlCheck.normalized) {
    throw new VpsRequestError(
      `URL de VPS inválida (${vps.name}): ${urlCheck.error || 'bloqueada'}`,
      502,
      true
    );
  }

  const apiKey = decryptSecret(vps.api_key_enc);
  if (!apiKey) {
    throw new VpsRequestError(
      `El VPS "${vps.name}" no tiene una API key configurada.`,
      401,
      false
    );
  }

  const targetUrl = `${urlCheck.normalized}${endpointPath}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), VPS_TIMEOUT_MS);

  try {
    const response = await fetch(targetUrl, {
      method,
      headers: {
        'X-API-Key': apiKey,
        'Accept': 'application/json',
        ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
      },
      body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsed: any = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : {};
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      const errorMsg =
        (parsed && (parsed.error || parsed.message || parsed.detail)) ||
        `El VPS "${vps.name}" respondió con HTTP ${response.status}`;

      // Failover on 5xx errors; stop immediately on 4xx client/conflict/unsupported errors
      const isServerError = response.status >= 500;
      throw new VpsRequestError(errorMsg, response.status, isServerError, parsed || undefined);
    }

    if (!parsed || typeof parsed !== 'object') {
      throw new VpsRequestError(
        `El VPS "${vps.name}" devolvió una respuesta no JSON.`,
        502,
        true
      );
    }

    if (parsed.ok === false) {
      throw new VpsRequestError(
        parsed.error || `Error reportado por VPS "${vps.name}"`,
        422,
        false,
        parsed
      );
    }

    return parsed as T;
  } catch (err: any) {
    if (err instanceof VpsRequestError) {
      throw err;
    }
    if (err?.name === 'AbortError') {
      throw new VpsRequestError(
        `Tiempo de espera agotado (10 s) conectando con VPS "${vps.name}".`,
        504,
        true
      );
    }
    const causeMsg = err?.cause?.code || err?.code || err?.message || 'error de red';
    throw new VpsRequestError(
      `No se pudo conectar con VPS "${vps.name}" (${causeMsg}).`,
      502,
      true
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchVpsInfo(vps: VpsServerRecord): Promise<Record<string, any>> {
  return callVpsEndpoint(vps, '/api/v1/info', 'GET');
}

export async function fetchVpsPreview(
  vps: VpsServerRecord,
  profile: AvgVpnProfile
): Promise<{
  ok: boolean;
  preview: boolean;
  name: string;
  filename: string;
  link: string;
  avg: string;
  warnings: string[];
}> {
  return callVpsEndpoint(vps, '/api/v1/preview', 'POST', {
    profile: buildProfilePayloadForVps(profile),
  });
}

export async function fetchVpsRenderSingle(
  vps: VpsServerRecord,
  profile: AvgVpnProfile,
  opts: { username: string; password: string; ip_limit?: number }
): Promise<{
  ok: boolean;
  account: {
    username: string;
    password: string;
    host?: string;
    created?: boolean;
    expires_at: string;
    expires_at_epoch?: number;
  };
  configs: Array<{
    id?: string;
    name: string;
    country?: string;
    carrier?: string;
    method?: string;
    filename: string;
    link: string;
    avg?: string;
    avg_base64?: string;
    warnings?: string[];
  }>;
  skipped?: Array<{ index: number; name: string; reason: string }>;
}> {
  const payload: Record<string, any> = {
    username: opts.username,
    password: opts.password,
    profile: buildProfilePayloadForVps(profile),
  };
  if (typeof opts.ip_limit === 'number' && opts.ip_limit > 0) {
    payload.ip_limit = opts.ip_limit;
  }
  return callVpsEndpoint(vps, '/api/v1/render', 'POST', payload);
}

export async function fetchVpsRenderBatch(
  vps: VpsServerRecord,
  profiles: AvgVpnProfile[],
  opts: { username: string; password: string; ip_limit?: number }
): Promise<{
  ok: boolean;
  account: {
    username: string;
    password: string;
    host?: string;
    created?: boolean;
    expires_at: string;
    expires_at_epoch?: number;
  };
  configs: Array<{
    id?: string;
    name: string;
    country?: string;
    carrier?: string;
    method?: string;
    filename: string;
    link: string;
    avg?: string;
    avg_base64?: string;
    warnings?: string[];
  }>;
  skipped?: Array<{ index: number; name: string; reason: string }>;
}> {
  const payload: Record<string, any> = {
    username: opts.username,
    password: opts.password,
    profiles: profiles.map(buildProfilePayloadForVps),
  };
  if (typeof opts.ip_limit === 'number' && opts.ip_limit > 0) {
    payload.ip_limit = opts.ip_limit;
  }
  return callVpsEndpoint(vps, '/api/v1/render', 'POST', payload);
}

/**
 * Loads enabled VPS candidates for a profile and orders them according to profile.strategy
 * so index 0 is the primary choice and indices 1..n are the automatic failover sequence.
 */
export function selectOrderedVpsCandidates(profile: AvgVpnProfile): VpsServerRecord[] {
  const db = getDb();
  if (!profile.vps_ids || profile.vps_ids.length === 0) {
    return [];
  }

  const allVps = db
    .prepare('SELECT * FROM avg_vps_servers WHERE enabled = 1')
    .all() as VpsServerRecord[];
  const byId = new Map(allVps.map(v => [v.id, v]));

  // Keep only enabled VPS listed on the profile, preserving profile.vps_ids order
  const activeCandidates: VpsServerRecord[] = [];
  for (const id of profile.vps_ids) {
    const found = byId.get(id);
    if (found) activeCandidates.push(found);
  }

  if (activeCandidates.length <= 1) {
    return activeCandidates;
  }

  switch (profile.strategy) {
    case 'fixed':
      return activeCandidates;

    case 'round_robin': {
      const row = db
        .prepare('SELECT rr_cursor FROM avg_vpn_profiles WHERE id = ?')
        .get(profile.id) as { rr_cursor: number } | undefined;
      const cursor = row ? Number(row.rr_cursor) || 0 : 0;
      const startIdx = cursor % activeCandidates.length;
      try {
        db.prepare('UPDATE avg_vpn_profiles SET rr_cursor = ? WHERE id = ?').run(
          (cursor + 1) % 1_000_000,
          profile.id
        );
      } catch {
        // Non-fatal if profile is transient/unsaved
      }
      return [
        ...activeCandidates.slice(startIdx),
        ...activeCandidates.slice(0, startIdx),
      ];
    }

    case 'random': {
      const copy = [...activeCandidates];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }

    case 'weighted': {
      // Weighted sampling without replacement to construct full failover priority order
      const pool = [...activeCandidates];
      const ordered: VpsServerRecord[] = [];
      while (pool.length > 0) {
        const totalWeight = pool.reduce((sum, v) => sum + Math.max(1, Number(v.weight) || 1), 0);
        let r = crypto.randomInt(0, totalWeight);
        let pickedIdx = 0;
        for (let i = 0; i < pool.length; i++) {
          const w = Math.max(1, Number(pool[i].weight) || 1);
          if (r < w) {
            pickedIdx = i;
            break;
          }
          r -= w;
        }
        ordered.push(pool.splice(pickedIdx, 1)[0]);
      }
      return ordered;
    }

    default:
      return activeCandidates;
  }
}

/**
 * Records a generation event in avg_generation_history. NEVER stores passwords.
 */
export function recordGenerationHistory(entry: {
  profile: AvgVpnProfile;
  vps: VpsServerRecord;
  username: string;
  expires_at?: string;
  source?: 'public_api' | 'panel_test';
}) {
  try {
    const db = getDb();
    db.prepare(`
      INSERT INTO avg_generation_history (
        profile_id, profile_name, country, carrier, method,
        vps_id, vps_name, username, expires_at, source
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      entry.profile.id,
      entry.profile.name,
      entry.profile.country,
      entry.profile.carrier,
      entry.profile.method,
      entry.vps.id,
      entry.vps.name,
      entry.username,
      entry.expires_at || '',
      entry.source || 'public_api'
    );
  } catch (err: any) {
    console.error('[AVG-VPN] No se pudo guardar historial de generación:', err?.message || err);
  }
}

export interface GeneratedProfileItem {
  ok: true;
  text: string;
  avg: string;
  title: string;
  id: string;
  name: string;
  country: string;
  carrier: string;
  method: string;
  vps: { id: string; name: string };
  account: {
    username: string;
    password: string;
    expires_at: string;
  };
  filename: string;
  warnings: string[];
}

function escapeXmlValue(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Populates an empty <entry key="ServerUser"></entry> (or missing ServerUser entry)
 * in a generated .avg XML string with the given username.
 */
function injectServerUserInAvgXml(xml: string, username: string): string {
  const cleanUser = (username || '').trim();
  if (!xml || !cleanUser) return xml;
  const escaped = escapeXmlValue(cleanUser);

  if (/<entry\s+key="ServerUser"\s*>\s*<\/entry>/i.test(xml)) {
    return xml.replace(
      /<entry\s+key="ServerUser"\s*>\s*<\/entry>/i,
      `<entry key="ServerUser">${escaped}</entry>`
    );
  }
  if (/<entry\s+key="ServerUser"\s*\/>/i.test(xml)) {
    return xml.replace(
      /<entry\s+key="ServerUser"\s*\/>/i,
      `<entry key="ServerUser">${escaped}</entry>`
    );
  }
  if (!/<entry\s+key="ServerUser"/i.test(xml) && /<\/properties>/i.test(xml)) {
    return xml.replace(
      /<\/properties>/i,
      `<entry key="ServerUser">${escaped}</entry>\n</properties>`
    );
  }
  return xml;
}

function encodeBase64MatchingStyle(buf: Buffer, isUrlSafe: boolean, hadPadding: boolean): string {
  let b64 = buf.toString('base64');
  if (isUrlSafe) {
    b64 = b64.replace(/\+/g, '-').replace(/\//g, '_');
  }
  if (!hadPadding) {
    b64 = b64.replace(/=+$/, '');
  }
  return b64;
}

/**
 * Resolves the raw .avg file content returned by jm_api.py (/api/v1/render).
 * Prefers cfg.avg directly, falls back to cfg.avg_base64, and finally tries decoding
 * an avgvpn://<base64> link when its payload decodes cleanly to XML/text.
 */
function extractAvgContent(cfg: { avg?: string; avg_base64?: string; link?: string }): string {
  if (typeof cfg.avg === 'string' && cfg.avg.trim()) {
    return cfg.avg;
  }
  if (typeof cfg.avg_base64 === 'string' && cfg.avg_base64.trim()) {
    try {
      const decoded = Buffer.from(cfg.avg_base64.trim(), 'base64').toString('utf8');
      if (decoded.trim()) return decoded;
    } catch {
      // ignore invalid base64
    }
  }
  if (typeof cfg.link === 'string' && cfg.link.trim()) {
    const raw = cfg.link.trim().replace(/^avgvpn:\/\//i, '').trim();
    if (raw && /^[A-Za-z0-9+/=_-]+$/.test(raw)) {
      try {
        const normalized = raw.replace(/-/g, '+').replace(/_/g, '/');
        const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
        const rawBuf = Buffer.from(padded, 'base64');
        const decodedBuf =
          rawBuf.length >= 2 && rawBuf[0] === 0x1f && rawBuf[1] === 0x8b
            ? zlib.gunzipSync(rawBuf)
            : rawBuf;
        const decoded = decodedBuf.toString('utf8');
        if (decoded.trim().startsWith('<') && !decoded.includes('\uFFFD')) {
          return decoded;
        }
      } catch {
        // ignore if avgvpn:// payload is encrypted or not plain UTF-8 XML
      }
    }
  }
  return '';
}

/**
 * For V2Ray profiles, ensures <entry key="ServerUser"> is populated with the created username
 * in both the .avg XML and (when base64/gzip-base64 XML) the avgvpn:// link.
 */
function ensureV2rayServerUser(
  method: string,
  link: string,
  avg: string,
  username: string
): { text: string; avg: string } {
  const cleanUser = (username || '').trim();
  if (method !== 'v2ray' || !cleanUser) {
    return { text: link, avg };
  }

  let patchedAvg = avg ? injectServerUserInAvgXml(avg, cleanUser) : '';
  let patchedLink = link;

  if (link && link.trim()) {
    const prefixMatch = link.trim().match(/^(avgvpn:\/\/)/i);
    const prefix = prefixMatch ? prefixMatch[1] : '';
    const payload = prefix ? link.trim().slice(prefix.length).trim() : link.trim();

    if (payload && /^[A-Za-z0-9+/=_-]+$/.test(payload)) {
      const isUrlSafe = /[-_]/.test(payload) && !/[+/]/.test(payload);
      const hadPadding = payload.endsWith('=');
      try {
        const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
        const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
        const rawBuf = Buffer.from(padded, 'base64');
        const isGzip = rawBuf.length >= 2 && rawBuf[0] === 0x1f && rawBuf[1] === 0x8b;
        const decodedBuf = isGzip ? zlib.gunzipSync(rawBuf) : rawBuf;
        const decodedStr = decodedBuf.toString('utf8');

        if (decodedStr.includes('<properties') && !decodedStr.includes('\uFFFD')) {
          const updatedXml = injectServerUserInAvgXml(decodedStr, cleanUser);
          if (!patchedAvg) {
            patchedAvg = updatedXml;
          }
          const outBuf = isGzip
            ? zlib.gzipSync(Buffer.from(updatedXml, 'utf8'))
            : Buffer.from(updatedXml, 'utf8');
          patchedLink = `${prefix}${encodeBase64MatchingStyle(outBuf, isUrlSafe, hadPadding)}`;
        }
      } catch {
        // Keep original link untouched if encrypted or non-XML payload
      }
    }
  }

  return { text: patchedLink, avg: patchedAvg };
}

/**
 * Generates a single profile using its configured VPS strategy with automatic failover (10s timeout / 5xx).
 */
export async function generateForSingleProfile(
  profile: AvgVpnProfile,
  opts: {
    username?: string;
    password?: string;
    ip_limit?: number;
    source?: 'public_api' | 'panel_test';
  }
): Promise<GeneratedProfileItem> {
  const candidates = selectOrderedVpsCandidates(profile);
  if (candidates.length === 0) {
    throw new VpsRequestError(
      `El perfil "${profile.name}" no tiene ningún VPS activo asignado.`,
      422,
      false
    );
  }

  const generated = generatePanelCredentials();
  const username = (opts.username || '').trim() || generated.username;
  const password = (opts.password || '').trim() || generated.password;

  const attempts: Array<{ vps_id: string; vps_name: string; status: number; error: string }> = [];

  for (const vps of candidates) {
    try {
      const renderRes = await fetchVpsRenderSingle(vps, profile, {
        username,
        password,
        ip_limit: opts.ip_limit,
      });

      const cfg = Array.isArray(renderRes.configs) && renderRes.configs.length > 0 ? renderRes.configs[0] : null;
      if (!cfg) {
        const skipReason =
          renderRes.skipped && renderRes.skipped.length > 0
            ? renderRes.skipped[0].reason
            : 'El VPS omitió este perfil sin generar configuración.';
        throw new VpsRequestError(skipReason, 422, false, { skipped: renderRes.skipped });
      }

      const accountObj = {
        username: renderRes.account?.username || username,
        password: renderRes.account?.password || password,
        expires_at: renderRes.account?.expires_at || '',
      };

      recordGenerationHistory({
        profile,
        vps,
        username: accountObj.username,
        expires_at: accountObj.expires_at,
        source: opts.source || 'public_api',
      });

      const patched = ensureV2rayServerUser(
        profile.method,
        cfg.link || '',
        extractAvgContent(cfg),
        accountObj.username
      );

      return {
        ok: true,
        text: patched.text,
        avg: patched.avg,
        title: buildPublicProfileTitle(profile),
        id: profile.id,
        name: profile.name,
        country: profile.country,
        carrier: profile.carrier,
        method: profile.method,
        vps: { id: vps.id, name: vps.name },
        account: accountObj,
        filename: cfg.filename || `${profile.id}_${accountObj.username}.avg`,
        warnings: Array.isArray(cfg.warnings) ? cfg.warnings : [],
      };
    } catch (err: any) {
      if (err instanceof VpsRequestError) {
        attempts.push({
          vps_id: vps.id,
          vps_name: vps.name,
          status: err.status,
          error: err.message,
        });
        if (!err.retryable) {
          throw err;
        }
        // Retryable (timeout, network error, 5xx) -> failover to next VPS
        continue;
      }
      attempts.push({
        vps_id: vps.id,
        vps_name: vps.name,
        status: 502,
        error: err?.message || 'Error desconocido de conexión',
      });
    }
  }

  throw new VpsRequestError(
    `Ningún VPS asignado al perfil "${profile.name}" respondió correctamente.`,
    502,
    false,
    { attempts }
  );
}

/**
 * Generates multiple profiles in batch:
 * - Uses the SAME credentials across all VPS calls.
 * - Groups profiles by their selected primary VPS and makes ONE /api/v1/render call per VPS.
 * - If a VPS fails with timeout/5xx, automatically fails over each affected profile to its next backup VPS.
 */
export async function generateForManyProfiles(
  profileIds: string[],
  opts: {
    username?: string;
    password?: string;
    ip_limit?: number;
    source?: 'public_api' | 'panel_test';
  }
): Promise<{
  ok: true;
  account: { username: string; password: string; expires_at: string };
  items: GeneratedProfileItem[];
  skipped: Array<{ profile_id: string; name?: string; reason: string }>;
}> {
  const db = getDb();
  const generated = generatePanelCredentials();
  const username = (opts.username || '').trim() || generated.username;
  const password = (opts.password || '').trim() || generated.password;

  const skipped: Array<{ profile_id: string; name?: string; reason: string }> = [];
  const items: GeneratedProfileItem[] = [];
  let resolvedExpiresAt = '';

  // Map primary VPS -> list of { profile, fallbackCandidates }
  const groups = new Map<
    string,
    { vps: VpsServerRecord; entries: Array<{ profile: AvgVpnProfile; fallbacks: VpsServerRecord[] }> }
  >();

  for (const rawId of profileIds) {
    const id = String(rawId || '').trim();
    if (!id) continue;

    const row = db
      .prepare('SELECT * FROM avg_vpn_profiles WHERE id = ? AND enabled = 1')
      .get(id) as AvgVpnProfileRow | undefined;

    if (!row) {
      skipped.push({ profile_id: id, reason: 'Perfil no encontrado o desactivado.' });
      continue;
    }

    const profile = rowToProfile(row);
    const candidates = selectOrderedVpsCandidates(profile);
    if (candidates.length === 0) {
      skipped.push({
        profile_id: profile.id,
        name: profile.name,
        reason: 'Sin VPS activos asignados.',
      });
      continue;
    }

    const primary = candidates[0];
    const fallbacks = candidates.slice(1);
    const existingGroup = groups.get(primary.id);
    if (existingGroup) {
      existingGroup.entries.push({ profile, fallbacks });
    } else {
      groups.set(primary.id, {
        vps: primary,
        entries: [{ profile, fallbacks }],
      });
    }
  }

  let anyVpsSucceeded = false;
  let hadRetryableFailure = false;

  for (const group of groups.values()) {
    const { vps, entries } = group;
    const profilesToRender = entries.map(e => e.profile);

    try {
      const renderRes = await fetchVpsRenderBatch(vps, profilesToRender, {
        username,
        password,
        ip_limit: opts.ip_limit,
      });
      anyVpsSucceeded = true;

      const acct = {
        username: renderRes.account?.username || username,
        password: renderRes.account?.password || password,
        expires_at: renderRes.account?.expires_at || '',
      };
      if (acct.expires_at && !resolvedExpiresAt) {
        resolvedExpiresAt = acct.expires_at;
      }

      // Match returned configs to profiles by id or name/order
      const configsById = new Map<string, any>();
      const configsByName = new Map<string, any>();
      for (const c of renderRes.configs || []) {
        if (c.id) configsById.set(c.id, c);
        if (c.name) configsByName.set(c.name, c);
      }

      const skippedByIndex = new Map<number, string>();
      for (const s of renderRes.skipped || []) {
        skippedByIndex.set(s.index, s.reason || 'Omitido por el VPS');
      }

      profilesToRender.forEach((profile, idx) => {
        const cfg = configsById.get(profile.id) || configsByName.get(profile.name);
        if (cfg) {
          recordGenerationHistory({
            profile,
            vps,
            username: acct.username,
            expires_at: acct.expires_at,
            source: opts.source || 'public_api',
          });
          const patched = ensureV2rayServerUser(
            profile.method,
            cfg.link || '',
            extractAvgContent(cfg),
            acct.username
          );
          items.push({
            ok: true,
            text: patched.text,
            avg: patched.avg,
            title: buildPublicProfileTitle(profile),
            id: profile.id,
            name: profile.name,
            country: profile.country,
            carrier: profile.carrier,
            method: profile.method,
            vps: { id: vps.id, name: vps.name },
            account: acct,
            filename: cfg.filename || `${profile.id}_${acct.username}.avg`,
            warnings: Array.isArray(cfg.warnings) ? cfg.warnings : [],
          });
        } else {
          skipped.push({
            profile_id: profile.id,
            name: profile.name,
            reason: skippedByIndex.get(idx) || `El VPS "${vps.name}" no generó este perfil.`,
          });
        }
      });
    } catch (err: any) {
      if (err instanceof VpsRequestError && !err.retryable) {
        // 409 password conflict or 401/400 -> propagate conflict immediately if 409
        if (err.status === 409) {
          throw err;
        }
        for (const e of entries) {
          skipped.push({
            profile_id: e.profile.id,
            name: e.profile.name,
            reason: err.message,
          });
        }
        continue;
      }

      // Retryable failure (timeout / network / 5xx): failover each profile individually to its backup VPS list
      hadRetryableFailure = true;
      for (const entry of entries) {
        let recovered = false;
        for (const fallbackVps of entry.fallbacks) {
          try {
            const singleRes = await fetchVpsRenderSingle(fallbackVps, entry.profile, {
              username,
              password,
              ip_limit: opts.ip_limit,
            });
            const cfg = Array.isArray(singleRes.configs) ? singleRes.configs[0] : null;
            if (cfg) {
              anyVpsSucceeded = true;
              const acct = {
                username: singleRes.account?.username || username,
                password: singleRes.account?.password || password,
                expires_at: singleRes.account?.expires_at || '',
              };
              if (acct.expires_at && !resolvedExpiresAt) {
                resolvedExpiresAt = acct.expires_at;
              }
              recordGenerationHistory({
                profile: entry.profile,
                vps: fallbackVps,
                username: acct.username,
                expires_at: acct.expires_at,
                source: opts.source || 'public_api',
              });
              const patched = ensureV2rayServerUser(
                entry.profile.method,
                cfg.link || '',
                extractAvgContent(cfg),
                acct.username
              );
              items.push({
                ok: true,
                text: patched.text,
                avg: patched.avg,
                title: buildPublicProfileTitle(entry.profile),
                id: entry.profile.id,
                name: entry.profile.name,
                country: entry.profile.country,
                carrier: entry.profile.carrier,
                method: entry.profile.method,
                vps: { id: fallbackVps.id, name: fallbackVps.name },
                account: acct,
                filename: cfg.filename || `${entry.profile.id}_${acct.username}.avg`,
                warnings: Array.isArray(cfg.warnings) ? cfg.warnings : [],
              });
              recovered = true;
              break;
            }
          } catch (fbErr: any) {
            if (fbErr instanceof VpsRequestError && !fbErr.retryable) {
              if (fbErr.status === 409) throw fbErr;
              skipped.push({
                profile_id: entry.profile.id,
                name: entry.profile.name,
                reason: fbErr.message,
              });
              recovered = true;
              break;
            }
          }
        }
        if (!recovered) {
          skipped.push({
            profile_id: entry.profile.id,
            name: entry.profile.name,
            reason: err?.message || `El VPS "${vps.name}" no respondió y no hubo respaldo disponible.`,
          });
        }
      }
    }
  }

  if (!anyVpsSucceeded && items.length === 0 && hadRetryableFailure) {
    throw new VpsRequestError('Ningún VPS respondió para los perfiles solicitados.', 502, false, {
      skipped,
    });
  }

  return {
    ok: true,
    account: {
      username,
      password,
      expires_at: resolvedExpiresAt,
    },
    items,
    skipped,
  };
}

const VALID_USERNAME_REGEX = /^[A-Za-z0-9_.-]{1,64}$/;

function formatRemainingHuman(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s === 0) return 'Vencido';
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0 || days > 0) parts.push(`${hours}h`);
  if (mins > 0 || hours > 0 || days > 0) parts.push(`${mins}m`);
  parts.push(`${secs}s`);
  return parts.join(' ');
}

/**
 * Calls GET {vps.url}/api/v1/users/{usuario}/remaining on jm_api.py.
 * Returns { found: false } on HTTP 404, or { found: true, remaining_seconds } on HTTP 200.
 */
export async function fetchVpsUserRemaining(
  vps: VpsServerRecord,
  username: string
): Promise<{ found: boolean; remaining_seconds: number }> {
  const cleanUser = (username || '').trim();
  if (!VALID_USERNAME_REGEX.test(cleanUser)) {
    throw new VpsRequestError(
      'Nombre de usuario inválido (use 1-64 caracteres alfanuméricos, _, . o -).',
      400,
      false
    );
  }

  const urlCheck = validateVpsUrl(vps.url);
  if (!urlCheck.valid || !urlCheck.normalized) {
    throw new VpsRequestError(
      `URL de VPS inválida (${vps.name}): ${urlCheck.error || 'bloqueada'}`,
      502,
      true
    );
  }

  const apiKey = decryptSecret(vps.api_key_enc);
  if (!apiKey) {
    throw new VpsRequestError(
      `El VPS "${vps.name}" no tiene una API key configurada.`,
      401,
      false
    );
  }

  const targetUrl = `${urlCheck.normalized}/api/v1/users/${encodeURIComponent(cleanUser)}/remaining`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), VPS_TIMEOUT_MS);

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'X-API-Key': apiKey,
        'Accept': 'application/json',
      },
      signal: controller.signal,
    });

    if (response.status === 404) {
      return { found: false, remaining_seconds: 0 };
    }

    const rawText = await response.text();
    let parsed: any = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : {};
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      const errorMsg =
        (parsed && (parsed.error || parsed.message || parsed.detail)) ||
        `El VPS "${vps.name}" respondió con HTTP ${response.status}`;
      throw new VpsRequestError(errorMsg, response.status, response.status >= 500, parsed || undefined);
    }

    if (!parsed || typeof parsed !== 'object' || parsed.remaining_seconds === undefined) {
      throw new VpsRequestError(
        `El VPS "${vps.name}" devolvió una respuesta inesperada al consultar tiempo restante.`,
        502,
        true
      );
    }

    const secs = Math.max(0, Math.floor(Number(parsed.remaining_seconds) || 0));
    return { found: true, remaining_seconds: secs };
  } catch (err: any) {
    if (err instanceof VpsRequestError) throw err;
    if (err?.name === 'AbortError') {
      throw new VpsRequestError(
        `Tiempo de espera agotado (10 s) conectando con VPS "${vps.name}".`,
        504,
        true
      );
    }
    const causeMsg = err?.cause?.code || err?.code || err?.message || 'error de red';
    throw new VpsRequestError(
      `No se pudo conectar con VPS "${vps.name}" (${causeMsg}).`,
      502,
      true
    );
  } finally {
    clearTimeout(timeout);
  }
}

export interface UserRemainingResult {
  ok: true;
  username: string;
  vps: { id: string; name: string };
  remaining_seconds: number;
  expired: boolean;
  remaining_human: string;
}

/**
 * Resolves the right VPS (explicit vps_id -> profile_id VPS list -> history VPS -> all enabled VPS)
 * and queries GET /api/v1/users/{username}/remaining.
 */
export async function lookupUserRemainingTime(
  username: string,
  opts: { vps_id?: string; profile_id?: string } = {}
): Promise<UserRemainingResult> {
  const cleanUser = (username || '').trim();
  if (!VALID_USERNAME_REGEX.test(cleanUser)) {
    throw new VpsRequestError(
      'Nombre de usuario inválido (use 1-64 caracteres alfanuméricos, _, . o -).',
      400,
      false
    );
  }

  const db = getDb();
  const enabledVps = db
    .prepare('SELECT * FROM avg_vps_servers WHERE enabled = 1 ORDER BY id ASC')
    .all() as VpsServerRecord[];
  const byId = new Map(enabledVps.map(v => [v.id, v]));

  const candidates: VpsServerRecord[] = [];
  const added = new Set<string>();
  const addCandidate = (v?: VpsServerRecord) => {
    if (v && !added.has(v.id)) {
      added.add(v.id);
      candidates.push(v);
    }
  };

  if (opts.vps_id && opts.vps_id.trim()) {
    const requested = byId.get(opts.vps_id.trim());
    if (!requested) {
      throw new VpsRequestError(`VPS "${opts.vps_id.trim()}" no existe o está inactivo.`, 404, false);
    }
    addCandidate(requested);
  } else if (opts.profile_id && opts.profile_id.trim()) {
    const profRow = db
      .prepare('SELECT * FROM avg_vpn_profiles WHERE id = ?')
      .get(opts.profile_id.trim()) as AvgVpnProfileRow | undefined;
    if (!profRow) {
      throw new VpsRequestError(`Perfil "${opts.profile_id.trim()}" no encontrado.`, 404, false);
    }
    const prof = rowToProfile(profRow);
    for (const vid of prof.vps_ids) {
      addCandidate(byId.get(vid));
    }
  } else {
    // Prioritize VPS servers where this username was most recently generated
    const histRows = db
      .prepare(
        'SELECT DISTINCT vps_id FROM avg_generation_history WHERE username = ? ORDER BY id DESC LIMIT 10'
      )
      .all(cleanUser) as Array<{ vps_id: string }>;
    for (const h of histRows) {
      addCandidate(byId.get(h.vps_id));
    }
    // Fallback to any remaining enabled VPS servers
    for (const v of enabledVps) {
      addCandidate(v);
    }
  }

  if (candidates.length === 0) {
    throw new VpsRequestError('No hay servidores VPS activos configurados.', 422, false);
  }

  let anyResponded = false;
  const errors: Array<{ vps_id: string; vps_name: string; status: number; error: string }> = [];

  for (const vps of candidates) {
    try {
      const res = await fetchVpsUserRemaining(vps, cleanUser);
      anyResponded = true;
      if (res.found) {
        return {
          ok: true,
          username: cleanUser,
          vps: { id: vps.id, name: vps.name },
          remaining_seconds: res.remaining_seconds,
          expired: res.remaining_seconds <= 0,
          remaining_human: formatRemainingHuman(res.remaining_seconds),
        };
      }
    } catch (err: any) {
      if (err instanceof VpsRequestError) {
        errors.push({ vps_id: vps.id, vps_name: vps.name, status: err.status, error: err.message });
        if (!err.retryable && candidates.length === 1) {
          throw err;
        }
      } else {
        errors.push({
          vps_id: vps.id,
          vps_name: vps.name,
          status: 502,
          error: err?.message || 'Error de conexión',
        });
      }
    }
  }

  if (anyResponded) {
    throw new VpsRequestError(`El usuario "${cleanUser}" no existe en los VPS consultados.`, 404, false);
  }

  throw new VpsRequestError(
    `Ningún VPS respondió al consultar el tiempo restante de "${cleanUser}".`,
    502,
    false,
    { attempts: errors }
  );
}

