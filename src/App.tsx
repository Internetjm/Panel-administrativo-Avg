import React, { useState, useEffect, useRef } from 'react';
import { AvgLogo } from './components/AvgLogo';
import { AccountsTab } from './components/AccountsTab';
import { AvgFilesTab } from './components/AvgFilesTab';
import { MessagesTab } from './components/MessagesTab';
import {
  LayoutDashboard,
  Image as ImageIcon,
  FolderTree,
  Users,
  MessageSquare,
  BarChart3,
  Send,
  Settings,
  User as UserIcon,
  LogOut,
  Plus,
  Search,
  Filter,
  Sparkles,
  UploadCloud,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Trash2,
  Edit3,
  Eye,
  Download,
  Heart,
  Lock,
  Unlock,
  RefreshCw,
  Smartphone,
  Copy,
  Check,
  Layers,
  ShieldCheck,
  Zap,
  Sliders,
  X,
  Flame,
  Activity,
  Code2,
  Radio,
  ExternalLink,
  ChevronRight,
  Sun,
  Moon,
  Clock,
  BatteryCharging,
  Wifi,
  Save,
  Key,
  EyeOff,
  HelpCircle,
  Info,
  ShieldAlert,
  User,
  Menu,
  Gift,
  Mail,
  Tv,
  Music,
  Gamepad2,
  Film,
  FileText,
  FileCode
} from 'lucide-react';

// Type definitions
interface AdminUser {
  id: number;
  usuario: string;
  nombre: string;
  email: string;
  rol: string;
}

interface Wallpaper {
  cod_wallpaper: number;
  nombre: string;
  descripcion?: string;
  categoria: string;
  tags?: string;
  url_imagen: string;
  telegram_file_id?: string;
  es_premium: number;
  activo: number;
  orientacion?: string;
  resolucion?: string;
  autor?: string;
  creado_por?: string;
  creador_nombre?: string;
  creador_rol?: string;
  usuario_id?: number;
  creado_en?: string;
  vistas: number;
  descargas: number;
  favoritos: number;
  cuenta_id?: number;
  cuenta_correo?: string;
  cuenta_password?: string;
  cuenta_pin?: string;
  cuenta_categoria?: string;
  cuenta_estado?: string;
  cuenta_notas?: string;
  cuenta_limite_entregas?: number;
  cuenta_total_entregas?: number;
  tiene_regalo?: number;
  profile_id?: string | null;
  avg_profile_id?: string | null;
  avg_profile_name?: string | null;
  avg_profile_country?: string | null;
  avg_profile_carrier?: string | null;
  avg_profile_method?: string | null;
}

interface Category {
  cod_categoria: number;
  nombre: string;
  descripcion?: string;
  icono?: string;
  orden?: number;
  chat_id?: string;
  message_thread_id?: number;
  activo?: number;
  creada_por?: string;
  creador_nombre?: string;
  creador_rol?: string;
  usuario_id?: number;
  creado_en?: string;
  total_wallpapers?: number;
  free_wallpapers?: number;
  premium_wallpapers?: number;
}

interface StatsData {
  totales: {
    wallpapers: number;
    gratuitos: number;
    premium: number;
    activos: number;
    almacenados_telegram: number;
    vistas: number;
    descargas: number;
    favoritos: number;
  };
  categorias_populares: any[];
  wallpapers_recientes: any[];
  auditoria_reciente: any[];
}

export default function App() {
  // Authentication state
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('avg_admin_token') || localStorage.getItem('moti_admin_token'));
  const [admin, setAdmin] = useState<AdminUser | null>(() => {
    const saved = localStorage.getItem('avg_admin_user') || localStorage.getItem('moti_admin_user');
    return saved ? JSON.parse(saved) : null;
  });
  const isSuperAdmin = admin?.rol === 'SUPERADMIN';

  // Login form state
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<'dashboard' | 'wallpapers' | 'categories' | 'accounts' | 'files' | 'messages' | 'users' | 'stats' | 'telegram' | 'config' | 'profile' | 'simulator'>('dashboard');

  // Main datasets
  const [stats, setStats] = useState<StatsData | null>(null);
  const [wallpapers, setWallpapers] = useState<Wallpaper[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Wallpaper filter & pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [premiumFilter, setPremiumFilter] = useState('all'); // 'all', '0', '1'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', '1', '0'
  const [uploaderFilter, setUploaderFilter] = useState('all'); // Filter by creator username
  const [wallPage, setWallPage] = useState(1);
  const [totalWallpapers, setTotalWallpapers] = useState(0);

  // Mobile menu / drawer & Wallpaper detail modal & Category search/filter
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [categorySearchQuery, setCategorySearchQuery] = useState('');
  const [categoryCreatorFilter, setCategoryCreatorFilter] = useState('all');
  const [selectedWallpaperDetail, setSelectedWallpaperDetail] = useState<Wallpaper | null>(null);

  // Upload modal state (Single / Pack)
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadMode, setUploadMode] = useState<'single' | 'pack'>('single');
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [activePreviewIndex, setActivePreviewIndex] = useState(0);
  const [mockupView, setMockupView] = useState<'lock' | 'home'>('lock');

  // Upload fields
  const [wallName, setWallName] = useState('');
  const [wallDesc, setWallDesc] = useState('');
  const [wallCat, setWallCat] = useState('');
  const [wallCatManual, setWallCatManual] = useState(false);
  const [wallTags, setWallTags] = useState('');
  const [wallPremium, setWallPremium] = useState(false);
  const [wallAuthor, setWallAuthor] = useState('');
  const [wallResolucion, setWallResolucion] = useState('1080x1920');
  const [wallOrientation, setWallOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [isUploading, setIsUploading] = useState(false);

  // Edit Wallpaper State (Allows changing category, name, tags, description)
  const [editingWallpaper, setEditingWallpaper] = useState<Wallpaper | null>(null);
  const [editWallName, setEditWallName] = useState('');
  const [editWallCat, setEditWallCat] = useState('');
  const [editWallDesc, setEditWallDesc] = useState('');
  const [editWallTags, setEditWallTags] = useState('');
  const [editWallPremium, setEditWallPremium] = useState(false);
  const [editWallActivo, setEditWallActivo] = useState(true);
  const [editWallProfileId, setEditWallProfileId] = useState('');
  const [avgProfilesOptions, setAvgProfilesOptions] = useState<Array<{
    id: string;
    name: string;
    country: string;
    carrier: string;
    method: string;
    wallpaper_id?: number | null;
  }>>([]);
  const [isUpdatingWallpaper, setIsUpdatingWallpaper] = useState(false);

  // Account / Gift Association in Upload
  const [wallAccountEmail, setWallAccountEmail] = useState('');
  const [wallAccountPassword, setWallAccountPassword] = useState('');
  const [wallAccountPin, setWallAccountPin] = useState('');
  const [wallAccountNotas, setWallAccountNotas] = useState('');
  const [wallAccountLimiteEntregas, setWallAccountLimiteEntregas] = useState<number>(1);
  const [wallAccountCatId, setWallAccountCatId] = useState<number | ''>('');
  const [wallAccountExistingId, setWallAccountExistingId] = useState<number | ''>('');
  const [wallAccountMode, setWallAccountMode] = useState<'existing' | 'new'>('existing');
  const [accountCategoriesList, setAccountCategoriesList] = useState<any[]>([]);
  const [availableAccountsList, setAvailableAccountsList] = useState<any[]>([]);
  const [loadingAccountsForCat, setLoadingAccountsForCat] = useState(false);

  // Gemini AI analysis state
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);
  const [aiReport, setAiReport] = useState<any>(null);

  // Category modal
  const [showCatModal, setShowCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('Sparkles');
  const [newCatSyncTelegram, setNewCatSyncTelegram] = useState(true);

  // Change Password state
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passLoading, setPassLoading] = useState(false);

  // Telegram config & testing state
  const [tgStatus, setTgStatus] = useState<any>(null);
  const [testingTg, setTestingTg] = useState(false);
  const [tgBotToken, setTgBotToken] = useState('8960256842:AAGVduehr7ttvXm8IVtHSHVhcHcekaU-thM');
  const [tgChatId, setTgChatId] = useState('-1003884491239');
  const [tgStorageMode, setTgStorageMode] = useState<'document' | 'photo'>('document');
  const [showTgToken, setShowTgToken] = useState(false);
  const [tgSaving, setTgSaving] = useState(false);

  // Telegram accounts config state
  const [tgAccountsStatus, setTgAccountsStatus] = useState<any>(null);
  const [tgAccountsBotToken, setTgAccountsBotToken] = useState('');
  const [tgAccountsChatId, setTgAccountsChatId] = useState('');
  const [tgAccountsSyncActive, setTgAccountsSyncActive] = useState(true);
  const [showTgAccountsToken, setShowTgAccountsToken] = useState(false);
  const [tgAccountsSaving, setTgAccountsSaving] = useState(false);
  const [testingTgAccounts, setTestingTgAccounts] = useState(false);

  // System Configuration state
  const [appName, setAppName] = useState('AVG WALLPAPERS');
  const [minAppVersion, setMinAppVersion] = useState('1.0.0');
  const [adsEnabled, setAdsEnabled] = useState(true);
  const [geminiApiKey, setGeminiApiKey] = useState('AQ.Ab8RN6LP7Q6SlA88x4Rt-xguZuBVYphYHN9EhswVaoAwXBC43w');
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [darktunnelApiUrl, setDarktunnelApiUrl] = useState('http://127.0.0.1:8000');
  const [darktunnelApiKey, setDarktunnelApiKey] = useState('');
  const [showDarktunnelKey, setShowDarktunnelKey] = useState(false);
  const [testingDarktunnel, setTestingDarktunnel] = useState(false);
  const [configSaving, setConfigSaving] = useState(false);
  const [testingGemini, setTestingGemini] = useState(false);

  // Simulator Gift Claim State
  const [simClaimModal, setSimClaimModal] = useState(false);
  const [simClaimEmail, setSimClaimEmail] = useState('');
  const [simClaimLoading, setSimClaimLoading] = useState(false);
  const [simClaimSuccess, setSimClaimSuccess] = useState<any>(null);

  // Category creation & sync state
  const [isCreatingCat, setIsCreatingCat] = useState(false);
  const [catError, setCatError] = useState('');
  const [catSyncingId, setCatSyncingId] = useState<number | null>(null);

  // Category Edit & Delete state
  const [showEditCatModal, setShowEditCatModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatDesc, setEditCatDesc] = useState('');
  const [editCatIcon, setEditCatIcon] = useState('Sparkles');
  const [editCatOrder, setEditCatOrder] = useState(0);
  const [isUpdatingCat, setIsUpdatingCat] = useState(false);
  const [editCatError, setEditCatError] = useState('');
  const [catToDelete, setCatToDelete] = useState<any | null>(null);
  const [isDeletingCat, setIsDeletingCat] = useState(false);

  // Wallpaper Deletion Modal state (Superadmin Exclusive)
  const [wallpaperToDelete, setWallpaperToDelete] = useState<Wallpaper | null>(null);
  const [isDeletingWallpaper, setIsDeletingWallpaper] = useState(false);

  // Admin User Deletion Modal state (Superadmin Exclusive)
  const [adminUserToDelete, setAdminUserToDelete] = useState<{ id: number; usuario: string } | null>(null);
  const [isDeletingAdminUser, setIsDeletingAdminUser] = useState(false);

  // Administrative User Management state
  const [adminUsersList, setAdminUsersList] = useState<any[]>([]);
  const [permissionsMatrix, setPermissionsMatrix] = useState<any[]>([]);
  const [showCreateUserModal, setShowCreateUserModal] = useState(false);
  const [newAdminUser, setNewAdminUser] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'SUPERADMIN' | 'EDITOR' | 'MODERADOR' | 'CONTENIDO'>('EDITOR');
  const [isCreatingAdminUser, setIsCreatingAdminUser] = useState(false);
  const [userError, setUserError] = useState('');

  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [editingAdminUser, setEditingAdminUser] = useState<any | null>(null);
  const [editAdminName, setEditAdminName] = useState('');
  const [editAdminEmail, setEditAdminEmail] = useState('');
  const [editAdminRole, setEditAdminRole] = useState('EDITOR');
  const [editAdminPass, setEditAdminPass] = useState('');
  const [isUpdatingAdminUser, setIsUpdatingAdminUser] = useState(false);

  // Mobile App Flutter Simulator state
  const [simCategory, setSimCategory] = useState('all');
  const [simFilterType, setSimFilterType] = useState<'all' | 'free' | 'premium'>('all');
  const [simWallpapers, setSimWallpapers] = useState<any[]>([]);
  const [simFavorites, setSimFavorites] = useState<number[]>([]);
  const [simActiveWallpaper, setSimActiveWallpaper] = useState<any | null>(null);
  const [simUnlocked, setSimUnlocked] = useState<number[]>([]);
  const [simAdWatching, setSimAdWatching] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // Helper fetch with authorization header
  const authFetch = async (url: string, options: RequestInit = {}) => {
    const headers = new Headers(options.headers || {});
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    const response = await fetch(url, { ...options, headers });

    if (response.status === 401) {
      // Try refresh token if available
      const refreshToken = localStorage.getItem('avg_admin_refresh_token') || localStorage.getItem('moti_admin_refresh_token');
      if (refreshToken) {
        try {
          const rfRes = await fetch('/api/admin/auth/refresh', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken })
          });
          const rfData = await rfRes.json();
          if (rfData.codigo === 0 && rfData.data?.accessToken) {
            setToken(rfData.data.accessToken);
            localStorage.setItem('avg_admin_token', rfData.data.accessToken);
            headers.set('Authorization', `Bearer ${rfData.data.accessToken}`);
            return fetch(url, { ...options, headers });
          }
        } catch (e) {
          // ignore
        }
      }
      handleLogout();
    }
    return response;
  };

  // Helper to ensure fresh image rendering without stale browser disk caching
  const getWallpaperImageUrl = (wall?: Wallpaper | any) => {
    if (!wall) return '';
    const base = wall.url_imagen || `/api/wallpapers/${wall.cod_wallpaper || wall.id}/image`;
    const stamp = wall.creado_en ? encodeURIComponent(wall.creado_en) : (wall.cod_wallpaper || '1');
    return base.includes('?') ? `${base}&t=${stamp}` : `${base}?t=${stamp}`;
  };

  // Initial load
  useEffect(() => {
    if (token) {
      loadDashboard();
      loadCategories();
      loadTelegramStatus();
      loadSystemConfig();
      loadUsers();
    }
  }, [token]);

  useEffect(() => {
    if (token && (activeTab === 'wallpapers' || activeTab === 'accounts')) {
      loadWallpapers();
      loadCategories();
    }
    if (token && activeTab === 'categories') {
      loadCategories();
    }
    if (token && activeTab === 'dashboard') {
      loadDashboard();
      loadCategories();
    }
    if (token && activeTab === 'stats') {
      loadStats();
    }
    if (token && activeTab === 'telegram') {
      loadTelegramStatus();
    }
    if (token && activeTab === 'config') {
      loadSystemConfig();
    }
    if (token && activeTab === 'users') {
      loadUsers();
    }
    if (activeTab === 'simulator') {
      loadSimulatorCatalog();
      loadCategories();
    }
  }, [activeTab, searchQuery, selectedCategory, premiumFilter, statusFilter, uploaderFilter, wallPage]);

  useEffect(() => {
    if (showUploadModal && token) {
      loadAccountCategoriesForUpload(true);
    }
  }, [showUploadModal, token]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError('');

    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario: loginUser, password: loginPass })
      });
      const data = await res.json();

      if (data.codigo === 0 && data.data?.accessToken) {
        setToken(data.data.accessToken);
        setAdmin(data.data.admin);
        localStorage.setItem('avg_admin_token', data.data.accessToken);
        localStorage.setItem('avg_admin_refresh_token', data.data.refreshToken);
        localStorage.setItem('avg_admin_user', JSON.stringify(data.data.admin));
        showToast(`¡Bienvenido, ${data.data.admin.nombre}!`);
      } else {
        setLoginError(data.mensaje || 'Error al iniciar sesión.');
      }
    } catch (err: any) {
      setLoginError('No se pudo conectar con el servidor API.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    const refreshToken = localStorage.getItem('avg_admin_refresh_token') || localStorage.getItem('moti_admin_refresh_token');
    if (refreshToken) {
      try {
        await fetch('/api/admin/auth/logout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken })
        });
      } catch (e) {}
    }
    setToken(null);
    setAdmin(null);
    localStorage.removeItem('avg_admin_token');
    localStorage.removeItem('avg_admin_refresh_token');
    localStorage.removeItem('avg_admin_user');
    localStorage.removeItem('moti_admin_token');
    localStorage.removeItem('moti_admin_refresh_token');
    localStorage.removeItem('moti_admin_user');
  };

  const loadDashboard = async () => {
    try {
      const res = await authFetch('/api/admin/statistics');
      const data = await res.json();
      if (data.codigo === 0) {
        setStats(data.data);
      }
    } catch (e) {}
  };

  const loadCategories = async () => {
    try {
      const res = await authFetch('/api/admin/categories');
      const data = await res.json();
      if (data.codigo === 0) {
        setCategories(data.data);
        const catList = data.data || [];
        const exists = catList.some((c: any) => c.nombre.toLowerCase() === (wallCat || '').trim().toLowerCase());
        if (!exists && catList.length > 0) {
          setWallCat(catList[0].nombre);
          setWallCatManual(false);
        }
      }
    } catch (e) {}
  };

  const loadWallpapers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(wallPage),
        limit: '16',
        category: selectedCategory,
        search: searchQuery,
        premium: premiumFilter,
        status: statusFilter,
        uploader: uploaderFilter
      });
      const res = await authFetch(`/api/admin/wallpapers?${params.toString()}`);
      const data = await res.json();
      if (data.codigo === 0) {
        setWallpapers(data.data.items || []);
        setTotalWallpapers(data.data.total || 0);
      }
    } catch (e) {
      showToast('Error cargando wallpapers', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    loadDashboard();
  };

  const loadTelegramStatus = async () => {
    try {
      const [resStatus, resConfig, resAcc] = await Promise.all([
        authFetch('/api/admin/telegram/status'),
        authFetch('/api/admin/telegram/config'),
        authFetch('/api/admin/accounts/telegram/config')
      ]);
      const dataStatus = await resStatus.json();
      if (dataStatus.codigo === 0) {
        setTgStatus(dataStatus.data);
      }
      const dataConfig = await resConfig.json();
      if (dataConfig.codigo === 0 && dataConfig.data) {
        if (dataConfig.data.botToken) setTgBotToken(dataConfig.data.botToken);
        if (dataConfig.data.chatId) setTgChatId(dataConfig.data.chatId);
        if (dataConfig.data.storageMode) setTgStorageMode(dataConfig.data.storageMode);
      }
      const dataAcc = await resAcc.json();
      if (dataAcc.codigo === 0 && dataAcc.data) {
        setTgAccountsStatus(dataAcc.data);
        if (dataAcc.data.botToken) setTgAccountsBotToken(dataAcc.data.botToken);
        if (dataAcc.data.chatId) setTgAccountsChatId(dataAcc.data.chatId);
        setTgAccountsSyncActive(dataAcc.data.syncActive !== false);
      }
    } catch (e) {}
  };

  const handleSaveTelegramAccountsConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (admin?.rol !== 'SUPERADMIN') return;
    setTgAccountsSaving(true);
    try {
      const res = await authFetch('/api/admin/accounts/telegram/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botToken: tgAccountsBotToken.trim(),
          chatId: tgAccountsChatId.trim(),
          syncActive: tgAccountsSyncActive
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('Configuración del Supergrupo de Telegram para Cuentas guardada con éxito.');
        loadTelegramStatus();
      } else {
        showToast(data.mensaje || 'Error al guardar configuración de Telegram para Cuentas', 'error');
      }
    } catch (e: any) {
      showToast('Error de conexión al guardar configuración', 'error');
    } finally {
      setTgAccountsSaving(false);
    }
  };

  const handleTestTelegramAccountsPing = async () => {
    setTestingTgAccounts(true);
    try {
      const res = await authFetch('/api/admin/accounts/telegram/test-ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: tgAccountsChatId.trim()
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('¡Mensaje de prueba enviado con éxito al Supergrupo de Telegram para Cuentas!');
      } else {
        showToast(data.mensaje || 'Fallo al enviar mensaje a Telegram', 'error');
      }
    } catch (e: any) {
      showToast('Error de red al conectar con Telegram', 'error');
    } finally {
      setTestingTgAccounts(false);
    }
  };

  const handleSaveTelegramConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (admin?.rol !== 'SUPERADMIN') {
      showToast('Acceso denegado: Solo el SUPERADMIN puede modificar las credenciales del Bot de Telegram.', 'error');
      return;
    }

    setTgSaving(true);
    try {
      const res = await authFetch('/api/admin/telegram/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botToken: tgBotToken.trim(),
          chatId: tgChatId.trim(),
          storageMode: tgStorageMode
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('Configuración del Bot de Telegram guardada exitosamente.');
        loadTelegramStatus();
      } else {
        showToast(data.mensaje || 'Error al guardar configuración de Telegram', 'error');
      }
    } catch (e: any) {
      showToast('Error de conexión al guardar configuración', 'error');
    } finally {
      setTgSaving(false);
    }
  };

  const loadSystemConfig = async () => {
    try {
      const res = await authFetch('/api/admin/config');
      const data = await res.json();
      if (data.codigo === 0 && data.data?.dbConfig) {
        const c = data.data.dbConfig;
        if (c.app_name) setAppName(c.app_name);
        if (c.min_app_version) setMinAppVersion(c.min_app_version);
        if (c.ads_enabled !== undefined) setAdsEnabled(c.ads_enabled === 'true');
        if (c.gemini_api_key) setGeminiApiKey(c.gemini_api_key);
        if (c.darktunnel_api_url) setDarktunnelApiUrl(c.darktunnel_api_url);
        if (c.darktunnel_api_key) setDarktunnelApiKey(c.darktunnel_api_key);
        if (c.telegram_bot_token) setTgBotToken(c.telegram_bot_token);
        if (c.telegram_chat_id) setTgChatId(c.telegram_chat_id);
        if (c.telegram_storage_mode) setTgStorageMode(c.telegram_storage_mode as any);
      }
    } catch (e) {}
  };

  const handleSaveSystemConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (admin?.rol !== 'SUPERADMIN') {
      showToast('Acceso denegado: Solo el SUPERADMIN puede modificar parámetros del sistema, Gemini AI y Dark Tunnel.', 'error');
      return;
    }

    setConfigSaving(true);
    try {
      const res = await authFetch('/api/admin/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settings: {
            app_name: appName,
            min_app_version: minAppVersion,
            ads_enabled: String(adsEnabled),
            gemini_api_key: geminiApiKey,
            darktunnel_api_url: darktunnelApiUrl,
            darktunnel_api_key: darktunnelApiKey
          }
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('Parámetros globales, Gemini AI y Dark Tunnel guardados exitosamente.');
        loadSystemConfig();
      } else {
        showToast(data.mensaje || 'Error al guardar parámetros', 'error');
      }
    } catch (e) {
      showToast('Error de conexión', 'error');
    } finally {
      setConfigSaving(false);
    }
  };

  const handleTestDarktunnel = async () => {
    setTestingDarktunnel(true);
    try {
      const res = await authFetch('/api/admin/files/health');
      const data = await res.json();
      if (data.codigo === 0 && data.data?.ok) {
        showToast(`VPS Python Dark Tunnel conectada (${data.data.latencyMs}ms)`, 'success');
      } else {
        showToast(`Fallo de conexión con Dark Tunnel: ${data.data?.error || data.mensaje || 'Error desconocido'}`, 'error');
      }
    } catch (e: any) {
      showToast('Error de red al conectar con Dark Tunnel', 'error');
    } finally {
      setTestingDarktunnel(false);
    }
  };

  const handleTestGeminiKey = async () => {
    setTestingGemini(true);
    try {
      const res = await authFetch('/api/admin/ai/analyze-wallpaper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hint: 'Test de conectividad con Gemini API' })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('¡Google Gemini AI conectado y respondiendo correctamente!');
      } else {
        showToast(data.mensaje || 'Fallo al verificar clave de Gemini', 'error');
      }
    } catch (e: any) {
      showToast('Error de comunicación con Gemini AI', 'error');
    } finally {
      setTestingGemini(false);
    }
  };

  const handleTestTelegramPing = async () => {
    setTestingTg(true);
    try {
      const res = await authFetch('/api/admin/telegram/test-ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('¡Ping de prueba enviado a Telegram con éxito!');
      } else {
        showToast(data.mensaje || 'Fallo al enviar mensaje a Telegram', 'error');
      }
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setTestingTg(false);
    }
  };

  const loadAccountCategoriesForUpload = async (preselectFirst: boolean = true) => {
    try {
      const res = await authFetch('/api/admin/accounts/categories');
      const data = await res.json();
      if (data.codigo === 0 && Array.isArray(data.data) && data.data.length > 0) {
        setAccountCategoriesList(data.data);
        if (preselectFirst) {
          const targetId = wallAccountCatId && data.data.some((c: any) => c.id === Number(wallAccountCatId))
            ? Number(wallAccountCatId)
            : data.data[0].id;
          setWallAccountCatId(targetId);
          loadAvailableAccountsForCat(targetId);
        }
      }
    } catch (_) {}
  };

  const loadAvailableAccountsForCat = async (catId: number) => {
    if (!catId) {
      setAvailableAccountsList([]);
      setWallAccountExistingId('');
      setWallAccountMode('new');
      return;
    }
    setLoadingAccountsForCat(true);
    try {
      const res = await authFetch(`/api/admin/accounts/available-by-category/${catId}`);
      const data = await res.json();
      if (data.codigo === 0 && Array.isArray(data.data)) {
        setAvailableAccountsList(data.data);
        if (data.data.length > 0) {
          setWallAccountMode('existing');
          const stillThere = data.data.some((a: any) => a.id === Number(wallAccountExistingId));
          if (!stillThere) {
            setWallAccountExistingId(data.data[0].id);
          }
        } else {
          setWallAccountMode('new');
          setWallAccountExistingId('');
        }
      } else {
        setAvailableAccountsList([]);
        setWallAccountMode('new');
        setWallAccountExistingId('');
      }
    } catch (_) {
      setAvailableAccountsList([]);
      setWallAccountMode('new');
    } finally {
      setLoadingAccountsForCat(false);
    }
  };

  // Handle files selected for upload
  const handleFileSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const filesArray: File[] = Array.from(e.target.files);
    setUploadFiles(filesArray);

    const urls = filesArray.map((f: File) => URL.createObjectURL(f));
    setPreviewUrls(urls);
    setActivePreviewIndex(0);

    // Auto set name from first file
    if (filesArray.length === 1 && !wallName) {
      const clean = filesArray[0].name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      setWallName(clean);
    }
  };

  // Analyze image or wallpaper title with Google Gemini to fill description and metadata
  const handleGeminiAnalysis = async () => {
    if (uploadFiles.length === 0 && previewUrls.length === 0 && !wallName.trim()) {
      showToast('Selecciona primero una imagen o escribe un título para generar la descripción con Gemini.', 'error');
      return;
    }

    setIsAnalyzingAi(true);
    try {
      const fileToAnalyze = uploadFiles[activePreviewIndex];
      const formData = new FormData();
      if (fileToAnalyze) {
        formData.append('imagen', fileToAnalyze);
      }
      formData.append('hint', wallName || 'Wallpaper artístico HD');

      const res = await authFetch('/api/admin/ai/analyze-wallpaper', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();

      if (data.codigo === 0 && data.data) {
        const report = data.data;
        setAiReport(report);
        if (report.titulo_sugerido && !wallName) setWallName(report.titulo_sugerido);
        if (report.descripcion) setWallDesc(report.descripcion);
        if (report.categoria_sugerida) {
          const matching = categories.find(c => c.nombre.toLowerCase() === report.categoria_sugerida.toLowerCase());
          if (matching) {
            if (!wallCatManual) {
              setWallCat(matching.nombre);
            } else {
              showToast(`Gemini sugirió "${report.categoria_sugerida}", pero se preservó tu categoría seleccionada "${wallCat}".`);
            }
          }
        }
        if (report.tags && Array.isArray(report.tags)) {
          setWallTags(report.tags.join(', '));
        }
        if (report.orientacion) {
          setWallOrientation(report.orientacion === 'landscape' ? 'landscape' : 'portrait');
        }
        showToast('¡Descripción y metadatos generados exitosamente por Gemini!');
      } else {
        showToast(data.mensaje || 'No se pudo generar con Gemini.', 'error');
      }
    } catch (e: any) {
      showToast('Error conectando con el servicio Gemini.', 'error');
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  // Generate category description with Gemini AI
  const handleGenerateCategoryDescription = async () => {
    if (!newCatName.trim()) {
      showToast('Escribe primero el nombre de la categoría para generar la descripción.', 'error');
      return;
    }
    setIsAnalyzingAi(true);
    try {
      const formData = new FormData();
      formData.append('hint', `Colección y categoría de fondos de pantalla para móviles: ${newCatName.trim()}`);
      const res = await authFetch('/api/admin/ai/analyze-wallpaper', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.codigo === 0 && data.data?.descripcion) {
        setNewCatDesc(data.data.descripcion);
        showToast('¡Descripción de categoría generada con Gemini!');
      } else {
        setNewCatDesc(`Colección curada en alta resolución de la categoría ${newCatName.trim()}, optimizada meticulosamente para pantallas móviles OLED y AMOLED.`);
        showToast('Descripción completada.');
      }
    } catch {
      setNewCatDesc(`Colección curada en alta resolución de la categoría ${newCatName.trim()}, optimizada meticulosamente para pantallas móviles OLED y AMOLED.`);
      showToast('Descripción completada.');
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  // Submit Wallpaper Upload (single or pack)
  const handleSubmitUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadFiles.length === 0) {
      showToast('Por favor selecciona al menos un fondo de pantalla.', 'error');
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      uploadFiles.forEach(file => {
        formData.append('files', file);
      });

      // Strict validation: resolve against available categories
      const matchedCat = categories.find(c => c.nombre.toLowerCase() === (wallCat || '').trim().toLowerCase());
      const effectiveCategory = matchedCat?.nombre || (categories.length > 0 ? categories[0].nombre : (wallCat || 'General'));

      formData.append('nombre', wallName || 'Nuevo Wallpaper');
      formData.append('descripcion', wallDesc);
      formData.append('categoria', effectiveCategory);
      formData.append('tags', wallTags);
      formData.append('es_premium', wallPremium ? '1' : '0');
      formData.append('autor', wallAuthor || admin?.nombre || 'AVG Studios');
      formData.append('resolucion', wallResolucion);
      formData.append('orientacion', wallOrientation);

      // Account / Gift fields
      if (wallPremium) {
        if (wallAccountMode === 'existing') {
          if (!wallAccountExistingId) {
            showToast('Selecciona una cuenta registrada disponible con cupo libre.', 'error');
            setIsUploading(false);
            return;
          }
          formData.append('cuenta_id', String(wallAccountExistingId));
        } else {
          if (!wallAccountEmail.trim() || !wallAccountPassword.trim()) {
            showToast('Para crear una cuenta de premio nueva, ingresa el correo y la contraseña.', 'error');
            setIsUploading(false);
            return;
          }
          formData.append('cuenta_correo', wallAccountEmail.trim());
          formData.append('cuenta_password', wallAccountPassword.trim());
          formData.append('cuenta_pin', wallAccountPin.trim());
          formData.append('cuenta_notas', wallAccountNotas.trim());
          formData.append('cuenta_limite_entregas', String(Math.max(1, wallAccountLimiteEntregas || 1)));
          if (wallAccountCatId) formData.append('cuenta_categoria_id', String(wallAccountCatId));
        }
      }

      const res = await authFetch('/api/admin/wallpapers', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();

      if (data.codigo === 0) {
        showToast(uploadFiles.length > 1 ? `¡Pack de ${uploadFiles.length} wallpapers subido con éxito!` : '¡Wallpaper subido con éxito!');
        setShowUploadModal(false);
        resetUploadForm();
        loadWallpapers();
        loadCategories();
        loadDashboard();
      } else {
        showToast(data.mensaje || 'Error al subir wallpaper.', 'error');
      }
    } catch (err: any) {
      showToast('Error en la comunicación con el servidor.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const resetUploadForm = () => {
    setUploadFiles([]);
    setPreviewUrls([]);
    setWallName('');
    setWallDesc('');
    setWallTags('');
    setWallCat(categories[0]?.nombre || '');
    setWallCatManual(false);
    setWallPremium(false);
    setWallAccountEmail('');
    setWallAccountPassword('');
    setWallAccountPin('');
    setWallAccountNotas('');
    setWallAccountLimiteEntregas(1);
    setWallAccountCatId('');
    setWallAccountExistingId('');
    setWallAccountMode('existing');
    setAvailableAccountsList([]);
    setAiReport(null);
  };

  // Open Edit Wallpaper Modal
  const openEditWallpaperModal = (wall: Wallpaper) => {
    setEditingWallpaper(wall);
    setEditWallName(wall.nombre || '');
    const matched = categories.find(c => c.nombre.toLowerCase() === (wall.categoria || '').toLowerCase());
    setEditWallCat(matched ? matched.nombre : (categories[0]?.nombre || wall.categoria || 'General'));
    setEditWallDesc(wall.descripcion || '');
    setEditWallTags(wall.tags || '');
    setEditWallPremium(!!wall.es_premium);
    setEditWallActivo(wall.activo !== undefined ? !!wall.activo : true);
    setEditWallProfileId(wall.profile_id || wall.avg_profile_id || '');
    authFetch('/api/admin/avg-vpn/profiles')
      .then(r => r.json())
      .then(d => {
        if (d?.ok && Array.isArray(d.profiles)) {
          setAvgProfilesOptions(d.profiles.map((p: any) => ({
            id: p.id,
            name: p.name,
            country: p.country,
            carrier: p.carrier,
            method: p.method,
            wallpaper_id: p.wallpaper_id ?? null,
          })));
        }
      })
      .catch(() => {});
  };

  // Submit Wallpaper Edit (Change category, name, tags, description, profile_id)
  const handleUpdateWallpaper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWallpaper) return;
    setIsUpdatingWallpaper(true);
    try {
      const nextProfileId = editWallProfileId.trim() || null;
      const res = await authFetch(`/api/admin/wallpapers/${editingWallpaper.cod_wallpaper}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: editWallName.trim(),
          categoria: editWallCat,
          descripcion: editWallDesc.trim(),
          tags: editWallTags.trim(),
          es_premium: editWallPremium ? 1 : 0,
          activo: editWallActivo ? 1 : 0,
          profile_id: nextProfileId
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('¡Wallpaper actualizado con éxito!');
        setEditingWallpaper(null);
        loadWallpapers();
        loadCategories();
        if (selectedWallpaperDetail && selectedWallpaperDetail.cod_wallpaper === editingWallpaper.cod_wallpaper) {
          const matchedProfile = avgProfilesOptions.find(p => p.id === nextProfileId);
          setSelectedWallpaperDetail(prev => prev ? {
            ...prev,
            nombre: editWallName.trim(),
            categoria: editWallCat,
            descripcion: editWallDesc.trim(),
            tags: editWallTags.trim(),
            es_premium: editWallPremium ? 1 : 0,
            activo: editWallActivo ? 1 : 0,
            profile_id: nextProfileId,
            avg_profile_id: nextProfileId,
            avg_profile_name: matchedProfile?.name || null
          } : null);
        }
      } else {
        showToast(data.mensaje || 'Error al actualizar wallpaper.', 'error');
      }
    } catch {
      showToast('Error en la comunicación con el servidor.', 'error');
    } finally {
      setIsUpdatingWallpaper(false);
    }
  };

  const requestDeleteWallpaper = (wall: Wallpaper) => {
    if (!isSuperAdmin) {
      showToast('Acceso denegado: Solo el SUPERADMIN tiene autorización para eliminar fondos de pantalla.', 'error');
      return;
    }
    setWallpaperToDelete(wall);
  };

  const handleDeleteWallpaper = (id: number) => {
    const wall = wallpapers.find(w => w.cod_wallpaper === id);
    if (wall) {
      requestDeleteWallpaper(wall);
    } else {
      if (!isSuperAdmin) {
        showToast('Acceso denegado: Solo el SUPERADMIN puede eliminar fondos de pantalla.', 'error');
        return;
      }
      setWallpaperToDelete({ cod_wallpaper: id, nombre: `Fondo #${id}`, categoria: 'General', url_imagen: '', es_premium: 0, activo: 1 } as any);
    }
  };

  const confirmDeleteWallpaper = async () => {
    if (!wallpaperToDelete) return;
    if (!isSuperAdmin) {
      showToast('Acceso denegado: Solo el SUPERADMIN puede realizar esta acción.', 'error');
      return;
    }
    setIsDeletingWallpaper(true);
    try {
      const res = await authFetch(`/api/admin/wallpapers/${wallpaperToDelete.cod_wallpaper}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Fondo de pantalla eliminado correctamente.');
        setWallpaperToDelete(null);
        if (selectedWallpaperDetail?.cod_wallpaper === wallpaperToDelete.cod_wallpaper) {
          setSelectedWallpaperDetail(null);
        }
        loadWallpapers();
        loadCategories();
        loadDashboard();
      } else {
        showToast(data.mensaje || 'Error al eliminar', 'error');
      }
    } catch (e) {
      showToast('Error al procesar eliminación', 'error');
    } finally {
      setIsDeletingWallpaper(false);
    }
  };

  const handleToggleWallpaperStatus = async (wall: Wallpaper) => {
    try {
      const newStatus = wall.activo === 1 ? 0 : 1;
      const res = await authFetch(`/api/admin/wallpapers/${wall.cod_wallpaper}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activo: newStatus })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(`Wallpaper ${newStatus ? 'activado' : 'desactivado'}.`);
        loadWallpapers();
        loadCategories();
        loadDashboard();
      }
    } catch (e) {}
  };

  // Create category handler
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    setIsCreatingCat(true);
    setCatError('');
    try {
      const res = await authFetch('/api/admin/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: newCatName.trim(),
          descripcion: newCatDesc,
          icono: newCatIcon,
          sync_telegram: true
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || `Categoría "${newCatName}" creada con éxito.`);
        setShowCatModal(false);
        setNewCatName('');
        setNewCatDesc('');
        setCatError('');
        loadCategories();
      } else {
        setCatError(data.mensaje || 'Error al crear la categoría y verificar el tema en Telegram.');
        showToast(data.mensaje || 'Error al crear categoría', 'error');
      }
    } catch (e: any) {
      setCatError('Error de red al intentar crear la categoría y conectar con Telegram.');
      showToast('Error de conexión', 'error');
    } finally {
      setIsCreatingCat(false);
    }
  };

  const handleSyncCategoryTelegram = async (catId: number) => {
    setCatSyncingId(catId);
    try {
      const res = await authFetch(`/api/admin/categories/${catId}/sync-telegram`, { method: 'POST' });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Tema sincronizado con éxito en Telegram.');
        loadCategories();
      } else {
        showToast(data.mensaje || 'Error al sincronizar con Telegram', 'error');
      }
    } catch (e) {
      showToast('Error al conectar con Telegram', 'error');
    } finally {
      setCatSyncingId(null);
    }
  };

  // Category Edit and Delete Handlers
  const handleOpenEditCategory = (cat: any) => {
    setEditingCategory(cat);
    setEditCatName(cat.nombre);
    setEditCatDesc(cat.descripcion || '');
    setEditCatIcon(cat.icono || 'Sparkles');
    setEditCatOrder(cat.orden || 0);
    setEditCatError('');
    setShowEditCatModal(true);
  };

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editCatName.trim()) return;

    setIsUpdatingCat(true);
    setEditCatError('');
    try {
      const res = await authFetch(`/api/admin/categories/${editingCategory.cod_categoria}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: editCatName.trim(),
          descripcion: editCatDesc.trim(),
          icono: editCatIcon,
          orden: editCatOrder
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Categoría actualizada exitosamente.');
        setShowEditCatModal(false);
        setEditingCategory(null);
        loadCategories();
        loadWallpapers();
      } else {
        setEditCatError(data.mensaje || 'Error al actualizar la categoría.');
        showToast(data.mensaje || 'Error al actualizar', 'error');
      }
    } catch (e: any) {
      setEditCatError('Error de conexión al actualizar categoría.');
      showToast('Error de conexión', 'error');
    } finally {
      setIsUpdatingCat(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!catToDelete) return;
    if (!isSuperAdmin) {
      showToast('Acceso denegado: Solo el SUPERADMIN tiene autorización para eliminar categorías.', 'error');
      return;
    }

    setIsDeletingCat(true);
    try {
      const res = await authFetch(`/api/admin/categories/${catToDelete.cod_categoria}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Categoría eliminada con éxito.');
        setCatToDelete(null);
        loadCategories();
        loadWallpapers();
        loadDashboard();
      } else {
        showToast(data.mensaje || 'Error al eliminar categoría.', 'error');
      }
    } catch (e: any) {
      showToast('Error de conexión al eliminar categoría.', 'error');
    } finally {
      setIsDeletingCat(false);
    }
  };

  // Administrative User Management Handlers
  const loadUsers = async () => {
    try {
      const res = await authFetch('/api/admin/users');
      const data = await res.json();
      if (data.codigo === 0 && data.data) {
        if (data.data.admins) setAdminUsersList(data.data.admins);
        if (data.data.permissionsMatrix) setPermissionsMatrix(data.data.permissionsMatrix);
      }
    } catch (e) {}
  };

  const handleCreateAdminUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminUser.trim() || !newAdminPass) {
      showToast('Ingresa usuario y contraseña.', 'error');
      return;
    }

    setIsCreatingAdminUser(true);
    setUserError('');
    try {
      const res = await authFetch('/api/admin/users/admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          usuario: newAdminUser.trim(),
          password: newAdminPass,
          nombre: newAdminName.trim() || newAdminUser.trim(),
          email: newAdminEmail.trim(),
          rol: newAdminRole
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Usuario creado exitosamente.');
        setShowCreateUserModal(false);
        setNewAdminUser('');
        setNewAdminPass('');
        setNewAdminName('');
        setNewAdminEmail('');
        setNewAdminRole('EDITOR');
        loadUsers();
      } else {
        setUserError(data.mensaje || 'Error al registrar usuario.');
        showToast(data.mensaje || 'Error al crear usuario', 'error');
      }
    } catch (e: any) {
      setUserError('Error de conexión al crear usuario.');
      showToast('Error de conexión', 'error');
    } finally {
      setIsCreatingAdminUser(false);
    }
  };

  const handleToggleAdminStatus = async (id: number, currentStatus: number) => {
    try {
      const res = await authFetch(`/api/admin/users/admins/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activo: currentStatus === 1 ? 0 : 1 })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Estado de usuario actualizado.');
        loadUsers();
      } else {
        showToast(data.mensaje || 'Error al cambiar estado', 'error');
      }
    } catch {
      showToast('Error de conexión', 'error');
    }
  };

  const requestDeleteAdminUser = (id: number, username: string) => {
    if (!isSuperAdmin) {
      showToast('Acceso denegado: Solo el SUPERADMIN tiene autorización para eliminar administradores.', 'error');
      return;
    }
    if (id === admin?.id) {
      showToast('No puedes eliminar tu propia cuenta en sesión.', 'error');
      return;
    }
    setAdminUserToDelete({ id, usuario: username });
  };

  const handleDeleteAdminUser = (id: number, username: string) => {
    requestDeleteAdminUser(id, username);
  };

  const confirmDeleteAdminUser = async () => {
    if (!adminUserToDelete) return;
    if (!isSuperAdmin) {
      showToast('Acceso denegado: Solo el SUPERADMIN puede eliminar administradores.', 'error');
      return;
    }
    setIsDeletingAdminUser(true);
    try {
      const res = await authFetch(`/api/admin/users/admins/${adminUserToDelete.id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Usuario eliminado con éxito.');
        setAdminUserToDelete(null);
        loadUsers();
      } else {
        showToast(data.mensaje || 'Error al eliminar usuario', 'error');
      }
    } catch {
      showToast('Error de conexión', 'error');
    } finally {
      setIsDeletingAdminUser(false);
    }
  };

  const handleOpenEditUser = (u: any) => {
    setEditingAdminUser(u);
    setEditAdminName(u.nombre || '');
    setEditAdminEmail(u.email || '');
    setEditAdminRole(u.rol || 'EDITOR');
    setEditAdminPass('');
    setShowEditUserModal(true);
  };

  const handleUpdateAdminUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAdminUser) return;

    setIsUpdatingAdminUser(true);
    try {
      const res = await authFetch(`/api/admin/users/admins/${editingAdminUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: editAdminName.trim(),
          email: editAdminEmail.trim(),
          rol: editAdminRole,
          password: editAdminPass ? editAdminPass.trim() : undefined
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast(data.mensaje || 'Usuario actualizado correctamente.');
        setShowEditUserModal(false);
        setEditingAdminUser(null);
        loadUsers();
      } else {
        showToast(data.mensaje || 'Error al actualizar usuario', 'error');
      }
    } catch {
      showToast('Error de conexión', 'error');
    } finally {
      setIsUpdatingAdminUser(false);
    }
  };

  // Change password handler
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass !== confirmPass) {
      showToast('La nueva contraseña y la confirmación no coinciden.', 'error');
      return;
    }
    setPassLoading(true);
    try {
      const res = await authFetch('/api/admin/auth/change-password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: currPass, newPassword: newPass })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        showToast('Contraseña cambiada exitosamente.');
        setCurrPass('');
        setNewPass('');
        setConfirmPass('');
      } else {
        showToast(data.mensaje || 'Error al actualizar contraseña', 'error');
      }
    } catch (e) {
      showToast('Error al actualizar contraseña', 'error');
    } finally {
      setPassLoading(false);
    }
  };

  // Simulator Catalog loader
  const loadSimulatorCatalog = async () => {
    try {
      let url = '/api/wallpapers?limit=30';
      if (simCategory !== 'all') url += `&category=${simCategory}`;
      if (simFilterType === 'free') url += '&free_only=1';
      if (simFilterType === 'premium') url += '&premium_only=1';

      const res = await fetch(url);
      const data = await res.json();
      if (data.codigo === 0 && data.data?.items) {
        setSimWallpapers(data.data.items);
      }
    } catch (e) {}
  };

  const handleSimSelectWallpaper = async (wallpaper: any) => {
    setSimActiveWallpaper(wallpaper);
    try {
      // Record real view in backend API
      const res = await fetch(`/api/wallpapers/${wallpaper.id}/view?device_id=sim-device-001`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: true })
      });
      const data = await res.json();
      const updatedVistas = data.codigo === 0 && data.data?.vistas !== undefined ? data.data.vistas : (wallpaper.vistas || 0) + 1;
      
      // Update local state in both simulator and admin wallpapers list
      setSimWallpapers(prev => prev.map(w => w.id === wallpaper.id ? { ...w, vistas: updatedVistas } : w));
      setWallpapers(prev => prev.map(w => w.cod_wallpaper === wallpaper.id ? { ...w, vistas: updatedVistas } : w));
      setSimActiveWallpaper((prev: any) => prev ? { ...prev, vistas: updatedVistas } : null);
      
      loadWallpapers();
      loadDashboard();
    } catch (e) {}
  };

  const handleSimFavoriteToggle = async (id: number) => {
    const isFav = simFavorites.includes(id);
    const method = isFav ? 'DELETE' : 'POST';
    try {
      await fetch(`/api/wallpapers/${id}/favorite?device_id=sim-device-001`, { method });
      if (isFav) {
        setSimFavorites(simFavorites.filter(x => x !== id));
      } else {
        setSimFavorites([...simFavorites, id]);
      }
      loadWallpapers();
      loadDashboard();
    } catch (e) {}
  };

  const handleSimDownload = async (wallpaper: any) => {
    if (wallpaper.es_premium && !simUnlocked.includes(wallpaper.id)) {
      setSimAdWatching(true);
      setTimeout(() => {
        setSimAdWatching(false);
        setSimUnlocked([...simUnlocked, wallpaper.id]);
        triggerSimDownload(wallpaper.id);
      }, 2000);
    } else {
      triggerSimDownload(wallpaper.id);
    }
  };

  const triggerSimDownload = async (id: number) => {
    try {
      await fetch(`/api/wallpapers/${id}/download?device_id=sim-device-001`, { method: 'POST' });
      showToast('Wallpaper descargado y guardado en la galería simulada.');
      loadWallpapers();
      loadDashboard();
    } catch (e) {}
  };

  const handleSimClaimGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simActiveWallpaper || !simClaimEmail.trim()) {
      showToast('Por favor ingresa un correo válido.', 'error');
      return;
    }

    setSimClaimLoading(true);
    setSimClaimSuccess(null);
    try {
      const res = await fetch(`/api/wallpapers/${simActiveWallpaper.id}/reclamar-premio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email_destinatario: simClaimEmail.trim(),
          device_id: 'simulator_phone_device'
        })
      });
      const data = await res.json();
      if (data.codigo === 0) {
        setSimClaimSuccess(data);
        showToast('¡Premio reclamado con éxito en el simulador!');
        loadWallpapers();
        loadDashboard();
      } else {
        showToast(data.mensaje || 'Error al reclamar premio.', 'error');
      }
    } catch (_) {
      showToast('Error al conectar con el endpoint de premios.', 'error');
    } finally {
      setSimClaimLoading(false);
    }
  };

  // RENDER: Login screen if unauthenticated
  if (!token) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 relative overflow-hidden">
        {/* Ambient background glows */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 right-10 w-80 h-80 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />

        <div 
          className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl p-8 backdrop-blur-xl shadow-2xl relative z-10 transition-all duration-300"
        >
          {/* Brand header */}
          <div className="text-center mb-8">
            <div className="inline-flex p-3 bg-slate-950/80 border border-slate-800 rounded-3xl shadow-xl shadow-sky-500/10 mb-4 ring-1 ring-sky-500/20">
              <AvgLogo className="w-16 h-16" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">AVG WALLPAPERS</h1>
            <p className="text-slate-400 text-sm mt-1">Panel de Control & Gestión</p>
          </div>

          {loginError && (
            <div className="mb-6 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                Usuario Administrativo
              </label>
              <input
                type="text"
                required
                value={loginUser}
                onChange={e => setLoginUser(e.target.value)}
                placeholder="admin_avg"
                className="w-full bg-slate-950/70 border border-slate-800 focus:border-indigo-500 rounded-xl px-4 py-3 text-white placeholder-slate-500 text-sm outline-none transition"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                Contraseña
              </label>
              <input
                type="password"
                required
                value={loginPass}
                onChange={e => setLoginPass(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-slate-950/70 border border-slate-800 focus:border-indigo-500 rounded-xl px-4 py-3 text-white placeholder-slate-500 text-sm outline-none transition"
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-medium rounded-xl text-sm transition shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loginLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  Iniciar Sesión Segura
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // RENDER: Authenticated Dashboard
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col antialiased">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 text-sm font-medium border transition-all duration-200 ${
            notification.type === 'success'
              ? 'bg-emerald-950/90 text-emerald-200 border-emerald-500/30'
              : 'bg-rose-950/90 text-rose-200 border-rose-500/30'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-400" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Top Navbar */}
      <header className="h-16 bg-slate-900/90 border-b border-slate-800/80 backdrop-blur-md sticky top-0 z-30 px-3 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Mobile Drawer Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl md:hidden transition"
            aria-label="Abrir menú"
          >
            {mobileMenuOpen ? <X className="w-5 h-5 text-indigo-400" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="p-1.5 bg-slate-900 border border-slate-800 rounded-xl shadow-md shrink-0 flex items-center justify-center">
            <AvgLogo className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div className="truncate">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="font-bold text-white tracking-tight text-sm sm:text-base truncate">AVG WALLPAPERS</span>
              <span className="text-[9px] sm:text-[10px] uppercase font-semibold px-1.5 sm:px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shrink-0">
                PROD API
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-400 hidden lg:block">Panel de Gestión y Almacenamiento Seguro</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3">
          <button
            onClick={() => setActiveTab('simulator')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 sm:gap-2 transition ${
              activeTab === 'simulator'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Simulador Flutter</span>
            <span className="sm:hidden text-[11px]">Flutter</span>
          </button>

          <button
            onClick={() => setShowUploadModal(true)}
            className="px-2.5 sm:px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-lg text-xs font-medium flex items-center gap-1.5 shadow-md shadow-indigo-600/20 transition shrink-0"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Subir Fondos</span>
            <span className="sm:hidden text-[11px]">Subir</span>
          </button>

          <div className="h-5 sm:h-6 w-px bg-slate-800 mx-0.5 sm:mx-1" />

          <div className="flex items-center gap-1.5 sm:gap-2">
            <div 
              onClick={() => setActiveTab('profile')}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-indigo-400 border border-slate-700 cursor-pointer hover:border-indigo-500 transition shrink-0"
              title="Mi Perfil"
            >
              {admin?.nombre?.[0] || 'A'}
            </div>
            <div className="hidden lg:flex flex-col text-left">
              <span className="text-xs text-slate-200 font-medium truncate max-w-[120px]">{admin?.nombre || 'Administrador'}</span>
              <span className="text-[9px] text-indigo-400 font-semibold">{admin?.rol || 'EDITOR'}</span>
            </div>
            <button
              onClick={handleLogout}
              title="Cerrar sesión"
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Out Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          
          {/* Drawer content */}
          <div className="relative w-72 max-w-[85vw] bg-slate-900 border-r border-slate-800 h-full p-4 flex flex-col z-50 overflow-y-auto">
            {/* Drawer Brand Header */}
            <div className="flex items-center gap-2.5 px-2 py-3 mb-2 border-b border-slate-800/80">
              <AvgLogo className="w-8 h-8 shrink-0" />
              <div className="truncate">
                <span className="font-bold text-white tracking-tight text-sm block">AVG WALLPAPERS</span>
                <span className="text-[10px] text-slate-400 block">Panel de Control</span>
              </div>
            </div>

            {/* Header with User Info */}
            <div className="p-3 bg-slate-950/90 border border-slate-800 rounded-2xl flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center font-bold text-sm shrink-0">
                {admin?.nombre?.[0] || 'A'}
              </div>
              <div className="truncate flex-1">
                <p className="text-xs font-bold text-white truncate">{admin?.nombre || 'Administrador'}</p>
                <p className="text-[10px] text-slate-400">@{admin?.usuario || 'admin'}</p>
                <span className="inline-block mt-0.5 text-[9px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {admin?.rol || 'SUPERADMIN'}
                </span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 mb-2">Administración</p>

            <div className="space-y-1 flex-1">
              <button
                onClick={() => { setActiveTab('dashboard'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  activeTab === 'dashboard' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Dashboard</span>
              </button>

              <button
                onClick={() => { setActiveTab('wallpapers'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  activeTab === 'wallpapers' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <ImageIcon className="w-4 h-4" />
                <div className="flex-1 text-left flex items-center justify-between">
                  <span>Wallpapers</span>
                  {stats?.totales?.wallpapers ? (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-300">
                      {stats.totales.wallpapers}
                    </span>
                  ) : null}
                </div>
              </button>

              <button
                onClick={() => { setActiveTab('categories'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  activeTab === 'categories' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <FolderTree className="w-4 h-4" />
                <div className="flex-1 text-left flex items-center justify-between">
                  <span>Categorías</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-300">
                    {categories.length}
                  </span>
                </div>
              </button>

              <button
                onClick={() => { setActiveTab('accounts'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  activeTab === 'accounts'
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Gift className="w-4 h-4" />
                <div className="flex-1 text-left flex items-center justify-between">
                  <span>Cuentas & Regalos</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                    activeTab === 'accounts'
                      ? 'bg-indigo-500/30 text-white border border-indigo-400/30'
                      : 'bg-slate-800 text-slate-300'
                  }`}>
                    🎁
                  </span>
                </div>
              </button>

              <button
                onClick={() => { setActiveTab('files'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  activeTab === 'files'
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <FileCode className="w-4 h-4" />
                <div className="flex-1 text-left flex items-center justify-between">
                  <span>Archivos AVG</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                    activeTab === 'files'
                      ? 'bg-indigo-500/30 text-white border border-indigo-400/30'
                      : 'bg-slate-800 text-slate-300'
                  }`}>
                    .avg
                  </span>
                </div>
              </button>

              <button
                onClick={() => { setActiveTab('messages'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                  activeTab === 'messages'
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <MessageSquare className="w-4 h-4 text-emerald-400" />
                <div className="flex-1 text-left flex items-center justify-between">
                  <span>Soporte & Reportes</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                    activeTab === 'messages'
                      ? 'bg-emerald-500/30 text-white border border-emerald-400/30'
                      : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  }`}>
                    💬 Soporte
                  </span>
                </div>
              </button>

              <button
                onClick={() => { setActiveTab('users'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  activeTab === 'users' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Usuarios</span>
              </button>

              <button
                onClick={() => { setActiveTab('stats'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  activeTab === 'stats' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span>Estadísticas</span>
              </button>

              <button
                onClick={() => { setActiveTab('telegram'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  activeTab === 'telegram' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Send className="w-4 h-4" />
                <span>Telegram Bot</span>
              </button>

              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 pt-4 pb-1">Sistema & Cliente</p>

              <button
                onClick={() => { setActiveTab('simulator'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  activeTab === 'simulator' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>Simulador Móvil</span>
              </button>

              <button
                onClick={() => { setActiveTab('config'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  activeTab === 'config' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span>Configuración API</span>
              </button>

              <button
                onClick={() => { setActiveTab('profile'); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  activeTab === 'profile' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <UserIcon className="w-4 h-4" />
                <span>Perfil Admin</span>
              </button>
            </div>

            <div className="pt-4 border-t border-slate-800/80">
              <button
                onClick={() => { handleLogout(); setMobileMenuOpen(false); }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-400 hover:bg-rose-950/30 transition"
              >
                <LogOut className="w-4 h-4" />
                <span>Cerrar Sesión</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Workspace Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar Navigation */}
        <aside className="w-60 lg:w-64 bg-slate-900/50 border-r border-slate-800/80 p-4 flex flex-col gap-1 shrink-0 overflow-y-auto hidden md:flex">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-2">Administración</p>

          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
              activeTab === 'dashboard'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard</span>
          </button>

          <button
            onClick={() => setActiveTab('wallpapers')}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
              activeTab === 'wallpapers'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <div className="flex-1 text-left flex items-center justify-between">
              <span>Wallpapers</span>
              {stats?.totales?.wallpapers ? (
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-300">
                  {stats.totales.wallpapers}
                </span>
              ) : null}
            </div>
          </button>

          <button
            onClick={() => setActiveTab('categories')}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
              activeTab === 'categories'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <FolderTree className="w-4 h-4" />
            <div className="flex-1 text-left flex items-center justify-between">
              <span>Categorías</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-300">
                {categories.length}
              </span>
            </div>
          </button>

          <button
            onClick={() => setActiveTab('accounts')}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
              activeTab === 'accounts'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Gift className="w-4 h-4" />
            <div className="flex-1 text-left flex items-center justify-between">
              <span>Cuentas & Regalos</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                activeTab === 'accounts'
                  ? 'bg-indigo-500/30 text-white border border-indigo-400/30'
                  : 'bg-slate-800 text-slate-300'
              }`}>
                🎁
              </span>
            </div>
          </button>

          <button
            onClick={() => setActiveTab('files')}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
              activeTab === 'files'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <FileCode className="w-4 h-4" />
            <div className="flex-1 text-left flex items-center justify-between">
              <span>Archivos AVG</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                activeTab === 'files'
                  ? 'bg-indigo-500/30 text-white border border-indigo-400/30'
                  : 'bg-slate-800 text-slate-300'
              }`}>
                .avg
              </span>
            </div>
          </button>

          <button
            onClick={() => setActiveTab('messages')}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
              activeTab === 'messages'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            <div className="flex-1 text-left flex items-center justify-between">
              <span>Soporte & Reportes</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                activeTab === 'messages'
                  ? 'bg-emerald-500/30 text-white border border-emerald-400/30'
                  : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              }`}>
                💬 Soporte
              </span>
            </div>
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
              activeTab === 'users'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Usuarios</span>
          </button>

          <button
            onClick={() => setActiveTab('stats')}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
              activeTab === 'stats'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Estadísticas</span>
          </button>

          <button
            onClick={() => setActiveTab('telegram')}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
              activeTab === 'telegram'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>Telegram Bot</span>
          </button>

          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 mt-6 mb-2">Sistema & Flutter</p>

          <button
            onClick={() => setActiveTab('simulator')}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
              activeTab === 'simulator'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>Simulador Móvil</span>
          </button>

          <button
            onClick={() => setActiveTab('config')}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
              activeTab === 'config'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Configuración API</span>
          </button>

          <button
            onClick={() => setActiveTab('profile')}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
              activeTab === 'profile'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <UserIcon className="w-4 h-4" />
            <span>Perfil Admin</span>
          </button>
        </aside>

        {/* Content Area */}
        <main className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 bg-slate-950 pb-20 md:pb-6">
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 max-w-7xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white">Panel de Control General</h2>
                  <p className="text-slate-400 text-sm">Métricas en tiempo real y rendimiento del catálogo de wallpapers</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={loadDashboard}
                    className="p-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 rounded-xl transition"
                    title="Actualizar datos"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setShowUploadModal(true)}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-600/20 transition"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>Subir Nuevos Wallpapers</span>
                  </button>
                </div>
              </div>

              {/* KPI Cards Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Wallpapers</span>
                    <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <span className="text-3xl font-extrabold text-white">{stats?.totales?.wallpapers ?? 0}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                    <span className="text-emerald-400 font-medium">
                      {stats?.totales?.gratuitos ?? 0} Gratis
                    </span>
                    <span>•</span>
                    <span className="text-amber-400 font-medium">
                      {stats?.totales?.premium ?? 0} Premium
                    </span>
                  </div>
                </div>

                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Descargas Totales</span>
                    <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl">
                      <Download className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <span className="text-3xl font-extrabold text-white">{stats?.totales?.descargas ?? 0}</span>
                  </div>
                  <div className="mt-2 text-xs text-slate-400">
                    En dispositivos móviles Flutter
                  </div>
                </div>

                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Vistas Registradas</span>
                    <div className="p-2 bg-blue-500/10 text-blue-400 rounded-xl">
                      <Eye className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <span className="text-3xl font-extrabold text-white">{stats?.totales?.vistas ?? 0}</span>
                  </div>
                  <div className="mt-2 text-xs text-slate-400">
                    Con protección anti-abuso de conteo
                  </div>
                </div>

                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Favoritos Guardados</span>
                    <div className="p-2 bg-rose-500/10 text-rose-400 rounded-xl">
                      <Heart className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <span className="text-3xl font-extrabold text-white">{stats?.totales?.favoritos ?? 0}</span>
                  </div>
                  <div className="mt-2 text-xs text-slate-400">
                    Colecciones de usuarios
                  </div>
                </div>
              </div>

              {/* Categorías más utilizadas & Wallpapers recientes */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Popular Categories */}
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 lg:col-span-1">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-white text-sm flex items-center gap-2">
                      <FolderTree className="w-4 h-4 text-indigo-400" />
                      Categorías Populares
                    </h3>
                    <button
                      onClick={() => setActiveTab('categories')}
                      className="text-xs text-indigo-400 hover:text-indigo-300"
                    >
                      Gestionar
                    </button>
                  </div>

                  <div className="space-y-3">
                    {stats?.categorias_populares && stats.categorias_populares.length > 0 ? (
                      stats.categorias_populares.map((cat: any, i: number) => (
                        <div key={i} className="flex items-center justify-between p-2.5 bg-slate-950/60 rounded-xl border border-slate-800/50">
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-lg bg-indigo-500/10 text-indigo-400 text-xs flex items-center justify-center font-bold">
                              {i + 1}
                            </span>
                            <span className="text-sm font-medium text-slate-200">{cat.nombre}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-xs font-bold text-white">{cat.count}</span>
                            <span className="text-[10px] text-slate-500 block">wallpapers</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-500 py-4 text-center">No hay categorías registradas.</p>
                    )}
                  </div>
                </div>

                {/* Recent Wallpapers */}
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 lg:col-span-2">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-white text-sm flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-indigo-400" />
                      Wallpapers Recientes
                    </h3>
                    <button
                      onClick={() => setActiveTab('wallpapers')}
                      className="text-xs text-indigo-400 hover:text-indigo-300"
                    >
                      Ver todos
                    </button>
                  </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {stats?.wallpapers_recientes && stats.wallpapers_recientes.length > 0 ? (
                      stats.wallpapers_recientes.map((w: any) => (
                        <div
                          key={w.cod_wallpaper}
                          onClick={() => setSelectedWallpaperDetail(w)}
                          className="group relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800/80 aspect-[9/14] cursor-pointer hover:border-indigo-500/50 transition shadow-md"
                        >
                          <img
                            src={getWallpaperImageUrl(w)}
                            alt={w.nombre}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent flex flex-col justify-end p-2.5">
                            <div className="flex items-center gap-1.5 mb-1">
                              {w.es_premium ? (
                                <span className="px-1.5 py-0.5 text-[8px] font-bold rounded bg-amber-500 text-black">PREMIUM</span>
                              ) : (
                                <span className="px-1.5 py-0.5 text-[8px] font-bold rounded bg-emerald-500 text-black">FREE</span>
                              )}
                              <span className="text-[10px] text-slate-300 truncate">{w.categoria}</span>
                            </div>
                            <p className="text-xs font-semibold text-white truncate">{w.nombre}</p>
                            <div className="flex items-center gap-1 text-[9px] text-indigo-300 mt-0.5 truncate">
                              <User className="w-2.5 h-2.5 text-indigo-400 shrink-0" />
                              <span className="truncate">Subido por: @{w.creado_por || 'admin'}</span>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="col-span-3 py-8 text-center text-slate-500 text-xs">
                        No hay wallpapers recientes aún.
                      </div>
                    )}
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: WALLPAPERS MANAGEMENT */}
          {activeTab === 'wallpapers' && (
            <div className="space-y-6 max-w-7xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white">Catálogo de Fondos de Pantalla</h2>
                  <p className="text-slate-400 text-sm">Gestiona fondos individuales o sube paquetes de imágenes simultáneamente</p>
                </div>
                <button
                  onClick={() => setShowUploadModal(true)}
                  className="px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl text-sm font-medium flex items-center gap-2 shadow-lg shadow-indigo-600/20 transition self-start md:self-auto"
                >
                  <Plus className="w-4 h-4" />
                  <span>Subir Wallpaper o Pack</span>
                </button>
              </div>

              {/* Filters & Search Toolbar */}
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
                {/* Search input */}
                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => {
                      setSearchQuery(e.target.value);
                      setWallPage(1);
                    }}
                    placeholder="Buscar por título, tag o descripción..."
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

                {/* Dropdowns */}
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  {/* Category Filter */}
                  <select
                    value={selectedCategory}
                    onChange={e => {
                      setSelectedCategory(e.target.value);
                      setWallPage(1);
                    }}
                    className="bg-slate-950/80 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
                  >
                    <option value="all">Todas las Categorías ({totalWallpapers})</option>
                    {categories.map(c => (
                      <option key={c.cod_categoria} value={c.nombre}>
                        {c.nombre} ({c.total_wallpapers || 0})
                      </option>
                    ))}
                  </select>

                  {/* Free vs Premium Filter */}
                  <select
                    value={premiumFilter}
                    onChange={e => {
                      setPremiumFilter(e.target.value);
                      setWallPage(1);
                    }}
                    className="bg-slate-950/80 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
                  >
                    <option value="all">Todos los Tipos</option>
                    <option value="0">Gratuitos (Free)</option>
                    <option value="1">Premium</option>
                  </select>

                  {/* Status Filter */}
                  <select
                    value={statusFilter}
                    onChange={e => {
                      setStatusFilter(e.target.value);
                      setWallPage(1);
                    }}
                    className="bg-slate-950/80 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
                  >
                    <option value="all">Todos los Estados</option>
                    <option value="1">Activos</option>
                    <option value="0">Inactivos</option>
                  </select>

                  {/* Superadmin: Uploader Filter */}
                  {admin?.rol === 'SUPERADMIN' && (
                    <select
                      value={uploaderFilter}
                      onChange={e => {
                        setUploaderFilter(e.target.value);
                        setWallPage(1);
                      }}
                      className="bg-slate-950/80 border border-indigo-500/40 text-indigo-300 text-xs rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
                    >
                      <option value="all">👤 Todos los Editores</option>
                      {adminUsersList.map(u => (
                        <option key={u.id || u.usuario} value={u.usuario}>
                          Subidos por: @{u.usuario} ({u.nombre || u.usuario})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Wallpaper Grid */}
              {loading ? (
                <div className="py-20 flex flex-col items-center justify-center text-slate-500 gap-3">
                  <RefreshCw className="w-6 h-6 animate-spin text-indigo-500" />
                  <p className="text-xs">Cargando fondos de pantalla...</p>
                </div>
              ) : wallpapers.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5 sm:gap-4">
                  {wallpapers.map(wall => (
                    <div
                      key={wall.cod_wallpaper}
                      onClick={() => setSelectedWallpaperDetail(wall)}
                      className={`group relative bg-slate-900 border rounded-2xl overflow-hidden flex flex-col transition duration-200 cursor-pointer ${
                        wall.activo ? 'border-slate-800 hover:border-indigo-500/50 hover:shadow-xl hover:shadow-indigo-500/10' : 'border-rose-950/50 opacity-60'
                      }`}
                    >
                      {/* Image Preview */}
                      <div className="aspect-[9/15] relative overflow-hidden bg-slate-950">
                        <img
                          src={getWallpaperImageUrl(wall)}
                          alt={wall.nombre}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          loading="lazy"
                        />
                        {/* Status badges */}
                        <div className="absolute top-2 left-2 flex flex-col gap-1 z-10 max-w-[85%]">
                          {wall.es_premium ? (
                            <span className="px-2 py-0.5 text-[9px] font-bold rounded-md bg-amber-500 text-black flex items-center gap-1 shadow-md w-fit">
                              <Lock className="w-2.5 h-2.5" /> PREMIUM
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 text-[9px] font-bold rounded-md bg-emerald-500 text-black shadow-md w-fit">
                              FREE
                            </span>
                          )}
                          {/* Gift / Account Reward Badge - Applies strictly to premium wallpapers */}
                          {wall.es_premium === 1 && (wall.tiene_regalo === 1 || !!wall.cuenta_id) && (
                            <span
                              className="px-2 py-0.5 text-[9px] font-bold rounded-md bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 flex items-center gap-1 shadow-lg shadow-amber-500/25 w-fit"
                              title={wall.cuenta_categoria ? `🎁 Regalo: Cuenta ${wall.cuenta_categoria} incluida` : '🎁 Regalo: Cuenta Premium incluida'}
                            >
                              <Gift className="w-2.5 h-2.5 text-slate-950" />
                              <span className="truncate max-w-[85px]">{wall.cuenta_categoria || 'Regalo'}</span>
                            </span>
                          )}
                          {!wall.activo && (
                            <span className="px-2 py-0.5 text-[9px] font-bold rounded-md bg-rose-500 text-white w-fit">
                              INACTIVO
                            </span>
                          )}
                          {/* Superadmin badge for uploader */}
                          {admin?.rol === 'SUPERADMIN' && (
                            <span
                              className="px-1.5 py-0.5 text-[8px] font-semibold rounded-md bg-slate-950/90 text-indigo-300 border border-indigo-500/40 backdrop-blur-sm flex items-center gap-1 shadow-md w-fit truncate"
                              title={`Subido por: ${wall.creador_nombre || wall.creado_por || 'admin'} (@${wall.creado_por || 'admin'}${wall.creador_rol ? ' • ' + wall.creador_rol : ''})`}
                            >
                              <User className="w-2.5 h-2.5 text-indigo-400 shrink-0" />
                              <span className="truncate">@{wall.creado_por || 'admin'}</span>
                            </span>
                          )}
                        </div>

                        {/* Telegram Storage Indicator */}
                        {wall.telegram_file_id && wall.telegram_file_id !== '' && wall.telegram_file_id !== 'N/A_MOCK' && (
                          <div className="absolute top-2 right-2 p-1 bg-sky-500/80 rounded-md text-white shadow-md" title="Almacenado seguro en Telegram Cloud">
                            <Send className="w-3 h-3" />
                          </div>
                        )}

                        {/* Hover Overlay with Stats & Actions */}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-2.5 sm:p-3 flex flex-col justify-between">
                          <div className="flex justify-end gap-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedWallpaperDetail(wall);
                              }}
                              title="Ver detalles completos y auditoría"
                              className="p-1.5 bg-indigo-600/80 hover:bg-indigo-500 text-white rounded-lg text-xs"
                            >
                              <Info className="w-3 h-3" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditWallpaperModal(wall);
                              }}
                              title="Editar wallpaper y categoría"
                              className="p-1.5 bg-amber-600/80 hover:bg-amber-500 text-white rounded-lg text-xs transition cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleWallpaperStatus(wall);
                              }}
                              title={wall.activo ? 'Desactivar' : 'Activar'}
                              className="p-1.5 bg-slate-800/80 hover:bg-slate-700 text-white rounded-lg text-xs"
                            >
                              {wall.activo ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            </button>
                            {isSuperAdmin && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  requestDeleteWallpaper(wall);
                                }}
                                title="Eliminar fondo (Solo Superadmin)"
                                className="p-1.5 bg-rose-600/80 hover:bg-rose-500 text-white rounded-lg text-xs transition cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>

                          <div>
                            <p className="text-xs font-bold text-white truncate">{wall.nombre}</p>
                            <div className="flex items-center justify-between text-[10px] text-indigo-300 mt-0.5">
                              <span className="truncate font-medium">{wall.categoria}</span>
                              <span className="text-slate-400 text-[9px] flex items-center gap-1 shrink-0 font-normal">
                                <User className="w-2.5 h-2.5 text-indigo-400" /> @{wall.creado_por || 'admin'}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-2 text-[10px]">
                              <span className="flex items-center gap-1 bg-slate-950/90 px-1.5 py-0.5 rounded text-sky-400 border border-sky-500/30" title="Vistas">
                                <Eye className="w-2.5 h-2.5 text-sky-400" />
                                <span>{wall.vistas ?? 0}</span>
                              </span>
                              <span className="flex items-center gap-1 bg-slate-950/90 px-1.5 py-0.5 rounded text-emerald-400 border border-emerald-500/30" title="Descargas">
                                <Download className="w-2.5 h-2.5 text-emerald-400" />
                                <span>{wall.descargas ?? 0}</span>
                              </span>
                              <span className="flex items-center gap-1 bg-slate-950/90 px-1.5 py-0.5 rounded text-rose-400 border border-rose-500/30" title="Favoritos">
                                <Heart className="w-2.5 h-2.5 text-rose-400" />
                                <span>{wall.favoritos ?? 0}</span>
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Card Bottom Meta (Always visible metrics & Superadmin Uploader Info) */}
                      <div className="p-2.5 bg-slate-900 border-t border-slate-800/70 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-semibold text-slate-200 truncate">{wall.nombre}</span>
                          <span className="text-[9px] text-slate-400 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800 shrink-0">{wall.resolucion || '1080p'}</span>
                        </div>
                        {/* Always show creator info clearly */}
                        <div className="flex items-center justify-between text-[9px] text-slate-400 pt-0.5">
                          <span className="flex items-center gap-1 truncate text-slate-400" title={`Subido por: ${wall.creador_nombre || wall.creado_por || 'admin'} (@${wall.creado_por || 'admin'})`}>
                            <User className="w-2.5 h-2.5 text-indigo-400 shrink-0" />
                            <span className="text-slate-300 font-medium truncate">
                              {wall.creador_nombre ? wall.creador_nombre.split(' ')[0] : `@${wall.creado_por || 'admin'}`}
                            </span>
                            <span className="text-[8px] text-slate-500">(@{wall.creado_por || 'admin'})</span>
                            {wall.creador_rol && (
                              <span className="text-[8px] px-1 py-0.2 bg-slate-800 text-indigo-300 rounded font-semibold border border-indigo-500/20 shrink-0">
                                {wall.creador_rol}
                              </span>
                            )}
                          </span>
                          <span className="text-[8px] text-slate-500 shrink-0">
                            {wall.creado_en ? wall.creado_en.split(' ')[0] : ''}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] pt-1.5 border-t border-slate-800/60 font-medium">
                          <span className="flex items-center gap-1 text-sky-400" title="Visualizaciones totales">
                            <Eye className="w-3 h-3 text-sky-400 shrink-0" />
                            <span>{wall.vistas ?? 0}</span>
                          </span>
                          <span className="flex items-center gap-1 text-emerald-400" title="Descargas">
                            <Download className="w-3 h-3 text-emerald-400 shrink-0" />
                            <span>{wall.descargas ?? 0}</span>
                          </span>
                          <span className="flex items-center gap-1 text-rose-400" title="Favoritos">
                            <Heart className="w-3 h-3 text-rose-400 shrink-0" />
                            <span>{wall.favoritos ?? 0}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-20 text-center bg-slate-900/30 border border-slate-800/60 rounded-2xl">
                  <ImageIcon className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                  <h3 className="text-sm font-semibold text-white">No se encontraron wallpapers</h3>
                  <p className="text-xs text-slate-500 mt-1">Prueba ajustando los filtros de búsqueda o sube nuevos fondos.</p>
                  <button
                    onClick={() => setShowUploadModal(true)}
                    className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-xl inline-flex items-center gap-2"
                  >
                    <Plus className="w-3.5 h-3.5" /> Subir Fondos
                  </button>
                </div>
              )}

              {/* Pagination */}
              {totalWallpapers > 16 && (
                <div className="flex items-center justify-between border-t border-slate-800/80 pt-4">
                  <span className="text-xs text-slate-400">
                    Mostrando {wallpapers.length} de {totalWallpapers} fondos
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={wallPage === 1}
                      onClick={() => setWallPage(p => Math.max(1, p - 1))}
                      className="px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-300 disabled:opacity-40"
                    >
                      Anterior
                    </button>
                    <span className="text-xs font-bold text-white px-2">Página {wallPage}</span>
                    <button
                      disabled={wallPage * 16 >= totalWallpapers}
                      onClick={() => setWallPage(p => p + 1)}
                      className="px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-300 disabled:opacity-40"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CATEGORÍAS */}
          {activeTab === 'categories' && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white">Gestión de Categorías</h2>
                  <p className="text-slate-400 text-sm">Organiza las temáticas de los wallpapers y sincroniza topics con Telegram</p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                  <button
                    onClick={() => setShowCatModal(true)}
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/20 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nueva Categoría</span>
                  </button>
                </div>
              </div>

              {/* Category Search & Creator Filter Toolbar */}
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={categorySearchQuery}
                    onChange={e => setCategorySearchQuery(e.target.value)}
                    placeholder="Buscar por nombre o descripción..."
                    className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
                  />
                  {categorySearchQuery && (
                    <button
                      onClick={() => setCategorySearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Superadmin: Creator Filter */}
                {admin?.rol === 'SUPERADMIN' && (
                  <div className="w-full sm:w-auto">
                    <select
                      value={categoryCreatorFilter}
                      onChange={e => setCategoryCreatorFilter(e.target.value)}
                      className="w-full sm:w-auto bg-slate-950/80 border border-indigo-500/40 text-indigo-300 text-xs rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
                    >
                      <option value="all">👤 Creadas por: Todos los Editores</option>
                      {adminUsersList.map(u => (
                        <option key={u.id || u.usuario} value={u.usuario}>
                          Creadas por: @{u.usuario} ({u.nombre || u.usuario})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {categories
                  .filter(cat => {
                    const matchesSearch = !categorySearchQuery.trim() ||
                      cat.nombre.toLowerCase().includes(categorySearchQuery.toLowerCase()) ||
                      (cat.descripcion && cat.descripcion.toLowerCase().includes(categorySearchQuery.toLowerCase()));
                    const matchesCreator = categoryCreatorFilter === 'all' ||
                      cat.creada_por === categoryCreatorFilter ||
                      (cat.creador_nombre && cat.creador_nombre.toLowerCase().includes(categoryCreatorFilter.toLowerCase()));
                    return matchesSearch && matchesCreator;
                  })
                  .map(cat => (
                  <div
                    key={cat.cod_categoria}
                    className="p-4 sm:p-5 bg-slate-900/60 border border-slate-800/80 rounded-2xl flex items-start justify-between gap-3 sm:gap-4 hover:border-slate-700 transition"
                  >
                    <div className="flex items-start gap-3 sm:gap-3.5 flex-1 min-w-0">
                      <div className="p-2.5 sm:p-3 bg-indigo-500/10 text-indigo-400 rounded-xl mt-0.5 shrink-0">
                        <FolderTree className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-base font-semibold text-white truncate">{cat.nombre}</h4>
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                          {cat.descripcion || 'Sin descripción detallada.'}
                        </p>
                        <div className="flex items-center gap-2 sm:gap-3 mt-3 text-xs text-slate-500 flex-wrap">
                          <span className="font-semibold text-slate-300">
                            {cat.total_wallpapers || 0} Fondos
                          </span>
                          <span>•</span>
                          <span className="text-emerald-400">{cat.free_wallpapers || 0} Free</span>
                          <span>•</span>
                          <span className="text-amber-400">{cat.premium_wallpapers || 0} Premium</span>
                        </div>

                        {/* Audit information: Who created this category */}
                        <div className="flex flex-wrap items-center gap-2 mt-2.5 pt-2.5 border-t border-slate-800/80 text-[11px] text-slate-400">
                          <span className="flex items-center gap-1.5 text-indigo-300 font-medium" title={cat.creador_nombre ? `Nombre completo: ${cat.creador_nombre}` : ''}>
                            <User className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                            <span>Creada por: <strong className="text-white">{cat.creador_nombre || `@${cat.creada_por || 'admin'}`}</strong></span>
                            <span className="text-[10px] text-slate-400">(@{cat.creada_por || 'admin'})</span>
                          </span>
                          <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-slate-800 text-indigo-300 font-semibold border border-indigo-500/25 shrink-0">
                            {cat.creador_rol || (cat.creada_por === 'admin' ? 'SUPERADMIN' : 'EDITOR')}
                          </span>
                          {cat.creado_en && (
                            <>
                              <span className="text-slate-600 hidden sm:inline">•</span>
                              <span className="text-slate-400 text-[10px] flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                                {cat.creado_en.split(' ')[0]}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 flex flex-col items-end gap-2.5">
                      {/* Action buttons: Edit & Delete for Superadmin */}
                      <div className="flex items-center gap-1.5">
                        {admin?.rol === 'SUPERADMIN' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenEditCategory(cat)}
                              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition"
                              title="Editar nombre y detalles de categoría (Sincroniza con Telegram)"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-indigo-400" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setCatToDelete(cat)}
                              className="p-1.5 bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 rounded-lg transition"
                              title="Eliminar categoría"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                            </button>
                          </>
                        ) : (
                          <span className="text-[10px] text-slate-500 font-medium px-2 py-0.5 bg-slate-800/50 rounded">
                            Solo Superadmin
                          </span>
                        )}
                      </div>

                      {cat.message_thread_id && cat.message_thread_id > 0 ? (
                        <span
                          className="px-2.5 py-1 bg-sky-500/10 border border-sky-500/30 text-sky-400 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 shadow-sm shadow-sky-500/10"
                          title={`Tema ID: ${cat.message_thread_id} en Telegram`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
                          <span>Topic #{cat.message_thread_id}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={catSyncingId === cat.cod_categoria}
                          onClick={() => handleSyncCategoryTelegram(cat.cod_categoria)}
                          className="px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 rounded-lg text-[11px] font-medium transition flex items-center gap-1.5 disabled:opacity-50"
                          title="Crear tema correspondiente en el supergrupo de Telegram"
                        >
                          {catSyncingId === cat.cod_categoria ? (
                            <RefreshCw className="w-3 h-3 animate-spin" />
                          ) : (
                            <Send className="w-3 h-3" />
                          )}
                          <span>{catSyncingId === cat.cod_categoria ? 'Creando tema...' : 'Vincular a Telegram'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: GESTIÓN DE CUENTAS & REGALOS PREMIUM */}
          {activeTab === 'accounts' && (
            <AccountsTab
              admin={admin}
              token={token}
              showToast={showToast}
              wallpapers={wallpapers}
              onNavigateTab={(tab) => setActiveTab(tab as any)}
            />
          )}

          {/* TAB: GESTIÓN DE ARCHIVOS .AVG (PLATAFORMA AVG WALLPAPERS) */}
          {activeTab === 'files' && (
            <AvgFilesTab
              token={token}
              onNavigateToConfig={() => setActiveTab('config')}
            />
          )}

          {/* TAB: MENSAJES Y CONVERSACIONES (WHATSAPP / MESSENGER STYLE) */}
          {activeTab === 'messages' && (
            <MessagesTab token={token} />
          )}

          {/* TAB 4: USUARIOS & CONTROL DE ACCESO (RBAC) */}
          {activeTab === 'users' && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white">Usuarios y Roles Administrativos</h2>
                  <p className="text-slate-400 text-sm">Control de acceso basado en roles (RBAC) y permisos de la plataforma</p>
                </div>
                {admin?.rol === 'SUPERADMIN' && (
                  <button
                    onClick={() => {
                      setNewAdminUser('');
                      setNewAdminPass('');
                      setNewAdminName('');
                      setNewAdminEmail('');
                      setNewAdminRole('EDITOR');
                      setUserError('');
                      setShowCreateUserModal(true);
                    }}
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-medium flex items-center gap-2 shadow-lg shadow-indigo-600/20 self-start sm:self-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Crear Nuevo Usuario</span>
                  </button>
                )}
              </div>

              {/* Administrative Accounts List */}
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-indigo-400" />
                    Equipo Administrativo Registrado ({adminUsersList.length || 1})
                  </h3>
                  <span className="text-xs text-slate-500">
                    Tu rol actual: <strong className="text-indigo-400">{admin?.rol}</strong>
                  </span>
                </div>

                <div className="space-y-3">
                  {(adminUsersList.length > 0 ? adminUsersList : [admin]).map((u: any) => {
                    const isSelf = u.id === admin?.id;
                    const roleColor =
                      u.rol === 'SUPERADMIN'
                        ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                        : u.rol === 'EDITOR'
                        ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                        : u.rol === 'MODERADOR'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';

                    return (
                      <div
                        key={u.id || u.usuario}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-slate-950/70 border border-slate-800/90 rounded-xl gap-3"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-10 h-10 rounded-xl bg-indigo-600/20 text-indigo-300 flex items-center justify-center font-bold text-sm border border-indigo-500/20">
                            {u.nombre?.[0] || u.usuario?.[0]?.toUpperCase() || 'U'}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-white">{u.nombre || u.usuario}</span>
                              <span className={`px-2 py-0.5 border text-[10px] font-bold rounded-md ${roleColor}`}>
                                {u.rol === 'SUPERADMIN' ? '👑 SUPERADMIN' : u.rol}
                              </span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 bg-slate-800 text-slate-400 text-[10px] font-medium rounded">
                                  (Tú)
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-slate-400">
                              @{u.usuario} • {u.email || 'Sin correo registrado'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 self-end sm:self-auto">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                              u.activo !== 0
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            }`}
                          >
                            {u.activo !== 0 ? 'Activo' : 'Suspendido'}
                          </span>

                          {admin?.rol === 'SUPERADMIN' && (
                            <div className="flex items-center gap-1.5 border-l border-slate-800 pl-3">
                              <button
                                type="button"
                                onClick={() => handleOpenEditUser(u)}
                                className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition"
                                title="Editar nombre, correo o rol"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-indigo-400" />
                              </button>

                              {!isSelf && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleAdminStatus(u.id, u.activo)}
                                    className={`p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg transition ${
                                      u.activo !== 0 ? 'text-amber-400' : 'text-emerald-400'
                                    }`}
                                    title={u.activo !== 0 ? 'Suspender usuario' : 'Activar usuario'}
                                  >
                                    <Zap className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAdminUser(u.id, u.usuario)}
                                    className="p-1.5 bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 rounded-lg transition"
                                    title="Eliminar usuario"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Roles & Permissions Breakdown (Matriz de Permisos) */}
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-purple-400" />
                    Matriz de Permisos por Rol en AVG WALLPAPERS
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Solo el <strong>SUPERADMIN</strong> tiene privilegios exclusivos para modificar la estructura del catálogo (nombres de categorías y temas de Telegram), configurar integraciones y gestionar usuarios.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-400 font-semibold uppercase tracking-wider">
                        <th className="pb-3 pr-4">Acción / Módulo</th>
                        <th className="pb-3 px-3 text-center text-purple-300">SUPERADMIN</th>
                        <th className="pb-3 px-3 text-center text-indigo-300">EDITOR</th>
                        <th className="pb-3 px-3 text-center text-amber-300">MODERADOR</th>
                        <th className="pb-3 px-3 text-center text-emerald-300">CONTENIDO</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                      <tr>
                        <td className="py-3 pr-4 font-medium text-white">
                          Renombrar Categorías & Sincronizar Temas Telegram
                          <span className="block text-[10px] text-slate-500 font-normal">
                            Actualiza el nombre de la categoría y renombra el tema en el supergrupo
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center text-emerald-400 font-bold">✓ Exclusivo</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-medium text-white">
                          Eliminar Categorías
                          <span className="block text-[10px] text-slate-500 font-normal">
                            Elimina categorías del catálogo y desvincula temas en Telegram
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center text-emerald-400 font-bold">✓ Exclusivo</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-medium text-white">
                          Configuración Telegram Bot & API Keys
                          <span className="block text-[10px] text-slate-500 font-normal">
                            Ajustar tokens, chat ID, parámetros globales y Google Gemini Key
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center text-emerald-400 font-bold">✓ Exclusivo</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-medium text-white">
                          Creación y Gestión de Usuarios Administradores
                          <span className="block text-[10px] text-slate-500 font-normal">
                            Crear cuentas, asignar roles (Editor, Moderador, etc.) y suspender accesos
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center text-emerald-400 font-bold">✓ Exclusivo</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-medium text-white">
                          Crear Nuevas Categorías
                          <span className="block text-[10px] text-slate-500 font-normal">
                            Registrar nuevas categorías confirmadas en Telegram
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center text-emerald-400">✓</td>
                        <td className="py-3 px-3 text-center text-emerald-400">✓</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-medium text-white">
                          Subir y Administrar Wallpapers
                          <span className="block text-[10px] text-slate-500 font-normal">
                            Subida individual o por lotes, tags y estados
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center text-emerald-400">✓</td>
                        <td className="py-3 px-3 text-center text-emerald-400">✓</td>
                        <td className="py-3 px-3 text-center text-emerald-400">✓</td>
                        <td className="py-3 px-3 text-center text-emerald-400">✓</td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-medium text-white">
                          Autocompletado con Gemini AI
                          <span className="block text-[10px] text-slate-500 font-normal">
                            Generar descripciones poéticas y tags automáticos
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center text-emerald-400">✓</td>
                        <td className="py-3 px-3 text-center text-emerald-400">✓</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                        <td className="py-3 px-3 text-center text-emerald-400">✓</td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 font-medium text-white">
                          Ver Métricas y Auditoría del Sistema
                          <span className="block text-[10px] text-slate-500 font-normal">
                            Estadísticas de descargas, vistas e historial de auditoría
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center text-emerald-400">✓</td>
                        <td className="py-3 px-3 text-center text-emerald-400">✓</td>
                        <td className="py-3 px-3 text-center text-emerald-400">✓</td>
                        <td className="py-3 px-3 text-center text-slate-600">✕</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: ESTADÍSTICAS */}
          {activeTab === 'stats' && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <BarChart3 className={`w-5 h-5 ${admin?.rol === 'SUPERADMIN' ? 'text-purple-400' : 'text-indigo-400'}`} />
                    {admin?.rol === 'SUPERADMIN' 
                      ? 'Métricas Globales y Auditoría del Sistema' 
                      : `Métricas Personales de Rendimiento (@${admin?.usuario})`}
                  </h2>
                  <p className="text-slate-400 text-sm">
                    {admin?.rol === 'SUPERADMIN'
                      ? 'Rendimiento general de la plataforma, actividad de todo el equipo y conversiones Flutter'
                      : 'Resumen individual de tus wallpapers subidos, alcance y registro de actividad'}
                  </p>
                </div>
                <span className={`px-3 py-1 text-xs font-semibold rounded-xl border self-start sm:self-auto ${
                  admin?.rol === 'SUPERADMIN'
                    ? 'bg-purple-500/10 text-purple-300 border-purple-500/30'
                    : 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
                }`}>
                  {admin?.rol === 'SUPERADMIN' ? '👑 Vista Superadmin (Global)' : `👤 Vista Personal (${admin?.rol})`}
                </span>
              </div>

              {/* Informative notice for non-superadmin users */}
              {admin?.rol !== 'SUPERADMIN' && (
                <div className="p-4 bg-indigo-950/30 border border-indigo-500/25 rounded-2xl flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-300 space-y-1">
                    <strong className="text-white block font-semibold">Privacidad de Métricas Activa</strong>
                    <p>
                      Como usuario con rol <span className="text-indigo-300 font-semibold">{admin?.rol}</span>, estás visualizando exclusivamente el rendimiento de tus propios fondos y tu historial de actividad. La información de otros editores y del superadministrador está reservada para garantizar la privacidad y organización del equipo.
                    </p>
                  </div>
                </div>
              )}

              {/* Performance indicators */}
              {admin?.rol === 'SUPERADMIN' ? (
                /* Superadmin Global KPIs */
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Catálogo</span>
                    <div className="mt-1.5 text-2xl font-bold text-white">
                      {stats?.totales?.wallpapers ?? 0}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {stats?.totales?.gratuitos ?? 0} gratis • {stats?.totales?.premium ?? 0} premium
                    </p>
                  </div>

                  <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Tasa de Conversión</span>
                    <div className="mt-1.5 text-2xl font-bold text-indigo-400">
                      {stats?.totales?.vistas && stats?.totales?.descargas
                        ? `${Math.round((stats.totales.descargas / stats.totales.vistas) * 100)}%`
                        : '0%'}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">{stats?.totales?.descargas ?? 0} descargas de {stats?.totales?.vistas ?? 0} vistas</p>
                  </div>

                  <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Cloud Telegram</span>
                    <div className="mt-1.5 text-2xl font-bold text-sky-400">
                      {stats?.totales?.almacenados_telegram ?? 0}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">Archivos sincronizados sin costo</p>
                  </div>

                  <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Compromiso (Favoritos)</span>
                    <div className="mt-1.5 text-2xl font-bold text-rose-400">
                      {stats?.totales?.favoritos ?? 0}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">Guardados en colección móvil</p>
                  </div>
                </div>
              ) : (
                /* Non-Superadmin (Editor) Individual KPIs */
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Tus Fondos Subidos</span>
                    <div className="mt-1.5 text-2xl font-bold text-white">
                      {stats?.totales?.wallpapers ?? stats?.usuarios_estadisticas?.[0]?.total_subidos ?? 0}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">Total acumulado personal</p>
                  </div>

                  <div className="bg-slate-900/60 border border-emerald-500/20 bg-emerald-950/10 rounded-2xl p-4">
                    <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">Subidos Hoy</span>
                    <div className="mt-1.5 text-2xl font-bold text-emerald-300">
                      {stats?.usuarios_estadisticas?.[0]?.subidos_hoy ?? 0}
                    </div>
                    <p className="text-[11px] text-emerald-500/70 mt-0.5">Cargados en el día actual</p>
                  </div>

                  <div className="bg-slate-900/60 border border-indigo-500/20 bg-indigo-950/10 rounded-2xl p-4">
                    <span className="text-[11px] font-semibold text-indigo-400 uppercase tracking-wider">Esta Semana</span>
                    <div className="mt-1.5 text-2xl font-bold text-indigo-300">
                      {stats?.usuarios_estadisticas?.[0]?.subidos_semana ?? 0}
                    </div>
                    <p className="text-[11px] text-indigo-500/70 mt-0.5">Últimos 7 días</p>
                  </div>

                  <div className="bg-slate-900/60 border border-purple-500/20 bg-purple-950/10 rounded-2xl p-4">
                    <span className="text-[11px] font-semibold text-purple-400 uppercase tracking-wider">Este Mes</span>
                    <div className="mt-1.5 text-2xl font-bold text-purple-300">
                      {stats?.usuarios_estadisticas?.[0]?.subidos_mes ?? 0}
                    </div>
                    <p className="text-[11px] text-purple-500/70 mt-0.5">Mes en curso</p>
                  </div>
                </div>
              )}

              {/* PER-USER UPLOAD PERFORMANCE SECTION */}
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-white text-sm flex items-center gap-2">
                      <Users className="w-4 h-4 text-indigo-400" />
                      {admin?.rol === 'SUPERADMIN' 
                        ? 'Rendimiento y Cargas de Fondos por Usuario Administrativo' 
                        : 'Tu Historial de Cargas Periódicas'}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {admin?.rol === 'SUPERADMIN'
                        ? 'Estadísticas comparativas de wallpapers subidos al día, a la semana, al mes y acumulado por cada usuario'
                        : 'Detalle de tu volumen de wallpapers cargados agrupados por período temporal'}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                        <th className="pb-3 pr-4">Usuario / Administrador</th>
                        <th className="pb-3 px-3 text-center">Rol</th>
                        <th className="pb-3 px-3 text-center text-emerald-400">Subidos Hoy</th>
                        <th className="pb-3 px-3 text-center text-indigo-400">Esta Semana</th>
                        <th className="pb-3 px-3 text-center text-purple-400">Este Mes</th>
                        <th className="pb-3 px-3 text-center text-white font-bold">Total Wallpapers</th>
                        <th className="pb-3 px-3 text-center">Vistas</th>
                        <th className="pb-3 px-3 text-center">Descargas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {stats?.usuarios_estadisticas && stats.usuarios_estadisticas.length > 0 ? (
                        stats.usuarios_estadisticas.map((u: any) => {
                          const isSelf = u.usuario === admin?.usuario;
                          const roleColor =
                            u.rol === 'SUPERADMIN'
                              ? 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                              : u.rol === 'EDITOR'
                              ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                              : u.rol === 'MODERADOR'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';

                          return (
                            <tr key={u.id || u.usuario} className={`hover:bg-slate-800/30 ${isSelf ? 'bg-indigo-950/20' : ''}`}>
                              <td className="py-3 pr-4">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-7 h-7 rounded-lg bg-indigo-600/20 text-indigo-300 flex items-center justify-center font-bold text-xs border border-indigo-500/20">
                                    {u.nombre?.[0] || u.usuario?.[0]?.toUpperCase() || 'U'}
                                  </div>
                                  <div>
                                    <div className="font-semibold text-white flex items-center gap-1.5">
                                      <span>{u.nombre || u.usuario}</span>
                                      {isSelf && (
                                        <span className="text-[10px] text-indigo-400 font-normal">(Tú)</span>
                                      )}
                                    </div>
                                    <span className="text-[11px] text-slate-500">@{u.usuario}</span>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-3 text-center">
                                <span className={`px-2 py-0.5 border text-[10px] font-bold rounded-md ${roleColor}`}>
                                  {u.rol}
                                </span>
                              </td>

                              <td className="py-3 px-3 text-center">
                                <span className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                                  Number(u.subidos_hoy) > 0 
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' 
                                    : 'text-slate-500'
                                }`}>
                                  {u.subidos_hoy ?? 0}
                                </span>
                              </td>

                              <td className="py-3 px-3 text-center">
                                <span className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                                  Number(u.subidos_semana) > 0 
                                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40' 
                                    : 'text-slate-500'
                                }`}>
                                  {u.subidos_semana ?? 0}
                                </span>
                              </td>

                              <td className="py-3 px-3 text-center">
                                <span className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                                  Number(u.subidos_mes) > 0 
                                    ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40' 
                                    : 'text-slate-500'
                                }`}>
                                  {u.subidos_mes ?? 0}
                                </span>
                              </td>

                              <td className="py-3 px-3 text-center font-bold text-white text-sm">
                                {u.total_subidos ?? 0}
                              </td>

                              <td className="py-3 px-3 text-center text-slate-400">
                                {u.total_vistas ?? 0}
                              </td>

                              <td className="py-3 px-3 text-center text-slate-400">
                                {u.total_descargas ?? 0}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={8} className="py-6 text-center text-slate-500">
                            No hay estadísticas de carga registradas todavía.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Audit logs table */}
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5">
                <h3 className="font-semibold text-white text-sm mb-4 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-indigo-400" />
                  {admin?.rol === 'SUPERADMIN' 
                    ? 'Registro de Auditoría Reciente (Sistema Global)' 
                    : `Historial de Actividad Reciente de @${admin?.usuario}`}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-500 uppercase tracking-wider text-[10px]">
                        <th className="pb-3">Acción</th>
                        <th className="pb-3">Usuario</th>
                        <th className="pb-3">IP Origen</th>
                        <th className="pb-3">Detalles</th>
                        <th className="pb-3">Fecha</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {stats?.auditoria_reciente && stats.auditoria_reciente.length > 0 ? (
                        stats.auditoria_reciente.map((log: any, i: number) => (
                          <tr key={i} className="hover:bg-slate-800/30">
                            <td className="py-2.5 font-medium text-white">{log.accion}</td>
                            <td className="py-2.5 text-slate-400">{log.usuario}</td>
                            <td className="py-2.5 font-mono text-[11px] text-slate-400">{log.ip}</td>
                            <td className="py-2.5 text-slate-300">{log.detalles}</td>
                            <td className="py-2.5 text-slate-500">{log.creado_en}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-slate-500">
                            No hay registros de auditoría disponibles.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: TELEGRAM BOT INTEGRATION */}
          {activeTab === 'telegram' && (
            <div className="space-y-6 max-w-4xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Send className="w-5 h-5 text-sky-400" />
                    Configuración Unificada de Telegram Bot API
                  </h2>
                  <p className="text-slate-400 text-sm">Almacenamiento en la nube de Telegram y distribución de fondos por temas (topics) para Flutter</p>
                </div>
                <span className={`px-3 py-1 text-xs font-semibold rounded-xl border self-start sm:self-auto ${
                  admin?.rol === 'SUPERADMIN'
                    ? 'bg-sky-500/10 text-sky-300 border-sky-500/30'
                    : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                }`}>
                  {admin?.rol === 'SUPERADMIN' ? '👑 Edición Habilitada' : '🔒 Solo Lectura'}
                </span>
              </div>

              {/* Restriction notice if not SUPERADMIN */}
              {admin?.rol !== 'SUPERADMIN' && (
                <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-200/90 space-y-1">
                    <strong className="text-white block font-semibold">Credenciales Protegidas por Seguridad</strong>
                    <p>
                      Solo el usuario con rol <span className="font-bold text-amber-300">SUPERADMIN</span> tiene autorización para consultar o modificar el Bot Token (@BotFather) y el Chat ID del Supergrupo. Puedes verificar el estado de conexión del bot a continuación.
                    </p>
                  </div>
                </div>
              )}

              {/* Status and Diagnostics Banner */}
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 space-y-6">
                <div className="flex items-center justify-between p-4 bg-slate-950/70 border border-slate-800 rounded-xl">
                  <div className="flex items-center gap-3.5">
                    <div className="p-3 bg-sky-500/10 text-sky-400 rounded-xl">
                      <Send className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-white">Estado de Conexión del Bot</h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {tgStatus?.botValid
                          ? `Bot validado: @${tgStatus?.botInfo?.username || 'bot'} (${tgStatus?.botInfo?.first_name || 'AVG Bot'})`
                          : tgStatus?.configured
                          ? 'Token configurado, verificando comunicación con Telegram...'
                          : 'Pendiente de ingresar Bot Token y Chat ID'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      tgStatus?.botValid
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {tgStatus?.botValid ? '● Conectado a Telegram' : '● Configuración Pendiente'}
                  </span>
                </div>

                {/* Form to View and Edit Telegram Credentials */}
                <form onSubmit={handleSaveTelegramConfig} className="space-y-4 pt-2">
                  <div className="border-t border-slate-800/80 pt-4">
                    <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                      <Key className="w-4 h-4 text-sky-400" />
                      Credenciales del Bot y Supergrupo
                    </h3>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-300">
                        Token del Bot (Telegram Bot Token)
                      </label>
                      {admin?.rol === 'SUPERADMIN' && (
                        <button
                          type="button"
                          onClick={() => setShowTgToken(!showTgToken)}
                          className="text-[11px] text-sky-400 hover:text-sky-300 flex items-center gap-1 font-medium"
                        >
                          {showTgToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{showTgToken ? 'Ocultar' : 'Ver Token'}</span>
                        </button>
                      )}
                    </div>
                    <input
                      type={admin?.rol === 'SUPERADMIN' && showTgToken ? 'text' : 'password'}
                      disabled={admin?.rol !== 'SUPERADMIN'}
                      value={admin?.rol === 'SUPERADMIN' ? tgBotToken : '••••••••••••••••••••••••••••••••'}
                      onChange={e => setTgBotToken(e.target.value)}
                      placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:border-sky-500 disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Obtenido de <strong className="text-slate-400">@BotFather</strong> al crear el bot con <code className="text-sky-300">/newbot</code>.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Chat ID del Supergrupo / Canal
                      </label>
                      <input
                        type="text"
                        disabled={admin?.rol !== 'SUPERADMIN'}
                        value={admin?.rol === 'SUPERADMIN' ? tgChatId : (tgChatId ? `${tgChatId.substring(0, 5)}...` : '')}
                        onChange={e => setTgChatId(e.target.value)}
                        placeholder="-1001234567890"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:border-sky-500 disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        ID numérico del supergrupo con temas habilitados (inicia con <code className="text-sky-300">-100...</code>).
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Modo de Almacenamiento
                      </label>
                      <select
                        disabled={admin?.rol !== 'SUPERADMIN'}
                        value={tgStorageMode}
                        onChange={e => setTgStorageMode(e.target.value as 'document' | 'photo')}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-sky-500 disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <option value="document">Documento (100% Calidad Original Sin Compresión)</option>
                        <option value="photo">Foto (Compresión estándar de Telegram)</option>
                      </select>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Recomendado: <strong>Documento</strong> para resoluciones 2K/4K sin pérdida.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-3">
                    {admin?.rol === 'SUPERADMIN' && (
                      <button
                        type="submit"
                        disabled={tgSaving}
                        className="px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-sky-600/20 transition disabled:opacity-50"
                      >
                        {tgSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        <span>Guardar Configuración de Telegram</span>
                      </button>
                    )}

                    {admin?.rol === 'SUPERADMIN' && (
                      <button
                        type="button"
                        disabled={testingTg}
                        onClick={handleTestTelegramPing}
                        className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700/80 rounded-xl text-xs font-medium flex items-center gap-2 transition disabled:opacity-50"
                      >
                        {testingTg ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        <span>Enviar Mensaje de Prueba</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={loadTelegramStatus}
                      className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition"
                    >
                      Validar con Telegram (getMe)
                    </button>
                  </div>
                </form>

                {/* Important Checklist Guide */}
                <div className="p-4 bg-sky-950/20 border border-sky-500/25 rounded-xl space-y-2 text-xs">
                  <h4 className="font-semibold text-sky-300 flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-sky-400" />
                    Requisitos para que las categorías creen Temas (Topics) en Telegram:
                  </h4>
                  <ul className="list-disc list-inside text-slate-300 space-y-1 pl-1">
                    <li>El grupo en Telegram debe ser un <strong>Supergrupo</strong> (no un grupo básico).</li>
                    <li>Debes ingresar a los Ajustes del Grupo y activar la opción <strong className="text-white">"Temas" (Topics / Forum)</strong>.</li>
                    <li>El bot debe estar agregado al grupo y promovido a <strong className="text-white">Administrador</strong> con permisos para <em>"Administrar Temas"</em> y <em>"Enviar Mensajes"</em>.</li>
                    <li>Una vez guardado tu Bot Token y Chat ID aquí, cada nueva categoría creará su propio tema automáticamente en Telegram.</li>
                  </ul>
                </div>
              </div>

              {/* CARD 2: SUPERGRUPO DE TELEGRAM PARA CUENTAS & REGALOS */}
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-950/70 border border-slate-800 rounded-xl">
                  <div className="flex items-center gap-3.5">
                    <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl">
                      <Gift className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                        <span>Supergrupo de Telegram para Cuentas & Premios</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono">
                          Temas / Topics (NETFLIX, SPOTIFY...)
                        </span>
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {tgAccountsStatus?.botValid
                          ? `Bot activo: @${tgAccountsStatus?.botInfo?.username || 'bot'} • Supergrupo: ${tgAccountsStatus?.chatInfo?.title || 'Conectado'} ${tgAccountsStatus?.isForum ? '(Foros Activos)' : ''}`
                          : tgAccountsStatus?.configured
                          ? 'Token configurado, verificando comunicación...'
                          : 'Pendiente de configurar Supergrupo para Cuentas'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 self-start sm:self-auto ${
                      tgAccountsStatus?.botValid
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {tgAccountsStatus?.botValid ? '● Conectado a Telegram' : '● Configuración Pendiente'}
                  </span>
                </div>

                <form onSubmit={handleSaveTelegramAccountsConfig} className="space-y-4 pt-2">
                  <div className="border-t border-slate-800/80 pt-4 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Key className="w-4 h-4 text-amber-400" />
                      Credenciales del Bot & Supergrupo de Cuentas
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('accounts')}
                      className="text-xs text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1 transition cursor-pointer"
                    >
                      <span>Ir al Gestor de Cuentas & Regalos</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-300">
                        Bot Token para Cuentas (@BotFather)
                      </label>
                      <div className="flex items-center gap-2">
                        {admin?.rol === 'SUPERADMIN' && (
                          <button
                            type="button"
                            onClick={() => setTgAccountsBotToken(tgBotToken)}
                            className="text-[11px] text-slate-400 hover:text-white underline cursor-pointer"
                          >
                            Usar mismo bot de Wallpapers
                          </button>
                        )}
                        {admin?.rol === 'SUPERADMIN' && (
                          <button
                            type="button"
                            onClick={() => setShowTgAccountsToken(!showTgAccountsToken)}
                            className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 font-medium cursor-pointer"
                          >
                            {showTgAccountsToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            <span>{showTgAccountsToken ? 'Ocultar' : 'Ver Token'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type={admin?.rol === 'SUPERADMIN' && showTgAccountsToken ? 'text' : 'password'}
                      disabled={admin?.rol !== 'SUPERADMIN'}
                      value={admin?.rol === 'SUPERADMIN' ? tgAccountsBotToken : '••••••••••••••••••••••••••••••••'}
                      onChange={e => setTgAccountsBotToken(e.target.value)}
                      placeholder="8960256842:AAGVduehr7ttvXm8IVtHSHVhcHcekaU-thM"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:border-amber-500 disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Chat ID del Supergrupo de Cuentas (con Temas habilitados)
                    </label>
                    <input
                      type="text"
                      disabled={admin?.rol !== 'SUPERADMIN'}
                      value={admin?.rol === 'SUPERADMIN' ? tgAccountsChatId : (tgAccountsChatId ? `${tgAccountsChatId.substring(0, 5)}...` : '')}
                      onChange={e => setTgAccountsChatId(e.target.value)}
                      placeholder="-1003884491239"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:border-amber-500 disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      ID del supergrupo donde se crearán los temas (<code className="text-amber-300 font-mono">NETFLIX</code>, <code className="text-amber-300 font-mono">SPOTIFY</code>) y se archivarán las cuentas registradas.
                    </p>
                  </div>

                  <div className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold text-white block">Sincronización Automática de Temas y Cuentas</span>
                      <span className="text-[11px] text-slate-400 block mt-0.5">
                        Al crear categorías de cuenta, el bot creará el tema automáticamente en Telegram y publicará las cuentas.
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        disabled={admin?.rol !== 'SUPERADMIN'}
                        checked={tgAccountsSyncActive}
                        onChange={e => setTgAccountsSyncActive(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    {admin?.rol === 'SUPERADMIN' && (
                      <button
                        type="submit"
                        disabled={tgAccountsSaving}
                        className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-amber-500/20 transition disabled:opacity-50 cursor-pointer"
                      >
                        {tgAccountsSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        <span>Guardar Configuración de Telegram para Cuentas</span>
                      </button>
                    )}

                    {admin?.rol === 'SUPERADMIN' && (
                      <button
                        type="button"
                        disabled={testingTgAccounts}
                        onClick={handleTestTelegramAccountsPing}
                        className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700/80 rounded-xl text-xs font-medium flex items-center gap-2 transition disabled:opacity-50 cursor-pointer"
                      >
                        {testingTgAccounts ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        <span>Enviar Mensaje de Prueba al Supergrupo de Cuentas</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setActiveTab('accounts')}
                      className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition cursor-pointer"
                    >
                      Abrir Pestaña de Cuentas & Regalos
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* TAB 7: CONFIGURACIÓN API & DOCUMENTACIÓN FLUTTER */}
          {activeTab === 'config' && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Settings className="w-5 h-5 text-indigo-400" />
                    Configuración del Sistema & Gemini AI
                  </h2>
                  <p className="text-slate-400 text-sm">Control de parámetros de la app Flutter, motor de Inteligencia Artificial y especificación API</p>
                </div>
                <span className={`px-3 py-1 text-xs font-semibold rounded-xl border self-start sm:self-auto ${
                  admin?.rol === 'SUPERADMIN'
                    ? 'bg-purple-500/10 text-purple-300 border-purple-500/30'
                    : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                }`}>
                  {admin?.rol === 'SUPERADMIN' ? '👑 Edición Habilitada' : '🔒 Solo Lectura'}
                </span>
              </div>

              {/* Restriction notice if not SUPERADMIN */}
              {admin?.rol !== 'SUPERADMIN' && (
                <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start gap-3">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-200/90 space-y-1">
                    <strong className="text-white block font-semibold">Parámetros Críticos Reservados</strong>
                    <p>
                      Solo el usuario con rol <span className="font-bold text-amber-300">SUPERADMIN</span> tiene permisos para modificar la clave de Gemini AI y las configuraciones globales de la app.
                    </p>
                  </div>
                </div>
              )}

              {/* Form for System Parameters & Gemini AI */}
              <form onSubmit={handleSaveSystemConfig} className="space-y-6">
                {/* CARD 1: Parámetros Globales */}
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 space-y-4">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-indigo-400" />
                    Parámetros de la Aplicación Móvil
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Nombre de la Aplicación
                      </label>
                      <input
                        type="text"
                        disabled={admin?.rol !== 'SUPERADMIN'}
                        value={appName}
                        onChange={e => setAppName(e.target.value)}
                        placeholder="AVG WALLPAPERS"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Versión Mínima Requerida (Flutter)
                      </label>
                      <input
                        type="text"
                        disabled={admin?.rol !== 'SUPERADMIN'}
                        value={minAppVersion}
                        onChange={e => setMinAppVersion(e.target.value)}
                        placeholder="1.0.0"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500 font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <label className={`flex items-center gap-2.5 p-3 bg-slate-950 border border-slate-800 rounded-xl ${admin?.rol === 'SUPERADMIN' ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}>
                    <input
                      type="checkbox"
                      disabled={admin?.rol !== 'SUPERADMIN'}
                      checked={adsEnabled}
                      onChange={e => setAdsEnabled(e.target.checked)}
                      className="rounded border-slate-700 text-indigo-600 focus:ring-0"
                    />
                    <div>
                      <span className="text-xs font-semibold text-slate-200 block">Anuncios Recompensados Activos</span>
                      <span className="text-[10px] text-slate-500">Exigir anuncio antes de desbloquear wallpapers premium en Flutter</span>
                    </div>
                  </label>
                </div>

                {/* CARD 2: Dedicated Google Gemini AI Engine */}
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-violet-400" />
                      Motor de Inteligencia Artificial (Google Gemini)
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-violet-500/10 text-violet-300 border border-violet-500/20 self-start sm:self-auto">
                      gemini-2.5-flash
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-300">
                        Google Gemini API Key
                      </label>
                      {admin?.rol === 'SUPERADMIN' && (
                        <button
                          type="button"
                          onClick={() => setShowGeminiKey(!showGeminiKey)}
                          className="text-[11px] text-violet-400 hover:text-violet-300 flex items-center gap-1 font-medium"
                        >
                          {showGeminiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{showGeminiKey ? 'Ocultar' : 'Ver Clave'}</span>
                        </button>
                      )}
                    </div>
                    <input
                      type={admin?.rol === 'SUPERADMIN' && showGeminiKey ? 'text' : 'password'}
                      disabled={admin?.rol !== 'SUPERADMIN'}
                      value={admin?.rol === 'SUPERADMIN' ? geminiApiKey : '••••••••••••••••••••••••••••••••'}
                      onChange={e => setGeminiApiKey(e.target.value)}
                      placeholder="AIzaSy..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono outline-none focus:border-violet-500 disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Utilizada por los editores y administradores para autocompletar descripciones poéticas, títulos llamativos y etiquetas contextuales en segundos.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      disabled={testingGemini}
                      onClick={handleTestGeminiKey}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-violet-300 border border-slate-700/80 rounded-xl text-xs font-medium flex items-center gap-2 transition disabled:opacity-50"
                    >
                      {testingGemini ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      <span>Probar Conexión con Gemini AI</span>
                    </button>
                  </div>
                </div>

                {/* CARD 3: Archivos AVG & Aprovisionamiento Bot Telegram */}
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                      <FileCode className="w-4 h-4 text-indigo-400" />
                      Motor Nativo de Archivos .AVG & Generador 24h
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 self-start sm:self-auto">
                      Java Properties XML UTF-8
                    </span>
                  </div>

                  <p className="text-xs text-slate-400">
                    Generación directa e independiente sin dependencia de microservicios externos de Python. El sistema soporta 9 protocolos (SSH Direct, Proxy, SSL, SlowDNS, UDP/Hysteria, V2Ray/Xray 26.x, BHTTP, HCR) y aplica vigencia exacta de 24 horas por Device UUID.
                  </p>

                  <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Endpoint Público de Generación:</span>
                      <code className="text-emerald-400 font-mono text-[11px]">POST /api/archivos-avg/generar</code>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Webhook Confirmación Bot Telegram:</span>
                      <code className="text-sky-400 font-mono text-[11px]">POST /api/bot/cuentas/confirmacion</code>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Vigencia Dinámica de Archivos:</span>
                      <span className="text-amber-300 font-bold">24 Horas Exactas (file.validade)</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('files')}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Ir a Gestión de Archivos .AVG</span>
                    </button>
                  </div>
                </div>

                {admin?.rol === 'SUPERADMIN' && (
                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={configSaving}
                      className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/20 transition disabled:opacity-50"
                    >
                      {configSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>Guardar Parámetros, Gemini y Dark Tunnel</span>
                    </button>
                  </div>
                )}
              </form>

              {/* Flutter Endpoints Reference */}
              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 space-y-4">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-indigo-400" />
                  Endpoints Públicos para la App Flutter ("AVG WALLPAPERS")
                </h3>

                <div className="space-y-2 text-xs font-mono">
                  <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                    <span className="text-emerald-400 font-bold">GET /api/wallpapers?page=1&limit=20&category=Cyberpunk</span>
                    <span className="text-slate-400 font-sans">Catálogo paginado con filtros</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                    <span className="text-emerald-400 font-bold">GET /api/wallpapers/:id/image</span>
                    <span className="text-slate-400 font-sans">Streaming seguro de imagen desde Telegram</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                    <span className="text-emerald-400 font-bold">GET /api/wallpapers/categories</span>
                    <span className="text-slate-400 font-sans">Listado de categorías y conteos</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                    <span className="text-emerald-400 font-bold">GET /api/wallpapers/recommendations</span>
                    <span className="text-slate-400 font-sans">Sugerencias según actividad del usuario</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                    <span className="text-indigo-400 font-bold">POST /api/wallpapers/:id/download</span>
                    <span className="text-slate-400 font-sans">Registrar descarga tras anuncio</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                    <span className="text-indigo-400 font-bold">POST /api/wallpapers/:id/favorite</span>
                    <span className="text-slate-400 font-sans">Añadir a favoritos del dispositivo</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-xl border border-indigo-500/30 flex items-center justify-between">
                    <span className="text-purple-400 font-bold">POST/GET /api/wallpapers/:id/obtener-archivo</span>
                    <span className="text-slate-400 font-sans">Generar archivo .dark cifrado con duración por horas</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-xl border border-indigo-500/30 flex items-center justify-between">
                    <span className="text-purple-400 font-bold">GET /api/wallpapers/operadores</span>
                    <span className="text-slate-400 font-sans">Catálogo de operadores móviles para Flutter</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-xl border border-indigo-500/30 flex items-center justify-between">
                    <span className="text-purple-400 font-bold">POST /api/archivos/obtener</span>
                    <span className="text-slate-400 font-sans">Alias directo para Flutter (body: wallpaper_id, operador_id)</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 8: PERFIL ADMIN */}
          {activeTab === 'profile' && (
            <div className="space-y-6 max-w-xl mx-auto">
              <div>
                <h2 className="text-xl font-bold text-white">Perfil Administrativo</h2>
                <p className="text-slate-400 text-sm">Gestiona tus credenciales de acceso seguro</p>
              </div>

              <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6">
                <form onSubmit={handleChangePassword} className="space-y-4">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-2">
                    <Lock className="w-4 h-4 text-indigo-400" />
                    Cambiar Contraseña Administrativa
                  </h3>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Contraseña Actual</label>
                    <input
                      type="password"
                      required
                      value={currPass}
                      onChange={e => setCurrPass(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nueva Contraseña (Mínimo 8 caracteres)</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPass}
                      onChange={e => setNewPass(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Confirmar Nueva Contraseña</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPass}
                      onChange={e => setConfirmPass(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={passLoading}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold transition mt-2 disabled:opacity-50"
                  >
                    {passLoading ? 'Actualizando...' : 'Actualizar Contraseña'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 9: SIMULADOR FLUTTER */}
          {activeTab === 'simulator' && (
            <div className="max-w-6xl mx-auto space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white">Simulador Móvil Flutter</h2>
                  <p className="text-slate-400 text-sm">Visualiza la experiencia exacta que tendrá el usuario de la app Flutter</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={loadSimulatorCatalog}
                    className="px-3 py-1.5 bg-slate-800 text-slate-200 rounded-lg text-xs font-medium flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Recargar Catálogo
                  </button>
                </div>
              </div>

              {/* Interactive Phone Frame & Catalog */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Phone Simulator Frame */}
                <div className="lg:col-span-5 flex justify-center w-full">
                  <div className="max-w-[320px] w-full h-[630px] sm:h-[650px] bg-black border-4 border-slate-700 rounded-[44px] shadow-2xl relative overflow-hidden flex flex-col p-2.5">
                    {/* Speaker & camera notch */}
                    <div className="absolute top-3 left-1/2 -translate-x-1/2 w-28 h-5 bg-black rounded-full z-30 flex items-center justify-center">
                      <div className="w-2.5 h-2.5 rounded-full bg-slate-900 border border-slate-800" />
                    </div>

                    {/* Phone Screen Canvas */}
                    <div className="flex-1 bg-slate-950 rounded-[34px] overflow-hidden relative flex flex-col pt-6">
                      {/* Status bar */}
                      <div className="px-5 py-1 flex items-center justify-between text-[11px] font-semibold text-white/90 z-20">
                        <span>12:45</span>
                        <div className="flex items-center gap-1.5">
                          <Wifi className="w-3 h-3" />
                          <BatteryCharging className="w-3 h-3 text-emerald-400" />
                        </div>
                      </div>

                      {/* Phone App Content */}
                      <div className="flex-1 flex flex-col overflow-y-auto px-4 pb-4">
                        {/* App header */}
                        <div className="py-2 flex items-center justify-between">
                          <span className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
                            <AvgLogo className="w-4 h-4 shrink-0" /> AVG
                          </span>
                          <span className="text-[10px] text-slate-400">Flutter Client</span>
                        </div>

                        {/* Category filter pills */}
                        <div className="flex gap-1.5 overflow-x-auto py-2 no-scrollbar">
                          <button
                            onClick={() => setSimCategory('all')}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                              simCategory === 'all' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400'
                            }`}
                          >
                            Todos
                          </button>
                          {categories.map(c => (
                            <button
                              key={c.cod_categoria}
                              onClick={() => setSimCategory(c.nombre)}
                              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                                simCategory === c.nombre ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400'
                              }`}
                            >
                              {c.nombre}
                            </button>
                          ))}
                        </div>

                        {/* Type Toggle (Free vs Premium) */}
                        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900 rounded-xl my-2 text-[10px]">
                          <button
                            onClick={() => setSimFilterType('all')}
                            className={`py-1 rounded-lg font-medium ${simFilterType === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
                          >
                            Todos
                          </button>
                          <button
                            onClick={() => setSimFilterType('free')}
                            className={`py-1 rounded-lg font-medium ${simFilterType === 'free' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
                          >
                            Gratis
                          </button>
                          <button
                            onClick={() => setSimFilterType('premium')}
                            className={`py-1 rounded-lg font-medium ${simFilterType === 'premium' ? 'bg-amber-600 text-white' : 'text-slate-400'}`}
                          >
                            Premium
                          </button>
                        </div>

                        {/* Wallpapers inside phone */}
                        <div className="grid grid-cols-2 gap-2 mt-2">
                          {simWallpapers.slice(0, 10).map((w: any) => (
                            <div
                              key={w.id}
                              onClick={() => handleSimSelectWallpaper(w)}
                              className="aspect-[9/15] rounded-xl overflow-hidden relative cursor-pointer group bg-slate-900 border border-slate-800"
                            >
                              <img src={getWallpaperImageUrl(w)} alt={w.nombre} className="w-full h-full object-cover" />
                              <div className="absolute top-1.5 left-1.5 flex flex-col gap-0.5">
                                {w.es_premium ? (
                                  <>
                                    <span className="px-1 py-0.5 text-[8px] font-bold rounded bg-amber-500 text-black flex items-center gap-0.5">
                                      <Lock className="w-2 h-2" /> PRO
                                    </span>
                                    <span className="px-1 py-0.5 text-[7px] font-bold rounded bg-gradient-to-r from-rose-500 to-amber-500 text-white flex items-center gap-0.5 shadow-md">
                                      <Gift className="w-2 h-2" /> REGALO
                                    </span>
                                  </>
                                ) : (
                                  <span className="px-1 py-0.5 text-[8px] font-bold rounded bg-emerald-500 text-black">FREE</span>
                                )}
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSimFavoriteToggle(w.id);
                                }}
                                className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/40 text-white"
                              >
                                <Heart className={`w-3 h-3 ${simFavorites.includes(w.id) ? 'fill-rose-500 text-rose-500' : ''}`} />
                              </button>
                              <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/80 to-transparent">
                                <p className="text-[10px] font-semibold text-white truncate">{w.nombre}</p>
                                <div className="flex items-center gap-2 text-[8px] text-slate-300">
                                  <span className="flex items-center gap-0.5 text-sky-300"><Eye className="w-2.5 h-2.5" />{w.vistas ?? 0}</span>
                                  <span className="flex items-center gap-0.5 text-emerald-300"><Download className="w-2.5 h-2.5" />{w.descargas ?? 0}</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Modal overlay inside phone if a wallpaper is clicked */}
                      {simActiveWallpaper && (
                        <div className="absolute inset-0 bg-slate-950 z-30 flex flex-col">
                          <img src={getWallpaperImageUrl(simActiveWallpaper)} alt="" className="w-full h-full object-cover absolute inset-0" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/50 p-4 flex flex-col justify-between">
                            <button
                              onClick={() => setSimActiveWallpaper(null)}
                              className="w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center self-start"
                            >
                              <X className="w-4 h-4" />
                            </button>

                            <div className="space-y-3">
                              <div>
                                <span className="text-[10px] uppercase font-bold text-indigo-400">{simActiveWallpaper.categoria}</span>
                                <h4 className="text-base font-bold text-white">{simActiveWallpaper.nombre}</h4>
                                <div className="flex items-center gap-2.5 my-1.5 text-[10px]">
                                  <span className="flex items-center gap-1 text-sky-400 bg-black/50 px-2 py-0.5 rounded">
                                    <Eye className="w-3 h-3" /> {simActiveWallpaper.vistas ?? 0} vistas
                                  </span>
                                  <span className="flex items-center gap-1 text-emerald-400 bg-black/50 px-2 py-0.5 rounded">
                                    <Download className="w-3 h-3" /> {simActiveWallpaper.descargas ?? 0} descargas
                                  </span>
                                  <span className="flex items-center gap-1 text-rose-400 bg-black/50 px-2 py-0.5 rounded">
                                    <Heart className="w-3 h-3" /> {simActiveWallpaper.favoritos ?? 0} favs
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-300 mt-1 line-clamp-2">{simActiveWallpaper.descripcion}</p>
                              </div>

                              {simActiveWallpaper.es_premium && (
                                <div className="p-2 bg-gradient-to-r from-amber-500/20 via-rose-500/20 to-purple-500/20 border border-amber-500/40 rounded-xl flex items-center gap-2">
                                  <span className="p-1.5 bg-amber-500/20 text-amber-300 rounded-lg shrink-0">
                                    <Gift className="w-3.5 h-3.5" />
                                  </span>
                                  <div className="text-[10px]">
                                    <span className="font-bold text-amber-300 block">¡Incluye Regalo de Cuenta!</span>
                                    <span className="text-slate-300 block text-[9px]">Recibirás tu cuenta de premio al desbloquearlo.</span>
                                  </div>
                                </div>
                              )}

                              <button
                                disabled={simAdWatching}
                                onClick={() => handleSimDownload(simActiveWallpaper)}
                                className={`w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition ${
                                  simActiveWallpaper.es_premium && !simUnlocked.includes(simActiveWallpaper.id)
                                    ? 'bg-amber-500 hover:bg-amber-400 text-black'
                                    : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                                }`}
                              >
                                {simAdWatching ? (
                                  <span>Simulando Anuncio Recompensado...</span>
                                ) : simActiveWallpaper.es_premium && !simUnlocked.includes(simActiveWallpaper.id) ? (
                                  <>
                                    <Lock className="w-3.5 h-3.5" />
                                    <span>Ver Anuncio para Descargar</span>
                                  </>
                                ) : (
                                  <>
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Descargar Wallpaper HD</span>
                                  </>
                                )}
                              </button>

                              {simActiveWallpaper.es_premium && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSimClaimEmail('');
                                    setSimClaimSuccess(null);
                                    setSimClaimModal(true);
                                  }}
                                  className="w-full py-2 bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 transition cursor-pointer"
                                >
                                  <Gift className="w-3.5 h-3.5" />
                                  <span>🎁 Reclamar Cuenta de Regalo</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* In-Phone Simulator Claim Dialog */}
                      {simClaimModal && simActiveWallpaper && (
                        <div className="absolute inset-0 bg-black/85 backdrop-blur-sm z-40 flex items-center justify-center p-3">
                          <div className="w-full bg-slate-900 border border-amber-500/40 rounded-2xl p-3.5 space-y-2.5 text-xs shadow-2xl">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-amber-300 flex items-center gap-1.5 text-xs">
                                <Gift className="w-4 h-4 text-amber-400" />
                                <span>¡Reclamar Regalo Especial!</span>
                              </span>
                              <button
                                onClick={() => setSimClaimModal(false)}
                                className="text-slate-400 hover:text-white"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <p className="text-[10px] text-slate-300 leading-snug">
                              Ingresa tu correo para recibir las credenciales de tu cuenta de obsequio por desbloquear este fondo.
                            </p>

                            {!simClaimSuccess ? (
                              <form onSubmit={handleSimClaimGift} className="space-y-2">
                                <input
                                  type="email"
                                  required
                                  placeholder="tu_correo@gmail.com"
                                  value={simClaimEmail}
                                  onChange={e => setSimClaimEmail(e.target.value)}
                                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-amber-400"
                                />

                                <div className="flex items-center gap-1.5 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setSimClaimModal(false)}
                                    className="flex-1 py-1.5 bg-slate-800 text-slate-300 rounded-lg text-[10px] font-medium"
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    type="submit"
                                    disabled={simClaimLoading || !simClaimEmail.trim()}
                                    className="flex-1 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-[10px] flex items-center justify-center gap-1 disabled:opacity-50"
                                  >
                                    {simClaimLoading ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                                    <span>Enviar Cuenta</span>
                                  </button>
                                </div>
                              </form>
                            ) : (
                              <div className="p-2.5 bg-emerald-950/40 border border-emerald-500/30 rounded-xl space-y-1.5 text-[11px] text-emerald-200">
                                <span className="font-bold block text-emerald-400 flex items-center gap-1">
                                  <Check className="w-3.5 h-3.5" />
                                  ¡Cuenta enviada con éxito!
                                </span>
                                <p className="text-[10px] text-slate-300">
                                  Revisa tu correo o revisa la simulación en la pestaña "Cuentas & Regalos".
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setSimClaimModal(false)}
                                  className="w-full py-1 bg-emerald-600 text-white rounded-lg text-[10px] font-bold mt-1"
                                >
                                  Cerrar
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* API Request Inspector */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
                      <Code2 className="w-4 h-4 text-indigo-400" />
                      Inspector de Petición HTTP (Flutter Client Request)
                    </h3>
                    <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 font-mono text-xs text-indigo-300">
                      <code>GET /api/wallpapers?limit=30{simCategory !== 'all' ? `&category=${simCategory}` : ''}</code>
                    </div>

                    <div className="mt-4">
                      <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-2">
                        Respuesta JSON Estructurada:
                      </span>
                      <pre className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-[11px] font-mono text-slate-300 max-h-64 overflow-y-auto">
                        {JSON.stringify(
                          {
                            codigo: 0,
                            mensaje: 'Wallpapers recuperados correctamente.',
                            data: {
                              items: simWallpapers.slice(0, 2),
                              total: simWallpapers.length
                            }
                          },
                          null,
                          2
                        )}
                      </pre>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Thumb Access) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-slate-900/95 border-t border-slate-800 backdrop-blur-md z-30 flex items-center justify-around px-2 py-1.5 shadow-2xl">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-lg text-[10px] font-medium transition ${
            activeTab === 'dashboard' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>Dashboard</span>
        </button>

        <button
          onClick={() => setActiveTab('wallpapers')}
          className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-lg text-[10px] font-medium transition ${
            activeTab === 'wallpapers' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          <span>Fondos</span>
        </button>

        <button
          onClick={() => setActiveTab('categories')}
          className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-lg text-[10px] font-medium transition ${
            activeTab === 'categories' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <FolderTree className="w-4 h-4" />
          <span>Categorías</span>
        </button>

        <button
          onClick={() => setActiveTab('simulator')}
          className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-lg text-[10px] font-medium transition ${
            activeTab === 'simulator' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>Flutter</span>
        </button>

        <button
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center gap-0.5 py-1 px-3 rounded-lg text-[10px] font-medium text-slate-400 hover:text-slate-200 transition"
        >
          <Menu className="w-4 h-4" />
          <span>Más</span>
        </button>
      </nav>

      {/* WALLPAPER DETAIL & AUDIT MODAL (FOR SUPERADMIN & REVIEWS) */}
      {selectedWallpaperDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh] transition-all duration-200">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
              <div className="flex items-center gap-2.5 truncate">
                <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl shrink-0">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div className="truncate">
                  <h3 className="font-bold text-white text-base truncate">{selectedWallpaperDetail.nombre}</h3>
                  <p className="text-xs text-slate-400 truncate">Detalles técnicos y auditoría de subida</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedWallpaperDetail(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
                {/* Left Column: Image preview */}
                <div className="sm:col-span-5 flex flex-col items-center">
                  <div className="w-full max-w-[220px] aspect-[9/15] rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shadow-xl relative group">
                    <img
                      src={getWallpaperImageUrl(selectedWallpaperDetail)}
                      alt={selectedWallpaperDetail.nombre}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2 left-2 flex flex-col gap-1">
                      {selectedWallpaperDetail.es_premium ? (
                        <span className="px-2 py-0.5 text-[9px] font-bold rounded-md bg-amber-500 text-black flex items-center gap-1 shadow">
                          <Lock className="w-2.5 h-2.5" /> PREMIUM
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[9px] font-bold rounded-md bg-emerald-500 text-black shadow">
                          FREE
                        </span>
                      )}
                      {!selectedWallpaperDetail.activo && (
                        <span className="px-2 py-0.5 text-[9px] font-bold rounded-md bg-rose-500 text-white shadow">
                          INACTIVO
                        </span>
                      )}
                    </div>
                  </div>

                  <a
                    href={getWallpaperImageUrl(selectedWallpaperDetail)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Abrir imagen original
                  </a>
                </div>

                {/* Right Column: Complete Metadata & Creator Audit */}
                <div className="sm:col-span-7 space-y-3.5 text-xs">
                  {/* AUDIT / CREATOR CARD - High Priority for Super Admin */}
                  <div className="p-4 bg-indigo-950/40 border border-indigo-500/40 rounded-2xl space-y-2.5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-indigo-300 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-indigo-400" />
                        Auditoría de Subida
                      </span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        (selectedWallpaperDetail.creador_rol === 'SUPERADMIN' || selectedWallpaperDetail.creado_por === 'admin')
                          ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      }`}>
                        {selectedWallpaperDetail.creador_rol || (selectedWallpaperDetail.creado_por === 'admin' ? 'SUPERADMIN' : 'EDITOR')}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-1 text-slate-300">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Subido por (Nombre):</span>
                        <span className="font-semibold text-white block truncate">
                          {selectedWallpaperDetail.creador_nombre || selectedWallpaperDetail.creado_por || 'Super Administrador AVG'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Usuario / Handle:</span>
                        <span className="font-mono text-indigo-300 font-semibold block truncate">
                          @{selectedWallpaperDetail.creado_por || 'admin'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Fecha y Hora de Subida:</span>
                        <span className="text-slate-200 block truncate">
                          {selectedWallpaperDetail.creado_en || 'Registro inicial del sistema'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Autor Artístico:</span>
                        <span className="text-slate-200 font-medium block truncate">
                          {selectedWallpaperDetail.autor || 'AVG Studios'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* REWARD ACCOUNT BOX (PREMIO FLUTTER) */}
                  {(selectedWallpaperDetail.cuenta_correo || selectedWallpaperDetail.es_premium === 1) && (
                    <div className="p-3.5 bg-gradient-to-br from-amber-500/10 via-rose-500/5 to-purple-500/10 border border-amber-500/30 rounded-2xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-amber-400 flex items-center gap-1.5">
                          <Gift className="w-3.5 h-3.5" />
                          Cuenta de Regalo Asociada (Premio Flutter)
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          selectedWallpaperDetail.cuenta_estado === 'ENTREGADA'
                            ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        }`}>
                          {selectedWallpaperDetail.cuenta_estado || 'DISPONIBLE'}
                        </span>
                      </div>

                      {selectedWallpaperDetail.cuenta_correo ? (
                        <div className="p-2.5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-1.5 text-xs font-mono">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-400 font-sans">Servicio:</span>
                            <span className="font-bold text-amber-300 font-sans">{selectedWallpaperDetail.cuenta_categoria || 'Cuenta Premium'}</span>
                          </div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-400 font-sans">Correo:</span>
                            <span className="text-white select-all">{selectedWallpaperDetail.cuenta_correo}</span>
                          </div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-400 font-sans">Contraseña:</span>
                            <span className="text-amber-400 font-bold select-all">{selectedWallpaperDetail.cuenta_password}</span>
                          </div>
                          {selectedWallpaperDetail.cuenta_pin && (
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-400 font-sans">PIN Opcional:</span>
                              <span className="text-sky-400 font-bold">{selectedWallpaperDetail.cuenta_pin}</span>
                            </div>
                          )}
                          {selectedWallpaperDetail.cuenta_limite_entregas !== undefined && (
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-400 font-sans">Límite de asignaciones:</span>
                              <span className="text-indigo-400 font-semibold font-sans">
                                {selectedWallpaperDetail.cuenta_total_entregas || 0} / {selectedWallpaperDetail.cuenta_limite_entregas} entregas
                              </span>
                            </div>
                          )}
                          {selectedWallpaperDetail.cuenta_notas && (
                            <div className="pt-1.5 border-t border-slate-800 text-[11px] text-slate-300 italic font-sans flex items-start gap-1">
                              <FileText className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" />
                              <span>Nota: "{selectedWallpaperDetail.cuenta_notas}"</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400">
                          Este fondo es Premium. Cuando el usuario lo desbloquee en Flutter, se asignará una cuenta disponible del inventario de premios automáticamente.
                        </p>
                      )}
                    </div>
                  )}

                  {/* General Specs */}
                  <div className="p-3.5 bg-slate-950/60 border border-slate-800/80 rounded-2xl space-y-2">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                      Propiedades del Wallpaper
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-slate-300">
                      <div>
                        <span className="text-[10px] text-slate-500 block">Categoría:</span>
                        <span className="font-medium text-white">{selectedWallpaperDetail.categoria}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Resolución:</span>
                        <span className="font-mono text-slate-200">{selectedWallpaperDetail.resolucion || '1080x1920'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Orientación:</span>
                        <span className="capitalize text-slate-200">{selectedWallpaperDetail.orientacion || 'portrait'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Estado:</span>
                        <span className={selectedWallpaperDetail.activo ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                          {selectedWallpaperDetail.activo ? 'Activo (Público)' : 'Inactivo (Oculto)'}
                        </span>
                      </div>
                    </div>
                    {selectedWallpaperDetail.tags && (
                      <div className="pt-2 border-t border-slate-800/60">
                        <span className="text-[10px] text-slate-500 block mb-1">Tags:</span>
                        <div className="flex flex-wrap gap-1">
                          {selectedWallpaperDetail.tags.split(',').map((t, idx) => (
                            <span key={idx} className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                              #{t.trim()}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Real-time stats */}
                  <div className="p-3.5 bg-slate-950/60 border border-slate-800/80 rounded-2xl">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-2">
                      Rendimiento en Dispositivos Flutter
                    </span>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2 bg-slate-900 rounded-xl border border-slate-800">
                        <Eye className="w-3.5 h-3.5 text-sky-400 mx-auto mb-1" />
                        <span className="text-base font-bold text-white block">{selectedWallpaperDetail.vistas ?? 0}</span>
                        <span className="text-[10px] text-slate-400">Vistas</span>
                      </div>
                      <div className="p-2 bg-slate-900 rounded-xl border border-slate-800">
                        <Download className="w-3.5 h-3.5 text-emerald-400 mx-auto mb-1" />
                        <span className="text-base font-bold text-white block">{selectedWallpaperDetail.descargas ?? 0}</span>
                        <span className="text-[10px] text-slate-400">Descargas</span>
                      </div>
                      <div className="p-2 bg-slate-900 rounded-xl border border-slate-800">
                        <Heart className="w-3.5 h-3.5 text-rose-400 mx-auto mb-1" />
                        <span className="text-base font-bold text-white block">{selectedWallpaperDetail.favoritos ?? 0}</span>
                        <span className="text-[10px] text-slate-400">Favoritos</span>
                      </div>
                    </div>
                  </div>

                  {/* Telegram Storage Proof */}
                  {selectedWallpaperDetail.telegram_file_id && (
                    <div className="p-3 bg-sky-950/20 border border-sky-500/20 rounded-2xl text-[11px] text-sky-300 space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-sky-200">
                        <Send className="w-3.5 h-3.5 text-sky-400" />
                        Telegram Cloud Storage File ID:
                      </div>
                      <p className="font-mono text-[10px] text-slate-400 break-all select-all">
                        {selectedWallpaperDetail.telegram_file_id}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer with Actions */}
            <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    await handleToggleWallpaperStatus(selectedWallpaperDetail);
                    setSelectedWallpaperDetail(prev => prev ? { ...prev, activo: prev.activo ? 0 : 1 } : null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                    selectedWallpaperDetail.activo
                      ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/40'
                  }`}
                >
                  {selectedWallpaperDetail.activo ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  <span>{selectedWallpaperDetail.activo ? 'Desactivar Fondo' : 'Activar Fondo'}</span>
                </button>

                <button
                  onClick={() => {
                    openEditWallpaperModal(selectedWallpaperDetail);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30 border border-indigo-500/40 transition cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Editar Datos y Categoría</span>
                </button>

                {isSuperAdmin ? (
                  <button
                    onClick={() => {
                      requestDeleteWallpaper(selectedWallpaperDetail);
                    }}
                    className="px-3 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar Fondo</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-500 bg-slate-900/80 px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 border border-slate-800">
                    <ShieldAlert className="w-3.5 h-3.5 text-slate-500" />
                    Eliminar: Solo Superadmin
                  </span>
                )}
              </div>

              <button
                onClick={() => setSelectedWallpaperDetail(null)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UPLOAD MODAL (Single / Multi-Pack with Mobile Preview & Gemini Auto-Tagging) */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div
            className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh] transition-all duration-200"
          >
              {/* Header */}
              <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-white text-base">Subir Fondos de Pantalla</h3>
                  <p className="text-xs text-slate-400">Almacenamiento directo en Telegram Cloud sin comprimir</p>
                </div>
                <button
                  onClick={() => setShowUploadModal(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-6">
                {/* Left Column: Interactive Mobile Mockup Preview */}
                <div className="md:col-span-5 flex flex-col items-center">
                  <div className="flex items-center gap-2 mb-3 bg-slate-950 p-1 rounded-xl text-xs">
                    <button
                      type="button"
                      onClick={() => setMockupView('lock')}
                      className={`px-3 py-1 rounded-lg font-medium transition ${
                        mockupView === 'lock' ? 'bg-indigo-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      Pantalla de Bloqueo
                    </button>
                    <button
                      type="button"
                      onClick={() => setMockupView('home')}
                      className={`px-3 py-1 rounded-lg font-medium transition ${
                        mockupView === 'home' ? 'bg-indigo-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      Pantalla de Inicio
                    </button>
                  </div>

                  {/* Phone screen preview */}
                  <div className="w-[220px] h-[400px] bg-slate-950 border-4 border-slate-700 rounded-[32px] overflow-hidden relative shadow-2xl flex flex-col">
                    {previewUrls.length > 0 ? (
                      <img
                        src={previewUrls[activePreviewIndex]}
                        alt="Preview"
                        className="w-full h-full object-cover absolute inset-0"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-600 p-4 text-center">
                        <UploadCloud className="w-8 h-8 mb-2" />
                        <span className="text-[11px]">Selecciona o arrastra una imagen</span>
                      </div>
                    )}

                    {/* Lock Screen Elements */}
                    {mockupView === 'lock' && previewUrls.length > 0 && (
                      <div className="absolute inset-0 bg-black/20 p-4 flex flex-col justify-between z-10 text-white">
                        <div className="text-center mt-6">
                          <Lock className="w-3.5 h-3.5 mx-auto mb-1 opacity-80" />
                          <div className="text-4xl font-extralight tracking-tight">09:41</div>
                          <div className="text-[10px] font-medium opacity-90">Viernes, 29 de Septiembre</div>
                        </div>
                        <div className="flex justify-between items-center px-2 mb-2">
                          <div className="w-7 h-7 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center">
                            <Sun className="w-3.5 h-3.5" />
                          </div>
                          <div className="w-7 h-7 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center">
                            <Moon className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Home Screen Elements */}
                    {mockupView === 'home' && previewUrls.length > 0 && (
                      <div className="absolute inset-0 bg-black/20 p-3 flex flex-col justify-between z-10">
                        {/* Fake app icons grid */}
                        <div className="grid grid-cols-4 gap-2 mt-8">
                          {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                            <div key={n} className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-md" />
                          ))}
                        </div>
                        {/* Bottom dock */}
                        <div className="bg-white/20 backdrop-blur-md rounded-2xl p-1.5 flex justify-around mb-2">
                          {[1, 2, 3, 4].map(n => (
                            <div key={n} className="w-7 h-7 rounded-xl bg-white/40" />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Multi-image thumbnail selector */}
                  {previewUrls.length > 1 && (
                    <div className="flex gap-1.5 overflow-x-auto max-w-[240px] mt-3 py-1">
                      {previewUrls.map((url, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setActivePreviewIndex(i)}
                          className={`w-9 h-12 rounded-md overflow-hidden shrink-0 border-2 ${
                            activePreviewIndex === i ? 'border-indigo-500' : 'border-transparent opacity-60'
                          }`}
                        >
                          <img src={url} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right Column: Metadata Form & Gemini Autotagging */}
                <form onSubmit={handleSubmitUpload} className="md:col-span-7 space-y-4">
                  {/* File input trigger */}
                  <input
                    type="file"
                    ref={fileInputRef}
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileSelection}
                    className="hidden"
                  />

                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-700 hover:border-indigo-500 rounded-2xl p-4 text-center cursor-pointer bg-slate-950/50 transition"
                  >
                    <UploadCloud className="w-6 h-6 text-indigo-400 mx-auto mb-1" />
                    <p className="text-xs font-semibold text-white">
                      {uploadFiles.length > 0 ? `${uploadFiles.length} imagen(es) seleccionada(s)` : 'Haz clic para seleccionar imágenes'}
                    </p>
                    <p className="text-[10px] text-slate-500">Soporta JPG, PNG, WEBP individuales o por paquetes (Hasta 15MB c/u)</p>
                  </div>

                  {/* Gemini Assistant Button */}
                  <button
                    type="button"
                    disabled={isAnalyzingAi || uploadFiles.length === 0}
                    onClick={handleGeminiAnalysis}
                    className="w-full py-2 bg-gradient-to-r from-violet-600/30 to-indigo-600/30 hover:from-violet-600/50 hover:to-indigo-600/50 border border-violet-500/40 rounded-xl text-xs font-semibold text-violet-200 flex items-center justify-center gap-2 transition disabled:opacity-40"
                  >
                    {isAnalyzingAi ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                    )}
                    <span>Autocompletar Título, Descripción y Tags con Gemini AI</span>
                  </button>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">Título del Wallpaper</label>
                      <input
                        type="text"
                        required
                        value={wallName}
                        onChange={e => setWallName(e.target.value)}
                        placeholder="Ej. Cyberpunk Neon Shogun"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center justify-between">
                        <span>Categoría</span>
                        {wallCatManual && (
                          <span className="text-[10px] text-indigo-400 font-normal">Selección manual protegida</span>
                        )}
                      </label>
                      <select
                        value={categories.some(c => c.nombre.toLowerCase() === (wallCat || '').trim().toLowerCase()) ? (categories.find(c => c.nombre.toLowerCase() === (wallCat || '').trim().toLowerCase())?.nombre || wallCat) : (categories[0]?.nombre || '')}
                        onChange={e => {
                          setWallCat(e.target.value);
                          setWallCatManual(true);
                        }}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                      >
                        {categories.length === 0 ? (
                          <option value="">(Crea primero una categoría)</option>
                        ) : (
                          categories.map(c => (
                            <option key={c.cod_categoria} value={c.nombre}>{c.nombre}</option>
                          ))
                        )}
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-semibold text-slate-300">Descripción Evocadora</label>
                      <button
                        type="button"
                        onClick={handleGeminiAnalysis}
                        disabled={isAnalyzingAi || (uploadFiles.length === 0 && !wallName.trim())}
                        className="text-[10px] text-violet-400 hover:text-violet-300 flex items-center gap-1 font-medium transition disabled:opacity-40"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>{isAnalyzingAi ? 'Generando con Gemini...' : 'Llenar descripción con Gemini'}</span>
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={wallDesc}
                      onChange={e => setWallDesc(e.target.value)}
                      placeholder="Breve atmósfera o detalles de la ilustración..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-500 resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Tags (separados por coma)</label>
                    <input
                      type="text"
                      value={wallTags}
                      onChange={e => setWallTags(e.target.value)}
                      placeholder="cyberpunk, tokyo, katana, amoled, 4k"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="flex items-center gap-2.5 p-2.5 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wallPremium}
                        onChange={e => {
                          setWallPremium(e.target.checked);
                          if (e.target.checked && accountCategoriesList.length === 0) {
                            loadAccountCategoriesForUpload();
                          }
                        }}
                        className="rounded border-slate-700 text-amber-500 focus:ring-0"
                      />
                      <span className="text-xs font-semibold text-slate-200 flex items-center gap-1">
                        <span>¿Es Premium?</span>
                        <Gift className="w-3.5 h-3.5 text-amber-400" />
                      </span>
                    </label>

                    <div>
                      <input
                        type="text"
                        value={wallAuthor}
                        onChange={e => setWallAuthor(e.target.value)}
                        placeholder="Autor (ej. AVG Studio)"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  {/* ASOCIAR CUENTA DE REGALO AL WALLPAPER (PREMIO FLUTTER) */}
                  {wallPremium && (
                    <div className="p-4 bg-gradient-to-br from-indigo-950/40 via-slate-900/60 to-slate-900/90 border border-indigo-500/30 rounded-2xl space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-bold text-indigo-400">
                          <Gift className="w-4 h-4 text-indigo-400" />
                          <span>🎁 Cuenta de Regalo Asociada (Premio Flutter)</span>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-semibold border border-indigo-500/30">
                          Recompensa Activa
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Al desbloquear este fondo premium en la app móvil tras ver el anuncio, el sistema entregará automáticamente las credenciales de esta cuenta en pantalla al usuario sin presionar ningún botón adicional.
                      </p>

                      {/* 1. Categoría de Servicio */}
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center justify-between">
                          <span>1. Categoría de Cuenta / Servicio <span className="text-rose-400">*</span></span>
                          {loadingAccountsForCat && (
                            <span className="text-[10px] text-indigo-400 flex items-center gap-1 font-normal">
                              <RefreshCw className="w-3 h-3 animate-spin" /> Buscando cuentas con cupo...
                            </span>
                          )}
                        </label>
                        <select
                          value={wallAccountCatId}
                          onChange={e => {
                            const val = Number(e.target.value);
                            setWallAccountCatId(val);
                            if (val) {
                              loadAvailableAccountsForCat(val);
                            } else {
                              setAvailableAccountsList([]);
                              setWallAccountExistingId('');
                            }
                          }}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                        >
                          <option value="">-- Seleccionar Categoría (Netflix, Spotify, Disney+...) --</option>
                          {accountCategoriesList.map(c => (
                            <option key={c.id} value={c.id}>{c.nombre}</option>
                          ))}
                        </select>
                      </div>

                      {/* When category is selected */}
                      {wallAccountCatId ? (
                        <div className="space-y-3 pt-2 border-t border-slate-800/80">
                          {/* Toggle Mode: Existing vs New */}
                          <div className="flex items-center gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
                            <button
                              type="button"
                              onClick={() => setWallAccountMode('existing')}
                              className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                                wallAccountMode === 'existing'
                                  ? 'bg-indigo-600 text-white shadow-sm'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Usar Registrada ({availableAccountsList.length})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setWallAccountMode('new')}
                              className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                                wallAccountMode === 'new'
                                  ? 'bg-indigo-600 text-white shadow-sm'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Crear Nueva Cuenta</span>
                            </button>
                          </div>

                          {/* MODE: EXISTING ACCOUNT SELECTION - ALL REGISTERED ACCOUNTS FOR THIS CATEGORY */}
                          {wallAccountMode === 'existing' && (
                            <div className="space-y-2.5">
                              {availableAccountsList.length > 0 ? (
                                <>
                                  <div className="flex items-center justify-between">
                                    <label className="block text-[11px] font-semibold text-slate-300">
                                      Cuentas de {accountCategoriesList.find(c => c.id === wallAccountCatId)?.nombre || 'esta categoría'} con cupos libres ({availableAccountsList.length}):
                                    </label>
                                    <span className="text-[10px] text-indigo-400">
                                      Haz clic para seleccionar
                                    </span>
                                  </div>

                                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                    {availableAccountsList.map(acc => {
                                      const isSelected = Number(wallAccountExistingId) === Number(acc.id);
                                      const totalEnt = acc.total_entregas || 0;
                                      const limEnt = acc.limite_entregas || 1;
                                      const libres = acc.cupos_restantes ?? Math.max(0, limEnt - totalEnt);
                                      const percent = Math.min(100, Math.round((totalEnt / limEnt) * 100));

                                      return (
                                        <div
                                          key={acc.id}
                                          onClick={() => setWallAccountExistingId(acc.id)}
                                          className={`p-3 rounded-xl border transition cursor-pointer flex flex-col gap-2 ${
                                            isSelected
                                              ? 'bg-indigo-950/50 border-indigo-500 shadow-md shadow-indigo-600/10 ring-1 ring-indigo-500'
                                              : 'bg-slate-950/80 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60'
                                          }`}
                                        >
                                          <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2 min-w-0">
                                              <input
                                                type="radio"
                                                name="selected_account_radio"
                                                checked={isSelected}
                                                onChange={() => setWallAccountExistingId(acc.id)}
                                                className="text-indigo-600 focus:ring-0 cursor-pointer"
                                              />
                                              <span className="font-mono font-bold text-xs text-white truncate select-all">
                                                {acc.correo}
                                              </span>
                                            </div>

                                            <div className="flex items-center gap-1.5 shrink-0">
                                              {acc.pin && (
                                                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/25">
                                                  PIN: {acc.pin}
                                                </span>
                                              )}
                                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                                                {libres} cupos libres
                                              </span>
                                            </div>
                                          </div>

                                          {/* Quota Progress Meter */}
                                          <div className="space-y-1">
                                            <div className="flex items-center justify-between text-[10px] text-slate-400">
                                              <span className="flex items-center gap-1">
                                                <Users className="w-3 h-3 text-slate-500" />
                                                <span>Límite de asignaciones:</span>
                                              </span>
                                              <span className="font-mono text-slate-300 font-medium">
                                                {totalEnt} / {limEnt} entregadas ({percent}%)
                                              </span>
                                            </div>
                                            <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                                              <div
                                                className="h-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500 transition-all duration-300"
                                                style={{ width: `${percent}%` }}
                                              />
                                            </div>
                                          </div>

                                          {/* Nota / Instrucciones */}
                                          {acc.notas && (
                                            <div className="text-[11px] text-slate-300 bg-slate-900/80 px-2.5 py-1.5 rounded-lg border border-slate-800/80 flex items-start gap-1.5">
                                              <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                                              <span className="italic leading-tight">Nota: "{acc.notas}"</span>
                                            </div>
                                          )}

                                          {/* Wallpapers Already Associated */}
                                          {acc.wallpapers_asociados && acc.wallpapers_asociados.length > 0 && (
                                            <div className="text-[10px] text-indigo-300/80 flex items-center gap-1 truncate">
                                              <Sparkles className="w-3 h-3 text-indigo-400 shrink-0" />
                                              <span className="truncate">
                                                Asociada a: {acc.wallpapers_asociados.map((w: any) => w.nombre).join(', ')}
                                              </span>
                                            </div>
                                          )}

                                          {isSelected && (
                                            <div className="pt-1 border-t border-indigo-500/30 flex items-center justify-between text-[10px] text-indigo-300 font-semibold">
                                              <span className="flex items-center gap-1">
                                                <CheckCircle2 className="w-3 h-3 text-indigo-400" />
                                                Cuenta seleccionada para este wallpaper
                                              </span>
                                              <span className="text-slate-400 font-normal">ID #{acc.id}</span>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </>
                              ) : (
                                <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl text-center space-y-2">
                                  <p className="text-xs text-slate-400">
                                    No hay cuentas registradas de <span className="font-semibold text-white">{accountCategoriesList.find(c => c.id === wallAccountCatId)?.nombre || 'esta categoría'}</span> con cupos libres. Todas han alcanzado su límite o están agotadas.
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => setWallAccountMode('new')}
                                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Registrar nueva cuenta de {accountCategoriesList.find(c => c.id === wallAccountCatId)?.nombre || 'esta categoría'}</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {/* MODE: CREATE NEW ACCOUNT (WITH ALL FIELDS + TELEGRAM SYNC) */}
                          {wallAccountMode === 'new' && (
                            <div className="space-y-3 bg-slate-950/70 p-3.5 rounded-xl border border-slate-800">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                                    Correo / Usuario <span className="text-rose-400">*</span>
                                  </label>
                                  <input
                                    type="email"
                                    required
                                    value={wallAccountEmail}
                                    onChange={e => setWallAccountEmail(e.target.value)}
                                    placeholder="cuenta_regalo@gmail.com"
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 font-mono"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                                    Contraseña <span className="text-rose-400">*</span>
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    value={wallAccountPassword}
                                    onChange={e => setWallAccountPassword(e.target.value)}
                                    placeholder="Password123!"
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 font-mono"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center justify-between">
                                    <span>PIN de Acceso</span>
                                    <span className="text-[10px] text-slate-500 font-normal">Opcional</span>
                                  </label>
                                  <input
                                    type="text"
                                    value={wallAccountPin}
                                    onChange={e => setWallAccountPin(e.target.value)}
                                    placeholder="Ej. 1234 (opcional)"
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 font-mono"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center justify-between">
                                    <span>Límite de asignaciones (Cupo) <span className="text-rose-400">*</span></span>
                                    <span className="text-[10px] text-indigo-400 font-bold">{wallAccountLimiteEntregas} usuario(s)</span>
                                  </label>
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="number"
                                      min={1}
                                      max={1000}
                                      value={wallAccountLimiteEntregas}
                                      onChange={e => setWallAccountLimiteEntregas(Math.max(1, parseInt(e.target.value || '1', 10)))}
                                      className="w-20 bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-white font-mono outline-none focus:border-indigo-500"
                                    />
                                    <div className="flex gap-1">
                                      {[1, 3, 5, 10, 20].map(n => (
                                        <button
                                          key={n}
                                          type="button"
                                          onClick={() => setWallAccountLimiteEntregas(n)}
                                          className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition cursor-pointer ${
                                            wallAccountLimiteEntregas === n ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-900 text-slate-400 hover:text-white'
                                          }`}
                                        >
                                          {n}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                  <p className="text-[10px] text-slate-500 mt-1">
                                    {wallAccountLimiteEntregas === 1 ? '1 usuario: La cuenta será exclusiva.' : `${wallAccountLimiteEntregas} usuarios: Se repartirá aleatoriamente a hasta ${wallAccountLimiteEntregas} personas antes de desactivarse.`}
                                  </p>
                                </div>
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center justify-between">
                                  <span>Nota / Instrucciones de la Cuenta <span className="text-amber-400">*</span></span>
                                  <span className="text-[10px] text-slate-400">Se entregará al usuario en la app y a Telegram</span>
                                </label>
                                <textarea
                                  rows={2}
                                  value={wallAccountNotas}
                                  onChange={e => setWallAccountNotas(e.target.value)}
                                  placeholder="Ej. Perfil #3 Amaranta, válida por 3 meses, no cambiar contraseña ni correo..."
                                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-500 resize-none"
                                />
                              </div>

                              <div className="flex items-center gap-2 p-2.5 bg-sky-950/40 border border-sky-500/30 rounded-xl text-[11px] text-sky-300">
                                <Send className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                <span>Esta cuenta se guardará en la base de datos y se publicará automáticamente en el tema de Telegram de su categoría al guardar el wallpaper.</span>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : null}
                    </div>
                  )}

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isUploading}
                      className="w-full py-3 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold rounded-xl text-xs transition shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {isUploading ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <UploadCloud className="w-4 h-4" />
                      )}
                      <span>
                        {isUploading
                          ? 'Enviando a Telegram Cloud...'
                          : uploadFiles.length > 1
                          ? `Subir Paquete (${uploadFiles.length} Fondos)`
                          : 'Publicar Wallpaper'}
                      </span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

      {/* EDIT WALLPAPER MODAL */}
      {editingWallpaper && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Editar Wallpaper #{editingWallpaper.cod_wallpaper}</h3>
                  <p className="text-[10px] text-slate-400">Actualiza categoría, título, etiquetas y estado</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingWallpaper(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateWallpaper} className="p-5 overflow-y-auto space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Título del Wallpaper</label>
                <input
                  type="text"
                  required
                  value={editWallName}
                  onChange={e => setEditWallName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1 flex items-center justify-between">
                  <span>Categoría Asignada <span className="text-indigo-400">*</span></span>
                  <span className="text-[10px] text-slate-400">Selecciona del catálogo activo</span>
                </label>
                <select
                  value={editWallCat}
                  onChange={e => setEditWallCat(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                >
                  {categories.map(c => (
                    <option key={c.cod_categoria} value={c.nombre}>{c.nombre}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Descripción</label>
                <textarea
                  rows={3}
                  value={editWallDesc}
                  onChange={e => setEditWallDesc(e.target.value)}
                  placeholder="Descripción del fondo..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Tags (separados por coma)</label>
                <input
                  type="text"
                  value={editWallTags}
                  onChange={e => setEditWallTags(e.target.value)}
                  placeholder="goku, dragon ball, anime, hd, amoled"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Perfil AVG VPN asociado (relación 1 a 1 · opcional)
                </label>
                <select
                  value={editWallProfileId}
                  onChange={e => setEditWallProfileId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                >
                  <option value="">Sin perfil AVG VPN asociado</option>
                  {avgProfilesOptions.map(p => {
                    const takenByOther = p.wallpaper_id != null && p.wallpaper_id !== editingWallpaper.cod_wallpaper;
                    return (
                      <option key={p.id} value={p.id} disabled={takenByOther}>
                        [{p.country}] {p.carrier} · {p.name} ({p.id})
                        {takenByOther ? ` — ocupado por Wallpaper #${p.wallpaper_id}` : ''}
                      </option>
                    );
                  })}
                </select>
                <p className="mt-1 text-[10px] text-slate-500">
                  La app recibirá este <code className="text-slate-300">profile_id</code> al consultar los wallpapers.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="flex items-center gap-2 p-2.5 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editWallPremium}
                    onChange={e => setEditWallPremium(e.target.checked)}
                    className="rounded border-slate-700 text-amber-500 focus:ring-0"
                  />
                  <span className="text-xs text-slate-200 font-semibold">¿Es Premium?</span>
                </label>

                <label className="flex items-center gap-2 p-2.5 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editWallActivo}
                    onChange={e => setEditWallActivo(e.target.checked)}
                    className="rounded border-slate-700 text-indigo-500 focus:ring-0"
                  />
                  <span className="text-xs text-slate-200 font-semibold">Activo (Público)</span>
                </label>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingWallpaper(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingWallpaper}
                  className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-600/30 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isUpdatingWallpaper ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>Guardar Cambios</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE CATEGORY MODAL */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl transition-all duration-200"
          >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-white">Nueva Categoría</h3>
                <button onClick={() => setShowCatModal(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateCategory} className="space-y-4">
                {catError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block font-semibold">Error al crear la categoría:</strong>
                      <span className="text-[11px] leading-relaxed">{catError}</span>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Nombre de la Categoría</label>
                  <input
                    type="text"
                    required
                    value={newCatName}
                    onChange={e => { setNewCatName(e.target.value); setCatError(''); }}
                    placeholder="Ej. Superheroes"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-300">Descripción</label>
                    <button
                      type="button"
                      onClick={handleGenerateCategoryDescription}
                      disabled={isAnalyzingAi || !newCatName.trim()}
                      className="text-[11px] text-violet-400 hover:text-violet-300 flex items-center gap-1 font-medium transition disabled:opacity-40"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isAnalyzingAi ? 'Generando...' : 'Llenar con Gemini'}</span>
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={newCatDesc}
                    onChange={e => setNewCatDesc(e.target.value)}
                    placeholder="Fondos de cómics y superhéroes cinemáticos..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500 resize-none"
                  />
                </div>

                <div className="flex items-start gap-2.5 p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl">
                  <Send className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="text-xs font-semibold text-slate-200 block">Sincronización obligatoria con Telegram</span>
                    <span className="text-[10px] text-slate-400 leading-relaxed block mt-0.5">
                      Al crear la categoría se creará y verificará automáticamente el tema (Forum Topic) en el Supergrupo de Telegram antes de registrarla.
                    </span>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={isCreatingCat}
                    onClick={() => { setShowCatModal(false); setCatError(''); }}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingCat}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-600/20 flex items-center gap-2 disabled:opacity-50"
                  >
                    {isCreatingCat ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Validando en Telegram...</span>
                      </>
                    ) : (
                      <span>Guardar Categoría</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      {/* EDIT CATEGORY MODAL (SUPERADMIN ONLY) */}
      {showEditCatModal && editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-indigo-400" />
                  Editar Categoría
                </h3>
                <p className="text-xs text-slate-400">Modifica el nombre o descripción de la categoría</p>
              </div>
              <button
                onClick={() => { setShowEditCatModal(false); setEditingCategory(null); }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editCatError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{editCatError}</span>
              </div>
            )}

            <div className="p-3 bg-sky-950/30 border border-sky-500/20 rounded-xl text-[11px] text-sky-300 space-y-1">
              <strong className="block font-semibold flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5" />
                Sincronización automática con Telegram:
              </strong>
              <span>
                {editingCategory.message_thread_id && editingCategory.message_thread_id > 0
                  ? `Al cambiar el nombre, se renombrará el Tema #${editingCategory.message_thread_id} en Telegram y los wallpapers asociados.`
                  : 'Esta categoría aún no está vinculada a un tema en Telegram.'}
              </span>
            </div>

            {/* Audit info on creator */}
            <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl text-xs space-y-1">
              <span className="text-[10px] text-slate-500 uppercase font-semibold tracking-wider block">Auditoría de Creación:</span>
              <div className="flex items-center justify-between text-slate-300">
                <span className="flex items-center gap-1.5 font-medium truncate">
                  <User className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span>Creada por: <strong className="text-white">{editingCategory.creador_nombre || `@${editingCategory.creada_por || 'admin'}`}</strong> (@{editingCategory.creada_por || 'admin'})</span>
                </span>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300 font-semibold border border-indigo-500/30 shrink-0">
                  {editingCategory.creador_rol || (editingCategory.creada_por === 'admin' ? 'SUPERADMIN' : 'EDITOR')}
                </span>
              </div>
              {editingCategory.creado_en && (
                <div className="text-[10px] text-slate-400 pt-0.5">
                  Fecha de registro: {editingCategory.creado_en}
                </div>
              )}
            </div>

            <form onSubmit={handleUpdateCategory} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nombre de la Categoría
                </label>
                <input
                  type="text"
                  required
                  value={editCatName}
                  onChange={e => { setEditCatName(e.target.value); setEditCatError(''); }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Descripción
                </label>
                <textarea
                  rows={2}
                  value={editCatDesc}
                  onChange={e => setEditCatDesc(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isUpdatingCat}
                  onClick={() => { setShowEditCatModal(false); setEditingCategory(null); }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingCat}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-600/20 flex items-center gap-2 disabled:opacity-50"
                >
                  {isUpdatingCat ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Actualizando...</span>
                    </>
                  ) : (
                    <span>Guardar Cambios</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CATEGORY CONFIRMATION MODAL (SUPERADMIN ONLY) */}
      {catToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-rose-500/30 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="p-3 bg-rose-500/10 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">¿Eliminar Categoría "{catToDelete.nombre}"?</h3>
                <p className="text-xs text-slate-400">Esta acción removerá la categoría del catálogo</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 text-xs text-slate-300 space-y-2">
              <p>
                Wallpapers vinculados actualmente: <strong className="text-amber-400">{catToDelete.total_wallpapers || 0}</strong>.
              </p>
              <p className="text-[11px] text-slate-400">
                Los wallpapers existentes <strong>no se perderán</strong>: serán reasignados automáticamente a la categoría general <em>'General'</em> para preservar las descargas de los usuarios.
              </p>
              {catToDelete.message_thread_id && catToDelete.message_thread_id > 0 && (
                <p className="text-[11px] text-sky-400 flex items-center gap-1.5 pt-1">
                  <Send className="w-3 h-3" />
                  El tema #{catToDelete.message_thread_id} en Telegram será desvinculado o cerrado.
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingCat}
                onClick={() => setCatToDelete(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingCat}
                onClick={handleDeleteCategory}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-rose-600/20 flex items-center gap-2 disabled:opacity-50"
              >
                {isDeletingCat ? (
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

      {/* DELETE WALLPAPER CONFIRMATION MODAL (SUPERADMIN ONLY) */}
      {wallpaperToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="p-3 bg-rose-500/10 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">¿Eliminar Fondo de Pantalla?</h3>
                <p className="text-xs text-slate-400">Acción exclusiva para Superadministradores</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 bg-slate-950/80 border border-slate-800/80 rounded-xl">
              {wallpaperToDelete.url_imagen ? (
                <div className="w-12 h-16 rounded-lg bg-slate-800 overflow-hidden shrink-0 border border-slate-700/50">
                  <img
                    src={getWallpaperImageUrl(wallpaperToDelete)}
                    alt={wallpaperToDelete.nombre}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-12 h-16 rounded-lg bg-slate-800 flex items-center justify-center text-slate-500 shrink-0">
                  <ImageIcon className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate">{wallpaperToDelete.nombre}</p>
                <p className="text-[11px] text-indigo-400 font-medium truncate mt-0.5">{wallpaperToDelete.categoria}</p>
                <div className="flex items-center gap-2 mt-1">
                  {wallpaperToDelete.es_premium ? (
                    <span className="text-[9px] px-1.5 py-0.5 bg-amber-500/10 text-amber-300 border border-amber-500/30 rounded font-semibold">
                      Premium
                    </span>
                  ) : (
                    <span className="text-[9px] px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded font-medium">
                      Gratis
                    </span>
                  )}
                  <span className="text-[10px] text-slate-500">ID #{wallpaperToDelete.cod_wallpaper}</span>
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 text-xs text-slate-300 space-y-2">
              <p className="text-[11px] text-slate-300">
                ⚠️ Este fondo será retirado de la base de datos y no estará visible en la aplicación móvil de los usuarios.
              </p>
              <p className="text-[11px] text-emerald-400/90 font-medium">
                ✓ Tal como está configurado, la imagen y publicación original en <strong>Telegram se mantendrán intactas</strong>.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingWallpaper}
                onClick={() => setWallpaperToDelete(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium disabled:opacity-50 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingWallpaper}
                onClick={confirmDeleteWallpaper}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-rose-600/20 flex items-center gap-2 disabled:opacity-50 transition cursor-pointer"
              >
                {isDeletingWallpaper ? (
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

      {/* DELETE ADMIN USER CONFIRMATION MODAL (SUPERADMIN ONLY) */}
      {adminUserToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="p-3 bg-rose-500/10 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">¿Eliminar Usuario Administrador?</h3>
                <p className="text-xs text-slate-400">Acción permanente e irreversible</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 text-xs text-slate-300 space-y-2">
              <p>
                Estás a punto de revocar y eliminar de forma definitiva al usuario: <strong className="text-rose-400 font-bold">@{adminUserToDelete.usuario}</strong> (ID #{adminUserToDelete.id}).
              </p>
              <p className="text-[11px] text-slate-400">
                Sus credenciales de acceso dejarán de funcionar de inmediato y sus sesiones activas serán invalidadas.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingAdminUser}
                onClick={() => setAdminUserToDelete(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium disabled:opacity-50 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingAdminUser}
                onClick={confirmDeleteAdminUser}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-rose-600/20 flex items-center gap-2 disabled:opacity-50 transition cursor-pointer"
              >
                {isDeletingAdminUser ? (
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

      {/* CREATE ADMIN USER MODAL (SUPERADMIN ONLY) */}
      {showCreateUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-indigo-400" />
                  Crear Nuevo Usuario Administrador
                </h3>
                <p className="text-xs text-slate-400">Asigna un rol con permisos específicos según sus responsabilidades</p>
              </div>
              <button
                onClick={() => setShowCreateUserModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {userError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{userError}</span>
              </div>
            )}

            <form onSubmit={handleCreateAdminUser} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Nombre de Usuario (Login)</label>
                <input
                  type="text"
                  required
                  value={newAdminUser}
                  onChange={e => { setNewAdminUser(e.target.value); setUserError(''); }}
                  placeholder="ej: carlos_editor"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Nombre Completo</label>
                <input
                  type="text"
                  value={newAdminName}
                  onChange={e => setNewAdminName(e.target.value)}
                  placeholder="Carlos Gómez"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Correo Electrónico (Opcional)</label>
                <input
                  type="email"
                  value={newAdminEmail}
                  onChange={e => setNewAdminEmail(e.target.value)}
                  placeholder="carlos@avgwallpapers.com"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Contraseña Inicial (mínimo 6 caracteres)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newAdminPass}
                  onChange={e => setNewAdminPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Rol y Nivel de Acceso</label>
                <div className="grid grid-cols-2 gap-2">
                  <label
                    className={`p-2.5 rounded-xl border cursor-pointer flex flex-col transition ${
                      newAdminRole === 'EDITOR'
                        ? 'bg-indigo-600/15 border-indigo-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value="EDITOR"
                      checked={newAdminRole === 'EDITOR'}
                      onChange={() => setNewAdminRole('EDITOR')}
                      className="hidden"
                    />
                    <span className="text-xs font-bold text-indigo-300">✏️ EDITOR</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">Crear categorías, subir wallpapers, IA</span>
                  </label>

                  <label
                    className={`p-2.5 rounded-xl border cursor-pointer flex flex-col transition ${
                      newAdminRole === 'MODERADOR'
                        ? 'bg-amber-600/15 border-amber-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value="MODERADOR"
                      checked={newAdminRole === 'MODERADOR'}
                      onChange={() => setNewAdminRole('MODERADOR')}
                      className="hidden"
                    />
                    <span className="text-xs font-bold text-amber-300">🛡️ MODERADOR</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">Activar fondos, métricas y catálogo</span>
                  </label>

                  <label
                    className={`p-2.5 rounded-xl border cursor-pointer flex flex-col transition ${
                      newAdminRole === 'CONTENIDO'
                        ? 'bg-emerald-600/15 border-emerald-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value="CONTENIDO"
                      checked={newAdminRole === 'CONTENIDO'}
                      onChange={() => setNewAdminRole('CONTENIDO')}
                      className="hidden"
                    />
                    <span className="text-xs font-bold text-emerald-300">🎨 CONTENIDO</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">Subida de fondos y prompts IA</span>
                  </label>

                  <label
                    className={`p-2.5 rounded-xl border cursor-pointer flex flex-col transition ${
                      newAdminRole === 'SUPERADMIN'
                        ? 'bg-purple-600/15 border-purple-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value="SUPERADMIN"
                      checked={newAdminRole === 'SUPERADMIN'}
                      onChange={() => setNewAdminRole('SUPERADMIN')}
                      className="hidden"
                    />
                    <span className="text-xs font-bold text-purple-300">👑 SUPERADMIN</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">Acceso total y único para renombrar/eliminar</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isCreatingAdminUser}
                  onClick={() => setShowCreateUserModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isCreatingAdminUser}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-600/20 flex items-center gap-2 disabled:opacity-50"
                >
                  {isCreatingAdminUser ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Creando...</span>
                    </>
                  ) : (
                    <span>Crear Usuario</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT ADMIN USER MODAL (SUPERADMIN ONLY) */}
      {showEditUserModal && editingAdminUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-indigo-400" />
                  Editar Usuario @{editingAdminUser.usuario}
                </h3>
                <p className="text-xs text-slate-400">Modifica datos de perfil, rol o restablece contraseña</p>
              </div>
              <button
                onClick={() => { setShowEditUserModal(false); setEditingAdminUser(null); }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateAdminUser} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Nombre Completo</label>
                <input
                  type="text"
                  value={editAdminName}
                  onChange={e => setEditAdminName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Correo Electrónico</label>
                <input
                  type="email"
                  value={editAdminEmail}
                  onChange={e => setEditAdminEmail(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Rol Administrativo</label>
                <select
                  value={editAdminRole}
                  disabled={editingAdminUser.id === admin?.id}
                  onChange={e => setEditAdminRole(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500 disabled:opacity-50"
                >
                  <option value="SUPERADMIN">👑 SUPERADMIN (Control Total)</option>
                  <option value="EDITOR">✏️ EDITOR (Gestión de fondos y categorías)</option>
                  <option value="MODERADOR">🛡️ MODERADOR (Moderación de catálogo)</option>
                  <option value="CONTENIDO">🎨 CONTENIDO (Subida y curación)</option>
                </select>
                {editingAdminUser.id === admin?.id && (
                  <p className="text-[10px] text-amber-400 mt-1">No puedes cambiar tu propio rol en sesión activa.</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nueva Contraseña (dejar en blanco para conservar actual)
                </label>
                <input
                  type="password"
                  value={editAdminPass}
                  onChange={e => setEditAdminPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isUpdatingAdminUser}
                  onClick={() => { setShowEditUserModal(false); setEditingAdminUser(null); }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingAdminUser}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-600/20 flex items-center gap-2 disabled:opacity-50"
                >
                  {isUpdatingAdminUser ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>Guardar Cambios</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
