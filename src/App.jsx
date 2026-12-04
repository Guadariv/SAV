import React, { useState, useEffect, useMemo } from 'react';
import {
  Home,
  Users,
  CreditCard,
  HandHeart,
  Award,
  BookOpen,
  FileBarChart,
  ShieldCheck,
  Search,
  Plus,
  Edit2,
  Trash2,
  Download,
  LogOut,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
  Clock,
  X,
  Phone,
  FileText,
  Settings,
  Menu,
  ChevronRight,
  Database,
  History,
  Calendar,
  DollarSign,
  Filter,
  Layers,
  Check,
  Receipt,
  Camera,
  Share2,
  Copy,
  Printer,
  Image as ImageIcon,
  TrendingUp,
  TrendingDown,
  Wallet
} from 'lucide-react';

// ============================================================================
// CLIENTE LIGERO NATIVO PARA SUPABASE (REST + AUTH + STORAGE + AUTO-REFRESH)
// ============================================================================
const createNativeSupabaseClient = (supabaseUrl, supabaseKey) => {
  const baseUrl = supabaseUrl.replace(/\/rest\/v1\/?$/, '').replace(/\/$/, '');
  let accessToken = null;
  let currentSession = null;
  const listeners = new Set();

  const notifyListeners = (event, session) => {
    listeners.forEach((cb) => cb(event, session));
  };

  const persistSession = (sessionObj) => {
    currentSession = sessionObj;
    accessToken = sessionObj?.access_token || null;
    if (sessionObj) {
      window.localStorage.setItem('sb_session', JSON.stringify(sessionObj));
    } else {
      window.localStorage.removeItem('sb_session');
      window.sessionStorage.removeItem('sb_session');
    }
  };

  const refreshAccessToken = async () => {
    if (!currentSession?.refresh_token) return false;
    try {
      const headers = {
        apikey: supabaseKey,
        'Content-Type': 'application/json'
      };
      if (supabaseKey.startsWith('eyJ')) {
        headers.Authorization = `Bearer ${supabaseKey}`;
      }
      const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ refresh_token: currentSession.refresh_token })
      });
      if (!res.ok) {
        persistSession(null);
        notifyListeners('SIGNED_OUT', null);
        return false;
      }
      const data = await res.json();
      persistSession(data);
      notifyListeners('TOKEN_REFRESHED', data);
      return true;
    } catch {
      return false;
    }
  };

  const fetchWithAutoRefresh = async (url, options = {}) => {
    const buildHeaders = () => {
      const h = {
        apikey: supabaseKey,
        ...(options.headers || {})
      };
      if (accessToken) {
        h.Authorization = `Bearer ${accessToken}`;
      } else if (supabaseKey.startsWith('eyJ')) {
        h.Authorization = `Bearer ${supabaseKey}`;
      }
      return h;
    };

    let res = await fetch(url, { ...options, headers: buildHeaders() });
    if (res.status === 401 && currentSession?.refresh_token) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        res = await fetch(url, { ...options, headers: buildHeaders() });
      }
    }
    return res;
  };

  const getHeaders = (extra = {}) => {
    const headers = {
      apikey: supabaseKey,
      'Content-Type': 'application/json',
      ...extra
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    } else if (supabaseKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${supabaseKey}`;
    }
    return headers;
  };

  return {
    auth: {
      async getSession() {
        try {
          const raw =
            window.localStorage.getItem('sb_session') ||
            window.sessionStorage.getItem('sb_session');
          if (raw) {
            const parsed = JSON.parse(raw);
            accessToken = parsed.access_token;
            currentSession = parsed;
            // Verificar/renovar token si lleva más de 45 minutos guardado
            const nowSec = Math.floor(Date.now() / 1000);
            if (parsed.expires_at && parsed.expires_at - 300 < nowSec) {
              await refreshAccessToken();
            }
          }
        } catch {
          currentSession = null;
        }
        return { data: { session: currentSession } };
      },
      onAuthStateChange(callback) {
        listeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => listeners.delete(callback)
            }
          }
        };
      },
      async signInWithPassword({ email, password }) {
        const headers = {
          apikey: supabaseKey,
          'Content-Type': 'application/json'
        };
        if (supabaseKey.startsWith('eyJ')) {
          headers.Authorization = `Bearer ${supabaseKey}`;
        }
        const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (!res.ok) {
          return {
            error: {
              message:
                data.error_description ||
                data.msg ||
                data.message ||
                `Error ${res.status}: Verifica tus credenciales o la llave API de Supabase.`
            }
          };
        }
        persistSession(data);
        notifyListeners('SIGNED_IN', data);
        return { data, error: null };
      },
      async signUp({ email, password }) {
        const res = await fetch(`${baseUrl}/auth/v1/signup`, {
          method: 'POST',
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (!res.ok) {
          return {
            error: {
              message: data.error_description || data.msg || data.message || 'Error al registrar usuario'
            }
          };
        }
        if (data.access_token) {
          persistSession(data);
          notifyListeners('SIGNED_IN', data);
        }
        return { data, error: null };
      },
      async signOut() {
        if (accessToken) {
          await fetch(`${baseUrl}/auth/v1/logout`, {
            method: 'POST',
            headers: getHeaders()
          }).catch(() => {});
        }
        persistSession(null);
        notifyListeners('SIGNED_OUT', null);
      }
    },
    from(table) {
      return {
        select(columns = '*') {
          let queryUrl = `${baseUrl}/rest/v1/${table}?select=${encodeURIComponent(columns)}`;
          const builder = {
            order(col, { ascending = true } = {}) {
              queryUrl += `&order=${encodeURIComponent(col)}.${ascending ? 'asc' : 'desc'}`;
              return builder;
            },
            limit(count) {
              queryUrl += `&limit=${count}`;
              return builder;
            },
            async then(resolve, reject) {
              try {
                const res = await fetchWithAutoRefresh(queryUrl, {
                  headers: { 'Content-Type': 'application/json' }
                });
                const data = await res.json();
                if (!res.ok) {
                  resolve({ data: null, error: { message: data.message || 'Error consultando tabla' } });
                } else {
                  resolve({ data, error: null });
                }
              } catch (err) {
                if (reject) reject(err);
                else resolve({ data: null, error: { message: err.message } });
              }
            }
          };
          return builder;
        },
        async insert(rows) {
          try {
            const res = await fetchWithAutoRefresh(`${baseUrl}/rest/v1/${table}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
              body: JSON.stringify(rows)
            });
            const data = await res.json();
            if (!res.ok) {
              return { data: null, error: { message: data.message || 'Error al insertar registro' } };
            }
            return { data, error: null };
          } catch (err) {
            return { data: null, error: { message: err.message } };
          }
        },
        update(payload) {
          return {
            async eq(col, val) {
              try {
                const res = await fetchWithAutoRefresh(
                  `${baseUrl}/rest/v1/${table}?${encodeURIComponent(col)}=eq.${encodeURIComponent(val)}`,
                  {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
                    body: JSON.stringify(payload)
                  }
                );
                const data = await res.json();
                if (!res.ok) {
                  return { data: null, error: { message: data.message || 'Error al actualizar registro' } };
                }
                return { data, error: null };
              } catch (err) {
                return { data: null, error: { message: err.message } };
              }
            }
          };
        },
        delete() {
          return {
            async eq(col, val) {
              try {
                const res = await fetchWithAutoRefresh(
                  `${baseUrl}/rest/v1/${table}?${encodeURIComponent(col)}=eq.${encodeURIComponent(val)}`,
                  {
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json' }
                  }
                );
                if (!res.ok) {
                  const data = await res.json().catch(() => ({}));
                  return { error: { message: data.message || 'Error al eliminar registro' } };
                }
                return { error: null };
              } catch (err) {
                return { error: { message: err.message } };
              }
            }
          };
        }
      };
    },
    storage: {
      from(bucket) {
        return {
          async upload(path, file) {
            try {
              const res = await fetchWithAutoRefresh(`${baseUrl}/storage/v1/object/${bucket}/${path}`, {
                method: 'POST',
                headers: { 'x-upsert': 'true' },
                body: file
              });
              const data = await res.json();
              if (!res.ok) {
                return { data: null, error: { message: data.message || 'Error subiendo archivo' } };
              }
              return { data, error: null };
            } catch (err) {
              return { data: null, error: { message: err.message } };
            }
          },
          async createSignedUrl(path, expiresIn = 3600) {
            try {
              const res = await fetchWithAutoRefresh(`${baseUrl}/storage/v1/object/sign/${bucket}/${path}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ expiresIn })
              });
              const data = await res.json();
              if (!res.ok || !data.signedURL) {
                return { data: null, error: { message: data.message || 'No se pudo obtener enlace' } };
              }
              return { data: { signedUrl: `${baseUrl}/storage/v1${data.signedURL}` }, error: null };
            } catch (err) {
              return { data: null, error: { message: err.message } };
            }
          }
        };
      }
    }
  };
};

// ============================================================================
// UTILIDADES DE FORMATO DE PERIODOS Y MONEDA
// ============================================================================
const formatPeriodLabel = (periodStr) => {
  if (!periodStr || !periodStr.includes('-')) return periodStr;
  const [year, month] = periodStr.split('-');
  const months = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];
  const mIndex = parseInt(month, 10) - 1;
  return `${months[mIndex] || month} ${year}`;
};

const formatCurrency = (val) => {
  return Number(val || 0).toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

// ============================================================================
// CONFIGURACIÓN Y CONEXIÓN PERSISTENTE CON SUPABASE
// ============================================================================
const getViteEnv = (key) => {
  try {
    // eslint-disable-next-line no-new-func
    const env = new Function('return typeof import.meta !== "undefined" ? import.meta.env : undefined')();
    return env?.[key] || '';
  } catch {
    return '';
  }
};

const DEFAULT_SUPABASE_URL =
  getViteEnv('VITE_SUPABASE_URL') || 'https://pwgswabflwckinkjdps.supabase.co';

const DEFAULT_SUPABASE_KEY = getViteEnv('VITE_SUPABASE_ANON_KEY') || '';

const getStoredSupabaseConfig = () => {
  try {
    const savedUrl =
      window.localStorage.getItem('sb_url') ||
      window.sessionStorage.getItem('sb_url') ||
      DEFAULT_SUPABASE_URL;
    const savedKey =
      window.localStorage.getItem('sb_key') ||
      window.sessionStorage.getItem('sb_key') ||
      DEFAULT_SUPABASE_KEY;
    return { url: savedUrl, key: savedKey };
  } catch {
    return { url: DEFAULT_SUPABASE_URL, key: DEFAULT_SUPABASE_KEY };
  }
};

export default function App() {
  // Estado de configuración de Supabase
  const [sbConfig, setSbConfig] = useState(getStoredSupabaseConfig);
  const [showConfigModal, setShowConfigModal] = useState(
    !getStoredSupabaseConfig().url || !getStoredSupabaseConfig().key
  );
  const [tempUrl, setTempUrl] = useState(sbConfig.url);
  const [tempKey, setTempKey] = useState(sbConfig.key);

  // Cliente Supabase memorizado
  const supabase = useMemo(() => {
    if (!sbConfig.url || !sbConfig.key) return null;
    try {
      return createNativeSupabaseClient(sbConfig.url.trim(), sbConfig.key.trim());
    } catch (err) {
      console.error('Error inicializando Supabase:', err);
      return null;
    }
  }, [sbConfig.url, sbConfig.key]);

  // Estado de Autenticación
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Navegación y UI
  const [activeTab, setActiveTab] = useState('dashboard'); // Etapa 5: Dashboard Ejecutivo como vista principal
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // Estados Globales de Datos
  const [houses, setHouses] = useState([]);
  const [payments, setPayments] = useState([]);
  const [contributions, setContributions] = useState([]);
  const [projects, setProjects] = useState([]);
  const [projectExpenses, setProjectExpenses] = useState([]);
  const [generalExpenses, setGeneralExpenses] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  // Filtros y Privacidad del Directorio
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos'); // todos, al_corriente, pendiente, adeudo
  const [occupancyFilter, setOccupancyFilter] = useState('todos');
  const [showPhones, setShowPhones] = useState(false);

  // Modal de Alta / Edición de Vivienda
  const [isHouseModalOpen, setIsHouseModalOpen] = useState(false);
  const [editingHouse, setEditingHouse] = useState(null);
  const [savingHouse, setSavingHouse] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [houseForm, setHouseForm] = useState({
    house_number: '',
    owner_name: '',
    resident_name: '',
    primary_phone: '',
    secondary_phone: '',
    payment_folio: '',
    status: 'habitada',
    notes: ''
  });

  // Estados del Módulo Control de Pagos (Etapa 2)
  const [paymentSearch, setPaymentSearch] = useState('');
  const [paymentPeriodFilter, setPaymentPeriodFilter] = useState('todos');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('todos');
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const [savingPayment, setSavingPayment] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [paymentForm, setPaymentForm] = useState({
    house_id: '',
    concept: 'Cuota de Mantenimiento',
    period: new Date().toISOString().slice(0, 7),
    amount_due: '200',
    amount_paid: '200',
    due_date: `${new Date().toISOString().slice(0, 7)}-10`,
    payment_date: new Date().toISOString().slice(0, 10),
    payment_method: 'efectivo',
    status: 'pagado',
    notes: ''
  });

  // Modal de Generación Masiva de Cuota del Mes
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [isGeneratingBulk, setIsGeneratingBulk] = useState(false);
  const [bulkForm, setBulkForm] = useState({
    period: new Date().toISOString().slice(0, 7),
    concept: 'Cuota de Mantenimiento',
    amount_due: '200',
    due_date: `${new Date().toISOString().slice(0, 7)}-10`,
    onlyActiveHouses: true
  });

  // Modal de Confirmación de Eliminación (Vivienda, Pago, Proyecto, Aportación o Gasto)
  const [deleteTarget, setDeleteTarget] = useState(null); // { type, item }
  const [isDeleting, setIsDeleting] = useState(false);

  // Modal de Expediente Individual 360° de Vivienda / Bitácora
  const [selectedHouse360Id, setSelectedHouse360Id] = useState(null);
  const [showAuditModal, setShowAuditModal] = useState(false);

  // ============================================================================
  // ESTADOS DEL MÓDULO ETAPA 3: COOPERACIONES, EVENTOS Y GASTOS
  // ============================================================================
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [projectDetailTab, setProjectDetailTab] = useState('aportaciones'); // aportaciones | gastos | transparencia
  const [projectStatusFilter, setProjectStatusFilter] = useState('todos');

  // Modal Crear / Editar Proyecto
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [savingProject, setSavingProject] = useState(false);
  const [projectForm, setProjectForm] = useState({
    title: '',
    description: '',
    start_date: new Date().toISOString().slice(0, 10),
    deadline: '',
    financial_goal: '',
    suggested_amount: '',
    status: 'activa'
  });

  // Modal Registrar Aportación a Proyecto
  const [isContributionModalOpen, setIsContributionModalOpen] = useState(false);
  const [savingContribution, setSavingContribution] = useState(false);
  const [contributionForm, setContributionForm] = useState({
    house_id: '',
    contribution_type: 'economica',
    amount: '',
    contribution_date: new Date().toISOString().slice(0, 10),
    payment_method: 'efectivo',
    reference_folio: '',
    notes: ''
  });

  // Modal Registrar Gasto de Proyecto + Ticket
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [savingExpense, setSavingExpense] = useState(false);
  const [receiptFile, setReceiptFile] = useState(null);
  const [expenseForm, setExpenseForm] = useState({
    concept: '',
    description: '',
    amount: '',
    expense_date: new Date().toISOString().slice(0, 10),
    vendor: '',
    invoice_number: '',
    notes: ''
  });

  // Modal Visor de Ticket / Comprobante
  const [viewingReceipt, setViewingReceipt] = useState(null); // { title, url, isPdf }

  // ============================================================================
  // ESTADOS DEL MÓDULO ETAPA 4: PARTICIPACIÓN Y LIBRO MAYOR GENERAL
  // ============================================================================
  const [partYearFilter, setPartYearFilter] = useState('todos');
  const [partProjectFilter, setPartProjectFilter] = useState('todos');
  const [partTypeFilter, setPartTypeFilter] = useState('todos');

  const [ledgerTypeFilter, setLedgerTypeFilter] = useState('todos'); // todos | ingreso | egreso
  const [ledgerPeriodFilter, setLedgerPeriodFilter] = useState('todos'); // todos | mes | trimestre | anio
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [isGenExpenseModalOpen, setIsGenExpenseModalOpen] = useState(false);
  const [savingGenExpense, setSavingGenExpense] = useState(false);
  const [genReceiptFile, setGenReceiptFile] = useState(null);
  const [genExpenseForm, setGenExpenseForm] = useState({
    concept: '',
    category: 'Mantenimiento General',
    amount: '',
    expense_date: new Date().toISOString().slice(0, 10),
    vendor: '',
    notes: ''
  });

  // ============================================================================
  // ESTADOS DEL MÓDULO ETAPA 5: REPORTES AVANZADOS Y RESPALDOS
  // ============================================================================
  const [reportType, setReportType] = useState('general_pagos');
  const [reportDateFrom, setReportDateFrom] = useState('');
  const [reportDateTo, setReportDateTo] = useState('');
  const [reportPeriod, setReportPeriod] = useState('todos');
  const [reportHouseId, setReportHouseId] = useState('todas');
  const [reportConcept, setReportConcept] = useState('');
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);

  // Utilidad para notificaciones visuales
  const notify = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4200);
  };

  // Guardar credenciales de Supabase de forma permanente en el navegador
  const handleSaveSupabaseConfig = (e) => {
    e.preventDefault();
    if (!tempUrl.startsWith('https://') || tempKey.length < 20) {
      setAuthError('Por favor ingresa una URL (https://...) y una Anon Key válidas de Supabase.');
      return;
    }
    window.localStorage.setItem('sb_url', tempUrl.trim());
    window.localStorage.setItem('sb_key', tempKey.trim());
    setSbConfig({ url: tempUrl.trim(), key: tempKey.trim() });
    setShowConfigModal(false);
    setAuthError('');
    notify('Conexión con Supabase guardada permanentemente.');
  };

  // Verificar sesión activa en Supabase
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  // Cargar datos reales cuando hay sesión activa
  useEffect(() => {
    if (session && supabase) {
      fetchAllSystemData();
    }
  }, [session, supabase]);

  const fetchAllSystemData = async () => {
    if (!supabase) return;
    setLoadingData(true);
    try {
      const [housesRes, paymentsRes, contribRes, projectsRes, expensesRes, genExpensesRes, logsRes] =
        await Promise.all([
          supabase.from('houses').select('*').order('house_number', { ascending: true }),
          supabase.from('ordinary_payments').select('*').order('period', { ascending: false }),
          supabase.from('project_contributions').select('*').order('contribution_date', { ascending: false }),
          supabase.from('projects').select('*').order('created_at', { ascending: false }),
          supabase.from('project_expenses').select('*').order('expense_date', { ascending: false }),
          supabase.from('general_expenses').select('*').order('expense_date', { ascending: false }),
          supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50)
        ]);

      if (housesRes.error) throw housesRes.error;
      if (paymentsRes.error) throw paymentsRes.error;

      setHouses(housesRes.data || []);
      setPayments(paymentsRes.data || []);
      setContributions(contribRes.data || []);
      setProjects(projectsRes.data || []);
      setProjectExpenses(expensesRes.data || []);
      setGeneralExpenses(genExpensesRes.data || []);
      setAuditLogs(logsRes.data || []);
    } catch (error) {
      console.error('Error cargando datos:', error);
      notify(`Error de conexión con la base de datos: ${error.message}`, 'error');
    } finally {
      setLoadingData(false);
    }
  };

  // Registrar acción en la bitácora de auditoría
  const logAuditAction = async (action, tableName, summary) => {
    if (!supabase || !session?.user?.email) return;
    try {
      await supabase.from('audit_logs').insert([
        {
          user_email: session.user.email,
          action,
          table_name: tableName,
          record_summary: summary
        }
      ]);
    } catch (err) {
      console.error('No se pudo guardar en auditoría:', err);
    }
  };

  // Iniciar Sesión
  const handleLogin = async (e) => {
    e.preventDefault();
    if (!supabase) {
      setShowConfigModal(true);
      return;
    }
    setIsLoggingIn(true);
    setAuthError('');
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password.trim()
      });
      if (error) throw error;
      notify('Bienvenido al Panel de Administración Vecinal');
    } catch (error) {
      setAuthError(
        error.message === 'Invalid login credentials'
          ? 'Usuario o contraseña incorrectos (verifica también que el usuario esté confirmado en Supabase).'
          : error.message
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Cerrar Sesión
  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setHouses([]);
    setPayments([]);
    notify('Sesión cerrada de forma segura.');
  };

  // ============================================================================
  // LÓGICA DE ENRIQUECIMIENTO (SEMÁFORO Y MESES ADEUDADOS)
  // ============================================================================
  const enrichedHouses = useMemo(() => {
    const currentPeriod = new Date().toISOString().slice(0, 7); // YYYY-MM
    const todayStr = new Date().toISOString().slice(0, 10);

    return houses.map((house) => {
      const housePayments = payments.filter((p) => p.house_id === house.id);
      let debtAmount = 0;
      let pendingCurrentAmount = 0;
      let totalPaid = 0;
      const overdueMonths = [];
      const pendingMonths = [];

      housePayments.forEach((p) => {
        const due = Number(p.amount_due || 0);
        const paid = Number(p.amount_paid || 0);
        totalPaid += paid;
        const balance = due - paid;

        if (balance > 0) {
          const isPastPeriod = p.period < currentPeriod;
          const isPastDueDate = p.due_date && p.due_date < todayStr;
          if (p.status === 'vencido' || isPastPeriod || isPastDueDate) {
            debtAmount += balance;
            overdueMonths.push({
              period: p.period,
              label: formatPeriodLabel(p.period),
              concept: p.concept,
              balance
            });
          } else {
            pendingCurrentAmount += balance;
            pendingMonths.push({
              period: p.period,
              label: formatPeriodLabel(p.period),
              concept: p.concept,
              balance
            });
          }
        }
      });

      const totalOwed = debtAmount + pendingCurrentAmount;

      let paymentStatus = {
        code: 'al_corriente',
        label: 'Al corriente',
        debtAmount: 0,
        pendingCurrentAmount: 0,
        totalOwed: 0,
        totalPaid,
        overdueMonths,
        pendingMonths,
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dotClass: 'bg-emerald-500'
      };

      if (debtAmount > 0) {
        paymentStatus = {
          code: 'adeudo',
          label: `Adeudo ($${formatCurrency(debtAmount)})`,
          debtAmount,
          pendingCurrentAmount,
          totalOwed,
          totalPaid,
          overdueMonths,
          pendingMonths,
          badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
          dotClass: 'bg-rose-500'
        };
      } else if (pendingCurrentAmount > 0) {
        paymentStatus = {
          code: 'pendiente',
          label: `Pendiente ($${formatCurrency(pendingCurrentAmount)})`,
          debtAmount: 0,
          pendingCurrentAmount,
          totalOwed,
          totalPaid,
          overdueMonths,
          pendingMonths,
          badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
          dotClass: 'bg-amber-500'
        };
      }

      return {
        ...house,
        housePayments,
        paymentStatus
      };
    });
  }, [houses, payments]);

  const filteredHouses = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return enrichedHouses.filter((house) => {
      const matchesSearch =
        !term ||
        house.house_number.toLowerCase().includes(term) ||
        house.owner_name.toLowerCase().includes(term) ||
        (house.resident_name && house.resident_name.toLowerCase().includes(term)) ||
        house.primary_phone.toLowerCase().includes(term) ||
        (house.secondary_phone && house.secondary_phone.toLowerCase().includes(term)) ||
        house.payment_folio.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === 'todos' || house.paymentStatus.code === statusFilter;

      const matchesOccupancy =
        occupancyFilter === 'todos' || house.status === occupancyFilter;

      return matchesSearch && matchesStatus && matchesOccupancy;
    });
  }, [enrichedHouses, searchTerm, statusFilter, occupancyFilter]);

  // Vivienda seleccionada para el Expediente Individual 360°
  const selectedHouse360 = useMemo(() => {
    if (!selectedHouse360Id) return null;
    const baseHouse = enrichedHouses.find((h) => h.id === selectedHouse360Id);
    if (!baseHouse) return null;
    const houseContributions = contributions
      .filter((c) => c.house_id === baseHouse.id)
      .map((c) => {
        const proj = projects.find((p) => p.id === c.project_id);
        return { ...c, project_title: proj?.title || 'Proyecto eliminado' };
      });
    return { ...baseHouse, houseContributions };
  }, [enrichedHouses, selectedHouse360Id, contributions, projects]);

  // ============================================================================
  // LÓGICA DE ENRIQUECIMIENTO DE PROYECTOS Y COOPERACIONES (ETAPA 3)
  // ============================================================================
  const enrichedProjects = useMemo(() => {
    return projects.map((proj) => {
      const projContribs = contributions
        .filter((c) => c.project_id === proj.id)
        .map((c) => {
          const house = houses.find((h) => h.id === c.house_id);
          return {
            ...c,
            house_number: house?.house_number || 'N/A',
            owner_name: house?.owner_name || 'Vivienda eliminada'
          };
        });

      const projExps = projectExpenses.filter((e) => e.project_id === proj.id);

      const totalCollected = projContribs.reduce((sum, c) => sum + Number(c.amount || 0), 0);
      const totalSpent = projExps.reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const availableBalance = totalCollected - totalSpent;

      const participatingHouseIds = new Set(projContribs.map((c) => c.house_id));
      const participatingHousesCount = participatingHouseIds.size;
      const nonParticipatingHouses = houses.filter((h) => !participatingHouseIds.has(h.id));

      const goal = Number(proj.financial_goal || 0);
      const missingForGoal = goal > 0 ? Math.max(0, goal - totalCollected) : 0;
      const goalPercentage = goal > 0 ? Math.min(100, Math.round((totalCollected / goal) * 100)) : null;

      return {
        ...proj,
        contributions: projContribs,
        expenses: projExps,
        totalCollected,
        totalSpent,
        availableBalance,
        participatingHousesCount,
        nonParticipatingHouses,
        missingForGoal,
        goalPercentage
      };
    });
  }, [projects, contributions, projectExpenses, houses]);

  const filteredProjects = useMemo(() => {
    if (projectStatusFilter === 'todos') return enrichedProjects;
    return enrichedProjects.filter((p) => p.status === projectStatusFilter);
  }, [enrichedProjects, projectStatusFilter]);

  const activeProjectDetail = useMemo(() => {
    if (!selectedProjectId) return null;
    return enrichedProjects.find((p) => p.id === selectedProjectId) || null;
  }, [enrichedProjects, selectedProjectId]);

  // ============================================================================
  // LÓGICA DE RANKING JUSTO DE PARTICIPACIÓN VECINAL (ETAPA 4)
  // ============================================================================
  const participationYears = useMemo(() => {
    const years = new Set(contributions.map((c) => (c.contribution_date || '').slice(0, 4)).filter(Boolean));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [contributions]);

  const participationRanking = useMemo(() => {
    const filteredContribs = contributions.filter((c) => {
      const matchesYear =
        partYearFilter === 'todos' || (c.contribution_date || '').startsWith(partYearFilter);
      const matchesProj =
        partProjectFilter === 'todos' || c.project_id === partProjectFilter;
      const matchesType =
        partTypeFilter === 'todos' || c.contribution_type === partTypeFilter;
      return matchesYear && matchesProj && matchesType;
    });

    const totalFilteredProjects =
      partProjectFilter !== 'todos'
        ? 1
        : projects.filter((p) =>
            partYearFilter === 'todos' ? true : (p.start_date || '').startsWith(partYearFilter)
          ).length;

    const ranked = houses.map((house) => {
      const houseContribs = filteredContribs.filter((c) => c.house_id === house.id);
      const distinctProjectIds = new Set(houseContribs.map((c) => c.project_id));
      const activitiesCount = distinctProjectIds.size;
      const totalCollaborations = houseContribs.length;
      const totalDonated = houseContribs.reduce((sum, c) => sum + Number(c.amount || 0), 0);

      const supportTypes = Array.from(new Set(houseContribs.map((c) => c.contribution_type)));
      const eventTitles = Array.from(distinctProjectIds).map((pid) => {
        const proj = projects.find((p) => p.id === pid);
        return proj ? proj.title : 'Proyecto';
      });

      const sortedDates = houseContribs
        .map((c) => c.contribution_date)
        .filter(Boolean)
        .sort((a, b) => b.localeCompare(a));
      const lastParticipation = sortedDates[0] || null;

      const consistencyPct =
        totalFilteredProjects > 0
          ? Math.min(100, Math.round((activitiesCount / totalFilteredProjects) * 100))
          : 0;

      return {
        ...house,
        activitiesCount,
        totalCollaborations,
        totalDonated,
        supportTypes,
        eventTitles,
        lastParticipation,
        consistencyPct
      };
    });

    // Ordenar principalmente por frecuencia (número de actividades distintas), luego colaboraciones totales
    return ranked.sort((a, b) => {
      if (b.activitiesCount !== a.activitiesCount) return b.activitiesCount - a.activitiesCount;
      if (b.totalCollaborations !== a.totalCollaborations)
        return b.totalCollaborations - a.totalCollaborations;
      return a.house_number.localeCompare(b.house_number, undefined, { numeric: true });
    });
  }, [houses, contributions, projects, partYearFilter, partProjectFilter, partTypeFilter]);

  // ============================================================================
  // LÓGICA DEL HISTORIAL FINANCIERO GENERAL / LIBRO MAYOR (ETAPA 4)
  // ============================================================================
  const unifiedLedger = useMemo(() => {
    const entries = [];

    // 1. Ingresos por cuotas ordinarias pagadas
    payments.forEach((p) => {
      const paid = Number(p.amount_paid || 0);
      if (paid > 0) {
        const house = houses.find((h) => h.id === p.house_id);
        entries.push({
          id: `pay-${p.id}`,
          rawId: p.id,
          type: 'ingreso',
          category: 'Cuota Ordinaria',
          concept: `${p.concept} (${formatPeriodLabel(p.period)})`,
          detail: house ? `Casa #${house.house_number} — ${house.owner_name}` : 'Vivienda',
          amount: paid,
          date: p.payment_date || `${p.period}-01`,
          method: p.payment_method || 'efectivo',
          receipt_url: null,
          deletableType: null
        });
      }
    });

    // 2. Ingresos por cooperaciones extraordinarias
    contributions.forEach((c) => {
      const amt = Number(c.amount || 0);
      if (amt > 0) {
        const house = houses.find((h) => h.id === c.house_id);
        const proj = projects.find((pr) => pr.id === c.project_id);
        entries.push({
          id: `contrib-${c.id}`,
          rawId: c.id,
          type: 'ingreso',
          category: 'Cooperación Extraordinaria',
          concept: proj ? proj.title : 'Cooperación Vecinal',
          detail: house ? `Casa #${house.house_number} — ${house.owner_name}` : 'Vivienda',
          amount: amt,
          date: c.contribution_date,
          method: c.payment_method || 'efectivo',
          receipt_url: null,
          deletableType: null
        });
      }
    });

    // 3. Egresos por gastos de proyectos/cooperaciones
    projectExpenses.forEach((e) => {
      const proj = projects.find((pr) => pr.id === e.project_id);
      entries.push({
        id: `pexp-${e.id}`,
        rawId: e.id,
        type: 'egreso',
        category: 'Gasto de Proyecto',
        concept: e.concept,
        detail: `${proj ? proj.title : 'Proyecto'}${e.vendor ? ` • Prov: ${e.vendor}` : ''}`,
        amount: Number(e.amount || 0),
        date: e.expense_date,
        method: 'caja',
        receipt_url: e.receipt_url || null,
        vendor: e.vendor,
        deletableType: null
      });
    });

    // 4. Egresos por gastos generales de la calle
    generalExpenses.forEach((ge) => {
      entries.push({
        id: `gexp-${ge.id}`,
        rawId: ge.id,
        rawItem: ge,
        type: 'egreso',
        category: ge.category || 'Gasto General',
        concept: ge.concept,
        detail: ge.vendor ? `Proveedor: ${ge.vendor}` : ge.notes || 'Gasto operativo de la calle',
        amount: Number(ge.amount || 0),
        date: ge.expense_date,
        method: 'caja',
        receipt_url: ge.receipt_url || null,
        vendor: ge.vendor,
        deletableType: 'general_expense'
      });
    });

    return entries.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [payments, contributions, projectExpenses, generalExpenses, houses, projects]);

  const filteredLedger = useMemo(() => {
    const now = new Date();
    const currentYear = String(now.getFullYear());
    const currentMonthPrefix = now.toISOString().slice(0, 7);
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, 1)
      .toISOString()
      .slice(0, 10);
    const term = ledgerSearch.toLowerCase().trim();

    return unifiedLedger.filter((item) => {
      const matchesType = ledgerTypeFilter === 'todos' || item.type === ledgerTypeFilter;

      let matchesPeriod = true;
      if (ledgerPeriodFilter === 'mes') {
        matchesPeriod = (item.date || '').startsWith(currentMonthPrefix);
      } else if (ledgerPeriodFilter === 'trimestre') {
        matchesPeriod = (item.date || '') >= threeMonthsAgo;
      } else if (ledgerPeriodFilter === 'anio') {
        matchesPeriod = (item.date || '').startsWith(currentYear);
      }

      const matchesSearch =
        !term ||
        item.concept.toLowerCase().includes(term) ||
        item.detail.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term);

      return matchesType && matchesPeriod && matchesSearch;
    });
  }, [unifiedLedger, ledgerTypeFilter, ledgerPeriodFilter, ledgerSearch]);

  const ledgerTotals = useMemo(() => {
    const totalIncome = filteredLedger
      .filter((i) => i.type === 'ingreso')
      .reduce((sum, i) => sum + i.amount, 0);
    const totalOutflow = filteredLedger
      .filter((i) => i.type === 'egreso')
      .reduce((sum, i) => sum + i.amount, 0);
    const netBalance = totalIncome - totalOutflow;

    const ordinaryIncome = filteredLedger
      .filter((i) => i.category === 'Cuota Ordinaria')
      .reduce((sum, i) => sum + i.amount, 0);
    const coopIncome = filteredLedger
      .filter((i) => i.category === 'Cooperación Extraordinaria')
      .reduce((sum, i) => sum + i.amount, 0);

    return { totalIncome, totalOutflow, netBalance, ordinaryIncome, coopIncome };
  }, [filteredLedger]);

  // Guardar Gasto General de la Calle
  const handleSaveGeneralExpense = async (e) => {
    e.preventDefault();
    if (!supabase) return;

    const amountVal = parseFloat(genExpenseForm.amount);
    if (isNaN(amountVal) || amountVal <= 0) {
      notify('Ingresa un importe válido mayor a $0.', 'error');
      return;
    }

    setSavingGenExpense(true);
    try {
      let uploadedPath = null;
      if (genReceiptFile) {
        const cleanExt = genReceiptFile.name.split('.').pop() || 'jpg';
        const filePath = `generales/${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 8)}.${cleanExt}`;
        const { error: uploadError } = await supabase.storage
          .from('comprobantes_vecinales')
          .upload(filePath, genReceiptFile);
        if (uploadError) throw new Error(`Error subiendo comprobante: ${uploadError.message}`);
        uploadedPath = filePath;
      }

      const payload = {
        concept: genExpenseForm.concept.trim(),
        category: genExpenseForm.category,
        amount: amountVal,
        expense_date: genExpenseForm.expense_date || new Date().toISOString().slice(0, 10),
        vendor: genExpenseForm.vendor.trim() || null,
        receipt_url: uploadedPath,
        notes: genExpenseForm.notes.trim() || null
      };

      const { error } = await supabase.from('general_expenses').insert([payload]);
      if (error) throw error;

      await logAuditAction(
        'CREATE',
        'general_expenses',
        `Registró gasto general "${payload.concept}" ($${amountVal})`
      );
      notify('Gasto general registrado en el Libro Mayor.');
      setIsGenExpenseModalOpen(false);
      await fetchAllSystemData();
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setSavingGenExpense(false);
    }
  };

  // Exportar Libro Mayor a Excel
  const exportLedgerToExcel = () => {
    if (filteredLedger.length === 0) {
      notify('No hay movimientos financieros para exportar.', 'error');
      return;
    }

    const escapeHtml = (val) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const rowsHtml = filteredLedger
      .map(
        (m) => `
        <tr>
          <td>${escapeHtml(m.date)}</td>
          <td>${m.type === 'ingreso' ? 'INGRESO (+)' : 'EGRESO (-)'}</td>
          <td>${escapeHtml(m.category)}</td>
          <td>${escapeHtml(m.concept)}</td>
          <td>${escapeHtml(m.detail)}</td>
          <td>${m.type === 'ingreso' ? m.amount.toFixed(2) : (-m.amount).toFixed(2)}</td>
          <td>${m.receipt_url ? 'SÍ' : 'N/A'}</td>
        </tr>`
      )
      .join('');

    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8" /></head>
      <body>
        <h2>ESTADO FINANCIERO GENERAL DE LA CALLE</h2>
        <p><strong>Total Ingresos:</strong> $${ledgerTotals.totalIncome.toFixed(
          2
        )} | <strong>Total Egresos:</strong> $${ledgerTotals.totalOutflow.toFixed(
      2
    )} | <strong>Saldo Disponible:</strong> $${ledgerTotals.netBalance.toFixed(2)}</p>
        <table border="1">
          <thead>
            <tr style="background-color:#0f172a;color:#ffffff;font-weight:bold;">
              <th>Fecha</th><th>Tipo</th><th>Categoría</th><th>Concepto</th><th>Detalle / Vivienda / Proveedor</th><th>Monto ($)</th><th>Comprobante</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Historial_Financiero_Calle_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('Historial financiero exportado a Excel.');
  };

  // ============================================================================
  // LÓGICA DEL DASHBOARD EJECUTIVO Y REPORTES (ETAPA 5)
  // ============================================================================
  const dashboardMetrics = useMemo(() => {
    const totalHouses = enrichedHouses.length;
    const upToDateHouses = enrichedHouses.filter(
      (h) => h.paymentStatus.code === 'al_corriente'
    ).length;
    const pendingHouses = enrichedHouses.filter(
      (h) => h.paymentStatus.code === 'pendiente'
    ).length;
    const overdueHouses = enrichedHouses.filter(
      (h) => h.paymentStatus.code === 'adeudo'
    ).length;

    const compliancePct =
      totalHouses > 0 ? Math.round((upToDateHouses / totalHouses) * 100) : 0;

    const totalOrdinaryCollected = payments.reduce(
      (sum, p) => sum + Number(p.amount_paid || 0),
      0
    );
    const totalOrdinaryDue = payments.reduce(
      (sum, p) => sum + Number(p.amount_due || 0),
      0
    );
    const totalOrdinaryPending = Math.max(0, totalOrdinaryDue - totalOrdinaryCollected);

    const uniqueParticipatingHouseIds = new Set(contributions.map((c) => c.house_id));
    const coopParticipatingHouses = uniqueParticipatingHouseIds.size;

    const totalCoopCollected = contributions.reduce(
      (sum, c) => sum + Number(c.amount || 0),
      0
    );

    const highParticipationHouses = participationRanking.filter(
      (r) => r.activitiesCount > 0
    ).length;

    // Serie mensual para gráfica de barras (últimos 6 periodos registrados)
    const periodMap = {};
    payments.forEach((p) => {
      if (!periodMap[p.period]) {
        periodMap[p.period] = { period: p.period, collected: 0, pending: 0 };
      }
      const due = Number(p.amount_due || 0);
      const paid = Number(p.amount_paid || 0);
      periodMap[p.period].collected += paid;
      periodMap[p.period].pending += Math.max(0, due - paid);
    });

    const monthlySeries = Object.values(periodMap)
      .sort((a, b) => a.period.localeCompare(b.period))
      .slice(-6);

    const maxMonthlyVal = Math.max(
      1,
      ...monthlySeries.map((m) => m.collected + m.pending)
    );

    return {
      totalHouses,
      upToDateHouses,
      pendingHouses,
      overdueHouses,
      compliancePct,
      totalOrdinaryCollected,
      totalOrdinaryPending,
      coopParticipatingHouses,
      totalCoopCollected,
      highParticipationHouses,
      monthlySeries,
      maxMonthlyVal
    };
  }, [enrichedHouses, payments, contributions, participationRanking]);

  // Generación dinámica de filas según el tipo de reporte seleccionado
  const generatedReport = useMemo(() => {
    const conceptTerm = reportConcept.toLowerCase().trim();
    const currentPeriod = new Date().toISOString().slice(0, 7);
    const todayStr = new Date().toISOString().slice(0, 10);

    if (reportType === 'general_pagos') {
      const rows = payments
        .map((p) => {
          const house = houses.find((h) => h.id === p.house_id);
          const due = Number(p.amount_due || 0);
          const paid = Number(p.amount_paid || 0);
          const balance = Math.max(0, due - paid);
          let computedStatus = p.status;
          if (paid >= due && due > 0) computedStatus = 'pagado';
          else if (paid > 0 && paid < due)
            computedStatus = p.period < currentPeriod || p.due_date < todayStr ? 'vencido' : 'parcial';
          else if (paid === 0)
            computedStatus = p.period < currentPeriod || p.due_date < todayStr ? 'vencido' : 'pendiente';
          return {
            ...p,
            house_number: house?.house_number || 'N/A',
            owner_name: house?.owner_name || 'Vivienda eliminada',
            balance,
            computedStatus
          };
        })
        .filter((p) => {
          const mHouse = reportHouseId === 'todas' || p.house_id === reportHouseId;
          const mPeriod = reportPeriod === 'todos' || p.period === reportPeriod;
          const mConcept = !conceptTerm || p.concept.toLowerCase().includes(conceptTerm);
          const mFrom = !reportDateFrom || (p.payment_date && p.payment_date >= reportDateFrom);
          const mTo = !reportDateTo || (p.payment_date && p.payment_date <= reportDateTo);
          return mHouse && mPeriod && mConcept && mFrom && mTo;
        });
      return {
        title: 'Reporte General de Pagos y Cuotas',
        headers: ['Casa', 'Propietario', 'Periodo', 'Concepto', 'Cuota ($)', 'Pagado ($)', 'Saldo ($)', 'Estado'],
        rows: rows.map((r) => [
          `#${r.house_number}`,
          r.owner_name,
          formatPeriodLabel(r.period),
          r.concept,
          `$${formatCurrency(r.amount_due)}`,
          `$${formatCurrency(r.amount_paid)}`,
          `$${formatCurrency(r.balance)}`,
          r.computedStatus.toUpperCase()
        ])
      };
    }

    if (reportType === 'viviendas_adeudos') {
      const rows = enrichedHouses.filter(
        (h) =>
          h.paymentStatus.code === 'adeudo' &&
          (reportHouseId === 'todas' || h.id === reportHouseId)
      );
      return {
        title: 'Relación de Viviendas con Adeudos Vencidos',
        headers: ['Casa', 'Folio', 'Propietario', 'Teléfono', 'Meses Vencidos', 'Adeudo Total ($)'],
        rows: rows.map((h) => [
          `#${h.house_number}`,
          h.payment_folio,
          h.owner_name,
          h.primary_phone,
          h.paymentStatus.overdueMonths.map((m) => m.label).join(', '),
          `$${formatCurrency(h.paymentStatus.debtAmount)}`
        ])
      };
    }

    if (reportType === 'viviendas_corriente') {
      const rows = enrichedHouses.filter(
        (h) =>
          h.paymentStatus.code === 'al_corriente' &&
          (reportHouseId === 'todas' || h.id === reportHouseId)
      );
      return {
        title: 'Relación de Viviendas Al Corriente',
        headers: ['Casa', 'Folio', 'Propietario', 'Estado Vivienda', 'Total Histórico Pagado ($)'],
        rows: rows.map((h) => [
          `#${h.house_number}`,
          h.payment_folio,
          h.owner_name,
          h.status.toUpperCase(),
          `$${formatCurrency(h.paymentStatus.totalPaid)}`
        ])
      };
    }

    if (reportType === 'historial_ingresos') {
      const rows = unifiedLedger.filter((m) => {
        if (m.type !== 'ingreso') return false;
        const mConcept =
          !conceptTerm ||
          m.concept.toLowerCase().includes(conceptTerm) ||
          m.detail.toLowerCase().includes(conceptTerm);
        const mFrom = !reportDateFrom || (m.date && m.date >= reportDateFrom);
        const mTo = !reportDateTo || (m.date && m.date <= reportDateTo);
        return mConcept && mFrom && mTo;
      });
      return {
        title: 'Historial Detallado de Ingresos',
        headers: ['Fecha', 'Categoría', 'Concepto', 'Origen / Vivienda', 'Método', 'Importe ($)'],
        rows: rows.map((r) => [
          r.date,
          r.category,
          r.concept,
          r.detail,
          r.method.toUpperCase(),
          `$${formatCurrency(r.amount)}`
        ])
      };
    }

    if (reportType === 'recaudacion_mensual') {
      const map = {};
      payments.forEach((p) => {
        if (reportPeriod !== 'todos' && p.period !== reportPeriod) return;
        if (!map[p.period]) {
          map[p.period] = { period: p.period, expected: 0, collected: 0, countPaid: 0 };
        }
        map[p.period].expected += Number(p.amount_due || 0);
        map[p.period].collected += Number(p.amount_paid || 0);
        if (Number(p.amount_paid || 0) >= Number(p.amount_due || 0)) {
          map[p.period].countPaid += 1;
        }
      });
      const rows = Object.values(map).sort((a, b) => b.period.localeCompare(a.period));
      return {
        title: 'Comparativo de Recaudación Mensual por Periodo',
        headers: ['Periodo', 'Meta Esperada ($)', 'Recaudado ($)', 'Pendiente ($)', '% Cumplimiento'],
        rows: rows.map((r) => {
          const pending = Math.max(0, r.expected - r.collected);
          const pct = r.expected > 0 ? Math.round((r.collected / r.expected) * 100) : 0;
          return [
            formatPeriodLabel(r.period),
            `$${formatCurrency(r.expected)}`,
            `$${formatCurrency(r.collected)}`,
            `$${formatCurrency(pending)}`,
            `${pct}%`
          ];
        })
      };
    }

    if (reportType === 'reporte_cooperaciones') {
      return {
        title: 'Resumen Financiero por Cooperación y Evento',
        headers: ['Proyecto / Evento', 'Estado', 'Casas Part.', 'Recaudado ($)', 'Gastado ($)', 'Saldo Disponible ($)'],
        rows: enrichedProjects.map((p) => [
          p.title,
          p.status.toUpperCase(),
          `${p.participatingHousesCount} / ${houses.length}`,
          `$${formatCurrency(p.totalCollected)}`,
          `$${formatCurrency(p.totalSpent)}`,
          `$${formatCurrency(p.availableBalance)}`
        ])
      };
    }

    // reporte_participacion
    const rows = participationRanking.filter(
      (r) => reportHouseId === 'todas' || r.id === reportHouseId
    );
    return {
      title: 'Reporte de Participación y Compromiso Vecinal',
      headers: ['Posición', 'Casa', 'Propietario', 'Actividades Apoyadas', '% Constancia', 'Aporte Económico ($)', 'Última Actividad'],
      rows: rows.map((r, idx) => [
        `#${idx + 1}`,
        `Casa #${r.house_number}`,
        r.owner_name,
        `${r.activitiesCount} actividad(es)`,
        `${r.consistencyPct}%`,
        `$${formatCurrency(r.totalDonated)}`,
        r.lastParticipation || 'Sin registro'
      ])
    };
  }, [
    reportType,
    reportDateFrom,
    reportDateTo,
    reportPeriod,
    reportHouseId,
    reportConcept,
    payments,
    houses,
    enrichedHouses,
    unifiedLedger,
    enrichedProjects,
    participationRanking
  ]);

  const exportGeneratedReportToExcel = () => {
    if (generatedReport.rows.length === 0) {
      notify('No hay datos en el reporte actual para exportar.', 'error');
      return;
    }

    const escapeHtml = (val) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const rowsHtml = generatedReport.rows
      .map(
        (row) =>
          `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`
      )
      .join('');

    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8" /></head>
      <body>
        <h2>${escapeHtml(generatedReport.title)}</h2>
        <p>Generado el: ${new Date().toLocaleString('es-MX')}</p>
        <table border="1">
          <thead>
            <tr style="background-color:#0f172a;color:#ffffff;font-weight:bold;">
              ${generatedReport.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Reporte_${reportType}_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('Reporte descargado en Excel.');
  };

  // Descargar Respaldo Completo de la Base de Datos (JSON)
  const handleDownloadFullBackup = () => {
    const backupPayload = {
      exported_at: new Date().toISOString(),
      exported_by: session?.user?.email || 'admin',
      version: '1.0',
      data: {
        houses,
        ordinary_payments: payments,
        projects,
        project_contributions: contributions,
        project_expenses: projectExpenses,
        general_expenses: generalExpenses
      }
    };

    const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Respaldo_Vecinal_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    logAuditAction('CREATE', 'backup', 'Descargó respaldo completo del sistema (.JSON)');
    notify('Respaldo completo descargado correctamente.');
  };

  // Restaurar Viviendas Faltantes desde Archivo de Respaldo JSON
  const handleRestoreBackupFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;

    setIsRestoringBackup(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed?.data?.houses || !Array.isArray(parsed.data.houses)) {
        throw new Error('El archivo seleccionado no tiene el formato de respaldo válido.');
      }

      const existingNumbers = new Set(houses.map((h) => h.house_number.toLowerCase()));
      const housesToRestore = parsed.data.houses
        .filter((h) => !existingNumbers.has(String(h.house_number).toLowerCase()))
        .map(({ house_number, owner_name, resident_name, primary_phone, secondary_phone, payment_folio, status, notes }) => ({
          house_number,
          owner_name,
          resident_name: resident_name || null,
          primary_phone,
          secondary_phone: secondary_phone || null,
          payment_folio,
          status: status || 'habitada',
          notes: notes || null
        }));

      if (housesToRestore.length === 0) {
        notify('Todas las viviendas del respaldo ya existen actualmente en tu base de datos.');
      } else {
        const { error } = await supabase.from('houses').insert(housesToRestore);
        if (error) throw error;
        await logAuditAction(
          'CREATE',
          'backup',
          `Restauró ${housesToRestore.length} vivienda(s) desde respaldo JSON`
        );
        notify(`Se restauraron ${housesToRestore.length} vivienda(s) desde el respaldo.`);
        await fetchAllSystemData();
      }
    } catch (err) {
      notify(`Error al restaurar respaldo: ${err.message}`, 'error');
    } finally {
      setIsRestoringBackup(false);
      e.target.value = '';
    }
  };

  // ============================================================================
  // ACCIONES CRUD DE COOPERACIONES, APORTACIONES Y GASTOS (ETAPA 3)
  // ============================================================================
  const openNewProjectModal = () => {
    setEditingProject(null);
    setProjectForm({
      title: '',
      description: '',
      start_date: new Date().toISOString().slice(0, 10),
      deadline: '',
      financial_goal: '',
      suggested_amount: '',
      status: 'activa'
    });
    setIsProjectModalOpen(true);
  };

  const openEditProjectModal = (proj) => {
    setEditingProject(proj);
    setProjectForm({
      title: proj.title,
      description: proj.description || '',
      start_date: proj.start_date || new Date().toISOString().slice(0, 10),
      deadline: proj.deadline || '',
      financial_goal: proj.financial_goal ? String(proj.financial_goal) : '',
      suggested_amount: proj.suggested_amount ? String(proj.suggested_amount) : '',
      status: proj.status
    });
    setIsProjectModalOpen(true);
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    if (!supabase || !projectForm.title.trim()) return;

    setSavingProject(true);
    try {
      const payload = {
        title: projectForm.title.trim(),
        description: projectForm.description.trim() || null,
        start_date: projectForm.start_date || new Date().toISOString().slice(0, 10),
        deadline: projectForm.deadline || null,
        financial_goal: projectForm.financial_goal ? parseFloat(projectForm.financial_goal) : null,
        suggested_amount: projectForm.suggested_amount ? parseFloat(projectForm.suggested_amount) : null,
        status: projectForm.status
      };

      if (editingProject) {
        const { error } = await supabase.from('projects').update(payload).eq('id', editingProject.id);
        if (error) throw error;
        await logAuditAction('UPDATE', 'projects', `Actualizó proyecto "${payload.title}" (${payload.status})`);
        notify('Cooperación / proyecto actualizado.');
      } else {
        const { data, error } = await supabase.from('projects').insert([payload]);
        if (error) throw error;
        await logAuditAction('CREATE', 'projects', `Creó cooperación "${payload.title}"`);
        notify('Nueva cooperación creada correctamente.');
        if (data && data[0]) {
          setSelectedProjectId(data[0].id);
        }
      }

      setIsProjectModalOpen(false);
      await fetchAllSystemData();
    } catch (error) {
      notify(`Error al guardar proyecto: ${error.message}`, 'error');
    } finally {
      setSavingProject(false);
    }
  };

  const openNewContributionModal = () => {
    if (!activeProjectDetail) return;
    if (houses.length === 0) {
      notify('Primero debes registrar viviendas en el Directorio.', 'error');
      return;
    }
    setContributionForm({
      house_id: houses[0].id,
      contribution_type: 'economica',
      amount: activeProjectDetail.suggested_amount ? String(activeProjectDetail.suggested_amount) : '',
      contribution_date: new Date().toISOString().slice(0, 10),
      payment_method: 'efectivo',
      reference_folio: '',
      notes: ''
    });
    setIsContributionModalOpen(true);
  };

  const handleSaveContribution = async (e) => {
    e.preventDefault();
    if (!supabase || !activeProjectDetail || !contributionForm.house_id) return;

    const amountVal =
      contributionForm.contribution_type === 'economica'
        ? parseFloat(contributionForm.amount || '0')
        : parseFloat(contributionForm.amount || '0');

    if (contributionForm.contribution_type === 'economica' && (isNaN(amountVal) || amountVal <= 0)) {
      notify('Para aportación económica, ingresa un importe mayor a $0.', 'error');
      return;
    }

    setSavingContribution(true);
    try {
      const targetHouse = houses.find((h) => h.id === contributionForm.house_id);
      const payload = {
        project_id: activeProjectDetail.id,
        house_id: contributionForm.house_id,
        amount: isNaN(amountVal) ? 0 : amountVal,
        contribution_type: contributionForm.contribution_type,
        contribution_date: contributionForm.contribution_date || new Date().toISOString().slice(0, 10),
        payment_method:
          contributionForm.contribution_type === 'economica'
            ? contributionForm.payment_method
            : 'especie',
        reference_folio: contributionForm.reference_folio.trim() || null,
        notes: contributionForm.notes.trim() || null
      };

      const { error } = await supabase.from('project_contributions').insert([payload]);
      if (error) throw error;

      await logAuditAction(
        'CREATE',
        'project_contributions',
        `Aportación de Casa #${targetHouse?.house_number} ($${amountVal}) en "${activeProjectDetail.title}"`
      );
      notify(`Aportación de Casa #${targetHouse?.house_number} registrada.`);
      setIsContributionModalOpen(false);
      await fetchAllSystemData();
    } catch (error) {
      notify(`Error al registrar aportación: ${error.message}`, 'error');
    } finally {
      setSavingContribution(false);
    }
  };

  const openNewExpenseModal = () => {
    if (!activeProjectDetail) return;
    setReceiptFile(null);
    setExpenseForm({
      concept: '',
      description: '',
      amount: '',
      expense_date: new Date().toISOString().slice(0, 10),
      vendor: '',
      invoice_number: '',
      notes: ''
    });
    setIsExpenseModalOpen(true);
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    if (!supabase || !activeProjectDetail) return;

    const amountVal = parseFloat(expenseForm.amount);
    if (isNaN(amountVal) || amountVal <= 0) {
      notify('El importe del gasto debe ser mayor a $0.', 'error');
      return;
    }

    setSavingExpense(true);
    try {
      let uploadedPath = null;

      // Subir foto o PDF del ticket a Supabase Storage si se adjuntó
      if (receiptFile) {
        const cleanExt = receiptFile.name.split('.').pop() || 'jpg';
        const filePath = `${activeProjectDetail.id}/${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 8)}.${cleanExt}`;

        const { error: uploadError } = await supabase.storage
          .from('comprobantes_vecinales')
          .upload(filePath, receiptFile);

        if (uploadError) {
          throw new Error(`Error subiendo ticket: ${uploadError.message}`);
        }
        uploadedPath = filePath;
      }

      const payload = {
        project_id: activeProjectDetail.id,
        concept: expenseForm.concept.trim(),
        description: expenseForm.description.trim() || null,
        amount: amountVal,
        expense_date: expenseForm.expense_date || new Date().toISOString().slice(0, 10),
        vendor: expenseForm.vendor.trim() || null,
        invoice_number: expenseForm.invoice_number.trim() || null,
        receipt_url: uploadedPath,
        notes: expenseForm.notes.trim() || null
      };

      const { error } = await supabase.from('project_expenses').insert([payload]);
      if (error) throw error;

      await logAuditAction(
        'CREATE',
        'project_expenses',
        `Registró gasto "${payload.concept}" ($${amountVal}) en "${activeProjectDetail.title}"`
      );
      notify('Gasto y comprobante guardados correctamente.');
      setIsExpenseModalOpen(false);
      await fetchAllSystemData();
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setSavingExpense(false);
    }
  };

  // Abrir visor de ticket firmado desde Supabase Storage
  const handleViewReceipt = async (expense) => {
    if (!supabase || !expense.receipt_url) return;
    try {
      const { data, error } = await supabase.storage
        .from('comprobantes_vecinales')
        .createSignedUrl(expense.receipt_url, 3600);

      if (error) throw error;
      const isPdf = expense.receipt_url.toLowerCase().endsWith('.pdf');
      setViewingReceipt({
        title: `${expense.concept} — $${formatCurrency(expense.amount)}`,
        vendor: expense.vendor,
        date: expense.expense_date,
        url: data.signedUrl,
        isPdf
      });
    } catch (error) {
      notify(`No se pudo cargar el comprobante: ${error.message}`, 'error');
    }
  };

  // Generar texto formateado para WhatsApp
  const handleCopyWhatsAppReport = (proj) => {
    const lines = [
      `📋 *REPORTE DE TRANSPARENCIA VECINAL*`,
      `📌 *Proyecto:* ${proj.title}`,
      proj.description ? `📝 *Objetivo:* ${proj.description}` : null,
      `📊 *Estado:* ${proj.status.toUpperCase()}`,
      ``,
      `💰 *RESUMEN FINANCIERO*`,
      `✅ Total Recaudado: $${formatCurrency(proj.totalCollected)}`,
      `💸 Total Gastado: $${formatCurrency(proj.totalSpent)}`,
      `💵 *Saldo Disponible: $${formatCurrency(proj.availableBalance)}*`,
      `🏠 Casas Participantes: ${proj.participatingHousesCount} de ${houses.length}`,
      ``,
      `📥 *APORTACIONES RECIBIDAS (${proj.contributions.length})*`,
      ...(proj.contributions.length > 0
        ? proj.contributions.map(
            (c) =>
              `• Casa #${c.house_number} (${c.owner_name}): ${
                c.contribution_type === 'economica'
                  ? `$${formatCurrency(c.amount)}`
                  : `Apoyo en ${c.contribution_type.replace('_', ' ')}${
                      Number(c.amount) > 0 ? ` ($${formatCurrency(c.amount)})` : ''
                    }`
              }`
          )
        : ['• Sin aportaciones registradas aún']),
      ``,
      `🧾 *DESGLOSE DE GASTOS (${proj.expenses.length})*`,
      ...(proj.expenses.length > 0
        ? proj.expenses.map(
            (e) =>
              `• ${e.concept}${e.vendor ? ` (${e.vendor})` : ''}: $${formatCurrency(e.amount)}${
                e.receipt_url ? ' [Con Ticket]' : ''
              }`
          )
        : ['• Sin gastos registrados aún']),
      ``,
      `_Generado desde el Sistema de Administración Vecinal_`
    ].filter((l) => l !== null);

    navigator.clipboard.writeText(lines.join('\n'));
    notify('¡Reporte copiado! Listo para pegar en el grupo de WhatsApp.');
  };

  // Exportar Reporte de Proyecto a Excel
  const exportProjectToExcel = (proj) => {
    const escapeHtml = (val) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const contribRows = proj.contributions
      .map(
        (c) => `
        <tr>
          <td>Casa #${escapeHtml(c.house_number)}</td>
          <td>${escapeHtml(c.owner_name)}</td>
          <td>${escapeHtml(c.contribution_type.toUpperCase())}</td>
          <td>${Number(c.amount).toFixed(2)}</td>
          <td>${escapeHtml(c.contribution_date)}</td>
          <td>${escapeHtml(c.payment_method || '')}</td>
          <td>${escapeHtml(c.notes || '')}</td>
        </tr>`
      )
      .join('');

    const expenseRows = proj.expenses
      .map(
        (e) => `
        <tr>
          <td>${escapeHtml(e.concept)}</td>
          <td>${escapeHtml(e.vendor || 'N/A')}</td>
          <td>${escapeHtml(e.invoice_number || 'N/A')}</td>
          <td>${Number(e.amount).toFixed(2)}</td>
          <td>${escapeHtml(e.expense_date)}</td>
          <td>${e.receipt_url ? 'SÍ' : 'NO'}</td>
          <td>${escapeHtml(e.description || e.notes || '')}</td>
        </tr>`
      )
      .join('');

    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8" /></head>
      <body>
        <h2>REPORTE FINANCIERO DE COOPERACIÓN: ${escapeHtml(proj.title)}</h2>
        <p><strong>Descripción:</strong> ${escapeHtml(proj.description || 'N/A')}</p>
        <table border="1" style="margin-bottom:20px;">
          <tr style="background-color:#0f172a;color:#ffffff;font-weight:bold;">
            <th>Total Recaudado ($)</th>
            <th>Total Gastado ($)</th>
            <th>Saldo Disponible ($)</th>
            <th>Casas Participantes</th>
          </tr>
          <tr>
            <td>${proj.totalCollected.toFixed(2)}</td>
            <td>${proj.totalSpent.toFixed(2)}</td>
            <td>${proj.availableBalance.toFixed(2)}</td>
            <td>${proj.participatingHousesCount} de ${houses.length}</td>
          </tr>
        </table>

        <h3>1. RELACIÓN DE APORTACIONES</h3>
        <table border="1" style="margin-bottom:20px;">
          <thead>
            <tr style="background-color:#065f46;color:#ffffff;font-weight:bold;">
              <th>Casa</th><th>Vecino</th><th>Tipo</th><th>Importe ($)</th><th>Fecha</th><th>Método</th><th>Observaciones</th>
            </tr>
          </thead>
          <tbody>${contribRows}</tbody>
        </table>

        <h3>2. DESGLOSE DE GASTOS Y COMPROBANTES</h3>
        <table border="1">
          <thead>
            <tr style="background-color:#9f1239;color:#ffffff;font-weight:bold;">
              <th>Concepto</th><th>Proveedor</th><th>Factura/Ticket</th><th>Importe ($)</th><th>Fecha</th><th>Comprobante Adjunto</th><th>Detalle</th>
            </tr>
          </thead>
          <tbody>${expenseRows}</tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Transparencia_${proj.title.replace(/\s+/g, '_')}_${new Date()
      .toISOString()
      .slice(0, 10)}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('Reporte financiero del proyecto descargado en Excel.');
  };

  // ============================================================================
  // ACCIONES CRUD DE VIVIENDAS (CREAR, EDITAR, ELIMINAR)
  // ============================================================================
  const openNewHouseModal = () => {
    setEditingHouse(null);
    setFormErrors({});
    const nextNum = houses.length + 1;
    setHouseForm({
      house_number: '',
      owner_name: '',
      resident_name: '',
      primary_phone: '',
      secondary_phone: '',
      payment_folio: `FOL-${String(nextNum).padStart(3, '0')}`,
      status: 'habitada',
      notes: ''
    });
    setIsHouseModalOpen(true);
  };

  const openEditHouseModal = (house) => {
    setEditingHouse(house);
    setFormErrors({});
    setHouseForm({
      house_number: house.house_number,
      owner_name: house.owner_name,
      resident_name: house.resident_name || '',
      primary_phone: house.primary_phone,
      secondary_phone: house.secondary_phone || '',
      payment_folio: house.payment_folio,
      status: house.status,
      notes: house.notes || ''
    });
    setIsHouseModalOpen(true);
  };

  const validateHouseForm = () => {
    const errors = {};
    if (!houseForm.house_number.trim()) errors.house_number = 'El número de casa es obligatorio.';
    if (!houseForm.owner_name.trim()) errors.owner_name = 'El nombre del propietario es obligatorio.';
    if (!houseForm.primary_phone.trim()) errors.primary_phone = 'El teléfono principal es obligatorio.';
    if (!houseForm.payment_folio.trim()) errors.payment_folio = 'El folio de pago es obligatorio.';

    const duplicateHouse = houses.find(
      (h) =>
        h.house_number.toLowerCase() === houseForm.house_number.trim().toLowerCase() &&
        h.id !== editingHouse?.id
    );
    if (duplicateHouse) errors.house_number = 'Este número de casa ya está registrado.';

    const duplicateFolio = houses.find(
      (h) =>
        h.payment_folio.toLowerCase() === houseForm.payment_folio.trim().toLowerCase() &&
        h.id !== editingHouse?.id
    );
    if (duplicateFolio) errors.payment_folio = 'Este folio ya pertenece a otra vivienda.';

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveHouse = async (e) => {
    e.preventDefault();
    if (!validateHouseForm() || !supabase) return;

    setSavingHouse(true);
    try {
      const payload = {
        house_number: houseForm.house_number.trim(),
        owner_name: houseForm.owner_name.trim(),
        resident_name: houseForm.resident_name.trim() || null,
        primary_phone: houseForm.primary_phone.trim(),
        secondary_phone: houseForm.secondary_phone.trim() || null,
        payment_folio: houseForm.payment_folio.trim().toUpperCase(),
        status: houseForm.status,
        notes: houseForm.notes.trim() || null,
        updated_at: new Date().toISOString()
      };

      if (editingHouse) {
        const { error } = await supabase.from('houses').update(payload).eq('id', editingHouse.id);
        if (error) throw error;
        await logAuditAction(
          'UPDATE',
          'houses',
          `Editó vivienda #${payload.house_number} (${payload.owner_name})`
        );
        notify(`Vivienda #${payload.house_number} actualizada correctamente.`);
      } else {
        const { error } = await supabase.from('houses').insert([payload]);
        if (error) throw error;
        await logAuditAction(
          'CREATE',
          'houses',
          `Registró vivienda #${payload.house_number} (${payload.owner_name})`
        );
        notify(`Vivienda #${payload.house_number} registrada con éxito.`);
      }

      setIsHouseModalOpen(false);
      await fetchAllSystemData();
    } catch (error) {
      notify(`Error al guardar: ${error.message}`, 'error');
    } finally {
      setSavingHouse(false);
    }
  };

  // ============================================================================
  // ACCIONES CRUD Y AUTOMATIZACIONES DE CONTROL DE PAGOS (ETAPA 2)
  // ============================================================================
  const availablePeriods = useMemo(() => {
    const set = new Set(payments.map((p) => p.period));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [payments]);

  const enrichedPayments = useMemo(() => {
    const currentPeriod = new Date().toISOString().slice(0, 7);
    const todayStr = new Date().toISOString().slice(0, 10);

    return payments.map((p) => {
      const house = houses.find((h) => h.id === p.house_id);
      const due = Number(p.amount_due || 0);
      const paid = Number(p.amount_paid || 0);
      const balance = Math.max(0, due - paid);

      // Determinación automática de estado visual
      let computedStatus = p.status;
      if (paid >= due && due > 0) {
        computedStatus = 'pagado';
      } else if (paid > 0 && paid < due) {
        computedStatus = p.period < currentPeriod || p.due_date < todayStr ? 'vencido' : 'parcial';
      } else if (paid === 0) {
        computedStatus = p.period < currentPeriod || p.due_date < todayStr ? 'vencido' : 'pendiente';
      }

      return {
        ...p,
        house_number: house?.house_number || 'N/A',
        owner_name: house?.owner_name || 'Vivienda eliminada',
        payment_folio: house?.payment_folio || '—',
        balance,
        computedStatus
      };
    });
  }, [payments, houses]);

  const filteredPayments = useMemo(() => {
    const term = paymentSearch.toLowerCase().trim();
    return enrichedPayments.filter((p) => {
      const matchesSearch =
        !term ||
        p.house_number.toLowerCase().includes(term) ||
        p.owner_name.toLowerCase().includes(term) ||
        p.payment_folio.toLowerCase().includes(term) ||
        p.concept.toLowerCase().includes(term);

      const matchesPeriod =
        paymentPeriodFilter === 'todos' || p.period === paymentPeriodFilter;

      const matchesStatus =
        paymentStatusFilter === 'todos' || p.computedStatus === paymentStatusFilter;

      return matchesSearch && matchesPeriod && matchesStatus;
    });
  }, [enrichedPayments, paymentSearch, paymentPeriodFilter, paymentStatusFilter]);

  const paymentSummaryStats = useMemo(() => {
    const targetList =
      paymentPeriodFilter === 'todos'
        ? enrichedPayments
        : enrichedPayments.filter((p) => p.period === paymentPeriodFilter);

    const totalExpected = targetList.reduce((acc, p) => acc + Number(p.amount_due || 0), 0);
    const totalCollected = targetList.reduce((acc, p) => acc + Number(p.amount_paid || 0), 0);
    const totalPending = Math.max(0, totalExpected - totalCollected);
    const overdueCount = targetList.filter((p) => p.computedStatus === 'vencido').length;

    return { totalExpected, totalCollected, totalPending, overdueCount };
  }, [enrichedPayments, paymentPeriodFilter]);

  // Calcular automáticamente estado y fecha al cambiar importes en formulario de pago
  const updatePaymentFormAmounts = (newDueStr, newPaidStr, currentForm) => {
    const due = parseFloat(newDueStr) || 0;
    const paid = parseFloat(newPaidStr) || 0;
    const currentPeriod = new Date().toISOString().slice(0, 7);
    let autoStatus = 'pendiente';

    if (paid >= due && due > 0) {
      autoStatus = 'pagado';
    } else if (paid > 0 && paid < due) {
      autoStatus = currentForm.period < currentPeriod ? 'vencido' : 'parcial';
    } else {
      autoStatus = currentForm.period < currentPeriod ? 'vencido' : 'pendiente';
    }

    return {
      ...currentForm,
      amount_due: newDueStr,
      amount_paid: newPaidStr,
      status: autoStatus,
      payment_date:
        paid > 0 && !currentForm.payment_date
          ? new Date().toISOString().slice(0, 10)
          : paid === 0
          ? ''
          : currentForm.payment_date
    };
  };

  // Verificar duplicados en tiempo real al elegir casa/concepto/periodo
  const checkDuplicatePayment = (houseId, concept, period, ignoreId = null) => {
    if (!houseId || !concept || !period) {
      setDuplicateWarning(null);
      return;
    }
    const existing = payments.find(
      (p) =>
        p.house_id === houseId &&
        p.period === period &&
        p.concept.toLowerCase().trim() === concept.toLowerCase().trim() &&
        p.id !== ignoreId
    );
    if (existing) {
      setDuplicateWarning(
        `Advertencia: Ya existe un registro de "${existing.concept}" para el periodo ${formatPeriodLabel(
          existing.period
        )} en esta casa (Pagado: $${formatCurrency(existing.amount_paid)} de $${formatCurrency(
          existing.amount_due
        )}).`
      );
    } else {
      setDuplicateWarning(null);
    }
  };

  const openNewPaymentModal = (preselectedHouseId = '', defaultUnpaid = false) => {
    if (houses.length === 0) {
      notify('Primero debes registrar al menos una vivienda en el Directorio.', 'error');
      setActiveTab('directorio');
      return;
    }
    setEditingPayment(null);
    const defaultHouseId = preselectedHouseId || houses[0].id;
    const currentPeriod = new Date().toISOString().slice(0, 7);
    const initialForm = {
      house_id: defaultHouseId,
      concept: 'Cuota de Mantenimiento',
      period: currentPeriod,
      amount_due: '200',
      amount_paid: defaultUnpaid ? '0' : '200',
      due_date: `${currentPeriod}-10`,
      payment_date: defaultUnpaid ? '' : new Date().toISOString().slice(0, 10),
      payment_method: 'efectivo',
      status: defaultUnpaid ? 'pendiente' : 'pagado',
      notes: ''
    };
    setPaymentForm(initialForm);
    checkDuplicatePayment(defaultHouseId, initialForm.concept, currentPeriod, null);
    setIsPaymentModalOpen(true);
  };

  const openEditPaymentModal = (payment) => {
    setEditingPayment(payment);
    setPaymentForm({
      house_id: payment.house_id,
      concept: payment.concept,
      period: payment.period,
      amount_due: String(payment.amount_due),
      amount_paid: String(payment.amount_paid),
      due_date: payment.due_date || `${payment.period}-10`,
      payment_date: payment.payment_date || '',
      payment_method: payment.payment_method || 'efectivo',
      status: payment.status,
      notes: payment.notes || ''
    });
    checkDuplicatePayment(payment.house_id, payment.concept, payment.period, payment.id);
    setIsPaymentModalOpen(true);
  };

  const handleSavePayment = async (e) => {
    e.preventDefault();
    if (!supabase || !paymentForm.house_id) return;

    const due = parseFloat(paymentForm.amount_due);
    const paid = parseFloat(paymentForm.amount_paid);

    if (isNaN(due) || due <= 0) {
      notify('El importe a pagar debe ser mayor a $0.', 'error');
      return;
    }
    if (isNaN(paid) || paid < 0) {
      notify('El importe pagado no puede ser negativo.', 'error');
      return;
    }

    setSavingPayment(true);
    try {
      const targetHouse = houses.find((h) => h.id === paymentForm.house_id);
      const payload = {
        house_id: paymentForm.house_id,
        concept: paymentForm.concept.trim(),
        period: paymentForm.period,
        amount_due: due,
        amount_paid: paid,
        due_date: paymentForm.due_date || `${paymentForm.period}-10`,
        payment_date: paid > 0 ? paymentForm.payment_date || new Date().toISOString().slice(0, 10) : null,
        payment_method: paid > 0 ? paymentForm.payment_method : null,
        status: paymentForm.status,
        notes: paymentForm.notes.trim() || null
      };

      if (editingPayment) {
        const { error } = await supabase
          .from('ordinary_payments')
          .update(payload)
          .eq('id', editingPayment.id);
        if (error) throw error;
        await logAuditAction(
          'UPDATE',
          'ordinary_payments',
          `Actualizó pago (${payload.concept} - ${payload.period}) de Casa #${targetHouse?.house_number}: $${paid}/$${due}`
        );
        notify('Registro de pago actualizado correctamente.');
      } else {
        const { error } = await supabase.from('ordinary_payments').insert([payload]);
        if (error) throw error;
        await logAuditAction(
          'CREATE',
          'ordinary_payments',
          `Registró ${payload.concept} (${payload.period}) para Casa #${targetHouse?.house_number}: $${paid}/$${due}`
        );
        notify('Movimiento registrado en el control de pagos.');
      }

      setIsPaymentModalOpen(false);
      await fetchAllSystemData();
    } catch (error) {
      notify(`Error al guardar pago: ${error.message}`, 'error');
    } finally {
      setSavingPayment(false);
    }
  };

  // Generación masiva de cuota mensual para todas las casas
  const handleBulkGenerateCharges = async (e) => {
    e.preventDefault();
    if (!supabase || houses.length === 0) return;

    const amount = parseFloat(bulkForm.amount_due);
    if (isNaN(amount) || amount <= 0) {
      notify('Ingresa un importe válido mayor a $0.', 'error');
      return;
    }

    const candidateHouses = bulkForm.onlyActiveHouses
      ? houses.filter((h) => h.status === 'habitada' || h.status === 'rentada')
      : houses;

    // Filtrar las que YA tienen registrado ese mismo concepto y periodo para no duplicar
    const housesWithoutCharge = candidateHouses.filter(
      (h) =>
        !payments.some(
          (p) =>
            p.house_id === h.id &&
            p.period === bulkForm.period &&
            p.concept.toLowerCase().trim() === bulkForm.concept.toLowerCase().trim()
        )
    );

    if (housesWithoutCharge.length === 0) {
      notify('Todas las viviendas seleccionadas ya tienen generada esta cuota para ese periodo.', 'error');
      return;
    }

    setIsGeneratingBulk(true);
    try {
      const currentPeriod = new Date().toISOString().slice(0, 7);
      const initialStatus = bulkForm.period < currentPeriod ? 'vencido' : 'pendiente';

      const rowsToInsert = housesWithoutCharge.map((h) => ({
        house_id: h.id,
        concept: bulkForm.concept.trim(),
        period: bulkForm.period,
        amount_due: amount,
        amount_paid: 0,
        due_date: bulkForm.due_date || `${bulkForm.period}-10`,
        status: initialStatus,
        notes: 'Cuota generada en lote'
      }));

      const { error } = await supabase.from('ordinary_payments').insert(rowsToInsert);
      if (error) throw error;

      await logAuditAction(
        'CREATE',
        'ordinary_payments',
        `Generó cuota masiva "${bulkForm.concept}" (${bulkForm.period}) para ${rowsToInsert.length} viviendas`
      );

      notify(`Se generaron ${rowsToInsert.length} cargos pendientes para ${formatPeriodLabel(bulkForm.period)}.`);
      setIsBulkModalOpen(false);
      await fetchAllSystemData();
    } catch (error) {
      notify(`Error en generación masiva: ${error.message}`, 'error');
    } finally {
      setIsGeneratingBulk(false);
    }
  };

  // Liquidación rápida con 1 clic desde la tabla
  const handleQuickMarkPaid = async (payment) => {
    if (!supabase) return;
    try {
      const today = new Date().toISOString().slice(0, 10);
      const { error } = await supabase
        .from('ordinary_payments')
        .update({
          amount_paid: payment.amount_due,
          status: 'pagado',
          payment_date: today,
          payment_method: payment.payment_method || 'efectivo'
        })
        .eq('id', payment.id);

      if (error) throw error;

      await logAuditAction(
        'UPDATE',
        'ordinary_payments',
        `Liquidó pago de Casa #${payment.house_number} (${payment.concept} - ${payment.period})`
      );
      notify(`Pago de Casa #${payment.house_number} marcado como PAGADO.`);
      await fetchAllSystemData();
    } catch (error) {
      notify(`Error al liquidar pago: ${error.message}`, 'error');
    }
  };

  // Eliminación segura (Vivienda o Pago)
  const handleConfirmDelete = async () => {
    if (!deleteTarget || !supabase) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.type === 'house') {
        const h = deleteTarget.item;
        const { error } = await supabase.from('houses').delete().eq('id', h.id);
        if (error) throw error;
        await logAuditAction('DELETE', 'houses', `Eliminó vivienda #${h.house_number} (${h.owner_name})`);
        notify(`Vivienda #${h.house_number} eliminada.`);
      } else if (deleteTarget.type === 'payment') {
        const p = deleteTarget.item;
        const { error } = await supabase.from('ordinary_payments').delete().eq('id', p.id);
        if (error) throw error;
        await logAuditAction(
          'DELETE',
          'ordinary_payments',
          `Eliminó pago (${p.concept} - ${p.period}) de Casa #${p.house_number}`
        );
        notify('Registro de pago eliminado.');
      } else if (deleteTarget.type === 'project') {
        const proj = deleteTarget.item;
        const { error } = await supabase.from('projects').delete().eq('id', proj.id);
        if (error) throw error;
        await logAuditAction('DELETE', 'projects', `Eliminó cooperación "${proj.title}"`);
        if (selectedProjectId === proj.id) setSelectedProjectId(null);
        notify('Proyecto eliminado.');
      } else if (deleteTarget.type === 'contribution') {
        const c = deleteTarget.item;
        const { error } = await supabase.from('project_contributions').delete().eq('id', c.id);
        if (error) throw error;
        await logAuditAction(
          'DELETE',
          'project_contributions',
          `Eliminó aportación de Casa #${c.house_number} ($${c.amount})`
        );
        notify('Aportación eliminada.');
      } else if (deleteTarget.type === 'expense') {
        const exp = deleteTarget.item;
        const { error } = await supabase.from('project_expenses').delete().eq('id', exp.id);
        if (error) throw error;
        await logAuditAction(
          'DELETE',
          'project_expenses',
          `Eliminó gasto "${exp.concept}" ($${exp.amount})`
        );
        notify('Gasto eliminado.');
      } else if (deleteTarget.type === 'general_expense') {
        const gexp = deleteTarget.item;
        const { error } = await supabase.from('general_expenses').delete().eq('id', gexp.id);
        if (error) throw error;
        await logAuditAction(
          'DELETE',
          'general_expenses',
          `Eliminó gasto general "${gexp.concept}" ($${gexp.amount})`
        );
        notify('Gasto general eliminado.');
      }

      setDeleteTarget(null);
      await fetchAllSystemData();
    } catch (error) {
      notify(`Error al eliminar: ${error.message}`, 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // Enmascarar teléfono por privacidad
  const maskPhone = (phone) => {
    if (!phone) return '—';
    if (showPhones) return phone;
    const digits = phone.replace(/\s+/g, '');
    if (digits.length <= 4) return '****';
    return `${digits.slice(0, 2)}••••${digits.slice(-2)}`;
  };

  // Exportar Directorio de Viviendas a Excel
  const exportDirectoryToExcel = () => {
    if (filteredHouses.length === 0) {
      notify('No hay viviendas visibles para exportar.', 'error');
      return;
    }

    const headers = [
      'Número de Casa',
      'Folio de Pago',
      'Propietario',
      'Residente / Inquilino',
      'Teléfono Principal',
      'Teléfono Secundario',
      'Estado Vivienda',
      'Estatus de Pagos',
      'Adeudo Acumulado ($)',
      'Observaciones'
    ];

    const escapeHtml = (val) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const rowsHtml = filteredHouses
      .map(
        (h) => `
        <tr>
          <td>${escapeHtml(h.house_number)}</td>
          <td>${escapeHtml(h.payment_folio)}</td>
          <td>${escapeHtml(h.owner_name)}</td>
          <td>${escapeHtml(h.resident_name || 'N/A')}</td>
          <td>${escapeHtml(h.primary_phone)}</td>
          <td>${escapeHtml(h.secondary_phone || 'N/A')}</td>
          <td>${escapeHtml(h.status.toUpperCase())}</td>
          <td>${escapeHtml(h.paymentStatus.label)}</td>
          <td>${Number(h.paymentStatus.totalOwed).toFixed(2)}</td>
          <td>${escapeHtml(h.notes || '')}</td>
        </tr>`
      )
      .join('');

    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8" /></head>
      <body>
        <table border="1">
          <thead>
            <tr style="background-color:#0f172a;color:#ffffff;font-weight:bold;">
              ${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Directorio_Viviendas_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('Directorio exportado a Excel correctamente.');
  };

  // Exportar Control de Pagos a Excel
  const exportPaymentsToExcel = () => {
    if (filteredPayments.length === 0) {
      notify('No hay movimientos visibles para exportar.', 'error');
      return;
    }

    const headers = [
      'Casa',
      'Folio',
      'Propietario',
      'Concepto',
      'Periodo',
      'Cuota ($)',
      'Pagado ($)',
      'Saldo Pendiente ($)',
      'Estado',
      'Fecha de Pago',
      'Método',
      'Observaciones'
    ];

    const escapeHtml = (val) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const rowsHtml = filteredPayments
      .map(
        (p) => `
        <tr>
          <td>${escapeHtml(p.house_number)}</td>
          <td>${escapeHtml(p.payment_folio)}</td>
          <td>${escapeHtml(p.owner_name)}</td>
          <td>${escapeHtml(p.concept)}</td>
          <td>${escapeHtml(p.period)}</td>
          <td>${Number(p.amount_due).toFixed(2)}</td>
          <td>${Number(p.amount_paid).toFixed(2)}</td>
          <td>${Number(p.balance).toFixed(2)}</td>
          <td>${escapeHtml(p.computedStatus.toUpperCase())}</td>
          <td>${escapeHtml(p.payment_date || 'Pendiente')}</td>
          <td>${escapeHtml(p.payment_method || 'N/A')}</td>
          <td>${escapeHtml(p.notes || '')}</td>
        </tr>`
      )
      .join('');

    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8" /></head>
      <body>
        <table border="1">
          <thead>
            <tr style="background-color:#0f172a;color:#ffffff;font-weight:bold;">
              ${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Control_Pagos_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('Reporte de pagos exportado a Excel.');
  };

  // ============================================================================
  // PANTALLA DE CARGA INICIAL
  // ============================================================================
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-slate-800 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-slate-600 font-medium">Iniciando sistema vecinal seguro...</p>
        </div>
      </div>
    );
  }

  // ============================================================================
  // PANTALLA DE ACCESO PRIVADO (LOGIN + CONFIGURACIÓN SUPABASE)
  // ============================================================================
  if (!session) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="mx-auto w-14 h-14 bg-slate-900 text-white rounded-2xl flex items-center justify-center shadow-lg">
            <ShieldCheck className="w-8 h-8 text-emerald-400" />
          </div>
          <h2 className="mt-5 text-center text-2xl font-bold tracking-tight text-slate-900">
            Administración Vecinal Privada
          </h2>
          <p className="mt-1.5 text-center text-sm text-slate-600">
            Acceso exclusivo para el representante de calle
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-2xl sm:px-10">
            {showConfigModal ? (
              <form onSubmit={handleSaveSupabaseConfig} className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-slate-800 font-semibold">
                    <Database className="w-5 h-5 text-emerald-600" />
                    <span>Conectar Base de Datos Supabase</span>
                  </div>
                  {sbConfig.url && (
                    <button
                      type="button"
                      onClick={() => setShowConfigModal(false)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Volver al Login
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-500 leading-relaxed">
                  Ingresa las credenciales de tu proyecto Supabase (Project Settings &rarr; API) para vincular tu base de datos persistente.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Project URL
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="https://tuproyecto.supabase.co"
                    value={tempUrl}
                    onChange={(e) => setTempUrl(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Anon / Public Key
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                    value={tempKey}
                    onChange={(e) => setTempKey(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                {authError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full bg-slate-900 text-white py-2.5 px-4 rounded-xl text-sm font-semibold hover:bg-slate-800 transition shadow-sm"
                >
                  Guardar y Continuar
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Correo del Representante
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@tucalle.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Contraseña
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                {authError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full bg-slate-900 text-white py-2.5 px-4 rounded-xl text-sm font-semibold hover:bg-slate-800 transition shadow-sm disabled:opacity-50"
                >
                  {isLoggingIn ? 'Verificando acceso...' : 'Ingresar al Sistema'}
                </button>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="flex items-center gap-1.5 text-emerald-700 font-medium">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    Supabase Conectado
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowConfigModal(true)}
                    className="text-slate-600 hover:text-slate-900 underline"
                  >
                    Cambiar credenciales DB
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // INTERFAZ PRINCIPAL DEL SISTEMA (SIDEBAR + ÁREA DE TRABAJO)
  // ============================================================================
  const navigationItems = [
    { id: 'dashboard', label: 'Panel Principal', icon: Home, stage: 'Activo' },
    { id: 'directorio', label: 'Directorio de Viviendas', icon: Users, stage: 'Activo' },
    { id: 'pagos', label: 'Control de Pagos', icon: CreditCard, stage: 'Activo' },
    { id: 'cooperaciones', label: 'Cooperaciones y Gastos', icon: HandHeart, stage: 'Activo' },
    { id: 'participacion', label: 'Participación Vecinal', icon: Award, stage: 'Activo' },
    { id: 'finanzas', label: 'Historial Financiero', icon: BookOpen, stage: 'Activo' },
    { id: 'reportes', label: 'Reportes y Respaldos', icon: FileBarChart, stage: 'Activo' }
  ];

  const statusLabels = {
    habitada: 'Habitada',
    deshabitada: 'Deshabitada',
    rentada: 'Rentada',
    otro: 'Otro'
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row text-slate-800">
      {/* NOTIFICACIÓN FLOTANTE */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium transition-all ${
            toast.type === 'error'
              ? 'bg-rose-900 text-white border-rose-700'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* BARRA SUPERIOR MÓVIL */}
      <div className="lg:hidden bg-slate-900 text-white px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
          <span className="font-bold text-base tracking-tight">Gestión Vecinal</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg bg-slate-800 text-slate-200"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* MENÚ LATERAL (SIDEBAR) */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-40 block' : 'hidden'
        } lg:block lg:w-72 bg-slate-900 text-slate-300 flex-shrink-0 flex flex-col justify-between`}
      >
        <div className="p-5">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <h1 className="text-white font-bold text-base leading-tight">Control Vecinal</h1>
                <p className="text-xs text-slate-400">Administración Privada</p>
              </div>
            </div>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1.5">
            {navigationItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </div>
                  {item.stage !== 'Activo' && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                      {item.stage}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* PIE DEL SIDEBAR: AUDITORÍA Y CIERRE DE SESIÓN */}
        <div className="p-5 border-t border-slate-800 space-y-3">
          <button
            onClick={() => setShowAuditModal(true)}
            className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white transition"
          >
            <span className="flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-400" />
              Bitácora de Cambios
            </span>
            <span className="bg-slate-700 px-2 py-0.5 rounded-full text-[11px]">
              {auditLogs.length}
            </span>
          </button>

          <div className="px-2 py-1">
            <p className="text-[11px] text-slate-500 uppercase tracking-wider">Administrador</p>
            <p className="text-xs text-slate-300 truncate font-medium">{session.user.email}</p>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-300 bg-rose-950/40 hover:bg-rose-900/50 border border-rose-900/50 transition"
          >
            <LogOut className="w-4 h-4" />
            Cerrar Sesión Segura
          </button>
        </div>
      </aside>

      {/* CONTENIDO PRINCIPAL */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
        {activeTab === 'dashboard' ? (
          /* ==================================================================
             MÓDULO ETAPA 5A: PANEL PRINCIPAL (DASHBOARD EJECUTIVO)
             ================================================================== */
          <div className="space-y-6">
            {/* CABECERA DEL DASHBOARD */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800">
                    Sistema Completo Activo
                  </span>
                  <span className="text-xs text-slate-500">
                    Indicadores actualizados en tiempo real
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mt-1">
                  Panel Principal de Administración Vecinal
                </h2>
                <p className="text-sm text-slate-600">
                  Resumen ejecutivo del estado financiero, cumplimiento de cuotas y participación de tu calle.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => openNewPaymentModal('', false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  Registrar Pago
                </button>
                <button
                  onClick={openNewHouseModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  Nueva Casa
                </button>
              </div>
            </div>

            {/* BLOQUE 1: LOS 10 INDICADORES CLAVE SOLICITADOS */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              {/* 1. Total casas registradas */}
              <div
                onClick={() => setActiveTab('directorio')}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm hover:border-slate-300 cursor-pointer transition"
              >
                <p className="text-[11px] font-semibold text-slate-500 uppercase">
                  Casas Registradas
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {dashboardMetrics.totalHouses}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">Padrón vecinal</p>
              </div>

              {/* 2. Casas al corriente */}
              <div
                onClick={() => {
                  setStatusFilter('al_corriente');
                  setActiveTab('directorio');
                }}
                className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-sm hover:bg-emerald-50/30 cursor-pointer transition"
              >
                <p className="text-[11px] font-semibold text-emerald-700 uppercase">
                  Al Corriente
                </p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">
                  {dashboardMetrics.upToDateHouses}
                </p>
                <p className="text-[11px] text-emerald-600/80 mt-1">Sin adeudos</p>
              </div>

              {/* 3. Casas con pagos pendientes */}
              <div
                onClick={() => {
                  setStatusFilter('pendiente');
                  setActiveTab('directorio');
                }}
                className="bg-white p-4 rounded-2xl border border-amber-200 shadow-sm hover:bg-amber-50/30 cursor-pointer transition"
              >
                <p className="text-[11px] font-semibold text-amber-700 uppercase">
                  Pagos Pendientes
                </p>
                <p className="text-2xl font-bold text-amber-600 mt-1">
                  {dashboardMetrics.pendingHouses}
                </p>
                <p className="text-[11px] text-amber-600/80 mt-1">Mes en curso</p>
              </div>

              {/* 4. Casas con adeudos */}
              <div
                onClick={() => {
                  setStatusFilter('adeudo');
                  setActiveTab('directorio');
                }}
                className="bg-white p-4 rounded-2xl border border-rose-200 shadow-sm hover:bg-rose-50/30 cursor-pointer transition"
              >
                <p className="text-[11px] font-semibold text-rose-700 uppercase">
                  Casas con Adeudo
                </p>
                <p className="text-2xl font-bold text-rose-600 mt-1">
                  {dashboardMetrics.overdueHouses}
                </p>
                <p className="text-[11px] text-rose-600/80 mt-1">Meses vencidos</p>
              </div>

              {/* 5. Porcentaje de cumplimiento */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm col-span-2 sm:col-span-1">
                <p className="text-[11px] font-semibold text-slate-500 uppercase">
                  Cumplimiento
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {dashboardMetrics.compliancePct}%
                </p>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${dashboardMetrics.compliancePct}%` }}
                  ></div>
                </div>
              </div>

              {/* 6. Total dinero recaudado (cuotas) */}
              <div
                onClick={() => setActiveTab('pagos')}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm hover:border-slate-300 cursor-pointer transition"
              >
                <p className="text-[11px] font-semibold text-emerald-700 uppercase">
                  Cuotas Recaudadas
                </p>
                <p className="text-xl font-bold text-emerald-600 mt-1">
                  ${formatCurrency(dashboardMetrics.totalOrdinaryCollected)}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">Ingresos ordinarios</p>
              </div>

              {/* 7. Total pendiente por recaudar */}
              <div
                onClick={() => setActiveTab('pagos')}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm hover:border-slate-300 cursor-pointer transition"
              >
                <p className="text-[11px] font-semibold text-rose-700 uppercase">
                  Por Recaudar
                </p>
                <p className="text-xl font-bold text-rose-600 mt-1">
                  ${formatCurrency(dashboardMetrics.totalOrdinaryPending)}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">Saldo pendiente</p>
              </div>

              {/* 8. Vecinos que han participado en cooperaciones */}
              <div
                onClick={() => setActiveTab('cooperaciones')}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm hover:border-slate-300 cursor-pointer transition"
              >
                <p className="text-[11px] font-semibold text-slate-500 uppercase">
                  Vecinos Cooperando
                </p>
                <p className="text-2xl font-bold text-indigo-600 mt-1">
                  {dashboardMetrics.coopParticipatingHouses}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">Casas participantes</p>
              </div>

              {/* 9. Total de cooperaciones recaudadas */}
              <div
                onClick={() => setActiveTab('cooperaciones')}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm hover:border-slate-300 cursor-pointer transition"
              >
                <p className="text-[11px] font-semibold text-indigo-700 uppercase">
                  Cooperaciones
                </p>
                <p className="text-xl font-bold text-indigo-600 mt-1">
                  ${formatCurrency(dashboardMetrics.totalCoopCollected)}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {projects.length} proyecto(s)
                </p>
              </div>

              {/* 10. Casas más participativas */}
              <div
                onClick={() => setActiveTab('participacion')}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm hover:border-slate-300 cursor-pointer transition col-span-2 sm:col-span-1"
              >
                <p className="text-[11px] font-semibold text-slate-500 uppercase">
                  Casas Activas
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {dashboardMetrics.highParticipationHouses}
                </p>
                <p className="text-[11px] text-emerald-700 font-medium mt-1">
                  Ver ranking &rarr;
                </p>
              </div>
            </div>

            {/* BLOQUE 2: GRÁFICAS ESTADÍSTICAS AUTOMÁTICAS */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* GRÁFICA DE BARRAS: RECAUDACIÓN MENSUAL VS PENDIENTE */}
              <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Recaudación vs. Saldo Pendiente por Periodo
                    </h3>
                    <p className="text-xs text-slate-500">
                      Evolución mensual de ingresos ordinarios cobrados
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500"></span> Cobrado
                    </span>
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <span className="w-2.5 h-2.5 rounded-xs bg-rose-400"></span> Pendiente
                    </span>
                  </div>
                </div>

                {dashboardMetrics.monthlySeries.length === 0 ? (
                  <div className="h-48 flex items-center justify-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    Registra cuotas en "Control de Pagos" para visualizar la gráfica mensual
                  </div>
                ) : (
                  <div className="h-52 flex items-end gap-3 sm:gap-5 pt-6 pb-2 px-2 border-b border-slate-200">
                    {dashboardMetrics.monthlySeries.map((m) => {
                      const colPct = Math.round(
                        (m.collected / dashboardMetrics.maxMonthlyVal) * 100
                      );
                      const penPct = Math.round(
                        (m.pending / dashboardMetrics.maxMonthlyVal) * 100
                      );
                      return (
                        <div
                          key={m.period}
                          className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group"
                        >
                          <div className="text-[10px] font-bold text-slate-700 opacity-90">
                            ${formatCurrency(m.collected)}
                          </div>
                          <div className="w-full max-w-[44px] flex flex-col justify-end rounded-t-lg overflow-hidden bg-slate-100 h-36">
                            {penPct > 0 && (
                              <div
                                style={{ height: `${penPct}%` }}
                                className="w-full bg-rose-400 transition-all"
                                title={`Pendiente: $${formatCurrency(m.pending)}`}
                              ></div>
                            )}
                            {colPct > 0 && (
                              <div
                                style={{ height: `${colPct}%` }}
                                className="w-full bg-emerald-500 transition-all"
                                title={`Cobrado: $${formatCurrency(m.collected)}`}
                              ></div>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold text-slate-600">
                            {m.period}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* GRÁFICA DE SEMÁFORO DE VIVIENDAS + BALANCE DE CAJA */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-5">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Distribución del Semáforo Vecinal
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Proporción de cumplimiento de las {dashboardMetrics.totalHouses} viviendas
                  </p>

                  {dashboardMetrics.totalHouses > 0 ? (
                    <div className="mt-4 space-y-3">
                      <div className="w-full h-4 rounded-full overflow-hidden flex bg-slate-100">
                        <div
                          style={{
                            width: `${
                              (dashboardMetrics.upToDateHouses / dashboardMetrics.totalHouses) * 100
                            }%`
                          }}
                          className="bg-emerald-500 h-full"
                          title="Al corriente"
                        ></div>
                        <div
                          style={{
                            width: `${
                              (dashboardMetrics.pendingHouses / dashboardMetrics.totalHouses) * 100
                            }%`
                          }}
                          className="bg-amber-400 h-full"
                          title="Pendientes"
                        ></div>
                        <div
                          style={{
                            width: `${
                              (dashboardMetrics.overdueHouses / dashboardMetrics.totalHouses) * 100
                            }%`
                          }}
                          className="bg-rose-500 h-full"
                          title="Con adeudo"
                        ></div>
                      </div>

                      <div className="space-y-2 text-xs pt-1">
                        <div className="flex justify-between items-center">
                          <span className="flex items-center gap-2 font-medium text-slate-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Al corriente
                          </span>
                          <span className="font-bold text-slate-900">
                            {dashboardMetrics.upToDateHouses} casas
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="flex items-center gap-2 font-medium text-slate-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span> Pendientes
                          </span>
                          <span className="font-bold text-slate-900">
                            {dashboardMetrics.pendingHouses} casas
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="flex items-center gap-2 font-medium text-slate-700">
                            <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Con adeudos
                          </span>
                          <span className="font-bold text-slate-900">
                            {dashboardMetrics.overdueHouses} casas
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 mt-4">Sin viviendas registradas aún.</p>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-slate-900 text-white">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">
                    Saldo Neto Disponible en Caja
                  </p>
                  <p className="text-2xl font-bold text-emerald-400 mt-0.5">
                    ${formatCurrency(ledgerTotals.netBalance)}
                  </p>
                  <button
                    onClick={() => setActiveTab('finanzas')}
                    className="text-[11px] text-slate-300 hover:text-white underline mt-1"
                  >
                    Ver Libro Mayor completo &rarr;
                  </button>
                </div>
              </div>
            </div>

            {/* BLOQUE 3: TABLAS RÁPIDAS (ADEUDOS PRIORITARIOS Y TOP PARTICIPACIÓN) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* VIVIENDAS CON ADEUDO ACUMULADO */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    Atención Prioritaria: Viviendas con Adeudo
                  </h3>
                  <button
                    onClick={() => setActiveTab('pagos')}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Ir a Pagos
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {enrichedHouses.filter((h) => h.paymentStatus.code === 'adeudo').length === 0 ? (
                    <p className="p-6 text-center text-xs text-slate-500">
                      🎉 ¡Excelente! Ninguna vivienda tiene adeudos vencidos actualmente.
                    </p>
                  ) : (
                    enrichedHouses
                      .filter((h) => h.paymentStatus.code === 'adeudo')
                      .slice(0, 5)
                      .map((h) => (
                        <div
                          key={h.id}
                          onClick={() => setSelectedHouse360Id(h.id)}
                          className="px-5 py-3 flex items-center justify-between hover:bg-slate-50 cursor-pointer"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              Casa #{h.house_number} — {h.owner_name}
                            </p>
                            <p className="text-xs text-rose-600">
                              Debe: {h.paymentStatus.overdueMonths.map((m) => m.label).join(', ')}
                            </p>
                          </div>
                          <span className="font-bold text-sm text-rose-700">
                            ${formatCurrency(h.paymentStatus.debtAmount)}
                          </span>
                        </div>
                      ))
                  )}
                </div>
              </div>

              {/* TOP 5 CASAS MÁS PARTICIPATIVAS */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    Top Viviendas Más Participativas
                  </h3>
                  <button
                    onClick={() => setActiveTab('participacion')}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Ver Ranking Completo
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {participationRanking.filter((r) => r.activitiesCount > 0).length === 0 ? (
                    <p className="p-6 text-center text-xs text-slate-500">
                      Aún no hay participaciones registradas en cooperaciones o eventos.
                    </p>
                  ) : (
                    participationRanking
                      .filter((r) => r.activitiesCount > 0)
                      .slice(0, 5)
                      .map((r, i) => (
                        <div
                          key={r.id}
                          onClick={() => setSelectedHouse360Id(r.id)}
                          className="px-5 py-3 flex items-center justify-between hover:bg-slate-50 cursor-pointer"
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-800 text-xs font-bold flex items-center justify-center">
                              #{i + 1}
                            </span>
                            <div>
                              <p className="text-sm font-bold text-slate-900">
                                Casa #{r.house_number} — {r.owner_name}
                              </p>
                              <p className="text-xs text-slate-500">
                                {r.activitiesCount} actividad(es) apoyadas ({r.consistencyPct}%)
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-emerald-700">
                            ${formatCurrency(r.totalDonated)}
                          </span>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === 'directorio' ? (
          /* ==================================================================
             MÓDULO 2: DIRECTORIO DE VIVIENDAS
             ================================================================== */
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Directorio de Viviendas</h2>
                <p className="text-sm text-slate-600">
                  Padrón maestro de casas, propietarios, inquilinos y estatus de cumplimiento.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => setShowPhones(!showPhones)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition shadow-xs"
                >
                  {showPhones ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  {showPhones ? 'Ocultar Teléfonos' : 'Mostrar Teléfonos'}
                </button>

                <button
                  onClick={exportDirectoryToExcel}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition shadow-xs"
                >
                  <Download className="w-4 h-4 text-emerald-600" />
                  Exportar Excel
                </button>

                <button
                  onClick={openNewHouseModal}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  Nueva Vivienda
                </button>
              </div>
            </div>

            {/* BARRA DE BÚSQUEDA Y FILTROS */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por # casa, propietario, inquilino, teléfono o folio..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white text-slate-700 focus:border-slate-900 focus:outline-none"
                >
                  <option value="todos">Todos los estatus de pago</option>
                  <option value="al_corriente">🟢 Al corriente</option>
                  <option value="pendiente">🟡 Pagos pendientes</option>
                  <option value="adeudo">🔴 Con adeudo</option>
                </select>

                <select
                  value={occupancyFilter}
                  onChange={(e) => setOccupancyFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white text-slate-700 focus:border-slate-900 focus:outline-none"
                >
                  <option value="todos">Todas las viviendas</option>
                  <option value="habitada">Habitada</option>
                  <option value="rentada">Rentada</option>
                  <option value="deshabitada">Deshabitada</option>
                  <option value="otro">Otro</option>
                </select>
              </div>
            </div>

            {/* TABLA DE VIVIENDAS */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              {loadingData ? (
                <div className="p-12 text-center text-slate-500 text-sm">
                  Cargando viviendas desde PostgreSQL...
                </div>
              ) : filteredHouses.length === 0 ? (
                <div className="p-12 text-center max-w-md mx-auto">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
                    <Home className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {houses.length === 0
                      ? 'Aún no hay viviendas registradas'
                      : 'No se encontraron coincidencias'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 mb-4">
                    {houses.length === 0
                      ? 'Comienza agregando la primera casa de tu calle para llevar el control completo.'
                      : 'Intenta cambiar los filtros o términos de búsqueda.'}
                  </p>
                  {houses.length === 0 && (
                    <button
                      onClick={openNewHouseModal}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800"
                    >
                      <Plus className="w-4 h-4" />
                      Registrar Primera Vivienda
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        <th className="py-3.5 px-4">Casa / Folio</th>
                        <th className="py-3.5 px-4">Propietario / Residente</th>
                        <th className="py-3.5 px-4">Teléfonos</th>
                        <th className="py-3.5 px-4">Estado Vivienda</th>
                        <th className="py-3.5 px-4">Estatus de Pagos</th>
                        <th className="py-3.5 px-4 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredHouses.map((house) => (
                        <tr key={house.id} className="hover:bg-slate-50/80 transition">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900 text-base">
                              #{house.house_number}
                            </div>
                            <span className="inline-block text-[11px] font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded mt-0.5">
                              {house.payment_folio}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-800">{house.owner_name}</div>
                            {house.resident_name && (
                              <div className="text-xs text-slate-500 mt-0.5">
                                Residente: {house.resident_name}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 font-mono text-xs">
                            <div className="flex items-center gap-1.5 text-slate-700">
                              <Phone className="w-3.5 h-3.5 text-slate-400" />
                              <span>{maskPhone(house.primary_phone)}</span>
                            </div>
                            {house.secondary_phone && (
                              <div className="text-slate-400 pl-5 mt-0.5">
                                {maskPhone(house.secondary_phone)}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 capitalize">
                              {statusLabels[house.status] || house.status}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${house.paymentStatus.badgeClass}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${house.paymentStatus.dotClass}`}
                              ></span>
                              {house.paymentStatus.label}
                            </span>
                            {house.paymentStatus.overdueMonths.length > 0 && (
                              <div className="text-[11px] text-rose-600 mt-1">
                                Debe: {house.paymentStatus.overdueMonths.map((m) => m.period).join(', ')}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => setSelectedHouse360Id(house.id)}
                                title="Expediente Individual 360°"
                                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition"
                              >
                                <FileText className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => openEditHouseModal(house)}
                                title="Editar Vivienda"
                                className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeleteTarget({ type: 'house', item: house })}
                                title="Eliminar Vivienda"
                                className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : activeTab === 'pagos' ? (
          /* ==================================================================
             MÓDULO 3: CONTROL DE PAGOS Y CUOTAS ORDINARIAS
             ================================================================== */
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Control de Cuotas y Pagos</h2>
                <p className="text-sm text-slate-600">
                  Administra mensualidades, abonos parciales, meses atrasados y seguimiento por periodo.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={exportPaymentsToExcel}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition shadow-xs"
                >
                  <Download className="w-4 h-4 text-emerald-600" />
                  Exportar Excel
                </button>

                <button
                  onClick={() => setIsBulkModalOpen(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 transition"
                >
                  <Layers className="w-4 h-4" />
                  Generar Cuota del Mes
                </button>

                <button
                  onClick={() => openNewPaymentModal('', false)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  Registrar Pago / Adeudo
                </button>
              </div>
            </div>

            {/* TARJETAS RESUMEN DE RECAUDACIÓN POR PERIODO */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                <p className="text-xs font-medium text-slate-500">Cuotas Esperadas</p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  ${formatCurrency(paymentSummaryStats.totalExpected)}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs">
                <p className="text-xs font-medium text-emerald-700">Recaudado</p>
                <p className="text-xl font-bold text-emerald-600 mt-1">
                  ${formatCurrency(paymentSummaryStats.totalCollected)}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-xs">
                <p className="text-xs font-medium text-rose-700">Pendiente / Adeudo</p>
                <p className="text-xl font-bold text-rose-600 mt-1">
                  ${formatCurrency(paymentSummaryStats.totalPending)}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs">
                <p className="text-xs font-medium text-amber-700">Cargos Vencidos</p>
                <p className="text-xl font-bold text-amber-600 mt-1">
                  {paymentSummaryStats.overdueCount}
                </p>
              </div>
            </div>

            {/* FILTROS DE CONTROL DE PAGOS */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por casa, vecino, folio o concepto..."
                  value={paymentSearch}
                  onChange={(e) => setPaymentSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
                <select
                  value={paymentPeriodFilter}
                  onChange={(e) => setPaymentPeriodFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white text-slate-700 focus:border-slate-900 focus:outline-none"
                >
                  <option value="todos">Todos los periodos</option>
                  {availablePeriods.map((per) => (
                    <option key={per} value={per}>
                      {formatPeriodLabel(per)} ({per})
                    </option>
                  ))}
                </select>

                <select
                  value={paymentStatusFilter}
                  onChange={(e) => setPaymentStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white text-slate-700 focus:border-slate-900 focus:outline-none"
                >
                  <option value="todos">Todos los estados</option>
                  <option value="pagado">🟢 Pagado</option>
                  <option value="parcial">🔵 Abono Parcial</option>
                  <option value="pendiente">🟡 Pendiente</option>
                  <option value="vencido">🔴 Vencido (Adeudo)</option>
                </select>
              </div>
            </div>

            {/* TABLA GENERAL DE PAGOS */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              {filteredPayments.length === 0 ? (
                <div className="p-12 text-center max-w-md mx-auto">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
                    <CreditCard className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {payments.length === 0
                      ? 'Sin cuotas o movimientos registrados'
                      : 'No hay movimientos con estos filtros'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 mb-4">
                    {payments.length === 0
                      ? 'Puedes registrar un pago individual, anotar meses atrasados que una casa no haya pagado, o generar automáticamente la cuota del mes para todas tus viviendas.'
                      : 'Prueba seleccionando "Todos los periodos" o limpiando la búsqueda.'}
                  </p>
                  {payments.length === 0 && (
                    <div className="flex flex-wrap justify-center gap-3">
                      <button
                        onClick={() => setIsBulkModalOpen(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
                      >
                        <Layers className="w-4 h-4" />
                        Generar Cuota del Mes a Todas
                      </button>
                      <button
                        onClick={() => openNewPaymentModal('', false)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800"
                      >
                        <Plus className="w-4 h-4" />
                        Registrar Primer Movimiento
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        <th className="py-3.5 px-4">Casa / Vecino</th>
                        <th className="py-3.5 px-4">Periodo / Concepto</th>
                        <th className="py-3.5 px-4">Cuota / Pagado</th>
                        <th className="py-3.5 px-4">Fecha / Método</th>
                        <th className="py-3.5 px-4">Estado</th>
                        <th className="py-3.5 px-4 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredPayments.map((p) => {
                        const statusConfig = {
                          pagado: {
                            label: 'Pagado',
                            cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                            dot: 'bg-emerald-500'
                          },
                          parcial: {
                            label: `Parcial (Debe $${formatCurrency(p.balance)})`,
                            cls: 'bg-sky-50 text-sky-700 border-sky-200',
                            dot: 'bg-sky-500'
                          },
                          pendiente: {
                            label: 'Pendiente',
                            cls: 'bg-amber-50 text-amber-700 border-amber-200',
                            dot: 'bg-amber-500'
                          },
                          vencido: {
                            label: `Vencido ($${formatCurrency(p.balance)})`,
                            cls: 'bg-rose-50 text-rose-700 border-rose-200',
                            dot: 'bg-rose-500'
                          }
                        }[p.computedStatus] || {
                          label: p.computedStatus,
                          cls: 'bg-slate-100 text-slate-700 border-slate-200',
                          dot: 'bg-slate-500'
                        };

                        return (
                          <tr key={p.id} className="hover:bg-slate-50/80 transition">
                            <td className="py-3.5 px-4">
                              <button
                                onClick={() => setSelectedHouse360Id(p.house_id)}
                                className="text-left group"
                              >
                                <div className="font-bold text-slate-900 group-hover:text-indigo-600">
                                  Casa #{p.house_number}
                                </div>
                                <div className="text-xs text-slate-500">{p.owner_name}</div>
                              </button>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-slate-800 capitalize">
                                {formatPeriodLabel(p.period)}
                              </div>
                              <div className="text-xs text-slate-500">{p.concept}</div>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-slate-900">
                                ${formatCurrency(p.amount_paid)}{' '}
                                <span className="text-xs font-normal text-slate-400">
                                  / ${formatCurrency(p.amount_due)}
                                </span>
                              </div>
                              {p.balance > 0 && (
                                <div className="text-[11px] font-medium text-rose-600">
                                  Saldo: ${formatCurrency(p.balance)}
                                </div>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-xs text-slate-600">
                              <div>{p.payment_date || 'Sin pago aún'}</div>
                              {p.payment_method && (
                                <div className="capitalize text-slate-400">{p.payment_method}</div>
                              )}
                            </td>

                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${statusConfig.cls}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dot}`}></span>
                                {statusConfig.label}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <div className="inline-flex items-center gap-1">
                                {p.balance > 0 && (
                                  <button
                                    onClick={() => handleQuickMarkPaid(p)}
                                    title="Liquidar pago completo ahora"
                                    className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50 transition"
                                  >
                                    <Check className="w-4 h-4" />
                                  </button>
                                )}
                                <button
                                  onClick={() => openEditPaymentModal(p)}
                                  title="Editar / Registrar abono"
                                  className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setDeleteTarget({ type: 'payment', item: p })}
                                  title="Eliminar registro"
                                  className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                                >
                                  <Trash2 className="w-4 h-4" />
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
            </div>
          </div>
        ) : activeTab === 'cooperaciones' ? (
          /* ==================================================================
             MÓDULO 4: COOPERACIONES, EVENTOS Y TRANSPARENCIA DE GASTOS
             ================================================================== */
          <div className="space-y-6">
            {!activeProjectDetail ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900">
                      Cooperaciones, Eventos y Transparencia
                    </h2>
                    <p className="text-sm text-slate-600">
                      Administra proyectos comunitarios, aportaciones vecinales y comprobación de gastos con tickets.
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <select
                      value={projectStatusFilter}
                      onChange={(e) => setProjectStatusFilter(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold bg-white text-slate-700"
                    >
                      <option value="todos">Todos los proyectos</option>
                      <option value="activa">Activas</option>
                      <option value="finalizada">Finalizadas</option>
                      <option value="cancelada">Canceladas</option>
                    </select>

                    <button
                      onClick={openNewProjectModal}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      Nueva Cooperación
                    </button>
                  </div>
                </div>

                {filteredProjects.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                      <HandHeart className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      No hay cooperaciones o eventos registrados
                    </h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
                      Crea un proyecto (ej. compra de cal, limpieza de áreas verdes, luces solares o posada) para registrar quién coopera y comprobar cada peso gastado.
                    </p>
                    <button
                      onClick={openNewProjectModal}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800"
                    >
                      <Plus className="w-4 h-4" />
                      Crear Primera Cooperación
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {filteredProjects.map((proj) => (
                      <div
                        key={proj.id}
                        className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between hover:border-slate-300 transition"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span
                                className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                                  proj.status === 'activa'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : proj.status === 'finalizada'
                                    ? 'bg-slate-100 text-slate-700'
                                    : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {proj.status}
                              </span>
                              <h3 className="text-lg font-bold text-slate-900 mt-2">
                                {proj.title}
                              </h3>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => openEditProjectModal(proj)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                                title="Editar proyecto"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeleteTarget({ type: 'project', item: proj })}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                title="Eliminar proyecto"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {proj.description && (
                            <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">
                              {proj.description}
                            </p>
                          )}

                          <div className="grid grid-cols-3 gap-2.5 mt-4 p-3 rounded-xl bg-slate-50 border border-slate-100 text-center">
                            <div>
                              <p className="text-[10px] font-semibold text-slate-500 uppercase">
                                Recaudado
                              </p>
                              <p className="text-sm font-bold text-emerald-600 mt-0.5">
                                ${formatCurrency(proj.totalCollected)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] font-semibold text-slate-500 uppercase">
                                Gastado
                              </p>
                              <p className="text-sm font-bold text-rose-600 mt-0.5">
                                ${formatCurrency(proj.totalSpent)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] font-semibold text-slate-500 uppercase">
                                Saldo Disp.
                              </p>
                              <p className="text-sm font-bold text-slate-900 mt-0.5">
                                ${formatCurrency(proj.availableBalance)}
                              </p>
                            </div>
                          </div>

                          {proj.goalPercentage !== null && (
                            <div className="mt-3">
                              <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                                <span>Meta: ${formatCurrency(proj.financial_goal)}</span>
                                <span className="font-bold text-slate-700">
                                  {proj.goalPercentage}%
                                </span>
                              </div>
                              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-indigo-600 rounded-full"
                                  style={{ width: `${proj.goalPercentage}%` }}
                                ></div>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                          <span className="text-xs text-slate-500">
                            <strong>{proj.participatingHousesCount}</strong> de {houses.length}{' '}
                            casas participaron
                          </span>
                          <button
                            onClick={() => {
                              setSelectedProjectId(proj.id);
                              setProjectDetailTab('aportaciones');
                            }}
                            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800"
                          >
                            Abrir Expediente <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              /* EXPEDIENTE FINANCIERO DETALLADO DE UN PROYECTO */
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <button
                      onClick={() => setSelectedProjectId(null)}
                      className="text-xs font-semibold text-indigo-600 hover:underline mb-1"
                    >
                      &larr; Volver a todas las cooperaciones
                    </button>
                    <h2 className="text-2xl font-bold text-slate-900">
                      {activeProjectDetail.title}
                    </h2>
                    {activeProjectDetail.description && (
                      <p className="text-sm text-slate-600 mt-0.5">
                        {activeProjectDetail.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleCopyWhatsAppReport(activeProjectDetail)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs"
                    >
                      <Share2 className="w-4 h-4" />
                      Copiar p/ WhatsApp
                    </button>
                    <button
                      onClick={() => exportProjectToExcel(activeProjectDetail)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="w-4 h-4 text-emerald-600" />
                      Excel
                    </button>
                    <button
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800"
                    >
                      <Printer className="w-4 h-4" />
                      Imprimir / PDF
                    </button>
                  </div>
                </div>

                {/* RESUMEN FINANCIERO AUTOMÁTICO DEL PROYECTO */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white p-4 rounded-2xl border border-emerald-200">
                    <p className="text-xs font-semibold text-emerald-700">Total Recaudado</p>
                    <p className="text-2xl font-bold text-emerald-600 mt-1">
                      ${formatCurrency(activeProjectDetail.totalCollected)}
                    </p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-rose-200">
                    <p className="text-xs font-semibold text-rose-700">Total Gastado</p>
                    <p className="text-2xl font-bold text-rose-600 mt-1">
                      ${formatCurrency(activeProjectDetail.totalSpent)}
                    </p>
                  </div>
                  <div className="bg-slate-900 text-white p-4 rounded-2xl">
                    <p className="text-xs font-semibold text-slate-400">Saldo Disponible</p>
                    <p className="text-2xl font-bold text-emerald-400 mt-1">
                      ${formatCurrency(activeProjectDetail.availableBalance)}
                    </p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200">
                    <p className="text-xs font-semibold text-slate-500">Participación</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">
                      {activeProjectDetail.participatingHousesCount} / {houses.length}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {activeProjectDetail.nonParticipatingHouses.length} casa(s) sin aportar
                    </p>
                  </div>
                </div>

                {/* PESTAÑAS INTERNAS DEL EXPEDIENTE */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setProjectDetailTab('aportaciones')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                        projectDetailTab === 'aportaciones'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Aportaciones ({activeProjectDetail.contributions.length})
                    </button>
                    <button
                      onClick={() => setProjectDetailTab('gastos')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                        projectDetailTab === 'gastos'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Gastos y Tickets ({activeProjectDetail.expenses.length})
                    </button>
                    <button
                      onClick={() => setProjectDetailTab('transparencia')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                        projectDetailTab === 'transparencia'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Casas Faltantes ({activeProjectDetail.nonParticipatingHouses.length})
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={openNewContributionModal}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <Plus className="w-4 h-4" />
                      Registrar Aportación
                    </button>
                    <button
                      onClick={openNewExpenseModal}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700"
                    >
                      <Receipt className="w-4 h-4" />
                      Registrar Gasto
                    </button>
                  </div>
                </div>

                {projectDetailTab === 'aportaciones' ? (
                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                    {activeProjectDetail.contributions.length === 0 ? (
                      <p className="p-8 text-center text-xs text-slate-500">
                        Aún no se han registrado aportaciones para este proyecto.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                            <tr>
                              <th className="py-3 px-4">Casa / Vecino</th>
                              <th className="py-3 px-4">Tipo Apoyo</th>
                              <th className="py-3 px-4">Importe</th>
                              <th className="py-3 px-4">Fecha / Método</th>
                              <th className="py-3 px-4">Notas</th>
                              <th className="py-3 px-4 text-right">Eliminar</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {activeProjectDetail.contributions.map((c) => (
                              <tr key={c.id} className="hover:bg-slate-50">
                                <td className="py-3 px-4 font-semibold text-slate-900">
                                  Casa #{c.house_number} — {c.owner_name}
                                </td>
                                <td className="py-3 px-4 text-xs capitalize">
                                  {c.contribution_type.replace('_', ' ')}
                                </td>
                                <td className="py-3 px-4 font-bold text-emerald-700">
                                  ${formatCurrency(c.amount)}
                                </td>
                                <td className="py-3 px-4 text-xs text-slate-600">
                                  {c.contribution_date} • {c.payment_method}
                                </td>
                                <td className="py-3 px-4 text-xs text-slate-500">
                                  {c.notes || '—'}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <button
                                    onClick={() =>
                                      setDeleteTarget({ type: 'contribution', item: c })
                                    }
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ) : projectDetailTab === 'gastos' ? (
                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                    {activeProjectDetail.expenses.length === 0 ? (
                      <p className="p-8 text-center text-xs text-slate-500">
                        No hay gastos registrados en este proyecto aún.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                            <tr>
                              <th className="py-3 px-4">Concepto / Proveedor</th>
                              <th className="py-3 px-4">Importe</th>
                              <th className="py-3 px-4">Fecha</th>
                              <th className="py-3 px-4">Comprobante</th>
                              <th className="py-3 px-4 text-right">Eliminar</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {activeProjectDetail.expenses.map((exp) => (
                              <tr key={exp.id} className="hover:bg-slate-50">
                                <td className="py-3 px-4">
                                  <div className="font-semibold text-slate-900">{exp.concept}</div>
                                  <div className="text-xs text-slate-500">
                                    {exp.vendor || 'Sin proveedor'}{' '}
                                    {exp.invoice_number ? `• Ticket #${exp.invoice_number}` : ''}
                                  </div>
                                </td>
                                <td className="py-3 px-4 font-bold text-rose-600">
                                  ${formatCurrency(exp.amount)}
                                </td>
                                <td className="py-3 px-4 text-xs text-slate-600">
                                  {exp.expense_date}
                                </td>
                                <td className="py-3 px-4">
                                  {exp.receipt_url ? (
                                    <button
                                      onClick={() => handleViewReceipt(exp)}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                                    >
                                      <ImageIcon className="w-3.5 h-3.5" />
                                      Ver Ticket
                                    </button>
                                  ) : (
                                    <span className="text-xs text-slate-400">Sin archivo</span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <button
                                    onClick={() => setDeleteTarget({ type: 'expense', item: exp })}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border border-slate-200 p-5">
                    <h4 className="text-sm font-bold text-slate-900 mb-3">
                      Viviendas que aún no han participado ({activeProjectDetail.nonParticipatingHouses.length})
                    </h4>
                    {activeProjectDetail.nonParticipatingHouses.length === 0 ? (
                      <p className="text-xs text-emerald-700 font-semibold">
                        🎉 ¡Todas las viviendas registradas han participado en este proyecto!
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                        {activeProjectDetail.nonParticipatingHouses.map((h) => (
                          <div
                            key={h.id}
                            className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between text-xs"
                          >
                            <div>
                              <span className="font-bold text-slate-900">Casa #{h.house_number}</span>
                              <p className="text-slate-500">{h.owner_name}</p>
                            </div>
                            <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-slate-200 text-slate-600">
                              {h.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : activeTab === 'participacion' ? (
          /* ==================================================================
             MÓDULO 5: RANKING JUSTO DE PARTICIPACIÓN VECINAL
             ================================================================== */
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Ranking de Participación y Compromiso Vecinal
              </h2>
              <p className="text-sm text-slate-600">
                Reconoce la constancia comunitaria midiendo la frecuencia de actividades apoyadas (tanto económicas como mano de obra y materiales).
              </p>
            </div>

            {/* FILTROS DE PARTICIPACIÓN */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Año</label>
                <select
                  value={partYearFilter}
                  onChange={(e) => setPartYearFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="todos">Todos los años</option>
                  {participationYears.map((y) => (
                    <option key={y} value={y}>
                      Año {y}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Proyecto / Actividad
                </label>
                <select
                  value={partProjectFilter}
                  onChange={(e) => setPartProjectFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="todos">Todas las actividades</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tipo de Colaboración
                </label>
                <select
                  value={partTypeFilter}
                  onChange={(e) => setPartTypeFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="todos">Todos los tipos de apoyo</option>
                  <option value="economica">💰 Aportación Económica</option>
                  <option value="mano_de_obra">🛠️ Mano de Obra / Voluntariado</option>
                  <option value="materiales">🧱 Donación de Materiales</option>
                  <option value="otro">🤝 Otro Apoyo</option>
                </select>
              </div>
            </div>

            {/* TABLA DE RANKING */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                      <th className="py-3.5 px-4">Posición</th>
                      <th className="py-3.5 px-4">Vivienda</th>
                      <th className="py-3.5 px-4">Actividades Apoyadas</th>
                      <th className="py-3.5 px-4">Modalidad de Apoyo</th>
                      <th className="py-3.5 px-4">Aporte Económico</th>
                      <th className="py-3.5 px-4">Última Participación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {participationRanking.map((row, index) => (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedHouse360Id(row.id)}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                              index === 0 && row.activitiesCount > 0
                                ? 'bg-amber-100 text-amber-800'
                                : index === 1 && row.activitiesCount > 0
                                ? 'bg-slate-200 text-slate-800'
                                : index === 2 && row.activitiesCount > 0
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            #{index + 1}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">
                            Casa #{row.house_number}
                          </div>
                          <div className="text-xs text-slate-500">{row.owner_name}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-indigo-700">
                            {row.activitiesCount} actividad(es) ({row.consistencyPct}%)
                          </div>
                          {row.eventTitles.length > 0 && (
                            <div className="text-[11px] text-slate-500 truncate max-w-xs">
                              {row.eventTitles.join(', ')}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap gap-1">
                            {row.supportTypes.length === 0 ? (
                              <span className="text-xs text-slate-400">Sin registro aún</span>
                            ) : (
                              row.supportTypes.map((st) => (
                                <span
                                  key={st}
                                  className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 capitalize"
                                >
                                  {st.replace('_', ' ')}
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-700">
                          ${formatCurrency(row.totalDonated)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500">
                          {row.lastParticipation || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : activeTab === 'finanzas' ? (
          /* ==================================================================
             MÓDULO 6: HISTORIAL FINANCIERO GENERAL (LIBRO MAYOR)
             ================================================================== */
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  Historial Financiero General (Libro Mayor)
                </h2>
                <p className="text-sm text-slate-600">
                  Control unificado de todas las entradas y salidas de dinero de la calle.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  onClick={exportLedgerToExcel}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  <Download className="w-4 h-4 text-emerald-600" />
                  Exportar Excel
                </button>
                <button
                  onClick={() => {
                    setGenReceiptFile(null);
                    setGenExpenseForm({
                      concept: '',
                      category: 'Mantenimiento General',
                      amount: '',
                      expense_date: new Date().toISOString().slice(0, 10),
                      vendor: '',
                      notes: ''
                    });
                    setIsGenExpenseModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700"
                >
                  <Plus className="w-4 h-4" />
                  Registrar Gasto General
                </button>
              </div>
            </div>

            {/* TARJETAS DE BALANCE CONSOLIDADO */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-emerald-200">
                <p className="text-xs font-semibold text-emerald-700 uppercase">
                  Total Ingresos (+)
                </p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">
                  ${formatCurrency(ledgerTotals.totalIncome)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Cuotas: ${formatCurrency(ledgerTotals.ordinaryIncome)} • Coop: $
                  {formatCurrency(ledgerTotals.coopIncome)}
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-rose-200">
                <p className="text-xs font-semibold text-rose-700 uppercase">
                  Total Egresos / Gastos (-)
                </p>
                <p className="text-2xl font-bold text-rose-600 mt-1">
                  ${formatCurrency(ledgerTotals.totalOutflow)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Proyectos y gastos generales
                </p>
              </div>

              <div className="bg-slate-900 text-white p-5 rounded-2xl">
                <p className="text-xs font-semibold text-slate-400 uppercase">
                  Saldo Disponible en Caja
                </p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">
                  ${formatCurrency(ledgerTotals.netBalance)}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">Balance real verificado</p>
              </div>
            </div>

            {/* FILTROS DEL LIBRO MAYOR */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por concepto, casa, proyecto o proveedor..."
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <select
                value={ledgerTypeFilter}
                onChange={(e) => setLedgerTypeFilter(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="todos">Todos los movimientos</option>
                <option value="ingreso">🟢 Solo Ingresos (+)</option>
                <option value="egreso">🔴 Solo Egresos (-)</option>
              </select>

              <select
                value={ledgerPeriodFilter}
                onChange={(e) => setLedgerPeriodFilter(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="todos">Todo el historial</option>
                <option value="mes">Este mes</option>
                <option value="trimestre">Último trimestre</option>
                <option value="anio">Este año</option>
              </select>
            </div>

            {/* TABLA DE MOVIMIENTOS DEL LIBRO MAYOR */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              {filteredLedger.length === 0 ? (
                <p className="p-10 text-center text-sm text-slate-500">
                  No hay movimientos financieros registrados con los filtros seleccionados.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                        <th className="py-3.5 px-4">Fecha</th>
                        <th className="py-3.5 px-4">Categoría</th>
                        <th className="py-3.5 px-4">Concepto / Detalle</th>
                        <th className="py-3.5 px-4">Importe</th>
                        <th className="py-3.5 px-4 text-right">Respaldo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLedger.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {item.date}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                                item.type === 'ingreso'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {item.category}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-900">{item.concept}</div>
                            <div className="text-xs text-slate-500">{item.detail}</div>
                          </td>
                          <td
                            className={`py-3.5 px-4 font-bold ${
                              item.type === 'ingreso' ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {item.type === 'ingreso' ? '+' : '-'}${formatCurrency(item.amount)}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {item.receipt_url && (
                                <button
                                  onClick={() =>
                                    handleViewReceipt({
                                      concept: item.concept,
                                      amount: item.amount,
                                      vendor: item.vendor,
                                      expense_date: item.date,
                                      receipt_url: item.receipt_url
                                    })
                                  }
                                  className="text-xs font-semibold text-indigo-600 hover:underline"
                                >
                                  Ver Ticket
                                </button>
                              )}
                              {item.deletableType === 'general_expense' && (
                                <button
                                  onClick={() =>
                                    setDeleteTarget({
                                      type: 'general_expense',
                                      item: item.rawItem
                                    })
                                  }
                                  className="p-1.5 text-slate-400 hover:text-rose-600"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ==================================================================
             MÓDULO ETAPA 5B: CENTRO DE REPORTES ADMINISTRATIVOS Y RESPALDOS
             ================================================================== */
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800">
                    Reportes Oficiales y Respaldos
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mt-1">
                  Reportes Administrativos y Copias de Seguridad
                </h2>
                <p className="text-sm text-slate-600">
                  Filtra información por fechas, periodos o vivienda y descárgala en Excel, PDF o respaldo total.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={exportGeneratedReportToExcel}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition shadow-sm"
                >
                  <Download className="w-4 h-4 text-emerald-600" />
                  Descargar Excel
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir / Guardar PDF
                </button>
              </div>
            </div>

            {/* SELECTOR DE REPORTE Y FILTROS */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tipo de Reporte
                  </label>
                  <select
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white font-semibold focus:border-slate-900 focus:outline-none"
                  >
                    <option value="general_pagos">1. Reporte General de Pagos</option>
                    <option value="viviendas_adeudos">2. Relación de Viviendas con Adeudos</option>
                    <option value="viviendas_corriente">3. Relación de Viviendas Al Corriente</option>
                    <option value="historial_ingresos">4. Historial General de Ingresos</option>
                    <option value="recaudacion_mensual">5. Recaudación Mensual / Comparativo</option>
                    <option value="reporte_cooperaciones">6. Resumen Financiero por Evento</option>
                    <option value="reporte_participacion">7. Reporte de Participación Vecinal</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Filtrar por Vivienda
                  </label>
                  <select
                    value={reportHouseId}
                    onChange={(e) => setReportHouseId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-slate-900 focus:outline-none"
                  >
                    <option value="todas">Todas las casas</option>
                    {houses.map((h) => (
                      <option key={h.id} value={h.id}>
                        Casa #{h.house_number} — {h.owner_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Periodo (Mes/Año)
                  </label>
                  <select
                    value={reportPeriod}
                    onChange={(e) => setReportPeriod(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-slate-900 focus:outline-none"
                  >
                    <option value="todos">Todos los periodos</option>
                    {availablePeriods.map((per) => (
                      <option key={per} value={per}>
                        {formatPeriodLabel(per)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Concepto / Palabra Clave
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Mantenimiento, Cal..."
                    value={reportConcept}
                    onChange={(e) => setReportConcept(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span>Desde:</span>
                  <input
                    type="date"
                    value={reportDateFrom}
                    onChange={(e) => setReportDateFrom(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span>Hasta:</span>
                  <input
                    type="date"
                    value={reportDateTo}
                    onChange={(e) => setReportDateTo(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                {(reportDateFrom || reportDateTo || reportPeriod !== 'todos' || reportHouseId !== 'todas' || reportConcept) && (
                  <button
                    onClick={() => {
                      setReportDateFrom('');
                      setReportDateTo('');
                      setReportPeriod('todos');
                      setReportHouseId('todas');
                      setReportConcept('');
                    }}
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            </div>

            {/* VISTA PREVIA DEL REPORTE GENERADO */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{generatedReport.title}</h3>
                  <p className="text-xs text-slate-500">
                    {generatedReport.rows.length} registro(s) encontrados
                  </p>
                </div>
              </div>

              {generatedReport.rows.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No existen registros reales que coincidan con los filtros seleccionados.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase bg-white">
                        {generatedReport.headers.map((h, i) => (
                          <th key={i} className="py-3 px-4">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {generatedReport.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50">
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="py-3 px-4 text-xs text-slate-800">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* SECCIÓN DE RESPALDO Y RESTAURACIÓN DE SEGURIDAD (PUNTO 8) */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
                  <Database className="w-5 h-5 text-emerald-600" />
                  <span>Respaldo Completo y Restauración de Información</span>
                </div>
                <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
                  Aunque toda tu información vive segura en la nube de PostgreSQL (Supabase), puedes descargar una copia de seguridad íntegra en formato <strong>.JSON</strong> en cualquier momento o restaurar viviendas desde un respaldo previo.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  onClick={handleDownloadFullBackup}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  Descargar Respaldo (.JSON)
                </button>

                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition shadow-sm cursor-pointer">
                  <Database className="w-4 h-4 text-slate-600" />
                  <span>{isRestoringBackup ? 'Restaurando...' : 'Restaurar Respaldo'}</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    disabled={isRestoringBackup}
                    onChange={handleRestoreBackupFile}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ========================================================================
          MODAL: REGISTRAR GASTO GENERAL DE LA CALLE (ETAPA 4)
         ======================================================================== */}
      {isGenExpenseModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Registrar Gasto General de la Calle
              </h3>
              <button
                onClick={() => setIsGenExpenseModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGeneralExpense} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Concepto del Gasto *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Pago de recibo de luz caseta / Compra de papelería"
                  value={genExpenseForm.concept}
                  onChange={(e) =>
                    setGenExpenseForm({ ...genExpenseForm, concept: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Categoría *
                  </label>
                  <select
                    value={genExpenseForm.category}
                    onChange={(e) =>
                      setGenExpenseForm({ ...genExpenseForm, category: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-slate-900 focus:outline-none"
                  >
                    <option value="Mantenimiento General">Mantenimiento General</option>
                    <option value="Servicios Contratados">Servicios Contratados</option>
                    <option value="Compra de Materiales">Compra de Materiales</option>
                    <option value="Papelería y Administración">Papelería y Administración</option>
                    <option value="Seguridad">Seguridad</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Importe ($) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={genExpenseForm.amount}
                    onChange={(e) =>
                      setGenExpenseForm({ ...genExpenseForm, amount: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha del Gasto *
                  </label>
                  <input
                    type="date"
                    required
                    value={genExpenseForm.expense_date}
                    onChange={(e) =>
                      setGenExpenseForm({ ...genExpenseForm, expense_date: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Proveedor / Establecimiento
                  </label>
                  <input
                    type="text"
                    placeholder="Opcional"
                    value={genExpenseForm.vendor}
                    onChange={(e) =>
                      setGenExpenseForm({ ...genExpenseForm, vendor: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Comprobante / Ticket (Opcional)
                </label>
                <div className="border-2 border-dashed border-slate-300 rounded-xl p-3 text-center">
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setGenReceiptFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-900 file:text-white"
                  />
                  {genReceiptFile && (
                    <p className="text-xs text-emerald-700 font-medium mt-1">
                      Archivo seleccionado: {genReceiptFile.name}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observaciones
                </label>
                <input
                  type="text"
                  placeholder="Notas adicionales..."
                  value={genExpenseForm.notes}
                  onChange={(e) => setGenExpenseForm({ ...genExpenseForm, notes: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsGenExpenseModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingGenExpense}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {savingGenExpense ? 'Guardando...' : 'Guardar Gasto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL: CREAR / EDITAR COOPERACIÓN O EVENTO
         ======================================================================== */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-xl overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-base font-bold text-slate-900">
                {editingPayment ? 'Editar Registro de Pago / Abono' : 'Registrar Pago o Adeudo Mensual'}
              </h3>
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePayment} className="p-6 space-y-4">
              {duplicateWarning && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{duplicateWarning}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vivienda *
                  </label>
                  <select
                    required
                    value={paymentForm.house_id}
                    onChange={(e) => {
                      const newHouseId = e.target.value;
                      setPaymentForm({ ...paymentForm, house_id: newHouseId });
                      checkDuplicatePayment(
                        newHouseId,
                        paymentForm.concept,
                        paymentForm.period,
                        editingPayment?.id
                      );
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-slate-900 focus:outline-none"
                  >
                    {houses.map((h) => (
                      <option key={h.id} value={h.id}>
                        Casa #{h.house_number} — {h.owner_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Periodo Correspondiente (Mes/Año) *
                  </label>
                  <input
                    type="month"
                    required
                    value={paymentForm.period}
                    onChange={(e) => {
                      const newPeriod = e.target.value;
                      const updated = updatePaymentFormAmounts(
                        paymentForm.amount_due,
                        paymentForm.amount_paid,
                        { ...paymentForm, period: newPeriod, due_date: `${newPeriod}-10` }
                      );
                      setPaymentForm(updated);
                      checkDuplicatePayment(
                        paymentForm.house_id,
                        paymentForm.concept,
                        newPeriod,
                        editingPayment?.id
                      );
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Concepto *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Cuota de Mantenimiento, Vigilancia, Agua..."
                  value={paymentForm.concept}
                  onChange={(e) => {
                    const newConcept = e.target.value;
                    setPaymentForm({ ...paymentForm, concept: newConcept });
                    checkDuplicatePayment(
                      paymentForm.house_id,
                      newConcept,
                      paymentForm.period,
                      editingPayment?.id
                    );
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Importe a Pagar ($) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={paymentForm.amount_due}
                    onChange={(e) =>
                      setPaymentForm(
                        updatePaymentFormAmounts(e.target.value, paymentForm.amount_paid, paymentForm)
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Importe Pagado ($) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={paymentForm.amount_paid}
                    onChange={(e) =>
                      setPaymentForm(
                        updatePaymentFormAmounts(paymentForm.amount_due, e.target.value, paymentForm)
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Pon 0 si no ha pagado ese mes</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Estado Automático
                  </label>
                  <select
                    value={paymentForm.status}
                    onChange={(e) => setPaymentForm({ ...paymentForm, status: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-slate-50 font-semibold focus:border-slate-900 focus:outline-none"
                  >
                    <option value="pagado">🟢 Pagado</option>
                    <option value="parcial">🔵 Parcial</option>
                    <option value="pendiente">🟡 Pendiente</option>
                    <option value="vencido">🔴 Vencido (Adeudo)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha en que Pagó {Number(paymentForm.amount_paid) === 0 && '(Opcional si debe)'}
                  </label>
                  <input
                    type="date"
                    value={paymentForm.payment_date}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, payment_date: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Método de Pago
                  </label>
                  <select
                    value={paymentForm.payment_method}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, payment_method: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-slate-900 focus:outline-none"
                  >
                    <option value="efectivo">Efectivo</option>
                    <option value="transferencia">Transferencia Bancaria</option>
                    <option value="otro">Otro</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observaciones
                </label>
                <input
                  type="text"
                  placeholder="Ej. Abonó la mitad y queda pendiente el resto, transferencia ref #..."
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {savingPayment ? 'Guardando...' : 'Guardar Movimiento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL: GENERACIÓN MASIVA DE CUOTA MENSUAL
         ======================================================================== */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Generar Cuota Mensual en Lote
                </h3>
              </div>
              <button
                onClick={() => setIsBulkModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBulkGenerateCharges} className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Esta herramienta crea automáticamente el cargo pendiente (con $0 pagado) para todas las casas que aún no tengan registrado ese mes, facilitando identificar quién falta por pagar.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Periodo (Mes y Año) *
                </label>
                <input
                  type="month"
                  required
                  value={bulkForm.period}
                  onChange={(e) =>
                    setBulkForm({
                      ...bulkForm,
                      period: e.target.value,
                      due_date: `${e.target.value}-10`
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Concepto *
                  </label>
                  <input
                    type="text"
                    required
                    value={bulkForm.concept}
                    onChange={(e) => setBulkForm({ ...bulkForm, concept: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Importe por Casa ($) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={bulkForm.amount_due}
                    onChange={(e) => setBulkForm({ ...bulkForm, amount_due: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bulkForm.onlyActiveHouses}
                  onChange={(e) =>
                    setBulkForm({ ...bulkForm, onlyActiveHouses: e.target.checked })
                  }
                  className="rounded text-slate-900"
                />
                <span>Aplicar únicamente a viviendas Habitadas o Rentadas</span>
              </label>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsBulkModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isGeneratingBulk}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {isGeneratingBulk ? 'Generando...' : 'Generar Cargos'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL: AGREGAR / EDITAR VIVIENDA
         ======================================================================== */}
      {isHouseModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-xl overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-base font-bold text-slate-900">
                {editingHouse
                  ? `Editar Vivienda #${editingHouse.house_number}`
                  : 'Registrar Nueva Vivienda'}
              </h3>
              <button
                onClick={() => setIsHouseModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveHouse} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Número o ID de Casa *
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. 104, 12-A, Lote 5"
                    value={houseForm.house_number}
                    onChange={(e) =>
                      setHouseForm({ ...houseForm, house_number: e.target.value })
                    }
                    className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                      formErrors.house_number ? 'border-rose-500' : 'border-slate-300 focus:border-slate-900'
                    }`}
                  />
                  {formErrors.house_number && (
                    <p className="text-xs text-rose-600 mt-1">{formErrors.house_number}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Folio de Pago *
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. FOL-001"
                    value={houseForm.payment_folio}
                    onChange={(e) =>
                      setHouseForm({ ...houseForm, payment_folio: e.target.value })
                    }
                    className={`w-full rounded-xl border px-3.5 py-2 text-sm font-mono uppercase focus:outline-none ${
                      formErrors.payment_folio ? 'border-rose-500' : 'border-slate-300 focus:border-slate-900'
                    }`}
                  />
                  {formErrors.payment_folio && (
                    <p className="text-xs text-rose-600 mt-1">{formErrors.payment_folio}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nombre del Propietario *
                  </label>
                  <input
                    type="text"
                    placeholder="Nombre completo"
                    value={houseForm.owner_name}
                    onChange={(e) =>
                      setHouseForm({ ...houseForm, owner_name: e.target.value })
                    }
                    className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                      formErrors.owner_name ? 'border-rose-500' : 'border-slate-300 focus:border-slate-900'
                    }`}
                  />
                  {formErrors.owner_name && (
                    <p className="text-xs text-rose-600 mt-1">{formErrors.owner_name}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Residente o Inquilino (Opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Si es rentada o vive alguien más"
                    value={houseForm.resident_name}
                    onChange={(e) =>
                      setHouseForm({ ...houseForm, resident_name: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Teléfono Principal *
                  </label>
                  <input
                    type="tel"
                    placeholder="Ej. 33 1234 5678"
                    value={houseForm.primary_phone}
                    onChange={(e) =>
                      setHouseForm({ ...houseForm, primary_phone: e.target.value })
                    }
                    className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${
                      formErrors.primary_phone ? 'border-rose-500' : 'border-slate-300 focus:border-slate-900'
                    }`}
                  />
                  {formErrors.primary_phone && (
                    <p className="text-xs text-rose-600 mt-1">{formErrors.primary_phone}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Teléfono Secundario (Opcional)
                  </label>
                  <input
                    type="tel"
                    placeholder="Contacto alterno"
                    value={houseForm.secondary_phone}
                    onChange={(e) =>
                      setHouseForm({ ...houseForm, secondary_phone: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Estado de la Vivienda
                </label>
                <select
                  value={houseForm.status}
                  onChange={(e) => setHouseForm({ ...houseForm, status: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-slate-900 focus:outline-none"
                >
                  <option value="habitada">Habitada por propietario</option>
                  <option value="rentada">Rentada / Inquilinos</option>
                  <option value="deshabitada">Deshabitada / En venta</option>
                  <option value="otro">Otro</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observaciones Administrativas
                </label>
                <textarea
                  rows={3}
                  placeholder="Notas relevantes sobre la vivienda, acuerdos especiales, etc."
                  value={houseForm.notes}
                  onChange={(e) => setHouseForm({ ...houseForm, notes: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsHouseModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingHouse}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {savingHouse
                    ? 'Guardando...'
                    : editingHouse
                    ? 'Guardar Cambios'
                    : 'Registrar Vivienda'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL: CONFIRMACIÓN DE ELIMINACIÓN SEGURA
         ======================================================================== */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              {deleteTarget.type === 'house'
                ? `¿Eliminar Vivienda #${deleteTarget.item.house_number}?`
                : deleteTarget.type === 'payment'
                ? `¿Eliminar registro de pago?`
                : deleteTarget.type === 'project'
                ? `¿Eliminar proyecto "${deleteTarget.item.title}"?`
                : deleteTarget.type === 'contribution'
                ? `¿Eliminar aportación de Casa #${deleteTarget.item.house_number}?`
                : `¿Eliminar gasto "${deleteTarget.item.concept}"?`}
            </h3>
            <p className="text-sm text-slate-600 mt-2">
              {deleteTarget.type === 'house' ? (
                <>
                  Estás a punto de eliminar el registro de <strong>{deleteTarget.item.owner_name}</strong> (Folio {deleteTarget.item.payment_folio}) junto con su historial asociado.
                </>
              ) : deleteTarget.type === 'payment' ? (
                <>
                  Se eliminará el movimiento de <strong>{deleteTarget.item.concept}</strong> ({formatPeriodLabel(deleteTarget.item.period)}) de la <strong>Casa #{deleteTarget.item.house_number}</strong>.
                </>
              ) : (
                <>
                  Esta acción eliminará permanentemente el registro seleccionado de la base de datos y quedará asentada en la bitácora de auditoría.
                </>
              )}
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {isDeleting ? 'Eliminando...' : 'Sí, Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL: EXPEDIENTE INDIVIDUAL 360° POR VIVIENDA (PUNTO 7)
         ======================================================================== */}
      {selectedHouse360 && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-3xl w-full overflow-hidden my-8">
            {/* CABECERA DEL EXPEDIENTE */}
            <div className="px-6 py-5 bg-slate-900 text-white flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-emerald-400 font-mono bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-700/50">
                    {selectedHouse360.payment_folio}
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${selectedHouse360.paymentStatus.badgeClass}`}
                  >
                    {selectedHouse360.paymentStatus.label}
                  </span>
                </div>
                <h3 className="text-xl font-bold mt-1.5">
                  Expediente Integral — Casa #{selectedHouse360.house_number}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Propietario: <strong className="text-slate-200">{selectedHouse360.owner_name}</strong>
                  {selectedHouse360.resident_name && ` • Residente: ${selectedHouse360.resident_name}`}
                </p>
              </div>
              <button
                onClick={() => setSelectedHouse360Id(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* DATOS DE CONTACTO Y RESUMEN FINANCIERO */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Contacto</p>
                  <p className="font-mono text-sm font-bold text-slate-900 mt-1">
                    {selectedHouse360.primary_phone}
                  </p>
                  {selectedHouse360.secondary_phone && (
                    <p className="font-mono text-xs text-slate-500">
                      Alt: {selectedHouse360.secondary_phone}
                    </p>
                  )}
                  <p className="text-xs text-slate-500 capitalize mt-1">
                    Estado: <strong>{selectedHouse360.status}</strong>
                  </p>
                </div>

                <div className="bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-200">
                  <p className="text-[11px] font-semibold text-emerald-800 uppercase">Total Pagado</p>
                  <p className="text-xl font-bold text-emerald-700 mt-1">
                    ${formatCurrency(selectedHouse360.paymentStatus.totalPaid)}
                  </p>
                  <p className="text-xs text-emerald-600 mt-1">En cuotas ordinarias</p>
                </div>

                <div className="bg-rose-50/60 p-3.5 rounded-xl border border-rose-200">
                  <p className="text-[11px] font-semibold text-rose-800 uppercase">Adeudo / Pendiente</p>
                  <p className="text-xl font-bold text-rose-700 mt-1">
                    ${formatCurrency(selectedHouse360.paymentStatus.totalOwed)}
                  </p>
                  <p className="text-xs text-rose-600 mt-1">
                    {selectedHouse360.paymentStatus.overdueMonths.length} mes(es) vencidos
                  </p>
                </div>
              </div>

              {/* DESGLOSE DE MESES ADEUDADOS (SI EXISTEN) */}
              {(selectedHouse360.paymentStatus.overdueMonths.length > 0 ||
                selectedHouse360.paymentStatus.pendingMonths.length > 0) && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200">
                  <h4 className="text-xs font-bold uppercase text-rose-800 mb-2">
                    Detalle de Periodos sin Liquidar
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedHouse360.paymentStatus.overdueMonths.map((m, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-white border border-rose-300 text-xs font-semibold text-rose-700"
                      >
                        🔴 {m.label}: Debe ${formatCurrency(m.balance)}
                      </span>
                    ))}
                    {selectedHouse360.paymentStatus.pendingMonths.map((m, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-amber-700"
                      >
                        🟡 {m.label}: Pendiente ${formatCurrency(m.balance)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* HISTORIAL COMPLETO DE CUOTAS DE ESTA VIVIENDA */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-bold text-slate-900">
                    Historial de Cuotas y Movimientos ({selectedHouse360.housePayments.length})
                  </h4>
                  <button
                    onClick={() => openNewPaymentModal(selectedHouse360.id, false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Registrar Pago / Adeudo
                  </button>
                </div>

                {selectedHouse360.housePayments.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
                    Esta vivienda aún no tiene cuotas registradas en su historial.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                        <tr>
                          <th className="py-2.5 px-3">Periodo</th>
                          <th className="py-2.5 px-3">Concepto</th>
                          <th className="py-2.5 px-3">Pagado / Cuota</th>
                          <th className="py-2.5 px-3">Estado</th>
                          <th className="py-2.5 px-3 text-right">Acción</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedHouse360.housePayments
                          .slice()
                          .sort((a, b) => b.period.localeCompare(a.period))
                          .map((hp) => {
                            const bal = Math.max(0, Number(hp.amount_due) - Number(hp.amount_paid));
                            return (
                              <tr key={hp.id}>
                                <td className="py-2.5 px-3 font-semibold capitalize">
                                  {formatPeriodLabel(hp.period)}
                                </td>
                                <td className="py-2.5 px-3 text-slate-600">{hp.concept}</td>
                                <td className="py-2.5 px-3">
                                  ${formatCurrency(hp.amount_paid)} / ${formatCurrency(hp.amount_due)}
                                </td>
                                <td className="py-2.5 px-3">
                                  {bal === 0 ? (
                                    <span className="text-emerald-700 font-semibold">Pagado</span>
                                  ) : (
                                    <span className="text-rose-600 font-semibold">
                                      Debe ${formatCurrency(bal)}
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  <button
                                    onClick={() => openEditPaymentModal(hp)}
                                    className="text-blue-600 hover:underline font-medium"
                                  >
                                    Editar
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* OBSERVACIONES ADMINISTRATIVAS */}
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase mb-1">
                  Observaciones Administrativas de la Vivienda
                </p>
                <p className="text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs leading-relaxed">
                  {selectedHouse360.notes || 'Sin observaciones registradas.'}
                </p>
              </div>

              {/* COOPERACIONES REALIZADAS POR ESTA VIVIENDA */}
              <div>
                <h4 className="text-sm font-bold text-slate-900 mb-2">
                  Participación en Cooperaciones y Eventos ({selectedHouse360.houseContributions?.length || 0})
                </h4>
                {!selectedHouse360.houseContributions ||
                selectedHouse360.houseContributions.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    Sin cooperaciones extraordinarias registradas aún.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                        <tr>
                          <th className="py-2 px-3">Proyecto / Actividad</th>
                          <th className="py-2 px-3">Tipo</th>
                          <th className="py-2 px-3">Aporte</th>
                          <th className="py-2 px-3">Fecha</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedHouse360.houseContributions.map((hc) => (
                          <tr key={hc.id}>
                            <td className="py-2 px-3 font-semibold">{hc.project_title}</td>
                            <td className="py-2 px-3 capitalize">
                              {hc.contribution_type.replace('_', ' ')}
                            </td>
                            <td className="py-2 px-3 font-semibold text-emerald-700">
                              ${formatCurrency(hc.amount)}
                            </td>
                            <td className="py-2 px-3 text-slate-500">{hc.contribution_date}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setSelectedHouse360Id(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-slate-900 text-white"
              >
                Cerrar Expediente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL: CREAR / EDITAR COOPERACIÓN O EVENTO (ETAPA 3)
         ======================================================================== */}
      {isProjectModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingProject ? 'Editar Cooperación / Proyecto' : 'Nueva Cooperación o Evento'}
              </h3>
              <button
                onClick={() => setIsProjectModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProject} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre del Evento o Proyecto *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Compra de cal y limpieza de áreas verdes"
                  value={projectForm.title}
                  onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descripción y Objetivo
                </label>
                <textarea
                  rows={2}
                  placeholder="Explica a los vecinos para qué se utilizará esta cooperación..."
                  value={projectForm.description}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha de Inicio *
                  </label>
                  <input
                    type="date"
                    required
                    value={projectForm.start_date}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, start_date: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha Límite (Opcional)
                  </label>
                  <input
                    type="date"
                    value={projectForm.deadline}
                    onChange={(e) => setProjectForm({ ...projectForm, deadline: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Meta Económica ($) (Opcional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Ej. 3000"
                    value={projectForm.financial_goal}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, financial_goal: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Aporte Sugerido p/ Casa ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Ej. 150"
                    value={projectForm.suggested_amount}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, suggested_amount: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Estado del Proyecto
                </label>
                <select
                  value={projectForm.status}
                  onChange={(e) => setProjectForm({ ...projectForm, status: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-slate-900 focus:outline-none"
                >
                  <option value="activa">Activa (Recibiendo aportaciones)</option>
                  <option value="finalizada">Finalizada (Conserva saldo disponible)</option>
                  <option value="cancelada">Cancelada</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsProjectModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingProject}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {savingProject ? 'Guardando...' : 'Guardar Cooperación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL: REGISTRAR APORTACIÓN DE VECINO (ECONÓMICA O VOLUNTARIADO)
         ======================================================================== */}
      {isContributionModalOpen && activeProjectDetail && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Registrar Aportación — {activeProjectDetail.title}
              </h3>
              <button
                onClick={() => setIsContributionModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveContribution} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Vivienda que Aporta *
                </label>
                <select
                  required
                  value={contributionForm.house_id}
                  onChange={(e) =>
                    setContributionForm({ ...contributionForm, house_id: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-slate-900 focus:outline-none"
                >
                  {houses.map((h) => (
                    <option key={h.id} value={h.id}>
                      Casa #{h.house_number} — {h.owner_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tipo de Participación *
                  </label>
                  <select
                    value={contributionForm.contribution_type}
                    onChange={(e) => {
                      const type = e.target.value;
                      setContributionForm({
                        ...contributionForm,
                        contribution_type: type,
                        amount: type === 'economica' ? contributionForm.amount : '0'
                      });
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-slate-900 focus:outline-none"
                  >
                    <option value="economica">💰 Aportación Económica</option>
                    <option value="mano_de_obra">🛠️ Mano de Obra / Trabajo</option>
                    <option value="materiales">🧱 Donación de Materiales</option>
                    <option value="otro">🤝 Otro Apoyo Comunitario</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Importe Aportado ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={contributionForm.amount}
                    onChange={(e) =>
                      setContributionForm({ ...contributionForm, amount: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha de Aportación *
                  </label>
                  <input
                    type="date"
                    required
                    value={contributionForm.contribution_date}
                    onChange={(e) =>
                      setContributionForm({
                        ...contributionForm,
                        contribution_date: e.target.value
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Método de Entrega
                  </label>
                  <select
                    value={contributionForm.payment_method}
                    onChange={(e) =>
                      setContributionForm({ ...contributionForm, payment_method: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:border-slate-900 focus:outline-none"
                  >
                    <option value="efectivo">Efectivo</option>
                    <option value="transferencia">Transferencia</option>
                    <option value="especie">En Especie / Trabajo</option>
                    <option value="otro">Otro</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observaciones o Detalle del Apoyo
                </label>
                <input
                  type="text"
                  placeholder="Ej. Apoyó pintando la banqueta toda la mañana / Ref #1234"
                  value={contributionForm.notes}
                  onChange={(e) =>
                    setContributionForm({ ...contributionForm, notes: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsContributionModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingContribution}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {savingContribution ? 'Guardando...' : 'Guardar Aportación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL: REGISTRAR GASTO DE PROYECTO + SUBIDA DE TICKET
         ======================================================================== */}
      {isExpenseModalOpen && activeProjectDetail && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Registrar Gasto y Comprobante
              </h3>
              <button
                onClick={() => setIsExpenseModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Concepto del Gasto *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Compra de 3 bultos de cal"
                  value={expenseForm.concept}
                  onChange={(e) => setExpenseForm({ ...expenseForm, concept: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Importe Gastado ($) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="450.00"
                    value={expenseForm.amount}
                    onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha del Gasto *
                  </label>
                  <input
                    type="date"
                    required
                    value={expenseForm.expense_date}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, expense_date: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Establecimiento o Proveedor
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Ferretería El Sol"
                    value={expenseForm.vendor}
                    onChange={(e) => setExpenseForm({ ...expenseForm, vendor: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    No. de Ticket o Factura
                  </label>
                  <input
                    type="text"
                    placeholder="Opcional"
                    value={expenseForm.invoice_number}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, invoice_number: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fotografía del Ticket, Factura o Recibo (Opcional)
                </label>
                <div className="border-2 border-dashed border-slate-300 rounded-xl p-3 text-center hover:border-slate-400 transition">
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-900 file:text-white hover:file:bg-slate-800"
                  />
                  {receiptFile && (
                    <p className="text-xs text-emerald-700 font-medium mt-1.5">
                      Archivo listo: {receiptFile.name}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descripción Detallada / Notas
                </label>
                <input
                  type="text"
                  placeholder="Detalles adicionales de la compra..."
                  value={expenseForm.description}
                  onChange={(e) =>
                    setExpenseForm({ ...expenseForm, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingExpense}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {savingExpense ? 'Subiendo y guardando...' : 'Guardar Gasto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL: VISOR DE COMPROBANTE / TICKET DE COMPRA
         ======================================================================== */}
      {viewingReceipt && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">{viewingReceipt.title}</h3>
                <p className="text-xs text-slate-500">
                  {viewingReceipt.vendor || 'Comprobante'} • {viewingReceipt.date}
                </p>
              </div>
              <button
                onClick={() => setViewingReceipt(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 max-h-[75vh] overflow-auto flex items-center justify-center">
              {viewingReceipt.isPdf ? (
                <iframe
                  src={viewingReceipt.url}
                  title="Comprobante PDF"
                  className="w-full h-[65vh] rounded-lg border border-slate-300"
                />
              ) : (
                <img
                  src={viewingReceipt.url}
                  alt="Ticket de compra"
                  className="max-h-[68vh] w-auto rounded-xl shadow-md object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL: BITÁCORA DE AUDITORÍA DE SEGURIDAD
         ======================================================================== */}
      {showAuditModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Bitácora de Cambios Administrativos
                </h3>
              </div>
              <button
                onClick={() => setShowAuditModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 max-h-[60vh] overflow-y-auto space-y-3">
              {auditLogs.length === 0 ? (
                <p className="text-center text-sm text-slate-500 py-8">
                  No hay movimientos registrados en la bitácora aún.
                </p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-xl border border-slate-100 bg-slate-50 flex items-start justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                            log.action === 'DELETE'
                              ? 'bg-rose-100 text-rose-700'
                              : log.action === 'UPDATE'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {log.action}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          {log.user_email}
                        </span>
                      </div>
                      <p className="text-sm text-slate-800 mt-1">{log.record_summary}</p>
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString('es-MX', {
                        dateStyle: 'short',
                        timeStyle: 'short'
                      })}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
