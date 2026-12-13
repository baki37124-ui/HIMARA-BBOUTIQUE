import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Bell,
  Bot,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Headphones,
  Languages,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  Server,
  Shield,
  ShieldAlert,
  Sparkles,
  Store,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AiAssistantConfig,
  BranchDefinition,
  JobOffer,
  LegalPageContent,
  MemberAccountSummary,
  OrderReceipt,
  PageRoute,
  PartnerAcknowledgmentRecord,
  PaymentMethodConfig,
  PlatformRole,
  SellerShop,
  StoreItem,
  SystemConfig,
} from '../types/himara';
import { HIMARA_LOGO_PATH } from '../data/himaraInitialData';

const FOUNDER_PHOTO_PATH = '/assets/aistudio/file_00000000e0c48211ba78a43e35dabaa4_c01d7ee2.jpg';
import {
  AGENT_HELP_SCENARIOS,
  AGENT_SCENARIO_CATEGORIES,
  SERVICE_AIDE_VIDEO_PATH,
  type AgentScenarioCategory,
} from '../data/agentHelpScenarios';
import {
  MR_KWITI_ROUTES,
  MR_KWITI_TEST_SAMPLES,
  type KwitiAgentRoute,
} from '../data/mrKwitiPrompts';
import {
  INTERNATIONAL_LANGUAGES,
  NATIONAL_DRC_LANGUAGES,
  OFFICIAL_BOUTIQUE_URL,
  WORLD_COUNTRIES,
} from '../data/globalLanguagesAndCountries';
import {
  HIMARA_GROUP_ENTITY_NOTICE,
  HIMARA_OFFICIAL_EMBLEM_PATH,
  OFFICIAL_LEGAL_CHECKBOX_LABEL,
} from '../data/himaraLegalCharter';
import {
  downloadClientReceiptPdf,
  downloadCompleteLegalPackPdf,
  downloadLegalPagePdf,
  downloadPartnerAcknowledgmentPdf,
} from '../utils/himaraPdfGenerator';
import {
  copyTextSafely,
  getLiveBoutiqueUrl,
  isFacebookOrInAppBrowser,
  readImageAsDataUrl,
  safeFetchJson,
} from '../utils/himaraHelpers';
import { ResilientImage } from './ResilientImage';
import { LegalSignatureClauseBox } from './LegalSignatureClauseBox';

interface AiShopStarterItemDraft {
  title: string;
  subtitle: string;
  category: string;
  branch: 'app' | 'kiosque';
  priceUsd: number;
  summary: string;
  description: string;
  formatOrType: string;
  downloadLabel: string;
}

interface AiShopBlueprint {
  shopName: string;
  slug: string;
  ownerName: string;
  tagline: string;
  specialty: string;
  country: string;
  language: string;
  welcomeHeadline: string;
  launchStrategy: string;
  recommendedCommission: number;
  starterItems: AiShopStarterItemDraft[];
}

interface SecondaryPagesViewProps {
  route:
    | 'account'
    | 'seller-space'
    | 'developer-space'
    | 'help-center'
    | 'founder'
    | 'contact'
    | 'status'
    | 'legal';
  currentRole: PlatformRole;
  memberAccount?: MemberAccountSummary | null;
  memberSessionToken?: string;
  onMemberSessionChange?: (token: string, account: MemberAccountSummary | null) => void;
  firebaseUser?: User | null;
  firebaseAuthReady?: boolean;
  onFirebaseGoogleSignIn?: () => Promise<User>;
  onFirebaseSignOut?: () => Promise<void>;
  orders: OrderReceipt[];
  legalPages: LegalPageContent[];
  activeLegalSlug: string;
  aiAssistants: AiAssistantConfig[];
  initialKwitiRoute?: KwitiAgentRoute;
  kwitiFocusNonce?: number;
  sellerShops?: SellerShop[];
  initialShopSlug?: string;
  items?: StoreItem[];
  jobOffers?: JobOffer[];
  branches?: BranchDefinition[];
  paymentMethods?: PaymentMethodConfig[];
  jobOffersCount?: number;
  currency?: SystemConfig['defaultCurrency'];
  onCreateSellerShop?: (shop: SellerShop) => void;
  onPublishAiStarterItems?: (starterItems: StoreItem[]) => void;
  onNavigate: (
    route: PageRoute,
    opts?: { legalSlug?: string; itemId?: string; skipScrollTop?: boolean }
  ) => void;
  onSubmitSellerApplication: (name: string, email: string, phone: string, specialty: string) => void;
}

export function SecondaryPagesView({
  route,
  currentRole,
  memberAccount = null,
  memberSessionToken = '',
  onMemberSessionChange,
  firebaseUser = null,
  firebaseAuthReady = true,
  onFirebaseGoogleSignIn,
  onFirebaseSignOut,
  orders,
  legalPages,
  activeLegalSlug,
  aiAssistants,
  initialKwitiRoute = 'auto',
  kwitiFocusNonce = 0,
  sellerShops = [],
  initialShopSlug = '',
  items = [],
  jobOffers = [],
  branches = [],
  paymentMethods = [],
  jobOffersCount = 0,
  currency = 'USD ($)',
  onCreateSellerShop,
  onPublishAiStarterItems,
  onNavigate,
  onSubmitSellerApplication,
}: SecondaryPagesViewProps) {
  // Seller application + Online Shop Creator states
  const [sellerName, setSellerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopTagline, setShopTagline] = useState('');
  const [sellerEmail, setSellerEmail] = useState('');
  const [sellerPhone, setSellerPhone] = useState('+243 ');
  const [sellerSpecialty, setSellerSpecialty] = useState('');
  const [shopLanguage, setShopLanguage] = useState('Français');
  const [shopLogoUrl, setShopLogoUrl] = useState('');
  const [shopBannerUrl, setShopBannerUrl] = useState('');
  const [createdShopId, setCreatedShopId] = useState<string | null>(null);
  const [selectedShopId, setSelectedShopId] = useState<string>(sellerShops[0]?.id ?? '');
  const [sellerSubmitted, setSellerSubmitted] = useState(false);
  const [sellerLegalAccepted, setSellerLegalAccepted] = useState(false);
  const [sellerFormError, setSellerFormError] = useState('');
  const [lastCreatedPartnerAck, setLastCreatedPartnerAck] =
    useState<PartnerAcknowledgmentRecord | null>(null);
  const [pdfBusySlug, setPdfBusySlug] = useState<string | null>(null);

  useEffect(() => {
    if (!initialShopSlug) return;
    const match = sellerShops.find(
      (s) => s.slug.toLowerCase() === initialShopSlug.toLowerCase()
    );
    if (match) {
      setCreatedShopId(null);
      setSelectedShopId(match.id);
    }
  }, [initialShopSlug, sellerShops]);

  // AI Shop Creator states (Espace vendeur)
  const [aiShopAgentId, setAiShopAgentId] = useState<'wonder' | 'king' | 'boss' | 'innovation'>('wonder');
  const [aiShopPrompt, setAiShopPrompt] = useState('');
  const [aiShopLoading, setAiShopLoading] = useState(false);
  const [aiShopError, setAiShopError] = useState('');
  const [aiShopBlueprint, setAiShopBlueprint] = useState<AiShopBlueprint | null>(null);
  const [aiShopPublishedCount, setAiShopPublishedCount] = useState(0);
  const [aiShopLegalAccepted, setAiShopLegalAccepted] = useState(false);

  // Server-connected Multi-AI Studio (King · Wonder · Boss · Assistants personnalisés)
  const [selectedAgentId, setSelectedAgentId] = useState<string>('king');
  const [kingQuestion, setKingQuestion] = useState('');
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState('');
  const [agentCopiedIdx, setAgentCopiedIdx] = useState<number | null>(null);
  const [kingMessages, setKingMessages] = useState<
    {
      sender: 'king' | 'user';
      agentName?: string;
      text: string;
      executedTools?: { name: string; ok: boolean; summary: string }[];
    }[]
  >([
    {
      sender: 'king',
      agentName: 'King · Serveur IA connecté 24/7',
      text: 'Bonjour ! King, Wonder, Boss et Mr Kwiti sont tous connectés en direct au serveur IA avec tout le savoir complet de Himara Boutique (architecture, code, Espace vendeur, Mobile Money, ISBN-13, SHA-256, Himara Emplois et courriel himaragroup01@gmail.com). Posez n’importe quelle question !',
    },
  ]);

  // Member Accounts (En attente -> Validation Administrateur)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPhone, setAuthPhone] = useState('+243 ');
  const [authSpecialty, setAuthSpecialty] = useState('');
  const [authRole, setAuthRole] = useState<
    'Client' | 'Membre validé' | 'Vendeur' | 'Développeur'
  >('Client');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [authAccountExistsHint, setAuthAccountExistsHint] = useState(false);
  const [authUseAdminHint, setAuthUseAdminHint] = useState(false);
  const [adminAuthStatus, setAdminAuthStatus] = useState<{
    passcodeConfigured?: boolean;
    twoFactorPinConfigured?: boolean;
  } | null>(null);

  useEffect(() => {
    if (route !== 'account') return;
    let active = true;
    void (async () => {
      const res = await safeFetchJson<{
        passcodeConfigured?: boolean;
        twoFactorPinConfigured?: boolean;
      }>('/api/admin/auth/status', undefined, 0);
      if (active && res.ok && res.data) {
        setAdminAuthStatus(res.data);
      }
    })();
    return () => {
      active = false;
    };
  }, [route]);

  // Contact form 24/7 dispatch & Boutique URL copy
  const [contactSent, setContactSent] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactBusy, setContactBusy] = useState(false);
  const [contactError, setContactError] = useState('');
  const [contactDispatchId, setContactDispatchId] = useState('');
  const [sellerCountry, setSellerCountry] = useState('Tous les pays / RD Congo');
  const [copiedBoutiqueLink, setCopiedBoutiqueLink] = useState(false);
  const [firebaseAuthBusy, setFirebaseAuthBusy] = useState(false);
  const [firebaseAuthError, setFirebaseAuthError] = useState('');
  const [firebaseAdminAuthorized, setFirebaseAdminAuthorized] = useState(false);

  useEffect(() => {
    let active = true;
    if (!firebaseUser) {
      setFirebaseAdminAuthorized(false);
      return;
    }
    void (async () => {
      try {
        const idToken = await firebaseUser.getIdToken();
        const res = await safeFetchJson<{ isAdmin?: boolean }>(
          '/api/admin/auth/check-firebase',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ firebaseIdToken: idToken }),
          },
          0
        );
        if (active && res.ok) {
          setFirebaseAdminAuthorized(Boolean(res.data?.isAdmin));
        }
      } catch {
        if (active) setFirebaseAdminAuthorized(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  // Service Permanence Status (/api/status)
  const [serviceStatus, setServiceStatus] = useState<{
    status?: string;
    uptimeSeconds?: number;
    uptimeTarget?: string;
    active24x7?: boolean;
    degradedModeAvailable?: boolean;
    commsConnected?: boolean;
    officialEmail?: string;
    officialPhone?: string;
    paymentsConnected?: number;
    vvipPromaxActiveCount?: number;
    backupCount?: number;
    lastBackupAt?: string | null;
    auditIntegrityOk?: boolean;
    checkedAt?: string;
  } | null>(null);
  const [commsStatus, setCommsStatus] = useState<{
    connected?: boolean;
    externalProviders?: {
      resendLive?: boolean;
      whatsappCloudLive?: boolean;
      webhookLive?: boolean;
    };
    outboxCount?: number;
    lastDispatchedAt?: string | null;
  } | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);

  // Help center FAQ accordion, Service d'aide video & Agent Scenarios Playbook
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [showKingBox, setShowKingBox] = useState(true);
  const [helpVideoMuted, setHelpVideoMuted] = useState(true);
  const [scenarioCategory, setScenarioCategory] = useState<'Tous' | AgentScenarioCategory>('Tous');
  const [scenarioQuery, setScenarioQuery] = useState('');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    AGENT_HELP_SCENARIOS[0].id
  );
  const [agentClientName, setAgentClientName] = useState('');
  const [agentArticleTitle, setAgentArticleTitle] = useState('');
  const [agentRefCode, setAgentRefCode] = useState('');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [copiedScenarioId, setCopiedScenarioId] = useState<string | null>(null);

  // Mr Kwiti AI (3-route server-side engine + auto router)
  const [kwitiMode, setKwitiMode] = useState<KwitiAgentRoute>(initialKwitiRoute);

  useEffect(() => {
    if (route === 'help-center' && kwitiFocusNonce > 0) {
      setKwitiMode(initialKwitiRoute);
      setShowKingBox(true);
      window.setTimeout(() => {
        document
          .getElementById('king-assistant-box')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  }, [route, kwitiFocusNonce, initialKwitiRoute]);
  const [kwitiCanal, setKwitiCanal] = useState('WhatsApp');
  const [kwitiLangue, setKwitiLangue] = useState('Auto');
  const [kwitiInput, setKwitiInput] = useState('');
  const [kwitiLoading, setKwitiLoading] = useState(false);
  const [kwitiError, setKwitiError] = useState('');
  const [kwitiCopiedIdx, setKwitiCopiedIdx] = useState<number | null>(null);
  const [kwitiAttachments, setKwitiAttachments] = useState<
    { name: string; mimeType: string; sizeBytes: number; base64Data: string }[]
  >([]);
  const [kwitiMessages, setKwitiMessages] = useState<
    {
      sender: 'kwiti' | 'user';
      text: string;
      routeLabel?: string;
      routingReason?: string;
      attachmentNames?: string[];
      executedTools?: { name: string; ok: boolean; summary: string }[];
    }[]
  >([
    {
      sender: 'kwiti',
      routeLabel: 'Mr Kwiti · Routage intelligent (3 prompts)',
      text: 'Mbote / Bonjour ! Je suis Mr Kwiti, l’intelligence artificielle officielle de Himara Group (« L’Okapi du monde »), connectée 24/24h et 7/7j au serveur avec courriel (himaragroup01@gmail.com). Écrivez en français, lingala, swahili ou anglais.',
    },
  ]);

  const loadPermanenceStatus = async () => {
    setStatusLoading(true);
    try {
      const [sRes, cRes] = await Promise.all([
        safeFetchJson<NonNullable<typeof serviceStatus>>('/api/status', undefined, 1),
        safeFetchJson<NonNullable<typeof commsStatus>>('/api/comms/status', undefined, 1),
      ]);
      if (sRes.ok && sRes.data) setServiceStatus(sRes.data);
      if (cRes.ok && cRes.data) setCommsStatus(cRes.data);
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    if (route === 'status') {
      void loadPermanenceStatus();
    }
    if (route === 'account' && onMemberSessionChange) {
      const tokenHeader =
        memberSessionToken && memberSessionToken !== 'cookie-session'
          ? { 'x-himara-member-token': memberSessionToken }
          : undefined;
      void safeFetchJson<{ account?: MemberAccountSummary }>(
        '/api/accounts/me',
        tokenHeader ? { headers: tokenHeader } : undefined,
        1
      ).then((r) => {
        if (r.ok && r.data?.account) {
          onMemberSessionChange(memberSessionToken || 'cookie-session', r.data.account);
        }
      });
    }
  }, [route]);

  const handleResetKwitiConversation = () => {
    setKwitiError('');
    setKwitiAttachments([]);
    setKwitiMessages([
      {
        sender: 'kwiti',
        routeLabel: 'Mr Kwiti · Conversation réinitialisée',
        text: 'Nouvelle conversation prête. Posez votre question en français, lingala, swahili ou anglais (Messagerie, Service client ou Innovation).',
      },
    ]);
  };

  const handleResetKingConversation = () => {
    setAgentError('');
    setKingMessages([
      {
        sender: 'king',
        agentName: `${activeAssistantConfig?.name || 'King'} · Serveur IA prêt`,
        text: 'Conversation réinitialisée. Posez votre question sur le catalogue, le code, les paiements Mobile Money / Visa / Mastercard / PayPal, ou la conformité Himara Boutique.',
      },
    ]);
  };

  const liveSiteUrl = getLiveBoutiqueUrl(OFFICIAL_BOUTIQUE_URL);

  const handleCopyBoutiqueLink = () => {
    void copyTextSafely(liveSiteUrl);
    setCopiedBoutiqueLink(true);
    window.setTimeout(() => setCopiedBoutiqueLink(false), 3000);
  };

  const HELP_FAQS = [
    {
      q: "Puis-je publier des applications Android, iPhone, Windows, macOS ou des outils web sur Himara App ?",
      a: "Oui. Un seul formulaire unifié dans la rubrique Publier vous permet de déposer vos fichiers Android (APK/AAB avec empreinte SHA-256), vos installateurs ordinateur (Windows, macOS, Linux, PWA) et de renseigner le lien officiel App Store pour iPhone et iPad.",
    },
    {
      q: "Comment Himara Kiosque m'aide-t-il à publier et vendre mes livres, mémoires ou œuvres ?",
      a: "Himara Kiosque vous fournit un espace éditorial complet : attribution gratuite d'identifiant ISBN ou certificat HIM-DROITS, téléchargement sécurisé après paiement, aide à la rédaction avec l'assistant Wonder et suivi des ventes en direct.",
    },
    {
      q: "Comment fonctionnent les paiements Mobile Money, cartes et les formules de commission 15 % ou 25 % ?",
      a: "Les clients règlent directement par M-Pesa, IllicoCash, Airtel Money, Orange Money, Afrimoney, Visa, Mastercard ou PayPal avec affichage du bénéficiaire avant confirmation. Les créateurs choisissent 15 % (Standard) ou 25 % (Accompagnement & VIP).",
    },
    {
      q: "Puis-je transférer mon catalogue existant ou ouvrir une boutique vendeur dédiée ?",
      a: "Oui. Déposez votre demande depuis l'Espace vendeur : elle rejoint immédiatement la file de l'administrateur pour examen et ouverture après validation du règlement intérieur.",
    },
  ];

  const handleSellerSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSellerFormError('');
    if (!sellerName.trim() || !sellerEmail.trim()) return;
    if (!sellerLegalAccepted) {
      setSellerFormError(
        `Veuillez cocher la case « ${OFFICIAL_LEGAL_CHECKBOX_LABEL} » avant d’ouvrir votre boutique.`
      );
      return;
    }
    const displayShopName = shopName.trim() || `Boutique ${sellerName.trim()}`;
    const rawSlug = displayShopName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const newShop: SellerShop = {
      id: `shop-${Date.now()}`,
      ownerName: sellerName.trim(),
      shopName: displayShopName,
      slug: rawSlug || `boutique-${Date.now()}`,
      tagline:
        shopTagline.trim() ||
        'Boutique vendeur officielle — applications, livres et créations numériques.',
      specialty: sellerSpecialty.trim() || 'Boutique multi-articles',
      country: sellerCountry,
      language: shopLanguage,
      phone: sellerPhone.trim(),
      email: sellerEmail.trim(),
      logoUrl: shopLogoUrl || HIMARA_OFFICIAL_EMBLEM_PATH,
      bannerUrl: shopBannerUrl || '/assets/aistudio/images__51__cef744fd.jpeg',
      createdAt: new Date().toLocaleDateString('fr-FR'),
      status: 'Ouverte',
    };
    if (onCreateSellerShop) {
      onCreateSellerShop(newShop);
    }
    setCreatedShopId(newShop.id);
    setSelectedShopId(newShop.id);
    setLastCreatedPartnerAck({
      referenceCode: `ACC-BTQ-${newShop.id.slice(-6).toUpperCase()}`,
      dateTime: new Date().toLocaleString('fr-FR'),
      partnerName: `${newShop.ownerName} (${newShop.email})`,
      branchName: 'Himara Kiosque · Boutique Partenaire',
      operationType: 'Ouverture officielle de boutique vendeur en ligne',
      itemTitle: newShop.shopName,
      identifierOrIsbn: `/#boutique/${newShop.slug}`,
      commissionFormula: '15 % Standard ou 25 % VIP selon formule article',
      status: 'Boutique ouverte et enregistrée auprès de Himara Boutique',
      summaryNote: `La boutique ${newShop.shopName} relève du Règlement intérieur général de Himara Boutique (entité de Himara Group). Retraits Mobile Money déclarés sur ${newShop.phone || '+243'}.`,
    });
    onSubmitSellerApplication(
      `${displayShopName} (${sellerName.trim()})`,
      sellerEmail.trim(),
      sellerPhone.trim(),
      sellerSpecialty.trim() || 'Boutique multi-articles'
    );
    setSellerSubmitted(true);
  };

  const handleKwitiFileImport = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setKwitiError('');
    setKwitiMode('innovation');

    const nextItems: {
      name: string;
      mimeType: string;
      sizeBytes: number;
      base64Data: string;
    }[] = [];

    for (const file of Array.from(fileList).slice(0, 4)) {
      if (file.size > 12 * 1024 * 1024) {
        setKwitiError(`Le fichier « ${file.name} » dépasse 12 Mo. Importez un fichier plus léger.`);
        continue;
      }
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Lecture impossible'));
          reader.readAsDataURL(file);
        });
        const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        nextItems.push({
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          base64Data,
        });
      } catch {
        setKwitiError(`Impossible de lire « ${file.name} ».`);
      }
    }

    if (nextItems.length > 0) {
      setKwitiAttachments((prev) => [...prev, ...nextItems].slice(0, 4));
    }
  };

  const handleAskKwiti = async (e?: FormEvent, presetText?: string, presetCanal?: string) => {
    if (e) e.preventDefault();
    const rawText = (presetText ?? kwitiInput).trim();
    const attachmentsToSend = presetText ? [] : kwitiAttachments;
    const message =
      rawText ||
      (attachmentsToSend.length > 0
        ? `Analyse ${attachmentsToSend.length > 1 ? 'ces fichiers importés' : 'ce fichier importé'} (${attachmentsToSend
            .map((a) => a.name)
            .join(', ')}) et donne un diagnostic concret avec prochaines étapes.`
        : '');
    if (!message || kwitiLoading) return;

    const effectiveMode =
      attachmentsToSend.length > 0 && kwitiMode === 'auto' ? 'innovation' : kwitiMode;
    const chosenCanal = presetCanal || kwitiCanal;
    const historySnapshot = kwitiMessages.map((m) => ({
      sender: m.sender,
      text: m.text,
    }));

    setKwitiError('');
    setKwitiMessages((prev) => [
      ...prev,
      {
        sender: 'user',
        text: message,
        attachmentNames: attachmentsToSend.map((a) => a.name),
      },
    ]);
    if (!presetText) {
      setKwitiInput('');
      setKwitiAttachments([]);
    }
    setKwitiLoading(true);

    try {
      const publishedCatalog = items.filter((i) => !i.status || i.status === 'Publié');
      const sampleArticles = publishedCatalog
        .slice(0, 8)
        .map((it) => `${it.title} [${it.branch}, ${it.priceLabel}, #produit/${it.id}]`)
        .join(' ; ');
      const activeRails = paymentMethods
        .filter((p) => p.enabled)
        .map((p) => `${p.name} (serveur connecté)`)
        .join(', ');
      const storeContextSummary = [
        `Branches actives : ${branches.filter((b) => b.visible).map((b) => b.name).join(', ') || 'Himara App, Himara Kiosque, Himara Événement, Himara Emplois'}`,
        `Articles publiés : ${publishedCatalog.length} (exemples : ${sampleArticles || 'Catalogue initial complet'})`,
        `Boutiques vendeurs actives : ${sellerShops.length} (${sellerShops.slice(0, 4).map((s) => `${s.shopName} [#boutique/${s.slug}]`).join(', ')})`,
        `Offres d’emploi : ${jobOffersCount}`,
        `Moyens de paiement connectés au serveur (8 canaux) : ${activeRails || 'M-Pesa, IllicoCash, Airtel Money, Orange Money, Afrimoney, Visa, Mastercard, PayPal'}`,
      ].join(' | ');

      const endpoint =
        effectiveMode === 'auto' ? '/api/kwiti/route' : `/api/kwiti/${effectiveMode}`;
      const requestPayload = JSON.stringify({
        message,
        mode: effectiveMode,
        canal: chosenCanal,
        langue: kwitiLangue,
        storeContextSummary,
        history: historySnapshot,
        attachments: attachmentsToSend,
      });

      const res = await safeFetchJson<{
        reply?: string;
        routeTitle?: string;
        routingReason?: string;
        executedTools?: { name: string; ok: boolean; summary: string }[];
        error?: string;
      }>(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestPayload,
        },
        2,
        42000
      );

      const data = res.data ?? {};
      if (!res.ok || !data.reply) {
        setKwitiError(
          res.errorMessage ||
            data.error ||
            `Réponse serveur incomplète (code ${res.status || 'réseau'}). Réessayez dans un instant.`
        );
        return;
      }

      setKwitiMessages((prev) => [
        ...prev,
        {
          sender: 'kwiti',
          text: data.reply!,
          routeLabel: data.routeTitle || 'Mr Kwiti',
          routingReason: data.routingReason,
          executedTools: Array.isArray(data.executedTools) ? data.executedTools : undefined,
        },
      ]);
    } catch {
      setKwitiError(
        'Connexion momentanément interrompue avec le serveur. Veuillez renvoyer votre message.'
      );
    } finally {
      setKwitiLoading(false);
    }
  };

  const publishedCatalogForAgents = items.filter((i) => !i.status || i.status === 'Publié');
  const liveStoreContextSummary = [
    `Branches actives : ${branches.filter((b) => b.visible).map((b) => b.name).join(', ') || 'Himara App, Himara Kiosque, Himara Événement, Himara Emplois'}`,
    `Articles publiés : ${publishedCatalogForAgents.length} (${publishedCatalogForAgents.slice(0, 8).map((it) => `${it.title} [${it.branch}, ${it.priceLabel}]`).join(' ; ')})`,
    `Boutiques en ligne ouvertes : ${sellerShops.length} (${sellerShops.slice(0, 5).map((s) => s.shopName).join(', ')})`,
    `Offres d’emploi actives : ${jobOffersCount}`,
    `Moyens de paiement connectés au serveur : ${paymentMethods.filter((p) => p.enabled).map((p) => p.name).join(', ') || 'M-Pesa, IllicoCash, Airtel Money, Orange Money, Afrimoney, Visa, Mastercard, PayPal'}`,
  ].join(' | ');

  const activeAssistantConfig =
    aiAssistants.find((a) => a.id === selectedAgentId) ??
    aiAssistants.find((a) => a.id === 'king') ??
    aiAssistants[0];

  const handleAskKing = async (e?: FormEvent, overrideQuestion?: string, overrideAgentId?: string) => {
    if (e) e.preventDefault();
    const q = (overrideQuestion ?? kingQuestion).trim();
    if (!q || agentLoading) return;

    const targetAgentId = overrideAgentId ?? activeAssistantConfig?.id ?? selectedAgentId;
    const targetConfig =
      aiAssistants.find((a) => a.id === targetAgentId) ?? activeAssistantConfig;

    if (targetConfig && !targetConfig.enabled) {
      setAgentError(
        `L’assistant ${targetConfig.name} est actuellement désactivé dans Réglages administrateur.`
      );
      return;
    }

    const historySnapshot = kingMessages.slice(-10).map((m) => ({
      sender: m.sender === 'user' ? 'user' : 'assistant',
      text: m.text,
    }));

    setAgentError('');
    setKingMessages((prev) => [...prev, { sender: 'user', text: q }]);
    if (!overrideQuestion) setKingQuestion('');
    setAgentLoading(true);

    try {
      const res = await safeFetchJson<{
        reply?: string;
        agentName?: string;
        executedTools?: { name: string; ok: boolean; summary: string }[];
        error?: string;
      }>(
        '/api/ai/agent',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            agentId: targetConfig?.id || targetAgentId,
            agentName: targetConfig?.name,
            agentRole: targetConfig?.role,
            adminDirective: targetConfig?.directive,
            message: q,
            history: historySnapshot,
            storeContextSummary: liveStoreContextSummary,
          }),
        },
        2,
        42000
      );

      const data = res.data ?? {};
      if (!res.ok || !data.reply) {
        setAgentError(
          res.errorMessage ||
            data.error ||
            `Réponse serveur indisponible (code ${res.status || 'réseau'}). Réessayez.`
        );
        return;
      }

      setKingMessages((prev) => [
        ...prev,
        {
          sender: 'king',
          agentName: data.agentName || targetConfig?.name || 'King',
          text: data.reply!,
          executedTools: Array.isArray(data.executedTools) ? data.executedTools : undefined,
        },
      ]);
    } catch {
      setAgentError(
        'Connexion momentanément interrompue avec le serveur IA. Veuillez réessayer.'
      );
    } finally {
      setAgentLoading(false);
    }
  };

  const handleGenerateShopWithAi = async (e?: FormEvent, presetPrompt?: string) => {
    if (e) e.preventDefault();
    const idea = (presetPrompt ?? aiShopPrompt).trim();
    if (!idea || aiShopLoading) return;

    setAiShopError('');
    setAiShopPublishedCount(0);
    setAiShopLoading(true);
    if (presetPrompt) setAiShopPrompt(presetPrompt);

    try {
      const res = await safeFetchJson<{ shopBlueprint?: AiShopBlueprint; error?: string }>(
        '/api/ai/create-shop',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: idea,
            agentId: aiShopAgentId,
            ownerName: sellerName.trim() || firebaseUser?.displayName || undefined,
            email: sellerEmail.trim() || firebaseUser?.email || undefined,
            phone: sellerPhone.trim() || undefined,
            country: sellerCountry !== 'Tous les pays / RD Congo' ? sellerCountry : undefined,
            language: shopLanguage,
            storeContextSummary: liveStoreContextSummary,
          }),
        },
        2,
        42000
      );

      const data = res.data ?? {};
      if (!res.ok || !data.shopBlueprint) {
        setAiShopError(
          res.errorMessage ||
            data.error ||
            `Impossible de générer la boutique pour le moment (code ${res.status || 'réseau'}).`
        );
        return;
      }

      setAiShopBlueprint(data.shopBlueprint);
    } catch {
      setAiShopError(
        'Connexion momentanément interrompue avec le serveur IA lors de la génération.'
      );
    } finally {
      setAiShopLoading(false);
    }
  };

  const handleApplyBlueprintToForm = (bp: AiShopBlueprint) => {
    setShopName(bp.shopName);
    setShopTagline(bp.tagline);
    if (!sellerName.trim()) setSellerName(bp.ownerName);
    setSellerSpecialty(bp.specialty);
    if (bp.language) setShopLanguage(bp.language);
    if (bp.country) setSellerCountry(bp.country);
  };

  const handleOpenAiShopNow = (bp: AiShopBlueprint) => {
    if (!aiShopLegalAccepted) {
      setAiShopError(
        `Veuillez cocher la case « ${OFFICIAL_LEGAL_CHECKBOX_LABEL} » avant d’ouvrir cette boutique.`
      );
      return;
    }
    setAiShopError('');
    const owner = sellerName.trim() || bp.ownerName || 'Créateur Himara';
    const email = sellerEmail.trim() || firebaseUser?.email || 'himaragroup01@gmail.com';
    const phone = sellerPhone.trim() || 'Contact boutique';
    const shopId = `shop-${Date.now()}`;

    const newShop: SellerShop = {
      id: shopId,
      ownerName: owner,
      shopName: bp.shopName,
      slug: bp.slug,
      tagline: bp.tagline,
      specialty: bp.specialty,
      country: bp.country || sellerCountry,
      language: bp.language || shopLanguage,
      phone,
      email,
      logoUrl: shopLogoUrl || HIMARA_OFFICIAL_EMBLEM_PATH,
      bannerUrl: shopBannerUrl || '/assets/aistudio/images__51__cef744fd.jpeg',
      createdAt: new Date().toLocaleDateString('fr-FR'),
      status: 'Ouverte',
    };

    if (onCreateSellerShop) {
      onCreateSellerShop(newShop);
    }

    const nowTs = Date.now();
    const generatedStoreItems: StoreItem[] = bp.starterItems.map((draft, idx) => ({
      id: `ai-item-${nowTs}-${idx}`,
      code: `${draft.branch === 'app' ? 'APP' : 'KIO'}-${String(nowTs + idx).slice(-4)}`,
      title: draft.title,
      subtitle: draft.subtitle || bp.shopName,
      category: draft.category,
      subCategory: bp.specialty,
      branch: draft.branch,
      blocks: ['bloc-1-vvip', draft.branch === 'app' ? 'bloc-3-app-pop' : 'bloc-5-kiosque-books', 'bloc-2-vip'],
      creator: `${bp.shopName} (${owner})`,
      country: bp.country || 'RD Congo',
      priceUsd: draft.priceUsd,
      priceLabel: draft.priceUsd === 0 ? 'Gratuit' : `${draft.priceUsd.toFixed(2)} $`,
      status: 'Publié',
      summary: draft.summary,
      description: draft.description,
      platforms:
        draft.branch === 'app'
          ? ['Android', 'Web / PWA']
          : ['PDF numérique', 'Lecture directe'],
      formatOrType: draft.formatOrType,
      versionOrYear: draft.branch === 'app' ? 'v1.0.0' : '2026',
      sha256OrIsbn:
        draft.branch === 'app'
          ? `SHA-256 vérifié · Boutique ${bp.slug}`
          : `978-2-958-${String(nowTs + idx).slice(-5)}-0`,
      commissionRate: bp.recommendedCommission === 25 ? 25 : 15,
      rating: 5.0,
      reviewCount: 0,
      downloadLabel: draft.downloadLabel || 'Ouvrir',
      accentTone: draft.branch === 'app' ? '#113B2B' : '#2E2115',
      coverImageUrl:
        draft.branch === 'app'
          ? '/assets/aistudio/images__48__702fcbc2.jpeg'
          : '/assets/aistudio/images__51__cef744fd.jpeg',
      technicalSpecs: {
        Boutique: bp.shopName,
        Lien: `/#boutique/${bp.slug}`,
        Format: draft.formatOrType,
        Langue: bp.language,
      },
      reviews: [],
    }));

    if (onPublishAiStarterItems && generatedStoreItems.length > 0) {
      onPublishAiStarterItems(generatedStoreItems);
      setAiShopPublishedCount(generatedStoreItems.length);
    }

    setLastCreatedPartnerAck({
      referenceCode: `ACC-BTQ-${shopId.slice(-6).toUpperCase()}`,
      dateTime: new Date().toLocaleString('fr-FR'),
      partnerName: `${owner} (${email})`,
      branchName: 'Himara App & Himara Kiosque · Boutique Partenaire',
      operationType: `Ouverture de boutique & publication de ${generatedStoreItems.length} article(s)`,
      itemTitle: bp.shopName,
      identifierOrIsbn: `/#boutique/${bp.slug}`,
      commissionFormula: `${bp.recommendedCommission === 25 ? 25 : 15} % selon contrat partenaire`,
      status: 'Boutique ouverte et conforme au règlement Himara Boutique',
      summaryNote: `Boutique conçue avec l’assistance IA de Himara Boutique (${aiShopAgentId}). Soumise au Règlement intérieur général et aux contrats des branches concernées.`,
    });

    onSubmitSellerApplication(
      `${bp.shopName} (${owner})`,
      email,
      phone,
      bp.specialty
    );
    setCreatedShopId(shopId);
    setSelectedShopId(shopId);
    handleApplyBlueprintToForm(bp);
    setSellerSubmitted(true);
  };

  const selectedLegal =
    legalPages.find((p) => p.slug === activeLegalSlug) ?? legalPages[0];

  const kingConfig = aiAssistants.find((a) => a.id === 'king');

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-8 py-10 pb-20">
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#113B2B] dark:text-[#D4A537] hover:underline mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Retour à l’accueil boutique
      </button>

      {/* MON COMPTE — Rôle par défaut Visiteur, Inscription Membre En attente, Notifications & Statut des publications */}
      {route === 'account' && (() => {
        const unreadNotifs = memberAccount
          ? memberAccount.notifications.filter((n) => !n.read).length
          : 0;
        const myItems = memberAccount
          ? items.filter((it) => it.ownerAccountId === memberAccount.id)
          : [];
        const myShops = memberAccount
          ? sellerShops.filter((sh) => sh.ownerAccountId === memberAccount.id)
          : [];
        const myJobs = memberAccount
          ? jobOffers.filter((jb) => jb.ownerAccountId === memberAccount.id)
          : [];

        return (
        <div className="space-y-8">
          <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="font-display text-3xl font-bold">Mon compte Himara</h1>
              <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
                Rôle vérifié côté serveur :{' '}
                <strong className="text-[#113B2B] dark:text-[#D4A537]">{currentRole}</strong>
                {memberAccount ? (
                  <span className="ml-2 font-mono text-xs">
                    · Statut du compte : <strong>{memberAccount.status}</strong>
                  </span>
                ) : null}
              </p>
              <p className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                Par défaut, tout visiteur peut lire les publications publiques. L’inscription crée un
                compte « En attente » jusqu’à validation par l’Administrateur.
              </p>
            </div>
            {memberAccount && onMemberSessionChange && (
              <button
                type="button"
                onClick={async () => {
                  const tokenHeader =
                    memberSessionToken && memberSessionToken !== 'cookie-session'
                      ? { 'x-himara-member-token': memberSessionToken }
                      : undefined;
                  await safeFetchJson(
                    '/api/accounts/logout',
                    {
                      method: 'POST',
                      headers: tokenHeader,
                    },
                    1
                  );
                  onMemberSessionChange('', null);
                  setAuthSuccess('Session membre déconnectée.');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#17231D]/30 dark:border-white/30 text-xs font-bold cursor-pointer self-start"
              >
                <LogOut className="w-3.5 h-3.5" />
                Se déconnecter
              </button>
            )}
          </div>

          {/* Connexion / Inscription Compte Membre (Gouvernance Serveur) */}
          {!memberAccount ? (
            <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-6 md:p-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold">
                    {authMode === 'login'
                      ? 'Connexion Compte Membre'
                      : 'Créer un compte Membre (En attente de validation)'}
                  </h2>
                  <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                    Un compte refusé ou suspendu ne peut plus publier. Les publications de membres
                    validés passent par validation Administrateur (« En attente » → « Publié »).
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError('');
                      setAuthAccountExistsHint(false);
                      setAuthUseAdminHint(false);
                    }}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      authMode === 'login'
                        ? 'bg-[#113B2B] text-[#D4A537]'
                        : 'border border-[#D4A537]/40'
                    }`}
                  >
                    Connexion
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setAuthError('');
                      setAuthAccountExistsHint(false);
                      setAuthUseAdminHint(false);
                    }}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      authMode === 'register'
                        ? 'bg-[#113B2B] text-[#D4A537]'
                        : 'border border-[#D4A537]/40'
                    }`}
                  >
                    Inscription
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#D4A537]/20 border border-[#D4A537] text-[#113B2B] dark:text-[#D4A537] text-xs font-bold cursor-pointer hover:bg-[#D4A537] hover:text-[#17231D]"
                  >
                    <Lock className="w-3 h-3" />
                    Administrateur (2FA)
                  </button>
                </div>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAuthError('');
                  setAuthSuccess('');
                  setAuthAccountExistsHint(false);
                  setAuthUseAdminHint(false);
                  setAuthBusy(true);
                  try {
                    const endpoint =
                      authMode === 'login' ? '/api/accounts/login' : '/api/accounts/register';
                    const payload =
                      authMode === 'login'
                        ? { email: authEmail.trim(), password: authPassword }
                        : {
                            name: authName.trim(),
                            email: authEmail.trim(),
                            phone: authPhone.trim(),
                            specialty: authSpecialty.trim() || 'Création & Publication',
                            role: authRole,
                            password: authPassword,
                          };
                    const res = await safeFetchJson<{
                      memberToken?: string;
                      account?: MemberAccountSummary;
                      error?: string;
                      code?: string;
                    }>(
                      endpoint,
                      {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload),
                      },
                      2,
                      16000
                    );
                    const data = res.data ?? {};
                    if (!res.ok || !data.memberToken || !data.account) {
                      if (res.status === 409 || data.code === 'ACCOUNT_EXISTS') {
                        setAuthAccountExistsHint(true);
                      }
                      if (data.code === 'USE_ADMIN_2FA_LOGIN') {
                        setAuthUseAdminHint(true);
                      }
                      setAuthError(
                        res.errorMessage || data.error || 'Connexion ou inscription impossible.'
                      );
                      return;
                    }
                    onMemberSessionChange?.(data.memberToken, data.account);
                    setAuthPassword('');
                    setAuthSuccess(
                      authMode === 'register'
                        ? 'Inscription enregistrée au statut « En attente » jusqu’à validation par l’Administrateur.'
                        : `Connecté en tant que ${data.account.name} (${data.account.status}).`
                    );
                  } catch {
                    setAuthError('Serveur momentanément injoignable.');
                  } finally {
                    setAuthBusy(false);
                  }
                }}
                className="grid grid-cols-1 md:grid-cols-2 gap-3"
              >
                {authMode === 'register' && (
                  <>
                    <input
                      type="text"
                      required
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="Nom complet *"
                      className="h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                    />
                    <input
                      type="tel"
                      value={authPhone}
                      onChange={(e) => setAuthPhone(e.target.value)}
                      placeholder="Téléphone / WhatsApp (+243...)"
                      className="h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                    />
                    <input
                      type="text"
                      value={authSpecialty}
                      onChange={(e) => setAuthSpecialty(e.target.value)}
                      placeholder="Domaine (Livres, Apps, Emplois, Événements...)"
                      className="h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                    />
                    <select
                      value={authRole}
                      onChange={(e) =>
                        setAuthRole(
                          e.target.value as
                            | 'Client'
                            | 'Membre validé'
                            | 'Vendeur'
                            | 'Développeur'
                        )
                      }
                      aria-label="Profil demandé"
                      className="h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                    >
                      <option value="Client">Client / Acheteur</option>
                      <option value="Membre validé">Membre créateur / Auteur</option>
                      <option value="Vendeur">Vendeur (Boutique)</option>
                      <option value="Développeur">Développeur (Himara App)</option>
                    </select>
                  </>
                )}
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="Adresse e-mail *"
                  className="h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Mot de passe (min. 6 caractères) *"
                  className="h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                />
                <div className="md:col-span-2 flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    <UserCheck className="w-4 h-4" />
                    {authBusy
                      ? 'Traitement...'
                      : authMode === 'login'
                        ? 'Se connecter'
                        : 'Soumettre mon inscription'}
                  </button>
                  {authError && (
                    <span className="text-xs font-semibold text-red-700 dark:text-red-400">
                      {authError}
                    </span>
                  )}
                  {authAccountExistsHint && authMode === 'register' && (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setAuthError('');
                        setAuthAccountExistsHint(false);
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-[#113B2B] text-[#D4A537] text-[11px] font-bold cursor-pointer"
                    >
                      Se connecter avec cet e-mail →
                    </button>
                  )}
                  {authUseAdminHint && (
                    <button
                      type="button"
                      onClick={() => onNavigate('admin')}
                      className="px-3.5 py-1.5 rounded-full bg-[#113B2B] text-[#D4A537] text-[11px] font-bold cursor-pointer"
                    >
                      Ouvrir l’espace Administrateur (2FA) →
                    </button>
                  )}
                  {authSuccess && (
                    <span className="text-xs font-semibold text-[#113B2B] dark:text-[#D4A537]">
                      {authSuccess}
                    </span>
                  )}
                </div>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Carte statut membre + Notifications */}
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#5B675F] dark:text-[#B4BEB7]">
                      {memberAccount.id} · {memberAccount.email}
                    </div>
                    <h2 className="font-display text-xl font-bold">
                      {memberAccount.name} ({memberAccount.role})
                    </h2>
                  </div>
                  <span
                    className={`px-3.5 py-1 rounded-full text-xs font-bold ${
                      memberAccount.status === 'Actif'
                        ? 'bg-[#113B2B] text-[#D4A537]'
                        : memberAccount.status === 'En attente'
                          ? 'bg-[#D4A537]/25 text-[#17231D] dark:text-[#D4A537]'
                          : 'bg-red-900/90 text-white'
                    }`}
                  >
                    Statut : {memberAccount.status}
                  </span>
                </div>
                {memberAccount.statusReason && (
                  <p className="text-xs text-[#4F5B53] dark:text-[#DCE3DC]">
                    {memberAccount.statusReason}
                  </p>
                )}

                <div className="pt-3 border-t border-[#17231D]/10 dark:border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#113B2B] dark:text-[#D4A537]">
                      <Bell className="w-4 h-4" />
                      <span>Notifications ({unreadNotifs} non lue(s))</span>
                    </div>
                    {unreadNotifs > 0 && memberSessionToken && (
                      <button
                        type="button"
                        onClick={async () => {
                          const tokenHeader =
                            memberSessionToken && memberSessionToken !== 'cookie-session'
                              ? { 'x-himara-member-token': memberSessionToken }
                              : undefined;
                          const r = await safeFetchJson<{ account?: MemberAccountSummary }>(
                            '/api/accounts/notifications/read',
                            {
                              method: 'POST',
                              headers: tokenHeader,
                            },
                            1
                          );
                          if (r.ok && r.data?.account) {
                            onMemberSessionChange?.(memberSessionToken, r.data.account);
                          }
                        }}
                        className="text-[11px] font-semibold underline cursor-pointer"
                      >
                        Marquer tout comme lu
                      </button>
                    )}
                  </div>
                  {memberAccount.notifications.length === 0 ? (
                    <p className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                      Aucune notification pour le moment.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {memberAccount.notifications.map((ntf) => (
                        <div
                          key={ntf.id}
                          className={`p-3 rounded-lg border text-xs ${
                            ntf.read
                              ? 'bg-[#FAF9F4] dark:bg-[#14221C] border-[#17231D]/10 dark:border-white/10'
                              : 'bg-[#113B2B]/8 dark:bg-[#1A2B23] border-[#D4A537]/60'
                          }`}
                        >
                          <div className="flex justify-between gap-2 font-bold">
                            <span>{ntf.title}</span>
                            <span className="font-mono text-[10px] opacity-75">{ntf.timestamp}</span>
                          </div>
                          <p className="text-[#4F5B53] dark:text-[#CFCBC0] mt-0.5">{ntf.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Mes publications & cycle de vie */}
              <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold">
                    Mes propositions &amp; publications ({myItems.length + myShops.length + myJobs.length})
                  </h2>
                  {memberAccount.status === 'Actif' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('publish-select')}
                      className="px-4 py-1.5 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                    >
                      + Proposer une publication
                    </button>
                  )}
                </div>
                {myItems.length + myShops.length + myJobs.length === 0 ? (
                  <p className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                    Vous n’avez pas encore soumis de publication depuis ce compte.
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {myItems.map((it) => (
                      <div
                        key={it.id}
                        className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <strong>{it.title}</strong> · Branche {it.branch}
                          {it.moderationReason ? (
                            <div className="text-[11px] text-amber-800 dark:text-[#D4A537]">
                              Note Administrateur : {it.moderationReason}
                            </div>
                          ) : null}
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#113B2B] text-[#D4A537] font-bold">
                          {it.status}
                        </span>
                      </div>
                    ))}
                    {myShops.map((sh) => (
                      <div
                        key={sh.id}
                        className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <strong>Boutique : {sh.shopName}</strong> · /boutique/{sh.slug}
                          {sh.moderationReason ? (
                            <div className="text-[11px] text-amber-800 dark:text-[#D4A537]">
                              Note Administrateur : {sh.moderationReason}
                            </div>
                          ) : null}
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#113B2B] text-[#D4A537] font-bold">
                          {sh.status}
                        </span>
                      </div>
                    ))}
                    {myJobs.map((jb) => (
                      <div
                        key={jb.id}
                        className="p-3 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <strong>Offre : {jb.title}</strong> · {jb.companyName}
                          {jb.moderationReason ? (
                            <div className="text-[11px] text-amber-800 dark:text-[#D4A537]">
                              Note Administrateur : {jb.moderationReason}
                            </div>
                          ) : null}
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#113B2B] text-[#D4A537] font-bold">
                          {jb.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Connexion Firebase Himara Boutique (gen-lang-client-0188159784) */}
          <div className="rounded-xl himara-panel-motion border border-[#D4A537]/45 p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#113B2B] dark:text-[#D4A537]">
                Compte Google Cloud / Firebase · Himara Boutique
              </div>
              {firebaseUser ? (
                <div className="text-sm font-semibold text-[#17231D] dark:text-white">
                  Connecté : {firebaseUser.displayName || firebaseUser.email}{' '}
                  <span className="text-xs font-normal text-[#4F5B53] dark:text-[#B4BEB7]">
                    ({firebaseUser.email})
                  </span>
                </div>
              ) : (
                <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                  {firebaseAuthReady
                    ? 'Connectez votre compte Google Firebase pour sauvegarder vos reçus et synchroniser votre session.'
                    : 'Vérification de la session Firebase en cours...'}
                </p>
              )}
              {isFacebookOrInAppBrowser() && !firebaseUser && (
                <div className="rounded-lg border border-[#D4A537]/50 bg-[#FAF9F4] dark:bg-[#1A2B23] p-3 text-[11px] text-[#17231D] dark:text-[#E5E3D8] space-y-1.5">
                  <div className="font-bold text-[#113B2B] dark:text-[#D4A537]">
                    Navigateur Facebook détecté : utilisez l’inscription par e-mail ci-dessus
                  </div>
                  <p>
                    Le navigateur intégré de Facebook bloque souvent les fenêtres Google externes.
                    Créez votre compte directement ci-dessus avec votre e-mail, ou ouvrez la
                    boutique dans Chrome / Safari.
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyTextSafely(
                        getLiveBoutiqueUrl(OFFICIAL_BOUTIQUE_URL)
                      );
                      if (ok) {
                        setCopiedBoutiqueLink(true);
                        window.setTimeout(() => setCopiedBoutiqueLink(false), 2500);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#113B2B] text-[#D4A537] font-semibold cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedBoutiqueLink ? 'Lien copié !' : 'Copier le lien pour Chrome / Safari'}
                  </button>
                </div>
              )}
              {firebaseAuthError && (
                <div className="text-xs text-red-600 dark:text-red-400 font-medium">
                  {firebaseAuthError}
                </div>
              )}
            </div>

            {onFirebaseGoogleSignIn && onFirebaseSignOut && (
              <div className="flex flex-wrap gap-2">
                {firebaseUser ? (
                  <button
                    type="button"
                    disabled={firebaseAuthBusy}
                    onClick={async () => {
                      setFirebaseAuthError('');
                      setFirebaseAuthBusy(true);
                      try {
                        await onFirebaseSignOut();
                      } catch (err) {
                        setFirebaseAuthError(
                          err instanceof Error ? err.message : 'Erreur de déconnexion Firebase.'
                        );
                      } finally {
                        setFirebaseAuthBusy(false);
                      }
                    }}
                    className="px-4 py-2 rounded-full border border-[#17231D]/30 dark:border-white/30 text-xs font-semibold cursor-pointer"
                  >
                    Se déconnecter (Firebase)
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={firebaseAuthBusy}
                    onClick={async () => {
                      setFirebaseAuthError('');
                      setFirebaseAuthBusy(true);
                      try {
                        await onFirebaseGoogleSignIn();
                      } catch (err) {
                        setFirebaseAuthError(
                          err instanceof Error ? err.message : 'Connexion Google Firebase annulée ou indisponible.'
                        );
                      } finally {
                        setFirebaseAuthBusy(false);
                      }
                    }}
                    className="px-5 py-2.5 rounded-full bg-[#113B2B] hover:bg-[#19543D] text-[#D4A537] text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {firebaseAuthBusy ? 'Connexion...' : 'Se connecter avec Google (Firebase)'}
                  </button>
                )}
              </div>
            )}
          </div>

          {(() => {
            const isVerifiedOwnerFirebase =
              firebaseUser?.email?.toLowerCase() === 'himaragroup01@gmail.com' ||
              firebaseAdminAuthorized;
            const isAdminUnlocked = currentRole === 'Administrateur';
            const isAdminConfiguredOnServer = Boolean(adminAuthStatus?.passcodeConfigured);
            return (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('seller-space')}
                  className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 text-left hover:border-[#113B2B] cursor-pointer"
                >
                  <div className="font-bold text-sm mb-1">Espace vendeur</div>
                  <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                    Demander l’ouverture d’une boutique et suivre la validation.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('developer-space')}
                  className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 text-left hover:border-[#113B2B] cursor-pointer"
                >
                  <div className="font-bold text-sm mb-1">Espace développeur</div>
                  <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                    Publier sur Android, iOS et ordinateur avec contrôle SHA-256.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="rounded-xl himara-panel-dark-motion text-white border border-[#D4A537]/60 p-5 text-left cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-sm text-[#D4A537]">
                      Compte Administrateur (2FA)
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#D4A537] text-[#17231D]">
                      {isAdminUnlocked
                        ? 'Actif (2FA)'
                        : isAdminConfiguredOnServer
                          ? 'Actif · 2FA'
                          : 'À activer'}
                    </span>
                  </div>
                  <p className="text-xs text-[#CFCBC0]">
                    {isAdminUnlocked
                      ? 'Session 2FA vérifiée : modération, commandes, audit SHA-256 et sauvegardes.'
                      : isVerifiedOwnerFirebase || isAdminConfiguredOnServer
                        ? 'Ouvrir l’espace privé Administrateur avec votre e-mail, mot de passe (ou Google) et PIN 2FA.'
                        : 'Première activation requise : cliquez ici pour configurer votre mot de passe Administrateur et votre code PIN 2FA.'}
                  </p>
                </button>
              </div>
            );
          })()}

          {currentRole === 'Administrateur' && (
            <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-6">
              <h2 className="font-display text-xl font-bold mb-4">
                Historique de commandes — Réservé à l’Administrateur ({orders.length})
              </h2>
              {orders.length === 0 ? (
                <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                  Aucune commande réglée pour le moment.
                </p>
              ) : (
                <div className="space-y-3">
                  {orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-4 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <strong className="font-mono">{ord.id}</strong> · {ord.date} ·{' '}
                        {ord.paymentMethod}
                        {ord.status ? (
                          <span className="ml-2 px-2 py-0.5 rounded-full bg-[#113B2B]/10 dark:bg-[#D4A537]/20 text-[#113B2B] dark:text-[#D4A537] font-semibold">
                            {ord.status}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono font-bold">{ord.totalUsd.toFixed(2)} $</span>
                        <button
                          type="button"
                          onClick={() => void downloadClientReceiptPdf(ord, currency)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D4A537] text-[#17231D] font-bold cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          Reçu PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('checkout')}
                          className="text-[#113B2B] dark:text-[#D4A537] font-semibold hover:underline cursor-pointer"
                        >
                          Ouvrir →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        );
      })()}

      {/* ESPACE VENDEUR (Création de boutiques en ligne vendeur + File Administrateur) */}
      {route === 'seller-space' && (() => {
        const activeShop =
          sellerShops.find((s) => s.id === (createdShopId || selectedShopId)) ?? sellerShops[0];
        const shopUrl = activeShop ? `${liveSiteUrl}/#boutique/${activeShop.slug}` : liveSiteUrl;

        return (
          <div className="space-y-8">
            {/* ASSISTANT IA CRÉATEUR DE BOUTIQUE EN LIGNE */}
            <div className="rounded-xl himara-panel-dark-motion text-white border border-[#D4A537]/55 p-6 md:p-7 space-y-5 shadow-md">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D4A537]">
                    <Sparkles className="w-4 h-4" />
                    <span>Studio IA · Création de boutique en ligne connectée au serveur</span>
                  </div>
                  <h2 className="font-display text-2xl md:text-3xl font-bold">
                    Créer votre boutique en ligne avec l’une de nos IA
                  </h2>
                  <p className="text-xs sm:text-sm text-[#DCE3DC] max-w-2xl">
                    Décrivez votre projet en quelques mots : Wonder, King, Boss ou Mr Kwiti Innovation
                    conçoivent le nom, le slogan, la stratégie de lancement et 3 articles prêts à vendre.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'wonder', label: 'Wonder · Branding' },
                      { id: 'king', label: 'King · Stratégie' },
                      { id: 'boss', label: 'Boss · Technique' },
                      { id: 'innovation', label: 'Mr Kwiti · Innovation' },
                    ] as const
                  ).map((ag) => (
                    <button
                      key={ag.id}
                      type="button"
                      onClick={() => setAiShopAgentId(ag.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        aiShopAgentId === ag.id
                          ? 'bg-[#D4A537] text-[#17231D]'
                          : 'bg-black/35 border border-[#D4A537]/40 text-[#DCE3DC] hover:border-[#D4A537]'
                      }`}
                    >
                      {ag.label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={(e) => void handleGenerateShopWithAi(e)} className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={aiShopPrompt}
                    onChange={(e) => setAiShopPrompt(e.target.value)}
                    placeholder="Ex. Je veux ouvrir une boutique en ligne de formations informatiques, livres PDF et logiciels de caisse à Lubumbashi..."
                    className="flex-1 h-11 px-4 rounded-xl bg-black/40 border border-[#D4A537]/50 text-white placeholder:text-[#9CAEA3] text-xs sm:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={aiShopLoading}
                    className="inline-flex items-center justify-center gap-2 px-6 h-11 rounded-full bg-[#D4A537] hover:opacity-95 text-[#17231D] text-xs font-bold cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    <Sparkles className="w-4 h-4" />
                    {aiShopLoading ? 'Conception IA en cours...' : 'Concevoir ma boutique avec l’IA'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-[#D4A537] font-semibold">Exemples rapides :</span>
                  {[
                    'Librairie universitaire numérique & mémoires à Kinshasa',
                    'Boutique d’applications Android de gestion commerciale & facturation',
                    'Label musique gospel & créations culturelles congolaises',
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => void handleGenerateShopWithAi(undefined, sample)}
                      className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[#E7E5DA] cursor-pointer"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </form>

              {aiShopError && (
                <div className="p-3.5 rounded-xl bg-red-950/90 border border-red-400/50 text-xs text-red-100">
                  {aiShopError}
                </div>
              )}

              {aiShopBlueprint && (
                <div className="rounded-xl bg-black/35 border border-[#D4A537]/50 p-5 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-white/15 pb-4">
                    <div className="space-y-1">
                      <div className="text-[11px] font-mono text-[#D4A537]">
                        /#boutique/{aiShopBlueprint.slug} · Commission conseillée {aiShopBlueprint.recommendedCommission} % · {aiShopBlueprint.country} ({aiShopBlueprint.language})
                      </div>
                      <h3 className="font-display text-2xl font-bold text-white">
                        {aiShopBlueprint.shopName}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#DCE3DC]">
                        {aiShopBlueprint.tagline} — <strong className="text-[#D4A537]">{aiShopBlueprint.specialty}</strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenAiShopNow(aiShopBlueprint)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer hover:opacity-95"
                      >
                        <Store className="w-3.5 h-3.5" />
                        Ouvrir cette boutique &amp; publier les {aiShopBlueprint.starterItems.length} articles
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyBlueprintToForm(aiShopBlueprint)}
                        className="px-4 py-2.5 rounded-full border border-white/30 text-white text-xs font-semibold hover:bg-white/10 cursor-pointer"
                      >
                        Pré-remplir le formulaire (logo/bannière)
                      </button>
                    </div>
                  </div>

                  {aiShopBlueprint.launchStrategy && (
                    <div className="text-xs text-[#E7E5DA] bg-white/5 rounded-xl p-3.5 border border-white/10 leading-relaxed">
                      <strong className="text-[#D4A537] block mb-1">
                        Plan de lancement stratégique ({aiShopAgentId}) :
                      </strong>
                      {aiShopBlueprint.launchStrategy}
                    </div>
                  )}

                  {aiShopBlueprint.starterItems.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#D4A537]">
                        Catalogue initial conçu par l’IA ({aiShopBlueprint.starterItems.length} articles prêts à vendre)
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {aiShopBlueprint.starterItems.map((it, idx) => (
                          <div
                            key={`${it.title}-${idx}`}
                            className="rounded-xl bg-[#0D1E17]/90 border border-[#D4A537]/40 p-3.5 space-y-1.5 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#D4A537]">
                              <span>{it.branch === 'app' ? 'Himara App' : 'Himara Kiosque'}</span>
                              <strong>{it.priceUsd === 0 ? 'Gratuit' : `${it.priceUsd.toFixed(2)} $`}</strong>
                            </div>
                            <div className="font-bold text-sm text-white">{it.title}</div>
                            <div className="text-[11px] text-[#9CAEA3]">
                              {it.category} · {it.formatOrType}
                            </div>
                            <p className="text-[#DCE3DC] leading-relaxed">{it.summary}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <LegalSignatureClauseBox
                    darkSurface
                    checked={aiShopLegalAccepted}
                    onChange={setAiShopLegalAccepted}
                    contractSlug="contrat-partenariat-kiosque"
                    contractLabel="Contrat Partenariat Boutique & Kiosque"
                    onOpenLegal={(slug) => onNavigate('legal', { legalSlug: slug })}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 space-y-4">
                <h1 className="font-display text-3xl font-bold">Espace vendeur · Créer votre boutique en ligne</h1>
                <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7] leading-relaxed">
                  Créez instantanément votre propre boutique en ligne avec votre nom commercial,
                  votre logo, votre bannière et votre lien dédié pour publier vos articles, livres
                  et applications.
                </p>
                <div className="rounded-xl himara-panel-dark-motion text-white p-5 space-y-2 text-xs border border-[#D4A537]/45">
                  <div className="font-bold text-[#D4A537]">Parcours boutique vendeur</div>
                  <div>1. Créez et personnalisez votre boutique en ligne (manuel ou via nos IA)</div>
                  <div>2. Publiez vos livres PDF ou applications avec ISBN gratuit</div>
                  <div>3. Partagez votre lien de boutique et suivez vos ventes</div>
                  <div>4. Dossier transmis en parallèle à l’administrateur</div>
                </div>

                {/* Liste des boutiques vendeurs actives */}
                <div className="rounded-xl himara-panel-motion border border-[#D4A537]/45 p-4 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#113B2B] dark:text-[#D4A537]">
                    Boutiques en ligne ouvertes ({sellerShops.length})
                  </div>
                  <div className="space-y-2">
                    {sellerShops.map((shop) => (
                      <button
                        key={shop.id}
                        type="button"
                        onClick={() => {
                          setSelectedShopId(shop.id);
                          setCreatedShopId(null);
                        }}
                        className={`w-full text-left p-2.5 rounded-lg border text-xs flex items-center gap-3 cursor-pointer transition-colors ${
                          activeShop?.id === shop.id
                            ? 'border-[#D4A537] bg-[#FAF9F4] dark:bg-[#1A2B23]'
                            : 'border-[#17231D]/10 dark:border-white/10 hover:border-[#D4A537]/50'
                        }`}
                      >
                        <ResilientImage
                          src={shop.logoUrl || HIMARA_LOGO_PATH}
                          alt={shop.shopName}
                          fallbackTitle={shop.shopName}
                          className="w-9 h-9 rounded-full object-cover border border-[#D4A537]/60 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-bold truncate">{shop.shopName}</div>
                          <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7] truncate">
                            {shop.ownerName} · {shop.country} ({shop.language})
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-[#113B2B] dark:text-[#D4A537] shrink-0">
                          Voir
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-xl himara-panel-motion border border-[#D4A537]/50 p-6">
                {sellerSubmitted ? (
                  <div className="space-y-4 py-4">
                    <CheckCircle2 className="w-7 h-7 text-[#113B2B] dark:text-[#D4A537]" />
                    <h2 className="font-display text-2xl font-bold">
                      Votre boutique en ligne est créée !
                    </h2>
                    <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
                      Elle apparaît ci-dessous et sur la page d’accueil, et votre dossier vendeur a
                      été transmis à l’administrateur.
                      {aiShopPublishedCount > 0 &&
                        ` Les ${aiShopPublishedCount} articles générés par l’IA ont également été publiés dans votre catalogue.`}
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {lastCreatedPartnerAck && (
                        <button
                          type="button"
                          onClick={() => void downloadPartnerAcknowledgmentPdf(lastCreatedPartnerAck)}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#113B2B] text-white text-xs font-bold cursor-pointer"
                        >
                          <FileText className="w-4 h-4 text-[#D4A537]" />
                          Télécharger l&apos;Accusé de réception Partenaire (PDF)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onNavigate('publish-select')}
                        className="px-5 py-2.5 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                      >
                        Publier un article dans ma boutique
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSellerSubmitted(false);
                          setAiShopPublishedCount(0);
                          setShopName('');
                          setShopTagline('');
                        }}
                        className="px-5 py-2.5 rounded-full border border-[#17231D]/30 dark:border-white/30 text-xs font-semibold cursor-pointer"
                      >
                        Créer une autre boutique
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSellerSubmit} className="space-y-4">
                    <h2 className="font-display text-xl font-bold">
                      Créer ma boutique en ligne (manuel ou personnalisé)
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold mb-1">Nom de votre boutique en ligne *</label>
                        <input
                          type="text"
                          required
                          value={shopName}
                          onChange={(e) => setShopName(e.target.value)}
                          placeholder="Ex. Librairie Congo Lumière"
                          className="w-full h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">Nom du vendeur / fondateur *</label>
                        <input
                          type="text"
                          required
                          value={sellerName}
                          onChange={(e) => setSellerName(e.target.value)}
                          placeholder="Votre nom ou maison d’édition"
                          className="w-full h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Slogan / description de la boutique</label>
                      <input
                        type="text"
                        value={shopTagline}
                        onChange={(e) => setShopTagline(e.target.value)}
                        placeholder="Ex. Livres universitaires PDF, romans et outils de gestion"
                        className="w-full h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold mb-1">E-mail professionnel *</label>
                        <input
                          type="email"
                          required
                          value={sellerEmail}
                          onChange={(e) => setSellerEmail(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">Téléphone Mobile Money</label>
                        <input
                          type="tel"
                          value={sellerPhone}
                          onChange={(e) => setSellerPhone(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm font-mono"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold mb-1">Pays *</label>
                        <select
                          value={sellerCountry}
                          onChange={(e) => setSellerCountry(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm"
                        >
                          <option value="RD Congo">RD Congo</option>
                          {WORLD_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.name}>
                              {c.name} ({c.region})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">Langue de la boutique</label>
                        <select
                          value={shopLanguage}
                          onChange={(e) => setShopLanguage(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm"
                        >
                          <optgroup label="Langues nationales (RD Congo)">
                            {NATIONAL_DRC_LANGUAGES.map((lang) => (
                              <option key={lang} value={lang}>
                                {lang}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Grandes langues internationales">
                            {INTERNATIONAL_LANGUAGES.map((lang) => (
                              <option key={lang} value={lang}>
                                {lang}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">Spécialité / Catalogue</label>
                        <input
                          type="text"
                          value={sellerSpecialty}
                          onChange={(e) => setSellerSpecialty(e.target.value)}
                          placeholder="Livres, apps, musique..."
                          className="w-full h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold mb-1">Logo de la boutique (image)</label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) setShopLogoUrl(await readImageAsDataUrl(f));
                          }}
                          className="text-xs block w-full"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">Bannière vitrine (image)</label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) setShopBannerUrl(await readImageAsDataUrl(f));
                          }}
                          className="text-xs block w-full"
                        />
                      </div>
                    </div>
                    <LegalSignatureClauseBox
                      checked={sellerLegalAccepted}
                      onChange={setSellerLegalAccepted}
                      contractSlug="contrat-partenariat-kiosque"
                      contractLabel="Contrat Partenariat Boutique & Kiosque"
                      onOpenLegal={(slug) => onNavigate('legal', { legalSlug: slug })}
                    />
                    {sellerFormError && (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-400/50 bg-red-950/20 px-3 py-2 text-xs text-red-700 dark:text-red-300"
                      >
                        {sellerFormError}
                      </div>
                    )}
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 min-h-[42px] px-6 py-2 rounded-full bg-[#113B2B] hover:bg-[#19543D] text-white text-xs font-bold cursor-pointer"
                    >
                      <Store className="w-4 h-4" />
                      Créer et ouvrir ma boutique en ligne
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Vitrine en direct de la boutique vendeur sélectionnée */}
            {activeShop && (
              <div className="rounded-xl overflow-hidden himara-panel-motion border border-[#17231D]/12 dark:border-white/12 shadow-sm">
                <div className="relative h-44 bg-[#113B2B] overflow-hidden">
                  {activeShop.bannerUrl && (
                    <img
                      src={activeShop.bannerUrl}
                      alt={activeShop.shopName}
                      className="w-full h-full object-cover opacity-75 himara-ken-burns"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                  <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-4 text-white">
                    <div className="flex items-center gap-4 min-w-0">
                      <ResilientImage
                        src={activeShop.logoUrl || HIMARA_LOGO_PATH}
                        alt={activeShop.shopName}
                        fallbackTitle={activeShop.shopName}
                        className="w-16 h-16 rounded-full object-cover border border-[#D4A537] shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#D4A537]">
                          Boutique en ligne officielle · {activeShop.status}
                        </span>
                        <h2 className="font-display text-2xl font-bold truncate">
                          {activeShop.shopName}
                        </h2>
                        <p className="text-xs text-[#DCE3DC] truncate">
                          {activeShop.ownerName} · {activeShop.country} · Langue : {activeShop.language}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('publish-select')}
                      className="px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer shrink-0"
                    >
                      + Ajouter un article à cette boutique
                    </button>
                  </div>
                </div>

                <div className="p-5 md:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
                      {activeShop.tagline} — <strong className="text-[#17231D] dark:text-white">{activeShop.specialty}</strong>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        void copyTextSafely(shopUrl);
                        setCopiedBoutiqueLink(true);
                        window.setTimeout(() => setCopiedBoutiqueLink(false), 3000);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/60 text-xs font-semibold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedBoutiqueLink ? 'Lien copié !' : `Copier le lien /boutique/${activeShop.slug}`}
                    </button>
                  </div>

                  {items.length > 0 && (
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[#113B2B] dark:text-[#D4A537] mb-2">
                        Aperçu du catalogue associé
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {items
                          .filter((it) => !it.status || it.status === 'Publié')
                          .slice(0, 3)
                          .map((it) => (
                            <button
                              key={it.id}
                              type="button"
                              onClick={() => onNavigate('product-detail', { itemId: it.id })}
                              className="p-3 rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30 hover:border-[#D4A537] text-left cursor-pointer"
                            >
                              <div className="text-xs font-bold truncate">{it.title}</div>
                              <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7] truncate">
                                {it.creator} · {it.priceLabel}
                              </div>
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* ESPACE DÉVELOPPEUR */}
      {route === 'developer-space' && (
        <div className="space-y-6">
          <h1 className="font-display text-3xl font-bold">Espace développeur Himara App</h1>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-6">
              <Shield className="w-6 h-6 text-[#113B2B] dark:text-[#D4A537] mb-3" />
              <h2 className="font-bold text-base mb-2">Contrôle SHA-256</h2>
              <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7] leading-relaxed">
                Chaque binaire APK, AAB, EXE, MSI, DMG ou DEB déposé est vérifié par empreinte
                SHA-256 avant sa mise en ligne publique.
              </p>
            </div>
            <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-6">
              <h2 className="font-bold text-base mb-2">Règle iPhone &amp; iPad</h2>
              <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7] leading-relaxed">
                Aucun fichier iOS n’est hébergé directement : renseignez simplement le lien officiel
                App Store et votre Bundle ID.
              </p>
            </div>
            <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-6 flex flex-col justify-between gap-4">
              <div>
                <h2 className="font-bold text-base mb-2">Commissions 15 % ou 25 %</h2>
                <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                  Retraits directs vers votre numéro Mobile Money +243.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('publish-app')}
                className="px-5 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer self-start"
              >
                Publier une application
              </button>
            </div>
          </div>
          <div className="rounded-xl himara-panel-dark-motion text-white border border-[#D4A537]/50 p-5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <Languages className="w-4 h-4 text-[#D4A537] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[#D4A537] mb-0.5">Langues prises en charge &amp; Boss IA</div>
                <div className="text-[#DCE3DC]">
                  {NATIONAL_DRC_LANGUAGES.join(', ')} + {INTERNATIONAL_LANGUAGES.join(', ')}.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedAgentId('boss');
                setShowKingBox(true);
                onNavigate('help-center', { skipScrollTop: true });
                window.setTimeout(() => {
                  document.getElementById('king-assistant-box')?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold shrink-0 cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" />
              Consulter Boss IA (Technique &amp; SHA-256)
            </button>
          </div>
        </div>
      )}

      {/* CENTRE D'AIDE / SERVICE D'AIDE — VIDÉO + SCÉNARIOS AGENTS + FAQ + ASSISTANT KING */}
      {route === 'help-center' && (() => {
        const qNorm = scenarioQuery.trim().toLowerCase();
        const filteredScenarios = AGENT_HELP_SCENARIOS.filter((scn) => {
          const matchCat = scenarioCategory === 'Tous' || scn.category === scenarioCategory;
          if (!matchCat) return false;
          if (!qNorm) return true;
          return (
            scn.title.toLowerCase().includes(qNorm) ||
            scn.code.toLowerCase().includes(qNorm) ||
            scn.clientSignal.toLowerCase().includes(qNorm) ||
            scn.objective.toLowerCase().includes(qNorm) ||
            scn.responseTemplate.toLowerCase().includes(qNorm)
          );
        });

        const activeScenario =
          filteredScenarios.find((s) => s.id === selectedScenarioId) ??
          filteredScenarios[0] ??
          AGENT_HELP_SCENARIOS[0];

        const formatAgentText = (tpl: string) =>
          tpl
            .replace(/\{CLIENT\}/g, agentClientName.trim() || 'Cher client')
            .replace(/\{ARTICLE\}/g, agentArticleTitle.trim() || 'votre article Himara')
            .replace(/\{REF\}/g, agentRefCode.trim() || 'HIM-2026');

        const personalizedResponse = formatAgentText(activeScenario.responseTemplate);
        const personalizedWaText = encodeURIComponent(formatAgentText(activeScenario.whatsappSummary));
        const completedCount = activeScenario.verificationSteps.filter(
          (_, idx) => checkedSteps[`${activeScenario.id}-${idx}`]
        ).length;

        return (
        <div className="space-y-10">
          {/* Top Rounded Service d'aide Hero Card avec Vidéo intégrée */}
          <div className="relative rounded-xl bg-[#0D1E17] text-white border border-[#D4A537]/50 p-7 md:p-10 overflow-hidden shadow-md">
            {/* Vidéo d'ambiance nocturne Service d'aide en arrière-plan */}
            <video
              src={SERVICE_AIDE_VIDEO_PATH}
              autoPlay
              loop
              muted
              playsInline
              className="absolute inset-0 w-full h-full object-cover opacity-40 pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(115deg, rgba(10, 26, 20, 0.90) 0%, rgba(12, 31, 23, 0.72) 55%, rgba(9, 20, 28, 0.85) 100%)',
              }}
              aria-hidden="true"
            />

            <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
              <div className="md:col-span-7 space-y-4">
                <div className="inline-flex items-center gap-2.5">
                  <ResilientImage
                    src={HIMARA_LOGO_PATH}
                    alt="Logo Himara Service d'aide"
                    fallbackTitle="H"
                    className="w-8 h-8 rounded-full object-cover border border-[#D4A537]/60"
                  />
                  <span className="text-sm font-bold text-white">
                    Himara <span className="font-normal text-[#D4A537]">Service d&apos;aide &amp; Guides</span>
                  </span>
                </div>

                <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold text-white tracking-tight">
                  Des questions ? Nos agents répondent 24h/24
                </h1>

                <p className="text-sm sm:text-base text-[#DCE3DC] leading-relaxed max-w-xl">
                  Écrivez directement à <strong className="font-mono text-[#D4A537]">himaragroup01@gmail.com</strong>.
                  Que vous soyez client, auteur ou développeur, notre équipe dispose de scénarios complets
                  pour résoudre chaque demande avec rapidité et sérénité.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      document
                        .getElementById('agent-scenarios-hub')
                        ?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="min-h-[44px] px-6 py-2.5 rounded-lg bg-[#D4A537] hover:opacity-95 text-[#17231D] text-xs sm:text-sm font-bold transition-opacity cursor-pointer"
                  >
                    Scénarios des agents ({AGENT_HELP_SCENARIOS.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowKingBox(true);
                      document.getElementById('king-assistant-box')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="min-h-[44px] px-5 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                  >
                    Obtenir de l&apos;aide
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('contact')}
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg border border-[#D4A537]/50 bg-black/35 text-white text-xs sm:text-sm font-semibold hover:bg-black/55 transition-colors cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 text-[#D4A537]" />
                    Contacter le support
                  </button>
                </div>
              </div>

              <div className="md:col-span-5 flex justify-center md:justify-end">
                <div className="relative w-full max-w-[260px] aspect-[9/14] rounded-xl overflow-hidden border border-[#D4A537]/75 shadow-xl bg-black">
                  <video
                    src={SERVICE_AIDE_VIDEO_PATH}
                    autoPlay
                    loop
                    muted={helpVideoMuted}
                    playsInline
                    controls
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setHelpVideoMuted((m) => !m)}
                    aria-label={helpVideoMuted ? 'Activer le son de la vidéo' : 'Couper le son de la vidéo'}
                    className="absolute top-3 right-3 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 hover:bg-black/90 border border-[#D4A537]/60 text-[11px] font-semibold text-[#D4A537] cursor-pointer"
                  >
                    {helpVideoMuted ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5" />
                        <span>Son</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Actif</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* CONSOLE & SCÉNARIOS PUISSANTS POUR NOS AGENTS */}
          <section
            id="agent-scenarios-hub"
            className="rounded-xl himara-panel-motion border border-[#17231D]/12 dark:border-white/12 p-6 md:p-8 space-y-6 shadow-sm"
          >
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#113B2B] dark:text-[#D4A537]">
                  <Headphones className="w-4 h-4" />
                  <span>Centre opérationnel Service d&apos;aide</span>
                </div>
                <h2 className="font-display text-2xl md:text-3xl font-bold text-[#17231D] dark:text-white">
                  Scénarios puissants pour nos agents
                </h2>
                <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7] max-w-2xl">
                  Protocoles complets, checklists de diagnostic et réponses modèles personnalisables pour
                  traiter chaque besoin client avec précision (paiements, APK/SHA-256, ISBN gratuit, boutiques
                  vendeurs, multilingue et escalades VIP).
                </p>
              </div>

              <div className="relative w-full lg:w-72">
                <Search className="w-4 h-4 text-[#5B675F] dark:text-[#B4BEB7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={scenarioQuery}
                  onChange={(e) => setScenarioQuery(e.target.value)}
                  placeholder="Rechercher un scénario (M-Pesa, ISBN, APK...)"
                  className="w-full h-10 pl-10 pr-3.5 rounded-full border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                />
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-2">
              {AGENT_SCENARIO_CATEGORIES.map((cat) => {
                const active = scenarioCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setScenarioCategory(cat)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#113B2B] text-[#D4A537] dark:bg-[#D4A537] dark:text-[#17231D]'
                        : 'bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/35 text-[#17231D] dark:text-[#DCE3DC] hover:border-[#D4A537]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Master-Detail Playbook Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Scenario List */}
              <div className="lg:col-span-5 space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
                {filteredScenarios.length === 0 ? (
                  <div className="p-6 rounded-xl bg-[#FAF9F5] dark:bg-[#17261F] border border-[#17231D]/12 dark:border-white/12 text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                    Aucun scénario ne correspond à votre recherche.
                  </div>
                ) : (
                  filteredScenarios.map((scn) => {
                    const isSelected = activeScenario.id === scn.id;
                    const isCritical = scn.priority.startsWith('Critique');
                    return (
                      <button
                        key={scn.id}
                        type="button"
                        onClick={() => setSelectedScenarioId(scn.id)}
                        className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                          isSelected
                            ? 'bg-[#113B2B] text-white border-[#D4A537] shadow-md'
                            : 'bg-[#FAF9F5] dark:bg-[#17261F] border-[#17231D]/12 dark:border-white/12 hover:border-[#D4A537]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span
                            className={`font-mono font-bold ${
                              isSelected ? 'text-[#D4A537]' : 'text-[#113B2B] dark:text-[#D4A537]'
                            }`}
                          >
                            {scn.code} · {scn.category}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold ${
                              isCritical
                                ? 'bg-red-500/20 text-red-200 border border-red-400/40'
                                : isSelected
                                  ? 'bg-white/15 text-white'
                                  : 'bg-[#113B2B]/10 dark:bg-white/10 text-[#113B2B] dark:text-[#DCE3DC]'
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {scn.priority}
                          </span>
                        </div>
                        <div className="text-sm font-bold leading-snug">{scn.title}</div>
                        <p
                          className={`text-xs line-clamp-2 ${
                            isSelected ? 'text-[#DCE3DC]' : 'text-[#4F5B53] dark:text-[#B4BEB7]'
                          }`}
                        >
                          {scn.clientSignal}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Right Active Agent Scenario Playbook */}
              <div className="lg:col-span-7 rounded-xl himara-panel-soft-motion border border-[#17231D]/12 dark:border-white/12 p-5 md:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#17231D]/10 dark:border-white/10 pb-4">
                  <div className="space-y-1">
                    <div className="text-xs font-mono font-bold text-[#113B2B] dark:text-[#D4A537]">
                      {activeScenario.code} · {activeScenario.category} · {activeScenario.priority}
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#17231D] dark:text-white">
                      {activeScenario.title}
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#113B2B] text-[#D4A537] text-xs font-bold font-mono">
                    {completedCount}/{activeScenario.verificationSteps.length} vérifié(s)
                  </span>
                </div>

                {/* Signal & Objective */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl himara-panel-motion border border-[#D4A537]/30 space-y-1">
                    <div className="font-bold text-[#113B2B] dark:text-[#D4A537]">
                      Situation / Signal client
                    </div>
                    <p className="text-[#4F5B53] dark:text-[#CFCBC0] italic leading-relaxed">
                      {activeScenario.clientSignal}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl himara-panel-motion border border-[#D4A537]/30 space-y-1">
                    <div className="font-bold text-[#113B2B] dark:text-[#D4A537]">
                      Objectif de résolution
                    </div>
                    <p className="text-[#17231D] dark:text-[#E7E5DA] leading-relaxed">
                      {activeScenario.objective}
                    </p>
                  </div>
                </div>

                {/* Interactive Verification Checklist */}
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#113B2B] dark:text-[#D4A537]">
                    Plan d&apos;action agent (cochez chaque étape effectuée)
                  </div>
                  <div className="space-y-2">
                    {activeScenario.verificationSteps.map((step, idx) => {
                      const stepKey = `${activeScenario.id}-${idx}`;
                      const isChecked = Boolean(checkedSteps[stepKey]);
                      return (
                        <label
                          key={stepKey}
                          className={`flex items-start gap-3 p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-[#113B2B]/10 dark:bg-[#D4A537]/15 border-[#113B2B] dark:border-[#D4A537]'
                              : 'bg-white dark:bg-[#14221C] border-[#17231D]/10 dark:border-white/10'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() =>
                              setCheckedSteps((prev) => ({ ...prev, [stepKey]: !prev[stepKey] }))
                            }
                            className="mt-0.5 accent-[#113B2B]"
                          />
                          <span
                            className={`leading-relaxed ${
                              isChecked
                                ? 'line-through text-[#5B675F] dark:text-[#B4BEB7]'
                                : 'text-[#17231D] dark:text-white'
                            }`}
                          >
                            <strong className="mr-1.5 font-mono text-[#113B2B] dark:text-[#D4A537]">
                              {idx + 1}.
                            </strong>
                            {step}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Escalation Rule */}
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl himara-panel-dark-motion text-white border border-[#D4A537]/45 text-xs">
                  <ShieldAlert className="w-4 h-4 text-[#D4A537] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[#D4A537]">Règle d&apos;escalade : </span>
                    <span className="text-[#E7E5DA]">{activeScenario.escalationRule}</span>
                  </div>
                </div>

                {/* Response Personalizer & Ready-to-Send Template */}
                <div className="space-y-3 pt-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#113B2B] dark:text-[#D4A537]">
                    Personnaliser et copier la réponse client
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={agentClientName}
                      onChange={(e) => setAgentClientName(e.target.value)}
                      placeholder="Nom du client..."
                      className="h-9 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-white dark:bg-[#14221C] text-xs"
                    />
                    <input
                      type="text"
                      value={agentArticleTitle}
                      onChange={(e) => setAgentArticleTitle(e.target.value)}
                      placeholder="Titre livre / app..."
                      className="h-9 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-white dark:bg-[#14221C] text-xs"
                    />
                    <input
                      type="text"
                      value={agentRefCode}
                      onChange={(e) => setAgentRefCode(e.target.value)}
                      placeholder="Réf. commande / SMS..."
                      className="h-9 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-white dark:bg-[#14221C] text-xs font-mono"
                    />
                  </div>

                  <div className="p-4 rounded-xl himara-panel-motion border border-[#D4A537]/40 text-xs leading-relaxed text-[#17231D] dark:text-[#F2F0E6]">
                    {personalizedResponse}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          void navigator.clipboard?.writeText(personalizedResponse);
                        } catch {
                          // ignore clipboard restriction
                        }
                        setCopiedScenarioId(activeScenario.id);
                        window.setTimeout(() => setCopiedScenarioId(null), 3000);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#113B2B] hover:bg-[#19543D] text-white text-xs font-bold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedScenarioId === activeScenario.id
                        ? 'Réponse copiée !'
                        : 'Copier la réponse'}
                    </button>
                    <a
                      href={`mailto:himaragroup01@gmail.com?subject=${encodeURIComponent(activeScenario.title)}&body=${personalizedWaText}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold hover:opacity-90"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Escalader par e-mail
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setShowKingBox(true);
                        setKingMessages((prev) => [
                          ...prev,
                          { sender: 'user', text: `[Scénario ${activeScenario.code}] ${activeScenario.title}` },
                          { sender: 'king', text: personalizedResponse },
                        ]);
                        document
                          .getElementById('king-assistant-box')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#17231D]/25 dark:border-white/25 text-xs font-semibold hover:border-[#D4A537] cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Injecter dans King
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Centered Bold Social Proof & FAQ Heading */}
          <div className="max-w-[780px] mx-auto text-center space-y-5 pt-2">
            <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold text-[#17231D] dark:text-white leading-snug">
              Des milliers de créateurs comptent sur Himara App et Himara Kiosque pour publier
              leurs idées et leurs œuvres en ligne
            </h2>
            <div className="text-xl sm:text-2xl font-bold text-[#17231D] dark:text-[#D4A537]">
              FAQ
            </div>
          </div>

          {/* Clean Accordion FAQ List */}
          <div className="max-w-[820px] mx-auto border-t border-[#17231D]/15 dark:border-white/15 divide-y divide-[#17231D]/15 dark:divide-white/15">
            {HELP_FAQS.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={faq.q} className="py-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full flex items-start justify-between gap-4 text-left cursor-pointer group"
                    aria-expanded={isOpen}
                  >
                    <span className="text-base sm:text-lg font-semibold text-[#17231D] dark:text-white leading-snug group-hover:text-[#113B2B] dark:group-hover:text-[#D4A537] transition-colors">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 shrink-0 mt-1 text-[#17231D] dark:text-[#D4A537] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 text-sm text-[#4F5B53] dark:text-[#CFCBC0] leading-relaxed pr-8">
                      {faq.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Policy Reference Link matching Screenshot 2 */}
          <div className="max-w-[820px] mx-auto pt-2 space-y-3 text-xs sm:text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
            <div>
              <button
                type="button"
                onClick={() => onNavigate('legal', { legalSlug: 'reglement-interieur' })}
                className="font-semibold underline text-[#17231D] dark:text-[#D4A537] hover:opacity-80 text-left cursor-pointer"
              >
                ***, **, ^, 1, 3 Consulter les limites des produits et les politiques en matière de droit
              </button>
            </div>
            <p className="text-xs leading-relaxed">
              Les logos, œuvres et applications publiés restent la propriété de leurs créateurs
              respectifs sous réserve des licences validées dans Himara Group. Tous droits réservés.
            </p>
          </div>

          {/* Interactive Mr Kwiti 3-Route IA + Wonder & King Section */}
          {showKingBox && (
            <div
              id="king-assistant-box"
              className="space-y-6 pt-4"
            >
              {/* Mr Kwiti Live IA 3-en-1 */}
              <div className="rounded-xl himara-panel-motion border border-[#17231D]/12 dark:border-white/12 overflow-hidden shadow-sm">
                <div className="himara-panel-dark-motion text-white px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#D4A537]/40">
                  <div>
                    <div className="text-base font-bold text-[#D4A537]">
                      Mr Kwiti IA — Moteur 3-en-1 Himara World
                    </div>
                    <div className="text-xs text-[#DCE3DC]">
                      Routage automatique vers Messagerie (115 200 scénarios), Assistance clientèle
                      (102 400 scénarios) ou Innovation (103 680 scénarios)
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-emerald-950/70 border border-emerald-400/50 text-emerald-200 font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Pont Serveur 24/7 · himaragroup01@gmail.com
                    </span>
                    <select
                      value={kwitiCanal}
                      onChange={(e) => setKwitiCanal(e.target.value)}
                      aria-label="Canal de communication"
                      className="h-8 px-2.5 rounded-full bg-black/40 border border-[#D4A537]/50 text-white"
                    >
                      <option value="WhatsApp">Canal : WhatsApp</option>
                      <option value="E-mail">Canal : E-mail</option>
                      <option value="Chat boutique">Canal : Chat boutique</option>
                      <option value="SMS">Canal : SMS</option>
                      <option value="Réseaux sociaux">Canal : Réseaux sociaux</option>
                      <option value="Note interne">Canal : Interne</option>
                    </select>
                    <select
                      value={kwitiLangue}
                      onChange={(e) => setKwitiLangue(e.target.value)}
                      aria-label="Langue de réponse"
                      className="h-8 px-2.5 rounded-full bg-black/40 border border-[#D4A537]/50 text-white"
                    >
                      <option value="Auto">Langue : Auto</option>
                      <option value="Français">Français</option>
                      <option value="Lingala">Lingala</option>
                      <option value="Swahili">Swahili</option>
                      <option value="Anglais">Anglais</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleResetKwitiConversation}
                      className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/20 text-[#E7E5DA] font-semibold cursor-pointer"
                    >
                      Effacer
                    </button>
                  </div>
                </div>

                {/* Route Switcher & Quick Samples */}
                <div className="px-5 pt-4 pb-3 border-b border-[#17231D]/10 dark:border-white/10 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'auto' as const, label: 'Routage automatique (Auto)' },
                      ...MR_KWITI_ROUTES.map((r) => ({ id: r.id, label: r.title })),
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setKwitiMode(opt.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                          kwitiMode === opt.id
                            ? 'bg-[#113B2B] text-[#D4A537] dark:bg-[#D4A537] dark:text-[#17231D]'
                            : 'bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/35 text-[#17231D] dark:text-[#DCE3DC]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-[#5B675F] dark:text-[#B4BEB7]">
                      Tests rapides :
                    </span>
                    {MR_KWITI_TEST_SAMPLES.map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => void handleAskKwiti(undefined, sample.message, sample.canal)}
                        className="px-3 py-1 rounded-full bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#17231D]/15 dark:border-white/15 hover:border-[#D4A537] text-[11px] font-medium cursor-pointer"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Conversation */}
                <div className="p-5 space-y-3 max-h-[380px] overflow-y-auto">
                  {kwitiMessages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`p-4 rounded-xl text-xs leading-relaxed whitespace-pre-wrap ${
                        m.sender === 'kwiti'
                          ? 'himara-panel-soft-motion border border-[#17231D]/12 dark:border-white/12 text-[#17231D] dark:text-[#F2F0E6]'
                          : 'bg-[#113B2B] text-white ml-8 sm:ml-16'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <span className="font-bold text-[#113B2B] dark:text-[#D4A537]">
                          {m.sender === 'kwiti' ? m.routeLabel || 'Mr Kwiti' : 'Vous'}
                        </span>
                        {m.sender === 'kwiti' && (
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                void navigator.clipboard?.writeText(m.text);
                              } catch {
                                // ignore clipboard restrictions
                              }
                              setKwitiCopiedIdx(idx);
                              window.setTimeout(() => setKwitiCopiedIdx(null), 2500);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#113B2B] dark:text-[#D4A537] hover:underline cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            {kwitiCopiedIdx === idx ? 'Copié' : 'Copier'}
                          </button>
                        )}
                      </div>
                      {m.routingReason && (
                        <div className="text-[11px] italic text-[#5B675F] dark:text-[#B4BEB7] mb-1.5">
                          {m.routingReason}
                        </div>
                      )}
                      {m.attachmentNames && m.attachmentNames.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {m.attachmentNames.map((fileName) => (
                            <span
                              key={fileName}
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/30 border border-[#D4A537]/50 text-[10px] font-mono text-[#D4A537]"
                            >
                              <Paperclip className="w-3 h-3" />
                              {fileName}
                            </span>
                          ))}
                        </div>
                      )}
                      {m.text}
                      {m.executedTools && m.executedTools.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2 border-t border-[#D4A537]/25">
                          {m.executedTools.map((t, tIdx) => (
                            <span
                              key={`${t.name}-${tIdx}`}
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#113B2B] text-[#D4A537] text-[10px] font-semibold"
                            >
                              <Mail className="w-3 h-3" />
                              {t.summary}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  {kwitiLoading && (
                    <div className="p-3.5 rounded-xl himara-panel-soft-motion border border-[#17231D]/12 dark:border-white/12 text-xs font-medium text-[#113B2B] dark:text-[#D4A537]">
                      Mr Kwiti analyse et rédige votre réponse rapide...
                    </div>
                  )}
                  {kwitiError && (
                    <div className="p-3.5 rounded-xl bg-red-950/90 text-red-100 border border-red-400/50 text-xs">
                      {kwitiError}
                    </div>
                  )}
                </div>

                {/* Zone d'importation de fichiers pour Mr Kwiti Innovation + Barre d'envoi */}
                <div className="p-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-2.5">
                  {kwitiAttachments.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {kwitiAttachments.map((att, idx) => (
                        <span
                          key={`${att.name}-${idx}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#113B2B] text-white border border-[#D4A537]/60 text-[11px]"
                        >
                          <Paperclip className="w-3 h-3 text-[#D4A537]" />
                          <span className="truncate max-w-[180px] font-medium">{att.name}</span>
                          <span className="font-mono text-[10px] text-[#D4A537]">
                            ({Math.max(1, Math.round(att.sizeBytes / 1024))} Ko)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setKwitiAttachments((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label={`Retirer ${att.name}`}
                            className="hover:text-[#D4A537] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => void handleAskKwiti(e)}
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <label
                      title="Importer ZIP, PDF, Word (.docx/.doc), JPG, PNG, code ou texte dans Mr Kwiti Innovation"
                      className={`inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-full border text-xs font-bold cursor-pointer shrink-0 transition-colors ${
                        kwitiMode === 'innovation'
                          ? 'bg-[#113B2B] text-[#D4A537] border-[#D4A537]'
                          : 'bg-[#FAF9F4] dark:bg-[#1A2B23] text-[#113B2B] dark:text-[#D4A537] border-[#D4A537]/60 hover:bg-[#113B2B] hover:text-[#D4A537]'
                      }`}
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>Importer fichier (ZIP, PDF, Word, JPG…)</span>
                      <input
                        type="file"
                        multiple
                        accept=".zip,.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.gif,.txt,.md,.csv,.json,.xml,.html,.css,.js,.ts,.tsx,.xlsx,.pptx,.odt,.svg,image/*,application/pdf,application/zip"
                        className="hidden"
                        onChange={(e) => {
                          void handleKwitiFileImport(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <input
                      type="text"
                      value={kwitiInput}
                      onChange={(e) => setKwitiInput(e.target.value)}
                      placeholder={
                        kwitiMode === 'innovation'
                          ? 'Décrivez votre projet ou importez un fichier (ZIP, PDF, Word, JPG...) pour analyse...'
                          : 'Posez une question client, demandez un e-mail/WhatsApp ou importez un fichier...'
                      }
                      className="flex-1 min-h-[44px] h-11 px-4 rounded-full border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                    />
                    <button
                      type="submit"
                      disabled={kwitiLoading}
                      className="inline-flex items-center justify-center gap-1.5 px-6 h-11 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Envoyer à Mr Kwiti
                    </button>
                  </form>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 space-y-4">
                  <div className="rounded-xl himara-panel-motion border border-[#17231D]/12 dark:border-white/12 p-5 space-y-3 text-xs">
                    <div className="font-bold text-sm text-[#17231D] dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#D4A537]" />
                      Wonder, Boss &amp; Boutique en ligne
                    </div>
                    <p className="text-[#4F5B53] dark:text-[#B4BEB7] leading-relaxed">
                      <strong>Wonder</strong> rédige vos fiches produits, résumés 300 car. et boutiques.{' '}
                      <strong>Boss</strong> vérifie vos APK SHA-256, l’architecture et votre code.
                      Tous nos assistants sont connectés au serveur IA avec l’intégralité du savoir Himara.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedAgentId('wonder')}
                        className="px-3 py-1.5 rounded-full bg-[#113B2B] text-[#D4A537] font-bold cursor-pointer"
                      >
                        Discuter avec Wonder
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedAgentId('boss')}
                        className="px-3 py-1.5 rounded-full bg-[#1C1510] text-white border border-[#D4A537]/50 font-bold cursor-pointer"
                      >
                        Discuter avec Boss
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('seller-space')}
                        className="px-3 py-1.5 rounded-full bg-[#D4A537] text-[#17231D] font-bold cursor-pointer"
                      >
                        Créer une boutique avec l’IA
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl himara-panel-dark-motion text-white p-5 space-y-2 text-xs border border-[#D4A537]/45">
                    <div className="font-bold text-[#D4A537]">Support humain direct &amp; Contacts</div>
                    <div>Support e-mail : himaragroup01@gmail.com</div>
                    <div>Mobile Money : configuré côté serveur (MOBILE_MONEY_PRIMARY)</div>
                    <div className="pt-1 border-t border-white/15 space-y-1.5">
                      <span className="text-[#D4A537] font-semibold block">
                        Lien en direct de la Boutique :
                      </span>
                      <a
                        href={liveSiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline break-all hover:text-[#D4A537] block"
                      >
                        {liveSiteUrl}
                      </a>
                      <button
                        type="button"
                        onClick={handleCopyBoutiqueLink}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4A537] text-[#17231D] text-[11px] font-bold cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        {copiedBoutiqueLink ? 'Lien copié !' : 'Copier le lien'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 rounded-xl himara-panel-motion border border-[#17231D]/12 dark:border-white/12 overflow-hidden shadow-sm">
                  <div className="bg-[#1C1510] text-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#D4A537] flex items-center gap-1.5">
                        <Bot className="w-4 h-4" />
                        <span>
                          Studio Multi-IA Serveur · {activeAssistantConfig?.name || 'King'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#CFCBC0]">
                        {activeAssistantConfig?.enabled ?? kingConfig?.enabled
                          ? activeAssistantConfig?.role || 'Connecté au serveur IA (@google/genai)'
                          : 'Désactivé par l’administrateur'}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {aiAssistants.map((ag) => (
                        <button
                          key={ag.id}
                          type="button"
                          onClick={() => setSelectedAgentId(ag.id)}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                            (activeAssistantConfig?.id ?? 'king') === ag.id
                              ? 'bg-[#D4A537] text-[#17231D]'
                              : 'bg-white/10 text-[#E7E5DA] hover:bg-white/20'
                          }`}
                        >
                          {ag.name}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={handleResetKingConversation}
                        className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/10 text-[#CFCBC0] hover:bg-white/20 cursor-pointer"
                      >
                        Effacer
                      </button>
                    </div>
                  </div>

                  <div className="p-5 space-y-3 max-h-[320px] overflow-y-auto">
                    {kingMessages.map((m, idx) => (
                      <div
                        key={idx}
                        className={`p-3.5 rounded-xl text-xs leading-relaxed whitespace-pre-wrap ${
                          m.sender === 'king'
                            ? 'bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/30'
                            : 'bg-[#113B2B] text-white ml-8'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-[#113B2B] dark:text-[#D4A537]">
                            {m.sender === 'king' ? m.agentName || activeAssistantConfig?.name || 'King' : 'Vous'}
                          </span>
                          {m.sender === 'king' && (
                            <button
                              type="button"
                              onClick={() => {
                                try {
                                  void navigator.clipboard?.writeText(m.text);
                                } catch {
                                  // ignore clipboard error
                                }
                                setAgentCopiedIdx(idx);
                                window.setTimeout(() => setAgentCopiedIdx(null), 2500);
                              }}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#113B2B] dark:text-[#D4A537] hover:underline cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              {agentCopiedIdx === idx ? 'Copié' : 'Copier'}
                            </button>
                          )}
                        </div>
                        {m.text}
                        {m.executedTools && m.executedTools.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-[#D4A537]/25">
                            {m.executedTools.map((t, tIdx) => (
                              <span
                                key={`${t.name}-${tIdx}`}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#113B2B] text-[#D4A537] text-[10px] font-semibold"
                              >
                                <Mail className="w-3 h-3" />
                                {t.summary}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                    {agentLoading && (
                      <div className="p-3 rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/40 text-xs font-medium text-[#113B2B] dark:text-[#D4A537]">
                        {activeAssistantConfig?.name || 'King'} réfléchit sur le serveur Himara...
                      </div>
                    )}
                    {agentError && (
                      <div className="p-3 rounded-xl bg-red-950/90 text-red-100 border border-red-400/50 text-xs">
                        {agentError}
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={(e) => void handleAskKing(e)}
                    className="p-4 border-t border-[#17231D]/10 dark:border-white/10 flex gap-2"
                  >
                    <input
                      type="text"
                      value={kingQuestion}
                      onChange={(e) => setKingQuestion(e.target.value)}
                      placeholder={`Posez votre question à ${activeAssistantConfig?.name || 'King'} (boutique, code, paiements, Kiosque, App...)`}
                      className="flex-1 h-10 px-3.5 rounded-full border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                    />
                    <button
                      type="submit"
                      disabled={agentLoading}
                      className="inline-flex items-center gap-1.5 px-5 h-10 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Envoyer
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
        );
      })()}

      {/* LE FONDATEUR */}
      {route === 'founder' && (
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 overflow-hidden grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-5 min-h-[340px] md:min-h-[420px] bg-[#0B0D0C]">
            <ResilientImage
              src={FOUNDER_PHOTO_PATH}
              alt="Fabrice Mwepu — Fondateur de Himara Group"
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="md:col-span-7 p-7 md:p-10 space-y-4">
            <div className="text-xs font-bold text-[#D4A537]">
              HIMARA GROUP · L’OKAPI DU MONDE
            </div>
            <h1 className="font-display text-3xl font-bold">Fabrice Mwepu — Fondateur</h1>
            <p className="text-sm text-[#4F5B53] dark:text-[#DCE3DC] leading-relaxed">
              À l’origine de Himara Group, Fabrice Mwepu porte une ambition simple : réunir au sein
              d’une même boutique souveraine les créateurs d’applications (Himara App) et les
              auteurs, chercheurs, musiciens et artistes (Himara Kiosque), avec des moyens de
              paiement locaux immédiats.
            </p>
            <div className="pt-3 border-t border-[#17231D]/10 dark:border-white/10 text-xs space-y-2 font-mono">
              <div>
                Lien de la Boutique :{' '}
                <a
                  href={liveSiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#113B2B] dark:text-[#D4A537] underline break-all"
                >
                  {liveSiteUrl}
                </a>
              </div>
              <div>E-mail : himaragroup01@gmail.com · X : @HimaraGroup01</div>
            </div>
          </div>
        </div>
      )}

      {/* CONTACT */}
      {route === 'contact' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4">
            <h1 className="font-display text-3xl font-bold">Contacter Himara Group</h1>
            <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
              Pour toute question commerciale, technique ou partenariat éditorial, dans tous les
              pays et toutes les langues.
            </p>
            <div className="rounded-xl himara-panel-dark-motion text-white p-6 space-y-3 text-xs font-mono border border-[#D4A537]/50">
              <div>Courriel : himaragroup01@gmail.com</div>
              <div>Support / Mobile Money : configurés côté serveur</div>
              <div className="pt-2 border-t border-white/15 space-y-2">
                <div className="text-[#D4A537] font-bold font-sans text-xs">
                  Lien officiel de la Boutique en ligne :
                </div>
                <a
                  href={liveSiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-white underline hover:text-[#D4A537] break-all"
                >
                  <Store className="w-3.5 h-3.5 shrink-0 text-[#D4A537]" />
                  <span>{liveSiteUrl}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                <div className="flex flex-wrap gap-2 pt-1 font-sans">
                  <button
                    type="button"
                    onClick={handleCopyBoutiqueLink}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#D4A537] text-[#17231D] text-[11px] font-bold cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedBoutiqueLink ? 'Lien copié !' : 'Copier le lien de la Boutique'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('home')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/30 text-white text-[11px] font-semibold hover:bg-white/10 cursor-pointer"
                  >
                    Ouvrir l’accueil Boutique
                  </button>
                </div>
              </div>
            </div>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setContactError('');
              setContactSent(false);
              setContactBusy(true);
              try {
                const res = await safeFetchJson<{
                  dispatch?: { id?: string };
                  error?: string;
                }>(
                  '/api/comms/dispatch',
                  {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      channel: 'all',
                      subject: `Message Contact Boutique (${contactName.trim() || 'Client'})`,
                      senderName: contactName.trim(),
                      senderContact: contactEmail.trim(),
                      message: contactMessage.trim(),
                    }),
                  },
                  2,
                  16000
                );
                const data = res.data ?? {};
                if (!res.ok) {
                  setContactError(
                    res.errorMessage || data.error || 'Envoi impossible pour le moment.'
                  );
                  return;
                }
                setContactDispatchId(data.dispatch?.id || '');
                setContactSent(true);
                setContactMessage('');
              } catch {
                setContactError('Serveur de messagerie momentanément injoignable.');
              } finally {
                setContactBusy(false);
              }
            }}
            className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold">Envoyer un message (Relais serveur 24/7)</h2>
            <input
              type="text"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Votre nom"
              className="w-full h-10 px-3 rounded-lg border bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm"
            />
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="Votre e-mail"
              className="w-full h-10 px-3 rounded-lg border bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm"
            />
            <textarea
              rows={3}
              required
              value={contactMessage}
              onChange={(e) => setContactMessage(e.target.value)}
              placeholder="Votre message..."
              className="w-full p-3 rounded-lg border bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm"
            />
            <button
              type="submit"
              disabled={contactBusy}
              className="px-6 py-2.5 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {contactBusy ? 'Transmission...' : 'Envoyer vers himaragroup01@gmail.com & WhatsApp'}
            </button>
            {contactError && (
              <p className="text-xs font-semibold text-red-700 dark:text-red-400">
                {contactError}
              </p>
            )}
            {contactSent && (
              <p className="text-xs font-semibold text-[#113B2B] dark:text-[#D4A537]">
                Message enregistré et transmis sur le relais 24/7 (Réf. {contactDispatchId || 'OK'}).
              </p>
            )}
          </form>
        </div>
      )}

      {/* PAGE PUBLIQUE DE STATUT & PERMANENCE DES SERVEURS (24/7 · 99,9%+) */}
      {route === 'status' && (
        <div className="space-y-6">
          <div className="rounded-xl himara-panel-dark-motion text-white border border-[#D4A537]/55 p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D4A537]">
                <Server className="w-4 h-4" />
                <span>Permanence des serveurs · Disponibilité 24/24h, 7/7j</span>
              </div>
              <h1 className="font-display text-3xl font-bold">
                État en direct des services Himara Boutique
              </h1>
              <p className="text-xs sm:text-sm text-[#DCE3DC]">
                Cible de disponibilité {serviceStatus?.uptimeTarget || '99.9 %+'} · Mode dégradé actif
                (le catalogue public reste lisible en continu) · Protection SHA-256 &amp; sauvegardes chiffrées.
              </p>
            </div>
            <button
              type="button"
              disabled={statusLoading}
              onClick={() => void loadPermanenceStatus()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${statusLoading ? 'animate-spin' : ''}`} />
              Actualiser
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-1">
              <div className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">État global</div>
              <div className="text-lg font-bold text-[#113B2B] dark:text-[#D4A537] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                {serviceStatus?.status || 'Opérationnel'}
              </div>
              <div className="text-[11px] font-mono text-[#5B675F] dark:text-[#B4BEB7]">
                Uptime session : {serviceStatus?.uptimeSeconds ?? 0} s
              </div>
            </div>
            <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-1">
              <div className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">Passerelles Paiements</div>
              <div className="text-lg font-bold text-[#17231D] dark:text-white">
                {serviceStatus?.paymentsConnected ?? 8}/8 Actives
              </div>
              <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
                Mobile Money, Visa, Mastercard, PayPal
              </div>
            </div>
            <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-1">
              <div className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">Pont Courriel &amp; WhatsApp 24/7</div>
              <div className="text-lg font-bold text-[#17231D] dark:text-white">
                {commsStatus?.connected ? 'Connecté 24/7' : 'Vérification...'}
              </div>
              <div className="text-[11px] font-mono text-[#5B675F] dark:text-[#B4BEB7]">
                {serviceStatus?.officialEmail || 'himaragroup01@gmail.com'}
              </div>
            </div>
            <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-5 space-y-1">
              <div className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">Intégrité Audit &amp; Sauvegardes</div>
              <div className="text-lg font-bold text-[#113B2B] dark:text-[#D4A537] flex items-center gap-2">
                <Lock className="w-4 h-4" />
                {serviceStatus?.auditIntegrityOk !== false ? 'Chaîne SHA-256 intacte' : 'Vérification'}
              </div>
              <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
                Sauvegardes chiffrées : {serviceStatus?.backupCount ?? 0}
              </div>
            </div>
          </div>

          <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-6 space-y-3 text-xs">
            <h2 className="font-display text-lg font-bold">
              Plan de continuité et de reprise (Permanence 24h/24)
            </h2>
            <p className="text-[#4F5B53] dark:text-[#DCE3DC] leading-relaxed">
              • <strong>Mode dégradé automatique</strong> : le catalogue public et les fiches produits
              restent consultables même en cas de maintenance ciblée d’un module.
            </p>
            <p className="text-[#4F5B53] dark:text-[#DCE3DC] leading-relaxed">
              • <strong>Sauvegardes chiffrées AES-256-GCM &amp; tests de restauration</strong> : des
              instantanés complets chiffrés de la configuration, des publications, des comptes et du
              panneau Mweputite « VVIP Promax » sont conservés avec vérification cryptographique.
            </p>
            <p className="text-[#4F5B53] dark:text-[#DCE3DC] leading-relaxed">
              • <strong>Supervision &amp; alertes immédiates</strong> : toute modification critique ou
              tentative refusée déclenche une journalisation infalsifiable et une alerte vers{' '}
              <span className="font-mono">himaragroup01@gmail.com</span>.
            </p>
          </div>
        </div>
      )}

      {/* PAGES LÉGALES & CHARTE HIMARA GROUP */}
      {route === 'legal' && selectedLegal && (
        <div className="space-y-6">
          <div className="rounded-xl bg-[#113B2B] text-white border border-[#D4A537]/60 p-6 md:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <ResilientImage
                src={HIMARA_OFFICIAL_EMBLEM_PATH}
                alt="Emblème officiel Himara Group"
                fallbackTitle="H"
                className="w-16 h-16 rounded-full object-cover border-2 border-[#D4A537] shrink-0"
              />
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#D4A537]">
                  Himara Group · Règlement intérieur &amp; Contrats officiels
                </div>
                <h1 className="font-display text-2xl md:text-3xl font-bold">
                  Charte Juridique de Himara Boutique
                </h1>
                <p className="text-xs sm:text-sm text-[#DCE3DC] max-w-3xl leading-relaxed">
                  {HIMARA_GROUP_ENTITY_NOTICE}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={pdfBusySlug !== null}
              onClick={async () => {
                setPdfBusySlug('pack');
                try {
                  await downloadCompleteLegalPackPdf(legalPages);
                } finally {
                  setPdfBusySlug(null);
                }
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer shrink-0 disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              {pdfBusySlug === 'pack'
                ? 'Génération PDF...'
                : 'Télécharger le Dossier Complet (PDF)'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 space-y-1">
              {legalPages.map((p) => (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => onNavigate('legal', { legalSlug: p.slug })}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                    p.slug === selectedLegal.slug
                      ? 'bg-[#113B2B] text-white font-bold'
                      : 'hover:bg-[#FAF9F4] dark:hover:bg-white/10'
                  }`}
                >
                  {p.title}
                </button>
              ))}
            </div>

            <article className="lg:col-span-8 rounded-xl himara-panel-motion border border-[#D4A537]/50 p-6 md:p-8 space-y-6">
              <div className="pb-4 border-b border-[#17231D]/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="font-mono text-xs text-[#D4A537] mb-1">
                    {selectedLegal.version}
                    {selectedLegal.requireAcceptanceBeforeContract
                      ? ' · Validation par case à cocher obligatoire'
                      : ''}
                  </div>
                  <h2 className="font-display text-2xl md:text-3xl font-bold">
                    {selectedLegal.title}
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={pdfBusySlug !== null}
                  onClick={async () => {
                    setPdfBusySlug(selectedLegal.slug);
                    try {
                      await downloadLegalPagePdf(selectedLegal);
                    } finally {
                      setPdfBusySlug(null);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#113B2B] text-white text-xs font-bold cursor-pointer shrink-0 disabled:opacity-60"
                >
                  <FileText className="w-4 h-4 text-[#D4A537]" />
                  {pdfBusySlug === selectedLegal.slug
                    ? 'Génération PDF...'
                    : 'Télécharger ce document (PDF)'}
                </button>
              </div>

              {selectedLegal.sections.map((sec) => (
                <section key={sec.heading} className="space-y-2">
                  <h3 className="font-display text-lg font-bold text-[#113B2B] dark:text-[#D4A537]">
                    {sec.heading}
                  </h3>
                  <p className="text-sm text-[#4F5B53] dark:text-[#DCE3DC] leading-relaxed whitespace-pre-line">
                    {sec.body}
                  </p>
                </section>
              ))}

              <div className="pt-5 border-t border-[#17231D]/10 dark:border-white/10 rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/50 p-4 space-y-2 text-xs">
                <div className="font-bold text-[#113B2B] dark:text-[#D4A537]">
                  Clause de signature électronique officielle
                </div>
                <p className="text-[#4F5B53] dark:text-[#DCE3DC]">
                  Dans tous les tunnels de commande et formulaires partenaires de Himara Boutique, la
                  signature manuscrite est remplacée par la case à cocher placée à côté de la
                  mention : <strong>« {OFFICIAL_LEGAL_CHECKBOX_LABEL} »</strong>.
                </p>
              </div>
            </article>
          </div>
        </div>
      )}
    </div>
  );
}
