import React, { useCallback, useEffect, useState } from 'react';
import {
  FolderTree,
  Server,
  Replace,
  ArrowUpDown,
  Play,
  History,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import {
  AvgMetaResponse,
  AvgVpnProfile,
  GenerationHistoryItem,
  VpsServerPublic,
  WallpaperOption,
  createEmptyProfile,
} from './avg/avgTypes';
import { CatalogSection } from './avg/CatalogSection';
import { VpsServersSection } from './avg/VpsServersSection';
import { ProfileEditorDrawer } from './avg/ProfileEditorDrawer';
import { BulkToolsSection } from './avg/BulkToolsSection';
import { ImportExportSection } from './avg/ImportExportSection';
import { TestAndHistorySection } from './avg/TestAndHistorySection';

interface AvgFilesTabProps {
  token: string | null;
  onNavigateToConfig?: () => void;
}

type AvgSubTab = 'catalog' | 'vps' | 'bulk' | 'import_export' | 'test' | 'history';

export const AvgFilesTab: React.FC<AvgFilesTabProps> = ({ token }) => {
  const [subTab, setSubTab] = useState<AvgSubTab>('catalog');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [vpsList, setVpsList] = useState<VpsServerPublic[]>([]);
  const [profiles, setProfiles] = useState<AvgVpnProfile[]>([]);
  const [history, setHistory] = useState<GenerationHistoryItem[]>([]);
  const [wallpaperOptions, setWallpaperOptions] = useState<WallpaperOption[]>([]);
  const [meta, setMeta] = useState<AvgMetaResponse | null>(null);

  // Side-drawer profile editor
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorIsNew, setEditorIsNew] = useState(true);
  const [editingProfile, setEditingProfile] = useState<AvgVpnProfile | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' | 'info' } | null>(
    null
  );

  const showNotice = useCallback((msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ msg, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const apiFetch = useCallback(
    async <T = any>(path: string, opts: RequestInit = {}): Promise<T> => {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(opts.headers as Record<string, string> | undefined),
      };
      const res = await fetch(path, { ...opts, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        throw new Error(data?.error || data?.mensaje || `Error HTTP ${res.status}`);
      }
      return data as T;
    },
    [token]
  );

  const fetchHistory = useCallback(
    async (q = '') => {
      try {
        const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
        const res = await apiFetch<{ ok: boolean; history: GenerationHistoryItem[] }>(
          `/api/admin/avg-vpn/history${qs}`
        );
        setHistory(res.history || []);
      } catch (err: any) {
        showNotice(err.message || 'No se pudo cargar el historial.', 'error');
      }
    },
    [apiFetch, showNotice]
  );

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [metaRes, vpsRes, profRes, histRes, wallRes] = await Promise.all([
        apiFetch<AvgMetaResponse & { ok: boolean }>('/api/admin/avg-vpn/meta'),
        apiFetch<{ ok: boolean; vps: VpsServerPublic[] }>('/api/admin/avg-vpn/vps'),
        apiFetch<{ ok: boolean; profiles: AvgVpnProfile[] }>('/api/admin/avg-vpn/profiles'),
        apiFetch<{ ok: boolean; history: GenerationHistoryItem[] }>('/api/admin/avg-vpn/history?limit=100'),
        apiFetch<{ ok: boolean; wallpapers: WallpaperOption[] }>('/api/admin/avg-vpn/wallpapers-options'),
      ]);
      setMeta(metaRes);
      setVpsList(vpsRes.vps || []);
      setProfiles(profRes.profiles || []);
      setHistory(histRes.history || []);
      setWallpaperOptions(wallRes.wallpapers || []);
    } catch (err: any) {
      setLoadError(err.message || 'Error al cargar el módulo Archivos AVG.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    if (token) {
      refreshAll();
    }
  }, [token, refreshAll]);

  const openNewProfile = () => {
    const activeVpsIds = vpsList.filter(v => v.enabled).map(v => v.id);
    setEditingProfile(createEmptyProfile(activeVpsIds.slice(0, 1)));
    setEditorIsNew(true);
    setEditorOpen(true);
  };

  const openEditProfile = (profile: AvgVpnProfile) => {
    setEditingProfile(profile);
    setEditorIsNew(false);
    setEditorOpen(true);
  };

  const navItems: Array<{ id: AvgSubTab; label: string; icon: React.ReactNode }> = [
    { id: 'catalog', label: 'Catálogo', icon: <FolderTree className="h-4 w-4" /> },
    { id: 'vps', label: 'Servidores VPS', icon: <Server className="h-4 w-4" /> },
    { id: 'bulk', label: 'Cambio masivo', icon: <Replace className="h-4 w-4" /> },
    { id: 'import_export', label: 'Importar / Exportar', icon: <ArrowUpDown className="h-4 w-4" /> },
    { id: 'test', label: 'Probar generación', icon: <Play className="h-4 w-4" /> },
    { id: 'history', label: 'Historial', icon: <History className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Header & Clean Unboxed Metrics Summary */}
      <div className="flex flex-col gap-3 border-b border-slate-800/80 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">Archivos AVG · Catálogo Multi-VPS</h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 tabular-nums">
            <span>
              <strong className="text-slate-100">{meta?.stats.profiles_active ?? 0}</strong> /{' '}
              {meta?.stats.profiles_total ?? profiles.length} perfiles activos
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-slate-100">{meta?.stats.vps_active ?? 0}</strong> /{' '}
              {meta?.stats.vps_total ?? vpsList.length} VPS activos
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-slate-100">{meta?.stats.generations_today ?? 0}</strong> generados hoy
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={refreshAll}
          disabled={loading}
          className="inline-flex min-h-[38px] items-center gap-1.5 self-start rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50 sm:self-auto whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Recargar
        </button>
      </div>

      {/* Inline Toast */}
      {toast && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            toast.type === 'error'
              ? 'border-red-500/40 bg-red-500/10 text-red-200'
              : toast.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-indigo-500/40 bg-indigo-500/10 text-indigo-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.msg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="rounded p-1 hover:bg-white/10"
            aria-label="Cerrar notificación"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Sub-navigation bar (horizontal scroll friendly on mobile) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {navItems.map(item => {
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-800 bg-[#12151b] text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Load error state */}
      {loadError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
          <div className="font-semibold">Error cargando datos del módulo Archivos AVG</div>
          <p className="mt-1 text-xs">{loadError}</p>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && profiles.length === 0 && vpsList.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-slate-800 bg-[#12151b] p-6">
          <div className="h-5 w-48 animate-pulse rounded bg-slate-800" />
          <div className="h-12 w-full animate-pulse rounded bg-slate-800/70" />
          <div className="h-12 w-full animate-pulse rounded bg-slate-800/70" />
          <div className="h-12 w-full animate-pulse rounded bg-slate-800/70" />
        </div>
      ) : (
        <>
          {subTab === 'catalog' && (
            <CatalogSection
              profiles={profiles}
              vpsList={vpsList}
              apiFetch={apiFetch}
              onCreateNew={openNewProfile}
              onEdit={openEditProfile}
              onRefresh={refreshAll}
              onNotify={showNotice}
            />
          )}

          {subTab === 'vps' && (
            <VpsServersSection
              vpsList={vpsList}
              profiles={profiles}
              apiFetch={apiFetch}
              onRefresh={refreshAll}
              onNotify={showNotice}
            />
          )}

          {subTab === 'bulk' && (
            <BulkToolsSection
              profiles={profiles}
              apiFetch={apiFetch}
              onRefresh={refreshAll}
              onNotify={showNotice}
            />
          )}

          {subTab === 'import_export' && (
            <ImportExportSection
              token={token}
              seedFileAvailable={Boolean(meta?.seed_file_available)}
              apiFetch={apiFetch}
              onRefresh={refreshAll}
              onNotify={showNotice}
            />
          )}

          {subTab === 'test' && (
            <TestAndHistorySection
              mode="test"
              profiles={profiles}
              vpsList={vpsList}
              history={history}
              meta={meta}
              apiFetch={apiFetch}
              onRefreshHistory={fetchHistory}
              onNotify={showNotice}
            />
          )}

          {subTab === 'history' && (
            <TestAndHistorySection
              mode="history"
              profiles={profiles}
              vpsList={vpsList}
              history={history}
              meta={meta}
              apiFetch={apiFetch}
              onRefreshHistory={fetchHistory}
              onNotify={showNotice}
            />
          )}
        </>
      )}

      {/* Side Drawer Profile Editor */}
      <ProfileEditorDrawer
        open={editorOpen}
        isNew={editorIsNew}
        initialProfile={editingProfile}
        vpsList={vpsList}
        wallpaperOptions={wallpaperOptions}
        apiFetch={apiFetch}
        onClose={() => setEditorOpen(false)}
        onSaved={refreshAll}
        onNotify={showNotice}
      />
    </div>
  );
};

export default AvgFilesTab;
