import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Send,
  CheckCheck,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Lock,
  Smartphone,
  X,
  MessageCircle,
  Hash,
  ShieldCheck,
  HelpCircle,
  Image as ImageIcon,
  ChevronLeft,
  Sparkles,
  ExternalLink,
  Sliders,
  Eye,
  EyeOff,
  Save,
  Activity,
  Plus
} from 'lucide-react';

interface MessagesTabProps {
  token: string | null;
}

export interface ReporteSoporte {
  id: number;
  device_id: string;
  descripcion: string;
  imagen_url?: string;
  telegram_topic_id?: number;
  telegram_chat_id?: string;
  estado: 'pendiente' | 'en_atencion' | 'resuelto' | 'cerrado';
  ip?: string;
  user_agent?: string;
  total_mensajes?: number;
  ultimo_mensaje?: string;
  ultimo_mensaje_fecha?: string;
  creado_en: string;
  actualizado_en: string;
}

export interface MensajeSoporte {
  id: number;
  reporte_id: number;
  remitente: 'usuario' | 'admin' | 'sistema';
  mensaje: string;
  imagen_url?: string;
  telegram_message_id?: number;
  creado_en: string;
}

const QUICK_RESPONSES = [
  '👋 ¡Hola! Hemos recibido tu reporte. Ya estamos revisando el problema en los servidores.',
  '🔄 Por favor prueba desconectando y volviendo a conectar en la app.',
  '⚙️ ¿Podrías confirmarnos qué operador móvil y versión de Android utilizas?',
  '✅ El inconveniente en el servidor ha sido solucionado. Por favor intenta conectarte ahora.',
  '🔒 Caso resuelto con éxito. Muchas gracias por reportarlo y ayudar a mejorar AVG.'
];

export const MessagesTab: React.FC<MessagesTabProps> = ({ token }) => {
  // Navigation & Selection
  const [reports, setReports] = useState<ReporteSoporte[]>([]);
  const [selectedReport, setSelectedReport] = useState<ReporteSoporte | null>(null);
  const [messages, setMessages] = useState<MensajeSoporte[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [inputText, setInputText] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pendiente' | 'en_atencion' | 'resuelto' | 'cerrado'>('all');
  const [counts, setCounts] = useState({
    total: 0,
    pendientes: 0,
    en_atencion: 0,
    resueltos: 0,
    cerrados: 0
  });

  // Image Lightbox Modal
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);

  // Telegram Settings Modal
  const [showTelegramModal, setShowTelegramModal] = useState(false);
  const [telegramToken, setTelegramToken] = useState('8694556189:AAEjzMCjVGj1JJe5Fg7Wv460ULNzNBATV4w');
  const [telegramChatId, setTelegramChatId] = useState('-1004303816573');
  const [telegramEnabled, setTelegramEnabled] = useState(true);
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // Test Simulation Modal
  const [showSimModal, setShowSimModal] = useState(false);
  const [simDeviceId, setSimDeviceId] = useState(`DEV-${Math.random().toString(36).substring(2, 8).toUpperCase()}`);
  const [simDescription, setSimDescription] = useState('No me conecta el túnel al intentar usar datos móviles.');
  const [simulating, setSimulating] = useState(false);

  // Closing report action
  const [closing, setClosing] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const chatBottomRef = useRef<HTMLDivElement>(null);

  const authFetch = (url: string, options: RequestInit = {}) => {
    return fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`
      }
    });
  };

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Load telegram settings
  const loadTelegramSettings = async () => {
    try {
      const res = await authFetch('/api/admin/soporte/telegram-settings');
      const data = await res.json();
      if (data.codigo === 0 && data.data) {
        if (data.data.token) setTelegramToken(data.data.token);
        if (data.data.chatId) setTelegramChatId(data.data.chatId);
        setTelegramEnabled(Boolean(data.data.enabled));
      }
    } catch (e) {}
  };

  // Load support tickets list
  const loadReports = async (silent: boolean = false) => {
    if (!silent) setLoadingList(true);
    try {
      let url = `/api/admin/soporte/reportes?limit=100`;
      if (statusFilter !== 'all') url += `&estado=${statusFilter}`;
      if (searchTerm.trim()) url += `&q=${encodeURIComponent(searchTerm.trim())}`;

      const res = await authFetch(url);
      const data = await res.json();
      if (data.codigo === 0 && data.data) {
        setReports(data.data.items || []);
        if (data.data.summary) {
          setCounts(data.data.summary);
        }

        if (selectedReport) {
          const updated = (data.data.items || []).find((r: ReporteSoporte) => r.id === selectedReport.id);
          if (updated) {
            setSelectedReport(prev => ({ ...prev, ...updated }));
          }
        }
      }
    } catch (err: any) {
      if (!silent) showToast('Error al cargar reportes: ' + err.message, 'error');
    } finally {
      if (!silent) setLoadingList(false);
    }
  };

  // Load messages for selected ticket
  const loadMessages = async (reportId: number, silent: boolean = false) => {
    if (!silent) setLoadingMessages(true);
    try {
      const res = await authFetch(`/api/admin/soporte/reportes/${reportId}`);
      const data = await res.json();
      if (data.codigo === 0 && data.data) {
        setMessages(data.data.mensajes || []);
        setSelectedReport(prev => (prev ? { ...prev, ...data.data } : data.data));
      }
    } catch (err: any) {
      if (!silent) showToast('Error al cargar mensajes: ' + err.message, 'error');
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  };

  useEffect(() => {
    loadReports();
    loadTelegramSettings();
  }, [statusFilter, searchTerm]);

  useEffect(() => {
    if (selectedReport?.id) {
      loadMessages(selectedReport.id);
    } else {
      setMessages([]);
    }
  }, [selectedReport?.id]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Live polling every 5s
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      loadReports(true);
      if (selectedReport?.id) {
        loadMessages(selectedReport.id, true);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [autoRefresh, selectedReport?.id]);

  // Send admin message
  const handleSendMessage = async (customText?: string) => {
    const textToSend = (customText !== undefined ? customText : inputText).trim();
    if (!textToSend || !selectedReport) return;

    setSendingMessage(true);
    try {
      const res = await authFetch(`/api/admin/soporte/reportes/${selectedReport.id}/mensaje`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensaje: textToSend })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        setInputText('');
        await loadMessages(selectedReport.id, true);
        await loadReports(true);
      } else {
        showToast(data.mensaje || 'Error al enviar respuesta', 'error');
      }
    } catch (err: any) {
      showToast('Error de red al enviar: ' + err.message, 'error');
    } finally {
      setSendingMessage(false);
    }
  };

  // Close / Resolve ticket
  const handleCloseReport = async () => {
    if (!selectedReport) return;
    if (!confirm(`¿Marcar este reporte de ${selectedReport.device_id} como RESUELTO y cerrar su tema en Telegram?`)) {
      return;
    }

    setClosing(true);
    try {
      const res = await authFetch(`/api/admin/soporte/reportes/${selectedReport.id}/cerrar`, {
        method: 'POST'
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('Caso de soporte resuelto y tema en Telegram cerrado.');
        await loadMessages(selectedReport.id, true);
        await loadReports(true);
      } else {
        showToast(data.mensaje || 'Error al cerrar reporte', 'error');
      }
    } catch (err: any) {
      showToast('Error: ' + err.message, 'error');
    } finally {
      setClosing(false);
    }
  };

  // Change status
  const handleStatusChange = async (newStatus: string) => {
    if (!selectedReport) return;
    try {
      const res = await authFetch(`/api/admin/soporte/reportes/${selectedReport.id}/estado`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado: newStatus })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('Estado actualizado.');
        setSelectedReport(prev => (prev ? { ...prev, estado: newStatus as any } : null));
        loadReports(true);
      }
    } catch (e) {}
  };

  // Save Telegram Settings
  const handleSaveTelegram = async () => {
    setSavingSettings(true);
    try {
      const payload: any = {
        chatId: telegramChatId.trim(),
        enabled: telegramEnabled
      };
      if (telegramToken.trim() && !telegramToken.trim().startsWith('••••')) {
        payload.token = telegramToken.trim();
      }
      const res = await authFetch('/api/admin/soporte/telegram-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('Ajustes de Telegram actualizados y guardados correctamente.');
        setShowTelegramModal(false);
        await loadTelegramSettings();
      } else {
        showToast(data.mensaje || 'Error al guardar ajustes', 'error');
      }
    } catch (e: any) {
      showToast('Error de red: ' + e.message, 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  // Test Telegram Connection
  const handleTestTelegram = async () => {
    setTestingTelegram(true);
    setTestResult(null);
    try {
      const res = await authFetch('/api/admin/soporte/telegram-settings/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: telegramToken.trim(),
          chatId: telegramChatId.trim()
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        setTestResult({
          ok: true,
          message: `¡Conexión Exitosa! Bot: ${data.data?.bot?.first_name} (@${data.data?.bot?.username}), Grupo: ${data.data?.chat?.title}`
        });
      } else {
        setTestResult({
          ok: false,
          message: data.mensaje || 'Fallo al verificar con Telegram'
        });
      }
    } catch (e: any) {
      setTestResult({ ok: false, message: e.message });
    } finally {
      setTestingTelegram(false);
    }
  };

  // Simulate mobile report
  const handleSimulateReport = async () => {
    if (!simDescription.trim()) return;
    setSimulating(true);
    try {
      const res = await fetch('/api/Soporte/Reporte', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-device-id': simDeviceId.trim()
        },
        body: JSON.stringify({
          device_id: simDeviceId.trim(),
          descripcion: simDescription.trim()
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(`¡Reporte móvil simulado con éxito! Se creó el tema en Telegram.`);
        setShowSimModal(false);
        setSimDeviceId(`DEV-${Math.random().toString(36).substring(2, 8).toUpperCase()}`);
        await loadReports();
        if (data.data?.id) {
          const newReport = {
            id: data.data.id,
            device_id: simDeviceId.trim(),
            descripcion: simDescription.trim(),
            telegram_topic_id: data.data.telegram_topic_id,
            estado: 'pendiente' as const,
            creado_en: new Date().toISOString(),
            actualizado_en: new Date().toISOString()
          };
          setSelectedReport(newReport);
        }
      } else {
        showToast(data.mensaje || 'Error al simular reporte', 'error');
      }
    } catch (e: any) {
      showToast('Error: ' + e.message, 'error');
    } finally {
      setSimulating(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pendiente':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
            Pendiente
          </span>
        );
      case 'en_atencion':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
            En Atención
          </span>
        );
      case 'resuelto':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
            <CheckCheck className="w-3 h-3 text-emerald-400" />
            Resuelto
          </span>
        );
      case 'cerrado':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 flex items-center gap-1">
            <Lock className="w-3 h-3 text-slate-500" />
            Cerrado
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)] max-w-full overflow-hidden bg-slate-950 text-slate-100 rounded-2xl border border-slate-800/80 shadow-2xl relative">
      {/* Toast */}
      {toast && (
        <div
          className={`absolute top-4 right-4 z-50 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-xl border flex items-center gap-2 animate-fade-in ${
            toast.type === 'error'
              ? 'bg-rose-950/90 text-rose-200 border-rose-500/40'
              : toast.type === 'info'
              ? 'bg-sky-950/90 text-sky-200 border-sky-500/40'
              : 'bg-emerald-950/90 text-emerald-200 border-emerald-500/40'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Main Split Layout: Left Ticket List + Right Chat */}
      <div className="flex-1 flex overflow-hidden">
        {/* ======================================================================= */}
        {/* LEFT COLUMN: TICKETS & SUPPORT CONVERSATIONS LIST */}
        {/* ======================================================================= */}
        <div
          className={`w-full md:w-80 lg:w-96 bg-slate-900/70 border-r border-slate-800 flex flex-col shrink-0 ${
            selectedReport ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Header */}
          <div className="p-4 border-b border-slate-800/80 bg-slate-950/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-md shadow-indigo-600/20">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <span>Soporte & Reportes</span>
                    {counts.pendientes > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-slate-950 animate-pulse">
                        {counts.pendientes}
                      </span>
                    )}
                  </h2>
                  <p className="text-[11px] text-slate-400">Atención a dispositivos en Telegram</p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowTelegramModal(true)}
                  title="Ajustes de Telegram (Bot y Supergrupo)"
                  className="p-1.5 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowSimModal(true)}
                  title="Simular reporte desde móvil"
                  className="p-1.5 rounded-lg text-xs text-indigo-400 hover:text-indigo-300 hover:bg-indigo-950/40 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setAutoRefresh(!autoRefresh)}
                  title={autoRefresh ? 'Sondeo en vivo activo (cada 5s)' : 'Sondeo pausado'}
                  className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
                    autoRefresh ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${autoRefresh && loadingList ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar por ID de dispositivo o error..."
                className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 rounded-xl pl-8.5 pr-8 py-2 text-xs text-white placeholder-slate-500 outline-none transition font-mono"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] no-scrollbar">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded-lg font-medium transition shrink-0 ${
                  statusFilter === 'all'
                    ? 'bg-indigo-600 text-white font-bold'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                Todos ({counts.total})
              </button>
              <button
                onClick={() => setStatusFilter('pendiente')}
                className={`px-2.5 py-1 rounded-lg font-medium transition shrink-0 flex items-center gap-1 ${
                  statusFilter === 'pendiente'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-800/80 text-amber-300/80 hover:text-amber-200'
                }`}
              >
                <span>Pendientes</span>
                <span className="text-[10px] opacity-80">({counts.pendientes})</span>
              </button>
              <button
                onClick={() => setStatusFilter('en_atencion')}
                className={`px-2.5 py-1 rounded-lg font-medium transition shrink-0 flex items-center gap-1 ${
                  statusFilter === 'en_atencion'
                    ? 'bg-sky-500 text-slate-950 font-bold'
                    : 'bg-slate-800/80 text-sky-300/80 hover:text-sky-200'
                }`}
              >
                <span>En Atención</span>
                <span className="text-[10px] opacity-80">({counts.en_atencion})</span>
              </button>
              <button
                onClick={() => setStatusFilter('resuelto')}
                className={`px-2.5 py-1 rounded-lg font-medium transition shrink-0 flex items-center gap-1 ${
                  statusFilter === 'resuelto'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-slate-800/80 text-emerald-300/80 hover:text-emerald-200'
                }`}
              >
                <span>Resueltos</span>
                <span className="text-[10px] opacity-80">({counts.resueltos})</span>
              </button>
            </div>
          </div>

          {/* Ticket List Items */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
            {loadingList && reports.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-2">
                <RefreshCw className="w-5 h-5 animate-spin text-indigo-400" />
                <span>Cargando tickets de soporte...</span>
              </div>
            ) : reports.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs space-y-2">
                <MessageCircle className="w-8 h-8 mx-auto text-slate-600" />
                <p className="font-semibold text-slate-400">No hay reportes de soporte en esta vista</p>
                <p className="text-[11px] text-slate-600">
                  Cuando los usuarios envíen reportes de errores desde la app móvil, aparecerán aquí.
                </p>
                <button
                  type="button"
                  onClick={() => setShowSimModal(true)}
                  className="mt-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Probar / Simular Reporte</span>
                </button>
              </div>
            ) : (
              reports.map(rep => {
                const isSelected = selectedReport?.id === rep.id;
                const shortDevice = rep.device_id.length > 14 ? rep.device_id.slice(0, 8) + '...' + rep.device_id.slice(-4) : rep.device_id;

                return (
                  <div
                    key={rep.id}
                    onClick={() => setSelectedReport(rep)}
                    className={`p-3.5 transition cursor-pointer flex items-start gap-3 hover:bg-slate-800/40 relative ${
                      isSelected
                        ? 'bg-indigo-600/15 border-l-4 border-indigo-500'
                        : 'border-l-4 border-transparent'
                    }`}
                  >
                    {/* Device Icon Avatar */}
                    <div className="relative shrink-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-indigo-400 shadow-sm">
                        <Smartphone className="w-5 h-5" />
                      </div>
                      {rep.estado === 'pendiente' && (
                        <span className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full bg-amber-400 ring-2 ring-slate-900 animate-pulse" />
                      )}
                      {rep.estado === 'en_atencion' && (
                        <span className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full bg-sky-400 ring-2 ring-slate-900" />
                      )}
                      {rep.estado === 'resuelto' && (
                        <span className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-slate-900" />
                      )}
                    </div>

                    {/* Report Information */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className="text-xs font-bold text-white truncate font-mono">
                          {shortDevice}
                        </h4>
                        <span className="text-[10px] text-slate-500 shrink-0 font-mono">
                          #{rep.id}
                        </span>
                      </div>

                      {/* Description excerpt */}
                      <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                        {rep.descripcion}
                      </p>

                      {/* Footer Row: Status + Telegram Topic + Image Badge */}
                      <div className="flex items-center justify-between gap-1 pt-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {getStatusBadge(rep.estado)}
                          {rep.telegram_topic_id && (
                            <span className="px-1.5 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 text-[9px] font-mono flex items-center gap-0.5">
                              <Hash className="w-2.5 h-2.5" />
                              {rep.telegram_topic_id}
                            </span>
                          )}
                        </div>

                        {rep.imagen_url && (
                          <span className="text-[10px] text-sky-400 flex items-center gap-0.5 font-semibold">
                            <ImageIcon className="w-3 h-3" />
                            Captura
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ======================================================================= */}
        {/* RIGHT COLUMN: MAIN WHATSAPP / MESSENGER CHAT WORKSPACE */}
        {/* ======================================================================= */}
        <div
          className={`flex-1 flex flex-col bg-slate-950 overflow-hidden ${
            !selectedReport ? 'hidden md:flex' : 'flex'
          }`}
        >
          {selectedReport ? (
            <>
              {/* Chat Top Header */}
              <div className="p-3.5 sm:p-4 border-b border-slate-800 bg-slate-900/80 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedReport(null)}
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 md:hidden transition"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>

                  <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-indigo-400 shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-white font-mono truncate">
                        {selectedReport.device_id}
                      </h3>
                      {getStatusBadge(selectedReport.estado)}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                      <span className="text-[11px] text-slate-400 font-mono">
                        Ticket #{selectedReport.id}
                      </span>
                      {selectedReport.telegram_topic_id && (
                        <>
                          <span className="text-slate-600">•</span>
                          <span className="flex items-center gap-1 text-[11px] font-mono text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded border border-indigo-500/20">
                            <MessageCircle className="w-3 h-3 text-indigo-400" />
                            Telegram Tema #{selectedReport.telegram_topic_id}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Header Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {/* Status Dropdown Selector */}
                  <select
                    value={selectedReport.estado}
                    onChange={e => handleStatusChange(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none cursor-pointer"
                  >
                    <option value="pendiente">🟡 Pendiente</option>
                    <option value="en_atencion">🔵 En Atención</option>
                    <option value="resuelto">🟢 Resuelto</option>
                    <option value="cerrado">⚫ Cerrado</option>
                  </select>

                  {/* Close / Resolve Button */}
                  {selectedReport.estado !== 'resuelto' && selectedReport.estado !== 'cerrado' && (
                    <button
                      type="button"
                      onClick={handleCloseReport}
                      disabled={closing}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shadow-md shadow-emerald-600/20"
                      title="Marcar como resuelto y cerrar tema en Telegram"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{closing ? 'Cerrando...' : 'Resolver Caso'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => loadMessages(selectedReport.id)}
                    disabled={loadingMessages}
                    className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition cursor-pointer"
                    title="Actualizar mensajes"
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingMessages ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Chat Messages Body (WhatsApp / Messenger Style) */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px] bg-slate-950">
                {/* Initial Issue Card */}
                <div className="max-w-lg mx-auto my-3 p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400">
                        <AlertCircle className="w-4 h-4" />
                      </span>
                      <span className="text-xs font-bold text-white">Reporte Inicial del Usuario</span>
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {new Date(selectedReport.creado_en).toLocaleString()}
                    </span>
                  </div>

                  {/* Problem Description */}
                  <div className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
                    {selectedReport.descripcion}
                  </div>

                  {/* Attached Screenshot Image */}
                  {selectedReport.imagen_url && (
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                        Captura de pantalla adjunta por el usuario:
                      </span>
                      <div
                        onClick={() => setLightboxImageUrl(selectedReport.imagen_url || null)}
                        className="relative rounded-xl overflow-hidden border border-slate-800 max-h-60 bg-black cursor-pointer group"
                      >
                        <img
                          src={selectedReport.imagen_url}
                          alt="Captura de pantalla del problema"
                          className="w-full h-auto max-h-60 object-contain mx-auto group-hover:scale-105 transition duration-300"
                        />
                        <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                          <span className="px-3 py-1.5 bg-slate-900/90 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 shadow-lg">
                            <Eye className="w-3.5 h-3.5" /> Ver en Pantalla Completa
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {selectedReport.telegram_topic_id && (
                    <div className="pt-1 text-[11px] text-emerald-400 font-mono flex items-center gap-1.5">
                      <CheckCheck className="w-3.5 h-3.5" />
                      Tema vinculado en Supergrupo Telegram: #{selectedReport.telegram_topic_id}
                    </div>
                  )}
                </div>

                {/* Message Bubbles */}
                {messages.length === 0 ? (
                  <div className="py-8 text-center text-slate-500 text-xs">
                    <p>No hay mensajes adicionales en este hilo aún.</p>
                  </div>
                ) : (
                  messages.map(msg => {
                    const isAdmin = msg.remitente === 'admin';
                    const isSystem = msg.remitente === 'sistema';

                    if (isSystem) {
                      return (
                        <div key={msg.id} className="text-center my-2">
                          <span className="inline-block px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-[10px] text-slate-400">
                            {msg.mensaje}
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 shadow-md relative ${
                            isAdmin
                              ? 'bg-gradient-to-br from-indigo-600 to-indigo-700 text-white rounded-tr-none'
                              : 'bg-slate-900 border border-slate-800 text-slate-100 rounded-tl-none'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 text-[10px] font-semibold mb-1 opacity-80">
                            <span>{isAdmin ? '🛡️ Soporte AVG (Admin)' : `📱 ${selectedReport.device_id.slice(-8)}`}</span>
                            <span className="text-[9px] font-mono">
                              {isAdmin ? 'Panel Web' : 'App Móvil'}
                            </span>
                          </div>

                          {msg.imagen_url && (
                            <div
                              onClick={() => setLightboxImageUrl(msg.imagen_url || null)}
                              className="mb-2 rounded-xl overflow-hidden cursor-pointer max-h-48 border border-white/10"
                            >
                              <img src={msg.imagen_url} alt="Captura" className="w-full h-auto object-cover" />
                            </div>
                          )}

                          <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                            {msg.mensaje}
                          </p>

                          <div className="flex items-center justify-end gap-1 mt-1 text-[9px] opacity-75">
                            <span>
                              {new Date(msg.creado_en).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </span>
                            {isAdmin && <CheckCheck className="w-3 h-3 text-sky-300" />}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatBottomRef} />
              </div>

              {/* Quick Replies Bar */}
              <div className="px-3.5 py-2 bg-slate-900/60 border-t border-slate-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider shrink-0 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-400" /> Respuestas Rápidas:
                </span>
                {QUICK_RESPONSES.map((qr, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSendMessage(qr)}
                    disabled={sendingMessage}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] whitespace-nowrap transition cursor-pointer border border-slate-700/60 shrink-0"
                  >
                    {qr.slice(0, 36)}...
                  </button>
                ))}
              </div>

              {/* Input Bar */}
              <form
                onSubmit={e => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="p-3 bg-slate-900 border-t border-slate-800 flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={e => setInputText(e.target.value)}
                  placeholder={`Responder a ${selectedReport.device_id.slice(-8)} (se sincroniza con Telegram)...`}
                  className="flex-1 bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 outline-none transition"
                />

                <button
                  type="submit"
                  disabled={sendingMessage || !inputText.trim()}
                  className="p-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white rounded-xl shadow-lg shadow-indigo-600/20 transition cursor-pointer flex items-center justify-center shrink-0"
                  title="Enviar respuesta"
                >
                  <Send className={`w-4 h-4 ${sendingMessage ? 'animate-spin' : ''}`} />
                </button>
              </form>
            </>
          ) : (
            /* Empty State: No Ticket Selected */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-950">
              <div className="max-w-md space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto shadow-xl shadow-indigo-500/5">
                  <HelpCircle className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Centro de Soporte & Reportes de Usuarios
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Selecciona un reporte a la izquierda para atender al usuario en tiempo real. Los reportes se identifican por el ID del dispositivo y se sincronizan con los temas del supergrupo de Telegram.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-left pt-2">
                  <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
                    <span className="text-[10px] font-bold text-amber-400 uppercase flex items-center gap-1">
                      <Smartphone className="w-3 h-3" /> Solo Device ID
                    </span>
                    <p className="text-[11px] text-slate-400">
                      El usuario no necesita registrarse. El ticket y el tema se crean con el ID del dispositivo.
                    </p>
                  </div>

                  <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
                    <span className="text-[10px] font-bold text-emerald-400 uppercase flex items-center gap-1">
                      <ImageIcon className="w-3 h-3" /> Captura de Error
                    </span>
                    <p className="text-[11px] text-slate-400">
                      Soporta subida de una captura de pantalla que se envía directo a Telegram.
                    </p>
                  </div>
                </div>

                <div className="pt-2 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSimModal(true)}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Simular Nuevo Reporte Móvil</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTelegramModal(true)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer border border-slate-700"
                  >
                    <Sliders className="w-4 h-4" />
                    <span>Ajustes Telegram</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ======================================================================= */}
      {/* MODAL: LIGHTBOX PARA IMAGEN DE CAPTURA */}
      {/* ======================================================================= */}
      {lightboxImageUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-fade-in"
          onClick={() => setLightboxImageUrl(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center">
            <button
              onClick={() => setLightboxImageUrl(null)}
              className="absolute -top-10 right-0 p-2 text-white hover:text-slate-300"
            >
              <X className="w-6 h-6" />
            </button>
            <img
              src={lightboxImageUrl}
              alt="Captura ampliada"
              className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl border border-slate-800"
            />
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL: AJUSTES TELEGRAM (BOT Y GRUPO DE SOPORTE) */}
      {/* ======================================================================= */}
      {showTelegramModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-600/20 text-indigo-400 rounded-xl border border-indigo-500/30">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Configuración Telegram Soporte</h3>
                  <p className="text-xs text-slate-400">Bot y Supergrupo con Foros para Reportes</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTelegramModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Telegram Bot Token
                </label>
                <div className="relative">
                  <input
                    type={showTokenInput ? 'text' : 'password'}
                    value={telegramToken}
                    onChange={e => setTelegramToken(e.target.value)}
                    placeholder="Ej: 8694556189:AAEjzMCjVGj1JJe5..."
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl pl-3 pr-9 py-2 text-xs text-white font-mono outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowTokenInput(!showTokenInput)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white p-1"
                  >
                    {showTokenInput ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Chat ID Supergrupo con Temas (Normalmente -100...)
                </label>
                <input
                  type="text"
                  value={telegramChatId}
                  onChange={e => setTelegramChatId(e.target.value)}
                  placeholder="Ej: -1004303816573"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="tgActive"
                  checked={telegramEnabled}
                  onChange={e => setTelegramEnabled(e.target.checked)}
                  className="rounded border-slate-800 text-indigo-600 focus:ring-0 cursor-pointer"
                />
                <label htmlFor="tgActive" className="text-xs text-slate-300 cursor-pointer">
                  Habilitar creación de temas automáticos en Telegram para cada reporte
                </label>
              </div>

              {testResult && (
                <div
                  className={`p-3 rounded-xl border text-xs font-medium ${
                    testResult.ok
                      ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
                      : 'bg-rose-950/30 border-rose-500/40 text-rose-300'
                  }`}
                >
                  {testResult.message}
                </div>
              )}

              <div className="pt-2 flex justify-between items-center border-t border-slate-800">
                <button
                  type="button"
                  onClick={handleTestTelegram}
                  disabled={testingTelegram}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Activity className={`w-3.5 h-3.5 ${testingTelegram ? 'animate-spin text-indigo-400' : 'text-emerald-400'}`} />
                  <span>{testingTelegram ? 'Verificando...' : 'Probar Conexión'}</span>
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowTelegramModal(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
                  >
                    Cerrar
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveTelegram}
                    disabled={savingSettings}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-indigo-600/20 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingSettings ? 'Guardando...' : 'Guardar Ajustes'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL: SIMULADOR DE REPORTE MÓVIL */}
      {/* ======================================================================= */}
      {showSimModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-600/20 text-indigo-400 rounded-xl border border-indigo-500/30">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Simular Reporte Móvil</h3>
                  <p className="text-xs text-slate-400">Prueba el endpoint /api/Soporte/Reporte</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSimModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  ID del Dispositivo (Automático / App)
                </label>
                <input
                  type="text"
                  value={simDeviceId}
                  onChange={e => setSimDeviceId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Descripción del Problema *
                </label>
                <textarea
                  rows={3}
                  value={simDescription}
                  onChange={e => setSimDescription(e.target.value)}
                  placeholder="Describe lo que le ocurre al usuario..."
                  className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl p-3 text-xs text-white outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowSimModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSimulateReport}
                  disabled={simulating}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-indigo-600/20 cursor-pointer"
                >
                  <Send className={`w-3.5 h-3.5 ${simulating ? 'animate-spin' : ''}`} />
                  <span>{simulating ? 'Enviando...' : 'Enviar Reporte Test'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MessagesTab;
