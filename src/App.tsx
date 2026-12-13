import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { StorefrontHome } from './components/StorefrontHome';
import { CatalogBranchView } from './components/CatalogBranchView';
import { ProductDetailView, CartCheckoutView } from './components/ProductAndCheckout';
import { PublishSelectView } from './components/PublishSelectView';
import { PublishAppForm } from './components/PublishAppForm';
import { PublishKiosqueForm } from './components/PublishKiosqueForm';
import { PublishEventForm } from './components/PublishEventForm';
import { PublishCustomFormView } from './components/PublishCustomFormView';
import { AdminSettingsView } from './components/AdminSettingsView';
import { SecondaryPagesView } from './components/SecondaryPagesView';
import { JobsHubView, type JobsSubTab } from './components/JobsHubView';
import { SiteFooter } from './components/SiteFooter';
import type {
  EmotionKey,
  TableauReactionsMap,
  UserEmotionsMap,
} from './components/TableauActionsBar';
import type { KwitiAgentRoute, KwitiTargetRoute } from './data/mrKwitiPrompts';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  configureFirebaseFromPublicConfig,
  getFirebaseAuthInstance,
  loadEdificeFromFirestore,
  saveEdificeToFirestore,
  signInWithHimaraGoogle,
  signOutFromHimara,
  testFirebaseConnection,
  type FirebasePublicClientConfig,
} from './firebase';
import {
  INITIAL_AI_ASSISTANTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_BRANCHES,
  INITIAL_CAROUSEL_BLOCKS,
  INITIAL_COMMISSIONS,
  INITIAL_CUSTOM_FORMS,
  INITIAL_DESIGN_CONFIG,
  INITIAL_FORM_FIELDS,
  INITIAL_LEGAL_PAGES,
  INITIAL_PASSERELLES,
  INITIAL_PAYMENT_METHODS,
  INITIAL_SELLER_SHOPS,
  INITIAL_SOCIAL_NETWORKS,
  INITIAL_STORE_ITEMS,
  INITIAL_SYSTEM_CONFIG,
  INITIAL_TUNNELS,
  INITIAL_USERS_SELLERS,
  INITIAL_JOB_OFFERS,
  INITIAL_JOB_APPLICATIONS,
} from './data/himaraInitialData';
import type {
  AiAssistantConfig,
  AuditLogEntry,
  BranchDefinition,
  CarouselBlockConfig,
  CommissionSettings,
  CustomFormDefinition,
  DesignConfig,
  EdificeSnapshot,
  FormFieldConfig,
  HeroGallerySlide,
  LegalPageContent,
  MemberAccountSummary,
  OrderReceipt,
  PageRoute,
  PartnerAcknowledgmentRecord,
  PasserelleItem,
  PaymentMethodConfig,
  PlatformRole,
  SellerShop,
  SocialNetworkConfig,
  StoreItem,
  SystemConfig,
  TunnelDefinition,
  UserSellerRecord,
  JobOffer,
  JobApplication,
  VvipPromaxSlot,
} from './types/himara';

import { OFFICIAL_BOUTIQUE_URL } from './data/globalLanguagesAndCountries';
import { OFFICIAL_LEGAL_CHECKBOX_LABEL } from './data/himaraLegalCharter';
import {
  getLiveBoutiqueUrl,
  safeFetchJson,
  sanitizeExternalUrl,
} from './utils/himaraHelpers';
import { downloadPartnerAcknowledgmentPdf } from './utils/himaraPdfGenerator';

const EDIFICE_STORAGE_KEY = 'himara_edifice_snapshot_v2';
const ORDERS_STORAGE_KEY = 'himara_orders_history_v1';
const USER_EMOTIONS_STORAGE_KEY = 'himara_user_emotions_v1';

function loadSavedUserEmotions(): UserEmotionsMap {
  try {
    const raw = localStorage.getItem(USER_EMOTIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as UserEmotionsMap) : {};
  } catch {
    return {};
  }
}

function loadSavedOrders(): OrderReceipt[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OrderReceipt[]) : [];
  } catch {
    return [];
  }
}

function loadSavedEdifice(): Partial<EdificeSnapshot> {
  try {
    const raw = localStorage.getItem(EDIFICE_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<EdificeSnapshot>;
  } catch {
    return {};
  }
}

function normalizeCarouselBlocksList(blocks?: CarouselBlockConfig[]): CarouselBlockConfig[] {
  if (!blocks || blocks.length === 0) return INITIAL_CAROUSEL_BLOCKS;
  const legacyMap: Record<string, string> = {
    'bloc-4-kiosque-pop': 'bloc-5-kiosque-books',
    'bloc-5-nouveautes': 'bloc-4-app-new',
    'bloc-6-selection': 'bloc-6-kiosque-other',
  };
  const remapped = blocks.map((b) => ({
    ...b,
    id: legacyMap[b.id] ?? b.id,
    visible: true,
  }));
  const merged = mergeEntitiesById(remapped, INITIAL_CAROUSEL_BLOCKS);
  const canonicalOrder = INITIAL_CAROUSEL_BLOCKS.map(
    (initBlock) => merged.find((m) => m.id === initBlock.id) ?? initBlock
  );
  const extraBlocks = merged.filter(
    (m) => !INITIAL_CAROUSEL_BLOCKS.some((ib) => ib.id === m.id)
  );
  return [...canonicalOrder, ...extraBlocks];
}

function normalizeSystemConfigValues(raw?: Partial<SystemConfig>): SystemConfig {
  const merged: SystemConfig = {
    ...INITIAL_SYSTEM_CONFIG,
    ...(raw ?? {}),
  };
  if (
    merged.heroTitle === 'Deux branches, une seule boutique' ||
    merged.heroTitle === 'Trois branches, une seule boutique'
  ) {
    merged.heroTitle = INITIAL_SYSTEM_CONFIG.heroTitle;
  }
  if (
    merged.heroSubtitle ===
      'Himara App pour les applications, Himara Kiosque pour les livres et les autres articles.' ||
    merged.heroSubtitle?.includes('Trois branches') ||
    !merged.heroSubtitle?.includes('Himara Événement')
  ) {
    merged.heroSubtitle = INITIAL_SYSTEM_CONFIG.heroSubtitle;
  }
  const order = merged.homeSectionOrder ?? INITIAL_SYSTEM_CONFIG.homeSectionOrder ?? [];
  const carouselsIdx = order.indexOf('carousels');
  const branchesIdx = order.indexOf('branches');
  if (carouselsIdx === -1 || (branchesIdx !== -1 && branchesIdx < carouselsIdx)) {
    merged.homeSectionOrder = INITIAL_SYSTEM_CONFIG.homeSectionOrder;
  }
  return merged;
}

function mergeEntitiesById<T extends { id: string }>(incoming: T[] = [], existing: T[] = []): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const entry of [...incoming, ...existing]) {
    if (!entry?.id || seen.has(entry.id)) continue;
    seen.add(entry.id);
    result.push(entry);
  }
  return result;
}

function normalizeBranchesList(savedBranches?: BranchDefinition[]): BranchDefinition[] {
  if (!savedBranches || savedBranches.length === 0) return INITIAL_BRANCHES;
  return mergeEntitiesById(savedBranches, INITIAL_BRANCHES);
}

function isLegacyNdotoSummary(text?: string): boolean {
  if (!text || !text.trim()) return true;
  return /Œuvre phare inaugurale|récit visionnaire|Himara Kiosque\s*:/i.test(text);
}

function isLegacyNdotoCover(url?: string): boolean {
  const clean = (url || '').trim();
  if (!clean) return true;
  return (
    clean === '/assets/aistudio/images__51__cef744fd.jpeg' ||
    clean === '/assets/aistudio/ndoto-couverture-placeholder.jpg' ||
    (!clean.startsWith('data:image/') &&
      clean !== '/assets/aistudio/ndoto-couverture-1600x2400_888f7043.png')
  );
}

function normalizeVvipPromaxSlots(
  slots: VvipPromaxSlot[],
  deletedIds: string[] = []
): VvipPromaxSlot[] {
  const deletedSet = new Set(deletedIds);
  const ndotoCanonical = INITIAL_STORE_ITEMS.find((i) => i.id === 'book-ndoto');
  const officialCover =
    ndotoCanonical?.coverImageUrl || '/assets/aistudio/ndoto-couverture-1600x2400_888f7043.png';
  const officialSummary =
    ndotoCanonical?.summary ||
    "Roman de Fabrice Mwepu (Himara Éditions) : « Et si c'était la réalité, qu'allais tu faire ? » Édition officielle certifiée et accès instantané.";

  const healed = slots
    .filter((slot) => !deletedSet.has(slot.itemId))
    .map((slot) => {
      const isNdoto =
        slot.itemId === 'book-ndoto' || slot.title.trim().toLowerCase() === 'ndoto';
      if (!isNdoto || slot.adminEditedAt) return slot;
      return {
        ...slot,
        itemId: 'book-ndoto',
        title: 'NDOTO',
        creator: 'Fabrice Mwepu',
        summary: isLegacyNdotoSummary(slot.summary) ? officialSummary : slot.summary,
        coverImageUrl: isLegacyNdotoCover(slot.coverImageUrl)
          ? officialCover
          : slot.coverImageUrl,
      };
    });

  return [
    ...healed.filter(
      (s) => s.itemId === 'book-ndoto' || s.title.trim().toLowerCase() === 'ndoto'
    ),
    ...healed.filter(
      (s) => s.itemId !== 'book-ndoto' && s.title.trim().toLowerCase() !== 'ndoto'
    ),
  ];
}

function normalizeStoreItemsList(
  savedItems?: StoreItem[],
  deletedIds: string[] = []
): StoreItem[] {
  const deletedSet = new Set(deletedIds);
  const rawList = (
    !savedItems || savedItems.length === 0
      ? INITIAL_STORE_ITEMS
      : mergeEntitiesById(savedItems, INITIAL_STORE_ITEMS)
  ).filter((entry) => !deletedSet.has(entry.id));

  const ndotoCanonical = INITIAL_STORE_ITEMS.find((i) => i.id === 'book-ndoto')!;
  let mergedNdoto: StoreItem | null = deletedSet.has('book-ndoto')
    ? null
    : { ...ndotoCanonical };
  const others: StoreItem[] = [];

  for (const entry of rawList) {
    const isNdoto =
      entry.id === 'book-ndoto' || entry.title.trim().toLowerCase() === 'ndoto';
    const healedStatus: StoreItem['status'] =
      !entry.status || (entry.status as string) === 'En examen' ? 'Publié' : entry.status;
    if (isNdoto && mergedNdoto) {
      if (entry.adminEditedAt) {
        mergedNdoto = { ...mergedNdoto, ...entry, id: 'book-ndoto', status: healedStatus };
        continue;
      }
      const resolvedCover = isLegacyNdotoCover(entry.coverImageUrl)
        ? ndotoCanonical.coverImageUrl
        : entry.coverImageUrl;
      const resolvedCreator = ndotoCanonical.creator;
      const resolvedSubtitle =
        !entry.subtitle ||
        entry.subtitle === 'Édition officielle Himara Kiosque · Publication inaugurale'
          ? ndotoCanonical.subtitle
          : entry.subtitle;
      const resolvedSummary = isLegacyNdotoSummary(entry.summary)
        ? ndotoCanonical.summary
        : entry.summary;
      const resolvedDescription =
        !entry.description ||
        /première publication officielle|récit visionnaire|Himara Group · Éditions Kiosque/i.test(
          entry.description
        )
          ? ndotoCanonical.description
          : entry.description;
      mergedNdoto = {
        ...mergedNdoto,
        ...entry,
        id: 'book-ndoto',
        code: ndotoCanonical.code || entry.code,
        title: 'NDOTO',
        subtitle: resolvedSubtitle,
        creator: resolvedCreator,
        summary: resolvedSummary,
        description: resolvedDescription,
        downloadLabel:
          !entry.downloadLabel || entry.downloadLabel.includes('placeholder')
            ? ndotoCanonical.downloadLabel
            : entry.downloadLabel,
        technicalSpecs: {
          ...(ndotoCanonical.technicalSpecs ?? {}),
          ...(entry.technicalSpecs ?? {}),
          Auteur: 'Fabrice Mwepu',
          Éditeur: 'Himara Éditions',
          Genre: 'Roman',
        },
        branch: entry.branch || 'kiosque',
        blocks: Array.from(
          new Set([
            ...(entry.blocks ?? []),
            'bloc-1-vvip',
            'bloc-2-vip',
            'bloc-5-kiosque-books',
          ])
        ),
        status:
          healedStatus === 'Refusé' || healedStatus === 'Retiré' ? healedStatus : 'Publié',
        coverImageUrl: resolvedCover,
      };
    } else {
      others.push({ ...entry, status: healedStatus });
    }
  }

  return mergedNdoto ? [mergedNdoto, ...others] : others;
}

function normalizeFormFieldsList(savedFields?: FormFieldConfig[]): FormFieldConfig[] {
  if (!savedFields || savedFields.length === 0) return INITIAL_FORM_FIELDS;
  return mergeEntitiesById(savedFields, INITIAL_FORM_FIELDS);
}

function normalizeTunnelsList(savedTunnels?: TunnelDefinition[]): TunnelDefinition[] {
  if (!savedTunnels || savedTunnels.length === 0) return INITIAL_TUNNELS;
  return mergeEntitiesById(savedTunnels, INITIAL_TUNNELS);
}

function normalizePasserellesList(savedPasserelles?: PasserelleItem[]): PasserelleItem[] {
  if (!savedPasserelles || savedPasserelles.length === 0) return INITIAL_PASSERELLES;
  return mergeEntitiesById(savedPasserelles, INITIAL_PASSERELLES);
}

const LIVE_PORTAL_URL = OFFICIAL_BOUTIQUE_URL;

function normalizeSocialNetworksList(savedNetworks?: SocialNetworkConfig[]): SocialNetworkConfig[] {
  const merged =
    savedNetworks && savedNetworks.length > 0
      ? mergeEntitiesById(savedNetworks, INITIAL_SOCIAL_NETWORKS)
      : INITIAL_SOCIAL_NETWORKS;
  return merged.map((net) => {
    const fallback = INITIAL_SOCIAL_NETWORKS.find((init) => init.id === net.id);
    const isBrokenLegacy =
      !net.url ||
      net.url.includes('t.me/+') ||
      net.url.includes('ais-pre-npsruob4fpax2qqllcey2z') ||
      net.url.includes('himaraboutique.app');
    const sanitized = sanitizeExternalUrl(net.url);
    const healedUrl =
      isBrokenLegacy || !sanitized ? fallback?.url || LIVE_PORTAL_URL : sanitized;
    return { ...net, url: healedUrl };
  });
}

function normalizePaymentMethodsList(savedMethods?: PaymentMethodConfig[]): PaymentMethodConfig[] {
  const merged =
    savedMethods && savedMethods.length > 0
      ? mergeEntitiesById(savedMethods, INITIAL_PAYMENT_METHODS)
      : INITIAL_PAYMENT_METHODS;
  return merged.map((pm) => {
    const fallback = INITIAL_PAYMENT_METHODS.find((init) => init.id === pm.id);
    const sanitized = sanitizeExternalUrl(pm.officialUrl);
    return {
      ...pm,
      officialUrl: sanitized || fallback?.officialUrl || LIVE_PORTAL_URL,
    };
  });
}

function normalizeJobOffersList(savedJobs?: JobOffer[]): JobOffer[] {
  if (!savedJobs || savedJobs.length === 0) return INITIAL_JOB_OFFERS;
  const merged = mergeEntitiesById(savedJobs, INITIAL_JOB_OFFERS);
  return merged.map((job) => {
    const rawSource = (job.sourceWebsiteUrl || '').trim();
    const isLegacyPlaceholder =
      /himaragroup\.com|kongotech\.cd/i.test(rawSource) ||
      rawSource === 'https://' ||
      rawSource === 'http://';
    return {
      ...job,
      sourceWebsiteUrl: isLegacyPlaceholder ? '' : sanitizeExternalUrl(rawSource),
    };
  });
}

function normalizeLegalPagesList(savedLegal?: LegalPageContent[]): LegalPageContent[] {
  const canonicalBySlug = new Map(INITIAL_LEGAL_PAGES.map((p) => [p.slug, p]));
  const rawList =
    savedLegal && savedLegal.length > 0 ? savedLegal : INITIAL_LEGAL_PAGES;
  const seen = new Set<string>();
  const combined: LegalPageContent[] = [];

  for (const page of rawList) {
    if (!page?.slug || seen.has(page.slug)) continue;
    seen.add(page.slug);
    const canonical = canonicalBySlug.get(page.slug);
    const resolvedPage =
      canonical && !(page.version || '').startsWith('v4.') ? canonical : page;
    combined.push({
      ...resolvedPage,
      sections: resolvedPage.sections.map((sec) => ({
        ...sec,
        body: sec.body
          .replace(/https?:\/\/(?:www\.)?himaraboutique\.app/gi, LIVE_PORTAL_URL)
          .replace(
            /https?:\/\/ais-pre-npsruob4fpax2qqllcey2z-710783641189\.europe-west2\.run\.app/gi,
            LIVE_PORTAL_URL
          ),
      })),
    });
  }

  for (const canonical of INITIAL_LEGAL_PAGES) {
    if (seen.has(canonical.slug)) continue;
    seen.add(canonical.slug);
    combined.push({
      ...canonical,
      sections: canonical.sections.map((sec) => ({
        ...sec,
        body: sec.body
          .replace(/https?:\/\/(?:www\.)?himaraboutique\.app/gi, LIVE_PORTAL_URL)
          .replace(
            /https?:\/\/ais-pre-npsruob4fpax2qqllcey2z-710783641189\.europe-west2\.run\.app/gi,
            LIVE_PORTAL_URL
          ),
      })),
    });
  }

  return combined;
}

export default function App() {
  const saved = loadSavedEdifice();

  const [activeRoute, setActiveRoute] = useState<PageRoute>('home');
  const [selectedItemId, setSelectedItemId] = useState<string>(INITIAL_STORE_ITEMS[0].id);
  const [activeLegalSlug, setActiveLegalSlug] = useState<string>('mentions-legales');
  const [activePaymentId, setActivePaymentId] = useState<string | undefined>(undefined);
  const [activeBranchId, setActiveBranchId] = useState<string>('app');
  const [activeCustomFormId, setActiveCustomFormId] = useState<string>('');
  const [activeShopSlug, setActiveShopSlug] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentRole, setCurrentRole] = useState<PlatformRole>('Visiteur');
  const [adminSessionToken, setAdminSessionToken] = useState<string>('');
  const [memberSessionToken, setMemberSessionToken] = useState<string>('');
  const [memberAccount, setMemberAccount] = useState<MemberAccountSummary | null>(null);
  const [activeKwitiRoute, setActiveKwitiRoute] = useState<KwitiAgentRoute>('auto');
  const [kwitiFocusNonce, setKwitiFocusNonce] = useState<number>(0);
  const [jobsInitialTab, setJobsInitialTab] = useState<JobsSubTab>('browse');
  const [selectedJobOfferId, setSelectedJobOfferId] = useState<string>('');
  const [paymentsServerConnected, setPaymentsServerConnected] = useState<boolean>(true);
  const [vvipPromaxSlots, setVvipPromaxSlots] = useState<VvipPromaxSlot[]>([]);
  const [reactionsMap, setReactionsMap] = useState<TableauReactionsMap>({});
  const [userEmotionsMap, setUserEmotionsMap] = useState<UserEmotionsMap>(loadSavedUserEmotions);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState<boolean>(false);
  const [paymentNotice, setPaymentNotice] = useState<string>('');
  const [publishSyncBanner, setPublishSyncBanner] = useState<{
    message: string;
    synced: boolean;
    partnerAck?: PartnerAcknowledgmentRecord;
    isError?: boolean;
  } | null>(null);

  // Complete mutable edifice state
  const [branches, setBranches] = useState<BranchDefinition[]>(
    normalizeBranchesList(saved.branches)
  );
  const [carouselBlocks, setCarouselBlocks] = useState<CarouselBlockConfig[]>(
    normalizeCarouselBlocksList(saved.carouselBlocks)
  );
  const [deletedItemIds, setDeletedItemIds] = useState<string[]>(
    Array.isArray(saved.deletedItemIds) ? saved.deletedItemIds : []
  );
  const [items, setItems] = useState<StoreItem[]>(
    normalizeStoreItemsList(saved.items, Array.isArray(saved.deletedItemIds) ? saved.deletedItemIds : [])
  );
  const [formFields, setFormFields] = useState<FormFieldConfig[]>(
    normalizeFormFieldsList(saved.formFields)
  );
  const [customForms, setCustomForms] = useState<CustomFormDefinition[]>(
    saved.customForms ?? INITIAL_CUSTOM_FORMS
  );
  const [tunnels, setTunnels] = useState<TunnelDefinition[]>(
    normalizeTunnelsList(saved.tunnels)
  );
  const [passerelles, setPasserelles] = useState<PasserelleItem[]>(
    normalizePasserellesList(saved.passerelles)
  );
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodConfig[]>(
    normalizePaymentMethodsList(saved.paymentMethods)
  );
  const [commissions, setCommissions] = useState<CommissionSettings>({
    ...INITIAL_COMMISSIONS,
    ...(saved.commissions ?? {}),
  });
  const [socialNetworks, setSocialNetworks] = useState<SocialNetworkConfig[]>(
    normalizeSocialNetworksList(saved.socialNetworks)
  );
  const [usersSellers, setUsersSellers] = useState<UserSellerRecord[]>(
    saved.usersSellers ?? INITIAL_USERS_SELLERS
  );
  const [sellerShops, setSellerShops] = useState<SellerShop[]>(
    saved.sellerShops && saved.sellerShops.length > 0
      ? mergeEntitiesById(saved.sellerShops, INITIAL_SELLER_SHOPS)
      : INITIAL_SELLER_SHOPS
  );
  const [jobOffers, setJobOffers] = useState<JobOffer[]>(
    normalizeJobOffersList(saved.jobOffers)
  );
  const [jobApplications, setJobApplications] = useState<JobApplication[]>(
    saved.jobApplications ?? INITIAL_JOB_APPLICATIONS
  );
  const [legalPages, setLegalPages] = useState<LegalPageContent[]>(
    normalizeLegalPagesList(saved.legalPages)
  );
  const [aiAssistants, setAiAssistants] = useState<AiAssistantConfig[]>(
    saved.aiAssistants ?? INITIAL_AI_ASSISTANTS
  );
  const [design, setDesign] = useState<DesignConfig>({
    ...INITIAL_DESIGN_CONFIG,
    ...(saved.design ?? {}),
  });
  const [system, setSystem] = useState<SystemConfig>(normalizeSystemConfigValues(saved.system));
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(
    saved.auditLogs ?? INITIAL_AUDIT_LOGS
  );

  // Cart & Orders (persisted across gateway redirects)
  const [cart, setCart] = useState<{ item: StoreItem; quantity: number }[]>([]);
  const [orders, setOrders] = useState<OrderReceipt[]>(loadSavedOrders);
  const [lastReceipt, setLastReceipt] = useState<OrderReceipt | null>(() => loadSavedOrders()[0] ?? null);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders.slice(0, 50)));
    } catch {
      // Ignore storage quota errors
    }
  }, [orders]);

  // Persist entire edifice to localStorage on every modification
  useEffect(() => {
    try {
      const snapshot: EdificeSnapshot = {
        branches,
        carouselBlocks,
        items,
        deletedItemIds,
        formFields,
        customForms,
        tunnels,
        passerelles,
        paymentMethods,
        commissions,
        socialNetworks,
        usersSellers,
        sellerShops,
        jobOffers,
        jobApplications,
        legalPages,
        aiAssistants,
        design,
        system,
        auditLogs,
      };
      localStorage.setItem(EDIFICE_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore storage quota errors
    }
  }, [
    branches,
    carouselBlocks,
    items,
    deletedItemIds,
    formFields,
    customForms,
    tunnels,
    passerelles,
    paymentMethods,
    commissions,
    socialNetworks,
    usersSellers,
    sellerShops,
    jobOffers,
    jobApplications,
    legalPages,
    aiAssistants,
    design,
    system,
    auditLogs,
  ]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', Boolean(design.darkMode));
    document.documentElement.setAttribute('data-font', design.fontPairing || 'fraunces-jakarta');
    document.documentElement.setAttribute(
      'data-smooth',
      design.smoothAnimations === false ? 'false' : 'true'
    );
  }, [design.darkMode, design.fontPairing, design.smoothAnimations]);

  useEffect(() => {
    if (system.seoTitle) {
      document.title = system.seoTitle;
    }
  }, [system.seoTitle]);

  const applyRemoteSnapshotMerge = (remote: Partial<EdificeSnapshot>) => {
    if (remote.branches?.length) setBranches(normalizeBranchesList(remote.branches));
    if (remote.carouselBlocks?.length) {
      setCarouselBlocks(normalizeCarouselBlocksList(remote.carouselBlocks));
    }
    const mergedDeleted = Array.from(
      new Set([...deletedItemIds, ...(remote.deletedItemIds ?? [])])
    );
    if (remote.deletedItemIds?.length) {
      setDeletedItemIds(mergedDeleted);
    }
    if (remote.items?.length) {
      setItems((prev) =>
        normalizeStoreItemsList(mergeEntitiesById(remote.items, prev), mergedDeleted)
      );
    }
    if (remote.sellerShops?.length) {
      setSellerShops((prev) => mergeEntitiesById(remote.sellerShops, prev));
    }
    if (remote.jobOffers?.length) {
      setJobOffers((prev) => normalizeJobOffersList(mergeEntitiesById(remote.jobOffers, prev)));
    }
    if (remote.jobApplications?.length) {
      setJobApplications((prev) => mergeEntitiesById(remote.jobApplications, prev));
    }
    if (remote.customForms?.length) setCustomForms(remote.customForms);
    if (remote.formFields?.length) setFormFields(normalizeFormFieldsList(remote.formFields));
    if (remote.tunnels?.length) setTunnels(normalizeTunnelsList(remote.tunnels));
    if (remote.passerelles?.length) setPasserelles(normalizePasserellesList(remote.passerelles));
    if (remote.paymentMethods?.length) {
      setPaymentMethods(normalizePaymentMethodsList(remote.paymentMethods));
    }
    if (remote.commissions) {
      setCommissions((prev) => ({ ...prev, ...remote.commissions }));
    }
    if (remote.socialNetworks?.length) {
      setSocialNetworks(normalizeSocialNetworksList(remote.socialNetworks));
    }
    if (remote.usersSellers?.length) {
      setUsersSellers((prev) => mergeEntitiesById(remote.usersSellers, prev));
    }
    if (remote.legalPages?.length) setLegalPages(normalizeLegalPagesList(remote.legalPages));
    if (remote.aiAssistants?.length) setAiAssistants(remote.aiAssistants);
    if (remote.design) setDesign((prev) => ({ ...prev, ...remote.design }));
    if (remote.system) setSystem(normalizeSystemConfigValues(remote.system));
  };

  const buildServerActorHeaders = (
    overrideAdminToken?: string,
    overrideMemberToken?: string
  ): Record<string, string> => {
    const headers: Record<string, string> = {};
    const adm = overrideAdminToken ?? adminSessionToken;
    const mem = overrideMemberToken ?? memberSessionToken;
    if (adm) {
      headers.Authorization = `Bearer ${adm}`;
    } else if (mem) {
      headers['x-himara-member-token'] = mem;
    }
    return headers;
  };

  const refreshPublicConfigFromServer = async (): Promise<
    Partial<FirebasePublicClientConfig> | null
  > => {
    const cfgRes = await safeFetchJson<{
      design?: Partial<DesignConfig>;
      system?: Partial<SystemConfig>;
      firebaseConfig?: Partial<FirebasePublicClientConfig> | null;
      paymentDisplay?: { mobileMoneyAccount?: string };
    }>('/api/config/public', undefined, 0);
    if (!cfgRes.ok || !cfgRes.data) return null;
    if (cfgRes.data.design) {
      setDesign((prev) => ({ ...prev, ...cfgRes.data!.design }));
    }
    if (cfgRes.data.system) {
      setSystem((prev) => normalizeSystemConfigValues({ ...prev, ...cfgRes.data!.system }));
    }
    if (cfgRes.data.paymentDisplay?.mobileMoneyAccount) {
      const mmAcc = cfgRes.data.paymentDisplay.mobileMoneyAccount;
      setPaymentMethods((prev) =>
        prev.map((pm) =>
          ['mpesa', 'illicocash', 'airtel', 'orange', 'afrimoney'].includes(pm.id) &&
          !pm.accountInfo
            ? { ...pm, accountInfo: mmAcc }
            : pm
        )
      );
    }
    if (cfgRes.data.firebaseConfig) {
      configureFirebaseFromPublicConfig(cfgRes.data.firebaseConfig);
    }
    return cfgRes.data.firebaseConfig ?? null;
  };

  const refreshCatalogFromServer = async (
    overrideAdminToken?: string,
    overrideMemberToken?: string
  ) => {
    const headers = buildServerActorHeaders(overrideAdminToken, overrideMemberToken);
    const res = await safeFetchJson<{
      items?: StoreItem[];
      sellerShops?: SellerShop[];
      jobOffers?: JobOffer[];
      deletedItemIds?: string[];
    }>('/api/catalog', Object.keys(headers).length ? { headers } : undefined, 0);
    if (!res.ok || !res.data) return;
    const serverCatalog = res.data;
    const serverDeleted = Array.isArray(serverCatalog.deletedItemIds)
      ? serverCatalog.deletedItemIds
      : deletedItemIds;
    if (Array.isArray(serverCatalog.deletedItemIds)) {
      setDeletedItemIds(serverDeleted);
      setVvipPromaxSlots((prev) => normalizeVvipPromaxSlots(prev, serverDeleted));
    }
    if (serverCatalog.items?.length) {
      setItems((prev) =>
        normalizeStoreItemsList(
          mergeEntitiesById(
            serverCatalog.items,
            prev.filter((i) => !serverCatalog.items!.some((si) => si.id === i.id))
          ),
          serverDeleted
        )
      );
    }
    if (serverCatalog.sellerShops?.length) {
      setSellerShops((prev) =>
        mergeEntitiesById(
          serverCatalog.sellerShops,
          prev.filter((s) => !serverCatalog.sellerShops!.some((ss) => ss.id === s.id))
        )
      );
    }
    if (serverCatalog.jobOffers?.length) {
      setJobOffers((prev) =>
        normalizeJobOffersList(
          mergeEntitiesById(
            serverCatalog.jobOffers,
            prev.filter((j) => !serverCatalog.jobOffers!.some((sj) => sj.id === j.id))
          )
        )
      );
    }
  };

  useEffect(() => {
    let active = true;
    let unsubscribeFirebase: (() => void) | undefined;

    const syncFromRemoteSilently = async () => {
      const currentAuth = getFirebaseAuthInstance();
      if (!currentAuth?.currentUser) return;
      try {
        const remote = await loadEdificeFromFirestore({ silent: true });
        if (active && remote && (remote.items?.length || remote.branches?.length)) {
          // Ne jamais laisser Firestore non vérifié écraser le thème verrouillé serveur
          const { design: _ignoredDesign, system: _ignoredSystem, ...safeRemote } = remote;
          applyRemoteSnapshotMerge(safeRemote);
        }
      } catch {
        // Ignore if Firestore rules require sign-in or offline
      }
    };

    const syncServerMeta = async () => {
      const [reactRes, payRes, vvipRes, meRes] = await Promise.all([
        safeFetchJson<{ reactions?: TableauReactionsMap }>('/api/reactions', undefined, 1),
        safeFetchJson<{ serverConnected?: boolean }>('/api/payments/status', undefined, 1),
        safeFetchJson<{ activeSlots?: VvipPromaxSlot[] }>('/api/vvip-promax', undefined, 1),
        safeFetchJson<{ account?: MemberAccountSummary }>('/api/accounts/me', undefined, 1),
      ]);
      if (!active) return;
      if (reactRes.ok && reactRes.data?.reactions) {
        setReactionsMap(reactRes.data.reactions);
      }
      if (payRes.ok && payRes.data) {
        setPaymentsServerConnected(payRes.data.serverConnected !== false);
      }
      if (vvipRes.ok && Array.isArray(vvipRes.data?.activeSlots)) {
        setVvipPromaxSlots(normalizeVvipPromaxSlots(vvipRes.data.activeSlots));
      }
      if (meRes.ok && meRes.data?.account) {
        const recovered = meRes.data.account;
        setMemberAccount(recovered);
        setMemberSessionToken((prev) => prev || 'cookie-session');
        if (recovered.status === 'Actif') {
          setCurrentRole((prev) => (prev === 'Administrateur' ? prev : recovered.role));
        }
      }
    };

    const initFirebaseObserver = (incomingCfg?: Partial<FirebasePublicClientConfig> | null) => {
      const resolvedAuth = incomingCfg
        ? configureFirebaseFromPublicConfig(incomingCfg)
        : getFirebaseAuthInstance();
      if (!resolvedAuth) {
        if (active) setFirebaseAuthReady(true);
        return;
      }
      unsubscribeFirebase = onAuthStateChanged(resolvedAuth, (user) => {
        setFirebaseUser(user);
        setFirebaseAuthReady(true);
        if (user) {
          void testFirebaseConnection();
          void syncFromRemoteSilently();
        }
      });
    };

    void refreshPublicConfigFromServer().then((fbCfg) => {
      if (active) initFirebaseObserver(fbCfg);
    });
    void refreshCatalogFromServer();
    void syncServerMeta();

    return () => {
      active = false;
      unsubscribeFirebase?.();
    };
  }, []);

  // Path & Hash deep-link router (/boutique/slug, #boutique/slug, /produit/id, /legal/slug, /emploi, etc.)
  useEffect(() => {
    const applyLocationRoute = () => {
      const rawHash = (window.location.hash || '').replace(/^#/, '').trim();
      const rawPath = (window.location.pathname || '').replace(/^\/+|\/+$/g, '').trim();
      const candidate = rawHash || rawPath;
      if (!candidate) return;
      const clean = candidate.replace(/^\/+/, '');
      const lower = clean.toLowerCase();

      if (lower.startsWith('boutique/')) {
        const slug = decodeURIComponent(clean.replace(/^boutique\//i, '').trim());
        if (slug) {
          setActiveShopSlug(slug);
          setActiveRoute('seller-space');
          window.scrollTo({ top: 0 });
        }
        return;
      }
      if (lower.startsWith('produit/') || lower.startsWith('item/')) {
        const itemId = decodeURIComponent(
          clean.replace(/^(produit|item)\//i, '').trim()
        );
        if (itemId) {
          setSelectedItemId(itemId);
          setActiveRoute('product-detail');
          window.scrollTo({ top: 0 });
        }
        return;
      }
      if (lower.startsWith('offre/')) {
        const offerId = decodeURIComponent(clean.replace(/^offre\//i, '').trim());
        if (offerId) {
          setSelectedJobOfferId(offerId);
          setJobsInitialTab('browse');
          setActiveRoute('jobs');
          window.scrollTo({ top: 0 });
        }
        return;
      }
      if (lower.startsWith('legal/')) {
        const slug = decodeURIComponent(clean.replace(/^legal\//i, '').trim());
        if (slug) {
          setActiveLegalSlug(slug);
          setActiveRoute('legal');
          window.scrollTo({ top: 0 });
        }
        return;
      }

      const routeMap: Record<string, PageRoute> = {
        app: 'app-branch',
        kiosque: 'kiosque-branch',
        evenement: 'event-branch',
        emploi: 'jobs',
        emplois: 'jobs',
        publier: 'publish-select',
        panier: 'cart',
        checkout: 'checkout',
        compte: 'account',
        account: 'account',
        boutiques: 'seller-space',
        vendeur: 'seller-space',
        developpeur: 'developer-space',
        aide: 'help-center',
        fondateur: 'founder',
        contact: 'contact',
        statut: 'status',
        'edifice-prive-himara': 'admin',
        admin: 'admin',
      };
      if (routeMap[lower]) {
        setActiveRoute(routeMap[lower]);
        window.scrollTo({ top: 0 });
      }
    };

    applyLocationRoute();
    window.addEventListener('hashchange', applyLocationRoute);
    window.addEventListener('popstate', applyLocationRoute);
    return () => {
      window.removeEventListener('hashchange', applyLocationRoute);
      window.removeEventListener('popstate', applyLocationRoute);
    };
  }, []);

  // Verify external payment gateway return (?payment_return=1&...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentReturn = params.get('payment_return');
    if (!paymentReturn) return;

    const orderId = params.get('order_id') || '';
    const orderToken = params.get('order_token') || '';
    const provider = params.get('provider') || '';
    const sessionId = params.get('session_id') || '';
    const ppToken = params.get('token') || '';
    const flwTxId = params.get('transaction_id') || '';

    const cleanUrl = `${window.location.pathname}${window.location.hash}`;
    window.history.replaceState({}, document.title, cleanUrl);

    if (paymentReturn === 'cancelled') {
      setPaymentNotice('Le paiement en ligne a été annulé. Votre panier reste intact.');
      setActiveRoute('checkout');
      return;
    }

    if (orderId && orderToken) {
      const query = new URLSearchParams({
        order_id: orderId,
        order_token: orderToken,
        provider,
        session_id: sessionId,
        token: ppToken,
        transaction_id: flwTxId,
      });
      void safeFetchJson<{
        order?: OrderReceipt;
        verified?: boolean;
        error?: string;
      }>(`/api/payments/verify-session?${query.toString()}`, undefined, 1).then((res) => {
        if (!res.ok || !res.data?.order) {
          setPaymentNotice(
            res.errorMessage || res.data?.error || 'Erreur lors de la vérification du paiement.'
          );
          setActiveRoute('checkout');
          return;
        }
        const verifiedOrder = res.data.order;
        setOrders((prev) => [verifiedOrder, ...prev.filter((o) => o.id !== verifiedOrder.id)]);
        setLastReceipt(verifiedOrder);
        if (res.data.verified) {
          setCart([]);
          setPaymentNotice('Paiement vérifié et confirmé par le serveur Himara.');
        } else {
          setPaymentNotice(
            'Commande retrouvée. Confirmez la référence ou finalisez la vérification.'
          );
        }
        setActiveRoute('checkout');
      });
    }
  }, []);

  const handleSyncEdificeToFirebase = async () => {
    const snapshot = handleExportSnapshot();
    const currentAuth = getFirebaseAuthInstance();
    await saveEdificeToFirestore(snapshot);
    appendAudit(
      'Firebase',
      'Synchronisation Firestore effectuée',
      `Himara Boutique (${firebaseUser?.email || currentAuth?.currentUser?.email || 'session active'})`
    );
  };

  const handleLoadEdificeFromFirebase = async () => {
    const remote = await loadEdificeFromFirestore();
    if (remote && remote.branches && remote.items) {
      applyRemoteSnapshotMerge(remote);
      appendAudit('Firebase', 'Chargement cloud effectué', 'Catalogue fusionné depuis Firestore.');
    }
    return Boolean(remote);
  };

  const tryAutoSaveCloud = async (overrides: Partial<EdificeSnapshot> = {}): Promise<boolean> => {
    const currentAuth = getFirebaseAuthInstance();
    if (!currentAuth?.currentUser) return false;
    try {
      const nextSnapshot: EdificeSnapshot = {
        ...handleExportSnapshot(),
        ...overrides,
      };
      await saveEdificeToFirestore(nextSnapshot);
      return true;
    } catch {
      return false;
    }
  };

  const appendAudit = (module: string, action: string, details: string) => {
    const now = new Date();
    const ts = `${now.toLocaleDateString('fr-FR')} · ${now.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: ts,
        actor: 'Fabrice Mwepu (Admin)',
        module,
        action,
        details,
      },
      ...prev,
    ]);
  };

  const handleNavigate = (
    route: PageRoute,
    opts?: {
      itemId?: string;
      legalSlug?: string;
      paymentId?: string;
      branchId?: string;
      customFormId?: string;
      shopSlug?: string;
      jobsTab?: JobsSubTab;
      jobOfferId?: string;
      skipScrollTop?: boolean;
    }
  ) => {
    if (opts?.itemId) setSelectedItemId(opts.itemId);
    if (opts?.legalSlug) setActiveLegalSlug(opts.legalSlug);
    if (opts?.paymentId) setActivePaymentId(opts.paymentId);
    if (opts?.branchId) setActiveBranchId(opts.branchId);
    if (opts?.customFormId) setActiveCustomFormId(opts.customFormId);
    if (opts?.shopSlug !== undefined) setActiveShopSlug(opts.shopSlug);
    else if (route !== 'seller-space') setActiveShopSlug('');
    if (opts?.jobsTab) setJobsInitialTab(opts.jobsTab);
    else if (route === 'jobs') setJobsInitialTab('browse');
    if (opts?.jobOfferId !== undefined) setSelectedJobOfferId(opts.jobOfferId);
    setActiveRoute(route);
    if (!opts?.skipScrollTop) {
      window.scrollTo({ top: 0, behavior: design.smoothAnimations ? 'smooth' : 'auto' });
    }
  };

  const handleOpenKwitiAgent = (targetRoute: KwitiTargetRoute) => {
    setActiveKwitiRoute(targetRoute);
    setKwitiFocusNonce((n) => n + 1);
    handleNavigate('help-center', { skipScrollTop: true });
  };

  const handleToggleEmotion = async (targetId: string, emotion: EmotionKey) => {
    const prevSelected = userEmotionsMap[targetId] ?? [];
    const currentlyActive = prevSelected.includes(emotion);
    const delta = currentlyActive ? -1 : 1;
    const nextSelected = currentlyActive
      ? prevSelected.filter((e) => e !== emotion)
      : [...prevSelected, emotion];

    const nextUserMap: UserEmotionsMap = {
      ...userEmotionsMap,
      [targetId]: nextSelected,
    };
    setUserEmotionsMap(nextUserMap);
    try {
      localStorage.setItem(USER_EMOTIONS_STORAGE_KEY, JSON.stringify(nextUserMap));
    } catch {
      // Ignore storage quota errors
    }

    setReactionsMap((prev) => {
      const currentCounts = { ...(prev[targetId] ?? {}) };
      const updated = Math.max(0, (currentCounts[emotion] ?? 0) + delta);
      return {
        ...prev,
        [targetId]: {
          ...currentCounts,
          [emotion]: updated,
        },
      };
    });

    const res = await safeFetchJson<{ counts?: Record<string, number> }>(
      '/api/reactions/toggle',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId, emotion, active: !currentlyActive, delta }),
      },
      0
    );
    if (res.ok && res.data?.counts) {
      setReactionsMap((prev) => ({
        ...prev,
        [targetId]: res.data!.counts as Partial<Record<EmotionKey, number>>,
      }));
    }
  };

  const handleAddToCart = (item: StoreItem, goCheckout = false) => {
    setCart((prev) => {
      const existing = prev.find((e) => e.item.id === item.id);
      if (existing) {
        return prev.map((e) =>
          e.item.id === item.id ? { ...e, quantity: e.quantity + 1 } : e
        );
      }
      return [...prev, { item, quantity: 1 }];
    });
    if (goCheckout) {
      setLastReceipt(null);
      handleNavigate('checkout');
    }
  };

  const handleUpdateQuantity = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((e) =>
          e.item.id === itemId ? { ...e, quantity: Math.max(0, e.quantity + delta) } : e
        )
        .filter((e) => e.quantity > 0)
    );
  };

  const handleRemoveCartItem = (itemId: string) => {
    setCart((prev) => prev.filter((e) => e.item.id !== itemId));
  };

  const handleCompletePayment = async (
    buyerName: string,
    buyerContact: string,
    method: PaymentMethodConfig,
    legalAccepted = true
  ): Promise<void> => {
    setPaymentNotice('');
    const res = await safeFetchJson<{
      order?: OrderReceipt;
      checkoutUrl?: string;
      error?: string;
    }>(
      '/api/payments/create-session',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyerName: buyerName.trim() || memberAccount?.name || 'Client Himara',
          buyerContact:
            buyerContact.trim() || memberAccount?.phone || memberAccount?.email || '',
          buyerEmail: buyerContact.includes('@')
            ? buyerContact.trim()
            : memberAccount?.email || firebaseUser?.email || '',
          paymentMethodId: method.id,
          paymentMethodName: method.name,
          beneficiary: `${method.beneficiary} (${method.accountInfo})`,
          legalAccepted: Boolean(legalAccepted),
          legalAgreementText: OFFICIAL_LEGAL_CHECKBOX_LABEL,
          returnOrigin: getLiveBoutiqueUrl(OFFICIAL_BOUTIQUE_URL),
          items: cart.map((e) => ({
            itemId: e.item.id,
            title: e.item.title,
            branch: e.item.branch,
            quantity: e.quantity,
            priceUsd: e.item.priceUsd,
            downloadLabel: e.item.downloadLabel,
          })),
        }),
      },
      2,
      20000
    );

    if (!res.ok || !res.data?.order) {
      throw new Error(
        res.errorMessage ||
          res.data?.error ||
          'Impossible de créer la commande sur le serveur.'
      );
    }

    const receipt = res.data.order;
    setOrders((prev) => [receipt, ...prev.filter((o) => o.id !== receipt.id)]);
    setLastReceipt(receipt);
    appendAudit(
      'Paiements',
      `Commande serveur (${receipt.id}) · ${receipt.status || 'Enregistrée'}`,
      `${receipt.buyerName} · ${receipt.totalUsd.toFixed(2)} $ via ${method.name}`
    );

    if (res.data.checkoutUrl) {
      window.location.assign(res.data.checkoutUrl);
      return;
    }

    setCart([]);
  };

  const handleConfirmTransferProof = async (
    orderId: string,
    orderToken: string,
    transactionRef: string,
    contact: string
  ): Promise<void> => {
    const res = await safeFetchJson<{ order?: OrderReceipt; error?: string }>(
      '/api/payments/confirm-transfer',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          orderToken,
          transactionRef,
          buyerContact: contact,
        }),
      },
      2,
      20000
    );
    if (!res.ok || !res.data?.order) {
      throw new Error(
        res.errorMessage ||
          res.data?.error ||
          'Échec de l’envoi de la référence au serveur.'
      );
    }
    const updatedOrder = res.data.order;
    setOrders((prev) => [updatedOrder, ...prev.filter((o) => o.id !== updatedOrder.id)]);
    setLastReceipt(updatedOrder);
    appendAudit(
      'Paiements',
      `Preuve soumise (${updatedOrder.id})`,
      `Réf : ${updatedOrder.transactionRef || transactionRef}`
    );
  };

  const handleRefreshOrderStatus = async (orderId: string, orderToken: string): Promise<void> => {
    const res = await safeFetchJson<{ order?: OrderReceipt; error?: string }>(
      `/api/orders/${encodeURIComponent(orderId)}?order_token=${encodeURIComponent(orderToken)}`,
      undefined,
      2,
      15000
    );
    if (!res.ok || !res.data?.order) {
      throw new Error(res.errorMessage || res.data?.error || 'Actualisation impossible.');
    }
    const refreshedOrder = res.data.order;
    setOrders((prev) => [refreshedOrder, ...prev.filter((o) => o.id !== refreshedOrder.id)]);
    setLastReceipt(refreshedOrder);
  };

  const handleRenewVvipPromax = async (slotId: string): Promise<void> => {
    const actorHeaders = buildServerActorHeaders();
    const res = await safeFetchJson<{
      ok?: boolean;
      slot?: VvipPromaxSlot;
      state?: { activeSlots?: VvipPromaxSlot[] };
      error?: string;
    }>(
      '/api/vvip-promax/renew',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...actorHeaders },
        body: JSON.stringify({ slotId }),
      },
      1
    );
    if (!res.ok || !res.data?.slot) {
      throw new Error(
        res.errorMessage ||
          res.data?.error ||
          'Connectez-vous en tant que membre validé ou Administrateur pour renouveler ce créneau.'
      );
    }
    if (Array.isArray(res.data.state?.activeSlots)) {
      setVvipPromaxSlots(normalizeVvipPromaxSlots(res.data.state.activeSlots));
    } else {
      const refreshed = res.data.slot;
      setVvipPromaxSlots((prev) =>
        normalizeVvipPromaxSlots([refreshed, ...prev.filter((s) => s.id !== refreshed.id)])
      );
    }
    appendAudit(
      'Mweputite VVIP Promax',
      `Renouvellement +7 jours : ${res.data.slot.title}`,
      `Renouvellement n°${res.data.slot.renewalCount}`
    );
  };

  const prependLocalVvipPromaxSlot = (entry: {
    itemId: string;
    title: string;
    creator: string;
    branch: string;
    category: string;
    summary: string;
    priceUsd: number;
    priceLabel?: string;
    coverImageUrl?: string;
    externalUrl?: string;
  }) => {
    const now = Date.now();
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    setVvipPromaxSlots((prev) => {
      if (prev.some((s) => s.itemId === entry.itemId)) return prev;
      const newSlot: VvipPromaxSlot = {
        id: `promax-${entry.itemId}`,
        itemId: entry.itemId,
        title: entry.title,
        creator: entry.creator || 'Partenaire Himara',
        branch: entry.branch,
        category: entry.category || 'Nouvelle œuvre',
        summary: entry.summary || 'Nouvelle publication mise en lumière dans Mweputite « VVIP Promax ».',
        priceUsd: Number.isFinite(entry.priceUsd) ? entry.priceUsd : 0,
        priceLabel: entry.priceLabel || (entry.priceUsd === 0 ? 'Gratuit' : `${entry.priceUsd.toFixed(2)} $`),
        coverImageUrl: entry.coverImageUrl || '/assets/aistudio/images__56__34bbe7d6.jpeg',
        externalUrl: entry.externalUrl,
        publishedAt: new Date(now).toISOString(),
        promoStartedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + weekMs).toISOString(),
        renewalCount: 0,
        lockedNonEvict: true,
      };
      return [newSlot, ...prev];
    });
  };

  const syncItemToServer = async (
    item: StoreItem
  ): Promise<{
    ok: boolean;
    sanctioned?: boolean;
    status?: StoreItem['status'];
    item?: StoreItem;
    error?: string;
  }> => {
    const actorHeaders = buildServerActorHeaders();
    const res = await safeFetchJson<{
      sanctioned?: boolean;
      error?: string;
      status?: StoreItem['status'];
      item?: StoreItem;
      vvipPromax?: { activeSlots?: VvipPromaxSlot[] };
    }>(
      '/api/catalog/item',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...actorHeaders },
        body: JSON.stringify(item),
      },
      0
    );
    if (res.ok) {
      if (Array.isArray(res.data?.vvipPromax?.activeSlots)) {
        setVvipPromaxSlots(normalizeVvipPromaxSlots(res.data.vvipPromax.activeSlots));
      }
      return {
        ok: true,
        status: res.data?.status ?? item.status,
        item: res.data?.item,
      };
    }
    return {
      ok: false,
      sanctioned: Boolean(res.data?.sanctioned),
      error: res.errorMessage || res.data?.error,
    };
  };

  const syncShopToServer = async (
    shop: SellerShop
  ): Promise<{
    ok: boolean;
    sanctioned?: boolean;
    status?: SellerShop['status'];
    shop?: SellerShop;
    error?: string;
  }> => {
    const actorHeaders = buildServerActorHeaders();
    const res = await safeFetchJson<{
      sanctioned?: boolean;
      error?: string;
      status?: SellerShop['status'];
      shop?: SellerShop;
      vvipPromax?: { activeSlots?: VvipPromaxSlot[] };
    }>(
      '/api/catalog/shop',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...actorHeaders },
        body: JSON.stringify(shop),
      },
      0
    );
    if (res.ok) {
      if (Array.isArray(res.data?.vvipPromax?.activeSlots)) {
        setVvipPromaxSlots(normalizeVvipPromaxSlots(res.data.vvipPromax.activeSlots));
      }
      return {
        ok: true,
        status: res.data?.status ?? shop.status,
        shop: res.data?.shop,
      };
    }
    return {
      ok: false,
      sanctioned: Boolean(res.data?.sanctioned),
      error: res.errorMessage || res.data?.error,
    };
  };

  const syncJobToServer = async (
    offer: JobOffer
  ): Promise<{
    ok: boolean;
    sanctioned?: boolean;
    status?: JobOffer['status'];
    offer?: JobOffer;
    error?: string;
  }> => {
    const actorHeaders = buildServerActorHeaders();
    const res = await safeFetchJson<{
      sanctioned?: boolean;
      error?: string;
      status?: JobOffer['status'];
      offer?: JobOffer;
      vvipPromax?: { activeSlots?: VvipPromaxSlot[] };
    }>(
      '/api/catalog/job',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...actorHeaders },
        body: JSON.stringify(offer),
      },
      0
    );
    if (res.ok) {
      if (Array.isArray(res.data?.vvipPromax?.activeSlots)) {
        setVvipPromaxSlots(normalizeVvipPromaxSlots(res.data.vvipPromax.activeSlots));
      }
      return {
        ok: true,
        status: res.data?.status ?? offer.status,
        offer: res.data?.offer,
      };
    }
    return {
      ok: false,
      sanctioned: Boolean(res.data?.sanctioned),
      error: res.errorMessage || res.data?.error,
    };
  };

  const resolveBranchDisplayName = (branchId: string): string => {
    if (branchId === 'app') return 'Himara App';
    if (branchId === 'kiosque') return 'Himara Kiosque';
    if (branchId === 'evenement') return 'Himara Événement';
    if (branchId === 'emplois') return 'Himara Emplois';
    return branches.find((b) => b.id === branchId)?.name || 'Branche sur mesure';
  };

  const handlePublishNewItem = (newItem: StoreItem) => {
    const isAdminActor = Boolean(adminSessionToken);
    const isActiveMember = memberAccount?.status === 'Actif' && Boolean(memberSessionToken);

    if (!isAdminActor && !isActiveMember) {
      setPublishSyncBanner({
        synced: false,
        isError: true,
        message: memberAccount
          ? `Votre compte est actuellement « ${memberAccount.status} ». Attendez la validation par l’Administrateur avant de pouvoir publier.`
          : 'Publication réservée aux membres validés ou à l’Administrateur : veuillez vous inscrire / connecter dans « Mon compte ».',
      });
      handleNavigate('account');
      return;
    }

    const enforcedStatus: StoreItem['status'] = isAdminActor
      ? newItem.status === 'Brouillon'
        ? 'Brouillon'
        : 'Publié'
      : newItem.status === 'Brouillon'
        ? 'Brouillon'
        : 'En attente';

    const governedItem: StoreItem = {
      ...newItem,
      status: enforcedStatus,
      ownerAccountId: memberAccount?.id,
      ownerEmail: memberAccount?.email,
    };

    const nextItems = [governedItem, ...items.filter((i) => i.id !== governedItem.id)];
    setItems(nextItems);

    if (enforcedStatus === 'Publié') {
      prependLocalVvipPromaxSlot({
        itemId: governedItem.id,
        title: governedItem.title,
        creator: governedItem.creator,
        branch: governedItem.branch,
        category: governedItem.category,
        summary: governedItem.summary,
        priceUsd: governedItem.priceUsd,
        priceLabel: governedItem.priceLabel,
        coverImageUrl: governedItem.coverImageUrl,
      });
    }

    appendAudit(
      'Contenus',
      `Soumission (${enforcedStatus}) : ${governedItem.title}`,
      `Branche ${governedItem.branch} · Prix ${governedItem.priceLabel}`
    );

    if (enforcedStatus === 'Publié') {
      handleNavigate('product-detail', { itemId: governedItem.id });
    } else {
      handleNavigate('account');
    }

    const branchName = resolveBranchDisplayName(governedItem.branch);
    const ack: PartnerAcknowledgmentRecord = {
      id: `ack-${governedItem.id}`,
      referenceCode: `ACC-PUB-${governedItem.code}-${Date.now().toString().slice(-4)}`,
      dateTime: new Date().toLocaleString('fr-FR'),
      partnerName: governedItem.creator || 'Partenaire Himara',
      country: governedItem.country,
      branchId: governedItem.branch,
      branchName,
      operationType: `Publication d’article / œuvre (${branchName})`,
      itemTitle: governedItem.title,
      identifierOrIsbn: governedItem.sha256OrIsbn,
      commissionFormula: `Formule ${governedItem.commissionRate}% plateforme (${100 - governedItem.commissionRate}% net partenaire)`,
      legalClauseSigned: OFFICIAL_LEGAL_CHECKBOX_LABEL,
      status:
        enforcedStatus === 'Publié'
          ? 'Enregistré & publié automatiquement (Administrateur)'
          : `Soumis avec statut « ${enforcedStatus} » (en attente d’approbation Administrateur)`,
      summaryNote: `Publication soumise sous le Règlement intérieur général et le contrat de partenariat ${branchName} de Himara Boutique (Himara Group).`,
    };

    void Promise.all([
      syncItemToServer(governedItem),
      tryAutoSaveCloud({ items: nextItems }),
    ]).then(([serverRes]) => {
      if (!serverRes.ok) {
        setItems((prev) => prev.filter((i) => i.id !== governedItem.id));
        setVvipPromaxSlots((prev) => prev.filter((s) => s.itemId !== governedItem.id));
        if (serverRes.sanctioned) {
          appendAudit(
            'Sanction automatique',
            `Publication bloquée : ${governedItem.title}`,
            serverRes.error || 'Non-conformité détectée par le serveur Himara.'
          );
        }
        setPublishSyncBanner({
          synced: false,
          isError: true,
          message:
            serverRes.error ||
            'Publication refusée par le serveur Himara.',
        });
        return;
      }

      if (serverRes.item) {
        setItems((prev) =>
          prev.map((it) => (it.id === governedItem.id ? { ...it, ...serverRes.item } : it))
        );
      }

      const finalStatus = serverRes.status || enforcedStatus;
      setPublishSyncBanner({
        synced: true,
        partnerAck: ack,
        message:
          finalStatus === 'Publié'
            ? `« ${governedItem.title} » est publié immédiatement par l’Administrateur et apparaît pour 7 jours dans Mweputite « VVIP Promax ».`
            : `« ${governedItem.title} » a été envoyé avec le statut « ${finalStatus} ». Vous recevrez une notification dès validation par l’Administrateur.`,
      });
    });
  };

  const handleAdminUpdateItem = async (updatedItem: StoreItem) => {
    if (currentRole !== 'Administrateur' || !adminSessionToken) {
      throw new Error('Connexion Administrateur 2FA requise pour modifier cette publication.');
    }
    const res = await safeFetchJson<{
      ok?: boolean;
      error?: string;
      item?: StoreItem;
      vvipPromax?: { activeSlots?: VvipPromaxSlot[] };
    }>(
      `/api/admin/catalog/item/${encodeURIComponent(updatedItem.id)}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSessionToken}`,
        },
        body: JSON.stringify(updatedItem),
      },
      0
    );
    if (!res.ok || !res.data?.item) {
      throw new Error(
        res.errorMessage || res.data?.error || 'Impossible de sauvegarder la modification sur le serveur.'
      );
    }
    const savedItem = res.data.item;
    const nextDeleted = deletedItemIds.filter((id) => id !== savedItem.id);
    setDeletedItemIds(nextDeleted);
    let nextItemsSnapshot: StoreItem[] = [];
    setItems((prev) => {
      const merged = prev.some((i) => i.id === savedItem.id)
        ? prev.map((i) => (i.id === savedItem.id ? { ...i, ...savedItem } : i))
        : [savedItem, ...prev];
      nextItemsSnapshot = normalizeStoreItemsList(merged, nextDeleted);
      return nextItemsSnapshot;
    });
    if (Array.isArray(res.data.vvipPromax?.activeSlots)) {
      setVvipPromaxSlots(normalizeVvipPromaxSlots(res.data.vvipPromax.activeSlots, nextDeleted));
    }
    appendAudit(
      'Administration Publications',
      `Modification fiche : ${savedItem.title}`,
      `${savedItem.creator} · Statut ${savedItem.status}`
    );
    setPublishSyncBanner({
      synced: true,
      message: `Publication « ${savedItem.title} » modifiée et synchronisée avec Mweputite « VVIP Promax ».`,
    });
    void tryAutoSaveCloud({ items: nextItemsSnapshot, deletedItemIds: nextDeleted });
  };

  const handleAdminDeleteItem = async (itemId: string) => {
    if (currentRole !== 'Administrateur' || !adminSessionToken) {
      throw new Error('Connexion Administrateur 2FA requise pour supprimer cette publication.');
    }
    const targetItem = items.find((i) => i.id === itemId);
    const res = await safeFetchJson<{
      ok?: boolean;
      error?: string;
      deletedId?: string;
      deletedItemIds?: string[];
      vvipPromax?: { activeSlots?: VvipPromaxSlot[] };
    }>(
      `/api/admin/catalog/item/${encodeURIComponent(itemId)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${adminSessionToken}`,
        },
      },
      0
    );
    if (!res.ok) {
      throw new Error(
        res.errorMessage || res.data?.error || 'Impossible de supprimer cette publication.'
      );
    }
    const nextDeleted = Array.isArray(res.data?.deletedItemIds)
      ? res.data.deletedItemIds
      : Array.from(new Set([...deletedItemIds, itemId]));
    setDeletedItemIds(nextDeleted);
    const nextItems = items.filter((i) => i.id !== itemId);
    setItems(nextItems);
    setCart((prev) => prev.filter((c) => c.item.id !== itemId));
    if (Array.isArray(res.data?.vvipPromax?.activeSlots)) {
      setVvipPromaxSlots(normalizeVvipPromaxSlots(res.data.vvipPromax.activeSlots, nextDeleted));
    } else {
      setVvipPromaxSlots((prev) => prev.filter((s) => s.itemId !== itemId));
    }
    appendAudit(
      'Administration Publications',
      `Suppression définitive : ${targetItem?.title || itemId}`,
      `Identifiant ${itemId} retiré du catalogue et de Mweputite « VVIP Promax ».`
    );
    setPublishSyncBanner({
      synced: true,
      message: `Publication « ${targetItem?.title || itemId} » supprimée définitivement.`,
    });
    void tryAutoSaveCloud({ items: nextItems, deletedItemIds: nextDeleted });
    if (nextItems[0]) {
      setSelectedItemId(nextItems[0].id);
    }
    if (targetItem?.branch === 'app') handleNavigate('app-branch');
    else if (targetItem?.branch === 'kiosque') handleNavigate('kiosque-branch');
    else if (targetItem?.branch === 'evenement') handleNavigate('event-branch');
    else handleNavigate('home');
  };

  const handleAddHeroGallerySlides = (slides: HeroGallerySlide[]) => {
    if (!slides || slides.length === 0) return;
    setSystem((prev) => ({
      ...prev,
      heroGalleryImages: [
        ...slides,
        ...(prev.heroGalleryImages ?? INITIAL_SYSTEM_CONFIG.heroGalleryImages ?? []),
      ],
    }));
    appendAudit(
      'Architecture',
      `${slides.length} image(s) ajoutée(s) à l’espace vert`,
      slides.map((s) => s.caption).join(', ')
    );
  };

  const handleAddReview = (itemId: string, author: string, rating: number, comment: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const nextReviews = [
          {
            id: `rev-${Date.now()}`,
            author,
            date: new Date().toLocaleDateString('fr-FR'),
            rating,
            comment,
          },
          ...item.reviews,
        ];
        return {
          ...item,
          reviews: nextReviews,
          reviewCount: item.reviewCount + 1,
        };
      })
    );
  };

  const handleExportSnapshot = (): EdificeSnapshot => ({
    branches,
    carouselBlocks,
    items,
    deletedItemIds,
    formFields,
    customForms,
    tunnels,
    passerelles,
    paymentMethods,
    commissions,
    socialNetworks,
    usersSellers,
    sellerShops,
    jobOffers,
    jobApplications,
    legalPages,
    aiAssistants,
    design,
    system,
    auditLogs,
  });

  const handleImportSnapshot = (snap: EdificeSnapshot) => {
    const nextDeleted = Array.isArray(snap.deletedItemIds) ? snap.deletedItemIds : [];
    setDeletedItemIds(nextDeleted);
    setBranches(normalizeBranchesList(snap.branches));
    setCarouselBlocks(normalizeCarouselBlocksList(snap.carouselBlocks));
    setItems(normalizeStoreItemsList(snap.items, nextDeleted));
    setFormFields(normalizeFormFieldsList(snap.formFields));
    setCustomForms(snap.customForms ?? []);
    setTunnels(normalizeTunnelsList(snap.tunnels));
    setPasserelles(normalizePasserellesList(snap.passerelles));
    setPaymentMethods(normalizePaymentMethodsList(snap.paymentMethods));
    setCommissions(snap.commissions ?? INITIAL_COMMISSIONS);
    setSocialNetworks(normalizeSocialNetworksList(snap.socialNetworks));
    setUsersSellers(snap.usersSellers);
    if (snap.sellerShops) setSellerShops(snap.sellerShops);
    if (snap.jobOffers) setJobOffers(normalizeJobOffersList(snap.jobOffers));
    if (snap.jobApplications) setJobApplications(snap.jobApplications);
    setLegalPages(normalizeLegalPagesList(snap.legalPages));
    setAiAssistants(snap.aiAssistants);
    setDesign(snap.design);
    setSystem(normalizeSystemConfigValues(snap.system));
    appendAudit('Système', 'Restauration JSON effectuée', 'Édifice complet restauré.');
  };

  const handleResetFactory = () => {
    localStorage.removeItem(EDIFICE_STORAGE_KEY);
    setDeletedItemIds([]);
    setBranches(INITIAL_BRANCHES);
    setCarouselBlocks(INITIAL_CAROUSEL_BLOCKS);
    setItems(INITIAL_STORE_ITEMS);
    setFormFields(INITIAL_FORM_FIELDS);
    setCustomForms(INITIAL_CUSTOM_FORMS);
    setTunnels(INITIAL_TUNNELS);
    setPasserelles(INITIAL_PASSERELLES);
    setPaymentMethods(INITIAL_PAYMENT_METHODS);
    setCommissions(INITIAL_COMMISSIONS);
    setSocialNetworks(INITIAL_SOCIAL_NETWORKS);
    setUsersSellers(INITIAL_USERS_SELLERS);
    setSellerShops(INITIAL_SELLER_SHOPS);
    setJobOffers(INITIAL_JOB_OFFERS);
    setJobApplications(INITIAL_JOB_APPLICATIONS);
    setLegalPages(INITIAL_LEGAL_PAGES);
    setAiAssistants(INITIAL_AI_ASSISTANTS);
    setDesign(INITIAL_DESIGN_CONFIG);
    setSystem(INITIAL_SYSTEM_CONFIG);
    setAuditLogs(INITIAL_AUDIT_LOGS);
  };

  const selectedItem = items.find((i) => i.id === selectedItemId) ?? items[0];
  const totalCartCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);
  const currentBranchId =
    activeRoute === 'app-branch'
      ? 'app'
      : activeRoute === 'kiosque-branch'
        ? 'kiosque'
        : activeRoute === 'event-branch'
          ? 'evenement'
          : activeBranchId;
  const activeCustomForm =
    customForms.find((cf) => cf.id === activeCustomFormId) ?? customForms[0];

  const fontClass =
    design.fontPairing === 'jakarta-mono' ? 'font-sans tracking-tight' : 'font-sans';

  return (
    <div
      className={`min-h-screen flex flex-col bg-[#F4F3EB] text-[#17231D] dark:bg-[#0E1713] dark:text-[#F2F0E6] ${fontClass}`}
    >
      <Navbar
        activeRoute={activeRoute}
        activeBranchId={activeBranchId}
        branches={branches}
        items={items}
        onNavigate={(r, opts) => handleNavigate(r, opts)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        cartCount={totalCartCount}
        currentRole={currentRole}
        system={system}
        design={design}
      />

      {system.maintenanceMode && activeRoute !== 'admin' && (
        <div className="bg-[#1C1510] text-[#D4A537] px-4 py-2.5 text-center text-xs font-semibold border-b border-[#D4A537]/40">
          {system.maintenanceMessage}{' '}
          <button
            type="button"
            onClick={() => handleNavigate('status')}
            className="underline ml-2 cursor-pointer"
          >
            Voir le statut du service (24/7)
          </button>
        </div>
      )}

      {publishSyncBanner && (
        <div
          className={`px-4 py-2.5 text-xs font-medium border-b flex flex-wrap items-center justify-center gap-3 ${
            publishSyncBanner.isError
              ? 'bg-red-900 text-white border-red-400'
              : publishSyncBanner.synced
                ? 'bg-[#113B2B] text-[#F4F3EB] border-[#D4A537]/50'
                : 'bg-[#1C1510] text-[#F4F3EB] border-[#D4A537]/60'
          }`}
        >
          <span>{publishSyncBanner.message}</span>
          {publishSyncBanner.partnerAck && (
            <button
              type="button"
              onClick={() => void downloadPartnerAcknowledgmentPdf(publishSyncBanner.partnerAck!)}
              className="px-3.5 py-1 rounded-full bg-[#D4A537] text-[#17231D] font-bold cursor-pointer"
            >
              Télécharger l&apos;Accusé de réception (PDF)
            </button>
          )}
          {!publishSyncBanner.isError && (
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white font-semibold cursor-pointer"
            >
              Voir sur l&apos;accueil
            </button>
          )}
          {!publishSyncBanner.synced && !publishSyncBanner.isError && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await signInWithHimaraGoogle();
                  const ok = await tryAutoSaveCloud();
                  setPublishSyncBanner({
                    synced: ok,
                    partnerAck: publishSyncBanner.partnerAck,
                    message: ok
                      ? 'Synchronisation Google / Himara Cloud réussie : vos publications sont visibles partout.'
                      : 'Compte connecté. Ouvrez Réglages Admin ou republiez pour forcer l’envoi.',
                  });
                } catch {
                  // user closed popup
                }
              }}
              className="px-3.5 py-1 rounded-full bg-[#D4A537] text-[#17231D] font-bold cursor-pointer"
            >
              Connecter Google &amp; synchroniser
            </button>
          )}
          <button
            type="button"
            onClick={() => setPublishSyncBanner(null)}
            className="underline opacity-80 hover:opacity-100 cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      <main className="flex-1">
        {activeRoute === 'home' && (
          <StorefrontHome
            system={system}
            design={design}
            branches={branches}
            carouselBlocks={carouselBlocks}
            items={items}
            tunnels={tunnels}
            passerelles={passerelles}
            paymentMethods={paymentMethods}
            socialNetworks={socialNetworks}
            legalPages={legalPages}
            sellerShops={sellerShops}
            currentRole={currentRole}
            reactionsMap={reactionsMap}
            userEmotionsMap={userEmotionsMap}
            paymentsServerConnected={paymentsServerConnected}
            vvipPromaxSlots={vvipPromaxSlots}
            onRenewVvipPromax={handleRenewVvipPromax}
            onToggleEmotion={handleToggleEmotion}
            onAddToCart={(item) => handleAddToCart(item, false)}
            onOpenKwitiAgent={handleOpenKwitiAgent}
            onNavigate={handleNavigate}
          />
        )}

        {(activeRoute === 'app-branch' ||
          activeRoute === 'kiosque-branch' ||
          activeRoute === 'event-branch' ||
          activeRoute === 'custom-branch') && (
          <CatalogBranchView
            branch={currentBranchId}
            branchDef={branches.find((b) => b.id === currentBranchId)}
            carouselBlocks={carouselBlocks}
            design={design}
            currency={system.defaultCurrency}
            items={items}
            searchQuery={searchQuery}
            reactionsMap={reactionsMap}
            userEmotionsMap={userEmotionsMap}
            onToggleEmotion={handleToggleEmotion}
            onSearchChange={setSearchQuery}
            onNavigate={handleNavigate}
            onAddToCart={(item) => handleAddToCart(item, false)}
          />
        )}

        {activeRoute === 'product-detail' && selectedItem && (
          <ProductDetailView
            item={selectedItem}
            allItems={items}
            branches={branches}
            currency={system.defaultCurrency}
            orders={orders}
            reactionsMap={reactionsMap}
            userEmotionsMap={userEmotionsMap}
            isAdminAuthenticated={
              currentRole === 'Administrateur' && Boolean(adminSessionToken)
            }
            onAdminUpdateItem={handleAdminUpdateItem}
            onAdminDeleteItem={handleAdminDeleteItem}
            onToggleEmotion={handleToggleEmotion}
            onNavigate={handleNavigate}
            onAddToCart={handleAddToCart}
            onAddReview={handleAddReview}
          />
        )}

        {(activeRoute === 'cart' || activeRoute === 'checkout') && (
          <CartCheckoutView
            mode={activeRoute}
            cart={cart}
            paymentMethods={paymentMethods}
            branches={branches}
            currency={system.defaultCurrency}
            initialPaymentId={activePaymentId}
            lastReceipt={lastReceipt}
            paymentNotice={paymentNotice}
            defaultBuyerName={memberAccount?.name || firebaseUser?.displayName || ''}
            defaultBuyerContact={
              memberAccount?.phone || memberAccount?.email || firebaseUser?.email || ''
            }
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveCartItem}
            onCompletePayment={handleCompletePayment}
            onConfirmTransferProof={handleConfirmTransferProof}
            onRefreshOrderStatus={handleRefreshOrderStatus}
            onNavigate={handleNavigate}
          />
        )}

        {activeRoute === 'publish-select' && (
          <PublishSelectView
            customForms={customForms}
            onNavigate={(r, opts) => handleNavigate(r, opts)}
          />
        )}

        {activeRoute === 'publish-app' && (
          <PublishAppForm
            customFields={formFields}
            commissions={commissions}
            onSubmitItem={handlePublishNewItem}
            onAddHeroGallerySlides={handleAddHeroGallerySlides}
            onNavigate={handleNavigate}
          />
        )}

        {activeRoute === 'publish-kiosque' && (
          <PublishKiosqueForm
            customFields={formFields}
            commissions={commissions}
            onSubmitItem={handlePublishNewItem}
            onAddHeroGallerySlides={handleAddHeroGallerySlides}
            onNavigate={handleNavigate}
          />
        )}

        {activeRoute === 'publish-event' && (
          <PublishEventForm
            customFields={formFields}
            commissions={commissions}
            onSubmitItem={handlePublishNewItem}
            onAddHeroGallerySlides={handleAddHeroGallerySlides}
            onNavigate={handleNavigate}
          />
        )}

        {activeRoute === 'publish-custom' && activeCustomForm && (
          <PublishCustomFormView
            formDef={activeCustomForm}
            fields={formFields}
            onSubmitItem={handlePublishNewItem}
            onAddHeroGallerySlides={handleAddHeroGallerySlides}
            onNavigate={handleNavigate}
          />
        )}

        {activeRoute === 'admin' && (
          <AdminSettingsView
            adminSessionToken={adminSessionToken}
            onSetAdminSessionToken={(token) => {
              setAdminSessionToken(token);
              if (token) {
                setCurrentRole('Administrateur');
                void refreshCatalogFromServer(token);
              } else {
                setCurrentRole(memberAccount?.status === 'Actif' ? memberAccount.role : 'Visiteur');
              }
            }}
            onReloadPublicConfig={async () => {
              await refreshPublicConfigFromServer();
            }}
            onRefreshServerCatalog={() => refreshCatalogFromServer(adminSessionToken)}
            onRefreshVvipPromax={async () => {
              const res = await safeFetchJson<{ activeSlots?: VvipPromaxSlot[] }>(
                '/api/vvip-promax',
                undefined,
                0
              );
              if (res.ok && Array.isArray(res.data?.activeSlots)) {
                setVvipPromaxSlots(normalizeVvipPromaxSlots(res.data.activeSlots));
              }
            }}
            onBulkPublishedToPublic={({ items: nextItems, sellerShops: nextShops, jobOffers: nextJobs, activeSlots }) => {
              if (nextItems?.length) setItems(normalizeStoreItemsList(nextItems));
              if (nextShops?.length) setSellerShops(mergeEntitiesById(nextShops, INITIAL_SELLER_SHOPS));
              if (nextJobs?.length) setJobOffers(normalizeJobOffersList(nextJobs));
              if (Array.isArray(activeSlots)) setVvipPromaxSlots(normalizeVvipPromaxSlots(activeSlots));
              appendAudit(
                'Modération',
                'Publication publique globale (démarrant par NDOTO)',
                'Toutes les publications existantes ont été rendues publiques et placées dans Mweputite « VVIP Promax ».'
              );
            }}
            branches={branches}
            formFields={formFields}
            customForms={customForms}
            carouselBlocks={carouselBlocks}
            items={items}
            sellerShops={sellerShops}
            jobOffers={jobOffers}
            tunnels={tunnels}
            passerelles={passerelles}
            paymentMethods={paymentMethods}
            commissions={commissions}
            socialNetworks={socialNetworks}
            usersSellers={usersSellers}
            legalPages={legalPages}
            design={design}
            aiAssistants={aiAssistants}
            system={system}
            auditLogs={auditLogs}
            onSetBranches={(next, log) => {
              setBranches(next);
              if (log) appendAudit('Branches', log, 'Modification structurelle');
            }}
            onSetFormFields={(next, log) => {
              setFormFields(next);
              if (log) appendAudit('Formulaires', log, 'Constructeur de formulaires');
            }}
            onSetCustomForms={(next, log) => {
              setCustomForms(next);
              if (log) appendAudit('Formulaires', log, 'Gestion formulaires personnalisés');
            }}
            onSetCarouselBlocks={(next, log) => {
              setCarouselBlocks(next);
              if (log) appendAudit('Carrousels', log, 'Configuration accueil');
            }}
            onSetItems={(next, log) => {
              const existingIds = new Set(items.map((it) => it.id));
              const newlyAdded = next.filter(
                (it) => !existingIds.has(it.id) && it.status === 'Publié'
              );
              setItems(next);
              for (const added of newlyAdded) {
                prependLocalVvipPromaxSlot({
                  itemId: added.id,
                  title: added.title,
                  creator: added.creator,
                  branch: added.branch,
                  category: added.category,
                  summary: added.summary,
                  priceUsd: added.priceUsd,
                  priceLabel: added.priceLabel,
                  coverImageUrl: added.coverImageUrl,
                });
                void syncItemToServer(added);
              }
              if (log) appendAudit('Contenus', log, 'Modération / édition');
            }}
            onSetTunnels={(next, log) => {
              setTunnels(next);
              if (log) appendAudit('Tunnels', log, 'Parcours boutique');
            }}
            onSetPasserelles={(next, log) => {
              setPasserelles(next);
              if (log) appendAudit('Passerelles', log, 'Liens inter-rubriques');
            }}
            onSetPaymentMethods={(next, log) => {
              setPaymentMethods(next);
              if (log) appendAudit('Paiements', log, 'Moyens de règlement');
            }}
            onSetCommissions={(next, log) => {
              setCommissions(next);
              if (log) appendAudit('Commissions', log, 'Taux et retraits');
            }}
            onSetSocialNetworks={(next, log) => {
              setSocialNetworks(next);
              if (log) appendAudit('Réseaux', log, 'Canaux officiels');
            }}
            onSetUsersSellers={(next, log) => {
              setUsersSellers(next);
              if (log) appendAudit('Utilisateurs', log, 'Comptes et vendeurs');
            }}
            onSetLegalPages={(next, log) => {
              setLegalPages(next);
              if (log) appendAudit('Légal', log, 'Règlements et versions');
            }}
            onSetDesign={(next, log) => {
              if (!adminSessionToken) return;
              setDesign(next);
              void safeFetchJson('/api/admin/config/save', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${adminSessionToken}`,
                },
                body: JSON.stringify({ design: next, note: log || 'Modification apparence Admin' }),
              }, 0);
              if (log) appendAudit('Design', log, 'Apparence du site');
            }}
            onSetAiAssistants={(next, log) => {
              setAiAssistants(next);
              if (log) appendAudit('IA', log, 'Wonder, Boss et King');
            }}
            onSetSystem={(next, log) => {
              if (!adminSessionToken) return;
              setSystem(next);
              void safeFetchJson('/api/admin/config/save', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${adminSessionToken}`,
                },
                body: JSON.stringify({ system: next, note: log || 'Modification système Admin' }),
              }, 0);
              if (log) appendAudit('Système', log, 'Paramètres globaux');
            }}
            onExportSnapshot={handleExportSnapshot}
            onImportSnapshot={handleImportSnapshot}
            onResetFactory={handleResetFactory}
            firebaseUser={firebaseUser}
            onSyncEdificeToFirebase={handleSyncEdificeToFirebase}
            onLoadEdificeFromFirebase={handleLoadEdificeFromFirebase}
            onPublishAllChanges={() => {
              if (adminSessionToken) {
                void safeFetchJson('/api/admin/config/save', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${adminSessionToken}`,
                  },
                  body: JSON.stringify({
                    design,
                    system,
                    note: 'Publication globale Administrateur',
                  }),
                }, 0);
              }
              appendAudit(
                'Système',
                'Publication globale effectuée',
                'Toutes les modifications de l’édifice sont actives et sauvegardées.'
              );
            }}
          />
        )}

        {(activeRoute === 'account' ||
          activeRoute === 'seller-space' ||
          activeRoute === 'developer-space' ||
          activeRoute === 'help-center' ||
          activeRoute === 'founder' ||
          activeRoute === 'contact' ||
          activeRoute === 'status' ||
          activeRoute === 'legal') && (
          <SecondaryPagesView
            route={activeRoute}
            currentRole={currentRole}
            memberAccount={memberAccount}
            memberSessionToken={memberSessionToken}
            onMemberSessionChange={(token, account) => {
              setMemberSessionToken(token);
              setMemberAccount(account);
              if (adminSessionToken) {
                setCurrentRole('Administrateur');
              } else if (account && account.status === 'Actif') {
                setCurrentRole(account.role);
                void refreshCatalogFromServer(undefined, token);
              } else {
                setCurrentRole('Visiteur');
              }
            }}
            firebaseUser={firebaseUser}
            firebaseAuthReady={firebaseAuthReady}
            onFirebaseGoogleSignIn={signInWithHimaraGoogle}
            onFirebaseSignOut={signOutFromHimara}
            orders={orders}
            legalPages={legalPages}
            activeLegalSlug={activeLegalSlug}
            aiAssistants={aiAssistants}
            initialKwitiRoute={activeKwitiRoute}
            kwitiFocusNonce={kwitiFocusNonce}
            sellerShops={sellerShops}
            initialShopSlug={activeShopSlug}
            items={items}
            jobOffers={jobOffers}
            branches={branches}
            paymentMethods={paymentMethods}
            currency={system.defaultCurrency}
            jobOffersCount={jobOffers.length}
            onCreateSellerShop={(shop) => {
              const isAdminActor = Boolean(adminSessionToken);
              const isActiveMember =
                memberAccount?.status === 'Actif' && Boolean(memberSessionToken);
              if (!isAdminActor && !isActiveMember) {
                setPublishSyncBanner({
                  synced: false,
                  isError: true,
                  message:
                    'Ouverture de boutique réservée aux membres validés ou à l’Administrateur. Connectez-vous dans « Mon compte ».',
                });
                handleNavigate('account');
                return;
              }
              const governedShop: SellerShop = {
                ...shop,
                status: isAdminActor ? 'Ouverte' : 'En attente',
                ownerAccountId: memberAccount?.id,
              };
              const nextShops = [governedShop, ...sellerShops];
              setSellerShops(nextShops);
              if (governedShop.status === 'Ouverte') {
                prependLocalVvipPromaxSlot({
                  itemId: `shop:${governedShop.slug}`,
                  title: governedShop.shopName,
                  creator: governedShop.ownerName,
                  branch: 'boutique',
                  category: governedShop.specialty || 'Boutique officielle',
                  summary:
                    governedShop.tagline ||
                    `Nouvelle boutique officielle ouverte sur Himara Boutique (#boutique/${governedShop.slug}).`,
                  priceUsd: 0,
                  priceLabel: 'Boutique en ligne',
                  coverImageUrl: governedShop.bannerUrl || governedShop.logoUrl,
                });
              }
              appendAudit(
                'Boutiques vendeurs',
                `Boutique (${governedShop.status}) : ${governedShop.shopName}`,
                `${governedShop.ownerName} · #boutique/${governedShop.slug}`
              );
              void syncShopToServer(governedShop).then((res) => {
                if (!res.ok) {
                  setSellerShops((prev) => prev.filter((s) => s.id !== governedShop.id));
                  setVvipPromaxSlots((prev) =>
                    prev.filter((s) => s.itemId !== `shop:${governedShop.slug}`)
                  );
                  setPublishSyncBanner({
                    synced: false,
                    isError: true,
                    message: res.error || 'Boutique refusée par le serveur.',
                  });
                } else {
                  setPublishSyncBanner({
                    synced: true,
                    message:
                      governedShop.status === 'Ouverte'
                        ? `Boutique « ${governedShop.shopName} » ouverte et affichée dans Mweputite « VVIP Promax ».`
                        : `Boutique « ${governedShop.shopName} » soumise avec le statut « En attente » de validation Administrateur.`,
                  });
                }
              });
              void tryAutoSaveCloud({ sellerShops: nextShops });
            }}
            onPublishAiStarterItems={(starterItems) => {
              if (!starterItems.length) return;
              const isAdminActor = Boolean(adminSessionToken);
              const isActiveMember =
                memberAccount?.status === 'Actif' && Boolean(memberSessionToken);
              if (!isAdminActor && !isActiveMember) return;

              const governedStarters = starterItems.map((st) => ({
                ...st,
                status: (isAdminActor ? 'Publié' : 'En attente') as StoreItem['status'],
                ownerAccountId: memberAccount?.id,
                ownerEmail: memberAccount?.email,
              }));
              const nextItems = [...governedStarters, ...items];
              setItems(nextItems);
              for (const starter of governedStarters) {
                if (starter.status === 'Publié') {
                  prependLocalVvipPromaxSlot({
                    itemId: starter.id,
                    title: starter.title,
                    creator: starter.creator,
                    branch: starter.branch,
                    category: starter.category,
                    summary: starter.summary,
                    priceUsd: starter.priceUsd,
                    priceLabel: starter.priceLabel,
                    coverImageUrl: starter.coverImageUrl,
                  });
                }
                void syncItemToServer(starter).then((res) => {
                  if (!res.ok) {
                    setItems((prev) => prev.filter((i) => i.id !== starter.id));
                    setVvipPromaxSlots((prev) => prev.filter((s) => s.itemId !== starter.id));
                  }
                });
              }
              void tryAutoSaveCloud({ items: nextItems });
            }}
            onNavigate={handleNavigate}
            onSubmitSellerApplication={(name, email, phone, specialty) => {
              setUsersSellers((prev) => [
                {
                  id: `u-${Date.now()}`,
                  name,
                  email,
                  phone,
                  role: 'Vendeur',
                  status: 'En attente',
                  appliedAt: new Date().toLocaleDateString('fr-FR'),
                  specialty,
                },
                ...prev,
              ]);
              appendAudit(
                'Vendeurs',
                'Nouvelle demande vendeur reçue',
                `${name} (${email}) — en file d’examen`
              );
            }}
          />
        )}
        {activeRoute === 'jobs' && (
          <JobsHubView
            key={`jobs-${jobsInitialTab}`}
            jobOffers={jobOffers}
            jobApplications={jobApplications}
            carouselBlocks={carouselBlocks}
            design={design}
            initialTab={jobsInitialTab}
            initialSelectedOfferId={selectedJobOfferId}
            reactionsMap={reactionsMap}
            userEmotionsMap={userEmotionsMap}
            onToggleEmotion={handleToggleEmotion}
            firebaseUser={firebaseUser}
            firebaseAuthReady={firebaseAuthReady}
            onFirebaseGoogleSignIn={signInWithHimaraGoogle}
            onFirebaseSignOut={signOutFromHimara}
            onCreateJobOffer={(offer) => {
              const isAdminActor = Boolean(adminSessionToken);
              const isActiveMember =
                memberAccount?.status === 'Actif' && Boolean(memberSessionToken);
              if (!isAdminActor && !isActiveMember) {
                setPublishSyncBanner({
                  synced: false,
                  isError: true,
                  message:
                    'Publication d’offre réservée aux membres validés ou à l’Administrateur. Connectez-vous dans « Mon compte ».',
                });
                handleNavigate('account');
                return;
              }
              const governedOffer: JobOffer = {
                ...offer,
                status: isAdminActor ? 'Publiée' : 'En attente',
                ownerAccountId: memberAccount?.id,
              };
              const nextOffers = [governedOffer, ...jobOffers];
              setJobOffers(nextOffers);
              if (governedOffer.status === 'Publiée') {
                prependLocalVvipPromaxSlot({
                  itemId: `job:${governedOffer.id}`,
                  title: governedOffer.title,
                  creator: governedOffer.companyName || 'Recruteur Himara Emplois',
                  branch: 'emplois',
                  category: governedOffer.contractType
                    ? `Emploi · ${governedOffer.contractType}`
                    : 'Himara Emplois',
                  summary:
                    governedOffer.summary ||
                    governedOffer.description?.slice(0, 260) ||
                    'Nouvelle opportunité publiée sur Himara Emplois.',
                  priceUsd: 0,
                  priceLabel: governedOffer.salaryMin
                    ? `${governedOffer.salaryMin}${governedOffer.salaryMax ? `–${governedOffer.salaryMax}` : ''} ${governedOffer.salaryCurrency}`
                    : 'Offre d’emploi',
                  coverImageUrl:
                    governedOffer.posterImages?.[0]?.dataUrl ||
                    governedOffer.posterImages?.[0]?.externalUrl ||
                    governedOffer.externalPosterUrl ||
                    governedOffer.companyLogoUrl,
                  externalUrl: governedOffer.sourceWebsiteUrl,
                });
              }
              appendAudit(
                'Emplois',
                `Offre (${governedOffer.status}) : ${governedOffer.title}`,
                `${governedOffer.companyName} (${governedOffer.companyEmail}) · ${governedOffer.referenceCode}`
              );
              void syncJobToServer(governedOffer).then((res) => {
                if (!res.ok) {
                  setJobOffers((prev) => prev.filter((j) => j.id !== governedOffer.id));
                  setVvipPromaxSlots((prev) =>
                    prev.filter((s) => s.itemId !== `job:${governedOffer.id}`)
                  );
                  setPublishSyncBanner({
                    synced: false,
                    isError: true,
                    message: res.error || 'Offre bloquée par le serveur.',
                  });
                } else {
                  setPublishSyncBanner({
                    synced: true,
                    message:
                      governedOffer.status === 'Publiée'
                        ? `Offre « ${governedOffer.title} » publiée et visible dans Mweputite « VVIP Promax ».`
                        : `Offre « ${governedOffer.title} » soumise avec le statut « En attente » de validation Administrateur.`,
                  });
                }
              });
              void tryAutoSaveCloud({ jobOffers: nextOffers });
            }}
            onSubmitJobApplication={(application) => {
              const nextApplications = [application, ...jobApplications];
              setJobApplications(nextApplications);
              appendAudit(
                'Emplois',
                `Candidature reçue (${application.dossierNumber})`,
                `${application.fullName} → ${application.jobTitle}`
              );
              void tryAutoSaveCloud({ jobApplications: nextApplications });
            }}
            onNavigate={(r, opts) => handleNavigate(r, opts)}
          />
        )}
      </main>

      {system.showFooter !== false && (
        <SiteFooter
          system={system}
          socialNetworks={socialNetworks}
          legalPages={legalPages}
          onNavigate={(r, opts) => handleNavigate(r, opts)}
          onChangeCurrency={(defaultCurrency) => {
            setSystem((prev) => ({ ...prev, defaultCurrency }));
          }}
          onChangeLanguage={(defaultLanguage) => {
            setSystem((prev) => ({ ...prev, defaultLanguage }));
          }}
        />
      )}
    </div>
  );
}
