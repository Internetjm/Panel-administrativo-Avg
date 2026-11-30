import React, { useMemo, useState } from 'react';
import { Replace, Eye, ArrowRight, CheckCircle2 } from 'lucide-react';
import { ALL_METHODS, AvgVpnProfile, METHOD_INFO, getCountryDisplay } from './avgTypes';
import { ConfirmModal } from './ConfirmModal';

interface BulkToolsSectionProps {
  profiles: AvgVpnProfile[];
  apiFetch: <T = any>(path: string, opts?: RequestInit) => Promise<T>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface PreviewRow {
  id: string;
  name: string;
  country: string;
  carrier: string;
  method: string;
  before: string;
  after: string;
}

export const BulkToolsSection: React.FC<BulkToolsSectionProps> = ({
  profiles,
  apiFetch,
  onRefresh,
  onNotify,
}) => {
  const [carrier, setCarrier] = useState('');
  const [country, setCountry] = useState('');
  const [method, setMethod] = useState('');
  const [field, setField] = useState<'front' | 'sni' | 'v2.host'>('sni');
  const [matchMode, setMatchMode] = useState<'exact' | 'contains'>('exact');
  const [oldValue, setOldValue] = useState('');
  const [newValue, setNewValue] = useState('');

  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewRows, setPreviewRows] = useState<PreviewRow[] | null>(null);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [applying, setApplying] = useState(false);

  const uniqueCarriers = useMemo(
    () => Array.from(new Set<string>(profiles.map(p => p.carrier))).sort((a, b) => a.localeCompare(b)),
    [profiles]
  );

  const uniqueCountries = useMemo(
    () => Array.from(new Set<string>(profiles.map(p => p.country))).sort(),
    [profiles]
  );

  const handlePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setPreviewRows(null);

    if (!carrier.trim()) {
      setError('Selecciona una compañía.');
      return;
    }
    if (!oldValue.trim() || !newValue.trim()) {
      setError('Ingresa tanto el valor viejo como el valor nuevo.');
      return;
    }

    setLoadingPreview(true);
    try {
      const res = await apiFetch('/api/admin/avg-vpn/bulk-replace/preview', {
        method: 'POST',
        body: JSON.stringify({
          carrier,
          country: country || undefined,
          method: method || undefined,
          field,
          match_mode: matchMode,
          old_value: oldValue.trim(),
          new_value: newValue.trim(),
        }),
      });
      setPreviewRows(res.preview || []);
    } catch (err: any) {
      setError(err.message || 'No se pudo previsualizar el cambio masivo.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleApply = async () => {
    setApplying(true);
    try {
      const res = await apiFetch('/api/admin/avg-vpn/bulk-replace/apply', {
        method: 'POST',
        body: JSON.stringify({
          carrier,
          country: country || undefined,
          method: method || undefined,
          field,
          match_mode: matchMode,
          old_value: oldValue.trim(),
          new_value: newValue.trim(),
        }),
      });
      onNotify(`Cambio masivo aplicado en ${res.updated_count} perfil(es).`, 'success');
      setConfirmOpen(false);
      setPreviewRows(null);
      setOldValue('');
      setNewValue('');
      await onRefresh();
    } catch (err: any) {
      onNotify(err.message || 'Error al aplicar el cambio masivo.', 'error');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-semibold text-white">Cambio masivo de host / SNI</h3>
        <p className="text-sm text-slate-400">
          Actualiza rápidamente un host caído (<span className="font-mono text-slate-200">front</span>,{' '}
          <span className="font-mono text-slate-200">sni</span> o{' '}
          <span className="font-mono text-slate-200">v2.host</span>) en todos los perfiles de una compañía.
        </p>
      </div>

      <form
        onSubmit={handlePreview}
        className="space-y-4 rounded-xl border border-slate-800 bg-[#12151b] p-5"
      >
        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Compañía *</label>
            <select
              value={carrier}
              onChange={e => {
                setCarrier(e.target.value);
                setPreviewRows(null);
              }}
              className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Selecciona compañía...</option>
              {uniqueCarriers.map(c => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">País (opcional)</label>
            <select
              value={country}
              onChange={e => {
                setCountry(e.target.value);
                setPreviewRows(null);
              }}
              className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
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
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Método (opcional)</label>
            <select
              value={method}
              onChange={e => {
                setMethod(e.target.value);
                setPreviewRows(null);
              }}
              className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Todos los métodos</option>
              {ALL_METHODS.map(m => (
                <option key={m} value={m}>
                  {METHOD_INFO[m].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Campo a modificar *</label>
            <select
              value={field}
              onChange={e => {
                setField(e.target.value as any);
                setPreviewRows(null);
              }}
              className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="sni">sni</option>
              <option value="front">front</option>
              <option value="v2.host">v2.host (solo V2Ray)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Tipo de coincidencia</label>
            <select
              value={matchMode}
              onChange={e => {
                setMatchMode(e.target.value as any);
                setPreviewRows(null);
              }}
              className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="exact">Coincidencia exacta</option>
              <option value="contains">Contiene texto (reemplazo parcial)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Valor viejo *</label>
            <input
              type="text"
              value={oldValue}
              onChange={e => {
                setOldValue(e.target.value);
                setPreviewRows(null);
              }}
              placeholder="m.nequi.co"
              className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Valor nuevo *</label>
            <input
              type="text"
              value={newValue}
              onChange={e => {
                setNewValue(e.target.value);
                setPreviewRows(null);
              }}
              placeholder="nuevo.host.co"
              className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="submit"
            disabled={loadingPreview}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Eye className="h-4 w-4" />
            {loadingPreview ? 'Calculando...' : 'Ver perfiles afectados'}
          </button>
        </div>
      </form>

      {/* Preview Table */}
      {previewRows !== null && (
        <div className="rounded-xl border border-slate-800 bg-[#12151b] p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h4 className="text-sm font-semibold text-white tabular-nums">
                Perfiles afectados: {previewRows.length}
              </h4>
              <p className="text-xs text-slate-400">
                Revisa los cambios en el campo <span className="font-mono text-indigo-300">{field}</span> antes de aplicar.
              </p>
            </div>
            {previewRows.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 whitespace-nowrap shrink-0"
              >
                <Replace className="h-4 w-4" />
                Aplicar a {previewRows.length} perfil(es)
              </button>
            )}
          </div>

          {previewRows.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0d1015] p-4 text-xs text-slate-400">
              <CheckCircle2 className="h-4 w-4 text-slate-500" />
              No se encontraron perfiles que coincidan con "{oldValue}" en {field}.
            </div>
          ) : (
            <div className="max-h-80 divide-y divide-slate-800/70 overflow-y-auto rounded-lg border border-slate-800 bg-[#0d1015]">
              {previewRows.map(row => (
                <div
                  key={row.id}
                  className="flex flex-col gap-1.5 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-white">{row.name}</div>
                    <div className="text-slate-500">
                      {row.country} · {row.carrier} · {row.method}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="text-red-300 line-through">{row.before}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                    <span className="text-emerald-300">{row.after}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        open={confirmOpen}
        title="Confirmar cambio masivo"
        description={`Se actualizará el campo "${field}" en ${previewRows?.length || 0} perfiles de ${carrier}, cambiando "${oldValue}" por "${newValue}".`}
        confirmLabel="Aplicar cambio masivo"
        loading={applying}
        onConfirm={handleApply}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};
