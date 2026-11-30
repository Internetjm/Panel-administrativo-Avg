import React, { useRef, useState } from 'react';
import {
  Download,
  Upload,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  FileJson,
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';

interface ImportExportSectionProps {
  token: string | null;
  seedFileAvailable: boolean;
  apiFetch: <T = any>(path: string, opts?: RequestInit) => Promise<T>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface ImportSummary {
  source?: string;
  added: number;
  updated: number;
  replace_all: boolean;
  errors: Array<{ index: number; id: string; error: string }>;
}

export const ImportExportSection: React.FC<ImportExportSectionProps> = ({
  token,
  seedFileAvailable,
  apiFetch,
  onRefresh,
  onNotify,
}) => {
  const [jsonInput, setJsonInput] = useState('');
  const [replaceAll, setReplaceAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  const [confirmAction, setConfirmAction] = useState<null | 'import' | 'seed'>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const seedFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await fetch('/api/admin/avg-vpn/export', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Error al exportar.');
      }
      const text = await res.text();
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `avg_catalog_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('Catálogo exportado a JSON (sin claves de VPS).', 'success');
    } catch (err: any) {
      onNotify(err.message || 'No se pudo exportar.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleFileUpload = (file: File | undefined, isSeedUpload = false) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const text = String(reader.result || '');
      if (!isSeedUpload) {
        setJsonInput(text);
        setError('');
        onNotify(`Archivo "${file.name}" cargado. Revisa y haz clic en Importar JSON.`, 'info');
      } else {
        try {
          const parsed = JSON.parse(text);
          const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.profiles) ? parsed.profiles : null;
          if (!list) {
            setError('El archivo avg_catalog_seed.json debe contener un arreglo de perfiles o { "profiles": [...] }.');
            return;
          }
          setBusy(true);
          setError('');
          const res = await apiFetch('/api/admin/avg-vpn/import-seed', {
            method: 'POST',
            body: JSON.stringify({ profiles: list, replace_all: replaceAll }),
          });
          setSummary(res);
          onNotify(
            `Catálogo semilla importado: ${res.added} agregados, ${res.updated} actualizados.`,
            'success'
          );
          await onRefresh();
        } catch (err: any) {
          setError(err.message || 'JSON inválido en el archivo semilla.');
        } finally {
          setBusy(false);
        }
      }
    };
    reader.readAsText(file);
  };

  const executeImportJson = async () => {
    setError('');
    setSummary(null);
    let parsed: any;
    try {
      parsed = JSON.parse(jsonInput);
    } catch (err: any) {
      setError(`JSON inválido: ${err.message}`);
      setConfirmAction(null);
      return;
    }

    const profilesList = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.profiles)
      ? parsed.profiles
      : null;

    if (!profilesList) {
      setError('El JSON debe ser un arreglo de perfiles o un objeto con la clave "profiles".');
      setConfirmAction(null);
      return;
    }

    setBusy(true);
    try {
      const res = await apiFetch('/api/admin/avg-vpn/import', {
        method: 'POST',
        body: JSON.stringify({
          profiles: profilesList,
          replace_all: replaceAll,
        }),
      });
      setSummary(res);
      onNotify(`Importación completada: ${res.added} agregados, ${res.updated} actualizados.`, 'success');
      setConfirmAction(null);
      await onRefresh();
    } catch (err: any) {
      setError(err.message || 'Error al importar el catálogo.');
      setConfirmAction(null);
    } finally {
      setBusy(false);
    }
  };

  const executeImportSeed = async () => {
    setError('');
    setSummary(null);
    setBusy(true);
    try {
      const res = await apiFetch('/api/admin/avg-vpn/import-seed', {
        method: 'POST',
        body: JSON.stringify({ replace_all: replaceAll }),
      });
      setSummary(res);
      onNotify(
        `Semilla importada (${res.source}): ${res.added} agregados, ${res.updated} actualizados.`,
        'success'
      );
      setConfirmAction(null);
      await onRefresh();
    } catch (err: any) {
      setError(err.message || 'Error al importar el catálogo semilla.');
      setConfirmAction(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Export & Seed Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Export */}
        <div className="rounded-xl border border-slate-800 bg-[#12151b] p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-white">Exportar catálogo</h3>
            <p className="mt-1 text-sm text-slate-400">
              Descarga todos los perfiles y servidores VPS en JSON. Por seguridad, las API keys de los VPS se omiten del archivo exportado.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-indigo-400" />
              {exporting ? 'Exportando...' : 'Descargar respaldo JSON'}
            </button>
          </div>
        </div>

        {/* Seed Import */}
        <div className="rounded-xl border border-slate-800 bg-[#12151b] p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-white">Catálogo semilla (avg_catalog_seed.json)</h3>
            <p className="mt-1 text-sm text-slate-400">
              {seedFileAvailable
                ? 'Se detectó avg_catalog_seed.json en el servidor. Impórtalo con un clic o sube una versión actualizada.'
                : 'Carga los perfiles iniciales de ejemplo o selecciona tu propio archivo avg_catalog_seed.json.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => (replaceAll ? setConfirmAction('seed') : executeImportSeed())}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              Importar catálogo semilla
            </button>
            <input
              ref={seedFileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={e => {
                handleFileUpload(e.target.files?.[0], true);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => seedFileInputRef.current?.click()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              <FileJson className="h-4 w-4 text-emerald-400" />
              Subir avg_catalog_seed.json
            </button>
          </div>
        </div>
      </div>

      {/* JSON Import Panel */}
      <div className="rounded-xl border border-slate-800 bg-[#12151b] p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">Importar perfiles desde JSON</h3>
            <p className="text-sm text-slate-400">
              Pega un arreglo de perfiles o sube un archivo <span className="font-mono">.json</span>. Cada perfil se valida antes de guardarse.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={e => {
                handleFileUpload(e.target.files?.[0], false);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <Upload className="h-4 w-4" />
              Cargar archivo .json
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
            {error}
          </div>
        )}

        <textarea
          rows={10}
          value={jsonInput}
          onChange={e => setJsonInput(e.target.value)}
          spellCheck={false}
          placeholder='[ { "id": "co-movistar-ssh-ssl-...", "name": "...", "country": "CO", "carrier": "Movistar", "method": "ssh_ssl", ... } ]'
          className="w-full rounded-lg border border-slate-700 bg-[#0a0c10] p-3.5 font-mono text-xs text-slate-200 placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="inline-flex cursor-pointer items-start gap-2.5 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={replaceAll}
              onChange={e => setReplaceAll(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-900 text-red-600 focus:ring-red-500"
            />
            <span>
              <strong className={replaceAll ? 'text-red-400' : 'text-slate-200'}>
                Reemplazar todo el catálogo
              </strong>{' '}
              — borra todos los perfiles actuales antes de importar los nuevos.
            </span>
          </label>

          <button
            type="button"
            disabled={busy || !jsonInput.trim()}
            onClick={() => (replaceAll ? setConfirmAction('import') : executeImportJson())}
            className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-5 py-2 text-sm font-medium text-white disabled:opacity-50 whitespace-nowrap shrink-0 ${
              replaceAll ? 'bg-red-600 hover:bg-red-500' : 'bg-indigo-600 hover:bg-indigo-500'
            }`}
          >
            <Upload className="h-4 w-4" />
            {busy ? 'Importando...' : replaceAll ? 'Reemplazar e importar' : 'Importar JSON'}
          </button>
        </div>

        {replaceAll && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Advertencia: con "Reemplazar todo" activo, todos los perfiles existentes en la base de datos serán eliminados y sustituidos por el archivo importado.
            </span>
          </div>
        )}
      </div>

      {/* Import Result Summary */}
      {summary && (
        <div className="rounded-xl border border-slate-800 bg-[#12151b] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            Resultado de la importación {summary.source ? `(${summary.source})` : ''}
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm tabular-nums">
            <span className="text-emerald-300">Agregados: {summary.added}</span>
            <span className="text-indigo-300">Actualizados: {summary.updated}</span>
            <span className={summary.errors.length > 0 ? 'text-red-400' : 'text-slate-400'}>
              Errores: {summary.errors.length}
            </span>
          </div>
          {summary.errors.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200 space-y-1">
              {summary.errors.map((e, i) => (
                <div key={i} className="font-mono">
                  [{e.index + 1}] {e.id}: {e.error}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        open={confirmAction !== null}
        title="¿Reemplazar todo el catálogo actual?"
        description="Esta acción eliminará TODOS los perfiles guardados actualmente y los sustituirá por los perfiles importados. Recomendamos descargar primero un respaldo JSON."
        confirmLabel="Sí, reemplazar todo"
        danger
        loading={busy}
        onConfirm={() => (confirmAction === 'seed' ? executeImportSeed() : executeImportJson())}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};
