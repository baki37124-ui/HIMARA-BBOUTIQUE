import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  CheckCircle2,
  Download,
  ImagePlus,
  KeyRound,
  Layout,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  CLOUDFLARE_PROJECT_NAME,
  FIREBASE_PROJECT_NAME,
  getFirebaseConfig,
  signInWithHimaraGoogle,
} from '../firebase';
import type {
  AiAssistantConfig,
  AuditLogEntry,
  BranchDefinition,
  CarouselBlockConfig,
  CommissionSettings,
  ConfigVersionRecord,
  CustomFormDefinition,
  DesignConfig,
  EdificeSnapshot,
  EncryptedBackupSummary,
  FormFieldConfig,
  HeroGallerySlide,
  HomeSectionId,
  JobOffer,
  LegalPageContent,
  MemberAccountSummary,
  OrderReceipt,
  PageRoute,
  PasserelleItem,
  PaymentMethodConfig,
  SanctionRecord,
  SellerShop,
  ServerAlertRecord,
  SocialNetworkConfig,
  StoreItem,
  SystemConfig,
  TunnelDefinition,
  UserSellerRecord,
} from '../types/himara';
import { INITIAL_SYSTEM_CONFIG } from '../data/himaraInitialData';
import {
  DASHBOARD_AMBIENT_VIDEOS,
  INTERNATIONAL_LANGUAGES,
  NATIONAL_DRC_LANGUAGES,
} from '../data/globalLanguagesAndCountries';
import {
  MR_KWITI_ROUTES,
  MR_KWITI_TARIFS_DELAIS_SOURCE,
} from '../data/mrKwitiPrompts';
import { HIMARA_MASTER_KNOWLEDGE } from '../data/himaraAiKnowledge';
import { getLiveBoutiqueUrl, readImageAsDataUrl, safeFetchJson } from '../utils/himaraHelpers';
import {
  downloadCompleteLegalPackPdf,
  downloadLegalPagePdf,
} from '../utils/himaraPdfGenerator';

type AdminTabId =
  | 'dashboard'
  | 'architecture'
  | 'branches'
  | 'forms'
  | 'carousels'
  | 'tunnels'
  | 'payments'
  | 'socials'
  | 'users'
  | 'contents'
  | 'legal'
  | 'design'
  | 'ai'
  | 'system'
  | 'audit';

interface AdminSettingsViewProps {
  branches: BranchDefinition[];
  formFields: FormFieldConfig[];
  customForms: CustomFormDefinition[];
  carouselBlocks: CarouselBlockConfig[];
  items: StoreItem[];
  tunnels: TunnelDefinition[];
  passerelles: PasserelleItem[];
  paymentMethods: PaymentMethodConfig[];
  commissions: CommissionSettings;
  socialNetworks: SocialNetworkConfig[];
  usersSellers: UserSellerRecord[];
  legalPages: LegalPageContent[];
  design: DesignConfig;
  aiAssistants: AiAssistantConfig[];
  system: SystemConfig;
  auditLogs: AuditLogEntry[];
  onSetBranches: (next: BranchDefinition[], logAction?: string) => void;
  onSetFormFields: (next: FormFieldConfig[], logAction?: string) => void;
  onSetCustomForms: (next: CustomFormDefinition[], logAction?: string) => void;
  onSetCarouselBlocks: (next: CarouselBlockConfig[], logAction?: string) => void;
  onSetItems: (next: StoreItem[], logAction?: string) => void;
  onSetTunnels: (next: TunnelDefinition[], logAction?: string) => void;
  onSetPasserelles: (next: PasserelleItem[], logAction?: string) => void;
  onSetPaymentMethods: (next: PaymentMethodConfig[], logAction?: string) => void;
  onSetCommissions: (next: CommissionSettings, logAction?: string) => void;
  onSetSocialNetworks: (next: SocialNetworkConfig[], logAction?: string) => void;
  onSetUsersSellers: (next: UserSellerRecord[], logAction?: string) => void;
  onSetLegalPages: (next: LegalPageContent[], logAction?: string) => void;
  onSetDesign: (next: DesignConfig, logAction?: string) => void;
  onSetAiAssistants: (next: AiAssistantConfig[], logAction?: string) => void;
  onSetSystem: (next: SystemConfig, logAction?: string) => void;
  onExportSnapshot: () => EdificeSnapshot;
  onImportSnapshot: (snapshot: EdificeSnapshot) => void;
  onResetFactory: () => void;
  onPublishAllChanges: () => void;
  firebaseUser?: User | null;
  onSyncEdificeToFirebase?: () => Promise<void>;
  onLoadEdificeFromFirebase?: () => Promise<boolean>;
  adminSessionToken: string;
  onSetAdminSessionToken: (token: string) => void;
  onReloadPublicConfig: () => Promise<void>;
  onRefreshServerCatalog: () => Promise<void>;
  onRefreshVvipPromax: () => Promise<void>;
  onBulkPublishedToPublic?: (payload: {
    items?: StoreItem[];
    sellerShops?: SellerShop[];
    jobOffers?: JobOffer[];
    activeSlots?: import('../types/himara').VvipPromaxSlot[];
  }) => void;
  sellerShops: SellerShop[];
  jobOffers: JobOffer[];
}

const SIDEBAR_TABS: { id: AdminTabId; label: string }[] = [
  { id: 'dashboard', label: 'Tableau de bord' },
  { id: 'architecture', label: 'Architecture & Espace vert' },
  { id: 'branches', label: 'Rubriques et branches' },
  { id: 'forms', label: 'Formulaires' },
  { id: 'carousels', label: 'Accueil et carrousels' },
  { id: 'tunnels', label: 'Tunnels et passerelles' },
  { id: 'payments', label: 'Paiements et commissions' },
  { id: 'socials', label: 'Réseaux sociaux' },
  { id: 'users', label: 'Utilisateurs et vendeurs' },
  { id: 'contents', label: 'Contenus' },
  { id: 'legal', label: 'Pages légales' },
  { id: 'design', label: 'Design' },
  { id: 'ai', label: 'Intelligence artificielle' },
  { id: 'system', label: 'Système' },
  { id: 'audit', label: "Journal d'audit" },
];

const HOME_SECTION_LABELS: Record<HomeSectionId, { title: string; desc: string }> = {
  presence: {
    title: 'Présence RDC (Drapeau) & Monde (Globe)',
    desc: 'Apparition séquentielle des villes de la RDC devant le drapeau et des pays devant le globe terrestre.',
  },
  branches: {
    title: 'Panneaux des branches',
    desc: 'Cartes d’entrée principales (Himara App, Himara Kiosque et branches sur mesure).',
  },
  carousels: {
    title: 'Blocs de carrousels (4 cartes)',
    desc: 'Les blocs animés VVIP, VIP, App populaires, Kiosque, Nouveautés et Sélection.',
  },
  tunnels: {
    title: 'Tunnels & Passerelles',
    desc: 'Parcours guidés étape par étape et passerelles visuelles entre rubriques.',
  },
  payments: {
    title: 'Moyens de paiement (logos)',
    desc: 'M-Pesa, IllicoCash, Airtel Money, Orange Money, Afrimoney, Visa, Mastercard, PayPal.',
  },
  directory: {
    title: 'Annuaire de toutes les pages',
    desc: 'Boutons d’accès direct vers toutes les pages boutique et légales.',
  },
};

const CAPABILITY_CARDS: { tab: AdminTabId; title: string; body: string }[] = [
  {
    tab: 'architecture',
    title: 'Architecture & Espace vert',
    body: "Réordonner ou masquer chaque section de la boutique, ajouter des images dans l'espace vert Hero, gérer la largeur et l'ossature.",
  },
  {
    tab: 'branches',
    title: 'Rubriques et branches',
    body: 'Créer, renommer, déplacer, masquer ou supprimer une branche ; ajouter une nouvelle branche à côté de Himara App et Himara Kiosque.',
  },
  {
    tab: 'forms',
    title: 'Formulaires',
    body: "Ajouter, retirer, réordonner ou rendre obligatoire n'importe quel champ : texte, nombre, liste, date, image, vidéo, fichier, lien.",
  },
  {
    tab: 'carousels',
    title: 'Accueil et carrousels',
    body: 'Fond photo ou vidéo, quatre grands tableaux de carrousels (deux à deux), contenu, ordre, durée, règles automatiques, visibilité.',
  },
  {
    tab: 'tunnels',
    title: 'Tunnels et passerelles',
    body: 'Modifier chaque étape, ajouter ou supprimer un tunnel, créer des liens entre rubriques.',
  },
  {
    tab: 'payments',
    title: 'Paiements et commissions',
    body: 'Ajouter ou retirer un moyen de paiement, son logo et son lien ; fixer les formules 15 % et 25 %, prix, retraits, remboursements.',
  },
  {
    tab: 'socials',
    title: 'Réseaux sociaux',
    body: 'Ajouter, changer ou retirer le lien de chaque logo.',
  },
  {
    tab: 'users',
    title: 'Utilisateurs et vendeurs',
    body: 'Valider ou refuser un vendeur, créer, bloquer, bannir, réactiver, changer les rôles, déléguer.',
  },
  {
    tab: 'contents',
    title: 'Contenus',
    body: 'Publier, modifier, retirer, restaurer toute application, tout livre, tout article, toute image ou vidéo.',
  },
  {
    tab: 'legal',
    title: 'Pages légales et règlement',
    body: 'Modifier chaque page, publier une nouvelle version, imposer sa validation avant tout contrat.',
  },
  {
    tab: 'design',
    title: 'Design',
    body: 'Couleurs, polices, logo, décor Okapi, animations, défilement doux, mode sombre.',
  },
  {
    tab: 'ai',
    title: 'Intelligence artificielle',
    body: 'Pouvoirs, consignes et outils de Wonder, Boss et King.',
  },
  {
    tab: 'system',
    title: 'Système',
    body: 'Langues, devises, domaines, SEO, sauvegardes, restauration, mode maintenance, sécurité.',
  },
];

const ROUTE_OPTIONS: { value: PageRoute; label: string }[] = [
  { value: 'home', label: 'Accueil Boutique' },
  { value: 'app-branch', label: 'Himara App' },
  { value: 'kiosque-branch', label: 'Himara Kiosque' },
  { value: 'event-branch', label: 'Himara Événement' },
  { value: 'product-detail', label: 'Fiche article' },
  { value: 'cart', label: 'Panier' },
  { value: 'checkout', label: 'Paiement' },
  { value: 'publish-select', label: 'Publier (sélection)' },
  { value: 'publish-app', label: 'Formulaire App' },
  { value: 'publish-kiosque', label: 'Formulaire Kiosque' },
  { value: 'publish-event', label: 'Formulaire Événement' },
  { value: 'jobs', label: 'Himara Emplois' },
  { value: 'account', label: 'Mon compte' },
  { value: 'seller-space', label: 'Espace vendeur' },
  { value: 'developer-space', label: 'Espace développeur' },
  { value: 'help-center', label: "Centre d'aide" },
  { value: 'legal', label: 'Pages légales' },
  { value: 'admin', label: 'Réglages Admin' },
];

export function AdminSettingsView(props: AdminSettingsViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTabId>('dashboard');
  const [toast, setToast] = useState<string>('');
  const [adminSearchQuery, setAdminSearchQuery] = useState('');

  // Form builder states
  const [showAddField, setShowAddField] = useState(false);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldTarget, setNewFieldTarget] = useState('app');
  const [newFieldType, setNewFieldType] = useState<FormFieldConfig['type']>('Texte');
  const [newFieldRequired, setNewFieldRequired] = useState(true);
  const [newFieldOptions, setNewFieldOptions] = useState('');

  // Architecture & Green Space gallery states
  const [newHeroImgUrl, setNewHeroImgUrl] = useState('');
  const [newHeroImgCaption, setNewHeroImgCaption] = useState('');

  const [showAddCustomForm, setShowAddCustomForm] = useState(false);
  const [newFormTitle, setNewFormTitle] = useState('');
  const [newFormDesc, setNewFormDesc] = useState('');
  const [newFormBranch, setNewFormBranch] = useState(props.branches[0]?.id ?? 'app');

  // Branch creation
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchDesc, setNewBranchDesc] = useState('');

  // Carousel creation
  const [newBlockTitle, setNewBlockTitle] = useState('');
  const [newBlockBadge, setNewBlockBadge] = useState('');

  // Tunnels & Passerelles creation
  const [newTunnelTitle, setNewTunnelTitle] = useState('');
  const [newPasserelleTitle, setNewPasserelleTitle] = useState('');
  const [newPasserelleDesc, setNewPasserelleDesc] = useState('');

  // Payments & Server Orders management
  const [newPayName, setNewPayName] = useState('');
  const [newPayCode, setNewPayCode] = useState('');
  const [newPayAccount, setNewPayAccount] = useState('');
  const [serverPaymentStatus, setServerPaymentStatus] = useState<{
    serverConnected?: boolean;
    connectedRailsCount?: number;
    stripeLive?: boolean;
    paypalLive?: boolean;
    cinetpayLive?: boolean;
    flutterwaveLive?: boolean;
    mobileMoneyGateway?: string | null;
    rails?: Record<
      string,
      { label?: string; mode?: string; provider?: string; connected?: boolean }
    >;
  } | null>(null);
  const [adminPasscodeConfigured, setAdminPasscodeConfigured] = useState<boolean>(false);
  const [twoFactorPinConfigured, setTwoFactorPinConfigured] = useState<boolean>(false);
  const [envPasscodeSet, setEnvPasscodeSet] = useState<boolean>(false);
  const [adminEmailInput, setAdminEmailInput] = useState<string>(
    props.firebaseUser?.email || 'himaragroup01@gmail.com'
  );
  const [adminPasscodeInput, setAdminPasscodeInput] = useState<string>('');
  const [adminPinInput, setAdminPinInput] = useState<string>('');
  const [requiresPinSetup, setRequiresPinSetup] = useState<boolean>(false);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [adminAuthError, setAdminAuthError] = useState<string>('');
  const [serverOrders, setServerOrders] = useState<OrderReceipt[]>([]);
  const [ordersLoading, setOrdersLoading] = useState<boolean>(false);
  const [serverSanctions, setServerSanctions] = useState<SanctionRecord[]>([]);
  const [sanctionsLoading, setSanctionsLoading] = useState<boolean>(false);

  // Server governance states (§1-§7)
  const [serverAccounts, setServerAccounts] = useState<MemberAccountSummary[]>([]);
  const [accountsLoading, setAccountsLoading] = useState<boolean>(false);
  const [accountDecisionReason, setAccountDecisionReason] = useState<Record<string, string>>({});
  const [moderationReason, setModerationReason] = useState<Record<string, string>>({});
  const [moderationBusyId, setModerationBusyId] = useState<string | null>(null);
  const [configVersions, setConfigVersions] = useState<ConfigVersionRecord[]>([]);
  const [configSaveNote, setConfigSaveNote] = useState<string>('');
  const [configBusy, setConfigBusy] = useState<boolean>(false);
  const [serverBackups, setServerBackups] = useState<EncryptedBackupSummary[]>([]);
  const [backupNote, setBackupNote] = useState<string>('');
  const [backupBusy, setBackupBusy] = useState<boolean>(false);
  const [serverAuditEntries, setServerAuditEntries] = useState<AuditLogEntry[]>([]);
  const [auditChainValid, setAuditChainValid] = useState<boolean>(true);
  const [serverAlerts, setServerAlerts] = useState<ServerAlertRecord[]>([]);
  const [rotatePasscodeInput, setRotatePasscodeInput] = useState<string>('');
  const [rotatePinInput, setRotatePinInput] = useState<string>('');
  const [securityActionBusy, setSecurityActionBusy] = useState<boolean>(false);

  // Socials creation
  const [newSocialName, setNewSocialName] = useState('');
  const [newSocialHandle, setNewSocialHandle] = useState('');
  const [newSocialUrl, setNewSocialUrl] = useState('');

  // Users & Additional Admins creation
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserSellerRecord['role']>('Vendeur');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserPin, setNewUserPin] = useState('');
  const [primaryAdminEmail, setPrimaryAdminEmail] = useState('himaragroup01@gmail.com');
  const [additionalAdmins, setAdditionalAdmins] = useState<
    {
      id: string;
      name: string;
      email: string;
      createdAt: string;
      addedBy: string;
      active: boolean;
    }[]
  >([]);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPasscode, setNewAdminPasscode] = useState('');
  const [newAdminPin, setNewAdminPin] = useState('');
  const [adminDelegateBusy, setAdminDelegateBusy] = useState(false);

  // Content editing / creation
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('15');
  const [newItemBranch, setNewItemBranch] = useState(props.branches[0]?.id ?? 'app');
  const [newItemCategory, setNewItemCategory] = useState('Général');

  // Legal editing
  const [selectedLegalSlug, setSelectedLegalSlug] = useState(
    props.legalPages[0]?.slug ?? 'reglement-interieur'
  );
  const [newLegalTitle, setNewLegalTitle] = useState('');

  // AI creation & live server testing
  const [newAiName, setNewAiName] = useState('');
  const [newAiRole, setNewAiRole] = useState('');
  const [adminAiTestId, setAdminAiTestId] = useState('king');
  const [adminAiTestInput, setAdminAiTestInput] = useState(
    'Explique comment créer une boutique en ligne sur Himara Boutique et publier un article.'
  );
  const [adminAiTestReply, setAdminAiTestReply] = useState('');
  const [adminAiTestBusy, setAdminAiTestBusy] = useState(false);
  const [adminAiTestError, setAdminAiTestError] = useState('');

  // Server persistence & provider verification diagnostics (Rules 9 & 10)
  const [providerDiag, setProviderDiag] = useState<{
    checkedAt?: string;
    dataDir?: string;
    database?: {
      configured: boolean;
      connected: boolean;
      engine: string;
      status: string;
      errorCause?: string | null;
      warningMessage?: string | null;
    };
    providers?: Array<{
      id: string;
      name: string;
      category: string;
      envVar: string;
      present: boolean;
      status: 'accepted' | 'refused' | 'missing' | 'optional_unconfigured';
      detail: string;
      errorCause?: string | null;
      checkedAt?: string;
    }>;
  } | null>(null);
  const [providersBusy, setProvidersBusy] = useState(false);

  // Audit filter
  const [auditFilter, setAuditFilter] = useState('');
  const firebaseConfig = getFirebaseConfig();

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3500);
  };

  const buildAdminAuthHeaders = async (
    explicitToken?: string
  ): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    const bearer = explicitToken || props.adminSessionToken;
    if (bearer) {
      headers.Authorization = `Bearer ${bearer}`;
    }
    return headers;
  };

  const loadAuthStatus = async () => {
    const authStatusRes = await safeFetchJson<{
      passcodeConfigured?: boolean;
      twoFactorPinConfigured?: boolean;
      envPasscodeSet?: boolean;
    }>('/api/admin/auth/status', undefined, 0);
    if (authStatusRes.ok && authStatusRes.data) {
      setAdminPasscodeConfigured(Boolean(authStatusRes.data.passcodeConfigured));
      setTwoFactorPinConfigured(Boolean(authStatusRes.data.twoFactorPinConfigured));
      setEnvPasscodeSet(Boolean(authStatusRes.data.envPasscodeSet));
    }
  };

  const handleUnauthorizedAdminResponse = (status?: number) => {
    if (status === 401) {
      props.onSetAdminSessionToken('');
      setAdminAuthError('Session Administrateur expirée ou révoquée. Reconnectez-vous en 2FA.');
    }
  };

  const loadServerPaymentsAndOrders = async (explicitToken?: string) => {
    setOrdersLoading(true);
    setAdminAuthError('');
    try {
      const statusRes = await safeFetchJson<NonNullable<typeof serverPaymentStatus>>(
        '/api/payments/status',
        undefined,
        0
      );
      if (statusRes.ok && statusRes.data) {
        setServerPaymentStatus(statusRes.data);
      }
      await loadAuthStatus();

      const headers = await buildAdminAuthHeaders(explicitToken);
      if (headers.Authorization) {
        const ordersRes = await safeFetchJson<{ orders?: OrderReceipt[] }>(
          '/api/orders',
          { headers },
          0
        );
        if (ordersRes.ok && ordersRes.data) {
          setServerOrders(Array.isArray(ordersRes.data.orders) ? ordersRes.data.orders : []);
        } else {
          handleUnauthorizedAdminResponse(ordersRes.status);
        }
      }
    } catch {
      setAdminAuthError('Impossible de joindre le serveur de paiements.');
    } finally {
      setOrdersLoading(false);
    }
  };

  const loadServerAccounts = async (explicitToken?: string) => {
    setAccountsLoading(true);
    try {
      const headers = await buildAdminAuthHeaders(explicitToken);
      if (!headers.Authorization) return;
      const [res, adminsRes] = await Promise.all([
        safeFetchJson<{ accounts?: MemberAccountSummary[] }>(
          '/api/admin/accounts',
          { headers },
          0
        ),
        safeFetchJson<{
          primaryAdminEmail?: string;
          admins?: {
            id: string;
            name: string;
            email: string;
            createdAt: string;
            addedBy: string;
            active: boolean;
          }[];
        }>('/api/admin/accounts/admins', { headers }, 0),
      ]);
      if (res.ok && res.data?.accounts) {
        setServerAccounts(res.data.accounts);
      } else {
        handleUnauthorizedAdminResponse(res.status);
      }
      if (adminsRes.ok && adminsRes.data) {
        if (adminsRes.data.primaryAdminEmail) {
          setPrimaryAdminEmail(adminsRes.data.primaryAdminEmail);
        }
        if (Array.isArray(adminsRes.data.admins)) {
          setAdditionalAdmins(adminsRes.data.admins);
        }
      }
    } finally {
      setAccountsLoading(false);
    }
  };

  const loadConfigVersions = async (explicitToken?: string) => {
    setConfigBusy(true);
    try {
      const headers = await buildAdminAuthHeaders(explicitToken);
      if (!headers.Authorization) return;
      const res = await safeFetchJson<{ versions?: ConfigVersionRecord[] }>(
        '/api/admin/config/versions',
        { headers },
        0
      );
      if (res.ok && res.data?.versions) {
        setConfigVersions(res.data.versions);
      } else {
        handleUnauthorizedAdminResponse(res.status);
      }
    } finally {
      setConfigBusy(false);
    }
  };

  const loadServerBackups = async (explicitToken?: string) => {
    setBackupBusy(true);
    try {
      const headers = await buildAdminAuthHeaders(explicitToken);
      if (!headers.Authorization) return;
      const res = await safeFetchJson<{ backups?: EncryptedBackupSummary[] }>(
        '/api/admin/backups',
        { headers },
        0
      );
      if (res.ok && res.data?.backups) {
        setServerBackups(res.data.backups);
      } else {
        handleUnauthorizedAdminResponse(res.status);
      }
    } finally {
      setBackupBusy(false);
    }
  };

  const loadServerSanctions = async (explicitToken?: string) => {
    setSanctionsLoading(true);
    try {
      await loadAuthStatus();
      const headers = await buildAdminAuthHeaders(explicitToken);
      if (headers.Authorization) {
        const [sanResp, auditResp, alertsResp] = await Promise.all([
          safeFetchJson<{ sanctions?: SanctionRecord[] }>('/api/sanctions', { headers }, 0),
          safeFetchJson<{ entries?: AuditLogEntry[]; chainValid?: boolean }>(
            '/api/admin/audit',
            { headers },
            0
          ),
          safeFetchJson<{ alerts?: ServerAlertRecord[] }>('/api/admin/alerts', { headers }, 0),
        ]);
        if (sanResp.ok && sanResp.data) {
          setServerSanctions(Array.isArray(sanResp.data.sanctions) ? sanResp.data.sanctions : []);
        } else {
          handleUnauthorizedAdminResponse(sanResp.status);
        }
        if (auditResp.ok && auditResp.data) {
          setServerAuditEntries(Array.isArray(auditResp.data.entries) ? auditResp.data.entries : []);
          setAuditChainValid(auditResp.data.chainValid !== false);
        }
        if (alertsResp.ok && alertsResp.data) {
          setServerAlerts(Array.isArray(alertsResp.data.alerts) ? alertsResp.data.alerts : []);
        }
      }
    } catch {
      // ignore fetch errors
    } finally {
      setSanctionsLoading(false);
    }
  };

  const loadAdminProviders = async (explicitToken?: string, forceRecheck = false) => {
    setProvidersBusy(true);
    try {
      const headers = await buildAdminAuthHeaders(explicitToken);
      if (!headers.Authorization) return;
      const res = await safeFetchJson<NonNullable<typeof providerDiag>>(
        forceRecheck ? '/api/admin/providers/recheck' : '/api/admin/providers',
        {
          method: forceRecheck ? 'POST' : 'GET',
          headers,
        },
        0
      );
      if (res.ok && res.data) {
        setProviderDiag(res.data);
      } else {
        handleUnauthorizedAdminResponse(res.status);
      }
    } finally {
      setProvidersBusy(false);
    }
  };

  useEffect(() => {
    void loadAuthStatus();
  }, []);

  useEffect(() => {
    if (props.firebaseUser?.email && !adminEmailInput) {
      setAdminEmailInput(props.firebaseUser.email);
    }
  }, [props.firebaseUser?.email]);

  useEffect(() => {
    if (!props.adminSessionToken) return;
    void loadAdminProviders();
    if (activeTab === 'payments') {
      void loadServerPaymentsAndOrders();
    } else if (activeTab === 'users') {
      void loadServerAccounts();
    } else if (activeTab === 'contents') {
      void props.onRefreshServerCatalog();
    } else if (activeTab === 'design') {
      void loadConfigVersions();
    } else if (activeTab === 'system') {
      void loadServerBackups();
    } else if (activeTab === 'audit') {
      void loadServerSanctions();
    }
  }, [activeTab, props.adminSessionToken]);

  const moveItem = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return arr;
    const copy = [...arr];
    const [el] = copy.splice(idx, 1);
    copy.splice(target, 0, el);
    return copy;
  };

  const handleSaveField = (e: FormEvent) => {
    e.preventDefault();
    if (!newFieldLabel.trim()) return;

    if (editingFieldId) {
      props.onSetFormFields(
        props.formFields.map((f) =>
          f.id === editingFieldId
            ? {
                ...f,
                label: newFieldLabel.trim(),
                formTarget: newFieldTarget,
                type: newFieldType,
                required: newFieldRequired,
                options: newFieldType === 'Liste' ? newFieldOptions.trim() || undefined : undefined,
              }
            : f
        ),
        `Champ modifié : ${newFieldLabel.trim()}`
      );
      setEditingFieldId(null);
      notify(`Champ « ${newFieldLabel.trim()} » mis à jour.`);
    } else {
      props.onSetFormFields(
        [
          ...props.formFields,
          {
            id: `field-${Date.now()}`,
            formTarget: newFieldTarget,
            label: newFieldLabel.trim(),
            type: newFieldType,
            required: newFieldRequired,
            options: newFieldType === 'Liste' ? newFieldOptions.trim() || undefined : undefined,
            isCustom: true,
          },
        ],
        `Champ ajouté : ${newFieldLabel.trim()}`
      );
      notify(`Champ « ${newFieldLabel.trim()} » ajouté.`);
    }
    setNewFieldLabel('');
    setNewFieldOptions('');
    setShowAddField(false);
  };

  const handleCreateCustomForm = (e: FormEvent) => {
    e.preventDefault();
    if (!newFormTitle.trim()) return;
    const id = `form-${Date.now()}`;
    props.onSetCustomForms(
      [
        ...props.customForms,
        {
          id,
          title: newFormTitle.trim(),
          description: newFormDesc.trim() || 'Formulaire personnalisé administrateur.',
          targetBranchId: newFormBranch,
        },
      ],
      `Formulaire créé : ${newFormTitle.trim()}`
    );
    setNewFormTitle('');
    setNewFormDesc('');
    setShowAddCustomForm(false);
    notify(`Nouveau formulaire « ${newFormTitle.trim()} » publié sous Publier.`);
  };

  const handleCreateBranch = (e: FormEvent) => {
    e.preventDefault();
    if (!newBranchName.trim()) return;
    props.onSetBranches(
      [
        ...props.branches,
        {
          id: `branch-${Date.now()}`,
          name: newBranchName.trim(),
          description: newBranchDesc.trim() || 'Nouvelle branche créée par l’administrateur.',
          visible: true,
          ctaLabel: 'Entrer',
        },
      ],
      `Branche créée : ${newBranchName.trim()}`
    );
    setNewBranchName('');
    setNewBranchDesc('');
    setShowAddBranch(false);
    notify(`Branche « ${newBranchName.trim()} » ajoutée à la boutique.`);
  };

  const handleDownloadBackup = () => {
    const snapshot = props.onExportSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `himara-edifice-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Sauvegarde JSON complète téléchargée.');
  };

  const handleUploadBackup = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as EdificeSnapshot;
        if (parsed && Array.isArray(parsed.items) && Array.isArray(parsed.branches)) {
          props.onImportSnapshot(parsed);
          notify('Édifice restauré intégralement depuis le fichier JSON.');
        }
      } catch {
        notify('Fichier JSON invalide.');
      }
    };
    reader.readAsText(file);
  };

  const inputCls =
    'w-full h-9 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs';

  const renderFormBuilderTable = () => (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-xl font-bold text-[#17231D] dark:text-white">
          Constructeur de formulaires
        </h3>
        <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
          Exemple : champs des formulaires Himara App, Himara Kiosque et formulaires personnalisés.
          Tout changement est répercuté en direct.
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#17231D]/12 dark:border-white/12 himara-panel-motion">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#113B2B] text-white">
              <th className="py-3 px-4 font-semibold">Champ</th>
              <th className="py-3 px-4 font-semibold">Formulaire</th>
              <th className="py-3 px-4 font-semibold">Type</th>
              <th className="py-3 px-4 font-semibold">Statut</th>
              <th className="py-3 px-4 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#17231D]/10 dark:divide-white/10">
            {props.formFields.map((field, idx) => (
              <tr
                key={field.id}
                className="hover:bg-[#FAF9F5] dark:hover:bg-[#17261F] transition-colors"
              >
                <td className="py-3 px-4 font-medium text-[#17231D] dark:text-white">
                  {field.label}
                </td>
                <td className="py-3 px-4 text-[#4F5B53] dark:text-[#B4BEB7]">
                  {field.formTarget === 'app'
                    ? 'Himara App'
                    : field.formTarget === 'kiosque'
                      ? 'Himara Kiosque'
                      : field.formTarget === 'evenement'
                        ? 'Himara Événement'
                        : props.customForms.find((cf) => cf.id === field.formTarget)?.title ??
                          field.formTarget}
                </td>
                <td className="py-3 px-4 font-mono text-[#17231D] dark:text-[#E7E5DA]">
                  {field.type}
                </td>
                <td className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => {
                      props.onSetFormFields(
                        props.formFields.map((f) =>
                          f.id === field.id ? { ...f, required: !f.required } : f
                        ),
                        `Statut champ : ${field.label}`
                      );
                      notify(`Statut de « ${field.label} » modifié.`);
                    }}
                    className="underline decoration-dotted cursor-pointer font-medium"
                  >
                    {field.required ? 'Obligatoire' : 'Facultatif'}
                  </button>
                </td>
                <td className="py-3 px-4 whitespace-nowrap space-x-2 text-[#113B2B] dark:text-[#D4A537] font-medium">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFieldId(field.id);
                      setNewFieldLabel(field.label);
                      setNewFieldTarget(field.formTarget);
                      setNewFieldType(field.type);
                      setNewFieldRequired(field.required);
                      setNewFieldOptions(field.options ?? '');
                      setShowAddField(true);
                    }}
                    className="hover:underline cursor-pointer"
                  >
                    Modifier
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => {
                      props.onSetFormFields(
                        moveItem(props.formFields, idx, idx === 0 ? 1 : -1),
                        `Champ déplacé : ${field.label}`
                      );
                      notify(`Champ « ${field.label} » déplacé.`);
                    }}
                    className="hover:underline cursor-pointer"
                  >
                    Déplacer
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => {
                      props.onSetFormFields(
                        props.formFields.filter((f) => f.id !== field.id),
                        `Champ supprimé : ${field.label}`
                      );
                      notify(`Champ « ${field.label} » supprimé.`);
                    }}
                    className="text-red-700 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    Supprimer
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAddField && (
        <form
          onSubmit={handleSaveField}
          className="rounded-xl himara-panel-motion border border-[#D4A537] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-bold mb-1">
              {editingFieldId ? 'Modifier le libellé' : 'Nom du nouveau champ'}
            </label>
            <input
              type="text"
              value={newFieldLabel}
              onChange={(e) => setNewFieldLabel(e.target.value)}
              placeholder="Ex. Numéro d’agrément"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Formulaire cible</label>
            <select
              value={newFieldTarget}
              onChange={(e) => setNewFieldTarget(e.target.value)}
              className={inputCls}
            >
              <option value="app">Himara App</option>
              <option value="kiosque">Himara Kiosque</option>
              <option value="evenement">Himara Événement</option>
              {props.customForms.map((cf) => (
                <option key={cf.id} value={cf.id}>
                  {cf.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Type</label>
            <select
              value={newFieldType}
              onChange={(e) => setNewFieldType(e.target.value as FormFieldConfig['type'])}
              className={inputCls}
            >
              <option value="Texte">Texte</option>
              <option value="Nombre">Nombre</option>
              <option value="Liste">Liste</option>
              <option value="Date">Date</option>
              <option value="Image">Image</option>
              <option value="Image (multi)">Images (multi)</option>
              <option value="Vidéo">Vidéo</option>
              <option value="Fichier">Fichier</option>
              <option value="Lien">Lien</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={newFieldRequired}
                onChange={(e) => setNewFieldRequired(e.target.checked)}
              />
              <span>Requis</span>
            </label>
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
            >
              {editingFieldId ? 'Mettre à jour' : 'Valider'}
            </button>
          </div>
          {newFieldType === 'Liste' && (
            <div className="sm:col-span-4">
              <label className="block text-xs font-bold mb-1">
                Choix de la liste déroulante (séparés par des virgules)
              </label>
              <input
                type="text"
                value={newFieldOptions}
                onChange={(e) => setNewFieldOptions(e.target.value)}
                placeholder="Ex. Option A, Option B, Option C"
                className={inputCls}
              />
            </div>
          )}
        </form>
      )}

      {showAddCustomForm && (
        <form
          onSubmit={handleCreateCustomForm}
          className="rounded-xl himara-panel-motion border border-[#D4A537] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-bold mb-1">Titre du formulaire</label>
            <input
              type="text"
              value={newFormTitle}
              onChange={(e) => setNewFormTitle(e.target.value)}
              placeholder="Ex. Publier un service"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Description</label>
            <input
              type="text"
              value={newFormDesc}
              onChange={(e) => setNewFormDesc(e.target.value)}
              placeholder="Formulaire dédié..."
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Branche associée</label>
            <select
              value={newFormBranch}
              onChange={(e) => setNewFormBranch(e.target.value)}
              className={inputCls}
            >
              {props.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="h-9 px-4 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
          >
            Créer le formulaire
          </button>
        </form>
      )}

      {showAddBranch && (
        <form
          onSubmit={handleCreateBranch}
          className="rounded-xl himara-panel-motion border border-[#D4A537] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-bold mb-1">Nom de la branche</label>
            <input
              type="text"
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              placeholder="Ex. Himara Services"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Description</label>
            <input
              type="text"
              value={newBranchDesc}
              onChange={(e) => setNewBranchDesc(e.target.value)}
              placeholder="Prestations, formations..."
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            className="h-9 px-4 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
          >
            Créer la branche
          </button>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => {
            setEditingFieldId(null);
            setNewFieldLabel('');
            setShowAddField((v) => !v);
          }}
          className="min-h-[40px] px-5 py-2 rounded-full bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-xs font-bold cursor-pointer"
        >
          Ajouter un champ
        </button>
        <button
          type="button"
          onClick={() => setShowAddCustomForm((v) => !v)}
          className="min-h-[40px] px-5 py-2 rounded-full border border-[#17231D]/40 dark:border-white/30 text-xs font-semibold cursor-pointer"
        >
          Ajouter un formulaire
        </button>
        <button
          type="button"
          onClick={() => setShowAddBranch((v) => !v)}
          className="min-h-[40px] px-5 py-2 rounded-full border border-[#17231D]/40 dark:border-white/30 text-xs font-semibold cursor-pointer"
        >
          Ajouter une branche
        </button>
        <button
          type="button"
          onClick={() => {
            props.onPublishAllChanges();
            notify('Toutes les modifications de l’édifice sont publiées et enregistrées.');
          }}
          className="min-h-[40px] px-5 py-2 rounded-full border border-[#113B2B] bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
        >
          Publier les modifications
        </button>
      </div>
    </div>
  );

  const handleAdminClaimOrLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    setAdminAuthError('');
    const email = adminEmailInput.trim().toLowerCase();
    const passcode = adminPasscodeInput.trim();
    const pin = adminPinInput.trim();
    if (!email || !email.includes('@')) {
      setAdminAuthError('Saisissez votre adresse e-mail Administrateur autorisée.');
      return;
    }
    if (passcode.length < 6) {
      setAdminAuthError('Facteur 1 : saisissez au moins 6 caractères pour le mot de passe.');
      return;
    }
    if (pin.length < 6) {
      setAdminAuthError(
        'Facteur 2 (2FA obligatoire) : saisissez un code PIN de 6 caractères/chiffres minimum.'
      );
      return;
    }
    setAuthBusy(true);
    try {
      const endpoint = adminPasscodeConfigured
        ? '/api/admin/auth/login'
        : '/api/admin/auth/claim';
      const res = await safeFetchJson<{
        sessionToken?: string;
        requiresPinSetup?: boolean;
        error?: string;
      }>(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, passcode, pin }),
        },
        1,
        15000
      );
      if (res.status === 428 || res.data?.requiresPinSetup) {
        setRequiresPinSetup(true);
        setAdminAuthError(
          res.data?.error ||
            'Définissez maintenant votre code PIN 2FA obligatoire (min. 6 caractères).'
        );
        return;
      }
      if (!res.ok || !res.data?.sessionToken) {
        setAdminAuthError(res.errorMessage || res.data?.error || 'Accès Administrateur refusé.');
        return;
      }
      setAdminPasscodeConfigured(true);
      setTwoFactorPinConfigured(true);
      props.onSetAdminSessionToken(res.data.sessionToken);
      setAdminPasscodeInput('');
      setAdminPinInput('');
      setRequiresPinSetup(false);
      await Promise.all([props.onRefreshServerCatalog(), props.onReloadPublicConfig()]);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogle2faLogin = async () => {
    if (authBusy) return;
    setAdminAuthError('');
    const pin = adminPinInput.trim();
    if (pin.length < 6) {
      setAdminAuthError(
        'Saisissez d’abord votre Code PIN 2FA (min. 6 caractères), puis cliquez sur Google.'
      );
      return;
    }
    setAuthBusy(true);
    try {
      const user = props.firebaseUser || (await signInWithHimaraGoogle());
      const firebaseIdToken = await user.getIdToken();
      const res = await safeFetchJson<{
        sessionToken?: string;
        requiresPinSetup?: boolean;
        error?: string;
      }>(
        '/api/admin/auth/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ firebaseIdToken, pin }),
        },
        0
      );
      if (res.status === 428 || res.data?.requiresPinSetup) {
        setRequiresPinSetup(true);
        setAdminAuthError(
          res.data?.error ||
            'Facteur 1 Google vérifié. Définissez votre code PIN 2FA obligatoire (6+ caractères).'
        );
        return;
      }
      if (!res.ok || !res.data?.sessionToken) {
        setAdminAuthError(res.errorMessage || res.data?.error || 'Accès Google + 2FA refusé.');
        return;
      }
      props.onSetAdminSessionToken(res.data.sessionToken);
      setAdminPinInput('');
      setRequiresPinSetup(false);
      await Promise.all([props.onRefreshServerCatalog(), props.onReloadPublicConfig()]);
    } catch (err) {
      setAdminAuthError(
        err instanceof Error ? err.message : 'Connexion Google Administrateur impossible.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  if (!props.adminSessionToken) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14 pb-24">
        <div className="rounded-xl himara-panel-dark-motion text-[#F4F3EB] border border-[#D4A537]/60 p-6 sm:p-8 space-y-5 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#D4A537]">
                Édifice privé Administrateur · Accès non référencé
              </div>
              <h1 className="font-display text-2xl font-bold text-white mt-1">
                Double authentification obligatoire (2FA)
              </h1>
            </div>
            <Lock className="w-6 h-6 text-[#D4A537] shrink-0" />
          </div>

          <p className="text-xs text-[#DCE3DC] leading-relaxed">
            {adminPasscodeConfigured
              ? 'Cet espace privé contrôle l’infrastructure, l’apparence, les comptes membres, la modération, les sauvegardes chiffrées et le journal d’audit. Adresse e-mail autorisée, Facteur 1 et Code PIN 2FA requis côté serveur.'
              : 'Première activation du coffre Administrateur : renseignez votre adresse e-mail Administrateur autorisée, définissez votre mot de passe (min. 6 car.) ET choisissez votre code PIN 2FA obligatoire (min. 6 car.).'}
          </p>

          {!adminPasscodeConfigured && (
            <div className="rounded-lg border border-[#D4A537] bg-[#D4A537]/15 p-3 text-xs text-[#F4F3EB]">
              <strong className="text-[#D4A537]">Compte Administrateur non encore activé :</strong>{' '}
              pour activer votre coffre privé, saisissez votre mot de passe choisi (min. 6 car.) et
              créez votre Code PIN 2FA (min. 6 car.) ci-dessous, puis validez.
            </div>
          )}

          {adminPasscodeConfigured && envPasscodeSet && !twoFactorPinConfigured && (
            <div className="rounded-lg border border-[#D4A537] bg-[#D4A537]/15 p-3 text-xs text-[#F4F3EB]">
              <strong className="text-[#D4A537]">Premier lancement avec ADMIN_PASSCODE :</strong>{' '}
              saisissez la valeur de <code className="font-mono">ADMIN_PASSCODE</code> dans
              « Facteur 1 », puis créez votre Code PIN 2FA (min. 6 car.) dans « Facteur 2 ».
            </div>
          )}

          {requiresPinSetup && (
            <div className="rounded-lg border border-[#D4A537] bg-[#D4A537]/15 p-3 text-xs text-[#F4F3EB]">
              Activation du 2e facteur requise : saisissez un code PIN 2FA (6+ caractères) puis
              validez pour sceller la double authentification.
            </div>
          )}

          <form onSubmit={handleAdminClaimOrLogin} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-[#D4A537] mb-1">
                Adresse e-mail Administrateur autorisée
              </label>
              <input
                type="email"
                required
                value={adminEmailInput}
                onChange={(e) => setAdminEmailInput(e.target.value)}
                placeholder="himaragroup01@gmail.com"
                autoComplete="username"
                className="w-full h-10 px-3 rounded-lg border border-[#D4A537]/40 bg-[#0A2218] text-white text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#D4A537] mb-1">
                Facteur 1 · {adminPasscodeConfigured ? 'Mot de passe Administrateur' : 'Votre mot de passe (min. 6 car.)'}
              </label>
              <input
                type="password"
                value={adminPasscodeInput}
                onChange={(e) => setAdminPasscodeInput(e.target.value)}
                placeholder="Mot de passe Administrateur..."
                autoComplete="current-password"
                className="w-full h-10 px-3 rounded-lg border border-[#D4A537]/40 bg-[#0A2218] text-white text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#D4A537] mb-1">
                Facteur 2 · {twoFactorPinConfigured ? 'Code PIN 2FA obligatoire' : 'Créer votre Code PIN 2FA (min. 6 car.)'}
              </label>
              <input
                type="password"
                value={adminPinInput}
                onChange={(e) => setAdminPinInput(e.target.value)}
                placeholder="Code PIN 2FA (6+ caractères/chiffres)..."
                className="w-full h-10 px-3 rounded-lg border border-[#D4A537]/40 bg-[#0A2218] text-white text-xs"
              />
            </div>

            {adminAuthError && (
              <div className="rounded-lg bg-red-950/90 border border-red-400/50 p-3 text-xs text-red-100">
                {adminAuthError}
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="submit"
                disabled={authBusy}
                className="w-full h-10 rounded-lg bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {authBusy
                  ? 'Vérification 2FA sur le serveur...'
                  : adminPasscodeConfigured
                    ? 'Déverrouiller l’édifice (2FA)'
                    : 'Configurer mot de passe + PIN 2FA'}
              </button>

              {adminPasscodeConfigured && (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleGoogle2faLogin()}
                  className="w-full h-10 rounded-lg border border-[#D4A537]/60 text-[#D4A537] hover:bg-white/10 text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  Facteur 1 via Google (compte Administrateur) + PIN 2FA
                </button>
              )}
            </div>
          </form>

          <p className="text-[11px] text-[#CFCBC0]">
            Limitation active : max. 8 tentatives / 15 min par utilisateur et par IP. Toute tentative
            refusée est journalisée et envoyée en alerte vers himaragroup01@gmail.com.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 md:px-8 py-8 pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 rounded-xl himara-panel-dark-motion text-[#E7E5DA] p-4 space-y-1 border border-[#D4A537]/45">
          {SIDEBAR_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full text-left px-4 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D4A537] text-[#17231D] font-bold'
                    : 'text-[#E7E5DA] hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 space-y-8">
          <div className="rounded-xl himara-panel-dark-motion text-[#F4F3EB] border border-[#D4A537]/55 p-6 md:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex-1 min-w-[240px]">
                <h1 className="font-display text-2xl md:text-3xl font-bold text-[#D4A537] mb-3">
                  Pouvoir absolu et illimité (2FA vérifiée)
                </h1>
                <p className="text-xs md:text-sm text-[#F4F3EB] leading-relaxed mb-3">
                  <strong className="text-white">Seul l’administrateur possède ce pouvoir.</strong>{' '}
                  Chaque modification d’infrastructure, thème, modération ou compte est validée côté
                  serveur, versionnée et inscrite dans le journal d’audit SHA-256.
                </p>
                <p className="text-xs text-[#CFCBC0] leading-relaxed">
                  Double authentification 2FA active côté serveur · Adresse privée non référencée
                  (#edifice-prive-himara).
                </p>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <ShieldCheck className="w-7 h-7 text-[#D4A537] hidden sm:block" />
                <button
                  type="button"
                  onClick={() => {
                    props.onSetAdminSessionToken('');
                    notify('Session Administrateur verrouillée.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4A537]/60 text-xs font-semibold text-[#D4A537] hover:bg-white/10 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Verrouiller Admin
                </button>
              </div>
            </div>
          </div>

          {toast && (
            <div className="rounded-xl bg-[#113B2B] text-white px-4 py-3 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#D4A537]" />
              <span>{toast}</span>
            </div>
          )}

          {providerDiag && providerDiag.database && !providerDiag.database.configured && (
            <div
              role="alert"
              className="rounded-xl border-2 border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-100 p-4 flex flex-wrap items-start justify-between gap-3"
            >
              <div className="space-y-1 flex-1 min-w-[240px]">
                <div className="text-sm font-bold flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Les données seront perdues au prochain redémarrage</span>
                </div>
                <p className="text-xs leading-relaxed">
                  Aucune base externe PostgreSQL (<code className="font-mono">DATABASE_URL</code>) n’est
                  configurée. Les données sont stockées localement dans{' '}
                  <code className="font-mono">{providerDiag.dataDir || '.data'}</code> : sur un hébergement
                  gratuit à disque éphémère, elles sont réinitialisées à chaque redémarrage.
                </p>
              </div>
              <a
                href="/status"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0"
              >
                Voir /status
              </a>
            </div>
          )}

          {providerDiag && Array.isArray(providerDiag.providers) && (
            <div className="rounded-xl himara-panel-motion border border-[#D4A537]/45 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#17231D] dark:text-white">
                    Vérification des clés &amp; fournisseurs serveur
                  </h2>
                  <p className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">
                    Contrôle réel au démarrage (acceptation ou refus fournisseur). Base active :{' '}
                    <strong>{providerDiag.database?.engine || 'Locale'}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href="/status"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg border border-[#17231D]/20 dark:border-white/20 text-xs font-semibold"
                  >
                    Page /status
                  </a>
                  <button
                    type="button"
                    disabled={providersBusy}
                    onClick={() => void loadAdminProviders(undefined, true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#113B2B] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${providersBusy ? 'animate-spin' : ''}`} />
                    Re-tester les clés
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {providerDiag.providers.map((prov) => {
                  const isRefused = prov.status === 'refused';
                  const isAccepted = prov.status === 'accepted';
                  const isMissingRequired = prov.status === 'missing';
                  return (
                    <div
                      key={prov.id}
                      className={`rounded-lg border p-3 text-xs space-y-1 ${
                        isRefused
                          ? 'border-red-500/70 bg-red-50/80 dark:bg-red-950/40 text-red-950 dark:text-red-100'
                          : isAccepted
                            ? 'border-emerald-600/40 bg-emerald-50/60 dark:bg-emerald-950/25'
                            : isMissingRequired
                              ? 'border-amber-500/60 bg-amber-50/60 dark:bg-amber-950/30'
                              : 'border-[#17231D]/12 dark:border-white/15 bg-[#FAF9F4] dark:bg-[#1A2B23]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{prov.name}</span>
                        <span className="font-mono text-[10px] font-bold uppercase">
                          {isAccepted
                            ? 'ACCEPTÉE'
                            : isRefused
                              ? 'REFUSÉE'
                              : isMissingRequired
                                ? 'ABSENTE'
                                : 'OPTIONNELLE'}
                        </span>
                      </div>
                      <div className="text-[11px] opacity-85">
                        Variable : <code className="font-mono">{prov.envVar}</code>
                      </div>
                      <div className="text-[11px]">{prov.detail}</div>
                      {prov.errorCause && (
                        <div className="text-[11px] font-semibold text-red-700 dark:text-red-300 break-words">
                          Cause retournée par le fournisseur : {prov.errorCause}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 1. TABLEAU DE BORD — Couvert par les vidéos + Recherche + Drapeau RDC & Globe Terrestre */}
          {activeTab === 'dashboard' && (() => {
            const q = adminSearchQuery.trim().toLowerCase();
            const matchedItems = q
              ? props.items
                  .filter(
                    (it) =>
                      it.title.toLowerCase().includes(q) ||
                      (it.subtitle ?? '').toLowerCase().includes(q) ||
                      it.category.toLowerCase().includes(q) ||
                      it.creator.toLowerCase().includes(q) ||
                      it.country.toLowerCase().includes(q) ||
                      it.sha256OrIsbn.toLowerCase().includes(q)
                  )
                  .slice(0, 6)
              : [];
            const matchedTabs = q
              ? SIDEBAR_TABS.filter((t) => t.label.toLowerCase().includes(q))
              : [];

            return (
              <div className="relative rounded-xl overflow-hidden border border-[#D4A537]/55 p-4 sm:p-6 md:p-7 text-white bg-[#0A2218]">
                {/* Vidéos couvrant l'intégralité du Tableau de bord — fond bien visible et remarquable */}
                <div
                  className="absolute inset-0 pointer-events-none grid grid-cols-1 md:grid-cols-2 overflow-hidden"
                  aria-hidden="true"
                >
                  {DASHBOARD_AMBIENT_VIDEOS.map((vid) => (
                    <video
                      key={`cover-${vid.id}`}
                      src={vid.src}
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="w-full h-full object-cover opacity-85"
                    />
                  ))}
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(160deg, rgba(6, 22, 16, 0.36) 0%, rgba(8, 28, 20, 0.24) 50%, rgba(6, 20, 15, 0.46) 100%)',
                    }}
                  />
                </div>

                <div className="relative z-10 space-y-6">
                  {/* Barre de recherche du Tableau de bord */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#D4A537]">
                        Tableau de bord · Contrôle intégral en direct
                      </span>
                      <span className="text-[11px] text-[#DCE3DC]">
                        Vidéos d’ambiance actives sur tout le panneau
                      </span>
                    </div>
                    <div className="relative">
                      <div className="flex items-center h-11 rounded-full bg-white/95 text-[#17231D] px-4 gap-2.5 border border-[#D4A537] shadow-lg">
                        <Search className="w-4 h-4 text-[#113B2B] shrink-0" />
                        <input
                          type="search"
                          value={adminSearchQuery}
                          onChange={(e) => setAdminSearchQuery(e.target.value)}
                          placeholder="Rechercher dans le tableau de bord (applications, livres, ISBN, onglets admin...)"
                          aria-label="Rechercher dans le tableau de bord administrateur"
                          className="w-full bg-transparent text-xs sm:text-sm placeholder:text-[#5B675F] focus:outline-none"
                        />
                        {adminSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setAdminSearchQuery('')}
                            aria-label="Effacer la recherche du tableau de bord"
                            className="p-1 rounded-full hover:bg-[#17231D]/10 text-[#4F5B53] cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {q.length > 0 && (
                        <div className="mt-2 rounded-xl bg-[#071912]/95 border border-[#D4A537]/60 p-3 space-y-2 backdrop-blur-md">
                          {matchedTabs.length === 0 && matchedItems.length === 0 ? (
                            <div className="text-xs text-[#DCE3DC]">
                              Aucun élément trouvé pour « {adminSearchQuery} ».
                            </div>
                          ) : (
                            <>
                              {matchedTabs.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {matchedTabs.map((t) => (
                                    <button
                                      key={t.id}
                                      type="button"
                                      onClick={() => {
                                        setActiveTab(t.id);
                                        setAdminSearchQuery('');
                                      }}
                                      className="px-3 py-1 rounded-full bg-[#D4A537] text-[#17231D] text-[11px] font-bold cursor-pointer"
                                    >
                                      Ouvrir : {t.label}
                                    </button>
                                  ))}
                                </div>
                              )}
                              {matchedItems.length > 0 && (
                                <div className="divide-y divide-white/10">
                                  {matchedItems.map((it) => (
                                    <button
                                      key={it.id}
                                      type="button"
                                      onClick={() => {
                                        setEditingItemId(it.id);
                                        setActiveTab('contents');
                                        setAdminSearchQuery('');
                                      }}
                                      className="w-full text-left py-2 flex items-center justify-between gap-2 text-xs hover:text-[#D4A537] cursor-pointer"
                                    >
                                      <span className="font-semibold truncate">
                                        {it.title} · {it.category}
                                      </span>
                                      <span className="text-[11px] text-[#D4A537] shrink-0">
                                        Modifier dans Contenus
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Ce que l'administrateur peut faire */}
                  <div>
                    <h2 className="font-display text-xl md:text-2xl font-bold text-[#D4A537] mb-3 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
                      Ce que l’administrateur peut faire
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {CAPABILITY_CARDS.map((card) => (
                        <button
                          key={card.title}
                          type="button"
                          onClick={() => setActiveTab(card.tab)}
                          className="rounded-xl bg-[#071912]/62 backdrop-blur-sm border border-[#D4A537]/55 hover:border-[#D4A537] p-4 text-left transition-colors cursor-pointer"
                        >
                          <h3 className="text-sm font-bold text-white mb-1.5">
                            {card.title}
                          </h3>
                          <p className="text-xs text-[#DCE3DC] leading-relaxed">
                            {card.body}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Contrôle direct des vidéos de fond */}
                  <div className="rounded-xl bg-[#071912]/62 backdrop-blur-sm border border-[#D4A537]/50 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display text-lg md:text-xl font-bold text-[#D4A537]">
                          Studio Vidéo du Tableau de bord
                        </h2>
                        <p className="text-xs text-[#DCE3DC] mt-0.5">
                          Vos vidéos couvrent le tableau de bord et peuvent être diffusées en solo ou en duo sur l’accueil.
                        </p>
                      </div>
                      {/\.(mp4|webm|ogg)(\?|$)/i.test(props.system.heroImageUrl || '') && (
                        <button
                          type="button"
                          onClick={() => {
                            props.onSetSystem(
                              {
                                ...props.system,
                                heroImageUrl: INITIAL_SYSTEM_CONFIG.heroImageUrl,
                              },
                              'Fond Hero rétabli sur la diffusion duo vidéos'
                            );
                            notify('Diffusion duo vidéos rétablie sur le tableau de bord d’accueil.');
                          }}
                          className="px-3.5 py-1.5 rounded-full border border-[#D4A537] text-[#D4A537] text-xs font-semibold hover:bg-white/10 cursor-pointer"
                        >
                          Afficher les 2 vidéos en couverture
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {DASHBOARD_AMBIENT_VIDEOS.map((vid) => {
                        const isActiveHero = props.system.heroImageUrl === vid.src;
                        return (
                          <div
                            key={vid.id}
                            className="rounded-xl bg-[#0C2B1F]/90 border border-[#D4A537]/40 p-3 space-y-2.5 flex flex-col justify-between"
                          >
                            <video
                              src={vid.src}
                              controls
                              autoPlay
                              muted
                              loop
                              playsInline
                              className="w-full aspect-[9/16] max-h-[340px] object-cover rounded-lg bg-black"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-white truncate">{vid.title}</div>
                                <div className="text-[11px] text-[#DCE3DC] truncate">{vid.subtitle}</div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  props.onSetSystem(
                                    { ...props.system, heroImageUrl: vid.src },
                                    `Vidéo appliquée en couverture Hero : ${vid.title}`
                                  );
                                  notify(`« ${vid.title} » définie comme vidéo principale du Hero.`);
                                }}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                                  isActiveHero
                                    ? 'bg-white text-[#113B2B]'
                                    : 'bg-[#D4A537] hover:bg-[#C29327] text-[#17231D]'
                                }`}
                              >
                                {isActiveHero ? 'Active en solo sur l’accueil' : 'Mettre en solo sur le Hero'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl bg-white/92 dark:bg-[#13201A]/92 text-[#17231D] dark:text-white p-4 sm:p-5 border border-[#17231D]/12 dark:border-white/12 backdrop-blur-sm">
                    {renderFormBuilderTable()}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 1B. ARCHITECTURE & ESPACE VERT */}
          {activeTab === 'architecture' && (() => {
            const gallerySlides: HeroGallerySlide[] =
              props.system.heroGalleryImages ?? INITIAL_SYSTEM_CONFIG.heroGalleryImages ?? [];
            const rawSectionOrder: HomeSectionId[] =
              props.system.homeSectionOrder ??
              INITIAL_SYSTEM_CONFIG.homeSectionOrder ?? [
                'presence',
                'branches',
                'carousels',
                'tunnels',
                'payments',
                'directory',
              ];
            const sectionOrder: HomeSectionId[] = rawSectionOrder.includes('presence')
              ? rawSectionOrder
              : ['presence', ...rawSectionOrder];
            const hiddenSet = new Set<HomeSectionId>(props.system.hiddenHomeSections ?? []);

            const handleUploadGreenImages = async (files: FileList | null) => {
              if (!files || files.length === 0) return;
              const added: HeroGallerySlide[] = [];
              for (const f of Array.from(files).slice(0, 10)) {
                try {
                  const src = await readImageAsDataUrl(f);
                  added.push({
                    src,
                    caption:
                      newHeroImgCaption.trim() ||
                      f.name.replace(/\.[^.]+$/, '') ||
                      'Visuel espace vert',
                  });
                } catch {
                  // skip invalid file
                }
              }
              if (added.length > 0) {
                props.onSetSystem(
                  {
                    ...props.system,
                    heroGalleryImages: [...added, ...gallerySlides],
                  },
                  `${added.length} image(s) ajoutée(s) à l’espace vert`
                );
                setNewHeroImgCaption('');
                notify(`${added.length} image(s) ajoutée(s) dans l’espace vert Hero.`);
              }
            };

            return (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-bold flex items-center gap-2">
                      <Layout className="w-6 h-6 text-[#D4A537]" />
                      Architecture totale &amp; Espace vert
                    </h2>
                    <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7] mt-1">
                      Pouvoir illimité de réorganiser l’ossature de la boutique, piloter l’espace
                      vert d’accueil, ajuster le gabarit, l’en-tête et le pied de page.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      props.onPublishAllChanges();
                      notify('Architecture publiée et enregistrée.');
                    }}
                    className="px-4 py-2 rounded-full bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
                  >
                    Publier l’architecture
                  </button>
                </div>

                {/* Galerie de l'espace vert Hero */}
                <div className="rounded-xl bg-[#113B2B] text-[#F4F3EB] border border-[#D4A537]/50 p-5 md:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-white">
                        Images dans l’espace vert d’accueil ({gallerySlides.length})
                      </h3>
                      <p className="text-xs text-[#DCE3DC]">
                        Ajoutez, renommez, réordonnez ou retirez les images animées de l’espace
                        vert principal.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-xs font-bold cursor-pointer">
                      <ImagePlus className="w-4 h-4" />
                      Téléverser des images
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          void handleUploadGreenImages(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="url"
                      value={newHeroImgUrl}
                      onChange={(e) => setNewHeroImgUrl(e.target.value)}
                      placeholder="Ou coller une URL d’image (https://...)"
                      className="h-9 px-3 rounded-lg bg-[#0C2B1F] border border-[#D4A537]/40 text-xs text-white placeholder:text-white/50"
                    />
                    <input
                      type="text"
                      value={newHeroImgCaption}
                      onChange={(e) => setNewHeroImgCaption(e.target.value)}
                      placeholder="Légende affichée dans l’espace vert"
                      className="h-9 px-3 rounded-lg bg-[#0C2B1F] border border-[#D4A537]/40 text-xs text-white placeholder:text-white/50"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newHeroImgUrl.trim()) return;
                        const nextSlide: HeroGallerySlide = {
                          src: newHeroImgUrl.trim(),
                          caption: newHeroImgCaption.trim() || 'Visuel ajouté par l’administrateur',
                        };
                        props.onSetSystem(
                          {
                            ...props.system,
                            heroGalleryImages: [nextSlide, ...gallerySlides],
                          },
                          'Image URL ajoutée dans l’espace vert'
                        );
                        setNewHeroImgUrl('');
                        setNewHeroImgCaption('');
                        notify('Image ajoutée dans l’espace vert.');
                      }}
                      className="h-9 px-4 rounded-full bg-white/15 hover:bg-white/25 border border-[#D4A537]/60 text-xs font-semibold text-[#D4A537] cursor-pointer"
                    >
                      + Ajouter par URL
                    </button>
                  </div>

                  <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                    {gallerySlides.map((slide, idx) => (
                      <div
                        key={`${slide.src}-${idx}`}
                        className="rounded-xl bg-[#0C2B1F] border border-white/15 p-3 flex flex-col sm:flex-row sm:items-center gap-3"
                      >
                        <img
                          src={slide.src}
                          alt={slide.caption}
                          className="w-20 h-14 rounded-lg object-cover border border-[#D4A537]/40 shrink-0"
                        />
                        <input
                          type="text"
                          value={slide.caption}
                          onChange={(e) =>
                            props.onSetSystem({
                              ...props.system,
                              heroGalleryImages: gallerySlides.map((s, i) =>
                                i === idx ? { ...s, caption: e.target.value } : s
                              ),
                            })
                          }
                          className="flex-1 h-9 px-3 rounded-lg bg-black/25 border border-white/15 text-xs text-white"
                        />
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              props.onSetSystem({
                                ...props.system,
                                heroGalleryImages: moveItem(gallerySlides, idx, -1),
                              })
                            }
                            className="p-1.5 rounded border border-white/25 hover:bg-white/10 cursor-pointer"
                            title="Monter"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              props.onSetSystem({
                                ...props.system,
                                heroGalleryImages: moveItem(gallerySlides, idx, 1),
                              })
                            }
                            className="p-1.5 rounded border border-white/25 hover:bg-white/10 cursor-pointer"
                            title="Descendre"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              props.onSetSystem(
                                {
                                  ...props.system,
                                  heroGalleryImages: gallerySlides.filter((_, i) => i !== idx),
                                },
                                `Image espace vert retirée : ${slide.caption}`
                              )
                            }
                            className="p-1.5 rounded text-red-300 hover:bg-red-900/40 cursor-pointer"
                            title="Supprimer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Ordre & Visibilité des sections de la page d'accueil */}
                <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-4">
                  <div>
                    <h3 className="font-display text-lg font-bold">
                      Ordre et visibilité des blocs d’accueil
                    </h3>
                    <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                      Déplacez librement chaque grande section de la boutique ou masquez-la en un
                      clic.
                    </p>
                  </div>
                  <div className="space-y-2.5">
                    {sectionOrder.map((secId, idx) => {
                      const info = HOME_SECTION_LABELS[secId];
                      const isHidden = hiddenSet.has(secId);
                      return (
                        <div
                          key={secId}
                          className="rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <div className="text-sm font-bold text-[#17231D] dark:text-white">
                              {idx + 1}. {info.title}
                            </div>
                            <div className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                              {info.desc}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                props.onSetSystem(
                                  {
                                    ...props.system,
                                    homeSectionOrder: moveItem(sectionOrder, idx, -1),
                                  },
                                  `Section montée : ${info.title}`
                                )
                              }
                              className="p-1.5 rounded border cursor-pointer"
                              title="Monter"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                props.onSetSystem(
                                  {
                                    ...props.system,
                                    homeSectionOrder: moveItem(sectionOrder, idx, 1),
                                  },
                                  `Section descendue : ${info.title}`
                                )
                              }
                              className="p-1.5 rounded border cursor-pointer"
                              title="Descendre"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const nextHidden = isHidden
                                  ? Array.from(hiddenSet).filter((h) => h !== secId)
                                  : [...Array.from(hiddenSet), secId];
                                props.onSetSystem(
                                  { ...props.system, hiddenHomeSections: nextHidden },
                                  `${info.title} : ${isHidden ? 'affichée' : 'masquée'}`
                                );
                              }}
                              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                                !isHidden
                                  ? 'bg-[#113B2B] text-white'
                                  : 'bg-[#EAE8DC] text-[#4F5B53]'
                              }`}
                            >
                              {!isHidden ? 'Visible' : 'Masquée'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Gabarit architectural, en-tête & pied de page */}
                <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-4">
                  <h3 className="font-display text-lg font-bold">
                    Gabarit global, en-tête et pied de page
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                    <div>
                      <label className="block text-xs font-bold mb-1">
                        Largeur de la grille du site
                      </label>
                      <select
                        value={props.system.containerWidth ?? 'standard'}
                        onChange={(e) =>
                          props.onSetSystem(
                            {
                              ...props.system,
                              containerWidth: e.target.value as SystemConfig['containerWidth'],
                            },
                            `Largeur architecturale → ${e.target.value}`
                          )
                        }
                        className={inputCls}
                      >
                        <option value="compact">Compact (1080 px)</option>
                        <option value="standard">Standard maquette (1360 px)</option>
                        <option value="full">Pleine largeur (100 %)</option>
                      </select>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer pt-4">
                      <input
                        type="checkbox"
                        checked={props.system.showHeaderSearch !== false}
                        onChange={(e) =>
                          props.onSetSystem(
                            { ...props.system, showHeaderSearch: e.target.checked },
                            `Barre de recherche en-tête : ${e.target.checked ? 'visible' : 'masquée'}`
                          )
                        }
                        className="w-4 h-4 accent-[#113B2B]"
                      />
                      <span>Afficher la recherche en en-tête</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer pt-4">
                      <input
                        type="checkbox"
                        checked={props.system.showFooter !== false}
                        onChange={(e) =>
                          props.onSetSystem(
                            { ...props.system, showFooter: e.target.checked },
                            `Pied de page global : ${e.target.checked ? 'visible' : 'masqué'}`
                          )
                        }
                        className="w-4 h-4 accent-[#113B2B]"
                      />
                      <span>Afficher le pied de page global</span>
                    </label>
                  </div>

                  <div className="pt-3 border-t border-[#17231D]/10 dark:border-white/10 flex flex-wrap gap-2">
                    <span className="text-xs text-[#4F5B53] dark:text-[#B4BEB7] self-center mr-1">
                      Accès structurels rapides :
                    </span>
                    {(
                      [
                        { tab: 'branches', label: 'Branches' },
                        { tab: 'forms', label: 'Formulaires' },
                        { tab: 'carousels', label: 'Blocs carrousels' },
                        { tab: 'tunnels', label: 'Tunnels & Passerelles' },
                        { tab: 'design', label: 'Couleurs & Polices' },
                      ] as { tab: AdminTabId; label: string }[]
                    ).map((q) => (
                      <button
                        key={q.tab}
                        type="button"
                        onClick={() => setActiveTab(q.tab)}
                        className="px-3.5 py-1.5 rounded-full border border-[#D4A537]/50 text-xs font-semibold hover:bg-[#FAF9F4] dark:hover:bg-[#1A2B23] cursor-pointer"
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 2. RUBRIQUES ET BRANCHES */}
          {activeTab === 'branches' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold">Rubriques et branches</h2>
                <button
                  type="button"
                  onClick={() => setShowAddBranch((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter une branche
                </button>
              </div>
              {showAddBranch && (
                <form
                  onSubmit={handleCreateBranch}
                  className="rounded-xl himara-panel-motion border border-[#D4A537] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
                >
                  <input
                    type="text"
                    value={newBranchName}
                    onChange={(e) => setNewBranchName(e.target.value)}
                    placeholder="Nom de la branche"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={newBranchDesc}
                    onChange={(e) => setNewBranchDesc(e.target.value)}
                    placeholder="Description"
                    className={inputCls}
                  />
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-full bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
                  >
                    Créer
                  </button>
                </form>
              )}
              <div className="space-y-3">
                {props.branches.map((b, idx) => (
                  <div
                    key={b.id}
                    className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold mb-1">Nom</label>
                        <input
                          type="text"
                          value={b.name}
                          onChange={(e) =>
                            props.onSetBranches(
                              props.branches.map((x) =>
                                x.id === b.id ? { ...x, name: e.target.value } : x
                              )
                            )
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold mb-1">Bouton d’entrée</label>
                        <input
                          type="text"
                          value={b.ctaLabel}
                          onChange={(e) =>
                            props.onSetBranches(
                              props.branches.map((x) =>
                                x.id === b.id ? { ...x, ctaLabel: e.target.value } : x
                              )
                            )
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold mb-1">Description</label>
                        <input
                          type="text"
                          value={b.description}
                          onChange={(e) =>
                            props.onSetBranches(
                              props.branches.map((x) =>
                                x.id === b.id ? { ...x, description: e.target.value } : x
                              )
                            )
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#17231D]/10 dark:border-white/10">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => props.onSetBranches(moveItem(props.branches, idx, -1))}
                          className="p-1.5 rounded border text-xs cursor-pointer"
                          title="Monter"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => props.onSetBranches(moveItem(props.branches, idx, 1))}
                          className="p-1.5 rounded border text-xs cursor-pointer"
                          title="Descendre"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            props.onSetBranches(
                              props.branches.map((x) =>
                                x.id === b.id ? { ...x, visible: !x.visible } : x
                              ),
                              `Visibilité branche ${b.name}`
                            )
                          }
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                            b.visible ? 'bg-[#113B2B] text-white' : 'bg-[#EAE8DC] text-[#4F5B53]'
                          }`}
                        >
                          {b.visible ? 'Visible' : 'Masquée'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            props.onSetBranches(
                              props.branches.filter((x) => x.id !== b.id),
                              `Branche supprimée : ${b.name}`
                            );
                            notify(`Branche « ${b.name} » supprimée.`);
                          }}
                          className="p-1.5 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded cursor-pointer"
                          title="Supprimer la branche"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. FORMULAIRES */}
          {activeTab === 'forms' && (
            <div className="space-y-6">
              {props.customForms.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-display text-lg font-bold">Formulaires personnalisés</h3>
                  {props.customForms.map((cf) => (
                    <div
                      key={cf.id}
                      className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-bold">{cf.title}</div>
                        <div className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                          {cf.description} · Branche : {cf.targetBranchId}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          props.onSetCustomForms(
                            props.customForms.filter((x) => x.id !== cf.id),
                            `Formulaire supprimé : ${cf.title}`
                          )
                        }
                        className="text-xs text-red-700 dark:text-red-400 hover:underline cursor-pointer"
                      >
                        Supprimer
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {renderFormBuilderTable()}
            </div>
          )}

          {/* 4. ACCUEIL ET CARROUSELS */}
          {activeTab === 'carousels' && (
            <div className="space-y-6">
              <h2 className="font-display text-2xl font-bold">Accueil et carrousels</h2>
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold mb-1">Surtitre Hero</label>
                    <input
                      type="text"
                      value={props.system.heroKicker}
                      onChange={(e) =>
                        props.onSetSystem({ ...props.system, heroKicker: e.target.value })
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Image / média Hero (URL)</label>
                    <input
                      type="text"
                      value={props.system.heroImageUrl}
                      onChange={(e) =>
                        props.onSetSystem({ ...props.system, heroImageUrl: e.target.value })
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Titre d’accueil (Hero)</label>
                  <input
                    type="text"
                    value={props.system.heroTitle}
                    onChange={(e) =>
                      props.onSetSystem({ ...props.system, heroTitle: e.target.value })
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Sous-titre d’accueil</label>
                  <input
                    type="text"
                    value={props.system.heroSubtitle}
                    onChange={(e) =>
                      props.onSetSystem({ ...props.system, heroSubtitle: e.target.value })
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              {/* Add Carousel Block */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newBlockTitle.trim()) return;
                  props.onSetCarouselBlocks(
                    [
                      ...props.carouselBlocks,
                      {
                        id: `bloc-custom-${Date.now()}`,
                        badge: newBlockBadge.trim() || `BLOC ${props.carouselBlocks.length + 1}`,
                        title: newBlockTitle.trim(),
                        subtitle: 'Bloc ajouté par l’administrateur',
                        visible: true,
                        autoIntervalSec: 10,
                      },
                    ],
                    `Bloc carrousel ajouté : ${newBlockTitle.trim()}`
                  );
                  setNewBlockTitle('');
                  setNewBlockBadge('');
                }}
                className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-bold mb-1">Badge du bloc</label>
                  <input
                    type="text"
                    value={newBlockBadge}
                    onChange={(e) => setNewBlockBadge(e.target.value)}
                    placeholder="BLOC 7 · SPÉCIAL"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Titre du nouveau bloc</label>
                  <input
                    type="text"
                    value={newBlockTitle}
                    onChange={(e) => setNewBlockTitle(e.target.value)}
                    placeholder="Ex. Coups de cœur"
                    className={inputCls}
                  />
                </div>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                >
                  Ajouter un bloc
                </button>
              </form>

              <div className="space-y-3">
                {props.carouselBlocks.map((block, idx) => (
                  <div
                    key={block.id}
                    className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={block.badge}
                        onChange={(e) =>
                          props.onSetCarouselBlocks(
                            props.carouselBlocks.map((c) =>
                              c.id === block.id ? { ...c, badge: e.target.value } : c
                            )
                          )
                        }
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={block.title}
                        onChange={(e) =>
                          props.onSetCarouselBlocks(
                            props.carouselBlocks.map((c) =>
                              c.id === block.id ? { ...c, title: e.target.value } : c
                            )
                          )
                        }
                        className={inputCls}
                      />
                      <input
                        type="number"
                        min={3}
                        value={block.autoIntervalSec}
                        onChange={(e) =>
                          props.onSetCarouselBlocks(
                            props.carouselBlocks.map((c) =>
                              c.id === block.id
                                ? { ...c, autoIntervalSec: Number(e.target.value) || 8 }
                                : c
                            )
                          )
                        }
                        aria-label="Durée en secondes"
                        className={inputCls}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            props.onSetCarouselBlocks(moveItem(props.carouselBlocks, idx, -1))
                          }
                          className="p-1.5 rounded border cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            props.onSetCarouselBlocks(moveItem(props.carouselBlocks, idx, 1))
                          }
                          className="p-1.5 rounded border cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            props.onSetCarouselBlocks(
                              props.carouselBlocks.map((c) =>
                                c.id === block.id ? { ...c, visible: !c.visible } : c
                              ),
                              `Bloc ${block.title} basculé`
                            )
                          }
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                            block.visible ? 'bg-[#113B2B] text-white' : 'bg-[#EAE8DC] text-[#4F5B53]'
                          }`}
                        >
                          {block.visible ? 'Actif' : 'Masqué'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            props.onSetCarouselBlocks(
                              props.carouselBlocks.filter((c) => c.id !== block.id),
                              `Bloc supprimé : ${block.title}`
                            )
                          }
                          className="p-1.5 text-red-700 dark:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. TUNNELS ET PASSERELLES */}
          {activeTab === 'tunnels' && (
            <div className="space-y-6">
              <h2 className="font-display text-2xl font-bold">Tunnels et passerelles</h2>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newTunnelTitle.trim()) return;
                  props.onSetTunnels(
                    [
                      ...props.tunnels,
                      {
                        id: `tunnel-${Date.now()}`,
                        title: newTunnelTitle.trim(),
                        steps: [{ stepNumber: 1, title: 'Nouvelle étape', targetRoute: 'home' }],
                      },
                    ],
                    `Tunnel créé : ${newTunnelTitle.trim()}`
                  );
                  setNewTunnelTitle('');
                }}
                className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 flex flex-wrap gap-3 items-center"
              >
                <input
                  type="text"
                  value={newTunnelTitle}
                  onChange={(e) => setNewTunnelTitle(e.target.value)}
                  placeholder="Titre du nouveau tunnel (ex. Demander un remboursement)"
                  className="flex-1 min-w-[220px] h-9 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                />
                <button
                  type="submit"
                  className="h-9 px-5 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                >
                  Ajouter un tunnel
                </button>
              </form>

              {props.tunnels.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <input
                      type="text"
                      value={t.title}
                      onChange={(e) =>
                        props.onSetTunnels(
                          props.tunnels.map((x) =>
                            x.id === t.id ? { ...x, title: e.target.value } : x
                          )
                        )
                      }
                      className="font-bold text-sm bg-transparent border-b border-transparent focus:border-[#D4A537] focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          props.onSetTunnels(
                            props.tunnels.map((x) =>
                              x.id === t.id
                                ? {
                                    ...x,
                                    steps: [
                                      ...x.steps,
                                      {
                                        stepNumber: x.steps.length + 1,
                                        title: 'Nouvelle étape',
                                        targetRoute: 'home',
                                      },
                                    ],
                                  }
                                : x
                            ),
                            `Étape ajoutée dans ${t.title}`
                          )
                        }
                        className="px-3 py-1 rounded-full bg-[#113B2B] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        + Étape
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          props.onSetTunnels(
                            props.tunnels.filter((x) => x.id !== t.id),
                            `Tunnel supprimé : ${t.title}`
                          )
                        }
                        className="p-1 text-red-700 dark:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {t.steps.map((s, sIdx) => (
                      <div
                        key={`${t.id}-${sIdx}`}
                        className="p-2.5 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#17231D]/10 dark:border-white/10 flex items-center gap-2"
                      >
                        <span className="font-mono text-[11px] font-bold text-[#D4A537] shrink-0">
                          #{s.stepNumber}
                        </span>
                        <input
                          type="text"
                          value={s.title}
                          onChange={(e) =>
                            props.onSetTunnels(
                              props.tunnels.map((x) =>
                                x.id === t.id
                                  ? {
                                      ...x,
                                      steps: x.steps.map((st, i) =>
                                        i === sIdx ? { ...st, title: e.target.value } : st
                                      ),
                                    }
                                  : x
                              )
                            )
                          }
                          className="flex-1 h-7 px-2 rounded border text-xs bg-white dark:bg-[#14221C]"
                        />
                        <select
                          value={s.targetRoute}
                          onChange={(e) =>
                            props.onSetTunnels(
                              props.tunnels.map((x) =>
                                x.id === t.id
                                  ? {
                                      ...x,
                                      steps: x.steps.map((st, i) =>
                                        i === sIdx
                                          ? { ...st, targetRoute: e.target.value as PageRoute }
                                          : st
                                      ),
                                    }
                                  : x
                              )
                            )
                          }
                          className="h-7 px-1.5 rounded border text-[11px] bg-white dark:bg-[#14221C]"
                        >
                          {ROUTE_OPTIONS.map((ro) => (
                            <option key={ro.value} value={ro.value}>
                              {ro.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            props.onSetTunnels(
                              props.tunnels.map((x) =>
                                x.id === t.id
                                  ? {
                                      ...x,
                                      steps: x.steps
                                        .filter((_, i) => i !== sIdx)
                                        .map((st, i) => ({ ...st, stepNumber: i + 1 })),
                                    }
                                  : x
                              )
                            )
                          }
                          className="text-red-700 dark:text-red-400 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {/* Passerelles Editor */}
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-4">
                <h3 className="font-display text-lg font-bold">Passerelles entre rubriques</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newPasserelleTitle.trim()) return;
                    props.onSetPasserelles(
                      [
                        ...props.passerelles,
                        {
                          id: `pas-${Date.now()}`,
                          title: newPasserelleTitle.trim(),
                          description: newPasserelleDesc.trim() || 'Lien direct administrateur.',
                          targetRoute: 'home',
                        },
                      ],
                      `Passerelle ajoutée : ${newPasserelleTitle.trim()}`
                    );
                    setNewPasserelleTitle('');
                    setNewPasserelleDesc('');
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                >
                  <input
                    type="text"
                    value={newPasserelleTitle}
                    onChange={(e) => setNewPasserelleTitle(e.target.value)}
                    placeholder="Titre (ex. App ↔ Formation)"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={newPasserelleDesc}
                    onChange={(e) => setNewPasserelleDesc(e.target.value)}
                    placeholder="Description"
                    className={inputCls}
                  />
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-full bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
                  >
                    Ajouter une passerelle
                  </button>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {props.passerelles.map((pas) => (
                    <div
                      key={pas.id}
                      className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={pas.title}
                          onChange={(e) =>
                            props.onSetPasserelles(
                              props.passerelles.map((p) =>
                                p.id === pas.id ? { ...p, title: e.target.value } : p
                              )
                            )
                          }
                          className="text-xs font-bold bg-transparent border-b border-transparent focus:border-[#D4A537] flex-1"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            props.onSetPasserelles(
                              props.passerelles.filter((p) => p.id !== pas.id),
                              `Passerelle supprimée : ${pas.title}`
                            )
                          }
                          className="text-red-700 dark:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={pas.description}
                        onChange={(e) =>
                          props.onSetPasserelles(
                            props.passerelles.map((p) =>
                              p.id === pas.id ? { ...p, description: e.target.value } : p
                            )
                          )
                        }
                        className="w-full h-8 px-2 rounded border text-xs bg-white dark:bg-[#14221C]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 6. PAIEMENTS ET COMMISSIONS */}
          {activeTab === 'payments' && (
            <div className="space-y-6">
              <h2 className="font-display text-2xl font-bold">Paiements et commissions</h2>

              {/* Live Server Payment Connection Status */}
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold">
                      État des passerelles connectées au serveur
                    </h3>
                    <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                      Le serveur enregistre chaque commande, calcule les montants côté serveur et
                      vérifie les transactions.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadServerPaymentsAndOrders()}
                    className="px-3.5 py-1.5 rounded-full border border-[#113B2B] dark:border-[#D4A537] text-xs font-semibold cursor-pointer"
                  >
                    Actualiser
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl border border-[#D4A537]/30 bg-[#FAF9F4] dark:bg-[#1A2B23] p-3">
                    <div className="font-bold">Serveur Commandes</div>
                    <div className="text-[#113B2B] dark:text-[#D4A537] font-semibold mt-0.5">
                      {serverPaymentStatus?.serverConnected ? 'Connecté (8/8 moyens actifs)' : 'Vérification...'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#D4A537]/30 bg-[#FAF9F4] dark:bg-[#1A2B23] p-3">
                    <div className="font-bold">Visa &amp; Mastercard</div>
                    <div className="text-[#4F5B53] dark:text-[#B4BEB7] mt-0.5">
                      {serverPaymentStatus?.stripeLive
                        ? 'API directe Stripe active (Visa + Mastercard)'
                        : 'Connectés au serveur · Validation référence bancaire'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#D4A537]/30 bg-[#FAF9F4] dark:bg-[#1A2B23] p-3">
                    <div className="font-bold">PayPal v2</div>
                    <div className="text-[#4F5B53] dark:text-[#B4BEB7] mt-0.5">
                      {serverPaymentStatus?.paypalLive
                        ? 'API directe PayPal active'
                        : 'Connecté au serveur · Validation ID PayPal'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#D4A537]/30 bg-[#FAF9F4] dark:bg-[#1A2B23] p-3">
                    <div className="font-bold">Mobile Money (5 opérateurs)</div>
                    <div className="text-[#4F5B53] dark:text-[#B4BEB7] mt-0.5">
                      {serverPaymentStatus?.mobileMoneyGateway
                        ? `API directe (${serverPaymentStatus.mobileMoneyGateway})`
                        : 'M-Pesa, IllicoCash, Airtel, Orange, Afrimoney connectés au serveur'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {props.paymentMethods
                    .filter((pm) => pm.enabled)
                    .map((pm) => {
                      const rail = serverPaymentStatus?.rails?.[pm.id];
                      return (
                        <span
                          key={pm.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#113B2B]/10 dark:bg-[#1A2B23] border border-[#D4A537]/40 text-[11px] font-medium"
                        >
                          <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
                          <strong>{pm.name}</strong>
                          <span className="text-[#5B675F] dark:text-[#B4BEB7]">
                            · {rail?.mode === 'api_direct' ? rail.provider : 'Serveur Himara'}
                          </span>
                        </span>
                      );
                    })}
                </div>
              </div>

              {/* Server Orders Verification & Approval */}
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-5 space-y-4">
                <h3 className="text-sm font-bold">
                  Commandes &amp; Preuves de paiement reçues sur le serveur ({serverOrders.length})
                </h3>

                {props.adminSessionToken && (
                  <div className="space-y-3">
                    {adminAuthError && (
                      <div className="text-xs text-red-700 dark:text-red-300">{adminAuthError}</div>
                    )}
                    {ordersLoading ? (
                      <p className="text-xs text-[#5B675F]">Chargement des commandes serveur...</p>
                    ) : serverOrders.length === 0 ? (
                      <p className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                        Aucune commande client enregistrée pour le moment sur le serveur.
                      </p>
                    ) : (
                      serverOrders.map((ord) => (
                        <div
                          key={ord.id}
                          className="rounded-xl border border-[#D4A537]/40 bg-[#FAF9F4] dark:bg-[#1A2B23] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 text-xs">
                            <div className="font-mono font-bold text-[#113B2B] dark:text-[#D4A537]">
                              {ord.id} · {ord.status} · {ord.totalUsd.toFixed(2)} $
                            </div>
                            <div className="font-semibold text-[#17231D] dark:text-white">
                              {ord.buyerName} {ord.buyerContact ? `(${ord.buyerContact})` : ''} ·{' '}
                              {ord.paymentMethod}
                            </div>
                            <div className="text-[#5B675F] dark:text-[#B4BEB7]">
                              Articles : {ord.items.map((i) => `${i.title} x${i.quantity}`).join(', ')}
                            </div>
                            {ord.transactionRef && (
                              <div className="font-mono text-[#113B2B] dark:text-[#D4A537]">
                                Référence SMS / Banque : {ord.transactionRef}
                              </div>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                const headers = {
                                  'Content-Type': 'application/json',
                                  ...(await buildAdminAuthHeaders()),
                                };
                                const resp = await fetch(`/api/orders/${encodeURIComponent(ord.id)}/status`, {
                                  method: 'POST',
                                  headers,
                                  body: JSON.stringify({ status: 'Payée & Confirmée' }),
                                });
                                if (resp.ok) {
                                  notify(`Paiement ${ord.id} validé sur le serveur`);
                                  await loadServerPaymentsAndOrders();
                                }
                              }}
                              className="px-3.5 py-1.5 rounded-full bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
                            >
                              Valider paiement
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const headers = {
                                  'Content-Type': 'application/json',
                                  ...(await buildAdminAuthHeaders()),
                                };
                                const resp = await fetch(`/api/orders/${encodeURIComponent(ord.id)}/status`, {
                                  method: 'POST',
                                  headers,
                                  body: JSON.stringify({
                                    status: 'Refusée',
                                    adminNote: 'Référence introuvable ou montant non reçu.',
                                  }),
                                });
                                if (resp.ok) {
                                  notify(`Commande ${ord.id} refusée`);
                                  await loadServerPaymentsAndOrders();
                                }
                              }}
                              className="px-3.5 py-1.5 rounded-full border border-red-400 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
                            >
                              Refuser
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Commissions */}
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-4">
                <h3 className="text-sm font-bold">Formules de commission et retraits</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold mb-1">Formule Standard (%)</label>
                    <input
                      type="number"
                      value={props.commissions.standardRate}
                      onChange={(e) =>
                        props.onSetCommissions({
                          ...props.commissions,
                          standardRate: Number(e.target.value) || 0,
                        })
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Formule VIP (%)</label>
                    <input
                      type="number"
                      value={props.commissions.vipRate}
                      onChange={(e) =>
                        props.onSetCommissions({
                          ...props.commissions,
                          vipRate: Number(e.target.value) || 0,
                        })
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Seuil minimal retrait ($)</label>
                    <input
                      type="number"
                      value={props.commissions.minWithdrawalUsd}
                      onChange={(e) =>
                        props.onSetCommissions({
                          ...props.commissions,
                          minWithdrawalUsd: Number(e.target.value) || 0,
                        })
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={props.commissions.withdrawalNote}
                  onChange={(e) =>
                    props.onSetCommissions({
                      ...props.commissions,
                      withdrawalNote: e.target.value,
                    })
                  }
                  className={inputCls}
                />
              </div>

              {/* Add Payment Method */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newPayName.trim()) return;
                  props.onSetPaymentMethods(
                    [
                      ...props.paymentMethods,
                      {
                        id: `pay-${Date.now()}`,
                        shortCode: newPayCode.trim() || newPayName.trim().slice(0, 2),
                        name: newPayName.trim(),
                        accountInfo: newPayAccount.trim() || 'Configuré côté serveur',
                        beneficiary: 'HIMARA GROUP · Fabrice MWEPU',
                        officialUrl: getLiveBoutiqueUrl(''),
                        enabled: true,
                      },
                    ],
                    `Moyen de paiement ajouté : ${newPayName.trim()}`
                  );
                  setNewPayName('');
                  setNewPayCode('');
                  setNewPayAccount('');
                }}
                className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <input
                  type="text"
                  value={newPayName}
                  onChange={(e) => setNewPayName(e.target.value)}
                  placeholder="Nom (ex. Equity BCDC)"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={newPayCode}
                  onChange={(e) => setNewPayCode(e.target.value)}
                  placeholder="Sigle (ex. Eq)"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={newPayAccount}
                  onChange={(e) => setNewPayAccount(e.target.value)}
                  placeholder="Numéro ou compte"
                  className={inputCls}
                />
                <button
                  type="submit"
                  className="h-9 px-4 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                >
                  Ajouter un moyen
                </button>
              </form>

              <div className="space-y-3">
                {props.paymentMethods.map((pm) => (
                  <div
                    key={pm.id}
                    className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={pm.name}
                        onChange={(e) =>
                          props.onSetPaymentMethods(
                            props.paymentMethods.map((p) =>
                              p.id === pm.id ? { ...p, name: e.target.value } : p
                            )
                          )
                        }
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={pm.accountInfo}
                        onChange={(e) =>
                          props.onSetPaymentMethods(
                            props.paymentMethods.map((p) =>
                              p.id === pm.id ? { ...p, accountInfo: e.target.value } : p
                            )
                          )
                        }
                        className={`${inputCls} font-mono`}
                      />
                      <input
                        type="text"
                        value={pm.beneficiary}
                        onChange={(e) =>
                          props.onSetPaymentMethods(
                            props.paymentMethods.map((p) =>
                              p.id === pm.id ? { ...p, beneficiary: e.target.value } : p
                            )
                          )
                        }
                        className={inputCls}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="url"
                        value={pm.officialUrl}
                        onChange={(e) =>
                          props.onSetPaymentMethods(
                            props.paymentMethods.map((p) =>
                              p.id === pm.id ? { ...p, officialUrl: e.target.value } : p
                            )
                          )
                        }
                        className="flex-1 h-8 px-2.5 rounded border text-xs bg-[#FAF9F4] dark:bg-[#1A2B23]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          props.onSetPaymentMethods(
                            props.paymentMethods.map((p) =>
                              p.id === pm.id ? { ...p, enabled: !p.enabled } : p
                            ),
                            `Moyen ${pm.name} basculé`
                          )
                        }
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                          pm.enabled ? 'bg-[#113B2B] text-white' : 'bg-[#EAE8DC] text-[#4F5B53]'
                        }`}
                      >
                        {pm.enabled ? 'Activé' : 'Désactivé'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          props.onSetPaymentMethods(
                            props.paymentMethods.filter((p) => p.id !== pm.id),
                            `Moyen supprimé : ${pm.name}`
                          )
                        }
                        className="p-1.5 text-red-700 dark:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. RÉSEAUX SOCIAUX */}
          {activeTab === 'socials' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold">Réseaux sociaux officiels</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newSocialName.trim()) return;
                  props.onSetSocialNetworks(
                    [
                      ...props.socialNetworks,
                      {
                        id: `soc-${Date.now()}`,
                        shortCode: newSocialName.trim().slice(0, 2),
                        name: newSocialName.trim(),
                        handle: newSocialHandle.trim() || '@himara',
                        url: newSocialUrl.trim() || getLiveBoutiqueUrl(''),
                        enabled: true,
                      },
                    ],
                    `Réseau ajouté : ${newSocialName.trim()}`
                  );
                  setNewSocialName('');
                  setNewSocialHandle('');
                  setNewSocialUrl('');
                }}
                className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <input
                  type="text"
                  value={newSocialName}
                  onChange={(e) => setNewSocialName(e.target.value)}
                  placeholder="Réseau (ex. Threads)"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={newSocialHandle}
                  onChange={(e) => setNewSocialHandle(e.target.value)}
                  placeholder="Identifiant"
                  className={inputCls}
                />
                <input
                  type="url"
                  value={newSocialUrl}
                  onChange={(e) => setNewSocialUrl(e.target.value)}
                  placeholder="https://..."
                  className={inputCls}
                />
                <button
                  type="submit"
                  className="h-9 px-4 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                >
                  Ajouter un réseau
                </button>
              </form>

              <div className="space-y-3">
                {props.socialNetworks.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={s.name}
                        onChange={(e) =>
                          props.onSetSocialNetworks(
                            props.socialNetworks.map((x) =>
                              x.id === s.id ? { ...x, name: e.target.value } : x
                            )
                          )
                        }
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={s.handle}
                        onChange={(e) =>
                          props.onSetSocialNetworks(
                            props.socialNetworks.map((x) =>
                              x.id === s.id ? { ...x, handle: e.target.value } : x
                            )
                          )
                        }
                        className={inputCls}
                      />
                      <input
                        type="url"
                        value={s.url}
                        onChange={(e) =>
                          props.onSetSocialNetworks(
                            props.socialNetworks.map((x) =>
                              x.id === s.id ? { ...x, url: e.target.value } : x
                            )
                          )
                        }
                        className={inputCls}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          props.onSetSocialNetworks(
                            props.socialNetworks.map((x) =>
                              x.id === s.id ? { ...x, enabled: !x.enabled } : x
                            )
                          )
                        }
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                          s.enabled ? 'bg-[#113B2B] text-white' : 'bg-[#EAE8DC] text-[#4F5B53]'
                        }`}
                      >
                        {s.enabled ? 'Affiché' : 'Masqué'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          props.onSetSocialNetworks(
                            props.socialNetworks.filter((x) => x.id !== s.id),
                            `Réseau supprimé : ${s.name}`
                          )
                        }
                        className="p-1.5 text-red-700 dark:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. UTILISATEURS ET VENDEURS */}
          {activeTab === 'users' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold">
                  Comptes Membres (Validation serveur) &amp; Délégation
                </h2>
                <button
                  type="button"
                  onClick={() => void loadServerAccounts()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#D4A537]/60 text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Actualiser les inscriptions
                </button>
              </div>

              {/* Comptes Administrateurs supplémentaires (Accès 2FA serveur) */}
              <div className="rounded-xl himara-panel-dark-motion text-[#F4F3EB] border border-[#D4A537]/60 p-5 space-y-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#D4A537]">
                    Édifice privé · Accès 2FA obligatoire
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">
                    Comptes Administrateurs ({1 + additionalAdmins.length})
                  </h3>
                  <p className="text-xs text-[#DCE3DC]">
                    Ajoutez un compte administrateur autorisé avec son propre mot de passe et code
                    PIN 2FA. Il pourra se connecter à l’espace privé d’administration.
                  </p>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (adminDelegateBusy) return;
                    const name = newAdminName.trim();
                    const email = newAdminEmail.trim().toLowerCase();
                    const passcode = newAdminPasscode.trim();
                    const pin = newAdminPin.trim();
                    if (name.length < 2 || !email.includes('@') || passcode.length < 6 || pin.length < 6) {
                      notify('Nom (2+ car.), e-mail valide, mot de passe (6+ car.) et PIN 2FA (6+ car.) requis.');
                      return;
                    }
                    setAdminDelegateBusy(true);
                    try {
                      const headers = {
                        'Content-Type': 'application/json',
                        ...(await buildAdminAuthHeaders()),
                      };
                      const res = await safeFetchJson<{
                        ok?: boolean;
                        admins?: typeof additionalAdmins;
                        error?: string;
                      }>(
                        '/api/admin/accounts/admins',
                        {
                          method: 'POST',
                          headers,
                          body: JSON.stringify({ name, email, passcode, pin }),
                        },
                        0
                      );
                      if (!res.ok) {
                        handleUnauthorizedAdminResponse(res.status);
                        notify(res.errorMessage || res.data?.error || 'Ajout du compte Administrateur impossible.');
                        return;
                      }
                      if (Array.isArray(res.data?.admins)) {
                        setAdditionalAdmins(res.data.admins);
                      } else {
                        await loadServerAccounts();
                      }
                      setNewAdminName('');
                      setNewAdminEmail('');
                      setNewAdminPasscode('');
                      setNewAdminPin('');
                      notify(`Compte Administrateur 2FA ajouté pour ${name} (${email}).`);
                    } finally {
                      setAdminDelegateBusy(false);
                    }
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end"
                >
                  <input
                    type="text"
                    required
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="Nom complet *"
                    className="h-9 px-3 rounded-lg border border-[#D4A537]/40 bg-[#0A2218] text-white text-xs"
                  />
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="E-mail Administrateur *"
                    className="h-9 px-3 rounded-lg border border-[#D4A537]/40 bg-[#0A2218] text-white text-xs"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newAdminPasscode}
                    onChange={(e) => setNewAdminPasscode(e.target.value)}
                    placeholder="Mot de passe (6+ car.) *"
                    className="h-9 px-3 rounded-lg border border-[#D4A537]/40 bg-[#0A2218] text-white text-xs"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newAdminPin}
                    onChange={(e) => setNewAdminPin(e.target.value)}
                    placeholder="Code PIN 2FA (6+ car.) *"
                    className="h-9 px-3 rounded-lg border border-[#D4A537]/40 bg-[#0A2218] text-white text-xs"
                  />
                  <button
                    type="submit"
                    disabled={adminDelegateBusy}
                    className="h-9 px-4 rounded-full bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {adminDelegateBusy ? 'Création...' : '+ Ajouter un admin'}
                  </button>
                </form>

                <div className="space-y-2 pt-1 text-xs">
                  <div className="p-3 rounded-lg border border-[#D4A537]/45 bg-[#0A2218]/80 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-white">Fabrice Mwepu · Propriétaire principal</span>{' '}
                      <span className="font-mono text-[#D4A537]">({primaryAdminEmail})</span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#D4A537] text-[#17231D] font-bold text-[11px]">
                      Protégé (2FA)
                    </span>
                  </div>
                  {additionalAdmins.map((adm) => (
                    <div
                      key={adm.id}
                      className="p-3 rounded-lg border border-white/15 bg-black/25 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold text-white">{adm.name}</span>{' '}
                        <span className="font-mono text-[#D4A537]">({adm.email})</span>
                        <div className="text-[11px] text-[#CFCBC0]">
                          Ajouté le {new Date(adm.createdAt).toLocaleDateString('fr-FR')} par {adm.addedBy}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={adminDelegateBusy}
                        onClick={async () => {
                          setAdminDelegateBusy(true);
                          try {
                            const headers = await buildAdminAuthHeaders();
                            const res = await safeFetchJson<{
                              ok?: boolean;
                              admins?: typeof additionalAdmins;
                              error?: string;
                            }>(
                              `/api/admin/accounts/admins/${encodeURIComponent(adm.id)}`,
                              { method: 'DELETE', headers },
                              0
                            );
                            if (res.ok) {
                              if (Array.isArray(res.data?.admins)) {
                                setAdditionalAdmins(res.data.admins);
                              } else {
                                await loadServerAccounts();
                              }
                              notify(`Accès Administrateur révoqué pour ${adm.email}.`);
                            } else {
                              notify(res.errorMessage || res.data?.error || 'Révocation impossible.');
                            }
                          } finally {
                            setAdminDelegateBusy(false);
                          }
                        }}
                        className="px-3 py-1 rounded-lg bg-red-700 hover:bg-red-600 text-white font-semibold cursor-pointer disabled:opacity-60"
                      >
                        Révoquer
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Server-registered Member Accounts queue (§2.3) */}
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-[#113B2B] dark:text-[#D4A537]">
                    Inscriptions Membres enregistrées sur le serveur ({serverAccounts.length})
                  </h3>
                  <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                    Toute inscription reste « En attente » jusqu’à votre approbation. Un compte
                    refusé, suspendu ou banni ne peut plus soumettre aucune publication.
                  </p>
                </div>
                {accountsLoading ? (
                  <p className="text-xs text-[#5B675F]">Chargement des comptes serveur...</p>
                ) : serverAccounts.length === 0 ? (
                  <p className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                    Aucune demande d’inscription membre enregistrée pour le moment.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {serverAccounts.map((acc) => (
                      <div
                        key={acc.id}
                        className="rounded-xl border border-[#D4A537]/40 bg-[#FAF9F4] dark:bg-[#1A2B23] p-4 space-y-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-sm text-[#17231D] dark:text-white">
                              {acc.name}{' '}
                              <span className="font-mono text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                                ({acc.email})
                              </span>
                            </div>
                            <div className="text-[#4F5B53] dark:text-[#B4BEB7]">
                              {acc.role} · {acc.specialty} {acc.phone ? `· ${acc.phone}` : ''}
                            </div>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded font-bold ${
                              acc.status === 'Actif'
                                ? 'bg-[#113B2B] text-white'
                                : acc.status === 'En attente'
                                  ? 'bg-[#D4A537] text-[#17231D]'
                                  : 'bg-red-700 text-white'
                            }`}
                          >
                            {acc.status}
                          </span>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={accountDecisionReason[acc.id] ?? ''}
                            onChange={(e) =>
                              setAccountDecisionReason((prev) => ({
                                ...prev,
                                [acc.id]: e.target.value,
                              }))
                            }
                            placeholder="Motif (facultatif pour approuver, conseillé pour refuser/suspendre)"
                            className={`${inputCls} flex-1`}
                          />
                          <div className="flex flex-wrap gap-1.5 shrink-0">
                            {(acc.status === 'En attente' || acc.status !== 'Actif') && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const headers = {
                                    'Content-Type': 'application/json',
                                    ...(await buildAdminAuthHeaders()),
                                  };
                                  const res = await safeFetchJson<{ account?: MemberAccountSummary; error?: string }>(
                                    `/api/admin/accounts/${encodeURIComponent(acc.id)}/decision`,
                                    {
                                      method: 'POST',
                                      headers,
                                      body: JSON.stringify({
                                        decision: acc.status === 'En attente' ? 'approve' : 'reactivate',
                                        reason: accountDecisionReason[acc.id] || undefined,
                                      }),
                                    },
                                    0
                                  );
                                  if (res.ok) {
                                    notify(`Compte ${acc.name} approuvé / activé.`);
                                    await loadServerAccounts();
                                  } else {
                                    notify(res.errorMessage || res.data?.error || 'Erreur serveur.');
                                  }
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#113B2B] text-white font-semibold cursor-pointer"
                              >
                                {acc.status === 'En attente' ? 'Approuver' : 'Réactiver'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                const headers = {
                                  'Content-Type': 'application/json',
                                  ...(await buildAdminAuthHeaders()),
                                };
                                const res = await safeFetchJson<{ error?: string }>(
                                  `/api/admin/accounts/${encodeURIComponent(acc.id)}/decision`,
                                  {
                                    method: 'POST',
                                    headers,
                                    body: JSON.stringify({
                                      decision: 'reject',
                                      reason:
                                        accountDecisionReason[acc.id] ||
                                        'Demande non retenue après vérification.',
                                    }),
                                  },
                                  0
                                );
                                if (res.ok) {
                                  notify(`Compte ${acc.name} refusé.`);
                                  await loadServerAccounts();
                                } else {
                                  notify(res.errorMessage || res.data?.error || 'Erreur serveur.');
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg border border-red-500 text-red-700 dark:text-red-300 font-semibold cursor-pointer"
                            >
                              Refuser
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const headers = {
                                  'Content-Type': 'application/json',
                                  ...(await buildAdminAuthHeaders()),
                                };
                                const res = await safeFetchJson<{ error?: string }>(
                                  `/api/admin/accounts/${encodeURIComponent(acc.id)}/decision`,
                                  {
                                    method: 'POST',
                                    headers,
                                    body: JSON.stringify({
                                      decision: 'suspend',
                                      reason:
                                        accountDecisionReason[acc.id] ||
                                        'Compte suspendu par l’Administrateur.',
                                    }),
                                  },
                                  0
                                );
                                if (res.ok) {
                                  notify(`Compte ${acc.name} suspendu.`);
                                  await loadServerAccounts();
                                } else {
                                  notify(res.errorMessage || res.data?.error || 'Erreur serveur.');
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-red-700 text-white font-semibold cursor-pointer"
                            >
                              Suspendre
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newUserName.trim() || !newUserEmail.trim()) return;
                  if (newUserRole === 'Administrateur') {
                    if (newUserPassword.trim().length < 6 || newUserPin.trim().length < 6) {
                      notify('Pour créer un Administrateur, saisissez aussi un mot de passe (6+ car.) et un PIN 2FA (6+ car.).');
                      return;
                    }
                    setAdminDelegateBusy(true);
                    try {
                      const headers = {
                        'Content-Type': 'application/json',
                        ...(await buildAdminAuthHeaders()),
                      };
                      const res = await safeFetchJson<{
                        ok?: boolean;
                        admins?: typeof additionalAdmins;
                        error?: string;
                      }>(
                        '/api/admin/accounts/admins',
                        {
                          method: 'POST',
                          headers,
                          body: JSON.stringify({
                            name: newUserName.trim(),
                            email: newUserEmail.trim().toLowerCase(),
                            passcode: newUserPassword.trim(),
                            pin: newUserPin.trim(),
                          }),
                        },
                        0
                      );
                      if (!res.ok) {
                        handleUnauthorizedAdminResponse(res.status);
                        notify(res.errorMessage || res.data?.error || 'Création Administrateur refusée.');
                        return;
                      }
                      if (Array.isArray(res.data?.admins)) {
                        setAdditionalAdmins(res.data.admins);
                      }
                      props.onSetUsersSellers(
                        [
                          {
                            id: `u-${Date.now()}`,
                            name: newUserName.trim(),
                            email: newUserEmail.trim().toLowerCase(),
                            phone: '+243 ',
                            role: 'Administrateur',
                            status: 'Actif',
                            appliedAt: new Date().toLocaleDateString('fr-FR'),
                            specialty: 'Administrateur 2FA serveur',
                          },
                          ...props.usersSellers,
                        ],
                        `Compte Administrateur 2FA créé : ${newUserName.trim()}`
                      );
                      setNewUserName('');
                      setNewUserEmail('');
                      setNewUserPassword('');
                      setNewUserPin('');
                    } finally {
                      setAdminDelegateBusy(false);
                    }
                    return;
                  }
                  props.onSetUsersSellers(
                    [
                      {
                        id: `u-${Date.now()}`,
                        name: newUserName.trim(),
                        email: newUserEmail.trim(),
                        phone: '+243 ',
                        role: newUserRole,
                        status: 'Actif',
                        appliedAt: new Date().toLocaleDateString('fr-FR'),
                        specialty: 'Créé par l’administrateur',
                      },
                      ...props.usersSellers,
                    ],
                    `Compte créé : ${newUserName.trim()} (${newUserRole})`
                  );
                  setNewUserName('');
                  setNewUserEmail('');
                  setNewUserPassword('');
                  setNewUserPin('');
                }}
                className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <input
                  type="text"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Nom complet"
                  className={inputCls}
                />
                <input
                  type="email"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="Courriel"
                  className={inputCls}
                />
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as UserSellerRecord['role'])}
                  className={inputCls}
                >
                  <option value="Vendeur">Vendeur</option>
                  <option value="Développeur">Développeur</option>
                  <option value="Client">Client</option>
                  <option value="Administrateur">Administrateur</option>
                </select>
                <button
                  type="submit"
                  disabled={adminDelegateBusy}
                  className="h-9 px-4 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  Créer le compte
                </button>
                {newUserRole === 'Administrateur' && (
                  <>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      placeholder="Mot de passe Admin (6+ car.) *"
                      className={`${inputCls} sm:col-span-2`}
                    />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newUserPin}
                      onChange={(e) => setNewUserPin(e.target.value)}
                      placeholder="Code PIN 2FA obligatoire (6+ car.) *"
                      className={`${inputCls} sm:col-span-2`}
                    />
                  </>
                )}
              </form>

              <div className="space-y-3">
                {props.usersSellers.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-sm font-bold">
                        {u.name} ·{' '}
                        <span className="font-mono text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                          {u.email}
                        </span>
                      </div>
                      <div className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                        {u.specialty} · Inscrit le {u.appliedAt} · Statut :{' '}
                        <strong>{u.status}</strong>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          props.onSetUsersSellers(
                            props.usersSellers.map((x) =>
                              x.id === u.id
                                ? { ...x, role: e.target.value as UserSellerRecord['role'] }
                                : x
                            ),
                            `Rôle de ${u.name} → ${e.target.value}`
                          )
                        }
                        className="h-8 px-2 rounded-lg border text-xs bg-[#FAF9F4] dark:bg-[#1A2B23]"
                      >
                        <option value="Client">Client</option>
                        <option value="Vendeur">Vendeur</option>
                        <option value="Développeur">Développeur</option>
                        <option value="Administrateur">Administrateur</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          props.onSetUsersSellers(
                            props.usersSellers.map((x) =>
                              x.id === u.id ? { ...x, status: 'Actif' } : x
                            ),
                            `Compte activé : ${u.name}`
                          )
                        }
                        className="px-3 py-1.5 rounded-full bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
                      >
                        Valider
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          props.onSetUsersSellers(
                            props.usersSellers.map((x) =>
                              x.id === u.id ? { ...x, status: 'Banni' } : x
                            ),
                            `Compte banni : ${u.name}`
                          )
                        }
                        className="px-3 py-1.5 rounded-full border border-red-600 text-red-700 dark:text-red-400 text-xs font-semibold cursor-pointer"
                      >
                        Bannir
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          props.onSetUsersSellers(
                            props.usersSellers.filter((x) => x.id !== u.id),
                            `Compte supprimé : ${u.name}`
                          )
                        }
                        className="p-1.5 text-red-700 dark:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 9. CONTENUS & MODÉRATION SERVEUR */}
          {activeTab === 'contents' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold">
                  Modération &amp; Gestion des contenus ({props.items.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={moderationBusyId === 'publish-all'}
                    onClick={async () => {
                      setModerationBusyId('publish-all');
                      try {
                        const headers = {
                          'Content-Type': 'application/json',
                          ...(await buildAdminAuthHeaders()),
                        };
                        const res = await safeFetchJson<{
                          ok?: boolean;
                          promotedCount?: number;
                          catalog?: {
                            items?: StoreItem[];
                            sellerShops?: SellerShop[];
                            jobOffers?: JobOffer[];
                          };
                          vvipPromax?: {
                            activeSlots?: import('../types/himara').VvipPromaxSlot[];
                          };
                          error?: string;
                        }>(
                          '/api/admin/moderation/publish-all',
                          {
                            method: 'POST',
                            headers,
                            body: JSON.stringify({
                              includeRejected: false,
                              clientItems: props.items,
                              clientShops: props.sellerShops,
                              clientJobs: props.jobOffers,
                            }),
                          },
                          0
                        );
                        if (!res.ok) {
                          handleUnauthorizedAdminResponse(res.status);
                          notify(res.errorMessage || res.data?.error || 'Publication globale refusée.');
                          return;
                        }
                        props.onBulkPublishedToPublic?.({
                          items: res.data?.catalog?.items,
                          sellerShops: res.data?.catalog?.sellerShops,
                          jobOffers: res.data?.catalog?.jobOffers,
                          activeSlots: res.data?.vvipPromax?.activeSlots,
                        });
                        await Promise.all([props.onRefreshServerCatalog(), props.onRefreshVvipPromax()]);
                        notify(
                          `Toutes les publications sont désormais publiques en commençant par NDOTO (${res.data?.promotedCount ?? 0} mise(s) à jour).`
                        );
                      } finally {
                        setModerationBusyId(null);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#113B2B] hover:bg-[#19543D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#D4A537]" />
                    {moderationBusyId === 'publish-all'
                      ? 'Publication globale…'
                      : 'Tout rendre public (démarrant par Ndoto)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void props.onRefreshServerCatalog()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#D4A537]/60 text-xs font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Actualiser le catalogue serveur
                  </button>
                </div>
              </div>

              {/* File de modération complète côté Administrateur (§2.2 - §2.5) */}
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/55 p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-[#113B2B] dark:text-[#D4A537]">
                    File de modération serveur (Articles, Boutiques &amp; Offres d’emploi)
                  </h3>
                  <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                    Approuvez pour publier en direct et intégrer Mweputite « VVIP Promax », refusez
                    avec motif, demandez une modification ou retirez n’importe quelle publication,
                    même ancienne. Le membre reçoit une notification à chaque décision.
                  </p>
                </div>

                {(() => {
                  const modEntries: Array<{
                    key: string;
                    targetType: 'item' | 'shop' | 'job';
                    id: string;
                    title: string;
                    subtitle: string;
                    status: string;
                    moderationReason?: string;
                    historyCount: number;
                  }> = [
                    ...props.items.map((it) => ({
                      key: `item:${it.id}`,
                      targetType: 'item' as const,
                      id: it.id,
                      title: it.title,
                      subtitle: `${it.branch} · ${it.creator} · ${it.priceLabel}`,
                      status: it.status,
                      moderationReason: it.moderationReason,
                      historyCount: it.statusHistory?.length ?? 0,
                    })),
                    ...props.sellerShops.map((sh) => ({
                      key: `shop:${sh.id}`,
                      targetType: 'shop' as const,
                      id: sh.id,
                      title: `Boutique · ${sh.shopName}`,
                      subtitle: `${sh.ownerName} · ${sh.specialty}`,
                      status: sh.status,
                      moderationReason: sh.moderationReason,
                      historyCount: sh.statusHistory?.length ?? 0,
                    })),
                    ...props.jobOffers.map((jb) => ({
                      key: `job:${jb.id}`,
                      targetType: 'job' as const,
                      id: jb.id,
                      title: `Emploi · ${jb.title}`,
                      subtitle: `${jb.companyName} · ${jb.city}`,
                      status: jb.status,
                      moderationReason: jb.moderationReason,
                      historyCount: jb.statusHistory?.length ?? 0,
                    })),
                  ];

                  const pendingFirst = [
                    ...modEntries.filter((m) => m.status === 'En attente' || m.status === 'Modification demandée'),
                    ...modEntries.filter((m) => m.status !== 'En attente' && m.status !== 'Modification demandée'),
                  ];

                  const sendDecision = async (
                    targetType: 'item' | 'shop' | 'job',
                    id: string,
                    key: string,
                    decision: 'approve' | 'reject' | 'request_changes' | 'withdraw'
                  ) => {
                    const reason = (moderationReason[key] ?? '').trim();
                    if ((decision === 'reject' || decision === 'request_changes') && reason.length < 3) {
                      notify('Veuillez indiquer un motif clair (3+ caractères) avant de refuser ou demander une modification.');
                      return;
                    }
                    setModerationBusyId(key);
                    try {
                      const fallbackSnapshot =
                        targetType === 'item'
                          ? props.items.find((it) => it.id === id)
                          : targetType === 'shop'
                            ? props.sellerShops.find((sh) => sh.id === id)
                            : props.jobOffers.find((jb) => jb.id === id);
                      const headers = {
                        'Content-Type': 'application/json',
                        ...(await buildAdminAuthHeaders()),
                      };
                      const res = await safeFetchJson<{ error?: string }>(
                        '/api/admin/moderation/decision',
                        {
                          method: 'POST',
                          headers,
                          body: JSON.stringify({ targetType, id, decision, reason, fallbackSnapshot }),
                        },
                        0
                      );
                      if (!res.ok) {
                        handleUnauthorizedAdminResponse(res.status);
                        notify(res.errorMessage || res.data?.error || 'Modération refusée.');
                        return;
                      }
                      await Promise.all([props.onRefreshServerCatalog(), props.onRefreshVvipPromax()]);
                      notify('Décision de modération enregistrée et notifiée.');
                    } finally {
                      setModerationBusyId(null);
                    }
                  };

                  return (
                    <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                      {pendingFirst.map((m) => (
                        <div
                          key={m.key}
                          className="rounded-xl border border-[#D4A537]/40 bg-[#FAF9F4] dark:bg-[#1A2B23] p-3.5 text-xs space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="font-bold text-[#17231D] dark:text-white">
                                {m.title}
                              </div>
                              <div className="text-[#5B675F] dark:text-[#B4BEB7]">
                                {m.subtitle} {m.historyCount > 0 ? `· ${m.historyCount} chang. d’état` : ''}
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded font-bold ${
                                m.status === 'Publié' || m.status === 'Ouverte' || m.status === 'Publiée'
                                  ? 'bg-[#113B2B] text-white'
                                  : m.status === 'En attente'
                                    ? 'bg-[#D4A537] text-[#17231D]'
                                    : 'bg-red-700 text-white'
                              }`}
                            >
                              {m.status}
                            </span>
                          </div>
                          {m.moderationReason && (
                            <div className="text-[11px] text-[#4F5B53] dark:text-[#DCE3DC]">
                              Dernier motif : {m.moderationReason}
                            </div>
                          )}
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={moderationReason[m.key] ?? ''}
                              onChange={(e) =>
                                setModerationReason((prev) => ({
                                  ...prev,
                                  [m.key]: e.target.value,
                                }))
                              }
                              placeholder="Motif (requis pour Refuser / Demander modification)"
                              className={`${inputCls} flex-1`}
                            />
                            <div className="flex flex-wrap gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={moderationBusyId === m.key}
                                onClick={() => void sendDecision(m.targetType, m.id, m.key, 'approve')}
                                className="px-3 py-1.5 rounded-lg bg-[#113B2B] text-white font-semibold cursor-pointer disabled:opacity-50"
                              >
                                Approuver
                              </button>
                              <button
                                type="button"
                                disabled={moderationBusyId === m.key}
                                onClick={() =>
                                  void sendDecision(m.targetType, m.id, m.key, 'request_changes')
                                }
                                className="px-3 py-1.5 rounded-lg border border-[#D4A537] text-[#17231D] dark:text-[#D4A537] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                Modification
                              </button>
                              <button
                                type="button"
                                disabled={moderationBusyId === m.key}
                                onClick={() => void sendDecision(m.targetType, m.id, m.key, 'reject')}
                                className="px-3 py-1.5 rounded-lg border border-red-500 text-red-700 dark:text-red-300 font-semibold cursor-pointer disabled:opacity-50"
                              >
                                Refuser
                              </button>
                              <button
                                type="button"
                                disabled={moderationBusyId === m.key}
                                onClick={() => void sendDecision(m.targetType, m.id, m.key, 'withdraw')}
                                className="px-3 py-1.5 rounded-lg bg-red-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                              >
                                Retirer
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newItemTitle.trim()) return;
                  const priceUsd = Math.max(0, Number(newItemPrice) || 0);
                  props.onSetItems(
                    [
                      {
                        id: `admin-item-${Date.now()}`,
                        code: newItemTitle.trim().slice(0, 2).toUpperCase(),
                        title: newItemTitle.trim(),
                        category: newItemCategory.trim() || 'Général',
                        branch: newItemBranch,
                        blocks: ['bloc-1-vvip'],
                        creator: 'Himara Group (Admin)',
                        country: 'RD Congo',
                        priceUsd,
                        priceLabel:
                          priceUsd === 0
                            ? 'Gratuit'
                            : `${priceUsd.toFixed(2).replace('.', ',')} $`,
                        status: 'Publié',
                        summary: 'Article ajouté directement par l’administrateur.',
                        description:
                          'Contenu publié directement depuis la console administrateur.',
                        versionOrYear: '2026',
                        sha256OrIsbn: 'ADMIN-CERT-2026',
                        commissionRate: 15,
                        rating: 5.0,
                        reviewCount: 0,
                        downloadLabel: `Télécharger ${newItemTitle.trim()}`,
                        accentTone: '#113B2B',
                        reviews: [],
                      },
                      ...props.items,
                    ],
                    `Article créé par Admin : ${newItemTitle.trim()}`
                  );
                  setNewItemTitle('');
                  notify('Nouvel article publié directement.');
                }}
                className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end"
              >
                <input
                  type="text"
                  value={newItemTitle}
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  placeholder="Titre de l’article"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={newItemCategory}
                  onChange={(e) => setNewItemCategory(e.target.value)}
                  placeholder="Catégorie"
                  className={inputCls}
                />
                <select
                  value={newItemBranch}
                  onChange={(e) => setNewItemBranch(e.target.value)}
                  className={inputCls}
                >
                  {props.branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  value={newItemPrice}
                  onChange={(e) => setNewItemPrice(e.target.value)}
                  placeholder="Prix USD"
                  className={inputCls}
                />
                <button
                  type="submit"
                  className="h-9 px-4 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                >
                  Publier un article
                </button>
              </form>

              <div className="overflow-x-auto rounded-xl border border-[#17231D]/12 dark:border-white/12 himara-panel-motion">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#113B2B] text-white">
                      <th className="py-3 px-4 font-semibold">Titre</th>
                      <th className="py-3 px-4 font-semibold">Branche</th>
                      <th className="py-3 px-4 font-semibold">Blocs carrousel</th>
                      <th className="py-3 px-4 font-semibold">Prix ($)</th>
                      <th className="py-3 px-4 font-semibold">Statut</th>
                      <th className="py-3 px-4 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#17231D]/10 dark:divide-white/10">
                    {props.items.map((item) => (
                      <tr key={item.id} className="hover:bg-[#FAF9F5] dark:hover:bg-[#17261F] transition-colors">
                        <td className="py-2.5 px-4 font-semibold">
                          {editingItemId === item.id ? (
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) =>
                                props.onSetItems(
                                  props.items.map((x) =>
                                    x.id === item.id ? { ...x, title: e.target.value } : x
                                  )
                                )
                              }
                              className="h-7 px-2 border rounded text-xs w-44 bg-[#FAF9F4] dark:bg-[#1A2B23]"
                            />
                          ) : (
                            item.title
                          )}
                        </td>
                        <td className="py-2.5 px-4">
                          <select
                            value={item.branch}
                            onChange={(e) =>
                              props.onSetItems(
                                props.items.map((x) =>
                                  x.id === item.id ? { ...x, branch: e.target.value } : x
                                ),
                                `Branche modifiée pour ${item.title}`
                              )
                            }
                            className="h-7 px-2 rounded border text-xs bg-[#FAF9F4] dark:bg-[#1A2B23]"
                          >
                            {props.branches.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="flex flex-wrap gap-1 max-w-[200px]">
                            {props.carouselBlocks.map((cb, idx) => {
                              const active = item.blocks.includes(cb.id);
                              return (
                                <button
                                  key={cb.id}
                                  type="button"
                                  title={cb.title}
                                  onClick={() =>
                                    props.onSetItems(
                                      props.items.map((x) => {
                                        if (x.id !== item.id) return x;
                                        const nextBlocks = active
                                          ? x.blocks.filter((b) => b !== cb.id)
                                          : [...x.blocks, cb.id];
                                        return { ...x, blocks: nextBlocks };
                                      }),
                                      `Carrousel B${idx + 1} basculé pour ${item.title}`
                                    )
                                  }
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono cursor-pointer ${
                                    active
                                      ? 'bg-[#113B2B] text-white'
                                      : 'bg-[#EAE8DC] dark:bg-[#1A2B23] text-[#4F5B53] dark:text-[#B4BEB7]'
                                  }`}
                                >
                                  B{idx + 1}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-mono">
                          {editingItemId === item.id ? (
                            <input
                              type="number"
                              min={0}
                              value={item.priceUsd}
                              onChange={(e) => {
                                const v = Math.max(0, Number(e.target.value) || 0);
                                props.onSetItems(
                                  props.items.map((x) =>
                                    x.id === item.id
                                      ? {
                                          ...x,
                                          priceUsd: v,
                                          priceLabel:
                                            v === 0
                                              ? 'Gratuit'
                                              : `${v.toFixed(2).replace('.', ',')} $`,
                                        }
                                      : x
                                  )
                                );
                              }}
                              className="h-7 px-2 border rounded text-xs w-20 bg-[#FAF9F4] dark:bg-[#1A2B23]"
                            />
                          ) : (
                            item.priceLabel
                          )}
                        </td>
                        <td className="py-2.5 px-4">{item.status}</td>
                        <td className="py-2.5 px-4 whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingItemId(editingItemId === item.id ? null : item.id)
                            }
                            className="inline-flex items-center gap-1 text-[#113B2B] dark:text-[#D4A537] hover:underline cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            {editingItemId === item.id ? 'OK' : 'Éditer'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const nextStatus = item.status === 'Publié' ? 'Retiré' : 'Publié';
                              const decision = nextStatus === 'Publié' ? 'approve' : 'withdraw';
                              props.onSetItems(
                                props.items.map((x) =>
                                  x.id === item.id ? { ...x, status: nextStatus } : x
                                ),
                                `Statut basculé : ${item.title}`
                              );
                              const headers = {
                                'Content-Type': 'application/json',
                                ...(await buildAdminAuthHeaders()),
                              };
                              await safeFetchJson(
                                '/api/admin/moderation/decision',
                                {
                                  method: 'POST',
                                  headers,
                                  body: JSON.stringify({
                                    targetType: 'item',
                                    id: item.id,
                                    decision,
                                    reason: `Décision directe Administrateur (${nextStatus})`,
                                    fallbackSnapshot: item,
                                  }),
                                },
                                0
                              );
                              await props.onRefreshVvipPromax();
                            }}
                            className="hover:underline cursor-pointer"
                          >
                            {item.status === 'Publié' ? 'Retirer' : 'Restaurer'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              props.onSetItems(
                                props.items.filter((x) => x.id !== item.id),
                                `Article supprimé : ${item.title}`
                              )
                            }
                            className="text-red-700 dark:text-red-400 hover:underline cursor-pointer"
                          >
                            Supprimer
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 10. PAGES LÉGALES */}
          {activeTab === 'legal' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-bold">Pages légales et règlement</h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const activeDoc = props.legalPages.find((p) => p.slug === selectedLegalSlug);
                      if (activeDoc) void downloadLegalPagePdf(activeDoc);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#113B2B] text-white text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#D4A537]" />
                    Télécharger ce document (PDF)
                  </button>
                  <button
                    type="button"
                    onClick={() => void downloadCompleteLegalPackPdf(props.legalPages)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Dossier Juridique Complet (PDF)
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 items-center">
                <select
                  value={selectedLegalSlug}
                  onChange={(e) => setSelectedLegalSlug(e.target.value)}
                  className="h-10 px-3 rounded-lg border bg-white dark:bg-[#14221C] text-sm"
                >
                  {props.legalPages.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.title} ({p.version})
                    </option>
                  ))}
                </select>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newLegalTitle.trim()) return;
                    const slug = `page-${Date.now()}`;
                    props.onSetLegalPages(
                      [
                        ...props.legalPages,
                        {
                          slug,
                          title: newLegalTitle.trim(),
                          version: 'v1.0',
                          updatedAt: new Date().toLocaleDateString('fr-FR'),
                          requireAcceptanceBeforeContract: false,
                          sections: [
                            {
                              heading: 'Article 1',
                              body: 'Contenu rédigé par l’administrateur.',
                            },
                          ],
                        },
                      ],
                      `Nouvelle page légale : ${newLegalTitle.trim()}`
                    );
                    setSelectedLegalSlug(slug);
                    setNewLegalTitle('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={newLegalTitle}
                    onChange={(e) => setNewLegalTitle(e.target.value)}
                    placeholder="Nouvelle page légale..."
                    className="h-10 px-3 rounded-lg border bg-white dark:bg-[#14221C] text-xs"
                  />
                  <button
                    type="submit"
                    className="px-4 h-10 rounded-full bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
                  >
                    + Page
                  </button>
                </form>
              </div>

              {props.legalPages
                .filter((p) => p.slug === selectedLegalSlug)
                .map((page) => (
                  <div
                    key={page.slug}
                    className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold mb-1">Titre</label>
                        <input
                          type="text"
                          value={page.title}
                          onChange={(e) =>
                            props.onSetLegalPages(
                              props.legalPages.map((p) =>
                                p.slug === page.slug ? { ...p, title: e.target.value } : p
                              )
                            )
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">Version</label>
                        <input
                          type="text"
                          value={page.version}
                          onChange={(e) =>
                            props.onSetLegalPages(
                              props.legalPages.map((p) =>
                                p.slug === page.slug ? { ...p, version: e.target.value } : p
                              )
                            )
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={page.requireAcceptanceBeforeContract}
                        onChange={(e) =>
                          props.onSetLegalPages(
                            props.legalPages.map((p) =>
                              p.slug === page.slug
                                ? { ...p, requireAcceptanceBeforeContract: e.target.checked }
                                : p
                            ),
                            `Validation obligatoire modifiée pour ${page.title}`
                          )
                        }
                      />
                      <span>Imposer la validation avant tout contrat</span>
                    </label>

                    {page.sections.map((sec, idx) => (
                      <div key={idx} className="space-y-1.5">
                        <input
                          type="text"
                          value={sec.heading}
                          onChange={(e) =>
                            props.onSetLegalPages(
                              props.legalPages.map((p) =>
                                p.slug === page.slug
                                  ? {
                                      ...p,
                                      sections: p.sections.map((s, i) =>
                                        i === idx ? { ...s, heading: e.target.value } : s
                                      ),
                                    }
                                  : p
                              )
                            )
                          }
                          className="font-bold text-xs bg-transparent border-b border-[#D4A537]/40 w-full pb-1"
                        />
                        <textarea
                          rows={3}
                          value={sec.body}
                          onChange={(e) =>
                            props.onSetLegalPages(
                              props.legalPages.map((p) =>
                                p.slug === page.slug
                                  ? {
                                      ...p,
                                      sections: p.sections.map((s, i) =>
                                        i === idx ? { ...s, body: e.target.value } : s
                                      ),
                                    }
                                  : p
                              )
                            )
                          }
                          className="w-full p-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                        />
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() => {
                        props.onSetLegalPages(
                          props.legalPages.map((p) =>
                            p.slug === page.slug
                              ? {
                                  ...p,
                                  sections: [
                                    ...p.sections,
                                    {
                                      heading: `Article ${p.sections.length + 1}`,
                                      body: 'Nouvelle clause...',
                                    },
                                  ],
                                }
                              : p
                          ),
                          `Section ajoutée dans ${page.title}`
                        );
                      }}
                      className="px-4 py-2 rounded-full border border-[#113B2B] text-xs font-semibold cursor-pointer"
                    >
                      + Ajouter une clause
                    </button>
                  </div>
                ))}
            </div>
          )}

          {/* 11. DESIGN */}
          {activeTab === 'design' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold">Design et identité visuelle verrouillée</h2>
                <button
                  type="button"
                  disabled={configBusy}
                  onClick={async () => {
                    setConfigBusy(true);
                    try {
                      const headers = {
                        'Content-Type': 'application/json',
                        ...(await buildAdminAuthHeaders()),
                      };
                      const res = await safeFetchJson<{ error?: string }>(
                        '/api/admin/config/rollback',
                        {
                          method: 'POST',
                          headers,
                          body: JSON.stringify({ preset: 'official-himara' }),
                        },
                        0
                      );
                      if (!res.ok) {
                        handleUnauthorizedAdminResponse(res.status);
                        notify(res.errorMessage || res.data?.error || 'Erreur restauration.');
                        return;
                      }
                      await Promise.all([props.onReloadPublicConfig(), loadConfigVersions()]);
                      notify('Thème officiel Himara sain (#113B2B / #D4A537) restauré sur le serveur.');
                    } finally {
                      setConfigBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#113B2B] text-[#D4A537] text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restaurer thème officiel Himara (#113B2B / #D4A537)
                </button>
              </div>

              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Couleur principale (Bandeaux &amp; Boutons)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={props.design.primaryHex}
                        onChange={(e) =>
                          props.onSetDesign({ ...props.design, primaryHex: e.target.value })
                        }
                        className="w-10 h-9 rounded cursor-pointer"
                      />
                      <input
                        type="text"
                        value={props.design.primaryHex}
                        onChange={(e) =>
                          props.onSetDesign({ ...props.design, primaryHex: e.target.value })
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Couleur d’accentuation (Or / Actions phares)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={props.design.accentHex}
                        onChange={(e) =>
                          props.onSetDesign({ ...props.design, accentHex: e.target.value })
                        }
                        className="w-10 h-9 rounded cursor-pointer"
                      />
                      <input
                        type="text"
                        value={props.design.accentHex}
                        onChange={(e) =>
                          props.onSetDesign({ ...props.design, accentHex: e.target.value })
                        }
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold mb-1">Style des angles</label>
                    <select
                      value={props.design.cornerStyle}
                      onChange={(e) =>
                        props.onSetDesign({
                          ...props.design,
                          cornerStyle: e.target.value as DesignConfig['cornerStyle'],
                        })
                      }
                      className={inputCls}
                    >
                      <option value="rounded">Arrondi doux (Maquette)</option>
                      <option value="sharp">Strict architectural</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Polices de la boutique</label>
                    <select
                      value={props.design.fontPairing}
                      onChange={(e) =>
                        props.onSetDesign({
                          ...props.design,
                          fontPairing: e.target.value as DesignConfig['fontPairing'],
                        })
                      }
                      className={inputCls}
                    >
                      <option value="fraunces-jakarta">Fraunces + Plus Jakarta Sans</option>
                      <option value="jakarta-mono">Plus Jakarta Sans + JetBrains Mono</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center justify-between text-sm cursor-pointer">
                  <span>Mode sombre sur toute la boutique</span>
                  <input
                    type="checkbox"
                    checked={props.design.darkMode}
                    onChange={(e) =>
                      props.onSetDesign(
                        { ...props.design, darkMode: e.target.checked },
                        `Mode sombre : ${e.target.checked ? 'activé' : 'désactivé'}`
                      )
                    }
                    className="w-5 h-5 accent-[#113B2B]"
                  />
                </label>
                <label className="flex items-center justify-between text-sm cursor-pointer">
                  <span>Afficher le décor doré Okapi sous le bandeau</span>
                  <input
                    type="checkbox"
                    checked={props.design.showOkapiDecor}
                    onChange={(e) =>
                      props.onSetDesign({ ...props.design, showOkapiDecor: e.target.checked })
                    }
                    className="w-5 h-5 accent-[#113B2B]"
                  />
                </label>
                <label className="flex items-center justify-between text-sm cursor-pointer">
                  <span>Défilement doux &amp; transitions</span>
                  <input
                    type="checkbox"
                    checked={props.design.smoothAnimations}
                    onChange={(e) =>
                      props.onSetDesign({ ...props.design, smoothAnimations: e.target.checked })
                    }
                    className="w-5 h-5 accent-[#113B2B]"
                  />
                </label>

                {/* Save & Version History (§4.2 - §4.3) */}
                <div className="pt-4 border-t border-[#17231D]/15 dark:border-white/15 space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={configSaveNote}
                      onChange={(e) => setConfigSaveNote(e.target.value)}
                      placeholder="Note de version (ex. Couleurs officielles validées)..."
                      className={`${inputCls} flex-1`}
                    />
                    <button
                      type="button"
                      disabled={configBusy}
                      onClick={async () => {
                        setConfigBusy(true);
                        try {
                          const headers = {
                            'Content-Type': 'application/json',
                            ...(await buildAdminAuthHeaders()),
                          };
                          const res = await safeFetchJson<{ error?: string }>(
                            '/api/admin/config/save',
                            {
                              method: 'POST',
                              headers,
                              body: JSON.stringify({
                                design: props.design,
                                system: props.system,
                                note: configSaveNote.trim() || 'Sauvegarde manuelle Design',
                              }),
                            },
                            0
                          );
                          if (!res.ok) {
                            handleUnauthorizedAdminResponse(res.status);
                            notify(res.errorMessage || res.data?.error || 'Échec sauvegarde.');
                            return;
                          }
                          setConfigSaveNote('');
                          await Promise.all([props.onReloadPublicConfig(), loadConfigVersions()]);
                          notify('Apparence verrouillée et versionnée sur le serveur.');
                        } finally {
                          setConfigBusy(false);
                        }
                      }}
                      className="h-9 px-4 rounded-lg bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      Enregistrer version serveur
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">
                        Historique des versions de configuration ({configVersions.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => void loadConfigVersions()}
                        className="text-[11px] underline cursor-pointer"
                      >
                        Actualiser
                      </button>
                    </div>
                    {configVersions.length === 0 ? (
                      <p className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                        Aucune version antérieure enregistrée pour l’instant.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                        {configVersions.map((ver) => (
                          <div
                            key={ver.versionId}
                            className="rounded-lg border border-[#D4A537]/30 bg-[#FAF9F4] dark:bg-[#1A2B23] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <div className="font-bold">
                                {ver.note || ver.versionId}{' '}
                                <span className="font-mono text-[11px] text-[#5B675F]">
                                  ({ver.design.primaryHex} / {ver.design.accentHex})
                                </span>
                              </div>
                              <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
                                {new Date(ver.timestamp).toLocaleString('fr-FR')} · {ver.actor}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={configBusy}
                              onClick={async () => {
                                setConfigBusy(true);
                                try {
                                  const headers = {
                                    'Content-Type': 'application/json',
                                    ...(await buildAdminAuthHeaders()),
                                  };
                                  const res = await safeFetchJson<{ error?: string }>(
                                    '/api/admin/config/rollback',
                                    {
                                      method: 'POST',
                                      headers,
                                      body: JSON.stringify({ versionId: ver.versionId }),
                                    },
                                    0
                                  );
                                  if (res.ok) {
                                    await Promise.all([props.onReloadPublicConfig(), loadConfigVersions()]);
                                    notify(`Version ${ver.versionId} restaurée.`);
                                  } else {
                                    handleUnauthorizedAdminResponse(res.status);
                                  }
                                } finally {
                                  setConfigBusy(false);
                                }
                              }}
                              className="px-3 py-1 rounded-lg bg-[#113B2B] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Restaurer cette version
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 12. INTELLIGENCE ARTIFICIELLE */}
          {activeTab === 'ai' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold">
                Intelligence artificielle : Wonder, Boss et King
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newAiName.trim()) return;
                  props.onSetAiAssistants(
                    [
                      ...props.aiAssistants,
                      {
                        id: `ai-${Date.now()}`,
                        name: newAiName.trim(),
                        role: newAiRole.trim() || 'Assistant spécialisé',
                        directive: 'Consigne définie par l’administrateur.',
                        enabled: true,
                        canModifyStructure: false,
                      },
                    ],
                    `Assistant IA créé : ${newAiName.trim()}`
                  );
                  setNewAiName('');
                  setNewAiRole('');
                }}
                className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <input
                  type="text"
                  value={newAiName}
                  onChange={(e) => setNewAiName(e.target.value)}
                  placeholder="Nom de l’assistant"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={newAiRole}
                  onChange={(e) => setNewAiRole(e.target.value)}
                  placeholder="Rôle"
                  className={inputCls}
                />
                <button
                  type="submit"
                  className="h-9 px-4 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                >
                  Ajouter un assistant IA
                </button>
              </form>

              <div className="space-y-3">
                {props.aiAssistants.map((ai) => (
                  <div
                    key={ai.id}
                    className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex-1 min-w-[200px]">
                        <input
                          type="text"
                          value={ai.name}
                          onChange={(e) =>
                            props.onSetAiAssistants(
                              props.aiAssistants.map((x) =>
                                x.id === ai.id ? { ...x, name: e.target.value } : x
                              )
                            )
                          }
                          className="text-base font-bold bg-transparent border-b border-transparent focus:border-[#D4A537]"
                        />
                        <input
                          type="text"
                          value={ai.role}
                          onChange={(e) =>
                            props.onSetAiAssistants(
                              props.aiAssistants.map((x) =>
                                x.id === ai.id ? { ...x, role: e.target.value } : x
                              )
                            )
                          }
                          className="block w-full text-xs text-[#4F5B53] dark:text-[#B4BEB7] bg-transparent mt-0.5"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          props.onSetAiAssistants(
                            props.aiAssistants.map((x) =>
                              x.id === ai.id ? { ...x, enabled: !x.enabled } : x
                            ),
                            `Assistant ${ai.name} ${ai.enabled ? 'désactivé' : 'activé'}`
                          )
                        }
                        className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                          ai.enabled ? 'bg-[#113B2B] text-white' : 'bg-[#EAE8DC] text-[#4F5B53]'
                        }`}
                      >
                        {ai.enabled ? 'Activé' : 'Désactivé'}
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={ai.directive}
                      onChange={(e) =>
                        props.onSetAiAssistants(
                          props.aiAssistants.map((x) =>
                            x.id === ai.id ? { ...x, directive: e.target.value } : x
                          )
                        )
                      }
                      className="w-full p-2.5 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                    />
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ai.canModifyStructure}
                        onChange={(e) =>
                          props.onSetAiAssistants(
                            props.aiAssistants.map((x) =>
                              x.id === ai.id
                                ? { ...x, canModifyStructure: e.target.checked }
                                : x
                            )
                          )
                        }
                      />
                      <span>Autoriser la modification de structure (désactivé par défaut)</span>
                    </label>
                  </div>
                ))}
              </div>

              {/* Moteur 3 Prompts Système Mr Kwiti (Cloudflare Pages Functions / API) */}
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-5 space-y-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#113B2B] dark:text-[#D4A537]">
                    Moteur 3 Prompts Système Mr Kwiti (Messagerie · Assistance · Innovation)
                  </h3>
                  <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7] mt-1">
                    Routes serveur actives : <span className="font-mono">/api/kwiti/route</span> (routage
                    automatique), <span className="font-mono">/api/kwiti/messagerie</span>,{' '}
                    <span className="font-mono">/api/kwiti/support</span> et{' '}
                    <span className="font-mono">/api/kwiti/innovation</span>. Copiez également chaque
                    system prompt pour vos Cloudflare Pages Functions.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {MR_KWITI_ROUTES.map((routeItem) => (
                    <div
                      key={routeItem.id}
                      className="rounded-xl himara-panel-soft-motion border border-[#D4A537]/40 p-4 flex flex-col justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="font-bold text-sm text-[#17231D] dark:text-white">
                          {routeItem.title}
                        </div>
                        <div className="font-mono text-[11px] text-[#113B2B] dark:text-[#D4A537]">
                          {routeItem.endpoint}
                        </div>
                        <p className="text-[#4F5B53] dark:text-[#B4BEB7]">{routeItem.subtitle}</p>
                        <div className="text-[11px] font-semibold text-[#113B2B] dark:text-[#D4A537]">
                          {routeItem.scenariosCount}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            void navigator.clipboard?.writeText(routeItem.prompt);
                          } catch {
                            // ignore clipboard restriction
                          }
                          notify(`Prompt système copié : ${routeItem.title}`);
                        }}
                        className="px-3.5 py-2 rounded-full bg-[#113B2B] hover:bg-[#19543D] text-white text-xs font-bold cursor-pointer"
                      >
                        Copier le prompt système
                      </button>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl himara-panel-dark-motion text-white border border-[#D4A537]/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-[#D4A537]">
                      Document source séparé : Grille officielle Tarifs &amp; Délais
                    </div>
                    <div className="text-[#DCE3DC]">
                      Fourni séparément à chaque appel IA sans alourdir les prompts système.
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          void navigator.clipboard?.writeText(HIMARA_MASTER_KNOWLEDGE);
                        } catch {
                          // ignore clipboard restriction
                        }
                        notify('Socle complet de savoir & ingénierie copié.');
                      }}
                      className="px-4 py-2 rounded-full border border-[#D4A537] text-[#D4A537] text-xs font-bold cursor-pointer"
                    >
                      Copier tout le savoir IA
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          void navigator.clipboard?.writeText(MR_KWITI_TARIFS_DELAIS_SOURCE);
                        } catch {
                          // ignore clipboard restriction
                        }
                        notify('Grille officielle Tarifs & Délais copiée.');
                      }}
                      className="px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                    >
                      Copier la grille officielle
                    </button>
                  </div>
                </div>

                {/* Test en direct sur le serveur pour Wonder, Boss, King et assistants créés */}
                <div className="rounded-xl border border-[#D4A537]/50 bg-[#FAF9F4] dark:bg-[#14221C] p-5 space-y-3 text-xs">
                  <div className="font-bold text-sm text-[#113B2B] dark:text-[#D4A537]">
                    Tester nos IA connectées au serveur (/api/ai/agent)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {props.aiAssistants.map((ag) => (
                      <button
                        key={ag.id}
                        type="button"
                        onClick={() => setAdminAiTestId(ag.id)}
                        className={`px-3.5 py-1.5 rounded-full font-bold cursor-pointer ${
                          adminAiTestId === ag.id
                            ? 'bg-[#113B2B] text-[#D4A537]'
                            : 'bg-white dark:bg-[#1A2B23] border border-[#D4A537]/40'
                        }`}
                      >
                        {ag.name}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={adminAiTestInput}
                      onChange={(e) => setAdminAiTestInput(e.target.value)}
                      placeholder="Question test pour vérifier le savoir complet transmis à l’IA..."
                      className={inputCls}
                    />
                    <button
                      type="button"
                      disabled={adminAiTestBusy}
                      onClick={async () => {
                        const msg = adminAiTestInput.trim();
                        if (!msg || adminAiTestBusy) return;
                        const cfg = props.aiAssistants.find((a) => a.id === adminAiTestId);
                        setAdminAiTestBusy(true);
                        setAdminAiTestError('');
                        setAdminAiTestReply('');
                        try {
                          const res = await safeFetchJson<{
                            reply?: string;
                            model?: string;
                            error?: string;
                          }>(
                            '/api/ai/agent',
                            {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                agentId: cfg?.id || adminAiTestId,
                                agentName: cfg?.name,
                                agentRole: cfg?.role,
                                adminDirective: cfg?.directive,
                                message: msg,
                                storeContextSummary: `Branches : ${props.branches.map((b) => b.name).join(', ')} | Articles : ${props.items.length}`,
                              }),
                            },
                            1
                          );
                          if (!res.ok || !res.data?.reply) {
                            setAdminAiTestError(
                              res.errorMessage || res.data?.error || `Erreur serveur ${res.status}`
                            );
                          } else {
                            setAdminAiTestReply(
                              `[Modèle : ${res.data.model || 'gemini-4-hydrogen'}]\n\n${res.data.reply}`
                            );
                          }
                        } catch {
                          setAdminAiTestError('Impossible de joindre /api/ai/agent.');
                        } finally {
                          setAdminAiTestBusy(false);
                        }
                      }}
                      className="h-9 px-5 rounded-full bg-[#D4A537] text-[#17231D] font-bold shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {adminAiTestBusy ? 'Test en cours...' : 'Tester sur le serveur'}
                    </button>
                  </div>
                  {adminAiTestError && (
                    <div className="p-3 rounded-lg bg-red-950 text-red-100 text-xs">
                      {adminAiTestError}
                    </div>
                  )}
                  {adminAiTestReply && (
                    <div className="p-3.5 rounded-xl bg-white dark:bg-[#1A2B23] border border-[#D4A537]/40 whitespace-pre-wrap leading-relaxed">
                      {adminAiTestReply}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 13. SYSTÈME */}
          {activeTab === 'system' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold">
                Paramètres système, SEO, sauvegardes et sécurité
              </h2>
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold mb-1">Nom affiché en en-tête</label>
                    <input
                      type="text"
                      value={props.system.brandTitle}
                      onChange={(e) =>
                        props.onSetSystem({ ...props.system, brandTitle: e.target.value })
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Titre SEO du navigateur</label>
                    <input
                      type="text"
                      value={props.system.seoTitle}
                      onChange={(e) =>
                        props.onSetSystem({ ...props.system, seoTitle: e.target.value })
                      }
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold mb-1">Langue par défaut</label>
                    <select
                      value={props.system.defaultLanguage}
                      onChange={(e) =>
                        props.onSetSystem({
                          ...props.system,
                          defaultLanguage: e.target.value as SystemConfig['defaultLanguage'],
                        })
                      }
                      className={inputCls}
                    >
                      <optgroup label="Langues nationales (RD Congo)">
                        <option value="Français">Français (Langue officielle)</option>
                        {NATIONAL_DRC_LANGUAGES.map((lang) => (
                          <option key={lang} value={lang}>
                            {lang} (Langue nationale)
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Grandes langues internationales">
                        {INTERNATIONAL_LANGUAGES.filter((l) => l !== 'Français').map((lang) => (
                          <option key={lang} value={lang}>
                            {lang}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Devise affichée (conversion en direct)
                    </label>
                    <select
                      value={props.system.defaultCurrency}
                      onChange={(e) =>
                        props.onSetSystem(
                          {
                            ...props.system,
                            defaultCurrency: e.target.value as SystemConfig['defaultCurrency'],
                          },
                          `Devise changée → ${e.target.value}`
                        )
                      }
                      className={inputCls}
                    >
                      <option>USD ($)</option>
                      <option>CDF (FC)</option>
                      <option>EUR (€)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Texte copyright pied de page</label>
                  <input
                    type="text"
                    value={props.system.footerCopyright}
                    onChange={(e) =>
                      props.onSetSystem({ ...props.system, footerCopyright: e.target.value })
                    }
                    className={inputCls}
                  />
                </div>

                <label className="flex items-center justify-between text-sm pt-2 cursor-pointer">
                  <span>Double authentification administrateur renforcée (2FA)</span>
                  <input
                    type="checkbox"
                    checked={props.system.twoFactorRequired}
                    onChange={(e) =>
                      props.onSetSystem({
                        ...props.system,
                        twoFactorRequired: e.target.checked,
                      })
                    }
                    className="w-5 h-5 accent-[#113B2B]"
                  />
                </label>

                <label className="flex items-center justify-between text-sm cursor-pointer">
                  <span>Mode maintenance (affiche un bandeau sur la boutique)</span>
                  <input
                    type="checkbox"
                    checked={props.system.maintenanceMode}
                    onChange={(e) =>
                      props.onSetSystem(
                        { ...props.system, maintenanceMode: e.target.checked },
                        `Mode maintenance : ${e.target.checked ? 'activé' : 'désactivé'}`
                      )
                    }
                    className="w-5 h-5 accent-[#113B2B]"
                  />
                </label>

                {props.system.maintenanceMode && (
                  <input
                    type="text"
                    value={props.system.maintenanceMessage}
                    onChange={(e) =>
                      props.onSetSystem({ ...props.system, maintenanceMessage: e.target.value })
                    }
                    className={inputCls}
                  />
                )}

                <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadBackup}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Exporter sauvegarde JSON
                  </button>

                  <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#113B2B] dark:border-[#D4A537] text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Restaurer depuis JSON
                    <input
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={(e) => handleUploadBackup(e.target.files?.[0])}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      props.onResetFactory();
                      notify('Édifice réinitialisé aux valeurs initiales.');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-red-600 text-red-700 dark:text-red-400 text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Réinitialiser l’édifice
                  </button>
                </div>

                {/* Sauvegardes chiffrées AES-256-GCM côté serveur (§4.6) */}
                <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#113B2B] dark:text-[#D4A537]">
                        Sauvegardes automatiques chiffrées (AES-256-GCM · {serverBackups.length})
                      </div>
                      <div className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                        Chiffrement serveur de l’édifice, catalogue, Mweputite et comptes membres avec
                        test de restauration SHA-256.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadServerBackups()}
                      className="px-3 py-1.5 rounded-lg border border-[#D4A537]/50 text-xs font-semibold cursor-pointer"
                    >
                      Actualiser
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={backupNote}
                      onChange={(e) => setBackupNote(e.target.value)}
                      placeholder="Libellé de sauvegarde chiffrée (facultatif)..."
                      className={`${inputCls} flex-1`}
                    />
                    <button
                      type="button"
                      disabled={backupBusy}
                      onClick={async () => {
                        setBackupBusy(true);
                        try {
                          const headers = {
                            'Content-Type': 'application/json',
                            ...(await buildAdminAuthHeaders()),
                          };
                          const res = await safeFetchJson<{ backup?: EncryptedBackupSummary; error?: string }>(
                            '/api/admin/backups/create',
                            {
                              method: 'POST',
                              headers,
                              body: JSON.stringify({ note: backupNote.trim() || undefined }),
                            },
                            0
                          );
                          if (res.ok) {
                            setBackupNote('');
                            await loadServerBackups();
                            notify('Sauvegarde chiffrée AES-256-GCM créée.');
                          } else {
                            handleUnauthorizedAdminResponse(res.status);
                            notify(res.errorMessage || res.data?.error || 'Erreur création sauvegarde.');
                          }
                        } finally {
                          setBackupBusy(false);
                        }
                      }}
                      className="h-9 px-4 rounded-lg bg-[#113B2B] text-white text-xs font-bold cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      Créer une sauvegarde chiffrée
                    </button>
                  </div>

                  {serverBackups.length > 0 && (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {serverBackups.map((bk) => (
                        <div
                          key={bk.id}
                          className="rounded-lg border border-[#D4A537]/35 bg-[#FAF9F4] dark:bg-[#1A2B23] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-mono font-bold text-[#113B2B] dark:text-[#D4A537]">
                              {bk.id} · AES-256-GCM · {Math.max(1, Math.round(bk.sizeBytes / 1024))} Ko
                            </div>
                            <div className="text-[#4F5B53] dark:text-[#B4BEB7]">
                              {new Date(bk.createdAt).toLocaleString('fr-FR')} · {bk.note || 'Sauvegarde complète'} ·{' '}
                              {bk.lastVerifiedAt
                                ? `${bk.verifiedOk ? 'Intégrité vérifiée' : 'Échec vérification'} le ${new Date(bk.lastVerifiedAt).toLocaleString('fr-FR')}`
                                : 'Non testée'}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={backupBusy}
                              onClick={async () => {
                                setBackupBusy(true);
                                try {
                                  const headers = await buildAdminAuthHeaders();
                                  const res = await safeFetchJson<{ error?: string }>(
                                    `/api/admin/backups/verify/${encodeURIComponent(bk.id)}`,
                                    { method: 'POST', headers },
                                    0
                                  );
                                  if (res.ok) {
                                    await loadServerBackups();
                                    notify(`Test de restauration réussi (${bk.id}).`);
                                  } else {
                                    notify(res.errorMessage || res.data?.error || 'Échec test intégrité.');
                                  }
                                } finally {
                                  setBackupBusy(false);
                                }
                              }}
                              className="px-3 py-1 rounded-lg border border-[#113B2B] dark:border-[#D4A537] font-semibold cursor-pointer"
                            >
                              Tester l’intégrité
                            </button>
                            <button
                              type="button"
                              disabled={backupBusy}
                              onClick={async () => {
                                setBackupBusy(true);
                                try {
                                  const headers = await buildAdminAuthHeaders();
                                  const res = await safeFetchJson<{ error?: string }>(
                                    `/api/admin/backups/restore/${encodeURIComponent(bk.id)}`,
                                    { method: 'POST', headers },
                                    0
                                  );
                                  if (res.ok) {
                                    await Promise.all([
                                      props.onReloadPublicConfig(),
                                      props.onRefreshServerCatalog(),
                                      props.onRefreshVvipPromax(),
                                      loadServerBackups(),
                                    ]);
                                    notify(`Sauvegarde ${bk.id} restaurée intégralement.`);
                                  } else {
                                    notify(res.errorMessage || res.data?.error || 'Échec restauration.');
                                  }
                                } finally {
                                  setBackupBusy(false);
                                }
                              }}
                              className="px-3 py-1 rounded-lg bg-[#D4A537] text-[#17231D] font-bold cursor-pointer"
                            >
                              Restaurer
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Réponse à incident & Sécurité des sessions Admin 2FA (§7) */}
                <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-red-700 dark:text-red-400">
                    <KeyRound className="w-4 h-4" />
                    <span>Réponse à incident · Renouvellement des secrets &amp; sessions</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="password"
                      value={rotatePasscodeInput}
                      onChange={(e) => setRotatePasscodeInput(e.target.value)}
                      placeholder="Nouveau mot de passe (min. 6 car.)"
                      className={inputCls}
                    />
                    <input
                      type="password"
                      value={rotatePinInput}
                      onChange={(e) => setRotatePinInput(e.target.value)}
                      placeholder="Nouveau Code PIN 2FA (min. 6 car.)"
                      className={inputCls}
                    />
                    <button
                      type="button"
                      disabled={securityActionBusy}
                      onClick={async () => {
                        if (rotatePasscodeInput.trim().length < 6 || rotatePinInput.trim().length < 6) {
                          notify('Mot de passe (6+ car.) et Code PIN 2FA (6+ car.) requis.');
                          return;
                        }
                        setSecurityActionBusy(true);
                        try {
                          const headers = {
                            'Content-Type': 'application/json',
                            ...(await buildAdminAuthHeaders()),
                          };
                          const res = await safeFetchJson<{ sessionToken?: string; error?: string }>(
                            '/api/admin/auth/rotate-credentials',
                            {
                              method: 'POST',
                              headers,
                              body: JSON.stringify({
                                newPasscode: rotatePasscodeInput.trim(),
                                newPin: rotatePinInput.trim(),
                              }),
                            },
                            0
                          );
                          if (res.ok && res.data?.sessionToken) {
                            props.onSetAdminSessionToken(res.data.sessionToken);
                            setRotatePasscodeInput('');
                            setRotatePinInput('');
                            notify('Mot de passe + PIN 2FA renouvelés et anciennes sessions révoquées.');
                          } else {
                            notify(res.errorMessage || res.data?.error || 'Échec rotation.');
                          }
                        } finally {
                          setSecurityActionBusy(false);
                        }
                      }}
                      className="h-9 px-4 rounded-lg bg-[#113B2B] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      Renouveler mot de passe + 2FA
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={securityActionBusy}
                    onClick={async () => {
                      setSecurityActionBusy(true);
                      try {
                        const headers = await buildAdminAuthHeaders();
                        const res = await safeFetchJson<{ sessionToken?: string; error?: string }>(
                          '/api/admin/auth/revoke-all',
                          { method: 'POST', headers },
                          0
                        );
                        if (res.ok && res.data?.sessionToken) {
                          props.onSetAdminSessionToken(res.data.sessionToken);
                          notify('Toutes les autres sessions Admin et Membres ont été déconnectées à distance.');
                        } else {
                          notify(res.errorMessage || res.data?.error || 'Erreur révocation.');
                        }
                      } finally {
                        setSecurityActionBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-600 text-red-700 dark:text-red-400 text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Déconnecter toutes les sessions à distance
                  </button>
                </div>

                {/* Configuration Firebase & Cloudflare active de Himara Boutique */}
                <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="text-sm font-bold text-[#113B2B] dark:text-[#D4A537]">
                        Projets connectés : {FIREBASE_PROJECT_NAME} &amp; {CLOUDFLARE_PROJECT_NAME}
                      </div>
                      <div className="text-xs text-[#4F5B53] dark:text-[#B4BEB7] font-mono">
                        Firebase : {FIREBASE_PROJECT_NAME} (ID :{' '}
                        {firebaseConfig.projectId || 'Non configuré via serveur'}) · Auth :{' '}
                        {firebaseConfig.authDomain || 'Non configuré'}
                      </div>
                      <div className="text-xs text-[#4F5B53] dark:text-[#B4BEB7] font-mono">
                        Cloudflare : {CLOUDFLARE_PROJECT_NAME} · Build : npm run build · Dossier : dist
                      </div>
                      <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
                        Storage : {firebaseConfig.storageBucket || 'Non configuré'} · Session :{' '}
                        {props.firebaseUser?.email || 'Non connecté (connectez-vous via Mon compte)'}
                      </div>
                    </div>
                  </div>
                  {props.onSyncEdificeToFirebase && props.onLoadEdificeFromFirebase && (
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await props.onSyncEdificeToFirebase!();
                            notify('Édifice synchronisé vers Firestore (himara_edifice/main).');
                          } catch (err) {
                            notify(
                              `Firestore : ${err instanceof Error ? err.message : 'Vérifiez vos règles ou connexion.'}`
                            );
                          }
                        }}
                        className="px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                      >
                        Sauvegarder vers Firestore
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const found = await props.onLoadEdificeFromFirebase!();
                            notify(
                              found
                                ? 'Édifice restauré depuis Firestore.'
                                : 'Aucune sauvegarde trouvée dans Firestore pour le moment.'
                            );
                          } catch (err) {
                            notify(
                              `Firestore : ${err instanceof Error ? err.message : 'Lecture impossible.'}`
                            );
                          }
                        }}
                        className="px-4 py-2 rounded-full border border-[#113B2B] dark:border-[#D4A537] text-xs font-semibold cursor-pointer"
                      >
                        Charger depuis Firestore
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 14. JOURNAL D'AUDIT INFALSIFIABLE, ALERTES & SANCTIONS */}
          {activeTab === 'audit' && (
            <div className="space-y-6">
              {/* Immediate Security & 24/7 Comms Alerts (§4.4) */}
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#D4A537]" />
                    <h3 className="font-display text-lg font-bold text-[#17231D] dark:text-white">
                      Alertes immédiates &amp; Relais 24/7 ({serverAlerts.length})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadServerSanctions()}
                    className="px-3.5 py-1.5 rounded-lg border border-[#D4A537]/60 text-xs font-semibold cursor-pointer"
                  >
                    Actualiser tout
                  </button>
                </div>
                <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                  Chaque changement de configuration, connexion 2FA ou tentative refusée génère une
                  alerte vers himaragroup01@gmail.com.
                </p>
                {serverAlerts.length === 0 ? (
                  <p className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                    Aucune alerte récente enregistrée.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {serverAlerts.slice(0, 20).map((al) => (
                      <div
                        key={al.id}
                        className={`rounded-lg border p-3 text-xs space-y-0.5 ${
                          al.severity === 'critical'
                            ? 'border-red-400/60 bg-red-50/70 dark:bg-red-950/30'
                            : 'border-[#D4A537]/40 bg-[#FAF9F4] dark:bg-[#1A2B23]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#17231D] dark:text-white">
                            [{al.severity.toUpperCase()}] {al.subject}
                          </span>
                          <span className="font-mono text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
                            {new Date(al.timestamp).toLocaleString('fr-FR')} · {al.ip}
                          </span>
                        </div>
                        <p className="text-[#4F5B53] dark:text-[#DCE3DC]">{al.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Server Sanctions Section */}
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-5 space-y-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#17231D] dark:text-white">
                    Registre des sanctions automatiques IA &amp; Serveur ({serverSanctions.length})
                  </h3>
                  <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                    Infractions au Règlement intérieur et aux contrats des 4 branches détectées et
                    bloquées automatiquement sans exception.
                  </p>
                </div>

                {sanctionsLoading ? (
                  <p className="text-xs text-[#5B675F]">Chargement des sanctions serveur...</p>
                ) : serverSanctions.length === 0 ? (
                  <p className="text-xs text-[#113B2B] dark:text-[#D4A537] font-medium">
                    Aucune sanction serveur enregistrée pour le moment — toutes les opérations
                    vérifiées sont conformes.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {serverSanctions.map((san) => (
                      <div
                        key={san.id}
                        className="rounded-xl border border-red-400/50 bg-red-50/70 dark:bg-red-950/30 p-3.5 text-xs space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-bold text-red-800 dark:text-red-300">
                            {san.id} · {san.severity} · {san.category}
                          </span>
                          <span className="font-mono text-[#5B675F] dark:text-[#B4BEB7]">
                            {san.timestamp} · {san.source}
                          </span>
                        </div>
                        <p className="font-semibold text-[#17231D] dark:text-white">
                          Texte enfreint : {san.articleViolated}
                        </p>
                        <p className="text-[#4F5B53] dark:text-[#B4BEB7]">{san.reason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Tamper-proof SHA-256 Server Audit Log (§4.1) */}
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-bold">
                      Journal d’audit serveur infalsifiable ({serverAuditEntries.length || props.auditLogs.length})
                    </h2>
                    <div className="text-xs font-semibold mt-0.5 text-[#113B2B] dark:text-[#D4A537]">
                      Chaîne cryptographique SHA-256 :{' '}
                      {auditChainValid ? 'Intégrité vérifiée (inaltérée)' : 'Anomalie détectée'}
                    </div>
                  </div>
                  <input
                    type="search"
                    value={auditFilter}
                    onChange={(e) => setAuditFilter(e.target.value)}
                    placeholder="Filtrer le journal..."
                    className="h-9 px-3 rounded-lg border bg-white dark:bg-[#14221C] text-xs w-56"
                  />
                </div>
                <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                  {(serverAuditEntries.length > 0 ? serverAuditEntries : props.auditLogs)
                    .filter(
                      (entry) =>
                        !auditFilter.trim() ||
                        entry.action.toLowerCase().includes(auditFilter.toLowerCase()) ||
                        entry.module.toLowerCase().includes(auditFilter.toLowerCase()) ||
                        entry.details.toLowerCase().includes(auditFilter.toLowerCase())
                    )
                    .map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-xl border border-[#D4A537]/40 bg-[#FAF9F4] dark:bg-[#1A2B23] p-4 space-y-1 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#113B2B] dark:text-[#D4A537]">
                            [{entry.module}] {entry.action}
                          </span>
                          <span className="font-mono text-[#5B675F] dark:text-[#B4BEB7]">
                            {entry.timestamp} · {entry.actor} {entry.ip ? `· IP ${entry.ip}` : ''}
                          </span>
                        </div>
                        <p className="text-[#4F5B53] dark:text-[#B4BEB7]">{entry.details}</p>
                        {entry.entryHash && (
                          <div className="font-mono text-[10px] text-[#5B675F] dark:text-[#B4BEB7] truncate">
                            SHA-256 : {entry.entryHash}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
