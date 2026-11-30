import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Copy,
  Trash2,
  LayoutList,
  FolderTree,
  ChevronDown,
  ChevronRight,
  Server,
  CheckSquare,
  Power,
  X,
} from 'lucide-react';
import {
  ALL_METHODS,
  AvgMethod,
  AvgVpnProfile,
  METHOD_INFO,
  VpsServerPublic,
  getCountryDisplay,
} from './avgTypes';
import { ConfirmModal } from './ConfirmModal';

interface CatalogSectionProps {
  profiles: AvgVpnProfile[];
  vpsList: VpsServerPublic[];
  apiFetch: <T = any>(path: string, opts?: RequestInit) => Promise<T>;
  onCreateNew: () => void;
  onEdit: (profile: AvgVpnProfile) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  profiles,
  vpsList,
  apiFetch,
  onCreateNew,
  onEdit,
  onRefresh,
  onNotify,
}) => {
  const [viewMode, setViewMode] = useState<'grouped' | 'table'>('grouped');
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [carrierFilter, setCarrierFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [vpsFilter, setVpsFilter] = useState('');

  // Collapsed state for country/carrier groups
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Multi-select
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Assign VPS modal for bulk selection
  const [assignVpsOpen, setAssignVpsOpen] = useState(false);
  const [assignVpsIds, setAssignVpsIds] = useState<string[]>([]);
  const [assignMode, setAssignMode] = useState<'replace' | 'add'>('replace');

  // Confirmation modals
  const [deleteSingle, setDeleteSingle] = useState<AvgVpnProfile | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const vpsNameMap = useMemo(() => {
    const m = new Map<string, VpsServerPublic>();
    vpsList.forEach(v => m.set(v.id, v));
    return m;
  }, [vpsList]);

  const uniqueCountries = useMemo(
    () => Array.from(new Set<string>(profiles.map(p => p.country))).sort(),
    [profiles]
  );

  const uniqueCarriers = useMemo(() => {
    const base = countryFilter ? profiles.filter(p => p.country === countryFilter) : profiles;
    return Array.from(new Set<string>(base.map(p => p.carrier))).sort((a, b) => a.localeCompare(b));
  }, [profiles, countryFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter(p => {
      if (countryFilter && p.country !== countryFilter) return false;
      if (carrierFilter && p.carrier.toLowerCase() !== carrierFilter.toLowerCase()) return false;
      if (methodFilter && p.method !== methodFilter) return false;
      if (vpsFilter && !p.vps_ids.includes(vpsFilter)) return false;
      if (q) {
        const hay = `${p.name} ${p.id} ${p.carrier} ${p.country} ${p.front} ${p.sni} ${p.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [profiles, countryFilter, carrierFilter, methodFilter, vpsFilter, search]);

  // Grouped structure: Country -> Carrier -> Profiles[]
  const grouped = useMemo(() => {
    const byCountry = new Map<string, Map<string, AvgVpnProfile[]>>();
    for (const p of filtered) {
      if (!byCountry.has(p.country)) byCountry.set(p.country, new Map());
      const carriers = byCountry.get(p.country)!;
      if (!carriers.has(p.carrier)) carriers.set(p.carrier, []);
      carriers.get(p.carrier)!.push(p);
    }
    return Array.from(byCountry.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([country, carriersMap]) => {
        const carriers = Array.from(carriersMap.entries())
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([carrier, list]) => ({ carrier, list }));
        const total = carriers.reduce((sum, c) => sum + c.list.length, 0);
        return { country, total, carriers };
      });
  }, [filtered]);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const toggleSelectAllFiltered = () => {
    const filteredIds = filtered.map(p => p.id);
    const allSelected = filteredIds.length > 0 && filteredIds.every(id => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds(prev => prev.filter(id => !filteredIds.includes(id)));
    } else {
      setSelectedIds(Array.from(new Set([...selectedIds, ...filteredIds])));
    }
  };

  const handleToggleActive = async (profile: AvgVpnProfile) => {
    try {
      await apiFetch(`/api/admin/avg-vpn/profiles/${encodeURIComponent(profile.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ enabled: !profile.enabled }),
      });
      onNotify(
        `Perfil "${profile.name}" ${!profile.enabled ? 'activado' : 'desactivado'}.`,
        'success'
      );
      await onRefresh();
    } catch (err: any) {
      onNotify(err.message || 'No se pudo cambiar el estado.', 'error');
    }
  };

  const handleDuplicate = async (profile: AvgVpnProfile) => {
    try {
      const res = await apiFetch(
        `/api/admin/avg-vpn/profiles/${encodeURIComponent(profile.id)}/duplicate`,
        { method: 'POST' }
      );
      onNotify(`Perfil duplicado como "${res.profile.name}".`, 'success');
      await onRefresh();
    } catch (err: any) {
      onNotify(err.message || 'No se pudo duplicar el perfil.', 'error');
    }
  };

  const handleDeleteSingle = async () => {
    if (!deleteSingle) return;
    setBulkBusy(true);
    try {
      await apiFetch(`/api/admin/avg-vpn/profiles/${encodeURIComponent(deleteSingle.id)}`, {
        method: 'DELETE',
      });
      setSelectedIds(prev => prev.filter(id => id !== deleteSingle.id));
      onNotify(`Perfil "${deleteSingle.name}" eliminado.`, 'success');
      setDeleteSingle(null);
      await onRefresh();
    } catch (err: any) {
      onNotify(err.message || 'Error al eliminar el perfil.', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulkAction = async (
    action: 'enable' | 'disable' | 'delete' | 'assign_vps',
    extra?: Record<string, any>
  ) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await apiFetch('/api/admin/avg-vpn/profiles/bulk', {
        method: 'POST',
        body: JSON.stringify({
          action,
          profile_ids: selectedIds,
          ...extra,
        }),
      });
      const labels: Record<string, string> = {
        enable: 'activados',
        disable: 'desactivados',
        delete: 'eliminados',
        assign_vps: 'actualizados con VPS',
      };
      onNotify(`${res.affected} perfil(es) ${labels[action]}.`, 'success');
      if (action === 'delete') {
        setSelectedIds([]);
        setConfirmBulkDelete(false);
      }
      if (action === 'assign_vps') {
        setAssignVpsOpen(false);
      }
      await onRefresh();
    } catch (err: any) {
      onNotify(err.message || 'Error en acción múltiple.', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const renderVpsList = (vpsIds: string[]) => {
    if (!vpsIds || vpsIds.length === 0) {
      return <span className="text-xs text-amber-400">Sin VPS</span>;
    }
    return (
      <span className="text-xs text-slate-300">
        {vpsIds.map((id, idx) => {
          const v = vpsNameMap.get(id);
          return (
            <React.Fragment key={id}>
              {idx > 0 && <span className="mx-1 text-slate-600">·</span>}
              <span className={v && !v.enabled ? 'text-slate-500 line-through' : ''}>
                {v ? v.name : id}
              </span>
            </React.Fragment>
          );
        })}
      </span>
    );
  };

  const renderMethodTag = (method: AvgMethod) => {
    const meta = METHOD_INFO[method] || METHOD_INFO.ssh_ssl;
    return (
      <span
        className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${meta.colorClass}`}
      >
        {meta.short}
      </span>
    );
  };

  const clearFilters = () => {
    setSearch('');
    setCountryFilter('');
    setCarrierFilter('');
    setMethodFilter('');
    setVpsFilter('');
  };

  const hasFilters = Boolean(search || countryFilter || carrierFilter || methodFilter || vpsFilter);

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0d1015] p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode('grouped')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              viewMode === 'grouped'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FolderTree className="h-3.5 w-3.5" />
            País → Compañía
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              viewMode === 'table'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutList className="h-3.5 w-3.5" />
            Tabla
          </button>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Nuevo perfil
        </button>
      </div>

      {/* Filters Row */}
      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-800 bg-[#12151b] p-3.5 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nombre, ID, host o SNI..."
            className="w-full rounded-lg border border-slate-700 bg-[#0d1015] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          value={countryFilter}
          onChange={e => {
            setCountryFilter(e.target.value);
            setCarrierFilter('');
          }}
          className="rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="">Todos los países</option>
          {uniqueCountries.map(c => {
            const d = getCountryDisplay(c);
            return (
              <option key={c} value={c}>
                {d.flag} {d.name} ({c})
              </option>
            );
          })}
        </select>

        <select
          value={carrierFilter}
          onChange={e => setCarrierFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="">Todas las compañías</option>
          {uniqueCarriers.map(car => (
            <option key={car} value={car}>
              {car}
            </option>
          ))}
        </select>

        <select
          value={methodFilter}
          onChange={e => setMethodFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="">Todos los métodos</option>
          {ALL_METHODS.map(m => (
            <option key={m} value={m}>
              {METHOD_INFO[m].label}
            </option>
          ))}
        </select>

        <select
          value={vpsFilter}
          onChange={e => setVpsFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="">Todos los VPS</option>
          {vpsList.map(v => (
            <option key={v.id} value={v.id}>
              {v.name} ({v.id})
            </option>
          ))}
        </select>

        {hasFilters && (
          <div className="sm:col-span-2 lg:col-span-6 flex items-center justify-between text-xs text-slate-400 pt-1">
            <span className="tabular-nums">
              Mostrando {filtered.length} de {profiles.length} perfiles
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="text-indigo-400 hover:text-indigo-300"
            >
              Limpiar filtros
            </button>
          </div>
        )}
      </div>

      {/* Multi-select Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-500/40 bg-indigo-950/30 px-4 py-3">
          <div className="flex items-center gap-2.5 text-sm text-indigo-100">
            <CheckSquare className="h-4 w-4 text-indigo-400" />
            <span className="font-medium tabular-nums">
              {selectedIds.length} perfil(es) seleccionados
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs text-indigo-300 underline hover:text-white"
            >
              Limpiar
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => runBulkAction('enable')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap"
            >
              <Power className="h-3.5 w-3.5" />
              Activar
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => runBulkAction('disable')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
            >
              Desactivar
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => {
                setAssignVpsIds([]);
                setAssignMode('replace');
                setAssignVpsOpen(true);
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/20 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/30 whitespace-nowrap"
            >
              <Server className="h-3.5 w-3.5" />
              Asignar VPS
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => setConfirmBulkDelete(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/25 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Eliminar
            </button>
          </div>
        </div>
      )}

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#12151b] p-10 text-center">
          <h4 className="text-base font-semibold text-white">
            {profiles.length === 0
              ? 'El catálogo de perfiles está vacío'
              : 'Ningún perfil coincide con los filtros'}
          </h4>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
            {profiles.length === 0
              ? 'Crea tu primer perfil o importa el catálogo semilla desde la pestaña Importar / Exportar.'
              : 'Ajusta la búsqueda o limpia los filtros activos.'}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-[42px] rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
              >
                Limpiar filtros
              </button>
            ) : (
              <button
                type="button"
                onClick={onCreateNew}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
              >
                <Plus className="h-4 w-4" />
                Crear primer perfil
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'grouped' ? (
        /* GROUPED VIEW: País -> Compañía */
        <div className="space-y-4">
          {grouped.map(countryGroup => {
            const cInfo = getCountryDisplay(countryGroup.country);
            const countryKey = `c:${countryGroup.country}`;
            const isCountryCollapsed = Boolean(collapsedGroups[countryKey]);

            return (
              <div
                key={countryGroup.country}
                className="overflow-hidden rounded-xl border border-slate-800 bg-[#12151b]"
              >
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedGroups(prev => ({ ...prev, [countryKey]: !prev[countryKey] }))
                  }
                  className="flex w-full items-center justify-between gap-3 bg-[#151922] px-4 py-3.5 text-left hover:bg-slate-800/60"
                >
                  <div className="flex items-center gap-2.5">
                    {isCountryCollapsed ? (
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    )}
                    <span className="text-lg leading-none">{cInfo.flag}</span>
                    <span className="text-sm font-semibold text-white">{cInfo.name}</span>
                    <span className="font-mono text-xs text-slate-400">{countryGroup.country}</span>
                  </div>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {countryGroup.carriers.length} compañía(s) · {countryGroup.total} perfil(es)
                  </span>
                </button>

                {!isCountryCollapsed && (
                  <div className="divide-y divide-slate-800/80">
                    {countryGroup.carriers.map(carrierGroup => {
                      const carrierKey = `car:${countryGroup.country}:${carrierGroup.carrier}`;
                      const isCarrierCollapsed = Boolean(collapsedGroups[carrierKey]);

                      return (
                        <div key={carrierGroup.carrier}>
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedGroups(prev => ({
                                ...prev,
                                [carrierKey]: !prev[carrierKey],
                              }))
                            }
                            className="flex w-full items-center justify-between gap-3 bg-[#101319] px-5 py-2.5 text-left hover:bg-slate-800/40"
                          >
                            <div className="flex items-center gap-2">
                              {isCarrierCollapsed ? (
                                <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                              )}
                              <span className="text-xs font-semibold text-slate-200">
                                {carrierGroup.carrier}
                              </span>
                            </div>
                            <span className="text-xs text-slate-500 tabular-nums">
                              {carrierGroup.list.length} perfil(es)
                            </span>
                          </button>

                          {!isCarrierCollapsed && (
                            <div className="divide-y divide-slate-800/50">
                              {carrierGroup.list.map(p => (
                                <div
                                  key={p.id}
                                  className="flex flex-col gap-3 px-4 py-3 hover:bg-slate-800/30 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                                >
                                  <div className="flex items-start gap-3 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={selectedIds.includes(p.id)}
                                      onChange={() => toggleSelect(p.id)}
                                      className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600"
                                      aria-label={`Seleccionar ${p.name}`}
                                    />
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => onEdit(p)}
                                          className="truncate text-left text-sm font-medium text-white hover:text-indigo-300"
                                        >
                                          {p.name}
                                        </button>
                                        {renderMethodTag(p.method)}
                                      </div>
                                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                                        <span className="font-mono text-[11px] text-slate-500">{p.id}</span>
                                        <span aria-hidden="true">·</span>
                                        {renderVpsList(p.vps_ids)}
                                        {p.wallpaper_id && (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span className="text-indigo-300">
                                              Wallpaper #{p.wallpaper_id}
                                              {p.wallpaper_nombre ? ` (${p.wallpaper_nombre})` : ''}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-end gap-2 pl-7 sm:pl-0 shrink-0">
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={p.enabled}
                                      onClick={() => handleToggleActive(p)}
                                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                        p.enabled ? 'bg-emerald-600' : 'bg-slate-700'
                                      }`}
                                      title={p.enabled ? 'Activo (clic para desactivar)' : 'Inactivo (clic para activar)'}
                                    >
                                      <span
                                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                          p.enabled ? 'translate-x-4.5' : 'translate-x-0.5'
                                        }`}
                                      />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onEdit(p)}
                                      className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
                                      title="Editar perfil"
                                    >
                                      <Edit3 className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDuplicate(p)}
                                      className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
                                      title="Duplicar perfil"
                                    >
                                      <Copy className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteSingle(p)}
                                      className="rounded-lg p-2 text-slate-400 hover:bg-red-500/15 hover:text-red-400"
                                      title="Eliminar perfil"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#12151b]">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-800 bg-[#151922] text-xs font-medium text-slate-400">
              <tr>
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={
                      filtered.length > 0 && filtered.every(p => selectedIds.includes(p.id))
                    }
                    onChange={toggleSelectAllFiltered}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600"
                    aria-label="Seleccionar todos"
                  />
                </th>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">País / Compañía</th>
                <th className="px-4 py-3">Método</th>
                <th className="px-4 py-3">VPS asignados</th>
                <th className="px-4 py-3 text-center">Activo</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map(p => {
                const cInfo = getCountryDisplay(p.country);
                return (
                  <tr key={p.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={() => toggleSelect(p.id)}
                        className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600"
                        aria-label={`Seleccionar ${p.name}`}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onEdit(p)}
                        className="font-medium text-white hover:text-indigo-300 text-left"
                      >
                        {p.name}
                      </button>
                      <div className="font-mono text-[11px] text-slate-500">{p.id}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-300 whitespace-nowrap">
                      {cInfo.flag} {p.country} · {p.carrier}
                    </td>
                    <td className="px-4 py-3">{renderMethodTag(p.method)}</td>
                    <td className="px-4 py-3">{renderVpsList(p.vps_ids)}</td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={p.enabled}
                        onClick={() => handleToggleActive(p)}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          p.enabled ? 'bg-emerald-600' : 'bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            p.enabled ? 'translate-x-4.5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(p)}
                          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                          title="Editar"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(p)}
                          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                          title="Duplicar"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteSingle(p)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/15 hover:text-red-400"
                          title="Eliminar"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Bulk Assign VPS Modal */}
      {assignVpsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-800 bg-[#12151b] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-white">
                Asignar VPS a {selectedIds.length} perfil(es)
              </h3>
              <button
                type="button"
                onClick={() => setAssignVpsOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAssignMode('replace')}
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs font-medium ${
                    assignMode === 'replace'
                      ? 'border-indigo-500 bg-indigo-500/15 text-white'
                      : 'border-slate-700 bg-[#0d1015] text-slate-400'
                  }`}
                >
                  Reemplazar lista VPS
                </button>
                <button
                  type="button"
                  onClick={() => setAssignMode('add')}
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs font-medium ${
                    assignMode === 'add'
                      ? 'border-indigo-500 bg-indigo-500/15 text-white'
                      : 'border-slate-700 bg-[#0d1015] text-slate-400'
                  }`}
                >
                  Agregar a los actuales
                </button>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto">
                {vpsList.map(v => {
                  const checked = assignVpsIds.includes(v.id);
                  return (
                    <label
                      key={v.id}
                      className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-[#0d1015] px-3 py-2.5 text-xs text-slate-200 hover:border-slate-700"
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setAssignVpsIds(prev =>
                              checked ? prev.filter(id => id !== v.id) : [...prev, v.id]
                            )
                          }
                          className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600"
                        />
                        <span>{v.name}</span>
                        <span className="font-mono text-slate-500">({v.id})</span>
                      </div>
                      <span className={v.enabled ? 'text-emerald-400' : 'text-slate-500'}>
                        {v.enabled ? 'Activo' : 'Off'}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setAssignVpsOpen(false)}
                  className="min-h-[40px] rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={bulkBusy || assignVpsIds.length === 0}
                  onClick={() =>
                    runBulkAction('assign_vps', { vps_ids: assignVpsIds, assign_mode: assignMode })
                  }
                  className="min-h-[40px] rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {bulkBusy ? 'Aplicando...' : 'Aplicar asignación'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Single Confirmation */}
      <ConfirmModal
        open={Boolean(deleteSingle)}
        title={`Eliminar perfil "${deleteSingle?.name || ''}"`}
        description="Esta acción eliminará permanentemente el perfil del catálogo y dejará de estar disponible en la API pública."
        confirmLabel="Eliminar perfil"
        danger
        loading={bulkBusy}
        onConfirm={handleDeleteSingle}
        onCancel={() => setDeleteSingle(null)}
      />

      {/* Bulk Delete Confirmation */}
      <ConfirmModal
        open={confirmBulkDelete}
        title={`Eliminar ${selectedIds.length} perfil(es)`}
        description={`Se eliminarán permanentemente ${selectedIds.length} perfiles seleccionados del catálogo. ¿Deseas continuar?`}
        confirmLabel="Sí, eliminar todos"
        danger
        loading={bulkBusy}
        onConfirm={() => runBulkAction('delete')}
        onCancel={() => setConfirmBulkDelete(false)}
      />
    </div>
  );
};
