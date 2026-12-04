import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileJson,
  Filter,
  Gift,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Send,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X
} from 'lucide-react';
import type { AccountCategory } from '../AccountsTab';

export interface PremiumWallpaperOption {
  cod_wallpaper: number;
  nombre: string;
  categoria?: string;
  url_imagen?: string;
  es_premium?: number;
  cuenta_id?: number | null;
  tiene_regalo?: number;
  creado_en?: string;
  servicio_actual_id?: number | null;
  servicio_actual_nombre?: string | null;
  cuentas_asociadas_count?: number;
}

type AssignmentStrategy = 'round_robin' | 'one_to_one' | 'share' | 'manual';

interface PremiumWallpaperPickerProps {
  premiumWallpapers: PremiumWallpaperOption[];
  selectedIds: number[];
  onChange: (nextIds: number[]) => void;
  compact?: boolean;
  label?: string;
  helperText?: string;
}

const buildThumbUrl = (w: PremiumWallpaperOption): string | null => {
  if (!w.url_imagen) return null;
  return w.url_imagen.includes('?')
    ? `${w.url_imagen}&t=${encodeURIComponent(w.creado_en || '')}`
    : `${w.url_imagen}?t=${encodeURIComponent(w.creado_en || '')}`;
};

/**
 * Reusable Premium Wallpaper selector with Category Filter, Search,
 * "Select all filtered", "Select all available", and "General (all)" modes.
 */
export const PremiumWallpaperPicker: React.FC<PremiumWallpaperPickerProps> = ({
  premiumWallpapers,
  selectedIds,
  onChange,
  compact = false,
  label = 'Asociar a Wallpapers Premium',
  helperText = 'Filtra por categoría y selecciona uno, varios o todos los wallpapers disponibles. Si no marcas ninguno, la cuenta quedará disponible para cualquier wallpaper Premium (General).'
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const wallpaperCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of premiumWallpapers) {
      const cat = (w.categoria || 'Sin categoría').trim() || 'Sin categoría';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [premiumWallpapers]);

  const filteredWallpapers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return premiumWallpapers.filter(w => {
      const cat = (w.categoria || 'Sin categoría').trim() || 'Sin categoría';
      const matchesCat = selectedCategory === 'all' || cat === selectedCategory;
      const matchesSearch =
        !q ||
        (w.nombre || '').toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q) ||
        String(w.cod_wallpaper).includes(q);
      return matchesCat && matchesSearch;
    });
  }, [premiumWallpapers, search, selectedCategory]);

  const selectAllFiltered = () => {
    const merged = new Set(selectedIds);
    for (const w of filteredWallpapers) {
      merged.add(w.cod_wallpaper);
    }
    onChange(Array.from(merged));
  };

  const selectAllAvailable = () => {
    onChange(premiumWallpapers.map(w => w.cod_wallpaper));
  };

  const toggleId = (wid: number) => {
    if (selectedIds.includes(wid)) {
      onChange(selectedIds.filter(id => id !== wid));
    } else {
      onChange([...selectedIds, wid]);
    }
  };

  return (
    <div className={`${compact ? 'p-2.5 sm:p-3' : 'p-3 sm:p-3.5'} bg-slate-950/70 border border-slate-800 rounded-2xl space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
          <Gift className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span>{label}</span>
        </label>
        <span className="text-[11px] font-mono text-indigo-300 tabular-nums">
          {selectedIds.length === 0
            ? 'General (Todos los Premium)'
            : `${selectedIds.length} de ${premiumWallpapers.length} seleccionados`}
        </span>
      </div>

      {!compact && (
        <p className="text-[11px] text-slate-400 leading-relaxed">{helperText}</p>
      )}

      {/* Wildcard / General Option */}
      <label className="flex items-start sm:items-center gap-2.5 p-3 sm:p-2.5 min-h-[48px] bg-slate-900 border border-slate-800 rounded-xl cursor-pointer hover:border-slate-700 transition">
        <input
          type="checkbox"
          checked={selectedIds.length === 0}
          onChange={e => {
            if (e.target.checked) onChange([]);
          }}
          className="w-4 h-4 mt-0.5 sm:mt-0 rounded border-slate-700 text-indigo-600 focus:ring-indigo-500 shrink-0"
        />
        <div className="text-xs min-w-0">
          <span className="font-semibold text-white block leading-snug">
            Disponible para cualquier Wallpaper Premium (General)
          </span>
          <span className="text-[11px] sm:text-[10px] text-slate-400 block mt-0.5 leading-snug">
            Se entregará aleatoriamente en cualquier fondo Premium sin limitarla a fondos específicos.
          </span>
        </div>
      </label>

      {premiumWallpapers.length > 0 ? (
        <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
          {/* Category Filter + Search */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="relative">
              <Filter className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedCategory}
                onChange={e => setSelectedCategory(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-8 pr-3 py-2.5 sm:py-1.5 text-sm sm:text-xs text-slate-200 outline-none focus:border-indigo-500"
              >
                <option value="all">
                  Todas las categorías ({premiumWallpapers.length})
                </option>
                {wallpaperCategories.map(([catName, count]) => (
                  <option key={catName} value={catName}>
                    {catName} ({count})
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar wallpaper o #ID..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-8 pr-3 py-2.5 sm:py-1.5 text-sm sm:text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Quick Selection Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={selectAllFiltered}
              disabled={filteredWallpapers.length === 0}
              className="flex-1 sm:flex-none px-2.5 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-[11px] font-semibold bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-200 border border-indigo-500/30 rounded-lg transition cursor-pointer disabled:opacity-40 text-center"
            >
              {selectedCategory === 'all' && !search.trim()
                ? `Seleccionar todos (${filteredWallpapers.length})`
                : `Seleccionar filtrados (${filteredWallpapers.length})`}
            </button>
            {selectedCategory !== 'all' || search.trim() ? (
              <button
                type="button"
                onClick={selectAllAvailable}
                className="flex-1 sm:flex-none px-2.5 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg transition cursor-pointer text-center"
              >
                Todos ({premiumWallpapers.length})
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onChange([])}
              className="flex-1 sm:flex-none px-2.5 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 rounded-lg transition cursor-pointer text-center"
            >
              Limpiar
            </button>
          </div>

          {/* Wallpapers Checklist */}
          <div className={`${compact ? 'max-h-44 sm:max-h-40' : 'max-h-52 sm:max-h-48'} overflow-y-auto space-y-1.5 pr-0.5`}>
            {filteredWallpapers.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-500 bg-slate-900/50 rounded-xl border border-slate-800/70">
                No hay wallpapers Premium que coincidan con ese filtro.
              </div>
            ) : (
              filteredWallpapers.map(w => {
                const isChecked = selectedIds.includes(w.cod_wallpaper);
                const thumbUrl = buildThumbUrl(w);
                return (
                  <label
                    key={w.cod_wallpaper}
                    className={`flex items-center justify-between gap-2 p-2.5 sm:p-2 min-h-[50px] sm:min-h-0 rounded-xl border text-xs cursor-pointer transition ${
                      isChecked
                        ? 'bg-indigo-950/35 border-indigo-500/50 text-white'
                        : 'bg-slate-900/60 border-slate-800/80 text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleId(w.cod_wallpaper)}
                        className="w-4 h-4 sm:w-3.5 sm:h-3.5 rounded border-slate-700 text-indigo-600 focus:ring-indigo-500 shrink-0"
                      />
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={w.nombre}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg object-cover border border-slate-800 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg bg-indigo-950/50 flex items-center justify-center text-indigo-400 font-bold text-[10px] shrink-0">
                          <Sparkles className="w-3.5 h-3.5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold block truncate">{w.nombre}</span>
                        <span className="text-[10px] text-slate-400 block truncate">
                          {w.categoria || 'Sin categoría'} · #{w.cod_wallpaper}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 max-w-[92px] sm:max-w-[140px]">
                      <span className="text-[10px] font-medium text-indigo-300 block truncate">
                        {w.servicio_actual_nombre || 'Libre'}
                      </span>
                      {w.cuentas_asociadas_count ? (
                        <span className="text-[10px] text-slate-400 font-mono tabular-nums block">
                          {w.cuentas_asociadas_count} cta(s)
                        </span>
                      ) : null}
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-amber-300/90 flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
          <span>No hay wallpapers Premium activos aún. Marca tus wallpapers como Premium para poder asociarlos aquí.</span>
        </p>
      )}
    </div>
  );
};

interface AccountDraftRow {
  localId: string;
  correo: string;
  password: string;
  pin: string;
  limite_entregas: number;
  notas: string;
  categoria_cuenta_id: number | '';
  customWallpapers: boolean;
  wallpaper_ids: number[];
  parseError?: string;
}

const createEmptyDraft = (defaultCategoryId: number | ''): AccountDraftRow => ({
  localId: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  correo: '',
  password: '',
  pin: '',
  limite_entregas: 1,
  notas: '',
  categoria_cuenta_id: defaultCategoryId,
  customWallpapers: false,
  wallpaper_ids: []
});

const SAMPLE_JSON_TEMPLATE = JSON.stringify(
  [
    {
      usuario: 'netflix.perfil1@correo.com',
      contrasena: 'Password2026!',
      pin: '1234',
      limite_entregas: 5,
      notas: 'Perfil #1 · No cambiar clave'
    },
    {
      usuario: 'netflix.perfil2@correo.com',
      contrasena: 'Password2026!',
      pin: '5678',
      limite_entregas: 3,
      notas: 'Perfil #2 · Válida por 30 días'
    },
    {
      usuario: 'netflix.perfil3@correo.com',
      contrasena: 'Password2026!',
      pin: '',
      limite_entregas: 2,
      notas: 'Perfil #3'
    },
    {
      usuario: 'netflix.perfil4@correo.com',
      contrasena: 'Password2026!',
      pin: '',
      limite_entregas: 4,
      notas: 'Perfil #4'
    }
  ],
  null,
  2
);

interface AccountBatchModalProps {
  initialMode?: 'manual' | 'json';
  categories: AccountCategory[];
  premiumWallpapers: PremiumWallpaperOption[];
  authHeaders: Record<string, string>;
  tgChatTitle?: string;
  onClose: () => void;
  onSuccess: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export const AccountBatchModal: React.FC<AccountBatchModalProps> = ({
  initialMode = 'manual',
  categories,
  premiumWallpapers,
  authHeaders,
  tgChatTitle,
  onClose,
  onSuccess,
  showToast
}) => {
  const defaultCatId = categories[0]?.id || '';
  const [mode, setMode] = useState<'manual' | 'json'>(initialMode);
  const [globalCategoryId, setGlobalCategoryId] = useState<number | ''>(defaultCatId);
  const [globalEstado, setGlobalEstado] = useState<'DISPONIBLE' | 'AGOTADA' | 'ENTREGADA'>('DISPONIBLE');
  const [globalWallpaperIds, setGlobalWallpaperIds] = useState<number[]>([]);
  const [assignmentStrategy, setAssignmentStrategy] = useState<AssignmentStrategy>('round_robin');
  const [syncTelegram, setSyncTelegram] = useState(true);

  // Manual multi-account rows
  const [manualRows, setManualRows] = useState<AccountDraftRow[]>([createEmptyDraft(defaultCatId)]);

  // JSON import state
  const [jsonInput, setJsonInput] = useState('');
  const [jsonProcessedRows, setJsonProcessedRows] = useState<AccountDraftRow[]>([]);
  const [jsonParseErrors, setJsonParseErrors] = useState<string[]>([]);
  const [jsonHasProcessed, setJsonHasProcessed] = useState(false);
  const [expandedRowWallpaperId, setExpandedRowWallpaperId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Quick lookup & category grouping of premium wallpapers
  const wallpaperById = useMemo(() => {
    const map = new Map<number, PremiumWallpaperOption>();
    for (const w of premiumWallpapers) {
      map.set(w.cod_wallpaper, w);
    }
    return map;
  }, [premiumWallpapers]);

  const wallpapersGroupedByCat = useMemo(() => {
    const groups = new Map<string, PremiumWallpaperOption[]>();
    for (const w of premiumWallpapers) {
      const cat = (w.categoria || 'Sin categoría').trim() || 'Sin categoría';
      const arr = groups.get(cat) || [];
      arr.push(w);
      groups.set(cat, arr);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [premiumWallpapers]);

  // Compute the exact effective wallpaper IDs for a given row and position
  const getEffectiveWallpaperIds = (row: AccountDraftRow, rowIndex: number): number[] => {
    if (row.customWallpapers) {
      return row.wallpaper_ids;
    }
    if (assignmentStrategy === 'manual') {
      return [];
    }
    if (globalWallpaperIds.length === 0) {
      return [];
    }
    if (assignmentStrategy === 'share') {
      return globalWallpaperIds;
    }
    if (assignmentStrategy === 'round_robin') {
      return [globalWallpaperIds[rowIndex % globalWallpaperIds.length]];
    }
    // one_to_one: assign in order up to the number of selected wallpapers; remaining stay unassigned/General
    if (assignmentStrategy === 'one_to_one') {
      return rowIndex < globalWallpaperIds.length ? [globalWallpaperIds[rowIndex]] : [];
    }
    return [];
  };

  // Helpers for manual rows
  const updateManualRow = (localId: string, patch: Partial<AccountDraftRow>) => {
    setManualRows(prev => prev.map(row => (row.localId === localId ? { ...row, ...patch } : row)));
  };

  const addManualRow = () => {
    setManualRows(prev => [...prev, createEmptyDraft(globalCategoryId)]);
  };

  const duplicateManualRow = (row: AccountDraftRow) => {
    setManualRows(prev => [
      ...prev,
      {
        ...row,
        localId: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        wallpaper_ids: [...row.wallpaper_ids]
      }
    ]);
  };

  const removeManualRow = (localId: string) => {
    setManualRows(prev => (prev.length > 1 ? prev.filter(r => r.localId !== localId) : prev));
  };

  // Helpers for JSON processed rows
  const updateJsonRow = (localId: string, patch: Partial<AccountDraftRow>) => {
    setJsonProcessedRows(prev => prev.map(row => (row.localId === localId ? { ...row, ...patch } : row)));
  };

  const removeJsonRow = (localId: string) => {
    setJsonProcessedRows(prev => prev.filter(r => r.localId !== localId));
  };

  const resetAllCustomOverrides = () => {
    if (mode === 'json') {
      setJsonProcessedRows(prev => prev.map(r => ({ ...r, customWallpapers: false, wallpaper_ids: [] })));
    } else {
      setManualRows(prev => prev.map(r => ({ ...r, customWallpapers: false, wallpaper_ids: [] })));
    }
    setExpandedRowWallpaperId(null);
  };

  const handleLoadJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setJsonInput(content);
      setJsonHasProcessed(false);
      processJsonText(content);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const processJsonText = (rawText: string) => {
    setSubmitError('');
    const trimmed = rawText.trim();
    if (!trimmed) {
      setJsonParseErrors(['Pega un JSON válido con el arreglo de cuentas antes de procesar.']);
      setJsonProcessedRows([]);
      setJsonHasProcessed(true);
      return;
    }

    let parsed: any;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err: any) {
      setJsonParseErrors([`JSON inválido: ${err?.message || 'revisa comas, llaves y comillas.'}`]);
      setJsonProcessedRows([]);
      setJsonHasProcessed(true);
      return;
    }

    let rawList: any[] = [];
    if (Array.isArray(parsed)) {
      rawList = parsed;
    } else if (parsed && Array.isArray(parsed.cuentas)) {
      rawList = parsed.cuentas;
    } else if (parsed && Array.isArray(parsed.accounts)) {
      rawList = parsed.accounts;
    } else if (parsed && typeof parsed === 'object') {
      rawList = [parsed];
    }

    if (rawList.length === 0) {
      setJsonParseErrors(['El JSON no contiene cuentas para procesar.']);
      setJsonProcessedRows([]);
      setJsonHasProcessed(true);
      return;
    }

    const catByName = new Map<string, number>(categories.map(c => [c.nombre.trim().toLowerCase(), c.id]));
    const nextRows: AccountDraftRow[] = [];
    const errors: string[] = [];

    rawList.forEach((item, idx) => {
      if (!item || typeof item !== 'object') {
        errors.push(`Elemento #${idx + 1}: debe ser un objeto JSON.`);
        return;
      }
      const correo = String(item.usuario ?? item.correo ?? item.email ?? '').trim();
      const password = String(
        item.contrasena ?? item.contraseña ?? item.password ?? item.clave ?? ''
      ).trim();
      const pin = String(item.pin ?? '').trim();
      const notas = String(item.notas ?? item.nota ?? '').trim();
      const rawLimit = item.limite_entregas ?? item.limite ?? item.cupo ?? 1;
      const parsedLimit = parseInt(String(rawLimit), 10);
      const limite_entregas = Number.isInteger(parsedLimit) && parsedLimit >= 1 ? Math.min(10000, parsedLimit) : 1;

      let resolvedCatId: number | '' = globalCategoryId;
      if (item.categoria_cuenta_id && categories.some(c => c.id === Number(item.categoria_cuenta_id))) {
        resolvedCatId = Number(item.categoria_cuenta_id);
      } else if (typeof item.categoria === 'string' && item.categoria.trim()) {
        const matched = catByName.get(item.categoria.trim().toLowerCase());
        if (matched) resolvedCatId = matched;
      }

      // Optional wallpaper_id / wallpaper_ids right inside JSON
      const explicitWallIds: number[] = [];
      if (Array.isArray(item.wallpaper_ids)) {
        for (const wid of item.wallpaper_ids) {
          const parsedWid = parseInt(String(wid), 10);
          if (Number.isInteger(parsedWid) && wallpaperById.has(parsedWid) && !explicitWallIds.includes(parsedWid)) {
            explicitWallIds.push(parsedWid);
          }
        }
      } else if (item.wallpaper_id !== undefined && item.wallpaper_id !== null && item.wallpaper_id !== '') {
        const parsedWid = parseInt(String(item.wallpaper_id), 10);
        if (Number.isInteger(parsedWid) && wallpaperById.has(parsedWid)) {
          explicitWallIds.push(parsedWid);
        }
      }

      if (!correo || !password) {
        errors.push(
          `Fila #${idx + 1}: ${!correo ? 'falta "usuario" / "correo"' : ''}${!correo && !password ? ' y ' : ''}${!password ? 'falta "contrasena" / "password"' : ''}.`
        );
        return;
      }

      nextRows.push({
        localId: `json_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        correo,
        password,
        pin,
        limite_entregas,
        notas,
        categoria_cuenta_id: resolvedCatId,
        customWallpapers: explicitWallIds.length > 0,
        wallpaper_ids: explicitWallIds
      });
    });

    setJsonProcessedRows(nextRows);
    setJsonParseErrors(errors);
    setJsonHasProcessed(true);

    if (nextRows.length > 0) {
      showToast(
        `${nextRows.length} cuenta(s) procesadas. Ahora define abajo qué wallpaper queda con cada cuenta${errors.length > 0 ? ` (${errors.length} omitidas)` : ''}.`
      );
    }
  };

  const activeRows = mode === 'manual' ? manualRows : jsonProcessedRows;
  const hasCustomOverrides = activeRows.some(r => r.customWallpapers);

  // Build live assignment summary grouped by wallpaper so the user can see 100% who gets what
  const assignmentSummary = useMemo(() => {
    const byWallpaper = new Map<number, Array<{ idx: number; correo: string; pin: string }>>();
    const unassigned: Array<{ idx: number; correo: string; pin: string }> = [];

    activeRows.forEach((row, idx) => {
      const label = row.correo.trim() || `Cuenta #${idx + 1}`;
      const effIds = getEffectiveWallpaperIds(row, idx);
      if (effIds.length === 0) {
        unassigned.push({ idx: idx + 1, correo: label, pin: row.pin.trim() });
      } else {
        for (const wid of effIds) {
          const list = byWallpaper.get(wid) || [];
          list.push({ idx: idx + 1, correo: label, pin: row.pin.trim() });
          byWallpaper.set(wid, list);
        }
      }
    });

    const wallpaperGroups = Array.from(byWallpaper.entries()).map(([wid, accounts]) => ({
      wallpaper: wallpaperById.get(wid),
      wid,
      accounts
    }));

    return { wallpaperGroups, unassigned };
  }, [activeRows, globalWallpaperIds, assignmentStrategy, wallpaperById]);

  const handleSubmitBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!globalCategoryId) {
      setSubmitError('Selecciona una categoría de cuenta / servicio.');
      return;
    }

    if (mode === 'json' && (!jsonHasProcessed || jsonProcessedRows.length === 0)) {
      setSubmitError('Primero pega tu JSON y presiona "Procesar JSON" para validar las cuentas.');
      return;
    }

    const indexedValid = activeRows
      .map((row, idx) => ({ row, idx }))
      .filter(({ row }) => row.correo.trim() && row.password.trim());

    if (indexedValid.length === 0) {
      setSubmitError('Debes completar al menos una cuenta con usuario/correo y contraseña.');
      return;
    }

    if (indexedValid.length > 100) {
      setSubmitError('Máximo 100 cuentas por lote.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        categoria_cuenta_id: Number(globalCategoryId),
        estado: globalEstado,
        default_wallpaper_ids: [],
        sync_telegram: syncTelegram,
        accounts: indexedValid.map(({ row, idx }) => ({
          categoria_cuenta_id: row.categoria_cuenta_id ? Number(row.categoria_cuenta_id) : Number(globalCategoryId),
          correo: row.correo.trim(),
          password: row.password.trim(),
          pin: row.pin.trim(),
          limite_entregas: Math.max(1, Number(row.limite_entregas) || 1),
          notas: row.notas.trim(),
          // Always send the exact computed wallpaper_ids per account so UI preview === DB state
          wallpaper_ids: getEffectiveWallpaperIds(row, idx)
        }))
      };

      const res = await fetch('/api/admin/accounts/bulk', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.codigo === 0) {
        const tgCount = data.data?.telegramPublished || 0;
        const createdCount = data.data?.createdCount || indexedValid.length;
        showToast(
          `¡${createdCount} cuenta(s) registradas y asociadas exactamente como se configuró!${tgCount > 0 ? ` (${tgCount} publicadas en Telegram)` : ''}`
        );
        onSuccess();
        onClose();
      } else {
        setSubmitError(data.mensaje || 'No se pudieron registrar las cuentas.');
        showToast(data.mensaje || 'Error al registrar cuentas.', 'error');
      }
    } catch (err: any) {
      setSubmitError('Error de comunicación con el servidor: ' + (err?.message || ''));
      showToast('Error de comunicación con el servidor.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Reusable per-row assignment strip (used in both JSON Preview and Manual rows)
  const renderRowAssignmentBar = (
    row: AccountDraftRow,
    idx: number,
    onUpdate: (patch: Partial<AccountDraftRow>) => void
  ) => {
    const effIds = getEffectiveWallpaperIds(row, idx);
    const singleSelectValue = effIds.length === 1 ? String(effIds[0]) : effIds.length === 0 ? '' : '__multi__';
    const isExpanded = expandedRowWallpaperId === row.localId;

    return (
      <div className="pt-2 border-t border-slate-800/80 space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          {/* Exact assigned wallpaper(s) display */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
            <span className="text-[10px] font-semibold text-slate-400 shrink-0 flex items-center gap-1">
              <ArrowRight className="w-3 h-3 text-indigo-400" />
              <span>Queda con:</span>
            </span>

            {effIds.length === 0 ? (
              <span className="text-[11px] text-amber-300/90">
                Sin wallpaper específico (General para cualquier Premium)
              </span>
            ) : (
              effIds.map(wid => {
                const w = wallpaperById.get(wid);
                const thumb = w ? buildThumbUrl(w) : null;
                return (
                  <span
                    key={wid}
                    className="inline-flex items-center gap-1.5 pl-1 pr-1.5 py-0.5 bg-indigo-950/60 border border-indigo-500/35 rounded-lg text-[11px] text-indigo-100 max-w-full"
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={w?.nombre || `#${wid}`}
                        referrerPolicy="no-referrer"
                        className="w-4 h-4 rounded object-cover shrink-0"
                      />
                    ) : null}
                    <span className="font-mono text-[10px] text-indigo-300 shrink-0">#{wid}</span>
                    <span className="font-medium truncate max-w-[140px]">
                      {w?.nombre || `Wallpaper #${wid}`}
                    </span>
                    {w?.categoria && (
                      <span className="text-[10px] text-slate-400 hidden md:inline shrink-0">
                        · {w.categoria}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const next = effIds.filter(id => id !== wid);
                        onUpdate({ customWallpapers: true, wallpaper_ids: next });
                      }}
                      className="text-slate-400 hover:text-rose-300 transition cursor-pointer p-1 -mr-0.5"
                      title="Quitar este wallpaper de esta cuenta"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              })
            )}

            {row.customWallpapers && (
              <span className="text-[10px] text-emerald-400 font-medium shrink-0">
                (Manual)
              </span>
            )}
          </div>

          {/* Direct quick controls: 1-click single dropdown + multi-picker button */}
          <div className="flex items-center gap-2 sm:gap-1.5 w-full sm:w-auto shrink-0">
            {premiumWallpapers.length > 0 && (
              <select
                value={singleSelectValue}
                onChange={e => {
                  const val = e.target.value;
                  if (val === '__multi__') {
                    setExpandedRowWallpaperId(row.localId);
                    return;
                  }
                  if (!val) {
                    onUpdate({ customWallpapers: true, wallpaper_ids: [] });
                  } else {
                    onUpdate({ customWallpapers: true, wallpaper_ids: [Number(val)] });
                  }
                }}
                aria-label={`Asignar wallpaper a cuenta #${idx + 1}`}
                className="flex-1 min-w-0 sm:flex-none bg-slate-950 border border-slate-700/90 hover:border-indigo-500/60 rounded-lg px-2.5 py-2 sm:px-2 sm:py-1 min-h-[40px] sm:min-h-0 text-xs sm:text-[11px] text-slate-200 outline-none focus:border-indigo-500 sm:max-w-[185px]"
              >
                <option value="">General (sin fijo)</option>
                {effIds.length > 1 && (
                  <option value="__multi__">Varios ({effIds.length} wallpapers)</option>
                )}
                {wallpapersGroupedByCat.map(([catName, list]) => (
                  <optgroup key={catName} label={catName}>
                    {list.map(w => (
                      <option key={w.cod_wallpaper} value={String(w.cod_wallpaper)}>
                        #{w.cod_wallpaper} · {w.nombre}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => {
                const nextOpen = isExpanded ? null : row.localId;
                setExpandedRowWallpaperId(nextOpen);
                if (nextOpen && !row.customWallpapers) {
                  onUpdate({
                    customWallpapers: true,
                    wallpaper_ids: [...effIds]
                  });
                }
              }}
              className={`px-3 py-2 sm:px-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded-lg text-xs sm:text-[11px] font-semibold border transition cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 shrink-0 ${
                isExpanded
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
              }`}
              title="Elegir varios wallpapers o filtrar por categoría para esta cuenta"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
              <span>{isExpanded ? 'Cerrar' : 'Varios'}</span>
            </button>
          </div>
        </div>

        {/* Expanded multi-wallpaper picker for this individual account */}
        {isExpanded && (
          <div className="pt-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-300 font-semibold">
                Selección múltiple para #{idx + 1} ({row.correo || 'Cuenta nueva'})
              </span>
              {row.customWallpapers && assignmentStrategy !== 'manual' && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdate({ customWallpapers: false, wallpaper_ids: [] });
                    setExpandedRowWallpaperId(null);
                  }}
                  className="text-indigo-300 hover:text-white underline cursor-pointer"
                >
                  Volver al reparto automático
                </button>
              )}
            </div>
            <PremiumWallpaperPicker
              premiumWallpapers={premiumWallpapers}
              selectedIds={effIds}
              onChange={ids => onUpdate({ customWallpapers: true, wallpaper_ids: ids })}
              compact
              label={`Wallpapers Premium para Cuenta #${idx + 1}`}
            />
          </div>
        )}
      </div>
    );
  };

  const validCount = activeRows.filter(r => r.correo.trim() && r.password.trim()).length;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-sm">
      <div className="w-full max-w-4xl bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[95dvh] sm:max-h-[94vh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-2.5 bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-indigo-500/15 border border-indigo-500/30 rounded-xl text-indigo-400 shrink-0">
              <Gift className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-white text-sm sm:text-base truncate">
                Registrar Cuentas Streaming
              </h3>
              <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                Agrega varias cuentas, elige cómo repartir los wallpapers y verifica exactamente cuál queda con cuál
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-slate-800 transition shrink-0 cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-3.5 sm:px-6 pt-2.5 pb-2 bg-slate-950/30 border-b border-slate-800/80 shrink-0">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('manual');
                setSubmitError('');
              }}
              className={`py-2.5 sm:py-2 px-2 sm:px-3 min-h-[42px] sm:min-h-0 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 sm:gap-2 transition cursor-pointer ${
                mode === 'manual'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden truncate">Manual ({manualRows.length})</span>
              <span className="hidden sm:inline whitespace-nowrap">Registro Manual ({manualRows.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('json');
                setSubmitError('');
              }}
              className={`py-2.5 sm:py-2 px-2 sm:px-3 min-h-[42px] sm:min-h-0 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 sm:gap-2 transition cursor-pointer ${
                mode === 'json'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileJson className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden truncate">
                JSON{jsonProcessedRows.length > 0 ? ` (${jsonProcessedRows.length})` : ''}
              </span>
              <span className="hidden sm:inline whitespace-nowrap">
                Importar por JSON{jsonProcessedRows.length > 0 ? ` (${jsonProcessedRows.length} listas)` : ''}
              </span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmitBatch} className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-6 space-y-4 sm:space-y-5">
          {/* Global Settings Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Categoría de Cuenta / Servicio (por defecto) <span className="text-rose-400">*</span>
              </label>
              <select
                value={globalCategoryId}
                onChange={e => setGlobalCategoryId(e.target.value ? Number(e.target.value) : '')}
                required
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 sm:py-2 text-sm sm:text-xs text-white outline-none focus:border-indigo-500"
              >
                <option value="">-- Seleccionar Servicio (Netflix, Disney+, Spotify...) --</option>
                {categories.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Estado Inicial
              </label>
              <select
                value={globalEstado}
                onChange={e => setGlobalEstado(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 sm:py-2 text-sm sm:text-xs text-white outline-none focus:border-indigo-500"
              >
                <option value="DISPONIBLE">DISPONIBLE (Activas)</option>
                <option value="AGOTADA">AGOTADA</option>
                <option value="ENTREGADA">ENTREGADA</option>
              </select>
            </div>
          </div>

          {/* ================================================================== */}
          {/* MODE 1: MANUAL MULTI-ACCOUNT BUILDER */}
          {/* ================================================================== */}
          {mode === 'manual' && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <h4 className="text-xs font-bold text-white">
                    Cuentas a registrar ({manualRows.length})
                  </h4>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    En cada fila verás exactamente con qué wallpaper quedará asociada y podrás cambiarlo individualmente.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addManualRow}
                  className="w-full sm:w-auto px-3 py-2.5 sm:py-1.5 min-h-[42px] sm:min-h-0 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-200 border border-indigo-500/30 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  <span>Agregar otra cuenta</span>
                </button>
              </div>

              <div className="space-y-3">
                {manualRows.map((row, index) => (
                  <div
                    key={row.localId}
                    className="p-3 sm:p-3.5 bg-slate-950/80 border border-slate-800 rounded-2xl space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                      <span className="text-xs font-bold text-indigo-300 font-mono tabular-nums">
                        Cuenta #{index + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {categories.length > 1 && (
                          <select
                            value={row.categoria_cuenta_id || globalCategoryId}
                            onChange={e =>
                              updateManualRow(row.localId, {
                                categoria_cuenta_id: e.target.value ? Number(e.target.value) : ''
                              })
                            }
                            className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 sm:py-1 text-xs sm:text-[11px] text-slate-300 outline-none focus:border-indigo-500 max-w-[140px] sm:max-w-none"
                            title="Servicio para esta cuenta"
                          >
                            {categories.map(c => (
                              <option key={c.id} value={c.id}>
                                {c.nombre}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => duplicateManualRow(row)}
                          className="min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 p-1.5 flex items-center justify-center text-slate-400 hover:text-indigo-300 hover:bg-slate-800 rounded-lg transition cursor-pointer"
                          title="Duplicar fila"
                        >
                          <Copy className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        </button>
                        {manualRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeManualRow(row.localId)}
                            className="min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 p-1.5 flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 rounded-lg transition cursor-pointer"
                            title="Quitar cuenta"
                          >
                            <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Usuario / Correo <span className="text-rose-400">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="cuenta@servicio.com"
                          value={row.correo}
                          onChange={e => updateManualRow(row.localId, { correo: e.target.value })}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 sm:py-2 text-sm sm:text-xs text-white font-mono outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Contraseña <span className="text-rose-400">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Password2026!"
                          value={row.password}
                          onChange={e => updateManualRow(row.localId, { password: e.target.value })}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 sm:py-2 text-sm sm:text-xs text-white font-mono outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          PIN (Opcional)
                        </label>
                        <input
                          type="text"
                          placeholder="Ej. 1234"
                          value={row.pin}
                          onChange={e => updateManualRow(row.localId, { pin: e.target.value })}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 sm:py-2 text-sm sm:text-xs text-white font-mono outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center justify-between">
                          <span>Límite entregas</span>
                          <span className="text-[10px] text-indigo-300 font-mono tabular-nums">{row.limite_entregas} cupo(s)</span>
                        </label>
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-1">
                          <input
                            type="number"
                            min={1}
                            max={10000}
                            value={row.limite_entregas}
                            onChange={e =>
                              updateManualRow(row.localId, {
                                limite_entregas: Math.max(1, parseInt(e.target.value || '1', 10))
                              })
                            }
                            className="w-20 sm:w-16 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-2 sm:px-2 text-sm sm:text-xs text-white font-mono outline-none focus:border-indigo-500 tabular-nums"
                          />
                          {[1, 3, 5, 10].map(n => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => updateManualRow(row.localId, { limite_entregas: n })}
                              className={`min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 px-2.5 sm:px-1.5 py-1.5 rounded-lg text-xs sm:text-[10px] font-semibold transition cursor-pointer ${
                                row.limite_entregas === n
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                              }`}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Notas / Instrucciones (Opcional)
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Perfil #2, no cambiar clave..."
                        value={row.notas}
                        onChange={e => updateManualRow(row.localId, { notas: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 sm:py-2 text-sm sm:text-xs text-white outline-none focus:border-indigo-500"
                      />
                    </div>

                    {renderRowAssignmentBar(row, index, patch => updateManualRow(row.localId, patch))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================================================================== */}
          {/* MODE 2: JSON BATCH PROCESSOR */}
          {/* ================================================================== */}
          {mode === 'json' && (
            <div className="space-y-4">
              <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-2xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <FileJson className="w-4 h-4 text-indigo-400" />
                      <span>1. Pega o carga tu JSON de Cuentas Streaming</span>
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Campos: <code className="text-slate-200">usuario</code>/<code className="text-slate-200">correo</code>,{' '}
                      <code className="text-slate-200">contrasena</code>/<code className="text-slate-200">password</code>,{' '}
                      <code className="text-slate-200">pin</code> (opcional),{' '}
                      <code className="text-slate-200">limite_entregas</code>,{' '}
                      <code className="text-slate-200">notas</code> y opcionalmente{' '}
                      <code className="text-slate-200">wallpaper_id</code>.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setJsonInput(SAMPLE_JSON_TEMPLATE);
                        setJsonHasProcessed(false);
                      }}
                      className="px-2.5 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg text-[11px] font-semibold transition cursor-pointer text-center"
                    >
                      Plantilla (4)
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleLoadJsonFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-2.5 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 shrink-0" />
                      <span>Cargar .json</span>
                    </button>
                  </div>
                </div>

                <textarea
                  rows={6}
                  value={jsonInput}
                  onChange={e => {
                    setJsonInput(e.target.value);
                    if (jsonHasProcessed) setJsonHasProcessed(false);
                  }}
                  placeholder={SAMPLE_JSON_TEMPLATE}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs text-emerald-300 font-mono placeholder-slate-600 outline-none focus:border-indigo-500 resize-y"
                />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <span className="text-[11px] text-slate-400 leading-snug">
                    Presiona <strong className="text-white">Procesar JSON</strong> para revisar cada cuenta y elegir qué wallpaper queda con cuál.
                  </span>
                  <button
                    type="button"
                    onClick={() => processJsonText(jsonInput)}
                    className="w-full sm:w-auto px-4 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    <span>Procesar JSON</span>
                  </button>
                </div>

                {jsonParseErrors.length > 0 && (
                  <div className="p-3 bg-rose-950/50 border border-rose-500/40 rounded-xl text-xs text-rose-200 space-y-1">
                    <div className="font-semibold flex items-center gap-1.5 text-rose-100">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      <span>Observaciones al procesar ({jsonParseErrors.length}):</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                      {jsonParseErrors.map((err, idx) => (
                        <li key={idx}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Processed Accounts List with Explicit Per-Row Wallpaper Mapping */}
              {jsonProcessedRows.length > 0 && (
                <div className="p-3 sm:p-3.5 bg-slate-950/70 border border-emerald-500/30 rounded-2xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-start sm:items-center gap-2 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
                      <span>
                        2. Cuentas procesadas ({jsonProcessedRows.length}) — asigna o cambia el wallpaper de cada una
                      </span>
                    </div>
                    {hasCustomOverrides && assignmentStrategy !== 'manual' && (
                      <button
                        type="button"
                        onClick={resetAllCustomOverrides}
                        className="text-[11px] text-indigo-300 hover:text-white underline cursor-pointer py-1"
                      >
                        Restablecer reparto automático
                      </button>
                    )}
                  </div>

                  <div className="max-h-96 sm:max-h-80 overflow-y-auto space-y-2.5 pr-0.5">
                    {jsonProcessedRows.map((row, idx) => (
                      <div
                        key={row.localId}
                        className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-2"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <div className="min-w-0 flex-1 space-y-1 sm:space-y-0 sm:flex sm:items-center sm:gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono text-[11px] font-bold text-indigo-300 shrink-0 tabular-nums">
                                #{idx + 1}
                              </span>
                              <span className="font-mono font-semibold text-white truncate">{row.correo}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-6 sm:pl-0 text-[11px] sm:text-xs">
                              <span className="text-slate-600 hidden sm:inline">·</span>
                              <span className="font-mono text-slate-300 break-all sm:truncate">{row.password}</span>
                              {row.pin && (
                                <>
                                  <span className="text-slate-600">·</span>
                                  <span className="font-mono text-sky-300 text-[11px] shrink-0">PIN {row.pin}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-6 sm:pl-0">
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                              <Users className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                              <span className="sm:hidden">Cupos:</span>
                              <input
                                type="number"
                                min={1}
                                max={10000}
                                value={row.limite_entregas}
                                onChange={e =>
                                  updateJsonRow(row.localId, {
                                    limite_entregas: Math.max(1, parseInt(e.target.value || '1', 10))
                                  })
                                }
                                className="w-16 sm:w-14 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 sm:px-1.5 sm:py-0.5 text-xs sm:text-[11px] text-white font-mono text-center tabular-nums"
                                title="Límite de entregas"
                              />
                            </div>

                            <button
                              type="button"
                              onClick={() => removeJsonRow(row.localId)}
                              className="min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 p-1.5 sm:p-1 flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 rounded-lg transition cursor-pointer"
                              title="Eliminar de este lote"
                            >
                              <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            </button>
                          </div>
                        </div>

                        {row.notas && (
                          <p className="text-[11px] text-slate-400 line-clamp-2 sm:truncate">
                            Nota: {row.notas}
                          </p>
                        )}

                        {renderRowAssignmentBar(row, idx, patch => updateJsonRow(row.localId, patch))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================== */}
          {/* STEP 3: DISTRIBUTION STRATEGY + WALLPAPER PICKER */}
          {/* ================================================================== */}
          <div className="p-3 sm:p-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Shuffle className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span>¿Cómo repartir los wallpapers entre las {activeRows.length || 0} cuenta(s)?</span>
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  Elige una regla de reparto rápido (ej. si tienes 4 cuentas y 2 wallpapers) y luego ajusta cualquier cuenta arriba si lo necesitas.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setAssignmentStrategy('round_robin')}
                className={`p-3 sm:p-2.5 min-h-[56px] rounded-xl border text-left transition cursor-pointer ${
                  assignmentStrategy === 'round_robin'
                    ? 'bg-indigo-600/20 border-indigo-500 text-white'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className="text-xs font-semibold block">Repartir equitativo</span>
                <span className="text-[10px] text-slate-400 block mt-0.5 leading-snug">
                  4 cuentas y 2 fondos → #1→F1, #2→F2, #3→F1, #4→F2
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAssignmentStrategy('one_to_one')}
                className={`p-3 sm:p-2.5 min-h-[56px] rounded-xl border text-left transition cursor-pointer ${
                  assignmentStrategy === 'one_to_one'
                    ? 'bg-indigo-600/20 border-indigo-500 text-white'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className="text-xs font-semibold block">1 a 1 en orden</span>
                <span className="text-[10px] text-slate-400 block mt-0.5 leading-snug">
                  #1→F1, #2→F2; las restantes (#3, #4) quedan libres
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAssignmentStrategy('share')}
                className={`p-3 sm:p-2.5 min-h-[56px] rounded-xl border text-left transition cursor-pointer ${
                  assignmentStrategy === 'share'
                    ? 'bg-indigo-600/20 border-indigo-500 text-white'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className="text-xs font-semibold block">Compartir en todas</span>
                <span className="text-[10px] text-slate-400 block mt-0.5 leading-snug">
                  Todas las cuentas quedan vinculadas a todos los fondos marcados
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAssignmentStrategy('manual')}
                className={`p-3 sm:p-2.5 min-h-[56px] rounded-xl border text-left transition cursor-pointer ${
                  assignmentStrategy === 'manual'
                    ? 'bg-indigo-600/20 border-indigo-500 text-white'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className="text-xs font-semibold block">Solo manual por fila</span>
                <span className="text-[10px] text-slate-400 block mt-0.5 leading-snug">
                  Sin reparto masivo; eliges el fondo en cada cuenta arriba
                </span>
              </button>
            </div>

            {assignmentStrategy !== 'manual' && (
              <PremiumWallpaperPicker
                premiumWallpapers={premiumWallpapers}
                selectedIds={globalWallpaperIds}
                onChange={setGlobalWallpaperIds}
                label="Selecciona los Wallpapers Premium a repartir (filtrables por categoría)"
                helperText={
                  assignmentStrategy === 'round_robin'
                    ? 'Cada cuenta recibirá un wallpaper distinto en rotación según el orden de selección. Mira el mapa abajo para confirmar quién queda con cuál.'
                    : assignmentStrategy === 'one_to_one'
                    ? 'Las primeras cuentas reciben 1 wallpaper cada una en orden. Si sobran cuentas, quedarán sin wallpaper fijo (General) o puedes elegirles uno arriba.'
                    : 'Todas las cuentas de este lote (salvo las que personalices arriba) quedarán asociadas a todos los wallpapers seleccionados.'
                }
              />
            )}
          </div>

          {/* ================================================================== */}
          {/* LIVE ASSIGNMENT SUMMARY MATRIX (QUIÉN QUEDA CON CUÁL) */}
          {/* ================================================================== */}
          {activeRows.length > 0 && (
            <div className="p-4 bg-slate-950 border border-indigo-500/30 rounded-2xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-white">
                  Resumen de asignación: qué cuenta queda con qué wallpaper
                </h4>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {activeRows.length} cuenta(s) · {assignmentSummary.wallpaperGroups.length} wallpaper(s) asignado(s)
                </span>
              </div>

              <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl overflow-hidden bg-slate-900/60">
                {assignmentSummary.wallpaperGroups.map(group => {
                  const thumb = group.wallpaper ? buildThumbUrl(group.wallpaper) : null;
                  return (
                    <div
                      key={group.wid}
                      className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 sm:w-5/12">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={group.wallpaper?.nombre || `#${group.wid}`}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-lg object-cover border border-slate-800 shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-indigo-950/60 flex items-center justify-center text-indigo-400 shrink-0">
                            <Gift className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">
                            {group.wallpaper?.nombre || `Wallpaper #${group.wid}`}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            #{group.wid} · {group.wallpaper?.categoria || 'Sin categoría'} · {group.accounts.length} cuenta(s)
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 sm:w-7/12 sm:justify-end min-w-0">
                        {group.accounts.map(acc => (
                          <span
                            key={`${group.wid}_${acc.idx}`}
                            className="px-2 py-0.5 bg-slate-950 border border-slate-800 rounded-lg text-[11px] font-mono text-slate-200 truncate max-w-full sm:max-w-[220px]"
                          >
                            <span className="text-indigo-400 font-bold">#{acc.idx}</span> {acc.correo}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}

                {assignmentSummary.unassigned.length > 0 && (
                  <div className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs bg-amber-950/15">
                    <div className="min-w-0 sm:w-5/12">
                      <div className="font-semibold text-amber-300">
                        Sin wallpaper específico (General)
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {assignmentSummary.unassigned.length} cuenta(s) disponibles para cualquier fondo Premium (o asígnales uno arriba)
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 sm:w-7/12 sm:justify-end min-w-0">
                      {assignmentSummary.unassigned.map(acc => (
                        <span
                          key={`un_${acc.idx}`}
                          className="px-2 py-0.5 bg-slate-950 border border-amber-500/30 rounded-lg text-[11px] font-mono text-amber-200 truncate max-w-full sm:max-w-[220px]"
                        >
                          <span className="text-amber-400 font-bold">#{acc.idx}</span> {acc.correo}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Telegram Sync Toggle */}
          <label className="flex items-start gap-2.5 p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={syncTelegram}
              onChange={e => setSyncTelegram(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-slate-700 text-indigo-600 focus:ring-0 shrink-0"
            />
            <div className="text-xs min-w-0">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span>Publicar también en el Supergrupo de Telegram (si está configurado)</span>
              </span>
              <span className="text-[11px] text-slate-300 block mt-0.5 leading-relaxed">
                Publicará cada cuenta en el tema correspondiente de {tgChatTitle || 'tu Supergrupo'}. Si Telegram no está configurado, igual se guardarán en la base de datos.
              </span>
            </div>
          </label>

          {submitError && (
            <div className="p-3 bg-rose-950/50 border border-rose-500/40 rounded-xl text-xs text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="leading-relaxed min-w-0">
                <strong className="block text-rose-100 font-semibold mb-0.5">Error al procesar el lote:</strong>
                <span className="break-words">{submitError}</span>
              </div>
            </div>
          )}
          </div>

          {/* Pinned Footer Actions */}
          <div className="px-3.5 sm:px-6 py-3 sm:py-4 border-t border-slate-800 bg-slate-950/95 backdrop-blur-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4">
            <span className="text-[11px] text-slate-400 tabular-nums text-center sm:text-left">
              Listas:{' '}
              <strong className="text-white font-mono">{validCount}</strong> cuenta(s) ·{' '}
              <strong className="text-indigo-300 font-mono">
                {assignmentSummary.wallpaperGroups.length === 0
                  ? 'General'
                  : `${assignmentSummary.wallpaperGroups.length} wallpaper(s)`}
              </strong>
            </span>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium cursor-pointer flex items-center justify-center"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || (mode === 'json' && jsonProcessedRows.length === 0)}
                className="px-4 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 sm:gap-2 shadow-sm shadow-indigo-600/20 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" /> : <Check className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">
                  {saving ? 'Guardando...' : `Guardar (${validCount})`}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
