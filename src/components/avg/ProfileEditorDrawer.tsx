import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Save,
  Code2,
  FileCode2,
  SlidersHorizontal,
  Copy,
  Check,
  Download,
  RefreshCw,
  AlertTriangle,
  Info,
} from 'lucide-react';
import {
  ALL_METHODS,
  AvgMethod,
  AvgVpnProfile,
  METHOD_INFO,
  PAYLOAD_TOKENS,
  STRATEGY_OPTIONS,
  VpsServerPublic,
  VpsStrategy,
  WallpaperOption,
  slugifyId,
  validateProfileClient,
} from './avgTypes';

interface ProfileEditorDrawerProps {
  open: boolean;
  isNew: boolean;
  initialProfile: AvgVpnProfile | null;
  vpsList: VpsServerPublic[];
  wallpaperOptions: WallpaperOption[];
  apiFetch: <T = any>(path: string, opts?: RequestInit) => Promise<T>;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type EditorTab = 'form' | 'json' | 'xml';

interface XmlPreviewData {
  vps: { id: string; name: string };
  name: string;
  filename: string;
  link: string;
  avg: string;
  warnings: string[];
}

export const ProfileEditorDrawer: React.FC<ProfileEditorDrawerProps> = ({
  open,
  isNew,
  initialProfile,
  vpsList,
  wallpaperOptions,
  apiFetch,
  onClose,
  onSaved,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTab>('form');
  const [profile, setProfile] = useState<AvgVpnProfile | null>(null);
  const [originalId, setOriginalId] = useState<string>('');
  const [idManuallyEdited, setIdManuallyEdited] = useState(false);

  // Two-way JSON editor state
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  // XML preview state
  const [xmlLoading, setXmlLoading] = useState(false);
  const [xmlError, setXmlError] = useState<string | null>(null);
  const [xmlData, setXmlData] = useState<XmlPreviewData | null>(null);
  const [copiedField, setCopiedField] = useState<'link' | 'xml' | null>(null);

  // Save state
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const payloadRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (open && initialProfile) {
      const cloned: AvgVpnProfile = {
        ...initialProfile,
        vps_ids: [...(initialProfile.vps_ids || [])],
        v2: { ...initialProfile.v2 },
      };
      setProfile(cloned);
      setOriginalId(initialProfile.id || '');
      setIdManuallyEdited(!isNew && Boolean(initialProfile.id));
      setJsonText(JSON.stringify(stripTimestamps(cloned), null, 2));
      setJsonError(null);
      setSaveError(null);
      setXmlData(null);
      setXmlError(null);
      setActiveTab('form');
    }
  }, [open, initialProfile, isNew]);

  if (!open || !profile) return null;

  function stripTimestamps(p: AvgVpnProfile) {
    const { created_at: _c, updated_at: _u, wallpaper_id: _w, wallpaper_nombre: _wn, ...clean } = p;
    return clean;
  }

  const updateProfile = (updater: (prev: AvgVpnProfile) => AvgVpnProfile) => {
    setProfile(prev => {
      if (!prev) return prev;
      const next = updater(prev);
      setJsonText(JSON.stringify(stripTimestamps(next), null, 2));
      setJsonError(null);
      return next;
    });
  };

  const maybeAutoId = (nextCountry: string, nextCarrier: string, nextMethod: AvgMethod, nextName: string) => {
    if (!isNew || idManuallyEdited) return undefined;
    const raw = `${nextCountry}-${nextCarrier}-${nextMethod}-${nextName}`;
    return slugifyId(raw);
  };

  const handleJsonChange = (raw: string) => {
    setJsonText(raw);
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setJsonError('El JSON debe ser un objeto de perfil.');
        return;
      }
      setJsonError(null);
      setProfile(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          ...parsed,
          country: String(parsed.country ?? prev.country).toUpperCase(),
          port: Number(parsed.port ?? 0),
          proxy_port: Number(parsed.proxy_port ?? 0),
          vps_ids: Array.isArray(parsed.vps_ids) ? parsed.vps_ids.map(String) : [],
          v2: {
            ...prev.v2,
            ...(parsed.v2 && typeof parsed.v2 === 'object' ? parsed.v2 : {}),
            port: Number(parsed.v2?.port ?? prev.v2.port ?? 443),
          },
        };
      });
    } catch (err: any) {
      setJsonError(`JSON inválido: ${err.message}`);
    }
  };

  const formatJson = () => {
    if (!profile) return;
    setJsonText(JSON.stringify(stripTimestamps(profile), null, 2));
    setJsonError(null);
  };

  const insertPayloadToken = (token: string) => {
    const el = payloadRef.current;
    if (!el) {
      updateProfile(prev => ({ ...prev, payload: `${prev.payload}${token}` }));
      return;
    }
    const start = el.selectionStart ?? profile.payload.length;
    const end = el.selectionEnd ?? profile.payload.length;
    const nextVal = profile.payload.slice(0, start) + token + profile.payload.slice(end);
    updateProfile(prev => ({ ...prev, payload: nextVal }));
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + token.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const loadXmlPreview = async () => {
    if (!profile) return;
    const validationErrors = validateProfileClient(profile);
    if (validationErrors.length > 0) {
      setXmlError(validationErrors.join(' '));
      return;
    }
    setXmlLoading(true);
    setXmlError(null);
    try {
      const res = await apiFetch('/api/admin/avg-vpn/profiles/preview', {
        method: 'POST',
        body: JSON.stringify({ profile: stripTimestamps(profile) }),
      });
      setXmlData({
        vps: res.vps,
        name: res.name,
        filename: res.filename,
        link: res.link,
        avg: res.avg,
        warnings: res.warnings || [],
      });
    } catch (err: any) {
      setXmlError(err.message || 'No se pudo obtener la vista previa desde el VPS.');
      setXmlData(null);
    } finally {
      setXmlLoading(false);
    }
  };

  const handleSwitchTab = (tab: EditorTab) => {
    if (tab === 'json' && profile && !jsonError) {
      setJsonText(JSON.stringify(stripTimestamps(profile), null, 2));
    }
    setActiveTab(tab);
    if (tab === 'xml') {
      loadXmlPreview();
    }
  };

  const validationErrors = validateProfileClient(profile);

  const handleSave = async () => {
    setSaveError(null);
    if (jsonError) {
      setSaveError('Corrige el error de sintaxis en la pestaña JSON antes de guardar.');
      return;
    }
    if (validationErrors.length > 0) {
      setSaveError(validationErrors.join(' '));
      return;
    }

    setSaving(true);
    try {
      const body = {
        ...stripTimestamps(profile),
        wallpaper_id: profile.wallpaper_id ?? null,
      };
      if (isNew) {
        await apiFetch('/api/admin/avg-vpn/profiles', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        onNotify(`Perfil "${profile.name}" creado.`, 'success');
      } else {
        await apiFetch(`/api/admin/avg-vpn/profiles/${encodeURIComponent(originalId)}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
        onNotify(`Perfil "${profile.name}" guardado.`, 'success');
      }
      await onSaved();
      onClose();
    } catch (err: any) {
      setSaveError(err.message || 'Error al guardar el perfil.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (text: string, which: 'link' | 'xml') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(which);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      onNotify('No se pudo copiar al portapapeles.', 'error');
    }
  };

  const handleDownloadAvg = () => {
    if (!xmlData?.avg) return;
    const blob = new Blob([xmlData.avg], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = xmlData.filename || `${profile.id}_preview.avg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const toggleVpsId = (vpsId: string) => {
    updateProfile(prev => {
      const exists = prev.vps_ids.includes(vpsId);
      const nextIds = exists
        ? prev.vps_ids.filter(id => id !== vpsId)
        : [...prev.vps_ids, vpsId];
      return { ...prev, vps_ids: nextIds };
    });
  };

  const m = profile.method;
  const showFront = m !== 'slowdns' && m !== 'udp';
  const showPort = m === 'ssh_direct' || m === 'ssh_proxy' || m === 'ssh_ssl' || m === 'payload_ssl';
  const showSni = m === 'ssh_ssl' || m === 'payload_ssl';
  const showPayload = m === 'ssh_direct' || m === 'ssh_proxy' || m === 'payload_ssl';
  const showProxy = m === 'ssh_proxy';
  const showSlowdns = m === 'slowdns';
  const showUdp = m === 'udp';
  const showV2 = m === 'v2ray';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75" role="dialog" aria-modal="true">
      {/* Backdrop click to close */}
      <div className="flex-1" onClick={onClose} />

      {/* Drawer panel */}
      <div className="flex h-full w-full max-w-3xl flex-col border-l border-slate-800 bg-[#101319] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-white">
              {isNew ? 'Nuevo perfil AVG VPN' : `Editar perfil · ${profile.name || profile.id}`}
            </h2>
            <p className="mt-0.5 truncate font-mono text-xs text-slate-400">
              {profile.id || 'sin-id-aun'} · {METHOD_INFO[profile.method]?.label}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Cerrar editor"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 3 Synchronized Tabs */}
        <div className="flex items-center gap-1 border-b border-slate-800 bg-[#0d1015] px-5 py-2.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => handleSwitchTab('form')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'form'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Formulario
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('json')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'json'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            JSON
            {jsonError && <span className="text-red-300">(!)</span>}
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('xml')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'xml'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            XML (AVG VPN)
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {saveError && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-300">
              {saveError}
            </div>
          )}

          {/* TAB 1: FORMULARIO */}
          {activeTab === 'form' && (
            <div className="space-y-6">
              {/* Identity & classification */}
              <div className="space-y-4">
                <h4 className="text-xs font-semibold text-slate-300">Identificación y clasificación</h4>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Nombre del perfil *
                    </label>
                    <input
                      type="text"
                      value={profile.name}
                      onChange={e => {
                        const name = e.target.value;
                        updateProfile(prev => {
                          const auto = maybeAutoId(prev.country, prev.carrier, prev.method, name);
                          return { ...prev, name, ...(auto ? { id: auto } : {}) };
                        });
                      }}
                      placeholder="Movistar Sin redes (nequi)"
                      className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      ID único (3–64 chars: a-z, 0-9, _, -) *
                    </label>
                    <input
                      type="text"
                      value={profile.id}
                      onChange={e => {
                        setIdManuallyEdited(true);
                        updateProfile(prev => ({ ...prev, id: e.target.value.toLowerCase() }));
                      }}
                      placeholder="co-movistar-ssh-ssl-nequi"
                      className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      País (ISO 2 letras) *
                    </label>
                    <input
                      type="text"
                      maxLength={2}
                      value={profile.country}
                      onChange={e => {
                        const country = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
                        updateProfile(prev => {
                          const auto = maybeAutoId(country, prev.carrier, prev.method, prev.name);
                          return { ...prev, country, ...(auto ? { id: auto } : {}) };
                        });
                      }}
                      placeholder="CO"
                      className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm uppercase text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Compañía / Operador *
                    </label>
                    <input
                      type="text"
                      value={profile.carrier}
                      onChange={e => {
                        const carrier = e.target.value;
                        updateProfile(prev => {
                          const auto = maybeAutoId(prev.country, carrier, prev.method, prev.name);
                          return { ...prev, carrier, ...(auto ? { id: auto } : {}) };
                        });
                      }}
                      placeholder="Movistar"
                      className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Método *
                    </label>
                    <select
                      value={profile.method}
                      onChange={e => {
                        const method = e.target.value as AvgMethod;
                        updateProfile(prev => {
                          const auto = maybeAutoId(prev.country, prev.carrier, method, prev.name);
                          let nextPort = prev.port;
                          if (method === 'ssh_direct' && prev.port === 0) nextPort = 22;
                          if ((method === 'ssh_ssl' || method === 'payload_ssl') && prev.port === 0) nextPort = 443;
                          return { ...prev, method, port: nextPort, ...(auto ? { id: auto } : {}) };
                        });
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    >
                      {ALL_METHODS.map(method => (
                        <option key={method} value={method}>
                          {METHOD_INFO[method].label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-slate-200">
                  <input
                    type="checkbox"
                    checked={profile.enabled}
                    onChange={e => updateProfile(prev => ({ ...prev, enabled: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600"
                  />
                  Perfil activo (visible en la API pública)
                </label>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Wallpaper asociado (relación 1 a 1 · opcional)
                  </label>
                  <select
                    value={profile.wallpaper_id ? String(profile.wallpaper_id) : ''}
                    onChange={e => {
                      const val = e.target.value ? Number(e.target.value) : null;
                      const found = wallpaperOptions.find(w => w.cod_wallpaper === val);
                      setProfile(prev =>
                        prev
                          ? {
                              ...prev,
                              wallpaper_id: val,
                              wallpaper_nombre: found ? found.nombre : null,
                            }
                          : prev
                      );
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">Sin wallpaper asociado</option>
                    {wallpaperOptions.map(w => {
                      const usedByOther =
                        Boolean(w.profile_id) &&
                        w.profile_id !== originalId &&
                        w.profile_id !== profile.id;
                      return (
                        <option
                          key={w.cod_wallpaper}
                          value={String(w.cod_wallpaper)}
                          disabled={usedByOther}
                        >
                          #{w.cod_wallpaper} · {w.nombre} ({w.categoria})
                          {usedByOther ? ` — ocupado por ${w.profile_id}` : ''}
                        </option>
                      );
                    })}
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Al consultar este wallpaper en la API de wallpapers recibirás automáticamente su <span className="font-mono text-slate-300">profile_id</span>.
                  </p>
                </div>
              </div>

              {/* VPS Routing & Strategy */}
              <div className="space-y-3 border-t border-slate-800 pt-5">
                <h4 className="text-xs font-semibold text-slate-300">Servidores VPS y estrategia de balanceo</h4>
                {vpsList.length === 0 ? (
                  <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
                    Aún no hay servidores VPS registrados. Agrega al menos uno en la pestaña "Servidores VPS".
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {vpsList.map(v => {
                      const selected = profile.vps_ids.includes(v.id);
                      return (
                        <label
                          key={v.id}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                            selected
                              ? 'border-indigo-500/60 bg-indigo-500/10 text-white'
                              : 'border-slate-800 bg-[#0d1015] text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => toggleVpsId(v.id)}
                              className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600"
                            />
                            <div className="min-w-0">
                              <div className="truncate font-medium">{v.name}</div>
                              <div className="font-mono text-[11px] text-slate-400">
                                {v.id} · peso {v.weight}
                              </div>
                            </div>
                          </div>
                          <span className={v.enabled ? 'text-emerald-400' : 'text-slate-500'}>
                            {v.enabled ? 'Activo' : 'Off'}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Estrategia de selección (con failover automático 10 s / 5xx)
                  </label>
                  <select
                    value={profile.strategy}
                    onChange={e =>
                      updateProfile(prev => ({ ...prev, strategy: e.target.value as VpsStrategy }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {STRATEGY_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label} — {opt.desc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Method-specific connection parameters */}
              <div className="space-y-4 border-t border-slate-800 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-slate-300">
                    Parámetros de conexión · {METHOD_INFO[m].label}
                  </h4>
                  <span className="text-[11px] text-slate-500">{METHOD_INFO[m].fieldsHint}</span>
                </div>

                {(showFront || showPort) && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {showFront && (
                      <div className={showPort ? 'sm:col-span-2' : 'sm:col-span-3'}>
                        <label className="mb-1.5 block text-xs font-medium text-slate-300">
                          Front / Host de entrada (admite {'{DOMAIN}'})
                        </label>
                        <input
                          type="text"
                          value={profile.front}
                          onChange={e => updateProfile(prev => ({ ...prev, front: e.target.value }))}
                          placeholder="{DOMAIN}"
                          className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    )}
                    {showPort && (
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-300">
                          Puerto (0–65535)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={65535}
                          value={profile.port}
                          onChange={e =>
                            updateProfile(prev => ({
                              ...prev,
                              port: Math.max(0, Math.min(65535, parseInt(e.target.value, 10) || 0)),
                            }))
                          }
                          className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                )}

                {showSni && (
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      SNI (Server Name Indication)
                    </label>
                    <input
                      type="text"
                      value={profile.sni}
                      onChange={e => updateProfile(prev => ({ ...prev, sni: e.target.value }))}
                      placeholder="m.nequi.co"
                      className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                )}

                {showProxy && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-slate-300">
                        Proxy Host (admite {'{DOMAIN}'}, {'{FRONT}'})
                      </label>
                      <input
                        type="text"
                        value={profile.proxy_host}
                        onChange={e => updateProfile(prev => ({ ...prev, proxy_host: e.target.value }))}
                        placeholder="{DOMAIN}"
                        className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-300">
                        Proxy Port (0–65535)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={65535}
                        value={profile.proxy_port}
                        onChange={e =>
                          updateProfile(prev => ({
                            ...prev,
                            proxy_port: Math.max(0, Math.min(65535, parseInt(e.target.value, 10) || 0)),
                          }))
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {showPayload && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-300">
                        Payload HTTP (se guarda literal sin modificar tokens)
                      </label>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          profile.payload.length > 3000 ? 'text-red-400' : 'text-slate-500'
                        }`}
                      >
                        {profile.payload.length} / 3000
                      </span>
                    </div>
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {PAYLOAD_TOKENS.map(tok => (
                        <button
                          key={tok}
                          type="button"
                          onClick={() => insertPayloadToken(tok)}
                          className="rounded border border-slate-700 bg-slate-800/80 px-2 py-1 font-mono text-[11px] text-indigo-300 hover:border-indigo-500/50 hover:bg-slate-800 whitespace-nowrap"
                        >
                          {tok}
                        </button>
                      ))}
                    </div>
                    <textarea
                      ref={payloadRef}
                      rows={4}
                      value={profile.payload}
                      onChange={e => updateProfile(prev => ({ ...prev, payload: e.target.value }))}
                      placeholder="GET / HTTP/1.1[crlf]Host: {DOMAIN}[crlf]Upgrade: websocket[crlf]Connection: Upgrade[crlf][crlf]"
                      className="w-full rounded-lg border border-slate-700 bg-[#0d1015] p-3 font-mono text-xs leading-relaxed text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                )}

                {showSlowdns && (
                  <div className="space-y-3">
                    <div className="flex items-start gap-2 rounded-lg border border-slate-800 bg-[#0d1015] p-3 text-xs text-slate-300">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                      <span>
                        El dominio NS y la llave pública de SlowDNS se obtienen automáticamente desde el VPS seleccionado.
                      </span>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-300">
                        DNS Resolver (dns_resolver)
                      </label>
                      <input
                        type="text"
                        value={profile.dns_resolver}
                        onChange={e => updateProfile(prev => ({ ...prev, dns_resolver: e.target.value }))}
                        placeholder="1.1.1.1"
                        className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {showUdp && (
                  <div className="space-y-3">
                    <div className="flex items-start gap-2 rounded-lg border border-slate-800 bg-[#0d1015] p-3 text-xs text-slate-300">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                      <span>
                        Host, rango de puertos, obfs y credenciales UDP se completan automáticamente desde el VPS.
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-300">
                          Velocidad subida (udp_up, opcional)
                        </label>
                        <input
                          type="text"
                          value={profile.udp_up}
                          onChange={e => updateProfile(prev => ({ ...prev, udp_up: e.target.value }))}
                          placeholder="100 Mbps"
                          className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-300">
                          Velocidad bajada (udp_down, opcional)
                        </label>
                        <input
                          type="text"
                          value={profile.udp_down}
                          onChange={e => updateProfile(prev => ({ ...prev, udp_down: e.target.value }))}
                          placeholder="100 Mbps"
                          className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {showV2 && (
                  <div className="space-y-4 rounded-lg border border-slate-800 bg-[#0d1015] p-4">
                    <h5 className="text-xs font-semibold text-indigo-300">Configuración V2Ray / Xray (v2)</h5>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs text-slate-300">Protocolo</label>
                        <select
                          value={profile.v2.protocol}
                          onChange={e =>
                            updateProfile(prev => ({
                              ...prev,
                              v2: { ...prev.v2, protocol: e.target.value as any },
                            }))
                          }
                          className="w-full rounded-lg border border-slate-700 bg-[#12151b] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                        >
                          <option value="vmess">vmess</option>
                          <option value="vless">vless</option>
                          <option value="trojan">trojan</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-300">Seguridad</label>
                        <select
                          value={profile.v2.security}
                          onChange={e => {
                            const security = e.target.value as 'none' | 'tls';
                            updateProfile(prev => ({
                              ...prev,
                              v2: {
                                ...prev.v2,
                                security,
                                port: security === 'none' && prev.v2.port === 443 ? 80 : security === 'tls' && prev.v2.port === 80 ? 443 : prev.v2.port,
                              },
                            }));
                          }}
                          className="w-full rounded-lg border border-slate-700 bg-[#12151b] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                        >
                          <option value="tls">tls</option>
                          <option value="none">none</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-300">Puerto v2</label>
                        <input
                          type="number"
                          min={0}
                          max={65535}
                          value={profile.v2.port}
                          onChange={e =>
                            updateProfile(prev => ({
                              ...prev,
                              v2: {
                                ...prev.v2,
                                port: Math.max(0, Math.min(65535, parseInt(e.target.value, 10) || 0)),
                              },
                            }))
                          }
                          className="w-full rounded-lg border border-slate-700 bg-[#12151b] px-3 py-2 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs text-slate-300">Host WS (v2.host)</label>
                        <input
                          type="text"
                          value={profile.v2.host}
                          onChange={e =>
                            updateProfile(prev => ({
                              ...prev,
                              v2: { ...prev.v2, host: e.target.value },
                            }))
                          }
                          placeholder="{DOMAIN}"
                          className="w-full rounded-lg border border-slate-700 bg-[#12151b] px-3 py-2 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-300">SNI TLS (v2.sni)</label>
                        <input
                          type="text"
                          value={profile.v2.sni}
                          onChange={e =>
                            updateProfile(prev => ({
                              ...prev,
                              v2: { ...prev.v2, sni: e.target.value },
                            }))
                          }
                          placeholder="m.nequi.co"
                          className="w-full rounded-lg border border-slate-700 bg-[#12151b] px-3 py-2 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-300">
                          Path ("auto" o /...)
                        </label>
                        <input
                          type="text"
                          value={profile.v2.path}
                          onChange={e =>
                            updateProfile(prev => ({
                              ...prev,
                              v2: { ...prev.v2, path: e.target.value },
                            }))
                          }
                          placeholder="auto"
                          className="w-full rounded-lg border border-slate-700 bg-[#12151b] px-3 py-2 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">Notas internas</label>
                  <textarea
                    rows={2}
                    value={profile.notes}
                    onChange={e => updateProfile(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="Observaciones operativas, fecha de prueba..."
                    className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: JSON EDITOR */}
          {activeTab === 'json' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-400">
                  Los cambios aquí se sincronizan en tiempo real con el Formulario y se validan antes de guardar.
                </p>
                <button
                  type="button"
                  onClick={formatJson}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  Formatear JSON
                </button>
              </div>

              {jsonError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                  {jsonError}
                </div>
              )}

              <textarea
                rows={22}
                value={jsonText}
                onChange={e => handleJsonChange(e.target.value)}
                spellCheck={false}
                className="w-full rounded-lg border border-slate-700 bg-[#0a0c10] p-4 font-mono text-xs leading-relaxed text-emerald-300 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          {/* TAB 3: XML PREVIEW (AVG VPN) */}
          {activeTab === 'xml' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3.5 text-xs text-indigo-200 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300" />
                  <span>
                    <strong>Vista previa con cuenta de muestra ("usuario / clave"):</strong> no crea ninguna cuenta real en el VPS. Usa los datos reales del primer VPS activo asignado al perfil.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={loadXmlPreview}
                  disabled={xmlLoading}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${xmlLoading ? 'animate-spin' : ''}`} />
                  Actualizar
                </button>
              </div>

              {xmlLoading && (
                <div className="rounded-lg border border-slate-800 bg-[#0d1015] p-8 text-center text-sm text-slate-400">
                  Consultando <span className="font-mono text-slate-200">/api/v1/preview</span> en el VPS...
                </div>
              )}

              {!xmlLoading && xmlError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300">
                  <p className="font-semibold">No se pudo generar la vista previa XML</p>
                  <p className="mt-1">{xmlError}</p>
                </div>
              )}

              {!xmlLoading && xmlData && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span>
                      VPS consultado: <strong className="text-slate-100">{xmlData.vps.name}</strong> ({xmlData.vps.id})
                    </span>
                    <span className="font-mono text-slate-300">{xmlData.filename}</span>
                  </div>

                  {xmlData.warnings.length > 0 && (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <AlertTriangle className="h-4 w-4" />
                        Advertencias del VPS
                      </div>
                      <ul className="mt-1.5 list-disc space-y-1 pl-5">
                        {xmlData.warnings.map((w, idx) => (
                          <li key={idx}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* avgvpn:// link */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-300">Enlace avgvpn://</label>
                      <button
                        type="button"
                        onClick={() => handleCopy(xmlData.link, 'link')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                      >
                        {copiedField === 'link' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedField === 'link' ? 'Copiado' : 'Copiar enlace'}
                      </button>
                    </div>
                    <div className="max-h-24 overflow-y-auto break-all rounded-lg border border-slate-800 bg-[#0a0c10] p-3 font-mono text-[11px] text-indigo-300">
                      {xmlData.link || '(sin enlace)'}
                    </div>
                  </div>

                  {/* XML content */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-medium text-slate-300">Archivo .avg (XML solo lectura)</label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(xmlData.avg, 'xml')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                        >
                          {copiedField === 'xml' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                          {copiedField === 'xml' ? 'Copiado' : 'Copiar XML'}
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadAvg}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Descargar .avg
                        </button>
                      </div>
                    </div>
                    <pre className="max-h-96 overflow-auto rounded-lg border border-slate-800 bg-[#0a0c10] p-4 font-mono text-[11px] leading-relaxed text-slate-200">
                      {xmlData.avg || '(sin contenido XML)'}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Live Validation Summary */}
          {validationErrors.length > 0 && activeTab !== 'xml' && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              <div className="font-semibold">Campos por corregir antes de guardar:</div>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {validationErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-800 bg-[#0d1015] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || Boolean(jsonError) || validationErrors.length > 0}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Guardando...' : isNew ? 'Crear perfil' : 'Guardar perfil'}
          </button>
        </div>
      </div>
    </div>
  );
};
