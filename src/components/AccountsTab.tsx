import React, { useState, useEffect } from 'react';
import {
  Gift,
  Plus,
  Search,
  Filter,
  Eye,
  EyeOff,
  Copy,
  Check,
  Mail,
  Send,
  Trash2,
  Edit3,
  RefreshCw,
  FolderTree,
  Code2,
  ExternalLink,
  Lock,
  Unlock,
  CheckCircle2,
  AlertTriangle,
  X,
  Tv,
  Music,
  Gamepad2,
  Film,
  Sparkles,
  Shield,
  Layers,
  Smartphone,
  ChevronRight,
  Clock,
  Save,
  Users
} from 'lucide-react';

export interface AccountCategory {
  id: number;
  nombre: string;
  descripcion?: string;
  icono?: string;
  color?: string;
  activo?: number;
  orden?: number;
  message_thread_id?: number;
  chat_id?: string;
  total_cuentas?: number;
  cuentas_disponibles?: number;
  cuentas_entregadas?: number;
}

export interface AccountItem {
  id: number;
  categoria_cuenta_id: number;
  categoria_nombre: string;
  categoria_color?: string;
  categoria_icono?: string;
  correo: string;
  password: string;
  pin?: string;
  notas?: string;
  wallpaper_id?: number | null;
  wallpaper_nombre?: string;
  wallpaper_imagen?: string;
  wallpaper_premium?: number;
  wallpaper_ids?: number[];
  wallpapers?: Array<{
    cod_wallpaper: number;
    nombre: string;
    categoria?: string;
    url_imagen?: string;
    es_premium?: number;
  }>;
  limite_entregas?: number;
  total_entregas?: number;
  cupos_restantes?: number;
  estado: 'DISPONIBLE' | 'ENTREGADA' | 'AGOTADA' | 'RESERVADA';
  entregada_a_email?: string;
  entregada_en?: string;
  telegram_message_id?: string;
  telegram_chat_id?: string;
  telegram_thread_id?: number;
  creado_por?: string;
  creado_en?: string;
}

export interface AccountDelivery {
  id: number;
  cuenta_id: number;
  categoria_nombre: string;
  correo_cuenta: string;
  wallpaper_id?: number;
  wallpaper_nombre?: string;
  email_destinatario: string;
  estado_envio: string;
  detalles?: string;
  enviado_en: string;
}

interface AccountsTabProps {
  admin: any;
  token: string | null;
  showToast: (msg: string, type?: 'success' | 'error') => void;
  wallpapers?: any[];
  onNavigateTab?: (tab: string) => void;
}

export const AccountsTab: React.FC<AccountsTabProps> = ({
  admin,
  token,
  showToast,
  wallpapers = [],
  onNavigateTab
}) => {
  const [subTab, setSubTab] = useState<'inventory' | 'categories' | 'telegram' | 'deliveries' | 'flutter'>('inventory');
  const [stats, setStats] = useState<any>(null);
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [categories, setCategories] = useState<AccountCategory[]>([]);
  const [deliveries, setDeliveries] = useState<AccountDelivery[]>([]);
  const [loading, setLoading] = useState(false);

  const isSuperAdmin = admin?.rol === 'SUPERADMIN';

  // Delete Confirmation Modals state (Superadmin Only)
  const [accountToDelete, setAccountToDelete] = useState<AccountItem | null>(null);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const [catToDelete, setCatToDelete] = useState<{ category: AccountCategory; force?: boolean } | null>(null);
  const [isDeletingCat, setIsDeletingCat] = useState(false);

  const [showResetModal, setShowResetModal] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Telegram Group & Bot State for Accounts
  const [tgAccountsConfig, setTgAccountsConfig] = useState<any>(null);
  const [tgAccountsBotToken, setTgAccountsBotToken] = useState('');
  const [tgAccountsChatId, setTgAccountsChatId] = useState('');
  const [tgAccountsSyncActive, setTgAccountsSyncActive] = useState(true);
  const [showTgAccountsToken, setShowTgAccountsToken] = useState(false);
  const [savingTgAccounts, setSavingTgAccounts] = useState(false);
  const [testingTgAccounts, setTestingTgAccounts] = useState(false);
  const [syncingCatId, setSyncingCatId] = useState<number | null>(null);
  const [syncingAccountId, setSyncingAccountId] = useState<number | null>(null);

  // Filters for accounts inventory
  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Password visibility map
  const [visiblePasswords, setVisiblePasswords] = useState<{ [id: number]: boolean }>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Account Modal (Create / Edit)
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<number | null>(null);
  const [accCategory, setAccCategory] = useState<number | ''>('');
  const [accEmail, setAccEmail] = useState('');
  const [accPassword, setAccPassword] = useState('');
  const [accPin, setAccPin] = useState('');
  const [accNotas, setAccNotas] = useState('');
  const [accWallpaperId, setAccWallpaperId] = useState<number | ''>('');
  const [accWallpaperIds, setAccWallpaperIds] = useState<number[]>([]);
  const [accWallpaperSearch, setAccWallpaperSearch] = useState('');
  const [accLimiteEntregas, setAccLimiteEntregas] = useState<number>(1);
  const [accResetEntregas, setAccResetEntregas] = useState(false);
  const [accExistingTotalEntregas, setAccExistingTotalEntregas] = useState<number>(0);
  const [accEstado, setAccEstado] = useState<'DISPONIBLE' | 'ENTREGADA' | 'AGOTADA'>('DISPONIBLE');
  const [accSyncTelegram, setAccSyncTelegram] = useState(true);
  const [savingAccount, setSavingAccount] = useState(false);
  const [accError, setAccError] = useState('');

  // Category Modal (Create / Edit)
  const [showCatModal, setShowCatModal] = useState(false);
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catIcon, setCatIcon] = useState('Tv');
  const [catColor, setCatColor] = useState('#e50914');
  const [catSyncTelegram, setCatSyncTelegram] = useState(true);
  const [savingCat, setSavingCat] = useState(false);
  const [catError, setCatError] = useState('');

  // Test Email Modal
  const [showTestModal, setShowTestModal] = useState(false);
  const [testAccount, setTestAccount] = useState<AccountItem | null>(null);
  const [testTargetEmail, setTestTargetEmail] = useState('');
  const [testingEmail, setTestingEmail] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);

  // Live Flutter Endpoint Tester
  const [testerWallpaperId, setTesterWallpaperId] = useState<number | ''>('');
  const [testerEmail, setTesterEmail] = useState('');
  const [testingEndpoint, setTestingEndpoint] = useState(false);
  const [endpointResponse, setEndpointResponse] = useState<any>(null);

  // Dedicated Premium Wallpapers (loaded directly from backend)
  const [premiumWallpapers, setPremiumWallpapers] = useState<any[]>([]);
  const [loadingWallpapers, setLoadingWallpapers] = useState(false);

  const authHeaders = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    showToast('Copiado al portapapeles');
  };

  const togglePasswordVisibility = (id: number) => {
    setVisiblePasswords(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Load functions
  const loadStats = async () => {
    try {
      const res = await fetch('/api/admin/accounts/stats', { headers: authHeaders });
      const data = await res.json();
      if (data.codigo === 0) setStats(data.data);
    } catch (_) {}
  };

  const loadCategories = async () => {
    try {
      const res = await fetch('/api/admin/accounts/categories', { headers: authHeaders });
      const data = await res.json();
      if (data.codigo === 0) setCategories(data.data || []);
    } catch (_) {}
  };

  const loadAccounts = async () => {
    setLoading(true);
    try {
      let url = `/api/admin/accounts?limit=100`;
      if (catFilter !== 'all') url += `&categoria_id=${catFilter}`;
      if (statusFilter !== 'all') url += `&estado=${statusFilter}`;
      if (searchQuery.trim()) url += `&search=${encodeURIComponent(searchQuery.trim())}`;

      const res = await fetch(url, { headers: authHeaders });
      const data = await res.json();
      if (data.codigo === 0) {
        setAccounts(data.data?.items || []);
      }
    } catch (_) {
      showToast('Error al cargar inventario de cuentas.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadDeliveries = async () => {
    try {
      const res = await fetch('/api/admin/accounts/deliveries?limit=50', { headers: authHeaders });
      const data = await res.json();
      if (data.codigo === 0) setDeliveries(data.data?.items || []);
    } catch (_) {}
  };

  const loadTgAccountsConfig = async () => {
    try {
      const res = await fetch('/api/admin/accounts/telegram/config', { headers: authHeaders });
      const data = await res.json();
      if (data.codigo === 0) {
        setTgAccountsConfig(data.data);
        setTgAccountsBotToken(data.data.botToken || '');
        setTgAccountsChatId(data.data.chatId || '');
        setTgAccountsSyncActive(data.data.syncActive !== false);
      }
    } catch (_) {}
  };

  const loadPremiumWallpapers = async () => {
    setLoadingWallpapers(true);
    try {
      const res = await fetch('/api/admin/accounts/premium-wallpapers', { headers: authHeaders });
      const data = await res.json();
      if (data.codigo === 0 && Array.isArray(data.data)) {
        setPremiumWallpapers(data.data);
      } else if (Array.isArray(wallpapers) && wallpapers.length > 0) {
        setPremiumWallpapers(wallpapers.filter(w => w.es_premium === 1 || w.es_premium === '1'));
      }
    } catch (_) {
      if (Array.isArray(wallpapers) && wallpapers.length > 0) {
        setPremiumWallpapers(wallpapers.filter(w => w.es_premium === 1 || w.es_premium === '1'));
      }
    } finally {
      setLoadingWallpapers(false);
    }
  };

  const handleSaveTgAccountsConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTgAccounts(true);
    try {
      const res = await fetch('/api/admin/accounts/telegram/config', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          botToken: tgAccountsBotToken.trim(),
          chatId: tgAccountsChatId.trim(),
          syncActive: tgAccountsSyncActive
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        setTgAccountsConfig(data.data);
        showToast('Configuración del Supergrupo de Telegram guardada con éxito.');
      } else {
        showToast(data.mensaje || 'Error al guardar configuración.', 'error');
      }
    } catch (err: any) {
      showToast('Error de red al guardar: ' + err.message, 'error');
    } finally {
      setSavingTgAccounts(false);
    }
  };

  const handleTestTgAccountsPing = async () => {
    setTestingTgAccounts(true);
    try {
      const res = await fetch('/api/admin/accounts/telegram/test-ping', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ chat_id: tgAccountsChatId.trim() })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('¡Mensaje de prueba enviado con éxito al Supergrupo de Telegram!');
      } else {
        showToast(data.mensaje || 'Fallo al enviar mensaje a Telegram.', 'error');
      }
    } catch (err: any) {
      showToast('Error de red: ' + err.message, 'error');
    } finally {
      setTestingTgAccounts(false);
    }
  };

  const handleSyncCategoryTelegram = async (catId: number) => {
    setSyncingCatId(catId);
    try {
      const res = await fetch(`/api/admin/accounts/categories/${catId}/sync-telegram`, {
        method: 'POST',
        headers: authHeaders
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Tema creado con éxito en Telegram.');
        loadCategories();
      } else {
        showToast(data.mensaje || 'Error al sincronizar tema con Telegram.', 'error');
      }
    } catch (err: any) {
      showToast('Error de red: ' + err.message, 'error');
    } finally {
      setSyncingCatId(null);
    }
  };

  const handleSyncAccountTelegram = async (accId: number) => {
    setSyncingAccountId(accId);
    try {
      const res = await fetch(`/api/admin/accounts/${accId}/sync-telegram`, {
        method: 'POST',
        headers: authHeaders
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Cuenta publicada en Telegram.');
        loadAccounts();
      } else {
        showToast(data.mensaje || 'Error al publicar cuenta en Telegram.', 'error');
      }
    } catch (err: any) {
      showToast('Error de red: ' + err.message, 'error');
    } finally {
      setSyncingAccountId(null);
    }
  };

  useEffect(() => {
    loadStats();
    loadCategories();
    loadTgAccountsConfig();
    loadPremiumWallpapers();
  }, [token]);

  useEffect(() => {
    if (subTab === 'inventory') loadAccounts();
    if (subTab === 'categories') loadCategories();
    if (subTab === 'telegram') loadTgAccountsConfig();
    if (subTab === 'deliveries') loadDeliveries();
  }, [subTab, catFilter, statusFilter, searchQuery]);

  // Account creation / editing
  const openNewAccountModal = () => {
    loadPremiumWallpapers();
    setEditingAccountId(null);
    setAccCategory(categories[0]?.id || '');
    setAccEmail('');
    setAccPassword('');
    setAccPin('');
    setAccNotas('');
    setAccWallpaperId('');
    setAccWallpaperIds([]);
    setAccWallpaperSearch('');
    setAccLimiteEntregas(1);
    setAccResetEntregas(false);
    setAccExistingTotalEntregas(0);
    setAccEstado('DISPONIBLE');
    setAccSyncTelegram(true);
    setAccError('');
    setShowAccountModal(true);
  };

  const openEditAccountModal = (acc: AccountItem) => {
    loadPremiumWallpapers();
    setEditingAccountId(acc.id);
    setAccCategory(acc.categoria_cuenta_id);
    setAccEmail(acc.correo);
    setAccPassword(acc.password);
    setAccPin(acc.pin || '');
    setAccNotas(acc.notas || '');
    setAccWallpaperId(acc.wallpaper_id || '');
    const initialWids = acc.wallpaper_ids && acc.wallpaper_ids.length > 0
      ? acc.wallpaper_ids
      : (acc.wallpaper_id ? [acc.wallpaper_id] : []);
    setAccWallpaperIds(initialWids);
    setAccWallpaperSearch('');
    setAccLimiteEntregas(acc.limite_entregas || 1);
    setAccResetEntregas(false);
    setAccExistingTotalEntregas(acc.total_entregas || 0);
    setAccEstado((acc.estado as any) || 'DISPONIBLE');
    setAccSyncTelegram(true);
    setAccError('');
    setShowAccountModal(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accCategory) {
      setAccError('Selecciona una categoría para la cuenta.');
      showToast('Selecciona una categoría para la cuenta.', 'error');
      return;
    }
    if (!accEmail.trim() || !accPassword.trim()) {
      setAccError('El correo y la contraseña son obligatorios.');
      showToast('El correo y la contraseña son obligatorios.', 'error');
      return;
    }

    setSavingAccount(true);
    setAccError('');
    try {
      const payload = {
        categoria_cuenta_id: Number(accCategory),
        correo: accEmail.trim(),
        password: accPassword.trim(),
        pin: accPin.trim(),
        notas: accNotas.trim(),
        wallpaper_id: accWallpaperIds.length > 0 ? accWallpaperIds[0] : null,
        wallpaper_ids: accWallpaperIds,
        limite_entregas: Math.max(1, accLimiteEntregas || 1),
        reset_entregas: accResetEntregas,
        estado: accEstado,
        sync_telegram: true
      };

      const url = editingAccountId ? `/api/admin/accounts/${editingAccountId}` : '/api/admin/accounts';
      const method = editingAccountId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.codigo === 0) {
        showToast(editingAccountId ? 'Cuenta actualizada con éxito.' : (data.mensaje || 'Cuenta registrada en el inventario.'));
        setShowAccountModal(false);
        loadAccounts();
        loadStats();
        loadCategories();
      } else {
        setAccError(data.mensaje || 'Error al guardar cuenta en Telegram.');
        showToast(data.mensaje || 'Error al guardar cuenta.', 'error');
      }
    } catch (err: any) {
      setAccError('Error de comunicación con el servidor: ' + (err.message || ''));
      showToast('Error de comunicación con el servidor.', 'error');
    } finally {
      setSavingAccount(false);
    }
  };

  const requestDeleteAccount = (acc: AccountItem) => {
    if (!isSuperAdmin) {
      showToast('Acceso denegado: Solo el SUPERADMIN tiene autorización para eliminar cuentas.', 'error');
      return;
    }
    setAccountToDelete(acc);
  };

  const handleDeleteAccount = (id: number) => {
    const acc = accounts.find(a => a.id === id);
    if (acc) {
      requestDeleteAccount(acc);
    } else {
      if (!isSuperAdmin) {
        showToast('Acceso denegado: Solo el SUPERADMIN puede eliminar cuentas.', 'error');
        return;
      }
      setAccountToDelete({ id, correo: `Cuenta #${id}`, categoria_nombre: 'General' } as any);
    }
  };

  const confirmDeleteAccount = async () => {
    if (!accountToDelete) return;
    if (!isSuperAdmin) {
      showToast('Acceso denegado: Solo el SUPERADMIN puede realizar esta acción.', 'error');
      return;
    }
    setIsDeletingAccount(true);
    try {
      const res = await fetch(`/api/admin/accounts/${accountToDelete.id}`, {
        method: 'DELETE',
        headers: authHeaders
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Cuenta eliminada del inventario exitosamente.');
        setAccountToDelete(null);
        loadAccounts();
        loadStats();
        loadCategories();
      } else {
        showToast(data.mensaje || 'Error al eliminar cuenta.', 'error');
      }
    } catch (_) {
      showToast('Error de comunicación con el servidor.', 'error');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  // Category creation / editing
  const openNewCatModal = () => {
    setEditingCatId(null);
    setCatName('');
    setCatDesc('');
    setCatIcon('Tv');
    setCatColor('#e50914');
    setCatSyncTelegram(true);
    setCatError('');
    setShowCatModal(true);
  };

  const openEditCatModal = (cat: AccountCategory) => {
    setEditingCatId(cat.id);
    setCatName(cat.nombre);
    setCatDesc(cat.descripcion || '');
    setCatIcon(cat.icono || 'Gift');
    setCatColor(cat.color || '#e50914');
    setCatSyncTelegram(true);
    setCatError('');
    setShowCatModal(true);
  };

  const handleSaveCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) {
      setCatError('El nombre de la categoría es obligatorio.');
      showToast('El nombre de la categoría es obligatorio.', 'error');
      return;
    }

    setSavingCat(true);
    setCatError('');
    try {
      const payload = {
        nombre: catName.trim(),
        descripcion: catDesc.trim(),
        icono: catIcon,
        color: catColor,
        sync_telegram: true
      };

      const url = editingCatId ? `/api/admin/accounts/categories/${editingCatId}` : '/api/admin/accounts/categories';
      const method = editingCatId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.codigo === 0) {
        showToast(editingCatId ? 'Categoría de cuenta actualizada.' : (data.mensaje || 'Nueva categoría de cuenta creada.'));
        setShowCatModal(false);
        loadCategories();
        loadStats();
      } else {
        setCatError(data.mensaje || 'Error al guardar categoría en Telegram.');
        showToast(data.mensaje || 'Error al guardar categoría.', 'error');
      }
    } catch (err: any) {
      setCatError('Error de comunicación con el servidor: ' + (err.message || ''));
      showToast('Error de comunicación con el servidor.', 'error');
    } finally {
      setSavingCat(false);
    }
  };

  const requestDeleteCat = (cat: AccountCategory, force = false) => {
    if (!isSuperAdmin) {
      showToast('Acceso denegado: Solo el SUPERADMIN tiene autorización para eliminar categorías de cuentas.', 'error');
      return;
    }
    setCatToDelete({ category: cat, force });
  };

  const handleDeleteCat = (id: number, force = false) => {
    const cat = categories.find(c => c.id === id);
    if (cat) {
      requestDeleteCat(cat, force);
    }
  };

  const confirmDeleteCat = async () => {
    if (!catToDelete) return;
    if (!isSuperAdmin) {
      showToast('Acceso denegado: Solo el SUPERADMIN puede eliminar categorías de cuentas.', 'error');
      return;
    }
    setIsDeletingCat(true);
    try {
      const res = await fetch(`/api/admin/accounts/categories/${catToDelete.category.id}${catToDelete.force ? '?force=true' : ''}`, {
        method: 'DELETE',
        headers: authHeaders
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Categoría eliminada con éxito.');
        setCatToDelete(null);
        loadCategories();
        loadStats();
        loadAccounts();
      } else if (data.hasAccounts && !catToDelete.force) {
        // Upgrade force state so the confirmation modal updates to show accounts warning
        setCatToDelete({ category: catToDelete.category, force: true });
      } else {
        showToast(data.mensaje || 'Error al eliminar categoría.', 'error');
      }
    } catch (_) {
      showToast('Error al conectar con el servidor.', 'error');
    } finally {
      setIsDeletingCat(false);
    }
  };

  const requestResetAllData = () => {
    if (!isSuperAdmin) {
      showToast('Acceso denegado: Solo el SUPERADMIN tiene autorización para reiniciar el inventario.', 'error');
      return;
    }
    setShowResetModal(true);
  };

  const handleResetAllData = () => {
    requestResetAllData();
  };

  const confirmResetAllData = async () => {
    if (!isSuperAdmin) {
      showToast('Acceso denegado: Solo el SUPERADMIN puede reiniciar datos.', 'error');
      return;
    }
    setIsResetting(true);
    try {
      const res = await fetch('/api/admin/accounts/reset-all', {
        method: 'POST',
        headers: authHeaders
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Todo el inventario de cuentas y categorías ha sido reiniciado a 0.');
        setShowResetModal(false);
        loadAccounts();
        loadCategories();
        loadStats();
      } else {
        showToast(data.mensaje || 'Error al reiniciar.', 'error');
      }
    } catch (_) {
      showToast('Error de comunicación con el servidor.', 'error');
    } finally {
      setIsResetting(false);
    }
  };

  // Direct Delivery Modal (JSON API)
  const openTestDirectDeliveryModal = (acc: AccountItem) => {
    setTestAccount(acc);
    setTestResult({
      codigo: 0,
      mensaje: 'Cuenta recuperada exitosamente para entrega directa.',
      cuenta: {
        servicio: acc.categoria_nombre,
        correo: acc.correo,
        usuario: acc.correo,
        clave: acc.password,
        pin: acc.pin || '',
        nota: acc.notas || '',
        cupo_maximo: acc.limite_entregas || 1,
        entregas_actuales: acc.total_entregas || 0,
        cupos_restantes: Math.max(0, (acc.limite_entregas || 1) - (acc.total_entregas || 0)),
        estado: acc.estado || 'DISPONIBLE'
      }
    });
    setShowTestModal(true);
  };

  // Test Flutter Endpoint Live
  const handleTestFlutterEndpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testerWallpaperId) {
      showToast('Selecciona un wallpaper para probar el endpoint.', 'error');
      return;
    }
    if (!testerEmail.trim()) {
      showToast('Ingresa un correo destinatario de prueba.', 'error');
      return;
    }

    setTestingEndpoint(true);
    setEndpointResponse(null);
    try {
      const res = await fetch(`/api/wallpapers/${testerWallpaperId}/reclamar-premio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email_destinatario: testerEmail.trim(),
          device_id: 'flutter_tester_admin_panel'
        })
      });
      const data = await res.json();
      setEndpointResponse({
        status: res.status,
        data
      });
      if (data.codigo === 0) {
        showToast('¡Endpoint consumido con éxito! Correo y cuenta procesados.');
        loadAccounts();
        loadStats();
      } else {
        showToast(data.mensaje || 'El endpoint devolvió un error.', 'error');
      }
    } catch (err: any) {
      showToast('Error al ejecutar llamada al endpoint.', 'error');
    } finally {
      setTestingEndpoint(false);
    }
  };

  const renderIcon = (iconName?: string, className = 'w-4 h-4') => {
    switch (iconName) {
      case 'Tv': return <Tv className={className} />;
      case 'Music': return <Music className={className} />;
      case 'Gamepad2': return <Gamepad2 className={className} />;
      case 'Film': return <Film className={className} />;
      case 'Sparkles': return <Sparkles className={className} />;
      case 'Shield': return <Shield className={className} />;
      default: return <Gift className={className} />;
    }
  };

  const flutterDartCode = `// ==============================================================================
// AVG WALLPAPERS - CONSUMO AUTOMÁTICO EN FLUTTER TRAS VER EL ANUNCIO (REWARDED AD)
// ==============================================================================
// Sin necesidad de presionar botones adicionales: al completar el anuncio
// el callback onUserEarnedReward ejecuta la petición directamente en segundo plano.
import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:google_mobile_ads/google_mobile_ads.dart';

class PremiactionResult {
  final bool exito;
  final String mensaje;
  final String? servicio;
  final String? correoCuenta;
  final String? pin;
  final int? entregasRealizadas;
  final int? limiteEntregas;
  final int? cuposRestantes;
  final bool? cuentaAgotada;

  PremiactionResult({
    required this.exito,
    required this.mensaje,
    this.servicio,
    this.correoCuenta,
    this.pin,
    this.entregasRealizadas,
    this.limiteEntregas,
    this.cuposRestantes,
    this.cuentaAgotada,
  });
}

/// Función que invoca el endpoint de reclamo
Future<PremiactionResult> reclamarCuentaPremio({
  required int codWallpaper,
  required String emailDestinatario,
  String deviceId = '',
}) async {
  // URL base de tu VPS / servidor AVG
  final url = Uri.parse('https://tu-dominio.com/api/wallpapers/$codWallpaper/reclamar-premio');

  try {
    final response = await http.post(
      url,
      headers: {
        'Content-Type': 'application/json',
        'X-Device-Id': deviceId,
      },
      body: jsonEncode({
        'cod_wallpaper': codWallpaper,
        'email_destinatario': emailDestinatario,
        'device_id': deviceId,
      }),
    );

    final data = jsonDecode(response.body);

    if (response.statusCode == 200 && data['codigo'] == 0) {
      final premio = data['data']?['premio'];
      return PremiactionResult(
        exito: true,
        mensaje: data['mensaje'] ?? '¡Cuenta enviada con éxito a tu correo!',
        servicio: premio?['servicio'],
        correoCuenta: premio?['cuenta_usuario'],
        pin: premio?['pin'],
        entregasRealizadas: premio?['total_entregas_cuenta'],
        limiteEntregas: premio?['limite_entregas_cuenta'],
        cuposRestantes: premio?['cupos_restantes'],
        cuentaAgotada: premio?['cuenta_agotada'],
      );
    } else {
      return PremiactionResult(
        exito: false,
        mensaje: data['mensaje'] ?? 'No se pudo reclamar el premio.',
      );
    }
  } catch (e) {
    return PremiactionResult(
      exito: false,
      mensaje: 'Error de conexión con el servidor AVG: $e',
    );
  }
}

/// Ejemplo de integración en Google Mobile Ads (Rewarded Ad):
/// Se dispara de forma 100% automática al finalizar el video del anuncio:
void mostrarAnuncioYReclamarAutomaticamente({
  required RewardedAd rewardedAd,
  required int codWallpaper,
  required String userEmail,
  required BuildContext context,
}) {
  rewardedAd.show(
    onUserEarnedReward: (AdWithoutView ad, RewardItem reward) async {
      // 1. El usuario vio el video completo.
      // 2. Ejecutar petición al backend SIN necesidad de tocar otro botón:
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('¡Anuncio completado! Asignando y enviando cuenta a tu correo...')),
      );

      final resultado = await reclamarCuentaPremio(
        codWallpaper: codWallpaper,
        emailDestinatario: userEmail,
      );

      if (resultado.exito) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: Colors.green,
            content: Text(resultado.mensaje),
          ),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: Colors.red,
            content: Text(resultado.mensaje),
          ),
        );
      }
    },
  );
}`;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-indigo-500/10 border border-indigo-400/25 rounded-xl text-indigo-400">
              <Gift className="w-5 h-5" />
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Cuentas & Regalos Premium
            </h2>
          </div>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            Asocia cuentas con correo, contraseña y PIN a tus wallpapers. Al desbloquear un wallpaper premium en Flutter, la cuenta se envía automáticamente por correo al usuario.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isSuperAdmin && ((stats?.totalAccounts ?? 0) > 0 || categories.length > 0) && (
            <button
              onClick={requestResetAllData}
              className="px-3 py-2 bg-slate-900 hover:bg-rose-950/40 text-slate-400 hover:text-rose-300 border border-slate-800 hover:border-rose-500/30 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
              title="Borrar todas las cuentas y categorías (Solo Superadmin)"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Dejar en 0</span>
            </button>
          )}

          <button
            onClick={openNewAccountModal}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs flex items-center gap-2 shadow-md shadow-indigo-600/20 transition active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Nueva Cuenta</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="p-4 bg-slate-900/80 border border-indigo-500/30 rounded-2xl">
          <span className="text-[11px] font-semibold text-slate-400 block mb-1">Total Cuentas</span>
          <div className="text-2xl font-black text-white flex items-center justify-between">
            <span>{stats?.totalAccounts ?? 0}</span>
            <Gift className="w-5 h-5 text-indigo-400/80" />
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">Inventario registrado</span>
        </div>

        <div className="p-4 bg-slate-900/80 border border-emerald-500/30 rounded-2xl">
          <span className="text-[11px] font-semibold text-emerald-400 block mb-1">Disponibles</span>
          <div className="text-2xl font-black text-emerald-400 flex items-center justify-between">
            <span>{stats?.availableAccounts ?? 0}</span>
            <CheckCircle2 className="w-5 h-5 text-emerald-400/80" />
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">Listas para entregar</span>
        </div>

        <div className="p-4 bg-slate-900/80 border border-sky-500/30 rounded-2xl">
          <span className="text-[11px] font-semibold text-sky-400 block mb-1">Entregadas</span>
          <div className="text-2xl font-black text-sky-400 flex items-center justify-between">
            <span>{stats?.deliveredAccounts ?? 0}</span>
            <Mail className="w-5 h-5 text-sky-400/80" />
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">Reclamadas por usuarios</span>
        </div>

        <div className="p-4 bg-slate-900/80 border border-purple-500/30 rounded-2xl">
          <span className="text-[11px] font-semibold text-purple-400 block mb-1">Categorías Cuentas</span>
          <div className="text-2xl font-black text-purple-400 flex items-center justify-between">
            <span>{stats?.totalCategories ?? 0}</span>
            <FolderTree className="w-5 h-5 text-purple-400/80" />
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">Grupo aparte de wallpapers</span>
        </div>

        <div className="p-4 bg-slate-900/80 border border-rose-500/30 rounded-2xl col-span-2 sm:col-span-1">
          <span className="text-[11px] font-semibold text-rose-400 block mb-1">Envíos de Correo</span>
          <div className="text-2xl font-black text-rose-400 flex items-center justify-between">
            <span>{stats?.totalDeliveries ?? 0}</span>
            <Send className="w-5 h-5 text-rose-400/80" />
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">Historial de reclamos</span>
        </div>
      </div>

      {/* Subtab Navigation Bar */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-900/90 border border-slate-800 rounded-2xl overflow-x-auto no-scrollbar">
        <button
          onClick={() => setSubTab('inventory')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
            subTab === 'inventory'
              ? 'bg-indigo-600 text-white font-semibold shadow-sm shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Gift className="w-4 h-4" />
          <span>Inventario de Cuentas ({stats?.totalAccounts ?? 0})</span>
        </button>

        <button
          onClick={() => setSubTab('categories')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
            subTab === 'categories'
              ? 'bg-indigo-600 text-white font-semibold shadow-sm shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <FolderTree className="w-4 h-4" />
          <span>Categorías de Cuentas ({categories.length})</span>
        </button>

        <button
          onClick={() => setSubTab('telegram')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
            subTab === 'telegram'
              ? 'bg-indigo-600 text-white font-semibold shadow-sm shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Send className="w-4 h-4" />
          <span>Supergrupo Telegram</span>
          {tgAccountsConfig?.configured ? (
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse ml-0.5" title="Conectado" />
          ) : (
            <span className="text-[10px] bg-indigo-500/15 text-indigo-300 border border-indigo-400/20 px-1.5 py-0.2 rounded-full font-medium">Configurar</span>
          )}
        </button>

        <button
          onClick={() => setSubTab('deliveries')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
            subTab === 'deliveries'
              ? 'bg-indigo-600 text-white font-semibold shadow-sm shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Mail className="w-4 h-4" />
          <span>Historial de Envíos</span>
        </button>

        <button
          onClick={() => setSubTab('flutter')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
            subTab === 'flutter'
              ? 'bg-indigo-600 text-white font-semibold shadow-sm shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Code2 className="w-4 h-4" />
          <span>Endpoint & Guía Flutter</span>
        </button>
      </div>

      {/* ============================================================================== */}
      {/* SUBTAB 1: INVENTARIO DE CUENTAS */}
      {/* ============================================================================== */}
      {subTab === 'inventory' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-slate-900/60 border border-slate-800/80 rounded-2xl">
            <div className="flex-1 relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder="Buscar por correo, servicio o usuario que lo reclamó..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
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

            <div className="flex items-center gap-2 overflow-x-auto">
              <select
                value={catFilter}
                onChange={e => setCatFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
              >
                <option value="all">Todas las Categorías</option>
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
              >
                <option value="all">Todos los Estados</option>
                <option value="DISPONIBLE">Disponibles</option>
                <option value="ENTREGADA">Entregadas</option>
              </select>

              <button
                onClick={loadAccounts}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs transition"
                title="Recargar"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Accounts Grid */}
          {loading ? (
            <div className="py-16 text-center text-slate-500">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
              <p className="text-xs">Cargando inventario de cuentas...</p>
            </div>
          ) : accounts.length === 0 ? (
            <div className="py-16 text-center bg-slate-900/40 border border-dashed border-slate-800 rounded-3xl p-6">
              <Gift className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-base font-bold text-white">No hay cuentas registradas</h3>
              <p className="text-slate-400 text-xs max-w-md mx-auto mt-1 mb-4">
                Comienza registrando cuentas de regalo para premiar a los usuarios que desbloqueen wallpapers premium.
              </p>
              <button
                onClick={openNewAccountModal}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs inline-flex items-center gap-2 shadow-sm shadow-indigo-600/20 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Registrar Primera Cuenta
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {accounts.map(acc => {
                const isPasswordShown = !!visiblePasswords[acc.id];
                const isDelivered = acc.estado === 'ENTREGADA';

                return (
                  <div
                    key={acc.id}
                    className={`bg-slate-900 border rounded-2xl p-4 flex flex-col justify-between transition duration-200 shadow-md ${
                      isDelivered ? 'border-sky-500/20 bg-slate-900/70' : 'border-slate-800 hover:border-indigo-500/30 hover:shadow-indigo-500/5'
                    }`}
                  >
                    <div>
                      {/* Top Bar with Category & Status */}
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: acc.categoria_color || '#f43f5e' }}
                          />
                          <span className="font-bold text-xs text-white">
                            {acc.categoria_nombre}
                          </span>
                        </div>

                        {(() => {
                          const totalEnt = acc.total_entregas || 0;
                          const limEnt = acc.limite_entregas || 1;
                          const isAgotada = acc.estado === 'AGOTADA' || totalEnt >= limEnt;
                          return (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                                isAgotada
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              }`}
                            >
                              {isAgotada ? <AlertTriangle className="w-2.5 h-2.5" /> : <Gift className="w-2.5 h-2.5" />}
                              {isAgotada ? `AGOTADA (${totalEnt}/${limEnt})` : `DISPONIBLE (${totalEnt}/${limEnt})`}
                            </span>
                          );
                        })()}
                      </div>

                      {/* Credentials Box */}
                      <div className="p-3 bg-slate-950/80 border border-slate-800/80 rounded-xl space-y-2 text-xs">
                        {/* Email */}
                        <div>
                          <span className="text-[10px] text-slate-500 uppercase font-semibold block">Correo / Usuario</span>
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <span className="font-mono text-slate-200 text-xs truncate select-all">{acc.correo}</span>
                            <button
                              onClick={() => copyToClipboard(acc.correo, `email_${acc.id}`)}
                              className="text-slate-400 hover:text-white p-1 rounded transition"
                              title="Copiar correo"
                            >
                              {copiedKey === `email_${acc.id}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Password */}
                        <div className="pt-1.5 border-t border-slate-900">
                          <span className="text-[10px] text-slate-500 uppercase font-semibold block">Contraseña</span>
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <span className="font-mono text-indigo-300 text-xs truncate select-all">
                              {isPasswordShown ? acc.password : '••••••••••••'}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => togglePasswordVisibility(acc.id)}
                                className="text-slate-400 hover:text-white p-1 rounded transition"
                                title={isPasswordShown ? 'Ocultar' : 'Mostrar'}
                              >
                                {isPasswordShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                onClick={() => copyToClipboard(acc.password, `pass_${acc.id}`)}
                                className="text-slate-400 hover:text-white p-1 rounded transition"
                                title="Copiar contraseña"
                              >
                                {copiedKey === `pass_${acc.id}` ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* PIN Opcional */}
                        {acc.pin && acc.pin.trim() !== '' && (
                          <div className="pt-1.5 border-t border-slate-900 flex items-center justify-between">
                            <span className="text-[10px] text-slate-500 uppercase font-semibold">PIN Opcional</span>
                            <span className="font-mono px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-400/20 font-bold text-xs">
                              {acc.pin}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Delivery Counter & Cupo Limit Meter */}
                      {(() => {
                        const totalEnt = acc.total_entregas || 0;
                        const limEnt = acc.limite_entregas || 1;
                        const pct = Math.min(100, Math.round((totalEnt / limEnt) * 100));
                        const isAgotada = acc.estado === 'AGOTADA' || totalEnt >= limEnt;
                        return (
                          <div className="mt-2.5 p-2 bg-slate-950/70 border border-slate-800/80 rounded-xl space-y-1.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-400 flex items-center gap-1">
                                <Users className="w-3 h-3 text-indigo-400" />
                                <span>Cupo de Asignación:</span>
                              </span>
                              <span className="font-mono font-semibold text-white">
                                {totalEnt} / {limEnt} usuarios
                              </span>
                            </div>
                            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all ${isAgotada ? 'bg-rose-500' : 'bg-indigo-500'}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-slate-500">
                              <span>{isAgotada ? 'Tope alcanzado (auto-deshabilitada)' : `${Math.max(0, limEnt - totalEnt)} cupo(s) disponible(s)`}</span>
                              <span className="font-mono">{pct}%</span>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Associated N Wallpapers Info */}
                      {acc.wallpapers && acc.wallpapers.length > 0 ? (
                        <div className="mt-2.5 p-2 bg-indigo-950/20 border border-indigo-500/20 rounded-xl text-[11px] space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="flex items-center gap-1.5 font-semibold text-indigo-300">
                              <Gift className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                              <span>{acc.wallpapers.length} Wallpapers asociados (N:M):</span>
                            </span>
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-indigo-600/30 text-indigo-200 shrink-0">
                              Aleatoria
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto pr-1">
                            {acc.wallpapers.map(w => (
                              <span
                                key={w.cod_wallpaper}
                                className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-200 border border-indigo-500/20 text-[10px] font-medium truncate max-w-[200px]"
                                title={w.nombre}
                              >
                                💎 {w.nombre}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : acc.wallpaper_id ? (
                        <div className="mt-2.5 p-2 bg-indigo-950/20 border border-indigo-500/20 rounded-xl flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2 truncate">
                            <Gift className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                            <span className="text-slate-300 truncate">
                              Asociado a: <strong className="text-white">{acc.wallpaper_nombre || `Wallpaper #${acc.wallpaper_id}`}</strong>
                            </span>
                          </div>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-600 text-white shrink-0">
                            PREMIUM
                          </span>
                        </div>
                      ) : (
                        <div className="mt-2.5 p-2 bg-slate-950/40 border border-slate-800/80 rounded-xl flex items-center gap-2 text-[11px] text-slate-400">
                          <span className="text-xs">🌐</span>
                          <span>General: asignable a <strong>cualquier wallpaper Premium</strong>.</span>
                        </div>
                      )}

                      {/* Delivery Audit Info if delivered */}
                      {acc.entregada_a_email && (
                        <div className="mt-2.5 p-2 bg-sky-950/30 border border-sky-500/20 rounded-xl text-[11px] text-sky-200">
                          <span className="text-[10px] text-sky-400 block font-semibold">Última entrega a usuario Flutter:</span>
                          <span className="font-mono text-white block truncate">{acc.entregada_a_email}</span>
                          {acc.entregada_en && (
                            <span className="text-[9px] text-slate-400 block mt-0.5">{acc.entregada_en}</span>
                          )}
                        </div>
                      )}

                      {/* Notes if any */}
                      {acc.notas && (
                        <p className="text-[11px] text-slate-400 mt-2 italic line-clamp-2">
                          "{acc.notas}"
                        </p>
                      )}

                      {/* Telegram Registration Status in Topic */}
                      <div className="mt-2.5 p-2 bg-slate-950/70 border border-slate-800/80 rounded-xl flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5 truncate">
                          <Send className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          {acc.telegram_message_id ? (
                            <span className="text-sky-300 font-mono text-[10px] truncate" title={`Publicado en Supergrupo de Telegram: Mensaje #${acc.telegram_message_id}`}>
                              Telegram: Msg #{acc.telegram_message_id} {acc.telegram_thread_id ? `(Tema #${acc.telegram_thread_id})` : ''}
                            </span>
                          ) : (
                            <span className="text-slate-500 text-[10px]">No sincronizada a Telegram</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSyncAccountTelegram(acc.id)}
                          disabled={syncingAccountId === acc.id}
                          className="px-2 py-0.5 bg-sky-600/20 hover:bg-sky-600/40 text-sky-300 border border-sky-500/30 rounded text-[10px] font-semibold flex items-center gap-1 transition cursor-pointer disabled:opacity-50 shrink-0"
                          title="Publicar o reenviar esta cuenta al tema de Telegram de su categoría"
                        >
                          {syncingAccountId === acc.id ? <RefreshCw className="w-2.5 h-2.5 animate-spin" /> : <Send className="w-2.5 h-2.5" />}
                          <span>{acc.telegram_message_id ? 'Reenviar' : 'Publicar'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <button
                        onClick={() => openTestDirectDeliveryModal(acc)}
                        className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[11px] font-medium flex items-center gap-1.5 transition cursor-pointer"
                        title="Ver entrega de cuenta en formato JSON directo (API Móvil)"
                      >
                        <Code2 className="w-3 h-3 text-indigo-400" />
                        <span>Ver JSON API</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditAccountModal(acc)}
                          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
                          title="Editar cuenta"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {isSuperAdmin ? (
                          <button
                            onClick={() => requestDeleteAccount(acc)}
                            className="p-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                            title="Eliminar cuenta (Solo Superadmin)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="p-1.5 text-slate-600 cursor-not-allowed" title="Eliminar cuenta: Solo Superadmin">
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================================== */}
      {/* SUBTAB 2: CATEGORÍAS DE CUENTAS (GRUPO APARTE) */}
      {/* ============================================================================== */}
      {subTab === 'categories' && (
        <div className="space-y-4">
          <div className="p-4 bg-gradient-to-r from-indigo-950/25 via-slate-900 to-slate-900 border border-indigo-500/20 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <FolderTree className="w-4 h-4 text-indigo-400" />
                <span>Grupo de Categorías Exclusivo para Cuentas</span>
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Este listado es independiente de las categorías de fondos de pantalla. Permite agrupar los servicios de suscripción (Netflix, Spotify, HBO Max, Disney+, Steam, etc.).
              </p>
            </div>
            <button
              onClick={openNewCatModal}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 shrink-0 transition cursor-pointer shadow-sm shadow-indigo-600/20"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva Categoría de Cuenta</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {categories.map(cat => (
              <div
                key={cat.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between hover:border-indigo-500/30 transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-md"
                        style={{ backgroundColor: cat.color || '#f43f5e' }}
                      >
                        {renderIcon(cat.icono, 'w-4 h-4')}
                      </span>
                      <div>
                        <h4 className="font-bold text-sm text-white">{cat.nombre}</h4>
                        <span className="text-[10px] text-slate-500">Orden #{cat.orden || cat.id}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditCatModal(cat)}
                        className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
                        title="Editar"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {isSuperAdmin ? (
                        <button
                          onClick={() => requestDeleteCat(cat)}
                          className="p-1 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                          title="Eliminar categoría (Solo Superadmin)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="p-1 text-slate-600 cursor-not-allowed" title="Eliminar: Solo Superadmin">
                          <Lock className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  </div>

                  {cat.descripcion && (
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                      {cat.descripcion}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2 bg-slate-950/60 rounded-xl">
                    <span className="text-[10px] text-slate-500 block">Total</span>
                    <span className="font-bold text-white">{cat.total_cuentas ?? 0}</span>
                  </div>
                  <div className="p-2 bg-emerald-950/20 border border-emerald-500/20 rounded-xl">
                    <span className="text-[10px] text-emerald-400 block">Disponibles</span>
                    <span className="font-bold text-emerald-300">{cat.cuentas_disponibles ?? 0}</span>
                  </div>
                  <div className="p-2 bg-sky-950/20 border border-sky-500/20 rounded-xl">
                    <span className="text-[10px] text-sky-400 block">Entregadas</span>
                    <span className="font-bold text-sky-300">{cat.cuentas_entregadas ?? 0}</span>
                  </div>
                </div>

                {/* Telegram Forum Topic Status */}
                <div className="mt-3 flex items-center justify-between text-[11px] p-2 bg-slate-950/70 border border-slate-800/80 rounded-xl">
                  <div className="flex items-center gap-1.5 truncate">
                    <Send className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    {cat.message_thread_id && Number(cat.message_thread_id) > 0 ? (
                      <span className="text-sky-300 font-mono font-medium truncate" title={`Tema de Supergrupo #${cat.message_thread_id}`}>
                        Tema: #{cat.message_thread_id} 🟢
                      </span>
                    ) : (
                      <span className="text-slate-400 text-[10px]">Sin tema en Telegram</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSyncCategoryTelegram(cat.id)}
                    disabled={syncingCatId === cat.id}
                    className="px-2 py-1 bg-sky-600/30 hover:bg-sky-600/50 text-sky-300 rounded-lg text-[10px] font-semibold flex items-center gap-1 transition cursor-pointer disabled:opacity-50 shrink-0"
                    title="Crear o resincronizar tema para esta categoría en el Supergrupo de Telegram"
                  >
                    {syncingCatId === cat.id ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                    <span>{cat.message_thread_id && Number(cat.message_thread_id) > 0 ? 'Resincronizar' : 'Crear Tema'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* SUBTAB: CONFIGURACIÓN SUPERGRUPO DE TELEGRAM PARA CUENTAS & REGALOS */}
      {/* ============================================================================== */}
      {subTab === 'telegram' && (
        <div className="space-y-6 max-w-4xl mx-auto">
          {/* Header Info Banner */}
          <div className="p-5 bg-gradient-to-r from-sky-950/50 via-indigo-950/30 to-slate-900 border border-sky-500/30 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="p-3 bg-sky-500/20 text-sky-400 rounded-2xl shrink-0 mt-0.5 shadow-lg shadow-sky-500/10">
                <Send className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span>Supergrupo de Telegram para Cuentas & Premios</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40 font-mono">
                    Temas / Forum Topics
                  </span>
                </h3>
                <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                  Las cuentas registradas (Netflix, Spotify, etc.) quedan archivadas de forma segura dentro de su tema correspondiente en tu Supergrupo de Telegram. Cuando un usuario de Flutter gana o desbloquea un wallpaper premium, el bot notifica en dicho tema y envía el correo.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={loadTgAccountsConfig}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs flex items-center gap-1.5 shrink-0 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Verificar Estado</span>
            </button>
          </div>

          {/* Connection Status Box */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-950/70 border border-slate-800/80 rounded-2xl">
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-xl ${tgAccountsConfig?.botValid ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-400'}`}>
                  {tgAccountsConfig?.botValid ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">Estado de Conexión del Bot & Supergrupo</h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {tgAccountsConfig?.botValid
                      ? `Bot: @${tgAccountsConfig?.botInfo?.username || 'bot'} (${tgAccountsConfig?.botInfo?.first_name || 'Bot AVG'})`
                      : tgAccountsConfig?.configured
                      ? 'Token presente, pero Telegram no respondió satisfactoriamente.'
                      : 'Bot de Telegram pendiente de configurar.'}
                  </p>
                  {tgAccountsConfig?.chatInfo && (
                    <div className="mt-1 text-[11px] leading-relaxed">
                      <span className="text-sky-400 font-medium">
                        Chat detectado: <strong className="text-white">{tgAccountsConfig.chatInfo.title || 'Chat'}</strong>
                        {' '}(Tipo: <span className="font-mono text-slate-300">{tgAccountsConfig.chatInfo.type}</span>)
                      </span>
                      {tgAccountsConfig.chatInfo.type === 'channel' ? (
                        <p className="text-amber-300 mt-0.5 font-medium">
                          ⚠️ Este chat es un <strong>Canal</strong> de Telegram. Para crear temas (categorías), debes usar un <strong>Supergrupo</strong> y activar la opción de "Temas" en los ajustes del grupo.
                        </p>
                      ) : tgAccountsConfig.isForum ? (
                        <p className="text-emerald-400 mt-0.5">
                          🟢 Foros / Temas habilitados correctamente en este Supergrupo.
                        </p>
                      ) : (
                        <p className="text-amber-300 mt-0.5">
                          ⚠️ Supergrupo detectado pero los "Temas" están apagados. En Telegram, ve a Ajustes del Grupo y activa la opción "Temas" (Topics).
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <span
                className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 self-start sm:self-auto ${
                  tgAccountsConfig?.botValid
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-slate-800 text-slate-300 border border-slate-700'
                }`}
              >
                {tgAccountsConfig?.botValid ? '● Conectado a Telegram' : '● Configuración Pendiente'}
              </span>
            </div>

            {/* Config Form */}
            <form onSubmit={handleSaveTgAccountsConfig} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-200">
                    Bot Token (@BotFather) para Cuentas & Premios
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowTgAccountsToken(!showTgAccountsToken)}
                    className="text-[11px] text-sky-400 hover:text-sky-300 flex items-center gap-1 font-medium cursor-pointer"
                  >
                    {showTgAccountsToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showTgAccountsToken ? 'Ocultar' : 'Ver Token'}</span>
                  </button>
                </div>
                <input
                  type={showTgAccountsToken ? 'text' : 'password'}
                  value={tgAccountsBotToken}
                  onChange={e => setTgAccountsBotToken(e.target.value)}
                  placeholder="8960256842:AAGVduehr7ttvXm8IVtHSHVhcHcekaU-thM"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:border-sky-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Puedes usar el mismo Bot de Wallpapers o uno dedicado. Creado en Telegram con <strong>@BotFather</strong>.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                  Chat ID del Supergrupo de Telegram (con Temas/Topics)
                </label>
                <input
                  type="text"
                  value={tgAccountsChatId}
                  onChange={e => setTgAccountsChatId(e.target.value)}
                  placeholder="-1003884491239"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:border-sky-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  ID numérico del supergrupo con temas habilitados (inicia con <code className="text-sky-300 font-mono">-100...</code>). El bot debe ser <strong>Administrador</strong> del supergrupo con permisos para Administrar Temas.
                </p>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-white block">Sincronización Automática con Telegram</span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    Crear temas automáticamente al crear categorías (NETFLIX, SPOTIFY...) y publicar cada cuenta en su tema respectivo.
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={tgAccountsSyncActive}
                    onChange={e => setTgAccountsSyncActive(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-sky-500"></div>
                </label>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={savingTgAccounts}
                  className="px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-sky-600/20 transition cursor-pointer disabled:opacity-50"
                >
                  {savingTgAccounts ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Guardar Configuración de Telegram para Cuentas</span>
                </button>

                <button
                  type="button"
                  disabled={testingTgAccounts}
                  onClick={handleTestTgAccountsPing}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                >
                  {testingTgAccounts ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Probar Conexión (Ping a Telegram)</span>
                </button>
              </div>
            </form>

            {/* Step-by-Step Instructions */}
            <div className="p-4 bg-sky-950/20 border border-sky-500/20 rounded-2xl space-y-2.5 text-xs">
              <h4 className="font-bold text-sky-300 flex items-center gap-1.5">
                <Send className="w-4 h-4 text-sky-400" />
                ¿Cómo funciona el registro de cuentas en Telegram?
              </h4>
              <ol className="list-decimal list-inside space-y-1.5 text-slate-300 pl-1 leading-relaxed">
                <li>
                  <strong className="text-white">Crea un Supergrupo en Telegram</strong>: Puedes nombrarlo por ejemplo <em>"AVG Cuentas & Premios VIP"</em>.
                </li>
                <li>
                  <strong className="text-white">Activa los "Temas" (Forum Topics)</strong>: Ve a Ajustes del grupo &gt; activa la opción <em>"Temas"</em>.
                </li>
                <li>
                  <strong className="text-white">Agrega tu Bot como Administrador</strong>: Dale permiso para <em>"Administrar Temas"</em> y <em>"Enviar Mensajes"</em>.
                </li>
                <li>
                  <strong className="text-white">Copia el Chat ID (-100...)</strong> y guárdalo aquí arriba.
                </li>
                <li>
                  <strong className="text-white">¡Listo!</strong> Cada vez que crees una categoría (ej: <span className="text-indigo-300 font-mono">NETFLIX</span>, <span className="text-emerald-300 font-mono">SPOTIFY</span>), el bot creará un tema propio en Telegram. Y cada cuenta que registres con su correo, contraseña y pin se publicará directamente dentro de su tema correspondiente.
                </li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* SUBTAB 3: HISTORIAL DE ENVÍOS */}
      {/* ============================================================================== */}
      {subTab === 'deliveries' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-sky-400" />
              <span>Historial de Cuentas Entregadas a Usuarios Flutter</span>
            </h3>
            <button
              onClick={loadDeliveries}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Actualizar</span>
            </button>
          </div>

          {deliveries.length === 0 ? (
            <div className="py-16 text-center bg-slate-900/40 border border-dashed border-slate-800 rounded-2xl p-6">
              <Mail className="w-10 h-10 text-slate-600 mx-auto mb-2" />
              <p className="text-sm text-slate-400">Aún no se han registrado envíos de premios.</p>
              <p className="text-xs text-slate-500 mt-1">Los envíos aparecerán aquí cuando los usuarios en Flutter desbloqueen un wallpaper premium o uses el probador.</p>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Fecha y Hora</th>
                      <th className="px-4 py-3">Email Destinatario</th>
                      <th className="px-4 py-3">Servicio / Cuenta</th>
                      <th className="px-4 py-3">Wallpaper Ganado</th>
                      <th className="px-4 py-3">Estado Envío</th>
                      <th className="px-4 py-3">Detalles</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                    {deliveries.map(d => (
                      <tr key={d.id} className="hover:bg-slate-800/40 transition">
                        <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                          {d.enviado_en}
                        </td>
                        <td className="px-4 py-3 font-mono text-white font-medium">
                          {d.email_destinatario}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-white block">{d.categoria_nombre}</span>
                          <span className="font-mono text-[11px] text-slate-400 block">{d.correo_cuenta}</span>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-200">
                          {d.wallpaper_nombre || (d.wallpaper_id ? `#${d.wallpaper_id}` : 'General')}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              d.estado_envio === 'ENVIADO'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : 'bg-indigo-500/15 text-indigo-300 border border-indigo-400/20'
                            }`}
                          >
                            {d.estado_envio}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[11px] text-slate-400 max-w-xs truncate">
                          {d.detalles || 'Entrega estándar'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================================== */}
      {/* SUBTAB 4: ENDPOINT & GUÍA FLUTTER */}
      {/* ============================================================================== */}
      {subTab === 'flutter' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Documentation & Code */}
          <div className="lg:col-span-7 space-y-4">
            <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Code2 className="w-5 h-5 text-indigo-400" />
                  <h3 className="text-sm font-bold text-white">Endpoint para Aplicación Flutter</h3>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px] font-bold">
                  POST 200 OK
                </span>
              </div>

              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl font-mono text-xs text-indigo-300 flex items-center justify-between">
                <span>POST /api/wallpapers/:id/reclamar-premio</span>
                <button
                  onClick={() => copyToClipboard('/api/wallpapers/:id/reclamar-premio', 'ep1')}
                  className="text-slate-400 hover:text-white"
                  title="Copiar ruta"
                >
                  {copiedKey === 'ep1' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <p>
                  <strong>Envío automático post-anuncio:</strong> En Flutter no necesitas un botón adicional para que el usuario reclame. En el evento <code className="text-indigo-300 font-mono">onUserEarnedReward</code> del anuncio bonificado (Rewarded Ad), la app llama a este endpoint en segundo plano con el correo del usuario.
                </p>
                <div className="p-2.5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-1.5 text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5 text-indigo-400 font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Lógica de Selección Aleatoria y Cupos:</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-slate-300">
                    <li><strong className="text-white">Relación N a N:</strong> Una cuenta puede asociarse a N wallpapers y un wallpaper a N cuentas.</li>
                    <li><strong className="text-white">Selección Aleatoria:</strong> Si hay 10 cuentas asociadas a ese wallpaper, el sistema elige una aleatoriamente (<code className="text-indigo-300 font-mono">RANDOM()</code>).</li>
                    <li><strong className="text-white">Límite y Auto-deshabilitación:</strong> Cada cuenta tiene un límite de usuarios configurable. Al alcanzar el tope, se deshabilita automáticamente.</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Code Snippet */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300 font-mono">flutter_reward_service.dart</span>
                <button
                  onClick={() => copyToClipboard(flutterDartCode, 'dart_code')}
                  className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'dart_code' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copiar Código Dart</span>
                </button>
              </div>
              <pre className="p-4 text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed max-h-[380px]">
                {flutterDartCode}
              </pre>
            </div>
          </div>

          {/* Right Column: Live Interactive Tester */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-4 bg-gradient-to-br from-indigo-950/30 to-purple-950/30 border border-indigo-500/30 rounded-2xl space-y-3">
              <div className="flex items-center gap-2 text-indigo-300 font-bold text-sm">
                <Smartphone className="w-4 h-4" />
                <span>Probador Interactivo del Endpoint</span>
              </div>
              <p className="text-xs text-slate-400">
                Simula la llamada HTTP exacta que realizará tu app Flutter al reclamar un wallpaper premium.
              </p>

              <form onSubmit={handleTestFlutterEndpoint} className="space-y-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center justify-between">
                    <span>Seleccionar Wallpaper Premium</span>
                    <span className="text-[10px] text-amber-400 font-semibold">(💎 Solo Premium)</span>
                  </label>
                  <select
                    value={testerWallpaperId}
                    onChange={e => setTesterWallpaperId(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                  >
                    <option value="">-- Elige un wallpaper Premium --</option>
                    {premiumWallpapers.map(w => (
                      <option key={w.cod_wallpaper} value={w.cod_wallpaper}>
                        {w.nombre} {w.categoria ? `[${w.categoria}]` : ''} 💎 Premium
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Correo Destinatario de Prueba
                  </label>
                  <input
                    type="email"
                    placeholder="usuario_flutter@gmail.com"
                    value={testerEmail}
                    onChange={e => setTesterEmail(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={testingEndpoint || !testerWallpaperId || !testerEmail.trim()}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer shadow-lg shadow-indigo-600/20"
                >
                  {testingEndpoint ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>Ejecutar Petición Flutter</span>
                </button>
              </form>

              {endpointResponse && (
                <div className="mt-3 p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">Respuesta del Servidor:</span>
                    <span className="font-mono text-emerald-400 font-bold">HTTP {endpointResponse.status}</span>
                  </div>
                  <pre className="font-mono text-[10px] text-slate-300 bg-slate-900/80 p-2.5 rounded-lg overflow-x-auto max-h-48">
                    {JSON.stringify(endpointResponse.data, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* MODAL: REGISTRAR / EDITAR CUENTA */}
      {/* ============================================================================== */}
      {showAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
              <div className="flex items-center gap-2">
                <Gift className="w-4 h-4 text-indigo-400" />
                <h3 className="font-bold text-white text-sm">
                  {editingAccountId ? 'Editar Cuenta de Regalo' : 'Registrar Nueva Cuenta de Regalo'}
                </h3>
              </div>
              <button
                onClick={() => setShowAccountModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="p-5 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Categoría de Cuenta / Servicio <span className="text-rose-400">*</span>
                </label>
                <select
                  value={accCategory}
                  onChange={e => setAccCategory(Number(e.target.value))}
                  required
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                >
                  <option value="">-- Seleccionar Categoría --</option>
                  {categories.map(c => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  Grupo exclusivo de cuentas (Netflix, Spotify, HBO Max, Disney+, etc.).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Correo / Usuario de Acceso <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="cuenta@servicio.com"
                    value={accEmail}
                    onChange={e => setAccEmail(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Contraseña <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="PasswordSegura2026!"
                    value={accPassword}
                    onChange={e => setAccPassword(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
                  <span>PIN de Acceso / Perfil</span>
                  <span className="text-[10px] text-slate-500 font-normal">Opcional</span>
                </label>
                <input
                  type="text"
                  placeholder="Ej. 1234 (opcional)"
                  value={accPin}
                  onChange={e => setAccPin(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 font-mono"
                />
              </div>

              {/* 1. Límite de Entregas / Cupo Configurable */}
              <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Límite de Asignaciones (Cupo de Usuarios)</span>
                  </label>
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-400/20">
                    {accLimiteEntregas} {accLimiteEntregas === 1 ? 'usuario' : 'usuarios'}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  ¿A cuántas personas se les puede entregar esta misma cuenta? Cuando las entregas alcancen este tope, la cuenta se <strong>deshabilitará automáticamente</strong> y no volverá a entregarse.
                </p>

                <div className="flex items-center gap-3">
                  <div className="w-36">
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={accLimiteEntregas}
                      onChange={e => setAccLimiteEntregas(Math.max(1, parseInt(e.target.value || '1', 10)))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono font-bold outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                    />
                  </div>

                  {/* Preset quick buttons */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[1, 3, 5, 10, 50, 100].map(n => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setAccLimiteEntregas(n)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition cursor-pointer ${
                          accLimiteEntregas === n
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                        }`}
                      >
                        {n === 1 ? '1 (Única)' : `${n} usuarios`}
                      </button>
                    ))}
                  </div>
                </div>

                {editingAccountId && accExistingTotalEntregas > 0 && (
                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
                    <span className="text-slate-400 text-[11px]">
                      Entregas realizadas actualmente: <strong className="text-white font-mono">{accExistingTotalEntregas}</strong>
                    </span>
                    <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-indigo-300">
                      <input
                        type="checkbox"
                        checked={accResetEntregas}
                        onChange={e => setAccResetEntregas(e.target.checked)}
                        className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>Reiniciar contador a 0</span>
                    </label>
                  </div>
                )}
              </div>

              {/* 2. Asociación N a N con Wallpapers Premium */}
              <div className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <Gift className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Asociar a Wallpapers Premium (Relación N : M)</span>
                  </label>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                    {accWallpaperIds.length === 0 ? 'General (Todos)' : `${accWallpaperIds.length} seleccionados`}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Una cuenta puede asociarse a N wallpapers, y un wallpaper puede tener N cuentas asociadas. Cuando el usuario en Flutter vea el anuncio, se elegirá una cuenta asociada de forma <strong>aleatoria</strong>.
                </p>

                {/* Option 1: Wildcard / General for all premium wallpapers */}
                <label className="flex items-center gap-2 p-2.5 bg-slate-900 border border-slate-800 rounded-xl cursor-pointer hover:border-slate-700 transition">
                  <input
                    type="checkbox"
                    checked={accWallpaperIds.length === 0}
                    onChange={e => {
                      if (e.target.checked) {
                        setAccWallpaperIds([]);
                      }
                    }}
                    className="w-4 h-4 rounded border-slate-700 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div className="text-xs">
                    <span className="font-semibold text-white block">Disponible para cualquier Wallpaper Premium (General)</span>
                    <span className="text-[10px] text-slate-400 block">
                      Cualquier usuario que desbloquee cualquier wallpaper premium podrá recibir esta cuenta de forma aleatoria.
                    </span>
                  </div>
                </label>

                {/* Option 2: Select specific wallpapers */}
                {premiumWallpapers.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-800/80">
                    <div className="flex items-center justify-between gap-2">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="Buscar wallpaper premium por nombre..."
                          value={accWallpaperSearch}
                          onChange={e => setAccWallpaperSearch(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const allIds = premiumWallpapers.map(w => w.cod_wallpaper);
                          setAccWallpaperIds(allIds);
                        }}
                        className="px-2 py-1 text-[10px] font-semibold bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-lg transition"
                      >
                        Todos
                      </button>
                      <button
                        type="button"
                        onClick={() => setAccWallpaperIds([])}
                        className="px-2 py-1 text-[10px] font-semibold bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800 rounded-lg transition"
                      >
                        Limpiar
                      </button>
                    </div>

                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                      {premiumWallpapers
                        .filter(w => !accWallpaperSearch || w.nombre.toLowerCase().includes(accWallpaperSearch.toLowerCase()))
                        .map(w => {
                          const isChecked = accWallpaperIds.includes(w.cod_wallpaper);
                          return (
                            <label
                              key={w.cod_wallpaper}
                              className={`flex items-center justify-between p-2 rounded-xl border text-xs cursor-pointer transition ${
                                isChecked
                                  ? 'bg-indigo-950/30 border-indigo-500/40 text-white'
                                  : 'bg-slate-900/60 border-slate-800/80 text-slate-300 hover:bg-slate-900'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 truncate">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={e => {
                                    if (e.target.checked) {
                                      setAccWallpaperIds([...accWallpaperIds, w.cod_wallpaper]);
                                    } else {
                                      setAccWallpaperIds(accWallpaperIds.filter(id => id !== w.cod_wallpaper));
                                    }
                                  }}
                                  className="w-3.5 h-3.5 rounded border-slate-700 text-indigo-600 focus:ring-indigo-500"
                                />
                                {w.url_imagen ? (
                                  <img
                                    src={w.url_imagen.includes('?') ? `${w.url_imagen}&t=${encodeURIComponent(w.creado_en || '')}` : `${w.url_imagen}?t=${encodeURIComponent(w.creado_en || '')}`}
                                    alt={w.nombre}
                                    className="w-7 h-7 rounded-lg object-cover border border-slate-800"
                                  />
                                ) : (
                                  <div className="w-7 h-7 rounded-lg bg-indigo-950/50 flex items-center justify-center text-indigo-400 font-bold text-[10px]">
                                    💎
                                  </div>
                                )}
                                <div className="truncate">
                                  <span className="font-semibold block truncate">{w.nombre}</span>
                                  <span className="text-[10px] text-slate-500 block">
                                    {w.categoria || 'Sin categoría'} • #{w.cod_wallpaper}
                                  </span>
                                </div>
                              </div>
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-600/30 text-indigo-300 shrink-0">
                                💎 Premium
                              </span>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                )}

                {premiumWallpapers.length === 0 && (
                  <p className="text-[11px] text-indigo-300/90 mt-1 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                    <span>No hay wallpapers Premium registrados aún. Los wallpapers gratuitos no admiten regalos. Puedes crear uno y marcarlo como Premium para asociarlo aquí.</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Estado
                </label>
                <select
                  value={accEstado}
                  onChange={e => setAccEstado(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                >
                  <option value="DISPONIBLE">DISPONIBLE (Lista para entregar)</option>
                  <option value="AGOTADA">AGOTADA (Cupo lleno / Deshabilitada)</option>
                  <option value="ENTREGADA">ENTREGADA (Finalizada)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Notas / Instrucciones Adicionales (Opcional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Ej. Perfil 3, no cambiar contraseña, válida por 3 meses..."
                  value={accNotas}
                  onChange={e => setAccNotas(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 resize-none"
                />
              </div>

              {/* Obligatory Telegram Notification Banner */}
              <div className="flex items-start gap-2.5 p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl">
                <Send className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
                <div className="text-xs">
                  <span className="font-semibold text-white block">
                    Publicación obligatoria en Telegram
                  </span>
                  <span className="text-[11px] text-slate-300 block mt-0.5 leading-relaxed">
                    Esta cuenta se registrará y se publicará automáticamente con sus credenciales dentro del Tema de Telegram correspondiente en {tgAccountsConfig?.chatInfo?.title || 'tu Supergrupo'}.
                  </span>
                </div>
              </div>

              {accError && (
                <div className="p-3 bg-rose-950/50 border border-rose-500/40 rounded-xl text-xs text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="leading-relaxed">
                    <strong className="block text-rose-100 font-semibold mb-0.5">No se pudo registrar la cuenta:</strong>
                    <span>{accError}</span>
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAccount}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs flex items-center gap-2 shadow-sm shadow-indigo-600/20 cursor-pointer"
                >
                  {savingAccount ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Gift className="w-3.5 h-3.5" />}
                  <span>{editingAccountId ? 'Actualizar Cuenta' : 'Guardar Cuenta'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* MODAL: NUEVA / EDITAR CATEGORÍA DE CUENTAS */}
      {/* ============================================================================== */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
              <div className="flex items-center gap-2">
                <FolderTree className="w-4 h-4 text-purple-400" />
                <h3 className="font-bold text-white text-sm">
                  {editingCatId ? 'Editar Categoría de Cuenta' : 'Nueva Categoría de Cuenta'}
                </h3>
              </div>
              <button
                onClick={() => setShowCatModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCat} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nombre del Servicio / Plataforma <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Netflix 4K, Disney+, Spotify..."
                  value={catName}
                  onChange={e => setCatName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Descripción Corta
                </label>
                <input
                  type="text"
                  placeholder="Cuentas multidispositivo sin anuncios..."
                  value={catDesc}
                  onChange={e => setCatDesc(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Icono Representativo
                  </label>
                  <select
                    value={catIcon}
                    onChange={e => setCatIcon(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-purple-500"
                  >
                    <option value="Tv">Tv / Streaming</option>
                    <option value="Music">Music / Audio</option>
                    <option value="Gamepad2">Gamepad / Videojuegos</option>
                    <option value="Film">Film / Cine</option>
                    <option value="Sparkles">Sparkles / Anime</option>
                    <option value="Shield">Shield / Seguridad</option>
                    <option value="Gift">Gift / Regalo</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Color Decorativo
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={catColor}
                      onChange={e => setCatColor(e.target.value)}
                      className="w-9 h-9 bg-transparent border-0 rounded cursor-pointer"
                    />
                    <input
                      type="text"
                      value={catColor}
                      onChange={e => setCatColor(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Supergroup destination info */}
              <div className="flex items-center justify-between p-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-xs">
                <span className="text-slate-400">Supergrupo en Telegram:</span>
                <span className="font-semibold text-white flex items-center gap-1.5 truncate max-w-[200px]">
                  {tgAccountsConfig?.chatInfo?.title ? (
                    <>
                      <span className="truncate">{tgAccountsConfig.chatInfo.title}</span>
                      {tgAccountsConfig.isForum ? (
                        <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded font-mono shrink-0">🟢 Temas OK</span>
                      ) : (
                        <span className="text-[10px] text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded font-mono shrink-0">⚠️ Sin Temas</span>
                      )}
                    </>
                  ) : (
                    <span className="text-indigo-400">Supergrupo no detectado</span>
                  )}
                </span>
              </div>

              {/* Mandatory Telegram Category Topic Banner */}
              <div className="flex items-start gap-2.5 p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl">
                <Send className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
                <div className="text-xs">
                  <span className="font-semibold text-white block">
                    Sincronización obligatoria con Telegram
                  </span>
                  <span className="text-[11px] text-slate-300 block mt-0.5 leading-relaxed">
                    Al hacer clic en <strong>{editingCatId ? 'Guardar Cambios' : 'Crear Categoría'}</strong>, el sistema creará y confirmará automáticamente el Tema (Forum Topic) en el Supergrupo de Telegram antes de registrar la categoría.
                  </span>
                </div>
              </div>

              {catError && (
                <div className="p-3 bg-rose-950/50 border border-rose-500/40 rounded-xl text-xs text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="leading-relaxed">
                    <strong className="block text-rose-100 font-semibold mb-0.5">No se pudo registrar la categoría:</strong>
                    <span>{catError}</span>
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCatModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs flex items-center gap-2 shadow-sm shadow-indigo-600/20 cursor-pointer"
                >
                  {savingCat ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{editingCatId ? 'Actualizar' : 'Crear Categoría'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* MODAL: VER / PROBAR ENTREGA DIRECTA EN APP */}
      {/* ============================================================================== */}
      {showTestModal && testAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-indigo-400" />
                <h3 className="font-bold text-white text-sm">
                  Entrega Directa de Cuenta: {testAccount.categoria_nombre}
                </h3>
              </div>
              <button
                onClick={() => setShowTestModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="p-3.5 bg-indigo-950/30 border border-indigo-500/30 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider">
                    {testAccount.categoria_nombre}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold border border-emerald-500/30">
                    Entrega API Activa
                  </span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between p-2 bg-slate-950/70 rounded-xl border border-slate-800">
                    <span className="text-slate-400">Correo / Usuario:</span>
                    <span className="font-mono text-white select-all font-semibold">{testAccount.correo}</span>
                  </div>
                  <div className="flex items-center justify-between p-2 bg-slate-950/70 rounded-xl border border-slate-800">
                    <span className="text-slate-400">Contraseña:</span>
                    <span className="font-mono text-indigo-300 select-all font-semibold">{testAccount.password}</span>
                  </div>
                  {testAccount.pin && (
                    <div className="flex items-center justify-between p-2 bg-slate-950/70 rounded-xl border border-slate-800">
                      <span className="text-slate-400">PIN:</span>
                      <span className="font-mono text-sky-400 select-all font-semibold">{testAccount.pin}</span>
                    </div>
                  )}
                  {testAccount.notas && (
                    <div className="p-2 bg-slate-950/70 rounded-xl border border-slate-800 text-[11px] text-slate-300">
                      <span className="text-slate-400 block mb-0.5">Nota:</span>
                      <span className="italic">{testAccount.notas}</span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 font-semibold block uppercase mb-1">
                  Respuesta JSON Directa que recibe Flutter / Usuario:
                </span>
                <pre className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-[11px] font-mono text-emerald-300 overflow-x-auto select-all max-h-52">
                  {JSON.stringify(testResult || {
                    codigo: 0,
                    mensaje: "Cuenta recuperada exitosamente para entrega directa.",
                    cuenta: {
                      servicio: testAccount.categoria_nombre,
                      correo: testAccount.correo,
                      clave: testAccount.password,
                      pin: testAccount.pin || "",
                      nota: testAccount.notas || ""
                    }
                  }, null, 2)}
                </pre>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <span className="text-[10px] text-slate-500">
                  Endpoint: <code className="text-indigo-400">POST /api/cuentas/obtener</code>
                </span>
                <button
                  type="button"
                  onClick={() => setShowTestModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* DELETE ACCOUNT CONFIRMATION MODAL (SUPERADMIN ONLY) */}
      {accountToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="p-3 bg-rose-500/10 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">¿Eliminar Cuenta de Regalo?</h3>
                <p className="text-xs text-slate-400">Acción exclusiva para Superadministradores</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-950/80 border border-slate-800/80 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                  {accountToDelete.categoria_nombre}
                </span>
                <span className="text-[10px] text-slate-500">ID #{accountToDelete.id}</span>
              </div>
              <p className="text-sm font-bold text-white font-mono break-all">{accountToDelete.correo}</p>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span>Cupos: {accountToDelete.total_entregas || 0} / {accountToDelete.limite_entregas || 1}</span>
                {accountToDelete.pin && <span className="font-mono bg-slate-900 px-1.5 py-0.5 rounded text-amber-300 border border-amber-500/20">PIN: {accountToDelete.pin}</span>}
              </div>
              {accountToDelete.notas && (
                <p className="text-[11px] text-slate-400 italic bg-slate-900/50 p-2 rounded border border-slate-800/60">
                  "{accountToDelete.notas}"
                </p>
              )}
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs text-slate-300 space-y-1.5">
              <p className="text-[11px] text-slate-300">
                ⚠️ Esta cuenta será eliminada del inventario y desvinculada de cualquier fondo asociado.
              </p>
              <p className="text-[11px] text-emerald-400/90 font-medium">
                ✓ El registro en Telegram permanecerá intacto para resguardo de historial.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={() => setAccountToDelete(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium disabled:opacity-50 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={confirmDeleteAccount}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-rose-600/20 flex items-center gap-2 disabled:opacity-50 transition cursor-pointer"
              >
                {isDeletingAccount ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Eliminando...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Confirmar Eliminación</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE ACCOUNT CATEGORY CONFIRMATION MODAL (SUPERADMIN ONLY) */}
      {catToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="p-3 bg-rose-500/10 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">¿Eliminar Categoría "{catToDelete.category.nombre}"?</h3>
                <p className="text-xs text-slate-400">Acción exclusiva para Superadministradores</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 text-xs text-slate-300 space-y-2">
              <div className="flex items-center justify-between">
                <span>Cuentas registradas en esta categoría:</span>
                <strong className="text-amber-400 font-bold">{catToDelete.category.total_cuentas || 0}</strong>
              </div>
              {(catToDelete.category.total_cuentas || 0) > 0 ? (
                <div className="p-2.5 bg-rose-950/30 border border-rose-500/30 rounded-lg text-rose-200 text-[11px] space-y-1">
                  <p className="font-semibold flex items-center gap-1 text-rose-400">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Atención: Eliminación con cuentas asociadas
                  </p>
                  <p>
                    Al confirmar, se eliminará la categoría y también se borrarán permanentemente sus {catToDelete.category.total_cuentas} cuenta(s) asociadas, desvinculándolas de los fondos.
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400">
                  La categoría no contiene cuentas y será removida de inmediato del catálogo de servicios.
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingCat}
                onClick={() => setCatToDelete(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium disabled:opacity-50 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingCat}
                onClick={confirmDeleteCat}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-rose-600/20 flex items-center gap-2 disabled:opacity-50 transition cursor-pointer"
              >
                {isDeletingCat ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Eliminando...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{(catToDelete.category.total_cuentas || 0) > 0 ? 'Eliminar Categoría y Cuentas' : 'Confirmar Eliminación'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESET ALL DATA CONFIRMATION MODAL (SUPERADMIN ONLY) */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-rose-500/40 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="p-3 bg-rose-500/10 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">¿Reiniciar Todo el Inventario a 0?</h3>
                <p className="text-xs text-rose-400/90 font-medium">Acción crítica y definitiva</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 text-xs text-slate-300 space-y-2">
              <p>
                Esta acción eliminará <strong className="text-rose-400 font-bold">todas las cuentas de regalo</strong> y <strong className="text-rose-400 font-bold">todas las categorías de cuentas</strong> actualmente registradas.
              </p>
              <p className="text-[11px] text-slate-400">
                Todos los wallpapers premium mantendrán su imagen pero quedarán desvinculados de cuentas hasta que registres nuevas categorías y asignaciones.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isResetting}
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium disabled:opacity-50 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isResetting}
                onClick={confirmResetAllData}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-rose-600/20 flex items-center gap-2 disabled:opacity-50 transition cursor-pointer"
              >
                {isResetting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Reiniciando...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Sí, Vaciar Todo a 0</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
