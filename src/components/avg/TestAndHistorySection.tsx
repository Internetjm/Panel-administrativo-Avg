import React, { useState } from 'react';
import {
  Play,
  Copy,
  Check,
  Download,
  FileCode,
  History,
  RefreshCw,
  Search,
  AlertTriangle,
  KeyRound,
  Terminal,
  Clock,
} from 'lucide-react';
import {
  AvgMetaResponse,
  AvgVpnProfile,
  GenerationHistoryItem,
  METHOD_INFO,
  AvgMethod,
  VpsServerPublic,
  getCountryDisplay,
} from './avgTypes';

interface TestAndHistorySectionProps {
  mode: 'test' | 'history';
  profiles: AvgVpnProfile[];
  vpsList: VpsServerPublic[];
  history: GenerationHistoryItem[];
  meta: AvgMetaResponse | null;
  apiFetch: <T = any>(path: string, opts?: RequestInit) => Promise<T>;
  onRefreshHistory: (q?: string) => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface GenerateResult {
  ok: boolean;
  text: string;
  avg?: string;
  title: string;
  name: string;
  country: string;
  carrier: string;
  method: string;
  vps: { id: string; name: string };
  account: { username: string; password: string; expires_at: string };
  filename: string;
  warnings: string[];
}

export const TestAndHistorySection: React.FC<TestAndHistorySectionProps> = ({
  mode,
  profiles,
  vpsList,
  history,
  meta,
  apiFetch,
  onRefreshHistory,
  onNotify,
}) => {
  // Test generation state
  const [selectedProfileId, setSelectedProfileId] = useState(profiles[0]?.id || '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [ipLimit, setIpLimit] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [copiedField, setCopiedField] = useState<'link' | 'avg' | null>(null);

  // Remaining time lookup state
  const [remUser, setRemUser] = useState('');
  const [remVpsId, setRemVpsId] = useState('');
  const [remLoading, setRemLoading] = useState(false);
  const [remError, setRemError] = useState('');
  const [remResult, setRemResult] = useState<{
    username: string;
    vps: { id: string; name: string };
    remaining_seconds: number;
    expired: boolean;
    remaining_human: string;
  } | null>(null);

  // History filter
  const [historyQuery, setHistoryQuery] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = selectedProfileId || profiles[0]?.id || '';
    if (!targetId) {
      setGenError('Selecciona un perfil del catálogo.');
      return;
    }

    setGenerating(true);
    setGenError('');
    setResult(null);
    try {
      const body: Record<string, any> = { profile_id: targetId };
      if (username.trim()) body.username = username.trim();
      if (password.trim()) body.password = password.trim();
      if (ipLimit.trim()) body.ip_limit = parseInt(ipLimit, 10);

      const res = (await apiFetch('/api/admin/avg-vpn/test-generate', {
        method: 'POST',
        body: JSON.stringify(body),
      })) as GenerateResult;
      setResult(res);
      onNotify(`Configuración generada en ${res.vps.name} para ${res.account.username}.`, 'success');
      await onRefreshHistory();
    } catch (err: any) {
      setGenError(err.message || 'No se pudo generar la configuración.');
    } finally {
      setGenerating(false);
    }
  };

  const copyText = async (text: string, field: 'link' | 'avg') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      onNotify('No se pudo copiar al portapapeles.', 'error');
    }
  };

  const handleDownloadAvg = () => {
    if (!result) return;
    const content = result.avg && result.avg.trim() ? result.avg : result.text;
    if (!content) {
      onNotify('No hay contenido disponible para descargar el archivo .avg.', 'error');
      return;
    }
    const rawName = (result.filename || `${result.name || 'config'}_${result.account.username}.avg`).trim();
    const safeFilename = rawName.toLowerCase().endsWith('.avg') ? rawName : `${rawName}.avg`;
    const blob = new Blob([content], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify(`Descargando ${safeFilename}`, 'success');
  };

  const handleCheckRemaining = async (e: React.FormEvent) => {
    e.preventDefault();
    const u = remUser.trim();
    if (!u) {
      setRemError('Ingresa un nombre de usuario para consultar.');
      return;
    }
    setRemLoading(true);
    setRemError('');
    setRemResult(null);
    try {
      const qs = remVpsId ? `?vps_id=${encodeURIComponent(remVpsId)}` : '';
      const res = await apiFetch(`/api/admin/avg-vpn/users/${encodeURIComponent(u)}/remaining${qs}`);
      setRemResult(res);
    } catch (err: any) {
      setRemError(err.message || 'Error al consultar tiempo restante.');
    } finally {
      setRemLoading(false);
    }
  };

  const handleHistorySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingHistory(true);
    try {
      await onRefreshHistory(historyQuery);
    } finally {
      setLoadingHistory(false);
    }
  };

  if (mode === 'history') {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">Historial de generaciones</h3>
            <p className="text-sm text-slate-400">
              Registro de cada configuración entregada (fecha, perfil, VPS y usuario). No se almacenan contraseñas.
            </p>
          </div>
          <form onSubmit={handleHistorySearch} className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={historyQuery}
                onChange={e => setHistoryQuery(e.target.value)}
                placeholder="Buscar usuario, perfil o VPS..."
                className="w-56 rounded-lg border border-slate-700 bg-[#0d1015] py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loadingHistory}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
          </form>
        </div>

        {history.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#12151b] p-10 text-center">
            <History className="mx-auto h-9 w-9 text-slate-500" />
            <h4 className="mt-3 text-sm font-semibold text-white">Sin generaciones registradas aún</h4>
            <p className="mt-1 text-xs text-slate-400">
              Cada llamada a /api/public/generate, /api/public/generate-many o Probar generación aparecerá aquí.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#12151b]">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#151922] font-medium text-slate-400">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Perfil</th>
                  <th className="px-4 py-3">VPS</th>
                  <th className="px-4 py-3">Usuario</th>
                  <th className="px-4 py-3">Vence</th>
                  <th className="px-4 py-3 text-right">Origen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {history.map(item => {
                  const cInfo = getCountryDisplay(item.country);
                  const mInfo = METHOD_INFO[item.method as AvgMethod];
                  return (
                    <tr key={item.id} className="hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-mono text-slate-300 whitespace-nowrap tabular-nums">
                        {item.created_at}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-white">{item.profile_name}</div>
                        <div className="text-[11px] text-slate-500">
                          {cInfo.flag} {item.country} · {item.carrier} · {mInfo?.short || item.method}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-200 whitespace-nowrap">
                        {item.vps_name}{' '}
                        <span className="font-mono text-slate-500">({item.vps_id})</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-indigo-300 whitespace-nowrap">
                        {item.username}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-400 whitespace-nowrap tabular-nums">
                        {item.expires_at ? item.expires_at.replace('T', ' ').slice(0, 19) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-400 whitespace-nowrap">
                        {item.source === 'panel_test' ? 'Prueba panel' : 'API pública'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  // MODE === 'test'
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://tu-panel.com';

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Test Generation Form */}
      <div className="lg:col-span-7 space-y-4">
        <form
          onSubmit={handleGenerate}
          className="rounded-xl border border-slate-800 bg-[#12151b] p-5 space-y-4"
        >
          <div>
            <h3 className="text-base font-semibold text-white">Probar generación real (.avg)</h3>
            <p className="mt-0.5 text-sm text-slate-400">
              Ejecuta el mismo flujo de <span className="font-mono text-slate-200">POST /api/public/generate</span> eligiendo VPS con failover automático. Si dejas usuario y clave vacíos, el panel genera credenciales automáticamente.
            </p>
          </div>

          {genError && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {genError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Perfil *</label>
            <select
              value={selectedProfileId || profiles[0]?.id || ''}
              onChange={e => setSelectedProfileId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              {profiles.length === 0 ? (
                <option value="">Sin perfiles disponibles</option>
              ) : (
                profiles.map(p => {
                  const c = getCountryDisplay(p.country);
                  return (
                    <option key={p.id} value={p.id}>
                      {c.flag} {p.carrier} — {p.name} ({METHOD_INFO[p.method]?.short})
                      {!p.enabled ? ' [Inactivo]' : ''}
                    </option>
                  );
                })
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Usuario (opcional)
              </label>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Auto (u + 8 hex)"
                className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Clave (opcional)
              </label>
              <input
                type="text"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Auto (8 chars)"
                className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Límite IP (opcional)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={ipLimit}
                onChange={e => setIpLimit(e.target.value)}
                placeholder="Por defecto VPS"
                className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={generating || profiles.length === 0}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Play className="h-4 w-4" />
              {generating ? 'Generando en VPS...' : 'Generar configuración'}
            </button>
          </div>
        </form>

        {/* Generation Result Card */}
        {result && (
          <div className="rounded-xl border border-emerald-500/30 bg-[#12151b] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-white truncate">{result.title}</h4>
                <p className="mt-0.5 text-xs text-slate-400 break-words">
                  VPS usado: <strong className="text-emerald-300">{result.vps.name}</strong> ({result.vps.id}) · Archivo:{' '}
                  <span className="font-mono text-slate-200">{result.filename}</span>
                </p>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadAvg}
                  className="inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 sm:py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 transition cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  Descargar .avg
                </button>
                <button
                  type="button"
                  onClick={() => copyText(result.text, 'link')}
                  className="inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 sm:py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition cursor-pointer whitespace-nowrap"
                >
                  {copiedField === 'link' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 shrink-0" />
                  )}
                  {copiedField === 'link' ? 'Copiado' : 'Copiar avgvpn://'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-800 bg-[#0d1015] p-3.5 text-xs sm:grid-cols-3">
              <div>
                <div className="text-slate-500">Usuario</div>
                <div className="mt-0.5 font-mono font-semibold text-white break-all">
                  {result.account.username}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Contraseña</div>
                <div className="mt-0.5 font-mono font-semibold text-white break-all">
                  {result.account.password}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Vencimiento</div>
                <div className="mt-0.5 font-mono text-slate-200 tabular-nums">
                  {result.account.expires_at || '24 horas'}
                </div>
              </div>
            </div>

            {result.warnings && result.warnings.length > 0 && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Advertencias
                </div>
                <ul className="mt-1 list-disc pl-4">
                  {result.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Base64 / avgvpn:// Link */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300">Texto avgvpn:// (Base64)</span>
                <button
                  type="button"
                  onClick={() => copyText(result.text, 'link')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                >
                  {copiedField === 'link' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copiedField === 'link' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <div className="max-h-36 overflow-y-auto break-all rounded-lg border border-slate-800 bg-[#0a0c10] p-3 font-mono text-[11px] text-indigo-300">
                {result.text}
              </div>
            </div>

            {/* .avg File Preview & Download */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <FileCode className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span>Archivo .avg ({result.filename})</span>
                </span>
                <div className="flex items-center gap-1.5">
                  {result.avg && (
                    <button
                      type="button"
                      onClick={() => copyText(result.avg || '', 'avg')}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
                    >
                      {copiedField === 'avg' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      {copiedField === 'avg' ? 'Copiado' : 'Copiar .avg'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDownloadAvg}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600/20 border border-emerald-500/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-600/30 cursor-pointer"
                  >
                    <Download className="h-3 w-3" />
                    Descargar .avg
                  </button>
                </div>
              </div>
              {result.avg ? (
                <pre className="max-h-60 overflow-auto rounded-lg border border-slate-800 bg-[#0a0c10] p-3 font-mono text-[11px] leading-relaxed text-slate-200">
                  {result.avg}
                </pre>
              ) : (
                <div className="rounded-lg border border-slate-800 bg-[#0a0c10] p-3 text-[11px] text-slate-400">
                  El VPS no devolvió el XML <code className="text-slate-200">avg</code> por separado en <code className="text-slate-200">/api/v1/render</code>; al pulsar <strong className="text-emerald-300">Descargar .avg</strong> se guardará el contenido generado con extensión <code className="text-slate-200">.avg</code>.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Remaining time tester */}
        <form
          onSubmit={handleCheckRemaining}
          className="rounded-xl border border-slate-800 bg-[#12151b] p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-white">Consultar tiempo restante de usuario</h3>
          </div>
          <p className="text-xs text-slate-400">
            Consume <span className="font-mono text-slate-200">GET /api/v1/users/{'{usuario}'}/remaining</span> en el VPS correspondiente. Si no eliges VPS, busca automáticamente por historial y VPS activos.
          </p>

          {remError && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {remError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={remUser}
              onChange={e => setRemUser(e.target.value)}
              placeholder="Usuario (ej. testeapi)"
              className="rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <select
              value={remVpsId}
              onChange={e => setRemVpsId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="">VPS automático (historial / todos)</option>
              {vpsList.map(v => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.id})
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={remLoading}
              className="min-h-[40px] rounded-lg bg-slate-800 border border-slate-700 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-50"
            >
              {remLoading ? 'Consultando...' : 'Consultar tiempo'}
            </button>
          </div>

          {remResult && (
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#0d1015] p-3.5 text-xs sm:grid-cols-4">
              <div>
                <div className="text-slate-500">Usuario</div>
                <div className="mt-0.5 font-mono text-white">{remResult.username}</div>
              </div>
              <div>
                <div className="text-slate-500">VPS</div>
                <div className="mt-0.5 text-slate-200">{remResult.vps.name}</div>
              </div>
              <div>
                <div className="text-slate-500">Segundos</div>
                <div className="mt-0.5 font-mono text-indigo-300 tabular-nums">
                  {remResult.remaining_seconds}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Estado</div>
                <div
                  className={`mt-0.5 font-medium ${
                    remResult.expired ? 'text-red-400' : 'text-emerald-400'
                  }`}
                >
                  {remResult.expired ? 'Vencido (0s)' : remResult.remaining_human}
                </div>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Right: Public API Integration Reference */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-xl border border-slate-800 bg-[#12151b] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Terminal className="h-4 w-4 text-indigo-400" />
            API pública para tu bot / app Flutter
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0d1015] p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-300">
                <KeyRound className="h-3.5 w-3.5 text-slate-400" />
                Estado de PANEL_API_KEY
              </span>
              {meta?.public_api.configured ? (
                <span className="font-mono text-emerald-400">
                  Configurada ({meta.public_api.api_key_masked})
                </span>
              ) : (
                <span className="text-amber-400">Pendiente en .env</span>
              )}
            </div>
            {!meta?.public_api.configured && (
              <p className="text-[11px] text-amber-300/90">
                Define <span className="font-mono">PANEL_API_KEY</span> en tus variables de entorno del servidor para habilitar las llamadas externas.
              </p>
            )}
          </div>

          <div className="space-y-2 text-xs text-slate-300">
            <div>
              <span className="font-mono text-emerald-400">GET</span>{' '}
              <span className="font-mono text-slate-200">/api/public/profiles?country=CO</span>
            </div>
            <div>
              <span className="font-mono text-indigo-400">POST</span>{' '}
              <span className="font-mono text-slate-200">/api/public/generate</span>
            </div>
            <div>
              <span className="font-mono text-indigo-400">POST</span>{' '}
              <span className="font-mono text-slate-200">/api/public/generate-many</span>
            </div>
            <div>
              <span className="font-mono text-emerald-400">GET</span>{' '}
              <span className="font-mono text-slate-200">/api/public/users/{'{usuario}'}/remaining</span>
            </div>
          </div>

          <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0a0c10] p-3.5 font-mono text-[11px] leading-relaxed text-slate-300">
{`import requests

BASE = "${origin}"
HEADERS = {"X-API-Key": "TU_PANEL_API_KEY"}

# 1. Generar un archivo avgvpn://
g = requests.post(f"{BASE}/api/public/generate",
                  json={"profile_id": "${selectedProfileId || 'co-movistar-ssh-ssl-...'}"},
                  headers=HEADERS).json()

# 2. Consultar tiempo restante de una cuenta
rem = requests.get(
    f"{BASE}/api/public/users/{g['account']['username']}/remaining",
    params={"vps_id": g["vps"]["id"]},
    headers=HEADERS
).json()
print(rem["remaining_seconds"], rem["remaining_human"])`}
          </pre>
        </div>
      </div>
    </div>
  );
};
