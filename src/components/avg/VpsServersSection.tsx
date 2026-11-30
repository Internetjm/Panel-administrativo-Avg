import React, { useState } from 'react';
import {
  Server,
  Plus,
  Edit3,
  Trash2,
  Wifi,
  ArrowRightLeft,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  X,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import { AvgVpnProfile, VpsServerPublic, slugifyId } from './avgTypes';
import { ConfirmModal } from './ConfirmModal';

interface VpsServersSectionProps {
  vpsList: VpsServerPublic[];
  profiles: AvgVpnProfile[];
  apiFetch: <T = any>(path: string, opts?: RequestInit) => Promise<T>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface VpsFormState {
  isEditing: boolean;
  id: string;
  name: string;
  url: string;
  api_key: string;
  has_existing_key: boolean;
  existing_key_masked: string;
  enabled: boolean;
  weight: number;
  notes: string;
}

const EMPTY_FORM: VpsFormState = {
  isEditing: false,
  id: '',
  name: '',
  url: '',
  api_key: '',
  has_existing_key: false,
  existing_key_masked: '',
  enabled: true,
  weight: 1,
  notes: '',
};

export const VpsServersSection: React.FC<VpsServersSectionProps> = ({
  vpsList,
  profiles,
  apiFetch,
  onRefresh,
  onNotify,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<VpsFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Connection test state per VPS
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<
    Record<string, { ok: boolean; latency_ms?: number; info?: Record<string, any>; error?: string }>
  >({});

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<VpsServerPublic | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Migrate profiles modal
  const [migrateOpen, setMigrateOpen] = useState(false);
  const [fromVpsId, setFromVpsId] = useState('');
  const [toVpsId, setToVpsId] = useState('');
  const [selectedMigrateProfiles, setSelectedMigrateProfiles] = useState<string[]>([]);
  const [migrating, setMigrating] = useState(false);

  const openCreateModal = () => {
    setForm({ ...EMPTY_FORM });
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (vps: VpsServerPublic) => {
    setForm({
      isEditing: true,
      id: vps.id,
      name: vps.name,
      url: vps.url,
      api_key: '',
      has_existing_key: vps.has_api_key,
      existing_key_masked: vps.api_key_masked,
      enabled: vps.enabled,
      weight: vps.weight,
      notes: vps.notes || '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSaveVps = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.name.trim()) {
      setFormError('Ingresa un nombre para el servidor VPS.');
      return;
    }
    if (!form.url.trim()) {
      setFormError('Ingresa la URL base de jm_api.py (ej. https://eeuuxray.jminternet.online:8085).');
      return;
    }
    if (!form.isEditing && !form.api_key.trim()) {
      setFormError('Debes ingresar la API key del VPS para registrarlo.');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, any> = {
        id: form.id.trim() || slugifyId(form.name),
        name: form.name.trim(),
        url: form.url.trim(),
        enabled: form.enabled,
        weight: Math.max(1, Number(form.weight) || 1),
        notes: form.notes.trim(),
      };
      if (form.api_key.trim()) {
        payload.api_key = form.api_key.trim();
      }

      if (form.isEditing) {
        await apiFetch(`/api/admin/avg-vpn/vps/${encodeURIComponent(form.id)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify(`VPS "${form.name}" actualizado.`, 'success');
      } else {
        await apiFetch('/api/admin/avg-vpn/vps', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify(`VPS "${form.name}" agregado correctamente.`, 'success');
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err: any) {
      setFormError(err.message || 'No se pudo guardar el VPS.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (vps: VpsServerPublic) => {
    try {
      await apiFetch(`/api/admin/avg-vpn/vps/${encodeURIComponent(vps.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ enabled: !vps.enabled }),
      });
      onNotify(
        `VPS "${vps.name}" ${!vps.enabled ? 'activado' : 'desactivado'}.`,
        'success'
      );
      await onRefresh();
    } catch (err: any) {
      onNotify(err.message || 'Error al cambiar estado del VPS.', 'error');
    }
  };

  const handleTestConnection = async (vps: VpsServerPublic) => {
    setTestingId(vps.id);
    try {
      const res = await apiFetch(`/api/admin/avg-vpn/vps/${encodeURIComponent(vps.id)}/test`, {
        method: 'POST',
      });
      setTestResults(prev => ({
        ...prev,
        [vps.id]: { ok: true, latency_ms: res.latency_ms, info: res.info },
      }));
      onNotify(`Conexión exitosa con ${vps.name} (${res.latency_ms} ms).`, 'success');
      await onRefresh();
    } catch (err: any) {
      setTestResults(prev => ({
        ...prev,
        [vps.id]: { ok: false, error: err.message || 'No se pudo conectar con el VPS.' },
      }));
      onNotify(err.message || `Error conectando con ${vps.name}.`, 'error');
    } finally {
      setTestingId(null);
    }
  };

  const handleDeleteVps = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/admin/avg-vpn/vps/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      onNotify(`VPS "${deleteTarget.name}" eliminado.`, 'success');
      setDeleteTarget(null);
      await onRefresh();
    } catch (err: any) {
      onNotify(err.message || 'Error al eliminar VPS.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const openMigrateModal = () => {
    const first = vpsList[0]?.id || '';
    const second = vpsList[1]?.id || '';
    setFromVpsId(first);
    setToVpsId(second);
    const matching = profiles.filter(p => p.vps_ids.includes(first)).map(p => p.id);
    setSelectedMigrateProfiles(matching);
    setMigrateOpen(true);
  };

  const handleFromVpsChange = (nextFrom: string) => {
    setFromVpsId(nextFrom);
    const matching = profiles.filter(p => p.vps_ids.includes(nextFrom)).map(p => p.id);
    setSelectedMigrateProfiles(matching);
  };

  const migrateCandidates = profiles.filter(p => p.vps_ids.includes(fromVpsId));

  const handleRunMigration = async () => {
    if (!fromVpsId || !toVpsId || fromVpsId === toVpsId) {
      onNotify('Selecciona un VPS origen y un VPS destino distintos.', 'error');
      return;
    }
    if (selectedMigrateProfiles.length === 0) {
      onNotify('Selecciona al menos un perfil para mover.', 'error');
      return;
    }
    setMigrating(true);
    try {
      const res = await apiFetch('/api/admin/avg-vpn/vps/migrate-profiles', {
        method: 'POST',
        body: JSON.stringify({
          from_vps_id: fromVpsId,
          to_vps_id: toVpsId,
          profile_ids: selectedMigrateProfiles,
        }),
      });
      onNotify(`Se movieron ${res.updated_count} perfiles de ${fromVpsId} a ${toVpsId}.`, 'success');
      setMigrateOpen(false);
      await onRefresh();
    } catch (err: any) {
      onNotify(err.message || 'No se pudo completar la migración.', 'error');
    } finally {
      setMigrating(false);
    }
  };

  const renderProtocolSummary = (info: Record<string, any> | null) => {
    if (!info) return null;
    const protocols: string[] = [];
    if (Array.isArray(info.ssh_ports) && info.ssh_ports.length > 0) {
      protocols.push(`SSH (${info.ssh_ports.join(', ')})`);
    }
    if (info.xray) protocols.push('Xray / V2Ray');
    if (info.slowdns) protocols.push('SlowDNS');
    if (info.udp_hysteria) protocols.push('UDP Hysteria');

    return (
      <div className="mt-4 rounded-lg border border-slate-800 bg-[#0d1015] p-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-medium text-slate-200">
            Host: <span className="font-mono text-indigo-300">{info.host || 'N/D'}</span>
          </div>
          {info.cert_self_signed !== undefined && (
            <span className="text-slate-400">
              Certificado: {info.cert_self_signed ? 'Autofirmado' : 'CA válida'}
            </span>
          )}
        </div>
        <div className="mt-2 text-slate-300">
          Protocolos:{' '}
          <span className="text-slate-100">
            {protocols.length > 0 ? protocols.join(' · ') : 'Reportado sin detalles'}
          </span>
        </div>
        {info.cert_pin && (
          <div className="mt-1.5 flex items-center gap-1.5 text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span className="truncate font-mono text-[11px]" title={String(info.cert_pin)}>
              Huella: {String(info.cert_pin)}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-white">Servidores VPS (jm_api.py)</h3>
          <p className="text-sm text-slate-400">
            Las API keys se almacenan cifradas en el backend y nunca se envían al navegador.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {vpsList.length >= 2 && (
            <button
              type="button"
              onClick={openMigrateModal}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <ArrowRightLeft className="h-4 w-4 text-indigo-400" />
              Mover perfiles entre VPS
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Agregar VPS
          </button>
        </div>
      </div>

      {/* Empty state */}
      {vpsList.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#12151b] p-10 text-center">
          <Server className="mx-auto h-10 w-10 text-slate-500" />
          <h4 className="mt-3 text-base font-semibold text-white">Sin servidores VPS registrados</h4>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
            Registra tus VPS que ejecutan jm_api.py (por ejemplo EEUU 1, EEUU 2) para asignar perfiles, previsualizar XML y generar cuentas de 24 h.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Registrar primer VPS
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {vpsList.map(vps => {
            const liveTest = testResults[vps.id];
            const displayInfo = liveTest?.ok ? liveTest.info || null : vps.last_info;

            return (
              <div
                key={vps.id}
                className="rounded-xl border border-slate-800 bg-[#12151b] p-5 transition-colors hover:border-slate-700"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <h4 className="truncate text-base font-semibold text-white">{vps.name}</h4>
                      <span
                        className={`text-xs font-medium ${
                          vps.enabled ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {vps.enabled ? 'Activo' : 'Inactivo'}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                      <span className="font-mono text-slate-300">{vps.id}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Peso {vps.weight}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{vps.profile_count ?? 0} perfiles</span>
                    </div>
                  </div>

                  {/* Active switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={vps.enabled}
                    onClick={() => handleToggleEnabled(vps)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      vps.enabled ? 'bg-emerald-600' : 'bg-slate-700'
                    }`}
                    title={vps.enabled ? 'Desactivar VPS' : 'Activar VPS'}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        vps.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="mt-3 space-y-1.5 text-xs">
                  <div className="truncate font-mono text-slate-300" title={vps.url}>
                    {vps.url}
                  </div>
                  <div className="flex items-center gap-2 text-slate-400">
                    <KeyRound className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span className="font-mono">
                      {vps.has_api_key ? vps.api_key_masked : 'Sin clave configurada'}
                    </span>
                  </div>
                  {vps.notes && <p className="text-slate-400">{vps.notes}</p>}
                </div>

                {/* Test status feedback */}
                {liveTest && !liveTest.ok && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{liveTest.error}</span>
                  </div>
                )}

                {liveTest?.ok && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-emerald-400">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span className="tabular-nums">
                      Conectado correctamente ({liveTest.latency_ms} ms)
                    </span>
                  </div>
                )}

                {renderProtocolSummary(displayInfo)}

                {vps.last_checked_at && (
                  <p className="mt-2 text-[11px] text-slate-500 tabular-nums">
                    Última verificación: {vps.last_checked_at}
                  </p>
                )}

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3.5">
                  <button
                    type="button"
                    onClick={() => handleTestConnection(vps)}
                    disabled={testingId === vps.id}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {testingId === vps.id ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Wifi className="h-3.5 w-3.5" />
                    )}
                    {testingId === vps.id ? 'Probando...' : 'Probar conexión'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(vps)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(vps)}
                    className="ml-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-800 px-3 py-1.5 text-xs font-medium text-red-400 hover:border-red-500/30 hover:bg-red-500/10 whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Eliminar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit VPS Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-800 bg-[#12151b] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h3 className="text-base font-semibold text-white">
                {form.isEditing ? `Editar VPS · ${form.id}` : 'Registrar nuevo servidor VPS'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVps} className="mt-4 space-y-4">
              {formError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Nombre visible *
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={e => {
                      const nextName = e.target.value;
                      setForm(prev => ({
                        ...prev,
                        name: nextName,
                        id: prev.isEditing ? prev.id : slugifyId(nextName).slice(0, 32),
                      }));
                    }}
                    placeholder="EEUU 1"
                    className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    ID único *
                  </label>
                  <input
                    type="text"
                    value={form.id}
                    disabled={form.isEditing}
                    onChange={e => setForm(prev => ({ ...prev, id: e.target.value.toLowerCase() }))}
                    placeholder="vps1"
                    className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  URL de la API (jm_api.py) *
                </label>
                <input
                  type="url"
                  value={form.url}
                  onChange={e => setForm(prev => ({ ...prev, url: e.target.value }))}
                  placeholder="https://eeuuxray.jminternet.online:8085"
                  className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {form.isEditing ? 'Reemplazar API Key (opcional)' : 'API Key del VPS *'}
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={form.api_key}
                  onChange={e => setForm(prev => ({ ...prev, api_key: e.target.value }))}
                  placeholder={
                    form.isEditing && form.has_existing_key
                      ? `Actual: ${form.existing_key_masked} (deja vacío para conservar)`
                      : 'Pega la X-API-Key configurada en jm_api.py'
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Se cifra con AES-256-GCM en el servidor y nunca vuelve a mostrarse completa.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Peso (estrategia weighted)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={form.weight}
                    onChange={e => setForm(prev => ({ ...prev, weight: parseInt(e.target.value, 10) || 1 }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-slate-200">
                    <input
                      type="checkbox"
                      checked={form.enabled}
                      onChange={e => setForm(prev => ({ ...prev, enabled: e.target.checked }))}
                      className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                    />
                    Servidor activo
                  </label>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Notas</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="Proveedor, región, límite de ancho de banda..."
                  className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-800 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[42px] rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[42px] rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : form.isEditing ? 'Guardar cambios' : 'Registrar VPS'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Migrate profiles modal */}
      {migrateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-800 bg-[#12151b] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-semibold text-white">Mover perfiles de un VPS a otro</h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Reemplaza el VPS origen por el VPS destino en los perfiles seleccionados.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMigrateOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">VPS origen</label>
                  <select
                    value={fromVpsId}
                    onChange={e => handleFromVpsChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {vpsList.map(v => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.id})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">VPS destino</label>
                  <select
                    value={toVpsId}
                    onChange={e => setToVpsId(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#0d1015] px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {vpsList.map(v => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.id})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="text-slate-300">
                    Perfiles asignados a <span className="font-mono text-indigo-300">{fromVpsId}</span> (
                    <span className="tabular-nums">{migrateCandidates.length}</span>)
                  </span>
                  {migrateCandidates.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedMigrateProfiles(
                          selectedMigrateProfiles.length === migrateCandidates.length
                            ? []
                            : migrateCandidates.map(p => p.id)
                        )
                      }
                      className="text-indigo-400 hover:text-indigo-300"
                    >
                      {selectedMigrateProfiles.length === migrateCandidates.length
                        ? 'Deseleccionar todos'
                        : 'Seleccionar todos'}
                    </button>
                  )}
                </div>

                {migrateCandidates.length === 0 ? (
                  <p className="rounded-lg border border-slate-800 bg-[#0d1015] p-4 text-center text-xs text-slate-400">
                    No hay perfiles asignados a este VPS origen.
                  </p>
                ) : (
                  <div className="max-h-60 divide-y divide-slate-800/70 overflow-y-auto rounded-lg border border-slate-800 bg-[#0d1015]">
                    {migrateCandidates.map(p => {
                      const checked = selectedMigrateProfiles.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-xs hover:bg-slate-800/40"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedMigrateProfiles(prev =>
                                  checked ? prev.filter(id => id !== p.id) : [...prev, p.id]
                                )
                              }
                              className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600"
                            />
                            <span className="truncate font-medium text-slate-200">{p.name}</span>
                          </div>
                          <span className="shrink-0 text-slate-400">
                            {p.country} · {p.carrier}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-800 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setMigrateOpen(false)}
                  className="min-h-[42px] rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleRunMigration}
                  disabled={migrating || selectedMigrateProfiles.length === 0 || fromVpsId === toVpsId}
                  className="min-h-[42px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {migrating
                    ? 'Moviendo...'
                    : `Mover ${selectedMigrateProfiles.length} perfil(es)`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Eliminar VPS "${deleteTarget?.name || ''}"`}
        description={`Se eliminará este servidor y se removerá su referencia de los ${
          deleteTarget?.profile_count ?? 0
        } perfiles que lo tengan asignado. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar VPS"
        danger
        loading={deleting}
        onConfirm={handleDeleteVps}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
