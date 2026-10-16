import React, { useState, useEffect } from 'react';
import {
  FileCode,
  Plus,
  Search,
  Filter,
  Copy,
  Check,
  Trash2,
  Edit3,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  X,
  Sparkles,
  Shield,
  Layers,
  Smartphone,
  ChevronRight,
  Clock,
  Save,
  Radio,
  Download,
  Upload,
  Globe,
  Sliders,
  Eye,
  Server,
  Zap,
  Key,
  EyeOff,
  Settings,
  Code,
  Tag,
  CheckCircle,
  HelpCircle,
  Activity,
  ArrowRight,
  Repeat,
  MessageSquare,
  Send,
  Inbox,
  FileUp,
  CheckCheck,
  MessageCircle
} from 'lucide-react';
import { CampoEditable } from '../types/dto';

export interface OperadorMovil {
  id: number;
  nombre: string;
  color?: string;
  icono?: string;
  pais?: string;
  pais_codigo?: string;
  bandera?: string;
  activo: number;
  orden: number;
  total_configs?: number;
  creado_en?: string;
}

export interface TipoConfiguracion {
  id: number;
  codigo: string;
  nombre: string;
  descripcion?: string;
  campos_editables: string | CampoEditable[];
  activo: number;
  total_configs?: number;
  creado_en?: string;
}

export interface WallpaperAsocItem {
  wallpaper_id: number;
  horas_duracion: number;
  nombre?: string;
  url_imagen?: string;
}

export interface ConfiguracionDark {
  id: number;
  nombre: string;
  tipo_id: number;
  tipo_codigo?: string;
  tipo_nombre?: string;
  operador_id: number | null;
  operador_nombre?: string;
  operador_color?: string;
  operador_icono?: string;
  operador_pais?: string;
  operador_bandera?: string;
  operador_pais_codigo?: string;
  config_json: string;
  notas?: string;
  activo: number;
  es_manual?: number;
  tiempo_espera_horas?: number;
  limite_entregas: number;
  total_entregas: number;
  creado_por?: string;
  creado_en?: string;
  actualizado_en?: string;
  campos_editables?: string | CampoEditable[];
  wallpapers_vinculados?: WallpaperAsocItem[];
}

export interface SolicitudManual {
  id: number;
  device_id: string;
  usuario_nombre: string;
  contacto?: string;
  configuracion_id?: number | null;
  configuracion_nombre?: string;
  tiempo_espera_horas?: number;
  wallpaper_id?: number | null;
  wallpaper_nombre?: string;
  wallpaper_url_imagen?: string;
  operador_id?: number | null;
  operador_nombre?: string;
  operador_bandera?: string;
  operador_pais?: string;
  pais?: string;
  bandera?: string;
  detalles_usuario?: string;
  telegram_topic_id?: number | null;
  telegram_chat_id?: string | null;
  estado: 'pendiente' | 'en_proceso' | 'entregado' | 'completado' | 'cancelado';
  archivo_resultado?: string;
  archivo_nombre?: string;
  notas_admin?: string;
  entregado_en?: string;
  descargado_en?: string;
  creado_en: string;
  actualizado_en?: string;
  total_mensajes?: number;
}

export interface MensajeSolicitud {
  id: number;
  solicitud_id: number;
  remitente: 'usuario' | 'admin';
  mensaje: string;
  telegram_message_id?: number;
  creado_en: string;
}

export interface TelegramManualSettings {
  token: string;
  hasToken: boolean;
  chatId: string;
  enabled: boolean;
}

export interface DetectedParamItem {
  value: string;
  type: 'uuid' | 'ip' | 'domain' | 'user' | 'password' | 'port' | 'payload';
  typeLabel: string;
  locations: string[];
  count: number;
  configs: Array<{
    id: number;
    nombre: string;
    tipo_codigo: string;
    tipo_nombre: string;
    operador_nombre: string;
    operador_bandera: string;
    operador_pais: string;
  }>;
}

export interface GlobalParamsData {
  totalConfigs: number;
  summary: {
    totalUuids: number;
    totalIps: number;
    totalDomains: number;
    totalCredentials: number;
    totalPayloads: number;
  };
  uuids: DetectedParamItem[];
  ips: DetectedParamItem[];
  domains: DetectedParamItem[];
  credentials: DetectedParamItem[];
  payloads: DetectedParamItem[];
  ports: DetectedParamItem[];
  allItems: DetectedParamItem[];
}

export interface PremiumWallpaper {
  id: number;
  nombre: string;
  categoria: string;
  url_imagen: string;
  es_premium: number;
  activo: number;
}

export interface HistorialEntregaDark {
  id: number;
  configuracion_id: number;
  configuracion_nombre: string;
  wallpaper_id: number;
  wallpaper_nombre: string;
  operador_nombre: string;
  horas_duracion: number;
  expira_en: number;
  device_id: string;
  ip_hash: string;
  estado: string;
  detalles?: string;
  creado_en: string;
}

export interface DarkTunnelHealth {
  ok: boolean;
  latencyMs: number;
  apiUrl: string;
  configured: boolean;
  error?: string;
}

interface FilesTabProps {
  token: string | null;
  onNavigateToConfig?: () => void;
}

export const FilesTab: React.FC<FilesTabProps> = ({ token, onNavigateToConfig }) => {
  // Navigation & Sub-tabs
  const [subTab, setSubTab] = useState<'configs' | 'operators' | 'types' | 'global_replace' | 'manual_requests' | 'history' | 'vps_settings'>('configs');

  // Country filtering for Mobile Operators
  const [operatorCountryFilter, setOperatorCountryFilter] = useState<string>('all');

  // Country Presets for quick selection & flags
  const COUNTRY_PRESETS = [
    { nombre: 'Colombia', codigo: 'CO', bandera: '🇨🇴' },
    { nombre: 'México', codigo: 'MX', bandera: '🇲🇽' },
    { nombre: 'Argentina', codigo: 'AR', bandera: '🇦🇷' },
    { nombre: 'Chile', codigo: 'CL', bandera: '🇨🇱' },
    { nombre: 'Perú', codigo: 'PE', bandera: '🇵🇪' },
    { nombre: 'Ecuador', codigo: 'EC', bandera: '🇪🇨' },
    { nombre: 'Estados Unidos', codigo: 'US', bandera: '🇺🇸' },
    { nombre: 'Brasil', codigo: 'BR', bandera: '🇧🇷' },
    { nombre: 'España', codigo: 'ES', bandera: '🇪🇸' },
    { nombre: 'Guatemala', codigo: 'GT', bandera: '🇬🇹' },
    { nombre: 'Honduras', codigo: 'HN', bandera: '🇭🇳' },
    { nombre: 'El Salvador', codigo: 'SV', bandera: '🇸🇻' },
    { nombre: 'Costa Rica', codigo: 'CR', bandera: '🇨🇷' },
    { nombre: 'Panamá', codigo: 'PA', bandera: '🇵🇦' },
    { nombre: 'Rep. Dominicana', codigo: 'DO', bandera: '🇩🇴' },
    { nombre: 'Bolivia', codigo: 'BO', bandera: '🇧🇴' },
    { nombre: 'Venezuela', codigo: 'VE', bandera: '🇻🇪' },
    { nombre: 'Global / Internacional', codigo: 'GLO', bandera: '🌐' }
  ];

  // Core Data
  const [configs, setConfigs] = useState<ConfiguracionDark[]>([]);
  const [operators, setOperators] = useState<OperadorMovil[]>([]);
  const [types, setTypes] = useState<TipoConfiguracion[]>([]);
  const [premiumWallpapers, setPremiumWallpapers] = useState<PremiumWallpaper[]>([]);
  const [deliveries, setDeliveries] = useState<HistorialEntregaDark[]>([]);
  const [deliveriesTotal, setDeliveriesTotal] = useState(0);
  const [deliveriesPage, setDeliveriesPage] = useState(1);

  // Global Replace & Parameter Detection State
  const [globalParams, setGlobalParams] = useState<GlobalParamsData | null>(null);
  const [loadingGlobalParams, setLoadingGlobalParams] = useState(false);
  const [globalParamCategoryFilter, setGlobalParamCategoryFilter] = useState<'all' | 'uuid' | 'ip' | 'domain' | 'credentials' | 'payload' | 'port'>('all');
  const [globalParamSearch, setGlobalParamSearch] = useState('');

  // Custom / Free search & replace state
  const [customOldVal, setCustomOldVal] = useState('');
  const [customNewVal, setCustomNewVal] = useState('');
  const [customUpdateNames, setCustomUpdateNames] = useState(true);

  // Bulk Replace Execution Modal
  const [replaceModalOpen, setReplaceModalOpen] = useState(false);
  const [replaceTargetValue, setReplaceTargetValue] = useState('');
  const [replaceNewValue, setReplaceNewValue] = useState('');
  const [replaceTypeLabel, setReplaceTypeLabel] = useState('');
  const [replaceItemConfigs, setReplaceItemConfigs] = useState<any[]>([]);
  const [selectedConfigIdsForReplace, setSelectedConfigIdsForReplace] = useState<number[]>([]);
  const [replaceUpdateName, setReplaceUpdateName] = useState(true);
  const [executingReplace, setExecutingReplace] = useState(false);

  // Stats & Health
  const [stats, setStats] = useState<any>(null);
  const [health, setHealth] = useState<DarkTunnelHealth | null>(null);
  const [isPinging, setIsPinging] = useState(false);
  const [loading, setLoading] = useState(false);

  // VPS Connection Settings State
  const [showVpsSettingsModal, setShowVpsSettingsModal] = useState(false);
  const [vpsApiUrl, setVpsApiUrl] = useState('http://127.0.0.1:8000');
  const [vpsApiKey, setVpsApiKey] = useState('');
  const [showVpsKey, setShowVpsKey] = useState(false);
  const [showTelegramToken, setShowTelegramToken] = useState(false);
  const [savingVps, setSavingVps] = useState(false);
  const [testingVps, setTestingVps] = useState(false);

  // Type Modal State (Create / Edit types like V2Ray, SSH, SSL, Direct, HCR, BHTTP, UDP, SlowDNS)
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [editingType, setEditingType] = useState<TipoConfiguracion | null>(null);
  const [typeForm, setTypeForm] = useState<{
    codigo: string;
    nombre: string;
    descripcion: string;
    activo: boolean;
    campos: CampoEditable[];
    rawJsonMode: boolean;
    rawJson: string;
  }>({
    codigo: '',
    nombre: '',
    descripcion: '',
    activo: true,
    campos: [],
    rawJsonMode: false,
    rawJson: '[]'
  });
  const [savingType, setSavingType] = useState(false);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [filterOperator, setFilterOperator] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterState, setFilterState] = useState<string>('all');

  // History filters
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyOperator, setHistoryOperator] = useState('all');
  const [historyState, setHistoryState] = useState('all');

  // Toast / Notification
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Copy Feedback
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Modals state
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [editingConfig, setEditingConfig] = useState<ConfiguracionDark | null>(null);
  const [configModalTab, setConfigModalTab] = useState<'fields' | 'json'>('fields');
  const [formData, setFormData] = useState<{
    nombre: string;
    tipo_id: number;
    operador_id: string; // "all" or number
    limite_entregas: number;
    notas: string;
    activo: boolean;
    es_manual: boolean;
    tiempo_espera_horas: number;
    config_json_raw: string;
    campos_valores: Record<string, string>;
  }>({
    nombre: '',
    tipo_id: 1,
    operador_id: 'all',
    limite_entregas: 0,
    notas: '',
    activo: true,
    es_manual: false,
    tiempo_espera_horas: 8,
    config_json_raw: '',
    campos_valores: {}
  });

  // Manual Requests & Telegram Forum Topics State
  const [manualRequests, setManualRequests] = useState<SolicitudManual[]>([]);
  const [manualCounts, setManualCounts] = useState({
    total: 0,
    pendientes: 0,
    en_proceso: 0,
    entregados: 0,
    completados: 0
  });
  const [loadingManualRequests, setLoadingManualRequests] = useState(false);
  const [manualFilterStatus, setManualFilterStatus] = useState<string>('all');
  const [manualSearch, setManualSearch] = useState('');
  
  // Telegram Settings State
  const [telegramSettings, setTelegramSettings] = useState<TelegramManualSettings>({
    token: '',
    hasToken: false,
    chatId: '',
    enabled: true
  });
  const [telegramSettingsInputToken, setTelegramSettingsInputToken] = useState('');
  const [telegramSettingsInputChatId, setTelegramSettingsInputChatId] = useState('');
  const [telegramSettingsInputEnabled, setTelegramSettingsInputEnabled] = useState(true);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [testTelegramResult, setTestTelegramResult] = useState<{
    ok: boolean;
    bot?: any;
    chat?: any;
    error?: string;
    recommendation?: string;
  } | null>(null);
  const [savingTelegramSettings, setSavingTelegramSettings] = useState(false);

  // Live Chat Drawer / Modal with User
  const [activeChatRequest, setActiveChatRequest] = useState<SolicitudManual | null>(null);
  const [chatMessages, setChatMessages] = useState<MensajeSolicitud[]>([]);
  const [loadingChatMessages, setLoadingChatMessages] = useState(false);
  const [adminReplyText, setAdminReplyText] = useState('');
  const [sendingAdminReply, setSendingAdminReply] = useState(false);

  // Deliver Custom File Modal
  const [deliverModalOpen, setDeliverModalOpen] = useState(false);
  const [deliverTargetRequest, setDeliverTargetRequest] = useState<SolicitudManual | null>(null);
  const [deliverFileContent, setDeliverFileContent] = useState('');
  const [deliverFileName, setDeliverFileName] = useState('');
  const [deliverAdminNotes, setDeliverAdminNotes] = useState('');
  const [deliveringFile, setDeliveringFile] = useState(false);

  // In-Panel APK Client Simulator Modal
  const [apkSimulatorOpen, setApkSimulatorOpen] = useState(false);
  const [simDeviceId, setSimDeviceId] = useState('DEVICE-APK-TEST-' + Math.floor(1000 + Math.random() * 9000));
  const [simUserName, setSimUserName] = useState('Juanito');
  const [simContact, setSimContact] = useState('+57 300 123 4567');
  const [simDetails, setSimDetails] = useState('Necesito archivo especial para Movistar Colombia en zona rural');
  const [simSelectedWallpaper, setSimSelectedWallpaper] = useState<number | ''>('');
  const [simSelectedConfig, setSimSelectedConfig] = useState<number | ''>('');
  const [simSelectedOperator, setSimSelectedOperator] = useState<number | ''>('');
  const [simActiveRequest, setSimActiveRequest] = useState<any>(null);
  const [simChatMessages, setSimChatMessages] = useState<any[]>([]);
  const [simUserMsgText, setSimUserMsgText] = useState('');
  const [simLoading, setSimLoading] = useState(false);

  // Wallpaper Association Modal
  const [showWallpapersModal, setShowWallpapersModal] = useState(false);
  const [asocConfig, setAsocConfig] = useState<ConfiguracionDark | null>(null);
  const [selectedWallpapers, setSelectedWallpapers] = useState<Record<number, number>>({}); // wallpaper_id -> horas_duracion
  const [wallpaperSearch, setWallpaperSearch] = useState('');

  // Test Generate Modal
  const [showTestModal, setShowTestModal] = useState(false);
  const [testConfig, setTestConfig] = useState<ConfiguracionDark | null>(null);
  const [testHours, setTestHours] = useState<number>(4);
  const [testResult, setTestResult] = useState<{
    content: string;
    filename: string;
    expiraEn: number;
    loading: boolean;
    error?: string;
  } | null>(null);

  // Import Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [importName, setImportName] = useState('');
  const [importOperatorId, setImportOperatorId] = useState('all');
  const [importTypeId, setImportTypeId] = useState(1);
  const [importing, setImporting] = useState(false);

  // Operator Modal
  const [showOperatorModal, setShowOperatorModal] = useState(false);
  const [editingOperator, setEditingOperator] = useState<OperadorMovil | null>(null);
  const [operatorForm, setOperatorForm] = useState({
    nombre: '',
    color: '#6366f1',
    icono: 'Radio',
    pais: 'Colombia',
    pais_codigo: 'CO',
    bandera: '🇨🇴',
    activo: true,
    orden: 0
  });

  // Notification helper
  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    showToast('Copiado al portapapeles', 'info');
  };

  // Helper fetch with Authorization
  const authFetch = async (url: string, options: RequestInit = {}) => {
    const headers = new Headers(options.headers || {});
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return fetch(url, { ...options, headers });
  };

  // Load Data
  const loadAllData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadStats(),
        loadHealth(),
        loadVpsSettings(),
        loadConfigs(),
        loadOperators(),
        loadTypes(),
        loadPremiumWallpapers(),
        loadGlobalParams(),
        loadManualRequests(),
        loadTelegramSettings()
      ]);
    } catch (err: any) {
      showToast('Error cargando datos: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const res = await authFetch('/api/admin/files/stats');
      const data = await res.json();
      if (data.codigo === 0) setStats(data.data);
    } catch (_) {}
  };

  const loadHealth = async () => {
    try {
      setIsPinging(true);
      const res = await authFetch('/api/admin/files/health');
      const data = await res.json();
      if (data.codigo === 0) setHealth(data.data);
    } catch (_) {
      setHealth({ ok: false, latencyMs: 0, apiUrl: '', configured: false, error: 'Error de red' });
    } finally {
      setIsPinging(false);
    }
  };

  const loadVpsSettings = async () => {
    try {
      const res = await authFetch('/api/admin/files/settings');
      const data = await res.json();
      if (data.codigo === 0 && data.data) {
        if (data.data.apiUrl) setVpsApiUrl(data.data.apiUrl);
        if (data.data.apiKey !== undefined) setVpsApiKey(data.data.apiKey);
        if (data.data.health) setHealth(data.data.health);
      }
    } catch (_) {}
  };

  const handleSaveVpsSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!vpsApiUrl.trim()) {
      showToast('La URL de la API Dark Tunnel es requerida.', 'error');
      return;
    }
    setSavingVps(true);
    try {
      const res = await authFetch('/api/admin/files/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiUrl: vpsApiUrl.trim(),
          apiKey: vpsApiKey.trim()
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('Ajustes de API VPS guardados exitosamente.');
        if (data.data?.health) setHealth(data.data.health);
        setShowVpsSettingsModal(false);
        loadStats();
      } else {
        showToast(data.mensaje || 'Error al guardar ajustes de VPS.', 'error');
      }
    } catch (err: any) {
      showToast('Error de conexión: ' + err.message, 'error');
    } finally {
      setSavingVps(false);
    }
  };

  const handleTestVpsPing = async () => {
    setTestingVps(true);
    try {
      const res = await authFetch('/api/admin/files/health');
      const data = await res.json();
      if (data.codigo === 0) {
        setHealth(data.data);
        if (data.data.ok) {
          showToast(`¡VPS Online! Respuesta en ${data.data.latencyMs}ms (${data.data.apiUrl})`);
        } else {
          showToast(`Sin conexión a la VPS: ${data.data.error || 'Verifica que la API en Python esté corriendo en el puerto 8000'}`, 'error');
        }
      } else {
        showToast(data.mensaje || 'Error al conectar con la API VPS.', 'error');
      }
    } catch (err: any) {
      showToast('Error de red: ' + err.message, 'error');
    } finally {
      setTestingVps(false);
    }
  };

  const loadConfigs = async () => {
    try {
      const res = await authFetch('/api/admin/files/configs?limit=100');
      const data = await res.json();
      if (data.codigo === 0) {
        const rawList = Array.isArray(data.data)
          ? data.data
          : (data.data?.items && Array.isArray(data.data.items) ? data.data.items : []);
        const normalized = rawList.map((c: any) => ({
          ...c,
          wallpapers_vinculados: c.wallpapers_vinculados || c.wallpapers || []
        }));
        setConfigs(normalized);
      } else {
        setConfigs([]);
      }
    } catch (_) {
      setConfigs([]);
    }
  };

  const loadOperators = async () => {
    try {
      const res = await authFetch('/api/admin/files/operators');
      const data = await res.json();
      if (data.codigo === 0) {
        const raw = Array.isArray(data.data) ? data.data : (data.data?.items || []);
        setOperators(raw);
      } else {
        setOperators([]);
      }
    } catch (_) {
      setOperators([]);
    }
  };

  const loadTypes = async () => {
    try {
      const res = await authFetch('/api/admin/files/types');
      const data = await res.json();
      if (data.codigo === 0) {
        const raw = Array.isArray(data.data) ? data.data : (data.data?.items || []);
        setTypes(raw);
        if (raw.length > 0 && !formData.tipo_id) {
          setFormData(prev => ({ ...prev, tipo_id: raw[0].id }));
        }
      } else {
        setTypes([]);
      }
    } catch (_) {
      setTypes([]);
    }
  };

  const loadPremiumWallpapers = async () => {
    try {
      const res = await authFetch('/api/admin/files/premium-wallpapers');
      const data = await res.json();
      if (data.codigo === 0) {
        const raw = Array.isArray(data.data) ? data.data : (data.data?.items || []);
        setPremiumWallpapers(raw);
      } else {
        setPremiumWallpapers([]);
      }
    } catch (_) {
      setPremiumWallpapers([]);
    }
  };

  const loadDeliveries = async (page = 1) => {
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '25'
      });
      if (historyOperator !== 'all') params.set('operador', historyOperator);
      if (historyState !== 'all') params.set('estado', historyState);
      if (historyQuery.trim()) params.set('q', historyQuery.trim());

      const res = await authFetch(`/api/admin/files/deliveries?${params.toString()}`);
      const data = await res.json();
      if (data.codigo === 0) {
        const rawItems = Array.isArray(data.data)
          ? data.data
          : (data.data?.items && Array.isArray(data.data.items) ? data.data.items : []);
        setDeliveries(rawItems);
        setDeliveriesTotal(data.data?.total ?? rawItems.length);
        setDeliveriesPage(page);
      } else {
        setDeliveries([]);
        setDeliveriesTotal(0);
      }
    } catch (_) {
      setDeliveries([]);
      setDeliveriesTotal(0);
    }
  };

  useEffect(() => {
    loadAllData();
  }, [token]);

  useEffect(() => {
    if (subTab === 'history') {
      loadDeliveries(1);
    } else if (subTab === 'global_replace') {
      loadGlobalParams();
    } else if (subTab === 'manual_requests') {
      loadManualRequests();
      loadTelegramSettings();
    }
  }, [subTab, historyOperator, historyState, historyQuery, manualFilterStatus, manualSearch]);

  // ============================================================================
  // MANUAL REQUESTS & TELEGRAM TOPICS HANDLERS
  // ============================================================================
  const loadManualRequests = async () => {
    setLoadingManualRequests(true);
    try {
      const params = new URLSearchParams();
      if (manualFilterStatus !== 'all') params.set('estado', manualFilterStatus);
      if (manualSearch.trim()) params.set('q', manualSearch.trim());

      const res = await authFetch(`/api/admin/files/manual-requests?${params.toString()}`);
      const data = await res.json();
      if (data.codigo === 0 && data.data) {
        setManualRequests(data.data.items || []);
        if (data.data.summary) {
          setManualCounts(data.data.summary);
        }
      }
    } catch (err: any) {
      console.warn('[FilesTab] Error al cargar solicitudes manuales:', err);
    } finally {
      setLoadingManualRequests(false);
    }
  };

  const loadTelegramSettings = async () => {
    try {
      const res = await authFetch('/api/admin/files/telegram-settings');
      const data = await res.json();
      if (data.codigo === 0 && data.data) {
        setTelegramSettings(data.data);
        if (data.data.token) {
          setTelegramSettingsInputToken(data.data.token);
        }
        setTelegramSettingsInputChatId(data.data.chatId || '');
        setTelegramSettingsInputEnabled(Boolean(data.data.enabled));
      }
    } catch (err: any) {
      console.warn('[FilesTab] Error al cargar ajustes telegram:', err);
    }
  };

  const handleSaveTelegramSettings = async () => {
    setSavingTelegramSettings(true);
    try {
      const payload: any = {
        chatId: telegramSettingsInputChatId.trim(),
        enabled: telegramSettingsInputEnabled
      };
      if (telegramSettingsInputToken.trim() && !telegramSettingsInputToken.trim().startsWith('••••')) {
        payload.token = telegramSettingsInputToken.trim();
      }
      const res = await authFetch('/api/admin/files/telegram-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('Ajustes de Telegram actualizados y guardados con éxito.');
        await loadTelegramSettings();
      } else {
        showToast(data.mensaje || 'Error al guardar ajustes de Telegram', 'error');
      }
    } catch (err: any) {
      showToast('Error de red: ' + err.message, 'error');
    } finally {
      setSavingTelegramSettings(false);
    }
  };

  const handleTestTelegram = async () => {
    setTestingTelegram(true);
    setTestTelegramResult(null);
    try {
      const res = await authFetch('/api/admin/files/telegram-settings/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: telegramSettingsInputToken.trim() || undefined,
          chatId: telegramSettingsInputChatId.trim() || undefined
        })
      });
      const data = await res.json();
      setTestTelegramResult(data.data || { ok: false, error: data.mensaje });
      if (data.codigo === 0) {
        showToast('¡Prueba exitosa! Conexión con Bot y Grupo con Temas de Telegram verificada.');
      } else {
        showToast(data.mensaje || 'Error en prueba de conexión con Telegram', 'error');
      }
    } catch (err: any) {
      setTestTelegramResult({ ok: false, error: err.message });
      showToast('Error de conexión: ' + err.message, 'error');
    } finally {
      setTestingTelegram(false);
    }
  };

  const openChatModal = async (req: SolicitudManual) => {
    setActiveChatRequest(req);
    setLoadingChatMessages(true);
    setAdminReplyText('');
    try {
      const res = await authFetch(`/api/admin/files/manual-requests/${req.id}`);
      const data = await res.json();
      if (data.codigo === 0 && data.data) {
        setActiveChatRequest(data.data);
        setChatMessages(data.data.mensajes || []);
      }
    } catch (err: any) {
      showToast('Error cargando chat: ' + err.message, 'error');
    } finally {
      setLoadingChatMessages(false);
    }
  };

  const handleSendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatRequest || !adminReplyText.trim()) return;
    setSendingAdminReply(true);
    try {
      const res = await authFetch(`/api/admin/files/manual-requests/${activeChatRequest.id}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensaje: adminReplyText.trim() })
      });
      const data = await res.json();
      if (data.codigo === 0 && data.data) {
        setChatMessages(prev => [...prev, data.data]);
        setAdminReplyText('');
        showToast('Mensaje enviado al usuario y registrado en el Topic de Telegram.');
        loadManualRequests();
      } else {
        showToast(data.mensaje || 'Error al enviar mensaje', 'error');
      }
    } catch (err: any) {
      showToast('Error de conexión: ' + err.message, 'error');
    } finally {
      setSendingAdminReply(false);
    }
  };

  const openDeliverModal = (req: SolicitudManual) => {
    setDeliverTargetRequest(req);
    const cleanUser = req.usuario_nombre ? req.usuario_nombre.toLowerCase().replace(/[^a-z0-9]/g, '_') : 'custom';
    const cleanOp = req.operador_nombre ? req.operador_nombre.toLowerCase().replace(/[^a-z0-9]/g, '_') : 'personalizado';
    const defaultName = req.archivo_nombre || `${cleanUser}_${cleanOp}_${req.id}.dark`;
    setDeliverFileName(defaultName);
    setDeliverFileContent(req.archivo_resultado || '');
    setDeliverAdminNotes(req.notas_admin || '');
    setDeliverModalOpen(true);
  };

  const handleExecuteDeliverFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliverTargetRequest) return;
    if (!deliverFileContent.trim()) {
      showToast('El contenido del archivo .dark no puede estar vacío.', 'error');
      return;
    }
    setDeliveringFile(true);
    try {
      const res = await authFetch(`/api/admin/files/manual-requests/${deliverTargetRequest.id}/deliver`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          archivo_resultado: deliverFileContent.trim(),
          archivo_nombre: deliverFileName.trim(),
          notas_admin: deliverAdminNotes.trim()
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('¡Archivo entregado con éxito y enviado como documento al Topic de Telegram!');
        setDeliverModalOpen(false);
        loadManualRequests();
        if (activeChatRequest?.id === deliverTargetRequest.id) {
          openChatModal(deliverTargetRequest);
        }
      } else {
        showToast(data.mensaje || 'Error al entregar archivo', 'error');
      }
    } catch (err: any) {
      showToast('Error de conexión: ' + err.message, 'error');
    } finally {
      setDeliveringFile(false);
    }
  };

  const handleCloseManualRequest = async (id: number, estado: 'completado' | 'cancelado', motivo?: string) => {
    if (!confirm(`¿Confirmas marcar esta solicitud como ${estado}? Se cerrará el tema en Telegram.`)) return;
    try {
      const res = await authFetch(`/api/admin/files/manual-requests/${id}/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado, motivo })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(`Solicitud marcada como ${estado} y tema en Telegram cerrado.`);
        loadManualRequests();
        if (activeChatRequest?.id === id) {
          setActiveChatRequest(null);
        }
      } else {
        showToast(data.mensaje || 'Error al cerrar solicitud', 'error');
      }
    } catch (err: any) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  const loadSimActiveRequest = async (devId: string) => {
    setSimLoading(true);
    try {
      const res = await fetch(`/api/public/files/manual-requests/active?device_id=${encodeURIComponent(devId)}`);
      const data = await res.json();
      if (data.codigo === 0 && data.data) {
        setSimActiveRequest(data.data);
        setSimChatMessages(data.data.mensajes || []);
      } else {
        setSimActiveRequest(null);
        setSimChatMessages([]);
      }
    } catch (err) {
      console.warn('Error loading simulated active request:', err);
    } finally {
      setSimLoading(false);
    }
  };

  const handleSimSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simDeviceId.trim()) {
      showToast('El Device ID es requerido para la simulación.', 'error');
      return;
    }
    setSimLoading(true);
    try {
      const payload = {
        device_id: simDeviceId.trim(),
        usuario_nombre: simUserName.trim(),
        contacto: simContact.trim(),
        detalles_usuario: simDetails.trim(),
        wallpaper_id: simSelectedWallpaper || undefined,
        configuracion_id: simSelectedConfig || undefined,
        operador_id: simSelectedOperator || undefined
      };
      const res = await fetch('/api/public/files/manual-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Solicitud enviada con éxito.');
        loadSimActiveRequest(simDeviceId.trim());
        loadManualRequests();
      } else {
        showToast(data.mensaje || 'Error al enviar solicitud', 'error');
      }
    } catch (err: any) {
      showToast('Error: ' + err.message, 'error');
    } finally {
      setSimLoading(false);
    }
  };

  const handleSimSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simActiveRequest || !simUserMsgText.trim()) return;
    setSimLoading(true);
    try {
      const res = await fetch(`/api/public/files/manual-requests/${simActiveRequest.id}/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-device-id': simDeviceId.trim()
        },
        body: JSON.stringify({ mensaje: simUserMsgText.trim() })
      });
      const data = await res.json();
      if (data.codigo === 0 && data.data) {
        setSimChatMessages(prev => [...prev, data.data]);
        setSimUserMsgText('');
        showToast('Mensaje de usuario enviado a Telegram.');
        loadManualRequests();
      } else {
        showToast(data.mensaje || 'Error al enviar mensaje', 'error');
      }
    } catch (err: any) {
      showToast('Error: ' + err.message, 'error');
    } finally {
      setSimLoading(false);
    }
  };

  const handleSimConfirmDownload = async () => {
    if (!simActiveRequest) return;
    setSimLoading(true);
    try {
      const res = await fetch(`/api/public/files/manual-requests/${simActiveRequest.id}/download-confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-device-id': simDeviceId.trim()
        }
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('¡Archivo descargado! La solicitud ha finalizado y el chat ha sido cerrado.');
        setSimActiveRequest(null);
        setSimChatMessages([]);
        loadManualRequests();
      } else {
        showToast(data.mensaje || 'Error al confirmar descarga', 'error');
      }
    } catch (err: any) {
      showToast('Error: ' + err.message, 'error');
    } finally {
      setSimLoading(false);
    }
  };

  // ============================================================================
  // CONFIG CRUD
  // ============================================================================
  const openNewConfigModal = () => {
    setEditingConfig(null);
    const defaultType = types[0] || { id: 1 };
    let initialValues: Record<string, string> = {
      address: '153.75.230.42',
      id: 'fb2a44a3-9d61-4119-8527-af3e60acfe89',
      serverName: 'm.nequi.co',
      Host: 'rayvps2.jmdeveloper19.online',
      ExpiredAtTimestamp: '1791608400000'
    };

    setFormData({
      nombre: '',
      tipo_id: defaultType.id,
      operador_id: 'all',
      limite_entregas: 0,
      notas: '',
      activo: true,
      es_manual: false,
      tiempo_espera_horas: 8,
      config_json_raw: '',
      campos_valores: initialValues
    });
    setConfigModalTab('fields');
    setShowConfigModal(true);
  };

  const openEditConfigModal = (cfg: ConfiguracionDark) => {
    setEditingConfig(cfg);
    let rawObj: any = {};
    try {
      rawObj = JSON.parse(cfg.config_json);
    } catch (_) {}

    // Extract dynamic fields from config_json
    let campos: CampoEditable[] = [];
    try {
      campos = typeof cfg.campos_editables === 'string' ? JSON.parse(cfg.campos_editables) : (cfg.campos_editables || []);
    } catch (_) {}

    const values: Record<string, string> = {};
    if (Array.isArray(campos) && campos.length > 0) {
      for (const field of campos) {
        const val = getNestedValue(rawObj, field.ruta);
        values[field.clave] = val !== undefined && val !== null ? String(val) : '';
      }
    } else {
      // Default fallbacks
      values['address'] = rawObj?.encryptedLockedConfig?.EncryptedLockedConfig?.V2RayConfig?.EncryptedConfig?.outbounds?.[0]?.settings?.vnext?.[0]?.address || '';
      values['id'] = rawObj?.encryptedLockedConfig?.EncryptedLockedConfig?.V2RayConfig?.EncryptedConfig?.outbounds?.[0]?.settings?.vnext?.[0]?.users?.[0]?.id || '';
      values['serverName'] = rawObj?.encryptedLockedConfig?.EncryptedLockedConfig?.V2RayConfig?.EncryptedConfig?.outbounds?.[0]?.streamSettings?.tlsSettings?.serverName || '';
      values['Host'] = rawObj?.encryptedLockedConfig?.EncryptedLockedConfig?.V2RayConfig?.EncryptedConfig?.outbounds?.[0]?.streamSettings?.wsSettings?.headers?.Host || '';
      values['ExpiredAtTimestamp'] = String(rawObj?.encryptedLockedConfig?.LockedAppConfig?.ExpiredAtTimestamp || '');
    }

    setFormData({
      nombre: cfg.nombre,
      tipo_id: cfg.tipo_id,
      operador_id: cfg.operador_id ? String(cfg.operador_id) : 'all',
      limite_entregas: cfg.limite_entregas,
      notas: cfg.notas || '',
      activo: cfg.activo === 1,
      es_manual: cfg.es_manual === 1,
      tiempo_espera_horas: cfg.tiempo_espera_horas || 8,
      config_json_raw: JSON.stringify(rawObj, null, 2),
      campos_valores: values
    });
    setConfigModalTab('fields');
    setShowConfigModal(true);
  };

  const getNestedValue = (obj: any, pathStr: string): any => {
    if (!obj || !pathStr) return undefined;
    const normalized = pathStr.replace(/\[(\d+)\]/g, '.$1');
    const tokens = normalized.split('.').filter(p => p !== '');
    let curr = obj;
    for (const t of tokens) {
      if (curr === null || curr === undefined) return undefined;
      curr = curr[t];
    }
    return curr;
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nombre.trim()) {
      showToast('El nombre de la configuración es requerido.', 'error');
      return;
    }

    try {
      const payload: any = {
        nombre: formData.nombre.trim(),
        tipo_id: formData.tipo_id,
        operador_id: formData.operador_id === 'all' ? null : Number(formData.operador_id),
        limite_entregas: Number(formData.limite_entregas) || 0,
        notas: formData.notas.trim(),
        activo: formData.activo ? 1 : 0,
        es_manual: formData.es_manual ? 1 : 0,
        tiempo_espera_horas: Number(formData.tiempo_espera_horas) || 8
      };

      if (configModalTab === 'json' && formData.config_json_raw.trim()) {
        try {
          JSON.parse(formData.config_json_raw);
          payload.config_json = formData.config_json_raw;
        } catch (err: any) {
          showToast('El JSON ingresado tiene errores de sintaxis: ' + err.message, 'error');
          return;
        }
      } else {
        payload.campos_valores = formData.campos_valores;
        if (editingConfig && formData.config_json_raw) {
          payload.config_json = formData.config_json_raw;
        }
      }

      const url = editingConfig ? `/api/admin/files/configs/${editingConfig.id}` : '/api/admin/files/configs';
      const method = editingConfig ? 'PUT' : 'POST';

      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.codigo === 0) {
        showToast(editingConfig ? 'Configuración actualizada.' : 'Configuración creada exitosamente.');
        setShowConfigModal(false);
        loadConfigs();
        loadStats();
      } else {
        showToast(data.mensaje || 'Error al guardar configuración.', 'error');
      }
    } catch (err: any) {
      showToast('Error de conexión: ' + err.message, 'error');
    }
  };

  const handleToggleActive = async (cfg: ConfiguracionDark) => {
    try {
      const newActive = cfg.activo === 1 ? 0 : 1;
      const res = await authFetch(`/api/admin/files/configs/${cfg.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activo: newActive })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        setConfigs(prev => prev.map(c => c.id === cfg.id ? { ...c, activo: newActive } : c));
        showToast(newActive === 1 ? 'Configuración activada.' : 'Configuración desactivada.');
      } else {
        showToast(data.mensaje || 'Error al cambiar estado.', 'error');
      }
    } catch (_) {
      showToast('Error de red', 'error');
    }
  };

  const handleDuplicateConfig = async (cfg: ConfiguracionDark) => {
    try {
      const res = await authFetch(`/api/admin/files/configs/${cfg.id}/duplicate`, {
        method: 'POST'
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(`Configuración duplicada como "${data.data?.nombre}".`);
        loadConfigs();
        loadStats();
      } else {
        showToast(data.mensaje || 'Error al duplicar.', 'error');
      }
    } catch (_) {
      showToast('Error de red', 'error');
    }
  };

  const handleDeleteConfig = async (cfg: ConfiguracionDark) => {
    if (!window.confirm(`¿Estás seguro de eliminar la configuración "${cfg.nombre}"? Esta acción no se puede deshacer.`)) {
      return;
    }
    try {
      const res = await authFetch(`/api/admin/files/configs/${cfg.id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('Configuración eliminada exitosamente.');
        loadConfigs();
        loadStats();
      } else {
        showToast(data.mensaje || 'Error al eliminar.', 'error');
      }
    } catch (_) {
      showToast('Error de red', 'error');
    }
  };

  // ============================================================================
  // WALLPAPER ASSOCIATION
  // ============================================================================
  const openWallpaperAsocModal = (cfg: ConfiguracionDark) => {
    setAsocConfig(cfg);
    const initialMap: Record<number, number> = {};
    if (cfg.wallpapers_vinculados && Array.isArray(cfg.wallpapers_vinculados)) {
      cfg.wallpapers_vinculados.forEach(w => {
        initialMap[w.wallpaper_id] = w.horas_duracion || 4;
      });
    }
    setSelectedWallpapers(initialMap);
    setWallpaperSearch('');
    setShowWallpapersModal(true);
  };

  const toggleWallpaperSelection = (wallId: number) => {
    setSelectedWallpapers(prev => {
      const next = { ...prev };
      if (next[wallId]) {
        delete next[wallId];
      } else {
        next[wallId] = 4; // default 4 hours
      }
      return next;
    });
  };

  const updateWallpaperHours = (wallId: number, hours: number) => {
    const safeHours = Math.max(1, Math.min(720, hours));
    setSelectedWallpapers(prev => ({
      ...prev,
      [wallId]: safeHours
    }));
  };

  const handleSaveWallpaperAssociations = async () => {
    if (!asocConfig) return;
    try {
      const asociaciones = Object.entries(selectedWallpapers).map(([wid, hrs]) => ({
        wallpaper_id: Number(wid),
        horas_duracion: Number(hrs)
      }));

      const res = await authFetch(`/api/admin/files/configs/${asocConfig.id}/wallpapers`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ asociaciones })
      });
      const data = await res.json();

      if (data.codigo === 0) {
        showToast('Asociaciones de wallpapers actualizadas con éxito.');
        setShowWallpapersModal(false);
        loadConfigs();
      } else {
        showToast(data.mensaje || 'Error al actualizar asociaciones.', 'error');
      }
    } catch (err: any) {
      showToast('Error de conexión: ' + err.message, 'error');
    }
  };

  // ============================================================================
  // TEST GENERATE .DARK FILE
  // ============================================================================
  const openTestModal = (cfg: ConfiguracionDark) => {
    setTestConfig(cfg);
    setTestHours(4);
    setTestResult(null);
    setShowTestModal(true);
  };

  const handleRunTestGeneration = async () => {
    if (!testConfig) return;
    setTestResult({
      content: '',
      filename: '',
      expiraEn: 0,
      loading: true
    });

    try {
      const res = await authFetch(`/api/admin/files/configs/${testConfig.id}/test-generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ horas: testHours })
      });

      if (!res.ok) {
        let errMessage = `Error ${res.status}`;
        try {
          const errData = await res.json();
          if (errData.mensaje) errMessage = errData.mensaje;
        } catch (_) {
          const txt = await res.text();
          if (txt) errMessage = txt.slice(0, 200);
        }
        setTestResult({
          content: '',
          filename: '',
          expiraEn: 0,
          loading: false,
          error: errMessage
        });
        return;
      }

      // Read text/plain response
      const darkText = await res.text();
      let filename = `${testConfig.nombre.replace(/[^a-zA-Z0-9_-]/g, '_')}_test.dark`;
      const disp = res.headers.get('content-disposition');
      if (disp) {
        const match = disp.match(/filename=["']?([^"';]+)["']?/i);
        if (match && match[1]) filename = match[1];
      }

      const calculatedExpire = Date.now() + testHours * 3600 * 1000;

      setTestResult({
        content: darkText,
        filename,
        expiraEn: calculatedExpire,
        loading: false
      });
      showToast('Archivo .dark generado y cifrado exitosamente.');
    } catch (err: any) {
      setTestResult({
        content: '',
        filename: '',
        expiraEn: 0,
        loading: false,
        error: err.message || 'Error de conexión con el backend.'
      });
    }
  };

  const handleDownloadDarkResult = () => {
    if (!testResult || !testResult.content) return;
    const blob = new Blob([testResult.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = testResult.filename || 'config.dark';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // ============================================================================
  // IMPORT .DARK FILE
  // ============================================================================
  const openImportModal = () => {
    setImportText('');
    setImportName('');
    setImportOperatorId('all');
    setImportTypeId(types[0]?.id || 1);
    setShowImportModal(true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!importName) {
      const baseName = file.name.replace(/\.dark$/i, '');
      setImportName(baseName);
    }

    const reader = new FileReader();
    reader.onload = evt => {
      const content = evt.target?.result as string;
      if (content) {
        setImportText(content.trim());
      }
    };
    reader.readAsText(file);
  };

  const handleImportDarkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importText.trim()) {
      showToast('Ingresa el texto o sube el archivo .dark para descifrar.', 'error');
      return;
    }

    setImporting(true);
    try {
      const res = await authFetch('/api/admin/files/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          texto: importText.trim(),
          nombre: importName.trim() || undefined,
          tipo_id: importTypeId,
          operador_id: importOperatorId === 'all' ? null : Number(importOperatorId)
        })
      });

      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Archivo .dark importado y descifrado exitosamente.');
        setShowImportModal(false);
        loadConfigs();
        loadStats();
      } else {
        showToast(data.mensaje || 'Error al importar archivo .dark.', 'error');
      }
    } catch (err: any) {
      showToast('Error de red: ' + err.message, 'error');
    } finally {
      setImporting(false);
    }
  };

  // ============================================================================
  // OPERATOR CRUD (Clasificación por País y Banderas)
  // ============================================================================
  const openNewOperatorModal = () => {
    setEditingOperator(null);
    setOperatorForm({
      nombre: '',
      color: '#6366f1',
      icono: 'Radio',
      pais: 'Colombia',
      pais_codigo: 'CO',
      bandera: '🇨🇴',
      activo: true,
      orden: operators.length
    });
    setShowOperatorModal(true);
  };

  const openEditOperatorModal = (op: OperadorMovil) => {
    setEditingOperator(op);
    setOperatorForm({
      nombre: op.nombre,
      color: op.color || '#6366f1',
      icono: op.icono || 'Radio',
      pais: op.pais || 'Colombia',
      pais_codigo: op.pais_codigo || 'CO',
      bandera: op.bandera || '🇨🇴',
      activo: op.activo === 1,
      orden: op.orden || 0
    });
    setShowOperatorModal(true);
  };

  const handleSaveOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!operatorForm.nombre.trim()) {
      showToast('El nombre del operador es requerido.', 'error');
      return;
    }

    try {
      const url = editingOperator ? `/api/admin/files/operators/${editingOperator.id}` : '/api/admin/files/operators';
      const method = editingOperator ? 'PUT' : 'POST';

      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: operatorForm.nombre.trim(),
          color: operatorForm.color,
          icono: operatorForm.icono,
          pais: operatorForm.pais,
          pais_codigo: operatorForm.pais_codigo,
          bandera: operatorForm.bandera,
          activo: operatorForm.activo ? 1 : 0,
          orden: Number(operatorForm.orden) || 0
        })
      });
      const data = await res.json();

      if (data.codigo === 0) {
        showToast(editingOperator ? 'Operador actualizado con su bandera y país.' : 'Operador creado exitosamente.');
        setShowOperatorModal(false);
        loadOperators();
        loadStats();
      } else {
        showToast(data.mensaje || 'Error al guardar operador.', 'error');
      }
    } catch (err: any) {
      showToast('Error de red: ' + err.message, 'error');
    }
  };

  const handleDeleteOperator = async (op: OperadorMovil) => {
    if (!window.confirm(`¿Eliminar el operador "${op.nombre}"?`)) return;

    try {
      const res = await authFetch(`/api/admin/files/operators/${op.id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('Operador eliminado exitosamente.');
        loadOperators();
        loadStats();
      } else {
        showToast(data.mensaje || 'No se pudo eliminar el operador.', 'error');
      }
    } catch (_) {
      showToast('Error de red', 'error');
    }
  };

  // ============================================================================
  // GLOBAL REPLACE & PARAMETER DETECTION HANDLERS
  // ============================================================================
  const loadGlobalParams = async () => {
    setLoadingGlobalParams(true);
    try {
      const res = await authFetch('/api/admin/files/global-params');
      const data = await res.json();
      if (data.codigo === 0) {
        setGlobalParams(data.data);
      } else {
        showToast(data.mensaje || 'Error al detectar parámetros globales.', 'error');
      }
    } catch (err: any) {
      showToast('Error de red al detectar parámetros: ' + err.message, 'error');
    } finally {
      setLoadingGlobalParams(false);
    }
  };

  const generateRandomUuid = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  };

  const openReplaceModal = (item: {
    value: string;
    typeLabel?: string;
    type?: string;
    configs?: any[];
  }) => {
    const val = item.value.trim();
    setReplaceTargetValue(val);
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
    setReplaceNewValue(isUuid ? generateRandomUuid() : '');
    setReplaceTypeLabel(item.typeLabel || (isUuid ? 'UUID V2Ray' : 'Parámetro Global'));

    // Matching configs: either from parameter item or scanned from safeConfigs
    const matchingConfigs =
      item.configs && item.configs.length > 0
        ? item.configs
        : safeConfigs.filter(c => c.config_json.includes(val)).map(c => ({
            id: c.id,
            nombre: c.nombre,
            tipo_codigo: c.tipo_codigo || 'V2RAY',
            tipo_nombre: c.tipo_nombre || 'Config',
            operador_nombre: c.operador_nombre || 'Sin Operador',
            operador_bandera: c.operador_bandera || '🌐',
            operador_pais: c.operador_pais || 'Global'
          }));

    setReplaceItemConfigs(matchingConfigs);
    setSelectedConfigIdsForReplace(matchingConfigs.map((c: any) => c.id));
    setReplaceUpdateName(true);
    setReplaceModalOpen(true);
  };

  const handleStartCustomReplace = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!customOldVal.trim()) {
      showToast('Escribe el valor actual a buscar', 'error');
      return;
    }
    const val = customOldVal.trim();
    const matchingConfigs = safeConfigs
      .filter(c => c.config_json.includes(val) || (customUpdateNames && c.nombre.includes(val)))
      .map(c => ({
        id: c.id,
        nombre: c.nombre,
        tipo_codigo: c.tipo_codigo || 'V2RAY',
        tipo_nombre: c.tipo_nombre || 'Config',
        operador_nombre: c.operador_nombre || 'Sin Operador',
        operador_bandera: c.operador_bandera || '🌐',
        operador_pais: c.operador_pais || 'Global'
      }));

    if (matchingConfigs.length === 0) {
      showToast(`No se encontró ninguna configuración que contenga "${val}".`, 'info');
      return;
    }

    setReplaceTargetValue(val);
    setReplaceNewValue(customNewVal.trim());
    setReplaceTypeLabel('Búsqueda Personalizada');
    setReplaceItemConfigs(matchingConfigs);
    setSelectedConfigIdsForReplace(matchingConfigs.map((c: any) => c.id));
    setReplaceUpdateName(customUpdateNames);
    setReplaceModalOpen(true);
  };

  const handleExecuteBulkReplace = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanTarget = replaceTargetValue.trim();
    const cleanRepl = replaceNewValue.trim();

    if (!cleanTarget) {
      showToast('El valor a buscar es requerido.', 'error');
      return;
    }
    if (!cleanRepl) {
      showToast('Ingresa el nuevo valor de reemplazo.', 'error');
      return;
    }
    if (cleanTarget === cleanRepl) {
      showToast('El nuevo valor debe ser diferente al actual.', 'error');
      return;
    }
    if (selectedConfigIdsForReplace.length === 0) {
      showToast('Selecciona al menos una configuración para aplicar el cambio.', 'error');
      return;
    }

    setExecutingReplace(true);
    try {
      const res = await authFetch('/api/admin/files/bulk-replace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetValue: cleanTarget,
          replacementValue: cleanRepl,
          configIds: selectedConfigIdsForReplace,
          updateConfigName: replaceUpdateName
        })
      });
      const data = await res.json();

      if (data.codigo === 0) {
        showToast(data.mensaje || '¡Reemplazo global completado con éxito!', 'success');
        setReplaceModalOpen(false);
        setCustomOldVal('');
        setCustomNewVal('');
        // Reload all data
        await Promise.all([loadGlobalParams(), loadConfigs(), loadStats()]);
      } else {
        showToast(data.mensaje || 'Error al ejecutar reemplazo masivo.', 'error');
      }
    } catch (err: any) {
      showToast('Error de red al reemplazar: ' + err.message, 'error');
    } finally {
      setExecutingReplace(false);
    }
  };

  // ============================================================================
  // TYPE CRUD (V2Ray, SSH, SSL, Direct, HCR, BHTTP, UDP, SlowDNS + Nuevos)
  // ============================================================================
  const openNewTypeModal = () => {
    setEditingType(null);
    const initialCampos: CampoEditable[] = [
      { clave: 'ExpiredAtTimestamp', etiqueta: 'Expiración Base (ms)', ruta: 'encryptedLockedConfig.LockedAppConfig.ExpiredAtTimestamp', tipo: 'number' },
      { clave: 'ssh_host', etiqueta: 'Servidor / Host', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedHost', tipo: 'text' },
      { clave: 'ssh_port', etiqueta: 'Puerto', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPort', tipo: 'text' },
      { clave: 'ssh_username', etiqueta: 'Usuario SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedUsername', tipo: 'text' },
      { clave: 'ssh_password', etiqueta: 'Contraseña SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPassword', tipo: 'password' }
    ];
    setTypeForm({
      codigo: '',
      nombre: '',
      descripcion: '',
      activo: true,
      campos: initialCampos,
      rawJsonMode: false,
      rawJson: JSON.stringify(initialCampos, null, 2)
    });
    setShowTypeModal(true);
  };

  const openEditTypeModal = (t: TipoConfiguracion) => {
    setEditingType(t);
    let parsedCampos: CampoEditable[] = [];
    try {
      parsedCampos = typeof t.campos_editables === 'string' ? JSON.parse(t.campos_editables) : (t.campos_editables || []);
    } catch (_) {}

    const cleanCampos = Array.isArray(parsedCampos) ? parsedCampos : [];
    setTypeForm({
      codigo: t.codigo,
      nombre: t.nombre,
      descripcion: t.descripcion || '',
      activo: t.activo === 1,
      campos: cleanCampos,
      rawJsonMode: false,
      rawJson: JSON.stringify(cleanCampos, null, 2)
    });
    setShowTypeModal(true);
  };

  const handleAddFieldToType = () => {
    setTypeForm(prev => {
      const nextCampos = [
        ...prev.campos,
        { clave: '', etiqueta: '', ruta: '', tipo: 'text' }
      ];
      return {
        ...prev,
        campos: nextCampos,
        rawJson: JSON.stringify(nextCampos, null, 2)
      };
    });
  };

  const handleRemoveFieldFromType = (index: number) => {
    setTypeForm(prev => {
      const nextCampos = prev.campos.filter((_, idx) => idx !== index);
      return {
        ...prev,
        campos: nextCampos,
        rawJson: JSON.stringify(nextCampos, null, 2)
      };
    });
  };

  const handleFieldChangeInType = (index: number, key: keyof CampoEditable, val: any) => {
    setTypeForm(prev => {
      const nextCampos = [...prev.campos];
      nextCampos[index] = { ...nextCampos[index], [key]: val };
      return {
        ...prev,
        campos: nextCampos,
        rawJson: JSON.stringify(nextCampos, null, 2)
      };
    });
  };

  const handleAddPresetField = (preset: { clave: string; etiqueta: string; ruta: string; tipo: string }) => {
    setTypeForm(prev => {
      const exists = prev.campos.some(c => c.clave === preset.clave);
      if (exists) {
        showToast(`El campo "${preset.etiqueta}" ya está en la lista.`, 'info');
        return prev;
      }
      const nextCampos = [...prev.campos, preset];
      return {
        ...prev,
        campos: nextCampos,
        rawJson: JSON.stringify(nextCampos, null, 2)
      };
    });
  };

  const handleSaveType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typeForm.codigo.trim()) {
      showToast('El código del tipo es requerido (ej. SSH, SSL, VLESS).', 'error');
      return;
    }
    if (!typeForm.nombre.trim()) {
      showToast('El nombre del tipo es requerido.', 'error');
      return;
    }

    let finalCampos = typeForm.campos;
    if (typeForm.rawJsonMode) {
      try {
        finalCampos = JSON.parse(typeForm.rawJson);
        if (!Array.isArray(finalCampos)) {
          showToast('El JSON de campos debe ser un arreglo de objetos.', 'error');
          return;
        }
      } catch (err: any) {
        showToast('Error de sintaxis en el JSON de campos: ' + err.message, 'error');
        return;
      }
    }

    for (const c of finalCampos) {
      if (!c.clave || !c.ruta) {
        showToast('Cada campo editable debe tener al menos clave y ruta JSON válidas.', 'error');
        return;
      }
    }

    setSavingType(true);
    try {
      const url = editingType ? `/api/admin/files/types/${editingType.id}` : '/api/admin/files/types';
      const method = editingType ? 'PUT' : 'POST';

      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          codigo: typeForm.codigo.trim().toUpperCase(),
          nombre: typeForm.nombre.trim(),
          descripcion: typeForm.descripcion.trim(),
          campos_editables: finalCampos,
          activo: typeForm.activo ? 1 : 0
        })
      });

      const data = await res.json();
      if (data.codigo === 0) {
        showToast(editingType ? 'Tipo de configuración actualizado.' : 'Nuevo tipo creado exitosamente.');
        setShowTypeModal(false);
        loadTypes();
        loadStats();
      } else {
        showToast(data.mensaje || 'Error al guardar el tipo de configuración.', 'error');
      }
    } catch (err: any) {
      showToast('Error de red: ' + err.message, 'error');
    } finally {
      setSavingType(false);
    }
  };

  const handleDeleteType = async (t: TipoConfiguracion) => {
    if ((t.total_configs || 0) > 0) {
      showToast(`No puedes eliminar "${t.nombre}" porque tiene ${t.total_configs} configuración(es) asociada(s).`, 'error');
      return;
    }

    if (!window.confirm(`¿Estás seguro de eliminar el tipo de configuración "${t.nombre}" (${t.codigo})?`)) {
      return;
    }

    try {
      const res = await authFetch(`/api/admin/files/types/${t.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('Tipo de configuración eliminado exitosamente.');
        loadTypes();
        loadStats();
      } else {
        showToast(data.mensaje || 'No se pudo eliminar el tipo.', 'error');
      }
    } catch (_) {
      showToast('Error de red al eliminar tipo', 'error');
    }
  };

  // Safe Array Wrappers to prevent runtime TypeError if backend returns non-array or unexpected shape
  const safeConfigs = Array.isArray(configs) ? configs : [];
  const safeOperators = Array.isArray(operators) ? operators : [];
  const safeTypes = Array.isArray(types) ? types : [];
  const safeWallpapers = Array.isArray(premiumWallpapers) ? premiumWallpapers : [];
  const safeDeliveries = Array.isArray(deliveries) ? deliveries : [];

  // Filtered configurations
  const filteredConfigs = safeConfigs.filter(c => {
    const matchesSearch = !searchQuery.trim() ||
      (c.nombre && c.nombre.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (c.notas && c.notas.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (c.operador_nombre && c.operador_nombre.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesOperator = filterOperator === 'all' ||
      (filterOperator === 'none' && !c.operador_id) ||
      (c.operador_id && String(c.operador_id) === filterOperator);

    const matchesType = filterType === 'all' || String(c.tipo_id) === filterType;

    const matchesState = filterState === 'all' ||
      (filterState === 'active' && c.activo === 1) ||
      (filterState === 'inactive' && c.activo === 0);

    return matchesSearch && matchesOperator && matchesType && matchesState;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-2xl border flex items-center gap-3 animate-fade-in ${
            toastMessage.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/50 text-rose-200'
              : toastMessage.type === 'info'
              ? 'bg-indigo-950/90 border-indigo-500/50 text-indigo-200'
              : 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
          }`}
        >
          {toastMessage.type === 'error' ? (
            <AlertTriangle className="w-5 h-5 text-rose-400" />
          ) : toastMessage.type === 'info' ? (
            <Sparkles className="w-5 h-5 text-indigo-400" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          )}
          <span className="text-xs font-semibold">{toastMessage.text}</span>
        </div>
      )}

      {/* TOP HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 rounded-2xl">
              <FileCode className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <span>Módulo de Archivos (.dark)</span>
                <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-sm">
                  Dark Tunnel
                </span>
              </h2>
              <p className="text-slate-400 text-xs mt-0.5">
                Genera archivos .dark cifrados al instante con expiración dinámica por horas para wallpapers premium
              </p>
            </div>
          </div>
        </div>

        {/* API Health & Quick Actions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Health status badge */}
          <div
            className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 text-xs font-medium cursor-pointer transition ${
              health?.ok
                ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300 hover:bg-emerald-950/60'
                : 'bg-rose-950/40 border-rose-500/30 text-rose-300 hover:bg-rose-950/60'
            }`}
            onClick={() => setShowVpsSettingsModal(true)}
            title={health?.ok ? `API Online en ${health.apiUrl} (${health.latencyMs}ms) - Clic para configurar` : `Sin conexión: ${health?.error || 'Clic para configurar API VPS'}`}
          >
            <div className={`w-2 h-2 rounded-full ${health?.ok ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
            <span>{isPinging ? 'Comprobando...' : health?.ok ? `VPS Online (${health.latencyMs}ms)` : 'VPS Desconectada'}</span>
            <Settings className="w-3.5 h-3.5 text-slate-400 hover:text-white" />
          </div>

          <button
            onClick={() => setShowVpsSettingsModal(true)}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
            title="Configurar URL y API Key de la API Python FastAPI en la VPS"
          >
            <Server className="w-3.5 h-3.5 text-indigo-400" />
            <span>Configurar API VPS</span>
          </button>

          <button
            onClick={openImportModal}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
            title="Importar un archivo .dark existente para descifrarlo con la VPS"
          >
            <Upload className="w-3.5 h-3.5 text-indigo-400" />
            <span>Importar .dark</span>
          </button>

          <button
            onClick={openNewConfigModal}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Configuración</span>
          </button>
        </div>
      </div>

      {/* METRICS BANNER */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Configs</p>
          <p className="text-2xl font-bold text-white mt-1">{stats?.totalConfigs ?? safeConfigs.length}</p>
          <span className="text-[10px] text-slate-500">Plantillas guardadas</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">Activas</p>
          <p className="text-2xl font-bold text-emerald-300 mt-1">{stats?.activeConfigs ?? safeConfigs.filter(c => c.activo === 1).length}</p>
          <span className="text-[10px] text-slate-500">Listas para Flutter</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-indigo-400 uppercase tracking-wider">Total Entregas</p>
          <p className="text-2xl font-bold text-indigo-300 mt-1">{stats?.totalDeliveries ?? 0}</p>
          <span className="text-[10px] text-slate-500">Archivos generados</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-purple-400 uppercase tracking-wider">Últimas 24h</p>
          <p className="text-2xl font-bold text-purple-300 mt-1">{stats?.deliveriesLast24h ?? 0}</p>
          <span className="text-[10px] text-slate-500">Descargas de hoy</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-sky-400 uppercase tracking-wider">Operadores</p>
          <p className="text-2xl font-bold text-sky-300 mt-1">{stats?.totalOperators ?? safeOperators.length}</p>
          <span className="text-[10px] text-slate-500">Redes móviles</span>
        </div>

        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">Tipos de Túnel</p>
          <p className="text-2xl font-bold text-amber-300 mt-1">{stats?.totalTypes ?? safeTypes.length}</p>
          <span className="text-[10px] text-slate-500">V2Ray, SSH, etc.</span>
        </div>
      </div>

      {/* SUB-TABS NAVIGATION */}
      <div className="flex border-b border-slate-800 gap-2 overflow-x-auto pb-px">
        <button
          onClick={() => setSubTab('configs')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-semibold transition border-b-2 -mb-px ${
            subTab === 'configs'
              ? 'border-indigo-500 text-indigo-300 bg-slate-900/80'
              : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-900/30'
          }`}
        >
          <FileCode className="w-4 h-4" />
          <span>Configuraciones .dark</span>
          <span className="px-1.5 py-0.5 rounded-md bg-slate-800 text-[10px] text-slate-300 font-mono">
            {safeConfigs.length}
          </span>
        </button>

        <button
          onClick={() => setSubTab('operators')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-semibold transition border-b-2 -mb-px ${
            subTab === 'operators'
              ? 'border-indigo-500 text-indigo-300 bg-slate-900/80'
              : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-900/30'
          }`}
        >
          <Radio className="w-4 h-4" />
          <span>Operadores Móviles</span>
          <span className="px-1.5 py-0.5 rounded-md bg-slate-800 text-[10px] text-slate-300 font-mono">
            {safeOperators.length}
          </span>
        </button>

        <button
          onClick={() => setSubTab('types')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-semibold transition border-b-2 -mb-px ${
            subTab === 'types'
              ? 'border-indigo-500 text-indigo-300 bg-slate-900/80'
              : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-900/30'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Tipos de Configuración</span>
          <span className="px-1.5 py-0.5 rounded-md bg-slate-800 text-[10px] text-slate-300 font-mono">
            {safeTypes.length}
          </span>
        </button>

        <button
          onClick={() => setSubTab('global_replace')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-semibold transition border-b-2 -mb-px ${
            subTab === 'global_replace'
              ? 'border-indigo-500 text-indigo-300 bg-slate-900/80'
              : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-900/30'
          }`}
        >
          <Repeat className="w-4 h-4 text-emerald-400" />
          <span>Reemplazo Global</span>
          <span className="px-1.5 py-0.5 rounded-md bg-emerald-950/60 text-[10px] text-emerald-300 font-mono border border-emerald-500/30">
            {globalParams?.allItems?.length ?? 'Auto'}
          </span>
        </button>



        <button
          onClick={() => setSubTab('history')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-semibold transition border-b-2 -mb-px ${
            subTab === 'history'
              ? 'border-indigo-500 text-indigo-300 bg-slate-900/80'
              : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-900/30'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Historial de Entregas</span>
          <span className="px-1.5 py-0.5 rounded-md bg-slate-800 text-[10px] text-slate-300 font-mono">
            {deliveriesTotal}
          </span>
        </button>

        <button
          onClick={() => setSubTab('vps_settings')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-semibold transition border-b-2 -mb-px ${
            subTab === 'vps_settings'
              ? 'border-indigo-500 text-indigo-300 bg-slate-900/80'
              : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-900/30'
          }`}
        >
          <Server className="w-4 h-4" />
          <span>Ajustes API VPS</span>
          <span className={`w-2 h-2 rounded-full ${health?.ok ? 'bg-emerald-400' : 'bg-rose-500'}`} />
        </button>
      </div>

      {/* ======================================================================= */}
      {/* SUBTAB 1: CONFIGURACIONES .DARK */}
      {/* ======================================================================= */}
      {subTab === 'configs' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-3 sm:p-4 flex flex-col md:flex-row gap-3 items-center justify-between">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Buscar por nombre, notas, operador..."
                className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto flex-wrap sm:flex-nowrap">
              {/* Operator filter */}
              <select
                value={filterOperator}
                onChange={e => setFilterOperator(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
              >
                <option value="all">📶 Todos los Operadores</option>
                <option value="none">🌐 Sin Operador / Global</option>
                {safeOperators.map(op => (
                  <option key={op.id} value={op.id}>
                    {op.bandera ? op.bandera + ' ' : ''}{op.nombre}{op.pais ? ` (${op.pais})` : ''}
                  </option>
                ))}
              </select>

              {/* Type filter */}
              <select
                value={filterType}
                onChange={e => setFilterType(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
              >
                <option value="all">⚡ Todos los Tipos</option>
                {safeTypes.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.nombre} ({t.codigo})
                  </option>
                ))}
              </select>

              {/* State filter */}
              <select
                value={filterState}
                onChange={e => setFilterState(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
              >
                <option value="all">Estado: Todos</option>
                <option value="active">Solo Activos</option>
                <option value="inactive">Solo Inactivos</option>
              </select>
            </div>
          </div>

          {/* Config Cards Grid */}
          {filteredConfigs.length === 0 ? (
            <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-12 text-center space-y-3">
              <FileCode className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-base font-bold text-white">No se encontraron configuraciones .dark</h3>
              <p className="text-slate-400 text-xs max-w-md mx-auto">
                {safeConfigs.length === 0
                  ? 'Aún no has creado configuraciones. Crea tu primera plantilla o importa un archivo .dark existente.'
                  : 'No hay configuraciones que coincidan con los filtros de búsqueda aplicados.'}
              </p>
              <div className="pt-2 flex justify-center gap-3">
                <button
                  onClick={openNewConfigModal}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Crear Configuración</span>
                </button>
                <button
                  onClick={openImportModal}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  <span>Importar .dark</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredConfigs.map(cfg => {
                const isUnlimited = cfg.limite_entregas <= 0;
                const isExhausted = !isUnlimited && cfg.total_entregas >= cfg.limite_entregas;
                const linkedCount = cfg.wallpapers_vinculados?.length || 0;

                // Extract summary editable fields
                let rawObj: any = {};
                try {
                  rawObj = JSON.parse(cfg.config_json);
                } catch (_) {}

                const ipAddress = getNestedValue(
                  rawObj,
                  'encryptedLockedConfig.EncryptedLockedConfig.V2RayConfig.EncryptedConfig.outbounds[0].settings.vnext[0].address'
                ) || '153.75.230.42';

                const hostHeader = getNestedValue(
                  rawObj,
                  'encryptedLockedConfig.EncryptedLockedConfig.V2RayConfig.EncryptedConfig.outbounds[0].streamSettings.wsSettings.headers.Host'
                ) || 'rayvps2.jmdeveloper19.online';

                const sniServer = getNestedValue(
                  rawObj,
                  'encryptedLockedConfig.EncryptedLockedConfig.V2RayConfig.EncryptedConfig.outbounds[0].streamSettings.tlsSettings.serverName'
                ) || 'm.nequi.co';

                return (
                  <div
                    key={cfg.id}
                    className={`bg-slate-900/60 border rounded-2xl p-5 space-y-4 transition flex flex-col justify-between ${
                      cfg.activo === 1 ? 'border-slate-800/80 hover:border-slate-700' : 'border-rose-950/40 bg-slate-950/40 opacity-75'
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Card Header: Badges & Toggle */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          {cfg.operador_nombre ? (
                            <span
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white flex items-center gap-1.5 shadow-sm"
                              style={{ backgroundColor: cfg.operador_color || '#6366f1' }}
                            >
                              <span>{cfg.operador_bandera || '📱'}</span>
                              <span>{cfg.operador_nombre}</span>
                              {cfg.operador_pais && (
                                <span className="text-[10px] opacity-80 font-normal">({cfg.operador_pais})</span>
                              )}
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-800 text-slate-300 border border-slate-700/60 flex items-center gap-1">
                              <Globe className="w-3 h-3 text-slate-400" />
                              <span>Global / Todos</span>
                            </span>
                          )}

                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                            {cfg.tipo_codigo || 'V2RAY_VMESS'}
                          </span>

                          {cfg.es_manual === 1 && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30 flex items-center gap-1 shadow-sm">
                              <span>🛠️</span>
                              <span>Manual ({cfg.tiempo_espera_horas || 8}h)</span>
                            </span>
                          )}
                        </div>

                        {/* Active Switch */}
                        <button
                          type="button"
                          onClick={() => handleToggleActive(cfg)}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            cfg.activo === 1 ? 'bg-emerald-600' : 'bg-slate-700'
                          }`}
                          title={cfg.activo === 1 ? 'Activa: Entregando a Flutter' : 'Inactiva'}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                              cfg.activo === 1 ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Title & Notes */}
                      <div>
                        <h4 className="text-base font-bold text-white truncate" title={cfg.nombre}>
                          {cfg.nombre}
                        </h4>
                        {cfg.notas && (
                          <p className="text-xs text-slate-400 line-clamp-2 mt-0.5">
                            {cfg.notas}
                          </p>
                        )}
                      </div>

                      {/* Quick Editable Config Summary */}
                      <div className="bg-slate-950/80 rounded-xl p-3 border border-slate-800/80 space-y-1.5 text-[11px] font-mono">
                        <div className="flex items-center justify-between text-slate-400">
                          <span className="text-slate-500">IP / Host:</span>
                          <span className="text-indigo-300 font-semibold truncate max-w-[170px]" title={ipAddress}>
                            {ipAddress}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-slate-400">
                          <span className="text-slate-500">SNI / Server:</span>
                          <span className="text-purple-300 truncate max-w-[170px]" title={sniServer}>
                            {sniServer}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-slate-400">
                          <span className="text-slate-500">WebSocket Host:</span>
                          <span className="text-sky-300 truncate max-w-[170px]" title={hostHeader}>
                            {hostHeader}
                          </span>
                        </div>
                      </div>

                      {/* Metrics: Entregas & Wallpapers */}
                      <div className="flex items-center justify-between pt-1 text-xs">
                        <div className="flex items-center gap-1.5">
                          <Download className="w-3.5 h-3.5 text-slate-400" />
                          <span className="text-slate-400">Entregas:</span>
                          <span className={`font-bold ${isExhausted ? 'text-rose-400' : 'text-white'}`}>
                            {cfg.total_entregas} {isUnlimited ? '' : `/ ${cfg.limite_entregas}`}
                          </span>
                          {isExhausted && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 font-bold">
                              AGOTADA
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <span className="text-slate-500 text-[11px]">
                            {linkedCount === 0 ? 'Sin wallpapers' : `${linkedCount} wallpaper${linkedCount > 1 ? 's' : ''}`}
                          </span>
                        </div>
                      </div>

                      {/* Wallpapers Association Preview */}
                      {cfg.wallpapers_vinculados && Array.isArray(cfg.wallpapers_vinculados) && cfg.wallpapers_vinculados.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span className="font-semibold text-slate-300 flex items-center gap-1">
                              <Layers className="w-3 h-3 text-indigo-400" />
                              Asociado a Wallpapers:
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                            {cfg.wallpapers_vinculados.map((w, idx) => (
                              <div
                                key={idx}
                                className="flex items-center gap-1.5 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 rounded-lg px-2 py-1 text-[11px] text-slate-200"
                                title={`${w.nombre || `Wallpaper #${w.wallpaper_id}`} - Duración: ${w.horas_duracion}h`}
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                                <span className="truncate max-w-[110px]">{w.nombre || `#${w.wallpaper_id}`}</span>
                                <span className="text-[10px] font-bold text-amber-300 bg-amber-500/20 px-1 py-0.2 rounded">
                                  {w.horas_duracion}h
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Card Actions Footer */}
                    <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openTestModal(cfg)}
                          className="px-2.5 py-1.5 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                          title="Probar cifrado en VPS y descargar archivo .dark de prueba"
                        >
                          <Zap className="w-3.5 h-3.5 text-indigo-400" />
                          <span>Probar (.dark)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openWallpaperAsocModal(cfg)}
                          className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/60 rounded-xl text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                          title="Vincular a wallpapers premium y configurar horas de duración"
                        >
                          <Layers className="w-3.5 h-3.5 text-slate-400" />
                          <span>Wallpapers</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDuplicateConfig(cfg)}
                          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
                          title="Duplicar plantilla"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditConfigModal(cfg)}
                          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
                          title="Editar campos de configuración"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteConfig(cfg)}
                          className="p-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 rounded-lg transition"
                          title="Eliminar configuración"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================================= */}
      {/* SUBTAB 2: OPERADORES MÓVILES */}
      {/* ======================================================================= */}
      {subTab === 'operators' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>Operadores Móviles Clasificados por País</span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-mono">
                  {safeOperators.length} operadores
                </span>
              </h3>
              <p className="text-slate-400 text-xs mt-0.5">
                Organiza y clasifica tus operadores con banderas por país (Movistar Colombia 🇨🇴, MOVISTAR MX 🇲🇽, Claro, Telcel, Tigo, etc.)
              </p>
            </div>
            <button
              onClick={openNewOperatorModal}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/20 cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Operador</span>
            </button>
          </div>

          {/* Country Classification Filter Pills */}
          {(() => {
            const countryCounts: Record<string, { count: number; bandera: string }> = {};
            safeOperators.forEach(op => {
              const p = op.pais || 'Colombia';
              const b = op.bandera || '🇨🇴';
              if (!countryCounts[p]) countryCounts[p] = { count: 0, bandera: b };
              countryCounts[p].count += 1;
            });
            const countries = Object.keys(countryCounts).sort();

            return (
              <div className="flex items-center gap-2 overflow-x-auto pb-2 pt-1 border-b border-slate-800/80">
                <button
                  onClick={() => setOperatorCountryFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 flex items-center gap-1.5 ${
                    operatorCountryFilter === 'all'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-900/80 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Todos los Países</span>
                  <span className="px-1.5 py-0.2 rounded-md bg-black/30 text-[10px] font-mono">
                    {safeOperators.length}
                  </span>
                </button>

                {countries.map(country => {
                  const info = countryCounts[country];
                  const isSelected = operatorCountryFilter === country;
                  return (
                    <button
                      key={country}
                      onClick={() => setOperatorCountryFilter(country)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'bg-slate-900/80 text-slate-300 hover:text-white border border-slate-800'
                      }`}
                    >
                      <span className="text-sm">{info.bandera}</span>
                      <span>{country}</span>
                      <span className="px-1.5 py-0.2 rounded-md bg-black/30 text-[10px] font-mono">
                        {info.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })()}

          {/* Operators Grid */}
          {(() => {
            const displayed =
              operatorCountryFilter === 'all'
                ? safeOperators
                : safeOperators.filter(op => (op.pais || 'Colombia') === operatorCountryFilter);

            if (displayed.length === 0) {
              return (
                <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-8 text-center space-y-2">
                  <Radio className="w-8 h-8 text-slate-600 mx-auto" />
                  <p className="text-white text-sm font-semibold">No hay operadores para este país</p>
                  <button
                    onClick={openNewOperatorModal}
                    className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar Operador en {operatorCountryFilter}</span>
                  </button>
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {displayed.map(op => (
                  <div
                    key={op.id}
                    className="bg-slate-900/60 border border-slate-800/80 hover:border-slate-700/80 rounded-2xl p-4 space-y-3 flex flex-col justify-between transition"
                  >
                    <div className="space-y-2.5">
                      {/* Country Flag Badge & Status */}
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-semibold text-slate-200 flex items-center gap-1.5 shadow-sm">
                          <span className="text-sm">{op.bandera || '🇨🇴'}</span>
                          <span>{op.pais || 'Colombia'}</span>
                          {op.pais_codigo && (
                            <span className="text-[9px] text-slate-400 font-mono">[{op.pais_codigo}]</span>
                          )}
                        </span>

                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                            op.activo === 1
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : 'bg-slate-800 text-slate-500'
                          }`}
                        >
                          {op.activo === 1 ? 'Activo' : 'Inactivo'}
                        </span>
                      </div>

                      {/* Operator Name with Color Ring */}
                      <h4 className="text-base font-bold text-white flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/20 shadow-sm shrink-0"
                          style={{ backgroundColor: op.color || '#6366f1' }}
                        />
                        <span className="truncate">{op.nombre}</span>
                      </h4>

                      <div className="bg-slate-950/60 rounded-xl p-2.5 space-y-1.5 border border-slate-800/60 text-xs">
                        <div className="flex items-center justify-between text-slate-400">
                          <span>Configs vinculadas:</span>
                          <span className="font-bold text-indigo-300 font-mono">{op.total_configs || 0}</span>
                        </div>
                        <div className="flex items-center justify-between text-slate-400">
                          <span>Orden de visualización:</span>
                          <span className="font-mono text-slate-300">#{op.orden}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                      <span className="text-[10px] text-slate-500 font-mono">ID #{op.id}</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditOperatorModal(op)}
                          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
                          title="Editar operador, país y bandera"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-indigo-400" />
                        </button>
                        <button
                          onClick={() => handleDeleteOperator(op)}
                          className="p-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 rounded-lg transition"
                          title="Eliminar operador"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* ======================================================================= */}
      {/* SUBTAB 3: TIPOS DE CONFIGURACIÓN */}
      {/* ======================================================================= */}
      {subTab === 'types' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>Tipos de Configuración y Protocolos</span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-mono">
                  {safeTypes.length} protocolos
                </span>
              </h3>
              <p className="text-slate-400 text-xs mt-0.5">
                V2Ray/VMESS, SSH, SSL, Direct, HCR, BHTTP, UDP, SlowDNS y crea tus propios protocolos dinámicos con campos JSON mapeados.
              </p>
            </div>
            <button
              onClick={openNewTypeModal}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/20 transition cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Tipo de Configuración</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {safeTypes.map(t => {
              let campos: CampoEditable[] = [];
              try {
                campos = typeof t.campos_editables === 'string' ? JSON.parse(t.campos_editables) : (t.campos_editables || []);
              } catch (_) {}

              return (
                <div key={t.id} className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                          <span>{t.nombre}</span>
                          <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-mono font-bold">
                            {t.codigo}
                          </span>
                        </h4>
                        {t.descripcion && <p className="text-xs text-slate-400 mt-0.5">{t.descripcion}</p>}
                      </div>
                      <span className="text-xs font-semibold text-slate-400 bg-slate-800 px-2.5 py-1 rounded-xl shrink-0">
                        {t.total_configs || 0} configs
                      </span>
                    </div>

                    {/* Fields list */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-300 uppercase tracking-wider text-[10px]">
                        Campos Editables Mapeados ({campos.length}):
                      </p>
                      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                        {campos.map((c, i) => (
                          <div key={i} className="bg-slate-950 p-2 rounded-xl border border-slate-800/80 text-xs space-y-0.5">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-white text-[11px]">{c.etiqueta || c.clave}</span>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-slate-800 text-slate-400">
                                  {c.tipo || 'text'}
                                </span>
                                <span className="text-[10px] font-mono text-purple-400 bg-purple-950/40 px-1.5 py-0.2 rounded">
                                  {c.clave}
                                </span>
                              </div>
                            </div>
                            <p className="text-[10px] font-mono text-slate-400 truncate" title={c.ruta}>
                              Ruta: {c.ruta}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Type actions footer */}
                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 font-mono">ID #{t.id}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => openEditTypeModal(t)}
                        className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                        title="Editar tipo y campos editables"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Editar</span>
                      </button>
                      <button
                        onClick={() => handleDeleteType(t)}
                        disabled={(t.total_configs || 0) > 0}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
                          (t.total_configs || 0) > 0
                            ? 'bg-slate-900 text-slate-600 cursor-not-allowed'
                            : 'bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 cursor-pointer'
                        }`}
                        title={(t.total_configs || 0) > 0 ? `No se puede eliminar: tiene ${t.total_configs} config(s)` : 'Eliminar tipo'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* SUBTAB: REEMPLAZO GLOBAL Y DETECCIÓN DE PARÁMETROS */}
      {/* ======================================================================= */}
      {subTab === 'global_replace' && (
        <div className="space-y-6">
          {/* Header & Description */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Repeat className="w-5 h-5 text-emerald-400" />
                <span>Detector y Reemplazo Masivo de Parámetros Globales</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-mono">
                  {globalParams?.allItems?.length ?? 0} parámetros en uso
                </span>
              </h3>
              <p className="text-slate-400 text-xs mt-0.5">
                Detecta automáticamente UUIDs, IPs de servidores/VPS, dominios/SNI, usuarios y contraseñas SSH/SSL en todas tus configuraciones y sustitúyelos en lote con un solo clic.
              </p>
            </div>
            <button
              onClick={loadGlobalParams}
              disabled={loadingGlobalParams}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer self-start sm:self-auto"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${loadingGlobalParams ? 'animate-spin' : ''}`} />
              <span>{loadingGlobalParams ? 'Escaneando...' : 'Actualizar Detección'}</span>
            </button>
          </div>

          {/* Quick Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div
              onClick={() => setGlobalParamCategoryFilter('uuid')}
              className={`bg-slate-900/60 border rounded-2xl p-4 cursor-pointer transition hover:border-violet-500/50 ${
                globalParamCategoryFilter === 'uuid' ? 'border-violet-500 bg-violet-950/20' : 'border-slate-800/80'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-violet-400 uppercase tracking-wider">UUIDs</span>
                <Key className="w-4 h-4 text-violet-400" />
              </div>
              <p className="text-2xl font-bold text-white mt-1">
                {globalParams?.summary?.totalUuids ?? 0}
              </p>
              <span className="text-[10px] text-slate-500">Identificadores V2Ray / VMESS</span>
            </div>

            <div
              onClick={() => setGlobalParamCategoryFilter('ip')}
              className={`bg-slate-900/60 border rounded-2xl p-4 cursor-pointer transition hover:border-blue-500/50 ${
                globalParamCategoryFilter === 'ip' ? 'border-blue-500 bg-blue-950/20' : 'border-slate-800/80'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-blue-400 uppercase tracking-wider">IPs / Servidores</span>
                <Server className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-2xl font-bold text-white mt-1">
                {globalParams?.summary?.totalIps ?? 0}
              </p>
              <span className="text-[10px] text-slate-500">Direcciones de máquinas y proxies</span>
            </div>

            <div
              onClick={() => setGlobalParamCategoryFilter('domain')}
              className={`bg-slate-900/60 border rounded-2xl p-4 cursor-pointer transition hover:border-emerald-500/50 ${
                globalParamCategoryFilter === 'domain' ? 'border-emerald-500 bg-emerald-950/20' : 'border-slate-800/80'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">Dominios / SNI</span>
                <Globe className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold text-white mt-1">
                {globalParams?.summary?.totalDomains ?? 0}
              </p>
              <span className="text-[10px] text-slate-500">Bugs Hosts, TLS SNI, WS Host</span>
            </div>

            <div
              onClick={() => setGlobalParamCategoryFilter('credentials')}
              className={`bg-slate-900/60 border rounded-2xl p-4 cursor-pointer transition hover:border-amber-500/50 ${
                globalParamCategoryFilter === 'credentials' ? 'border-amber-500 bg-amber-950/20' : 'border-slate-800/80'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">Usuarios / Claves</span>
                <Shield className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-2xl font-bold text-white mt-1">
                {globalParams?.summary?.totalCredentials ?? 0}
              </p>
              <span className="text-[10px] text-slate-500">Credenciales SSH, SSL y SlowDNS</span>
            </div>
          </div>

          {/* Quick Custom Search & Replace Form */}
          <div className="bg-gradient-to-r from-slate-900/90 via-slate-900/60 to-indigo-950/40 border border-indigo-500/30 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
                <Repeat className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Reemplazo Directo / Búsqueda Libre en Todas las Configs</h4>
                <p className="text-slate-400 text-xs">
                  Escribe cualquier valor actual (IP vieja, UUID anterior, usuario o dominio) y el nuevo valor para actualizar todas las configuraciones vinculadas.
                </p>
              </div>
            </div>

            <form onSubmit={handleStartCustomReplace} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4">
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Valor Actual a Buscar *
                </label>
                <input
                  type="text"
                  required
                  value={customOldVal}
                  onChange={e => setCustomOldVal(e.target.value)}
                  placeholder="Ej. 153.75.230.42 o fb2a44a3-..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none focus:border-indigo-500"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Nuevo Valor de Reemplazo *
                </label>
                <input
                  type="text"
                  required
                  value={customNewVal}
                  onChange={e => setCustomNewVal(e.target.value)}
                  placeholder="Ej. 198.51.100.25 o nuevo-uuid-aqui"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none focus:border-indigo-500"
                />
              </div>

              <div className="md:col-span-4 flex items-center gap-2">
                <button
                  type="submit"
                  className="w-full px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 cursor-pointer h-9"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Revisar y Reemplazar</span>
                </button>
              </div>

              <div className="md:col-span-12">
                <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={customUpdateNames}
                    onChange={e => setCustomUpdateNames(e.target.checked)}
                    className="rounded text-indigo-600 focus:ring-0"
                  />
                  <span>Actualizar también el nombre de la configuración si incluye este texto</span>
                </label>
              </div>
            </form>
          </div>

          {/* Filter Bar & Category Buttons */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  onClick={() => setGlobalParamCategoryFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 ${
                    globalParamCategoryFilter === 'all'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-900/80 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  Todos ({globalParams?.allItems?.length ?? 0})
                </button>

                <button
                  onClick={() => setGlobalParamCategoryFilter('uuid')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 flex items-center gap-1.5 ${
                    globalParamCategoryFilter === 'uuid'
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'bg-slate-900/80 text-violet-300 hover:text-white border border-slate-800'
                  }`}
                >
                  <Key className="w-3 h-3" />
                  <span>UUIDs ({globalParams?.uuids?.length ?? 0})</span>
                </button>

                <button
                  onClick={() => setGlobalParamCategoryFilter('ip')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 flex items-center gap-1.5 ${
                    globalParamCategoryFilter === 'ip'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-900/80 text-blue-300 hover:text-white border border-slate-800'
                  }`}
                >
                  <Server className="w-3 h-3" />
                  <span>IPs / VPS ({globalParams?.ips?.length ?? 0})</span>
                </button>

                <button
                  onClick={() => setGlobalParamCategoryFilter('domain')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 flex items-center gap-1.5 ${
                    globalParamCategoryFilter === 'domain'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-900/80 text-emerald-300 hover:text-white border border-slate-800'
                  }`}
                >
                  <Globe className="w-3 h-3" />
                  <span>Dominios / SNI ({globalParams?.domains?.length ?? 0})</span>
                </button>

                <button
                  onClick={() => setGlobalParamCategoryFilter('credentials')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 flex items-center gap-1.5 ${
                    globalParamCategoryFilter === 'credentials'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-slate-900/80 text-amber-300 hover:text-white border border-slate-800'
                  }`}
                >
                  <Shield className="w-3 h-3" />
                  <span>Usuarios / Claves ({globalParams?.credentials?.length ?? 0})</span>
                </button>

                <button
                  onClick={() => setGlobalParamCategoryFilter('payload')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 flex items-center gap-1.5 ${
                    globalParamCategoryFilter === 'payload'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'bg-slate-900/80 text-purple-300 hover:text-white border border-slate-800'
                  }`}
                >
                  <Code className="w-3 h-3" />
                  <span>Payloads ({globalParams?.payloads?.length ?? 0})</span>
                </button>

                <button
                  onClick={() => setGlobalParamCategoryFilter('port')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 flex items-center gap-1.5 ${
                    globalParamCategoryFilter === 'port'
                      ? 'bg-slate-700 text-white shadow-sm'
                      : 'bg-slate-900/80 text-slate-300 hover:text-white border border-slate-800'
                  }`}
                >
                  <Zap className="w-3 h-3" />
                  <span>Puertos ({globalParams?.ports?.length ?? 0})</span>
                </button>
              </div>

              {/* Text Search in params */}
              <div className="relative min-w-[240px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={globalParamSearch}
                  onChange={e => setGlobalParamSearch(e.target.value)}
                  placeholder="Buscar parámetro o IP..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Parameter Items List */}
            {(() => {
              let list: DetectedParamItem[] = [];
              if (!globalParams) {
                list = [];
              } else if (globalParamCategoryFilter === 'uuid') {
                list = globalParams.uuids;
              } else if (globalParamCategoryFilter === 'ip') {
                list = globalParams.ips;
              } else if (globalParamCategoryFilter === 'domain') {
                list = globalParams.domains;
              } else if (globalParamCategoryFilter === 'credentials') {
                list = globalParams.credentials;
              } else if (globalParamCategoryFilter === 'payload') {
                list = globalParams.payloads;
              } else if (globalParamCategoryFilter === 'port') {
                list = globalParams.ports;
              } else {
                list = globalParams.allItems;
              }

              if (globalParamSearch.trim()) {
                const q = globalParamSearch.toLowerCase();
                list = list.filter(
                  item =>
                    item.value.toLowerCase().includes(q) ||
                    item.typeLabel.toLowerCase().includes(q) ||
                    item.locations.some(l => l.toLowerCase().includes(q)) ||
                    item.configs.some(c => c.nombre.toLowerCase().includes(q) || c.operador_nombre.toLowerCase().includes(q))
                );
              }

              if (loadingGlobalParams && list.length === 0) {
                return (
                  <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-12 text-center space-y-3">
                    <RefreshCw className="w-8 h-8 text-emerald-400 animate-spin mx-auto" />
                    <p className="text-white text-sm font-semibold">Escaneando configuraciones y extrayendo parámetros...</p>
                  </div>
                );
              }

              if (list.length === 0) {
                return (
                  <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-10 text-center space-y-2">
                    <CheckCircle className="w-8 h-8 text-slate-600 mx-auto" />
                    <h4 className="text-white text-sm font-bold">No se encontraron parámetros con los filtros actuales</h4>
                    <p className="text-slate-400 text-xs max-w-md mx-auto">
                      Intenta seleccionar otra categoría o limpia el campo de búsqueda.
                    </p>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {list.map((item, idx) => {
                    const isUuid = item.type === 'uuid';
                    const isIp = item.type === 'ip';
                    const isDomain = item.type === 'domain';
                    const isCred = item.type === 'user' || item.type === 'password';

                    const badgeColor = isUuid
                      ? 'bg-violet-500/10 text-violet-400 border-violet-500/20'
                      : isIp
                      ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                      : isDomain
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      : isCred
                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                      : 'bg-slate-800 text-slate-300 border-slate-700';

                    return (
                      <div
                        key={`${item.type}_${item.value}_${idx}`}
                        className="bg-slate-900/70 border border-slate-800/90 hover:border-slate-700 rounded-2xl p-4 space-y-3 flex flex-col justify-between transition shadow-md"
                      >
                        <div className="space-y-2.5">
                          {/* Item Type & Occurrences Counter */}
                          <div className="flex items-center justify-between gap-2">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border flex items-center gap-1.5 ${badgeColor}`}>
                              {isUuid && <Key className="w-3 h-3" />}
                              {isIp && <Server className="w-3 h-3" />}
                              {isDomain && <Globe className="w-3 h-3" />}
                              {isCred && <Shield className="w-3 h-3" />}
                              <span>{item.typeLabel}</span>
                            </span>

                            <span className="px-2.5 py-0.5 rounded-full bg-slate-950 text-slate-300 border border-slate-800 text-[10px] font-mono font-semibold">
                              Presente en {item.count} {item.count === 1 ? 'config' : 'configs'}
                            </span>
                          </div>

                          {/* Param Value Display with Copy Button */}
                          <div className="bg-slate-950 rounded-xl p-2.5 border border-slate-800/80 flex items-center justify-between gap-2">
                            <span className="font-mono text-xs text-white break-all font-semibold select-all">
                              {item.value}
                            </span>
                            <button
                              onClick={() => copyToClipboard(item.value, `param_${idx}`)}
                              className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition shrink-0"
                              title="Copiar valor"
                            >
                              {copiedKey === `param_${idx}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>

                          {/* Where is it used: list of configs */}
                          <div className="space-y-1.5">
                            <p className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                              Configuraciones que usan este valor:
                            </p>
                            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                              {item.configs.map(cfg => (
                                <span
                                  key={cfg.id}
                                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] text-slate-300"
                                  title={`${cfg.nombre} (${cfg.operador_pais || 'Global'})`}
                                >
                                  <span className="text-xs">{cfg.operador_bandera || '🌐'}</span>
                                  <span className="font-medium truncate max-w-[150px]">{cfg.nombre}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Actions Footer */}
                        <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-500 truncate max-w-[150px]">
                            {item.locations[0] || 'En configuración JSON'}
                          </span>

                          <button
                            onClick={() => openReplaceModal(item)}
                            className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-indigo-600/20 transition cursor-pointer"
                          >
                            <Repeat className="w-3.5 h-3.5" />
                            <span>Reemplazar en Todas ({item.count})</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Solicitudes manuales removidas - gestionadas mediante Soporte & Reportes */}
      {false && (
        <div className="space-y-6">
          {/* Header & Simulator CTA */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                  <MessageSquare className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <span>Solicitudes de Archivos Personalizados (.dark Manuales)</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      SLA: 8 Horas
                    </span>
                  </h3>
                  <p className="text-slate-400 text-xs">
                    Configuraciones que la API de Python no puede autogenerar y requieren creación manual. Solo se permite 1 solicitud a la vez por usuario.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => {
                  setApkSimulatorOpen(true);
                  loadSimActiveRequest(simDeviceId);
                }}
                className="px-3.5 py-2 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/20 transition cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                <span>Simulador APK (Probar Flujo)</span>
              </button>

              <button
                onClick={() => loadManualRequests()}
                disabled={loadingManualRequests}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingManualRequests ? 'animate-spin' : ''}`} />
                <span>Actualizar</span>
              </button>
            </div>
          </div>

          {/* SLA Notice Alert Banner */}
          <div className="p-4 bg-amber-950/20 border border-amber-500/30 rounded-2xl flex items-start gap-3">
            <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <span className="font-bold text-amber-300 block">
                Regla de Negocio y Compromiso de Servicio (SLA):
              </span>
              <p className="text-slate-300 leading-relaxed">
                Al solicitar un archivo manual, el usuario recibe el aviso: <strong className="text-amber-200 font-mono">"Por favor espere en el transcurso de 8 horas para que le den solución"</strong>.
                Solo se permite <strong>una (1) solicitud activa a la vez</strong> por dispositivo. Cuando adjuntes el archivo personalizado y el usuario lo descargue, la solicitud se marcará como completada y el chat/tema se cerrará de inmediato.
              </p>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-3.5">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Solicitudes</p>
              <p className="text-xl font-bold text-white mt-1">{manualCounts.total}</p>
            </div>

            <div className="bg-slate-900/60 border border-amber-500/30 rounded-2xl p-3.5">
              <p className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider flex items-center gap-1">
                <Clock className="w-3 h-3" /> Pendientes
              </p>
              <p className="text-xl font-bold text-amber-300 mt-1">{manualCounts.pendientes}</p>
              <span className="text-[10px] text-amber-400/80">Por atender</span>
            </div>

            <div className="bg-slate-900/60 border border-sky-500/30 rounded-2xl p-3.5">
              <p className="text-[11px] font-semibold text-sky-400 uppercase tracking-wider">En Proceso</p>
              <p className="text-xl font-bold text-sky-300 mt-1">{manualCounts.en_proceso}</p>
              <span className="text-[10px] text-sky-400/80">En desarrollo</span>
            </div>

            <div className="bg-slate-900/60 border border-emerald-500/30 rounded-2xl p-3.5">
              <p className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">Entregados</p>
              <p className="text-xl font-bold text-emerald-300 mt-1">{manualCounts.entregados}</p>
              <span className="text-[10px] text-emerald-400/80">Listo para descarga</span>
            </div>

            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-3.5">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Completados</p>
              <p className="text-xl font-bold text-indigo-300 mt-1">{manualCounts.completados}</p>
              <span className="text-[10px] text-slate-500">Descargados y cerrados</span>
            </div>
          </div>

          {/* Telegram Forum Topics Integration Box */}
          <div className="bg-slate-900/70 border border-indigo-500/30 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-500/10 rounded-xl text-indigo-400">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <span>Sincronización con Temas (Forum Topics) en Telegram</span>
                    {telegramSettings.enabled && telegramSettings.hasToken ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Activo
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-400">
                        Inactivo / Sin Configurar
                      </span>
                    )}
                  </h4>
                  <p className="text-xs text-slate-400">
                    Guarda cada chat como un tema separado en Telegram (ej: <code className="text-indigo-300 font-mono">Juanito - 15/10/2026 (#1)</code>) para no saturar SQLite con conversaciones.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestTelegram}
                  disabled={testingTelegram}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Activity className={`w-3.5 h-3.5 ${testingTelegram ? 'animate-spin text-indigo-400' : 'text-emerald-400'}`} />
                  <span>{testingTelegram ? 'Probando...' : 'Probar Conexión'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2">
              <div className="md:col-span-5">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Telegram Bot Token para Solicitudes Manuales
                </label>
                <div className="relative">
                  <input
                    type={showTelegramToken ? 'text' : 'password'}
                    placeholder="Ej: 8694556189:AAEjzMCjVGj1JJe..."
                    value={telegramSettingsInputToken}
                    onChange={e => setTelegramSettingsInputToken(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl pl-3 pr-9 py-2 text-xs text-white outline-none font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowTelegramToken(!showTelegramToken)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition p-1"
                    title={showTelegramToken ? 'Ocultar Token' : 'Mostrar Token'}
                  >
                    {showTelegramToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="md:col-span-4">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Chat ID Supergrupo con Temas (Normalmente -100...)
                </label>
                <input
                  type="text"
                  placeholder="Ej: -1002345678901"
                  value={telegramSettingsInputChatId}
                  onChange={e => setTelegramSettingsInputChatId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-white outline-none font-mono"
                />
              </div>

              <div className="md:col-span-3 flex items-end">
                <button
                  type="button"
                  onClick={handleSaveTelegramSettings}
                  disabled={savingTelegramSettings}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-600/20 transition cursor-pointer"
                >
                  {savingTelegramSettings ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Guardar Ajustes</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={telegramSettingsInputEnabled}
                  onChange={e => setTelegramSettingsInputEnabled(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 bg-slate-950 border-slate-700"
                />
                <span>Habilitar creación automática de temas y sincronización de mensajes en Telegram</span>
              </label>
            </div>

            {testTelegramResult && (
              <div className={`p-3 rounded-xl text-xs border ${
                testTelegramResult.ok
                  ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200'
                  : 'bg-rose-950/30 border-rose-500/30 text-rose-200'
              }`}>
                {testTelegramResult.ok ? (
                  <div className="space-y-1">
                    <span className="font-bold flex items-center gap-1.5 text-emerald-400">
                      <Check className="w-4 h-4" /> Conexión con Telegram Exitosa
                    </span>
                    <p>
                      Bot: <strong>@{testTelegramResult.bot?.username}</strong> ({testTelegramResult.bot?.first_name}) | Grupo: <strong>{testTelegramResult.chat?.title}</strong>
                      {testTelegramResult.chat?.is_forum && ' (Foro/Temas activados ✓)'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <span className="font-bold flex items-center gap-1.5 text-rose-400">
                      <AlertTriangle className="w-4 h-4" /> Error en Telegram
                    </span>
                    <p>{testTelegramResult.error}</p>
                    {testTelegramResult.recommendation && (
                      <p className="text-slate-400 italic mt-1">Recomendación: {testTelegramResult.recommendation}</p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {[
                { key: 'all', label: 'Todas', count: manualCounts.total },
                { key: 'pendiente', label: 'Pendientes', count: manualCounts.pendientes, color: 'text-amber-300 bg-amber-500/20' },
                { key: 'en_proceso', label: 'En Proceso', count: manualCounts.en_proceso, color: 'text-sky-300 bg-sky-500/20' },
                { key: 'entregado', label: 'Entregados', count: manualCounts.entregados, color: 'text-emerald-300 bg-emerald-500/20' },
                { key: 'completado', label: 'Completados', count: manualCounts.completados, color: 'text-indigo-300 bg-indigo-500/20' },
                { key: 'cancelado', label: 'Cancelados', count: undefined }
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setManualFilterStatus(tab.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition flex items-center gap-1.5 ${
                    manualFilterStatus === tab.key
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                      : 'bg-slate-900/60 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono ${
                      manualFilterStatus === tab.key ? 'bg-indigo-700 text-white' : (tab.color || 'bg-slate-800 text-slate-300')
                    }`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por usuario, device_id..."
                value={manualSearch}
                onChange={e => setManualSearch(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white outline-none"
              />
            </div>
          </div>

          {/* Requests List */}
          {loadingManualRequests ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-2 text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin text-indigo-400" />
              <p className="text-xs">Cargando solicitudes manuales...</p>
            </div>
          ) : manualRequests.length === 0 ? (
            <div className="py-12 px-4 bg-slate-900/40 border border-slate-800 rounded-2xl text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                <Inbox className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-white">No hay solicitudes en esta sección</h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Cuando los usuarios de la APK soliciten un archivo personalizado para un wallpaper manual, aparecerán listados aquí.
              </p>
              <button
                onClick={() => {
                  setApkSimulatorOpen(true);
                  loadSimActiveRequest(simDeviceId);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 shadow-md shadow-indigo-600/20"
              >
                <Smartphone className="w-3.5 h-3.5" /> Probar simulador de APK
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {manualRequests.map(req => {
                const isPending = req.estado === 'pendiente';
                const isInProgress = req.estado === 'en_proceso';
                const isDelivered = req.estado === 'entregado';
                const isCompleted = req.estado === 'completado';
                const isCancelled = req.estado === 'cancelado';

                return (
                  <div
                    key={req.id}
                    className={`bg-slate-900/60 border rounded-2xl p-4 space-y-3 flex flex-col justify-between transition ${
                      isPending
                        ? 'border-amber-500/40 bg-gradient-to-b from-amber-950/10 to-slate-900/80 shadow-lg shadow-amber-500/5'
                        : isDelivered
                        ? 'border-emerald-500/40 bg-gradient-to-b from-emerald-950/10 to-slate-900/80'
                        : isCompleted
                        ? 'border-indigo-500/30 opacity-85'
                        : 'border-slate-800/80'
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Top Header: User Name & Status Badge */}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-sm text-white">{req.usuario_nombre}</span>
                            <span className="text-[10px] text-slate-500 font-mono">#{req.id}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-mono block">
                            📱 {req.device_id.slice(0, 18)}...
                          </span>
                        </div>

                        {/* Status Badge */}
                        {isPending && (
                          <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1 animate-pulse">
                            <Clock className="w-3 h-3" /> Pendiente
                          </span>
                        )}
                        {isInProgress && (
                          <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/40 flex items-center gap-1">
                            <RefreshCw className="w-3 h-3 animate-spin" /> En Proceso
                          </span>
                        )}
                        {isDelivered && (
                          <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Archivo Listo
                          </span>
                        )}
                        {isCompleted && (
                          <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 flex items-center gap-1">
                            <CheckCheck className="w-3 h-3" /> Descargado
                          </span>
                        )}
                        {isCancelled && (
                          <span className="px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                            Cancelada
                          </span>
                        )}
                      </div>

                      {/* Associated Wallpaper & Operator */}
                      <div className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl space-y-2">
                        <div className="flex items-center gap-2">
                          {req.wallpaper_url_imagen ? (
                            <img
                              src={req.wallpaper_url_imagen}
                              alt={req.wallpaper_nombre || 'Wallpaper'}
                              className="w-10 h-10 object-cover rounded-lg shrink-0 border border-slate-700"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                              <Sparkles className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <span className="text-xs font-semibold text-white block truncate">
                              {req.wallpaper_nombre || 'Wallpaper Manual'}
                            </span>
                            <span className="text-[11px] text-indigo-300 block truncate">
                              {req.configuracion_nombre || 'Configuración a Medida'}
                            </span>
                          </div>
                        </div>

                        {/* Operator / Country */}
                        <div className="flex items-center gap-1.5 flex-wrap pt-1 text-[11px]">
                          <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 font-medium flex items-center gap-1 border border-slate-700/60">
                            <span>{req.bandera || '🇨🇴'}</span>
                            <span>{req.operador_nombre || 'Operador Móvil'}</span>
                            {req.pais && <span className="text-[10px] text-slate-400">({req.pais})</span>}
                          </span>

                          <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[10px] flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>8h máx</span>
                          </span>
                        </div>
                      </div>

                      {/* User Notes or Contact */}
                      {req.detalles_usuario && (
                        <div className="text-[11px] text-slate-300 bg-slate-950/40 p-2.5 rounded-xl border border-slate-800/60">
                          <span className="font-semibold text-slate-400 block text-[10px] uppercase">Nota del usuario:</span>
                          <p className="line-clamp-2 italic">"{req.detalles_usuario}"</p>
                        </div>
                      )}

                      {/* Telegram Topic Badge */}
                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                        <span className="flex items-center gap-1 text-[10px] text-slate-500">
                          <Clock className="w-3 h-3" /> {req.creado_en}
                        </span>

                        {req.telegram_topic_id ? (
                          <span className="px-2 py-0.5 rounded-md bg-sky-950/40 border border-sky-500/30 text-sky-300 text-[10px] font-mono flex items-center gap-1">
                            <MessageCircle className="w-3 h-3" /> Tema #{req.telegram_topic_id}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-500">Sin tema Telegram</span>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-3 border-t border-slate-800 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openChatModal(req)}
                        className="flex-1 py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Chat {req.total_mensajes ? `(${req.total_mensajes})` : ''}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openDeliverModal(req)}
                        className={`py-1.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          isDelivered || isCompleted
                            ? 'bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-emerald-500/30'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20'
                        }`}
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        <span>{isDelivered || isCompleted ? 'Reemplazar' : 'Adjuntar .dark'}</span>
                      </button>

                      {(isPending || isInProgress) && (
                        <button
                          type="button"
                          onClick={() => handleCloseManualRequest(req.id, 'cancelado')}
                          className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 rounded-lg transition"
                          title="Cancelar Solicitud"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================================= */}
      {/* SUBTAB 4: HISTORIAL DE ENTREGAS */}
      {/* ======================================================================= */}
      {subTab === 'history' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">Historial de Entregas a Flutter</h3>
              <p className="text-slate-400 text-xs">
                Registro de archivos .dark generados en tiempo real tras ver anuncios recompensados
              </p>
            </div>

            {/* History Filters */}
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="text"
                value={historyQuery}
                onChange={e => setHistoryQuery(e.target.value)}
                placeholder="Buscar por config, wallpaper, device..."
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500"
              />

              <select
                value={historyOperator}
                onChange={e => setHistoryOperator(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-1.5 outline-none focus:border-indigo-500"
              >
                <option value="all">Todos los Operadores</option>
                {safeOperators.map(op => (
                  <option key={op.id} value={op.nombre}>
                    {op.bandera ? op.bandera + ' ' : ''}{op.nombre}{op.pais ? ` (${op.pais})` : ''}
                  </option>
                ))}
              </select>

              <select
                value={historyState}
                onChange={e => setHistoryState(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-1.5 outline-none focus:border-indigo-500"
              >
                <option value="all">Estado: Todos</option>
                <option value="ENTREGADO">ENTREGADO</option>
                <option value="SIN_STOCK">SIN_STOCK</option>
                <option value="ERROR_ENCRYPT">ERROR_ENCRYPT</option>
              </select>
            </div>
          </div>

          {/* Deliveries Table */}
          <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-[11px] font-semibold uppercase tracking-wider bg-slate-950/40">
                    <th className="py-3 px-4">Fecha / Hora</th>
                    <th className="py-3 px-4">Configuración</th>
                    <th className="py-3 px-4">Wallpaper</th>
                    <th className="py-3 px-4">Operador</th>
                    <th className="py-3 px-4">Duración</th>
                    <th className="py-3 px-4">Expiración Calculada</th>
                    <th className="py-3 px-4">Device / IP</th>
                    <th className="py-3 px-4 text-center">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {safeDeliveries.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500">
                        No hay registros de entregas de archivos aún.
                      </td>
                    </tr>
                  ) : (
                    safeDeliveries.map(d => {
                      const expireDate = d.expira_en ? new Date(d.expira_en).toLocaleString() : 'N/A';
                      return (
                        <tr key={d.id} className="hover:bg-slate-800/30">
                          <td className="py-3 px-4 text-slate-400 whitespace-nowrap">{d.creado_en}</td>
                          <td className="py-3 px-4 font-semibold text-white">{d.configuracion_nombre || `#${d.configuracion_id}`}</td>
                          <td className="py-3 px-4 text-slate-300">{d.wallpaper_nombre || `#${d.wallpaper_id}`}</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[11px]">
                              {d.operador_nombre || 'Global'}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-amber-300">{d.horas_duracion}h</td>
                          <td className="py-3 px-4 font-mono text-[11px] text-purple-300 whitespace-nowrap">{expireDate}</td>
                          <td className="py-3 px-4 font-mono text-[10px] text-slate-400 max-w-[120px] truncate" title={d.device_id}>
                            {d.device_id}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                d.estado === 'ENTREGADO'
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : d.estado === 'SIN_STOCK'
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              }`}
                            >
                              {d.estado}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {deliveriesTotal > 25 && (
              <div className="p-3 border-t border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  Total: {deliveriesTotal} registros
                </span>
                <div className="flex gap-2">
                  <button
                    disabled={deliveriesPage <= 1}
                    onClick={() => loadDeliveries(deliveriesPage - 1)}
                    className="px-3 py-1 bg-slate-800 text-slate-200 rounded-lg disabled:opacity-50"
                  >
                    Anterior
                  </button>
                  <span className="px-2 py-1 text-slate-400 font-mono">Pág. {deliveriesPage}</span>
                  <button
                    disabled={deliveriesPage * 25 >= deliveriesTotal}
                    onClick={() => loadDeliveries(deliveriesPage + 1)}
                    className="px-3 py-1 bg-slate-800 text-slate-200 rounded-lg disabled:opacity-50"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* SUBTAB 5: AJUSTES CONEXIÓN API VPS (DARKTUNNEL_API_URL / KEY) */}
      {/* ======================================================================= */}
      {subTab === 'vps_settings' && (
        <div className="space-y-6 max-w-4xl">
          <div className="bg-slate-900/60 border border-slate-800/80 rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 rounded-2xl">
                  <Server className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <span>Ajustes de Conexión Dark Tunnel (.dark)</span>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300">
                      API Externa VPS
                    </span>
                  </h3>
                  <p className="text-slate-400 text-xs mt-0.5">
                    Configura la URL y la API Key de tu VPS donde corre FastAPI (uvicorn) en el puerto 8000
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div
                  className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 text-xs font-semibold ${
                    health?.ok
                      ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                      : 'bg-rose-950/40 border-rose-500/30 text-rose-300'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${health?.ok ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`} />
                  <span>{health?.ok ? `Online (${health.latencyMs}ms)` : 'Desconectado'}</span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveVpsSettings} className="space-y-5">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">
                  URL de la API VPS (FastAPI / Generador .dark) *
                </label>
                <div className="relative">
                  <Server className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={vpsApiUrl}
                    onChange={e => setVpsApiUrl(e.target.value)}
                    placeholder="http://TU_IP_VPS:8000"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white font-mono placeholder-slate-600 outline-none transition"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  La dirección base del servicio en tu VPS. Ejemplo: <code className="text-indigo-400">http://153.75.230.42:8000</code>. No incluyas barra diagonal al final.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300">
                  API Key de la VPS (Opcional)
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showVpsKey ? 'text' : 'password'}
                    value={vpsApiKey}
                    onChange={e => setVpsApiKey(e.target.value)}
                    placeholder="Opcional: Si tu VPS valida el header X-API-Key"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl pl-10 pr-10 py-2.5 text-xs text-white font-mono placeholder-slate-600 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowVpsKey(!showVpsKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                  >
                    {showVpsKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Si se especifica, viajará automáticamente en la cabecera <code className="text-purple-400">X-API-Key</code> en cada llamada. Si no se requiere, déjalo en blanco.
                </p>
              </div>

              {/* Informative Endpoints Box */}
              <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-4 space-y-2 text-xs">
                <p className="font-semibold text-slate-300 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-indigo-400" />
                  <span>Endpoints consumidos en la VPS:</span>
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="p-2.5 bg-slate-900/80 rounded-xl border border-slate-800 text-slate-300 space-y-1">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">POST</span>
                    <span className="ml-1 text-white">/encrypt-dark</span>
                    <p className="text-[10px] text-slate-400 font-sans">
                      Cifra la configuración con expiración dinámica para la app Flutter.
                    </p>
                  </div>
                  <div className="p-2.5 bg-slate-900/80 rounded-xl border border-slate-800 text-slate-300 space-y-1">
                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-bold text-[10px]">POST</span>
                    <span className="ml-1 text-white">/decrypt-dark</span>
                    <p className="text-[10px] text-slate-400 font-sans">
                      Descifra el string crudo para la función de importar en el panel.
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
                <button
                  type="button"
                  disabled={testingVps}
                  onClick={handleTestVpsPing}
                  className="w-full sm:w-auto px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${testingVps ? 'animate-spin text-indigo-400' : 'text-slate-400'}`} />
                  <span>{testingVps ? 'Probando conexión...' : 'Probar Conexión (Ping)'}</span>
                </button>

                <button
                  type="submit"
                  disabled={savingVps}
                  className="w-full sm:w-auto px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 transition cursor-pointer disabled:opacity-50"
                >
                  {savingVps ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{savingVps ? 'Guardando...' : 'Guardar Configuración'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 1: CREAR / EDITAR CONFIGURACIÓN */}
      {/* ======================================================================= */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-600/20 text-indigo-400 rounded-xl">
                  <FileCode className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base">
                    {editingConfig ? `Editar Configuración: ${editingConfig.nombre}` : 'Nueva Configuración .dark'}
                  </h3>
                  <p className="text-slate-400 text-xs">
                    Plantilla JSON para túnel V2Ray / VMESS con campos dinámicos
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowConfigModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSaveConfig} className="p-5 overflow-y-auto space-y-4 flex-1">
              {/* General fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Nombre de la Configuración *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.nombre}
                    onChange={e => setFormData({ ...formData, nombre: e.target.value })}
                    placeholder="Ej. Movistar VIP Ultra 4K"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Operador Móvil Asociado
                  </label>
                  <select
                    value={formData.operador_id}
                    onChange={e => setFormData({ ...formData, operador_id: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none"
                  >
                    <option value="all">🌐 Sin Operador / Global (Cualquiera)</option>
                    {safeOperators.map(op => (
                      <option key={op.id} value={op.id}>
                        {op.bandera ? op.bandera + ' ' : ''}{op.nombre}{op.pais ? ` (${op.pais})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Tipo de Configuración
                  </label>
                  <select
                    value={formData.tipo_id}
                    onChange={e => setFormData({ ...formData, tipo_id: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none"
                  >
                    {safeTypes.map(t => (
                      <option key={t.id} value={t.id}>{t.nombre} ({t.codigo})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Límite de Entregas (0 = Ilimitado)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.limite_entregas}
                    onChange={e => setFormData({ ...formData, limite_entregas: parseInt(e.target.value) || 0 })}
                    placeholder="0 = ilimitado"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Notas Internas
                </label>
                <input
                  type="text"
                  value={formData.notas}
                  onChange={e => setFormData({ ...formData, notas: e.target.value })}
                  placeholder="Detalles sobre el servidor, puerto, payload..."
                  className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-xs text-white outline-none"
                />
              </div>

              {/* Opción de Configuración Manual / Archivo Personalizado */}
              <div className="p-3.5 bg-amber-950/20 border border-amber-500/30 rounded-xl space-y-2.5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.es_manual}
                    onChange={e => setFormData({ ...formData, es_manual: e.target.checked })}
                    className="w-4 h-4 rounded text-amber-500 bg-slate-900 border-slate-700"
                  />
                  <span className="text-xs font-semibold text-amber-300">
                    🛠️ Requiere Archivo Manual / Personalizado (El admin debe crearlo a medida)
                  </span>
                </label>
                <p className="text-[11px] text-slate-400">
                  Activa esta opción para archivos especiales que la API de Python no puede autogenerar. El usuario enviará su solicitud desde la APK y se le indicará esperar en el transcurso de {formData.tiempo_espera_horas || 8} horas.
                </p>
                {formData.es_manual && (
                  <div className="flex items-center gap-2 pt-1 border-t border-amber-500/20">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-xs text-slate-300 font-medium">Tiempo de espera estimado (SLA):</span>
                    <input
                      type="number"
                      min="1"
                      max="168"
                      value={formData.tiempo_espera_horas}
                      onChange={e => setFormData({ ...formData, tiempo_espera_horas: parseInt(e.target.value) || 8 })}
                      className="w-20 bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-lg px-2.5 py-1 text-xs text-white font-mono text-center outline-none"
                    />
                    <span className="text-xs text-slate-400">horas (por defecto: 8 horas)</span>
                  </div>
                )}
              </div>

              {/* Mode Toggle: Dynamic Form Fields vs Raw JSON */}
              <div className="pt-2">
                <div className="flex border-b border-slate-800 gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setConfigModalTab('fields')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg transition border-b-2 -mb-px ${
                      configModalTab === 'fields'
                        ? 'border-indigo-500 text-indigo-300 bg-slate-950'
                        : 'border-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    Campos Editables Rápidos
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfigModalTab('json')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg transition border-b-2 -mb-px ${
                      configModalTab === 'json'
                        ? 'border-indigo-500 text-indigo-300 bg-slate-950'
                        : 'border-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    JSON Completo (Avanzado)
                  </button>
                </div>

                {configModalTab === 'fields' ? (
                  <div className="space-y-3 bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
                    <div className="p-3 bg-indigo-950/30 border border-indigo-500/20 rounded-xl text-xs text-indigo-200/90 flex items-start gap-2">
                      <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                      <div>
                        <strong>Modificación Dinámica Segura:</strong> Solo modificas la IP, UUID, Dominio o Host. Todos los demás parámetros del túnel y placeholders (<code className="text-indigo-300">$SOCKS5_LISTEN_HOST</code>, etc.) se preservan intactos.
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        IP / Dirección del Servidor (address) *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.campos_valores['address'] || ''}
                        onChange={e => setFormData({
                          ...formData,
                          campos_valores: { ...formData.campos_valores, address: e.target.value }
                        })}
                        placeholder="153.75.230.42"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        ID / UUID de Usuario (id) *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.campos_valores['id'] || ''}
                        onChange={e => setFormData({
                          ...formData,
                          campos_valores: { ...formData.campos_valores, id: e.target.value }
                        })}
                        placeholder="fb2a44a3-9d61-4119-8527-af3e60acfe89"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          SNI / Servidor TLS (serverName) *
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.campos_valores['serverName'] || ''}
                          onChange={e => setFormData({
                            ...formData,
                            campos_valores: { ...formData.campos_valores, serverName: e.target.value }
                          })}
                          placeholder="m.nequi.co"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Host de Cabecera WebSocket (Host) *
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.campos_valores['Host'] || ''}
                          onChange={e => setFormData({
                            ...formData,
                            campos_valores: { ...formData.campos_valores, Host: e.target.value }
                          })}
                          placeholder="rayvps2.jmdeveloper19.online"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="p-3 bg-slate-900/90 rounded-xl border border-slate-800 text-xs text-slate-400 space-y-1">
                      <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        <span>Expiración Dinámica (ExpiredAtTimestamp):</span>
                      </div>
                      <p className="text-[11px]">
                        El valor guardado en la plantilla es solo referencial. Al entregar a la app Flutter, el backend <strong className="text-amber-300">siempre recalcula el timestamp</strong> con <code className="text-indigo-300">Date.now() + horas * 3600000</code> según las horas asignadas en la vinculación del wallpaper.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-300">
                      Editor de JSON Completo (.dark raw payload)
                    </label>
                    <textarea
                      rows={12}
                      value={formData.config_json_raw}
                      onChange={e => setFormData({ ...formData, config_json_raw: e.target.value })}
                      placeholder='{ "type": "VMESS", "name": "...", "encryptedLockedConfig": { ... } }'
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white font-mono outline-none focus:border-indigo-500"
                    />
                  </div>
                )}
              </div>

              {/* Active Checkbox */}
              <label className="flex items-center gap-2 p-3 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.activo}
                  onChange={e => setFormData({ ...formData, activo: e.target.checked })}
                  className="rounded text-indigo-600 focus:ring-0"
                />
                <span className="text-xs font-semibold text-slate-200">
                  Configuración Activa (Disponible para entrega inmediata a Flutter)
                </span>
              </label>

              {/* Submit Buttons */}
              <div className="pt-2 flex justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowConfigModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/20"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingConfig ? 'Guardar Cambios' : 'Crear Configuración'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 2: VINCULAR A WALLPAPERS PREMIUM */}
      {/* ======================================================================= */}
      {showWallpapersModal && asocConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            {/* Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-600/20 text-indigo-400 rounded-xl">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base">
                    Asociar Wallpapers a "{asocConfig.nombre}"
                  </h3>
                  <p className="text-slate-400 text-xs">
                    Define las horas de duración del archivo .dark para cada fondo (ej. 3h, 4h, 10h)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowWallpapersModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter */}
            <div className="p-4 border-b border-slate-800/80 bg-slate-950/40 flex items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={wallpaperSearch}
                  onChange={e => setWallpaperSearch(e.target.value)}
                  placeholder="Filtrar por nombre de wallpaper o categoría..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>

              <span className="text-xs font-semibold text-indigo-300 bg-indigo-500/10 px-3 py-1.5 rounded-xl border border-indigo-500/20 shrink-0">
                {Object.keys(selectedWallpapers).length} seleccionados
              </span>
            </div>

            {/* Wallpapers List */}
            <div className="p-5 overflow-y-auto max-h-[50vh] space-y-2">
              {safeWallpapers
                .filter(w => !wallpaperSearch.trim() ||
                  w.nombre.toLowerCase().includes(wallpaperSearch.toLowerCase()) ||
                  w.categoria.toLowerCase().includes(wallpaperSearch.toLowerCase())
                )
                .map(w => {
                  const isSelected = Boolean(selectedWallpapers[w.id]);
                  const currentHours = selectedWallpapers[w.id] || 4;

                  return (
                    <div
                      key={w.id}
                      className={`flex items-center justify-between p-3 rounded-2xl border transition ${
                        isSelected
                          ? 'bg-indigo-950/20 border-indigo-500/50 shadow-sm'
                          : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleWallpaperSelection(w.id)}
                          className="rounded text-indigo-600 focus:ring-0 cursor-pointer"
                        />
                        <div className="w-10 h-10 rounded-xl bg-slate-800 overflow-hidden shrink-0 border border-slate-700">
                          {w.url_imagen ? (
                            <img src={w.url_imagen} alt={w.nombre} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">🖼️</div>
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white">{w.nombre}</p>
                          <span className="text-[10px] text-slate-400">{w.categoria}</span>
                        </div>
                      </div>

                      {/* Hours Duration Input */}
                      {isSelected && (
                        <div className="flex items-center gap-2">
                          <label className="text-[11px] text-slate-400 font-medium">
                            Duración:
                          </label>
                          <div className="flex items-center gap-1 bg-slate-900 border border-slate-700 rounded-xl px-2 py-1">
                            <Clock className="w-3.5 h-3.5 text-amber-400" />
                            <input
                              type="number"
                              min="1"
                              max="720"
                              value={currentHours}
                              onChange={e => updateWallpaperHours(w.id, parseInt(e.target.value) || 1)}
                              className="w-12 bg-transparent text-center font-bold text-amber-300 text-xs outline-none"
                            />
                            <span className="text-[11px] text-slate-400 font-bold">horas</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-800 bg-slate-950/50 flex items-center justify-between">
              <span className="text-xs text-slate-400">
                Se guardará la duración configurada para cada fondo.
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowWallpapersModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveWallpaperAssociations}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/20"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Guardar Asociaciones</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 3: PROBAR GENERACIÓN (.DARK) */}
      {/* ======================================================================= */}
      {showTestModal && testConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            {/* Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-600/20 text-indigo-400 rounded-xl">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base">
                    Probar Generación de Archivo .dark
                  </h3>
                  <p className="text-slate-400 text-xs">
                    Simulación de cifrado con la VPS Python FastAPI para "{testConfig.nombre}"
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowTestModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              <div className="flex items-center justify-between p-3.5 bg-slate-950 rounded-2xl border border-slate-800">
                <div>
                  <span className="text-xs font-semibold text-slate-300 block">Horas de Duración para la Prueba</span>
                  <span className="text-[11px] text-slate-500">Se calculará: ExpiredAtTimestamp = Date.now() + horas*3600000</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="720"
                    value={testHours}
                    onChange={e => setTestHours(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-16 bg-slate-900 border border-slate-700 rounded-xl px-2 py-1.5 text-center font-bold text-amber-300 text-xs outline-none focus:border-indigo-500"
                  />
                  <span className="text-xs text-slate-400 font-semibold">horas</span>
                </div>
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  disabled={testResult?.loading}
                  onClick={handleRunTestGeneration}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/20 disabled:opacity-50 transition"
                >
                  {testResult?.loading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Zap className="w-4 h-4" />
                  )}
                  <span>{testResult?.loading ? 'Cifrando con API Python...' : 'Generar y Cifrar Ahora'}</span>
                </button>
              </div>

              {/* Error display */}
              {testResult?.error && (
                <div className="p-4 bg-rose-950/30 border border-rose-500/30 rounded-2xl text-xs text-rose-300 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-rose-200">
                    <AlertTriangle className="w-4 h-4 text-rose-400" />
                    <span>Error en el servicio de generación:</span>
                  </div>
                  <p>{testResult.error}</p>
                </div>
              )}

              {/* Result display */}
              {testResult && testResult.content && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      ¡Archivo cifrado generado exitosamente!
                    </span>
                    <span className="font-mono text-slate-400 text-[11px]">
                      {testResult.filename}
                    </span>
                  </div>

                  <div className="relative">
                    <textarea
                      readOnly
                      rows={4}
                      value={testResult.content}
                      className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-3 text-[11px] text-slate-300 font-mono outline-none resize-none"
                    />
                    <button
                      type="button"
                      onClick={() => copyToClipboard(testResult.content, 'test-dark')}
                      className="absolute right-3 top-3 px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[10px] font-semibold flex items-center gap-1"
                    >
                      {copiedKey === 'test-dark' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey === 'test-dark' ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-slate-950/60 rounded-xl border border-slate-800 text-xs">
                    <span className="text-slate-400">
                      Expiración calculada: <strong className="text-purple-300 font-mono">{new Date(testResult.expiraEn).toLocaleString()}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleDownloadDarkResult}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-emerald-600/20"
                    >
                      <Download className="w-4 h-4" />
                      <span>Descargar .dark</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-800 bg-slate-950/50 flex justify-end">
              <button
                type="button"
                onClick={() => setShowTestModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 4: IMPORTAR .DARK */}
      {/* ======================================================================= */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            {/* Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-600/20 text-indigo-400 rounded-xl">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base">
                    Importar Archivo .dark
                  </h3>
                  <p className="text-slate-400 text-xs">
                    Pega el contenido o sube el archivo para descifrarlo con la VPS y crear la configuración
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleImportDarkSubmit} className="p-5 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nombre para la Configuración (Opcional)
                </label>
                <input
                  type="text"
                  value={importName}
                  onChange={e => setImportName(e.target.value)}
                  placeholder="Si se omite, se usará el nombre interno del archivo"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Operador Móvil
                  </label>
                  <select
                    value={importOperatorId}
                    onChange={e => setImportOperatorId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                  >
                    <option value="all">🌐 Sin Operador / Global</option>
                    {safeOperators.map(op => (
                      <option key={op.id} value={op.id}>
                        {op.bandera ? op.bandera + ' ' : ''}{op.nombre}{op.pais ? ` (${op.pais})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Tipo de Configuración
                  </label>
                  <select
                    value={importTypeId}
                    onChange={e => setImportTypeId(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                  >
                    {safeTypes.map(t => (
                      <option key={t.id} value={t.id}>{t.nombre}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Upload file button */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Subir archivo .dark desde tu dispositivo
                </label>
                <input
                  type="file"
                  accept=".dark,.txt"
                  onChange={handleFileUpload}
                  className="block w-full text-xs text-slate-400 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700 cursor-pointer"
                />
              </div>

              {/* Paste textarea */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  O Pega el Texto Cifrado (darktunnel://...) *
                </label>
                <textarea
                  required
                  rows={6}
                  value={importText}
                  onChange={e => setImportText(e.target.value)}
                  placeholder="darktunnel://eyJ..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white font-mono outline-none focus:border-indigo-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/20 disabled:opacity-50"
                >
                  {importing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>{importing ? 'Descifrando en VPS...' : 'Descifrar e Importar'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 5: CREAR / EDITAR OPERADOR MÓVIL */}
      {/* ======================================================================= */}
      {showOperatorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md overflow-hidden flex flex-col shadow-2xl">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-600/20 text-indigo-400 rounded-xl">
                  <Radio className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base">
                    {editingOperator ? `Editar: ${editingOperator.nombre}` : 'Nuevo Operador Móvil'}
                  </h3>
                  <p className="text-slate-400 text-xs">Tigo, Wom, Movistar, Claro, etc.</p>
                </div>
              </div>
              <button
                onClick={() => setShowOperatorModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOperator} className="p-5 space-y-4">
              {/* Quick Country Presets */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  País y Bandera (Selección Rápida)
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1 bg-slate-950/60 rounded-xl border border-slate-800">
                  {COUNTRY_PRESETS.map(c => {
                    const isSelected = operatorForm.pais === c.nombre;
                    return (
                      <button
                        type="button"
                        key={c.codigo}
                        onClick={() => {
                          setOperatorForm(prev => ({
                            ...prev,
                            pais: c.nombre,
                            pais_codigo: c.codigo,
                            bandera: c.bandera
                          }));
                        }}
                        className={`px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1 transition ${
                          isSelected
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800'
                        }`}
                      >
                        <span>{c.bandera}</span>
                        <span>{c.nombre}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Country Details Manual Override */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Nombre del País *
                  </label>
                  <input
                    type="text"
                    required
                    value={operatorForm.pais}
                    onChange={e => setOperatorForm({ ...operatorForm, pais: e.target.value })}
                    placeholder="Colombia, México..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Bandera (Emoji)
                  </label>
                  <input
                    type="text"
                    value={operatorForm.bandera}
                    onChange={e => setOperatorForm({ ...operatorForm, bandera: e.target.value })}
                    placeholder="🇨🇴, 🇲🇽..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-center text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nombre del Operador *
                </label>
                <input
                  type="text"
                  required
                  value={operatorForm.nombre}
                  onChange={e => setOperatorForm({ ...operatorForm, nombre: e.target.value })}
                  placeholder="Ej. Movistar Colombia, MOVISTAR MX, Claro, Tigo"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Color Distintivo
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={operatorForm.color}
                      onChange={e => setOperatorForm({ ...operatorForm, color: e.target.value })}
                      className="w-9 h-9 rounded-xl border border-slate-700 bg-transparent cursor-pointer p-0.5"
                    />
                    <input
                      type="text"
                      value={operatorForm.color}
                      onChange={e => setOperatorForm({ ...operatorForm, color: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs font-mono text-white outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Orden de Lista
                  </label>
                  <input
                    type="number"
                    value={operatorForm.orden}
                    onChange={e => setOperatorForm({ ...operatorForm, orden: parseInt(e.target.value) || 0 })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white font-mono outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 p-3 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={operatorForm.activo}
                  onChange={e => setOperatorForm({ ...operatorForm, activo: e.target.checked })}
                  className="rounded text-indigo-600 focus:ring-0"
                />
                <span className="text-xs font-semibold text-slate-200">
                  Operador Activo y Visible
                </span>
              </label>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowOperatorModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/20"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingOperator ? 'Guardar Cambios' : 'Crear Operador'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 6: CONFIGURAR CONEXIÓN VPS (DARKTUNNEL_API_URL / KEY) */}
      {/* ======================================================================= */}
      {showVpsSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg overflow-hidden flex flex-col shadow-2xl">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 rounded-xl">
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Configurar API VPS (.dark)</h3>
                  <p className="text-xs text-slate-400">Servicio Python FastAPI para cifrado y descifrado</p>
                </div>
              </div>
              <button
                onClick={() => setShowVpsSettingsModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVpsSettings} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-300">
                  URL de la API VPS (FastAPI / Generador .dark) *
                </label>
                <div className="relative">
                  <Server className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={vpsApiUrl}
                    onChange={e => setVpsApiUrl(e.target.value)}
                    placeholder="http://TU_IP_VPS:8000"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white font-mono outline-none focus:border-indigo-500"
                  />
                </div>
                <span className="text-[10px] text-slate-500">Ejemplo: http://153.75.230.42:8000 (sin barra al final)</span>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-300">
                  API Key Opcional de la VPS
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showVpsKey ? 'text' : 'password'}
                    value={vpsApiKey}
                    onChange={e => setVpsApiKey(e.target.value)}
                    placeholder="Opcional: Header X-API-Key"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-9 py-2 text-xs text-white font-mono outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowVpsKey(!showVpsKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                  >
                    {showVpsKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <span className="text-[10px] text-slate-500">Se enviará en el header X-API-Key si no está vacío.</span>
              </div>

              {/* Status indicator */}
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${health?.ok ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`} />
                  <span className="text-slate-300 font-medium">
                    {health?.ok ? `Online (${health.latencyMs}ms)` : 'Desconectado / No responde'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={testingVps}
                  onClick={handleTestVpsPing}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${testingVps ? 'animate-spin text-indigo-400' : ''}`} />
                  <span>Probar Ping</span>
                </button>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowVpsSettingsModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  disabled={savingVps}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/20 disabled:opacity-50"
                >
                  {savingVps ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{savingVps ? 'Guardando...' : 'Guardar Ajustes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 7: CREAR / EDITAR TIPO DE CONFIGURACIÓN DINÁMICO */}
      {/* ======================================================================= */}
      {showTypeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            {/* Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 rounded-xl">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {editingType ? `Editar Tipo: ${editingType.nombre}` : 'Nuevo Tipo de Configuración'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Define el protocolo y el esquema de campos dinámicos mapeados dentro del JSON
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowTypeModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveType} className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-300">
                    Código Identificador (Único) *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingType)}
                    value={typeForm.codigo}
                    onChange={e => setTypeForm({ ...typeForm, codigo: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_') })}
                    placeholder="Ej. SSH, SSL, VLESS, TROJAN"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono uppercase outline-none focus:border-indigo-500 disabled:opacity-60"
                  />
                  <span className="text-[10px] text-slate-500">Solo mayúsculas y guiones bajos (ej. SSH_SSL, UDP)</span>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-300">
                    Nombre del Protocolo / Tipo *
                  </label>
                  <input
                    type="text"
                    required
                    value={typeForm.nombre}
                    onChange={e => setTypeForm({ ...typeForm, nombre: e.target.value })}
                    placeholder="Ej. SSH Direct / Proxy, SlowDNS"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-300">
                  Descripción (Opcional)
                </label>
                <input
                  type="text"
                  value={typeForm.descripcion}
                  onChange={e => setTypeForm({ ...typeForm, descripcion: e.target.value })}
                  placeholder="Ej. Túnel para conexión mediante puerto 53 sin saldo..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>

              {/* Mode Toggle for Fields */}
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Campos Editables Mapeados ({typeForm.campos.length})
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Rutas dentro del JSON que el administrador podrá editar al crear o modificar configs de este tipo.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTypeForm({ ...typeForm, rawJsonMode: !typeForm.rawJsonMode })}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px] font-mono flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Code className="w-3.5 h-3.5 text-purple-400" />
                      <span>{typeForm.rawJsonMode ? 'Modo Constructor' : 'Modo JSON'}</span>
                    </button>
                    {!typeForm.rawJsonMode && (
                      <button
                        type="button"
                        onClick={handleAddFieldToType}
                        className="px-3 py-1 bg-indigo-600/30 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/40 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Agregar Campo</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Preset shortcuts */}
                {!typeForm.rawJsonMode && (
                  <div className="flex flex-wrap items-center gap-1.5 p-2 bg-slate-950/60 rounded-xl border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 font-semibold uppercase px-1">Atajos rápidos:</span>
                    <button
                      type="button"
                      onClick={() => handleAddPresetField({ clave: 'ExpiredAtTimestamp', etiqueta: 'Expiración Base (ms)', ruta: 'encryptedLockedConfig.LockedAppConfig.ExpiredAtTimestamp', tipo: 'number' })}
                      className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 rounded-lg border border-slate-700/60 cursor-pointer"
                    >
                      + ExpiredAtTimestamp
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddPresetField({ clave: 'ssh_host', etiqueta: 'Host SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedHost', tipo: 'text' })}
                      className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 rounded-lg border border-slate-700/60 cursor-pointer"
                    >
                      + SSH Host
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddPresetField({ clave: 'ssh_port', etiqueta: 'Puerto SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPort', tipo: 'text' })}
                      className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 rounded-lg border border-slate-700/60 cursor-pointer"
                    >
                      + SSH Port
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddPresetField({ clave: 'sni', etiqueta: 'SNI Spoof', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedServerNameIndication', tipo: 'text' })}
                      className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 rounded-lg border border-slate-700/60 cursor-pointer"
                    >
                      + SNI Spoof
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddPresetField({ clave: 'payload', etiqueta: 'Payload HTTP', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedPayload', tipo: 'textarea' })}
                      className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 rounded-lg border border-slate-700/60 cursor-pointer"
                    >
                      + Payload
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddPresetField({ clave: 'dns_host', etiqueta: 'DNS Server', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedDnsttDnsHost', tipo: 'text' })}
                      className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 rounded-lg border border-slate-700/60 cursor-pointer"
                    >
                      + SlowDNS Host
                    </button>
                  </div>
                )}

                {/* Fields Builder */}
                {typeForm.rawJsonMode ? (
                  <div className="space-y-1">
                    <textarea
                      rows={10}
                      value={typeForm.rawJson}
                      onChange={e => setTypeForm({ ...typeForm, rawJson: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-xs text-purple-300 outline-none focus:border-indigo-500"
                    />
                    <span className="text-[10px] text-slate-500">
                      Formato: Array de objetos con clave, etiqueta, ruta y tipo ('text' | 'number' | 'password' | 'textarea').
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {typeForm.campos.length === 0 ? (
                      <div className="p-6 text-center text-slate-500 border border-dashed border-slate-800 rounded-2xl">
                        No hay campos mapeados aún. Haz clic en "Agregar Campo" o en un atajo rápido.
                      </div>
                    ) : (
                      typeForm.campos.map((field, idx) => (
                        <div key={idx} className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <div className="sm:col-span-3">
                              <label className="text-[10px] font-semibold text-slate-400 block mb-0.5">Clave (ID)</label>
                              <input
                                type="text"
                                placeholder="ej. address"
                                value={field.clave}
                                onChange={e => handleFieldChangeInType(idx, 'clave', e.target.value)}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white font-mono outline-none focus:border-indigo-500"
                              />
                            </div>
                            <div className="sm:col-span-4">
                              <label className="text-[10px] font-semibold text-slate-400 block mb-0.5">Etiqueta UI</label>
                              <input
                                type="text"
                                placeholder="ej. IP / Servidor"
                                value={field.etiqueta}
                                onChange={e => handleFieldChangeInType(idx, 'etiqueta', e.target.value)}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white outline-none focus:border-indigo-500"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <label className="text-[10px] font-semibold text-slate-400 block mb-0.5">Tipo Input</label>
                              <select
                                value={field.tipo || 'text'}
                                onChange={e => handleFieldChangeInType(idx, 'tipo', e.target.value)}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200 outline-none"
                              >
                                <option value="text">Texto</option>
                                <option value="number">Número</option>
                                <option value="password">Contraseña</option>
                                <option value="textarea">Área de Texto</option>
                              </select>
                            </div>
                            <div className="sm:col-span-2 flex justify-end items-end pt-3 sm:pt-0">
                              <button
                                type="button"
                                onClick={() => handleRemoveFieldFromType(idx)}
                                className="p-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 rounded-lg transition cursor-pointer"
                                title="Eliminar campo"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          <div>
                            <label className="text-[10px] font-semibold text-slate-400 block mb-0.5">Ruta JSON (dot notation)</label>
                            <input
                              type="text"
                              placeholder="encryptedLockedConfig.LockedAppConfig.ExpiredAtTimestamp"
                              value={field.ruta}
                              onChange={e => handleFieldChangeInType(idx, 'ruta', e.target.value)}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-purple-300 font-mono outline-none focus:border-indigo-500"
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 p-3 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={typeForm.activo}
                  onChange={e => setTypeForm({ ...typeForm, activo: e.target.checked })}
                  className="rounded text-indigo-600 focus:ring-0"
                />
                <span className="text-xs font-semibold text-slate-200">
                  Tipo de Configuración Activo y Disponible en el Panel
                </span>
              </label>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowTypeModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingType}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/20 disabled:opacity-50 cursor-pointer"
                >
                  {savingType ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{editingType ? 'Guardar Cambios' : 'Crear Tipo de Configuración'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ======================================================================= */}
      {/* MODAL 7: REEMPLAZO MASIVO Y GLOBAL DE PARÁMETROS */}
      {/* ======================================================================= */}
      {replaceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col shadow-2xl">
            {/* Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 rounded-xl">
                  <Repeat className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base flex items-center gap-2">
                    <span>Reemplazo Masivo: {replaceTypeLabel}</span>
                  </h3>
                  <p className="text-slate-400 text-xs">
                    Sustituye este valor en todas o en las configuraciones seleccionadas
                  </p>
                </div>
              </div>
              <button
                onClick={() => setReplaceModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content Form */}
            <form onSubmit={handleExecuteBulkReplace} className="flex-1 overflow-y-auto p-6 space-y-4">
              {/* Target / Old Value */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Valor Actual a Reemplazar (Buscar)
                </label>
                <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-rose-300 font-semibold break-all">
                    {replaceTargetValue}
                  </span>
                  <span className="text-[10px] uppercase font-bold text-slate-500 shrink-0">
                    Valor Actual
                  </span>
                </div>
              </div>

              {/* Replacement / New Value */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-300">
                    Nuevo Valor de Reemplazo *
                  </label>
                  {/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(replaceTargetValue) && (
                    <button
                      type="button"
                      onClick={() => setReplaceNewValue(generateRandomUuid())}
                      className="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>✨ Generar Nuevo UUID v4</span>
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  required
                  value={replaceNewValue}
                  onChange={e => setReplaceNewValue(e.target.value)}
                  placeholder="Ingresa el nuevo valor exacto (IP, UUID, dominio, usuario, etc.)"
                  className="w-full bg-slate-950 border border-indigo-500/50 rounded-xl px-3.5 py-2.5 text-xs text-emerald-300 font-mono font-semibold outline-none focus:border-indigo-400 shadow-inner"
                />
              </div>

              {/* Affected Configurations Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">
                    Configuraciones donde se aplicará ({selectedConfigIdsForReplace.length} de {replaceItemConfigs.length})
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedConfigIdsForReplace(replaceItemConfigs.map(c => c.id))}
                      className="text-[11px] text-indigo-400 hover:text-indigo-300"
                    >
                      Marcar Todas
                    </button>
                    <span className="text-slate-600">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedConfigIdsForReplace([])}
                      className="text-[11px] text-slate-400 hover:text-slate-300"
                    >
                      Desmarcar
                    </button>
                  </div>
                </div>

                <div className="max-h-52 overflow-y-auto space-y-1.5 p-2 bg-slate-950/70 border border-slate-800 rounded-2xl">
                  {replaceItemConfigs.map(cfg => {
                    const isChecked = selectedConfigIdsForReplace.includes(cfg.id);
                    return (
                      <label
                        key={cfg.id}
                        className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition text-xs ${
                          isChecked
                            ? 'bg-slate-900 border-indigo-500/40 text-white'
                            : 'bg-slate-950/40 border-slate-800 text-slate-400 opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={e => {
                              if (e.target.checked) {
                                setSelectedConfigIdsForReplace(prev => [...prev, cfg.id]);
                              } else {
                                setSelectedConfigIdsForReplace(prev => prev.filter(id => id !== cfg.id));
                              }
                            }}
                            className="rounded text-indigo-600 focus:ring-0"
                          />
                          <span className="text-base">{cfg.operador_bandera || '🌐'}</span>
                          <div>
                            <span className="font-semibold text-white block">{cfg.nombre}</span>
                            <span className="text-[10px] text-slate-400">
                              {cfg.operador_nombre} {cfg.operador_pais ? `(${cfg.operador_pais})` : ''} • {cfg.tipo_codigo || cfg.tipo_nombre}
                            </span>
                          </div>
                        </div>

                        <span className="text-[10px] font-mono text-slate-500">ID #{cfg.id}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Update config name option */}
              <label className="flex items-center gap-2 p-3 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={replaceUpdateName}
                  onChange={e => setReplaceUpdateName(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-0"
                />
                <span className="text-xs text-slate-300">
                  Actualizar también el nombre de la configuración si incluye este texto
                </span>
              </label>

              {/* Safety notice */}
              <div className="p-3 bg-indigo-950/30 border border-indigo-500/20 rounded-xl text-[11px] text-indigo-300 flex items-start gap-2">
                <Shield className="w-4 h-4 shrink-0 text-indigo-400 mt-0.5" />
                <span>
                  El reemplazo valida la sintaxis JSON de cada configuración en una transacción atómica protegida y queda registrado en la auditoría del sistema.
                </span>
              </div>

              {/* Actions Footer */}
              <div className="pt-2 flex justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setReplaceModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={executingReplace || selectedConfigIdsForReplace.length === 0}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-emerald-600/20 disabled:opacity-50 cursor-pointer"
                >
                  {executingReplace ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Repeat className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {executingReplace
                      ? 'Reemplazando...'
                      : `Confirmar y Reemplazar en ${selectedConfigIdsForReplace.length} Config(s)`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 1: LIVE CHAT CON USUARIO & TEMA DE TELEGRAM */}
      {/* ======================================================================= */}
      {activeChatRequest && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full h-[620px] max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-white">{activeChatRequest.usuario_nombre}</h3>
                    <span className="text-[10px] text-slate-500 font-mono">#{activeChatRequest.id}</span>
                    {activeChatRequest.telegram_topic_id && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-sky-500/10 text-sky-300 border border-sky-500/30 flex items-center gap-1">
                        <MessageCircle className="w-3 h-3" /> Tema #{activeChatRequest.telegram_topic_id}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {activeChatRequest.operador_bandera || '📱'} {activeChatRequest.operador_nombre || 'Sin Operador'} • Device: <code className="text-slate-300">{activeChatRequest.device_id.slice(0, 16)}...</code>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openDeliverModal(activeChatRequest)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1 shadow-md shadow-emerald-600/20"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  <span>{activeChatRequest.archivo_resultado ? 'Reemplazar Archivo' : 'Adjuntar Archivo'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveChatRequest(null)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* SLA Alert Header */}
            <div className="px-4 py-2 bg-amber-950/30 border-b border-amber-500/20 flex items-center justify-between text-xs text-amber-300">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>Compromiso de entrega: <strong>8 horas máximo</strong></span>
              </span>
              <span className="text-[10px] text-slate-400">
                Sincronizado con Telegram
              </span>
            </div>

            {/* Chat Messages Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-950/40">
              {/* Initial Request Card */}
              <div className="p-3 bg-slate-900/90 border border-slate-800 rounded-2xl space-y-1.5 text-xs text-slate-300">
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold border-b border-slate-800 pb-1">
                  <span>Detalles de la Solicitud Inicial</span>
                  <span>{activeChatRequest.creado_en}</span>
                </div>
                <p><strong>Configuración solicitada:</strong> {activeChatRequest.configuracion_nombre || 'Manual Personalizada'}</p>
                <p><strong>Wallpaper:</strong> {activeChatRequest.wallpaper_nombre || 'N/A'}</p>
                {activeChatRequest.contacto && <p><strong>Contacto:</strong> {activeChatRequest.contacto}</p>}
                {activeChatRequest.detalles_usuario && (
                  <p className="p-2 bg-slate-950 rounded-xl text-amber-200 italic mt-1">
                    "{activeChatRequest.detalles_usuario}"
                  </p>
                )}
              </div>

              {loadingChatMessages ? (
                <div className="py-6 flex justify-center text-slate-400">
                  <RefreshCw className="w-5 h-5 animate-spin text-indigo-400" />
                </div>
              ) : chatMessages.length === 0 ? (
                <div className="py-8 text-center text-slate-500 text-xs">
                  No hay mensajes adicionales aún en este chat.
                </div>
              ) : (
                chatMessages.map(msg => {
                  const isAdmin = msg.remitente === 'admin';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[10px] text-slate-400 mb-0.5 px-1 font-medium">
                        {isAdmin ? '🛡️ Administrador (Tú)' : `👤 ${activeChatRequest.usuario_nombre}`}
                      </span>
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs whitespace-pre-wrap leading-relaxed shadow-sm ${
                          isAdmin
                            ? 'bg-indigo-600 text-white rounded-br-none'
                            : 'bg-slate-800 text-slate-200 border border-slate-700/60 rounded-bl-none'
                        }`}
                      >
                        {msg.mensaje}
                      </div>
                      <span className="text-[9px] text-slate-500 mt-0.5 px-1 font-mono">
                        {msg.creado_en || 'Ahora'}
                      </span>
                    </div>
                  );
                })
              )}

              {/* Delivery notification card if delivered */}
              {activeChatRequest.archivo_resultado && (
                <div className="p-3 bg-emerald-950/30 border border-emerald-500/40 rounded-2xl space-y-2 text-xs">
                  <div className="flex items-center justify-between text-emerald-400 font-bold">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Archivo Listo para el Usuario
                    </span>
                    <span className="text-[10px] font-mono text-emerald-300">
                      {activeChatRequest.estado === 'completado' ? 'Descargado ✓' : 'Esperando Descarga'}
                    </span>
                  </div>
                  <p className="text-slate-300">
                    Archivo adjuntado: <code className="text-emerald-300 font-mono">{activeChatRequest.archivo_nombre || 'configuracion.dark'}</code>
                  </p>
                  {activeChatRequest.estado === 'completado' && (
                    <div className="p-2 bg-indigo-950/40 border border-indigo-500/30 rounded-xl text-indigo-200 text-[11px] font-medium flex items-center gap-1.5">
                      <CheckCheck className="w-4 h-4 text-indigo-400" />
                      <span>El usuario ya descargó este archivo. La solicitud está finalizada y el tema cerrado.</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Admin Reply Footer */}
            {activeChatRequest.estado !== 'completado' && activeChatRequest.estado !== 'cancelado' ? (
              <form onSubmit={handleSendAdminReply} className="p-3 bg-slate-950/80 border-t border-slate-800 flex gap-2">
                <input
                  type="text"
                  placeholder="Escribe tu respuesta al usuario (se enviará a Telegram)..."
                  value={adminReplyText}
                  onChange={e => setAdminReplyText(e.target.value)}
                  className="flex-1 bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-xs text-white outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingAdminReply || !adminReplyText.trim()}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-indigo-600/20 disabled:opacity-50 cursor-pointer"
                >
                  {sendingAdminReply ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Enviar</span>
                </button>
              </form>
            ) : (
              <div className="p-3 bg-slate-950/80 border-t border-slate-800 text-center text-xs text-slate-400">
                Esta solicitud está {activeChatRequest.estado}. El chat está cerrado y archivado en Telegram.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 2: ADJUNTAR Y ENTREGAR ARCHIVO .DARK PERSONALIZADO */}
      {/* ======================================================================= */}
      {deliverModalOpen && deliverTargetRequest && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <FileUp className="w-5 h-5 text-emerald-400" />
                  <span>Adjuntar Archivo Personalizado (.dark)</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Para: <strong>{deliverTargetRequest.usuario_nombre}</strong> (#{deliverTargetRequest.id}) • {deliverTargetRequest.operador_nombre}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeliverModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteDeliverFile} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nombre del Archivo .dark *
                </label>
                <input
                  type="text"
                  required
                  value={deliverFileName}
                  onChange={e => setDeliverFileName(e.target.value)}
                  placeholder="ej: juanito_movistar_vip.dark"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3.5 py-2 text-xs text-white font-mono outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-300">
                    Contenido del Archivo .dark (JSON o Base64 Cifrado) *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const sampleDark = JSON.stringify({
                        name: deliverTargetRequest.usuario_nombre + " Custom",
                        type: "V2RAY_VMESS",
                        operator: deliverTargetRequest.operador_nombre,
                        generated_at: new Date().toISOString(),
                        lockedAppConfig: {
                          customKey: "custom-token-payload-" + deliverTargetRequest.id,
                          status: "active"
                        }
                      }, null, 2);
                      setDeliverFileContent(sampleDark);
                    }}
                    className="text-[11px] text-emerald-400 hover:underline"
                  >
                    Insertar plantilla de prueba
                  </button>
                </div>
                <textarea
                  required
                  rows={7}
                  value={deliverFileContent}
                  onChange={e => setDeliverFileContent(e.target.value)}
                  placeholder="Pega aquí el contenido del archivo .dark o JSON cifrado que creaste manualmente..."
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl p-3 text-xs text-emerald-300 font-mono outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Instrucciones o Notas para el Usuario (Opcional)
                </label>
                <input
                  type="text"
                  value={deliverAdminNotes}
                  onChange={e => setDeliverAdminNotes(e.target.value)}
                  placeholder="Ej: Archivo configurado con puerto 443 y TLS activo. Válido por 30 días."
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3.5 py-2 text-xs text-white outline-none"
                />
              </div>

              <div className="p-3 bg-emerald-950/20 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Al hacer clic en Entregar, el archivo se enviará como documento descargable al <strong>Topic de Telegram</strong> de la conversación y quedará listo para que el usuario lo descargue en la APK.
                </span>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setDeliverModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={deliveringFile || !deliverFileContent.trim()}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-emerald-600/20 disabled:opacity-50 cursor-pointer"
                >
                  {deliveringFile ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <FileUp className="w-3.5 h-3.5" />}
                  <span>Entregar Archivo al Usuario</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 3: SIMULADOR DE APK (PROBAR EXPERIENCIA DEL CLIENTE) */}
      {/* ======================================================================= */}
      {apkSimulatorOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <span>Simulador de Apartado de Archivos en la APK</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300">
                      Flutter Client Tester
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Prueba exactamente cómo el usuario envía su solicitud, ve el aviso de 8 horas, chatea y descarga el archivo.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setApkSimulatorOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Simulator Content: Phone Mockup & Inspector */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Phone Mockup Canvas */}
              <div className="md:col-span-6 flex justify-center">
                <div className="max-w-[340px] w-full bg-slate-950 border-4 border-slate-700 rounded-[40px] p-3 shadow-2xl flex flex-col h-[580px]">
                  {/* Status Bar */}
                  <div className="px-4 py-1 flex items-center justify-between text-[10px] text-slate-400 border-b border-slate-800/80 mb-2">
                    <span>12:00</span>
                    <span className="font-bold text-white">AVG Tunnel Files</span>
                    <span>100% 🔋</span>
                  </div>

                  {/* App Screen */}
                  <div className="flex-1 overflow-y-auto space-y-3 p-1">
                    {simActiveRequest ? (
                      /* ACTIVE REQUEST VIEW */
                      <div className="space-y-3">
                        <div className="p-3 bg-amber-950/20 border border-amber-500/40 rounded-2xl space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-amber-300 flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" /> Solicitud en Curso
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/20 text-amber-300">
                              {simActiveRequest.estado.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300 font-medium">
                            {simActiveRequest.aviso_espera || 'Por favor espere en el transcurso de 8 horas para que le den solución.'}
                          </p>
                        </div>

                        {/* File Delivered Ready to Download Card */}
                        {simActiveRequest.archivo_resultado && (
                          <div className="p-3.5 bg-emerald-950/40 border-2 border-emerald-500/50 rounded-2xl space-y-2 text-center shadow-lg">
                            <span className="text-xs font-bold text-emerald-300 flex items-center justify-center gap-1.5">
                              <Sparkles className="w-4 h-4 text-emerald-400" /> ¡Tu archivo personalizado está listo!
                            </span>
                            <p className="text-[11px] text-slate-300 font-mono">
                              📁 {simActiveRequest.archivo_nombre || 'configuracion.dark'}
                            </p>
                            <button
                              type="button"
                              onClick={handleSimConfirmDownload}
                              disabled={simLoading}
                              className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/30 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Descargar Archivo (Finalizar Chat)</span>
                            </button>
                            <p className="text-[9px] text-slate-400">
                              Al presionar descargar, la solicitud se completará y el chat se cerrará de inmediato.
                            </p>
                          </div>
                        )}

                        {/* Live Chat with Admin */}
                        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                            Chat con Soporte Técnico
                          </span>
                          <div className="h-44 overflow-y-auto space-y-2 p-1">
                            {simChatMessages.map((m: any) => (
                              <div
                                key={m.id}
                                className={`text-[11px] p-2 rounded-xl max-w-[85%] ${
                                  m.remitente === 'usuario'
                                    ? 'bg-slate-800 text-white ml-auto'
                                    : 'bg-indigo-600 text-white mr-auto'
                                }`}
                              >
                                {m.mensaje}
                              </div>
                            ))}
                          </div>

                          <form onSubmit={handleSimSendMessage} className="flex gap-1.5 pt-1">
                            <input
                              type="text"
                              placeholder="Escribe al administrador..."
                              value={simUserMsgText}
                              onChange={e => setSimUserMsgText(e.target.value)}
                              className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-white outline-none"
                            />
                            <button
                              type="submit"
                              disabled={simLoading || !simUserMsgText.trim()}
                              className="p-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          </form>
                        </div>
                      </div>
                    ) : (
                      /* NEW REQUEST FORM */
                      <form onSubmit={handleSimSubmitRequest} className="space-y-3">
                        <div className="p-3 bg-amber-950/20 border border-amber-500/30 rounded-2xl text-[11px] text-amber-300 space-y-1">
                          <span className="font-bold flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> SLA de Atención
                          </span>
                          <p className="text-slate-300">
                            "Por favor espere en el transcurso de 8 horas para que le den solución."
                          </p>
                          <span className="text-[10px] text-amber-400/90 block font-semibold">
                            ⚠️ Solo se permite 1 solicitud a la vez.
                          </span>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">
                            Tu Nombre *
                          </label>
                          <input
                            type="text"
                            required
                            value={simUserName}
                            onChange={e => setSimUserName(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">
                            Operador Móvil
                          </label>
                          <select
                            value={simSelectedOperator}
                            onChange={e => setSimSelectedOperator(Number(e.target.value) || '')}
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
                          >
                            <option value="">Seleccionar operador...</option>
                            {safeOperators.map(op => (
                              <option key={op.id} value={op.id}>
                                {op.bandera || '📱'} {op.nombre} ({op.pais || 'Global'})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">
                            Detalles o Notas para el Administrador
                          </label>
                          <textarea
                            rows={3}
                            value={simDetails}
                            onChange={e => setSimDetails(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2 text-xs text-white outline-none resize-none"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={simLoading}
                          className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/20 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Enviar Solicitud de Archivo</span>
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </div>

              {/* Documentation & Device ID Switcher */}
              <div className="md:col-span-6 space-y-4">
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-indigo-400" />
                    <span>Control de Identidad del Dispositivo (device_id)</span>
                  </h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    La regla estricta estipula que cada dispositivo solo puede tener <strong>1 solicitud activa</strong> a la vez. Si intentas enviar una segunda solicitud con el mismo <code className="text-indigo-300">device_id</code>, el servidor responderá con código <code className="text-rose-400">409 Conflict</code>.
                  </p>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={simDeviceId}
                      onChange={e => setSimDeviceId(e.target.value)}
                      className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-indigo-300 font-mono outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const newId = 'DEVICE-APK-' + Math.floor(1000 + Math.random() * 9000);
                        setSimDeviceId(newId);
                        loadSimActiveRequest(newId);
                      }}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl"
                    >
                      Generar Nuevo
                    </button>
                  </div>
                </div>

                <div className="p-4 bg-slate-950/70 border border-slate-800/80 rounded-2xl space-y-2 text-xs">
                  <span className="font-bold text-white block">Endpoints HTTP Utilizados por la APK:</span>
                  <ul className="space-y-1.5 font-mono text-[11px] text-indigo-300">
                    <li>• GET /api/public/files/manual-requests/manual-options</li>
                    <li>• GET /api/public/files/manual-requests/active?device_id=...</li>
                    <li>• POST /api/public/files/manual-requests</li>
                    <li>• POST /api/public/files/manual-requests/:id/message</li>
                    <li>• GET /api/public/files/manual-requests/:id/download</li>
                    <li>• POST /api/public/files/manual-requests/:id/download-confirm</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
