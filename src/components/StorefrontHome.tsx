import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Lock,
  Mail,
  PlusCircle,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Store,
} from 'lucide-react';
import type { KwitiTargetRoute } from '../data/mrKwitiPrompts';
import type {
  BranchDefinition,
  CarouselBlockConfig,
  CarouselBlockId,
  DesignConfig,
  HomeSectionId,
  LegalPageContent,
  PageRoute,
  PasserelleItem,
  PaymentMethodConfig,
  SellerShop,
  SocialNetworkConfig,
  StoreItem,
  SystemConfig,
  TunnelDefinition,
  UserSellerRecord,
} from '../types/himara';
import { DASHBOARD_AMBIENT_VIDEOS } from '../data/globalLanguagesAndCountries';
import { HIMARA_LOGO_PATH } from '../data/himaraInitialData';
import { formatStorePrice } from '../utils/formatPrice';
import { isNdotoPriorityItem, padCarouselListToFour } from '../utils/carouselHelpers';
import { sanitizeExternalUrl } from '../utils/himaraHelpers';
import { PaymentBrandLogo } from './PaymentBrandLogo';
import { ResilientImage } from './ResilientImage';
import { GlobalPresenceShowcase } from './GlobalPresenceShowcase';
import { MweputiteVvipPromaxBanner } from './MweputiteVvipPromaxBanner';
import type { VvipPromaxSlot } from '../types/himara';
import {
  TableauActionsBar,
  type EmotionKey,
  type TableauReactionsMap,
  type UserEmotionsMap,
} from './TableauActionsBar';

function findStoreItemExternalUrl(item: StoreItem): string {
  if (!item.technicalSpecs) return '';
  for (const [k, v] of Object.entries(item.technicalSpecs)) {
    if (
      /url|lien|pwa|store|play|web|billet|stream|mirror|download|site/i.test(k) &&
      typeof v === 'string'
    ) {
      const safe = sanitizeExternalUrl(v);
      if (safe) return safe;
    }
  }
  return '';
}

interface StorefrontHomeProps {
  system: SystemConfig;
  design: DesignConfig;
  branches: BranchDefinition[];
  carouselBlocks: CarouselBlockConfig[];
  items: StoreItem[];
  tunnels: TunnelDefinition[];
  passerelles: PasserelleItem[];
  paymentMethods: PaymentMethodConfig[];
  socialNetworks: SocialNetworkConfig[];
  legalPages: LegalPageContent[];
  sellerShops?: SellerShop[];
  currentRole?: UserSellerRecord['role'];
  reactionsMap?: TableauReactionsMap;
  userEmotionsMap?: UserEmotionsMap;
  paymentsServerConnected?: boolean;
  vvipPromaxSlots?: VvipPromaxSlot[];
  onRenewVvipPromax?: (slotId: string) => Promise<void>;
  onToggleEmotion?: (targetId: string, emotion: EmotionKey) => void;
  onAddToCart?: (item: StoreItem) => void;
  onOpenKwitiAgent?: (targetRoute: KwitiTargetRoute) => void;
  onNavigate: (
    route: PageRoute,
    opts?: {
      itemId?: string;
      legalSlug?: string;
      paymentId?: string;
      branchId?: string;
      shopSlug?: string;
      jobsTab?: 'browse' | 'publish' | 'apply';
      jobOfferId?: string;
    }
  ) => void;
}

const BLOCK_BACKDROPS: Record<string, string> = {
  'bloc-1-vvip': '/assets/aistudio/images__48__702fcbc2.jpeg',
  'bloc-2-vip': '/assets/aistudio/images__52__0eeaf907.jpeg',
  'bloc-3-app-pop': '/assets/aistudio/images__49__16a3c999.jpeg',
  'bloc-4-app-new': '/assets/aistudio/images__46__987ad6af.jpeg',
  'bloc-5-kiosque-books': '/assets/aistudio/images__51__cef744fd.jpeg',
  'bloc-6-kiosque-other': '/assets/aistudio/images__50__9b3cce83.jpeg',
};

const TUNNEL_BACKDROPS = [
  '/assets/aistudio/images__46__987ad6af.jpeg',
  '/assets/aistudio/images__49__16a3c999.jpeg',
  '/assets/aistudio/images__51__cef744fd.jpeg',
  '/assets/aistudio/images__50__9b3cce83.jpeg',
];

const PASSERELLE_THUMBS = [
  '/assets/aistudio/images__51__cef744fd.jpeg',
  '/assets/aistudio/images__48__702fcbc2.jpeg',
  '/assets/aistudio/images__52__0eeaf907.jpeg',
];

const CORE_DIRECTORY: {
  label: string;
  route: PageRoute;
  branchId?: string;
}[] = [
  { label: 'Accueil Boutique', route: 'home' },
  { label: 'Himara App', route: 'app-branch', branchId: 'app' },
  { label: 'Himara Kiosque', route: 'kiosque-branch', branchId: 'kiosque' },
  { label: 'Himara Événement', route: 'event-branch', branchId: 'evenement' },
  { label: 'Publier un événement', route: 'publish-event' },
  { label: 'Fiche article', route: 'product-detail' },
  { label: 'Panier', route: 'cart' },
  { label: 'Paiement', route: 'checkout' },
  { label: 'Mon compte', route: 'account' },
  { label: 'Espace vendeur', route: 'seller-space' },
  { label: 'Espace développeur', route: 'developer-space' },
  { label: 'Emplois · Offres & Postuler', route: 'jobs' },
  { label: "Centre d'aide", route: 'help-center' },
  { label: 'Le fondateur', route: 'founder' },
  { label: 'Contact', route: 'contact' },
  { label: 'Statut du service (24/7)', route: 'status' },
];

export function StorefrontHome({
  system,
  design,
  branches,
  carouselBlocks,
  items,
  tunnels,
  passerelles,
  paymentMethods,
  legalPages,
  sellerShops = [],
  currentRole,
  reactionsMap = {},
  userEmotionsMap = {},
  paymentsServerConnected = true,
  vvipPromaxSlots = [],
  onRenewVvipPromax,
  onToggleEmotion,
  onAddToCart,
  onOpenKwitiAgent,
  onNavigate,
}: StorefrontHomeProps) {
  const [blockPages, setBlockPages] = useState<Record<CarouselBlockId, number>>({});
  const [hoveredBlock, setHoveredBlock] = useState<CarouselBlockId | null>(null);

  const isVideoHero = /\.(mp4|webm|ogg)(\?|$)/i.test(system.heroImageUrl || '');

  const publishedItems = items.filter((item) => !item.status || item.status === 'Publié');
  const primaryColor = design.primaryHex || '#113B2B';
  const accentColor = design.accentHex || '#D4A537';
  const cardRadius = design.cornerStyle === 'sharp' ? 'rounded-md' : 'rounded-xl';
  const animateSmooth = design.smoothAnimations !== false;
  const containerClass =
    system.containerWidth === 'compact'
      ? 'max-w-[1080px]'
      : system.containerWidth === 'full'
        ? 'max-w-full'
        : 'max-w-[1360px]';

  const rawOrder: HomeSectionId[] =
    system.homeSectionOrder && system.homeSectionOrder.length > 0
      ? system.homeSectionOrder
      : ['presence', 'carousels', 'branches', 'tunnels', 'payments', 'directory'];
  const sectionOrder: HomeSectionId[] = rawOrder.includes('presence')
    ? rawOrder
    : ['presence', ...rawOrder];
  const hiddenSections = new Set<HomeSectionId>(system.hiddenHomeSections ?? []);

  const isUserPublication = (item: StoreItem) =>
    item.id.startsWith('app-custom-') ||
    item.id.startsWith('kiosque-custom-') ||
    item.id.startsWith('event-custom-') ||
    item.id.startsWith('custom-item-') ||
    item.id.startsWith('ai-item-');

  const getBranchLabel = (branchId: string) => {
    if (branchId === 'app') return 'Himara App';
    if (branchId === 'kiosque') return 'Himara Kiosque';
    if (branchId === 'evenement') return 'Himara Événement';
    return branches.find((b) => b.id === branchId)?.name ?? branchId;
  };

  const getCarouselBlockItems = (blockId: CarouselBlockId) => {
    const matched = publishedItems.filter((item) => {
      if (blockId === 'bloc-1-vvip' && (isNdotoPriorityItem(item) || isUserPublication(item))) {
        return true;
      }
      if (item.blocks.includes(blockId)) return true;
      if (
        blockId === 'bloc-4-app-new' &&
        item.branch === 'app' &&
        (item.blocks.includes('bloc-5-nouveautes') || item.blocks.includes('nouveautes'))
      ) {
        return true;
      }
      if (
        blockId === 'bloc-5-kiosque-books' &&
        (item.blocks.includes('bloc-4-kiosque-pop') ||
          (item.branch === 'kiosque' && item.blocks.includes('selection')))
      ) {
        return true;
      }
      if (
        blockId === 'bloc-6-kiosque-other' &&
        (item.blocks.includes('bloc-6-selection') || item.branch === 'evenement')
      ) {
        return true;
      }
      return false;
    });

    // Toujours commencer par Ndoto puis les publications récentes des partenaires
    const getPriority = (item: StoreItem) =>
      isNdotoPriorityItem(item) ? 2 : isUserPublication(item) ? 1 : 0;

    const sorted = [...matched].sort((a, b) => getPriority(b) - getPriority(a));

    // Guarantee exact multiple of 4 tableaux per carousel slide (2 top + 2 bottom)
    return padCarouselListToFour(sorted, publishedItems, 8);
  };

  // Show page 0 immediately whenever publications list changes
  useEffect(() => {
    setBlockPages({});
  }, [publishedItems.length]);

  // Harmonious Carousel auto-advance honoring each block's autoIntervalSec
  useEffect(() => {
    if (!animateSmooth) return;
    const timers: number[] = [];

    carouselBlocks
      .filter((b) => b.visible)
      .forEach((block) => {
        const blockItems = getCarouselBlockItems(block.id);
        const totalPages = Math.max(1, Math.ceil(blockItems.length / 4));
        if (totalPages <= 1) return;

        const intervalMs = Math.max(4, block.autoIntervalSec || 8) * 1000;
        const t = window.setInterval(() => {
          if (hoveredBlock === block.id) return;
          setBlockPages((prev) => ({
            ...prev,
            [block.id]: ((prev[block.id] ?? 0) + 1) % totalPages,
          }));
        }, intervalMs);
        timers.push(t);
      });

    return () => timers.forEach((t) => window.clearInterval(t));
  }, [animateSmooth, carouselBlocks, publishedItems, hoveredBlock]);

  const handleToggleBlockPage = (blockId: CarouselBlockId, nextPage: number) => {
    setBlockPages((prev) => ({ ...prev, [blockId]: nextPage }));
  };

  const openBranch = (branchId: string) => {
    if (branchId === 'app') onNavigate('app-branch');
    else if (branchId === 'kiosque') onNavigate('kiosque-branch');
    else if (branchId === 'evenement') onNavigate('event-branch');
    else onNavigate('custom-branch', { branchId });
  };

  const getBranchImage = (branchId: string, idx: number) => {
    if (branchId === 'app') return '/assets/aistudio/images__49__16a3c999.jpeg';
    if (branchId === 'kiosque') return '/assets/aistudio/images__51__cef744fd.jpeg';
    if (branchId === 'evenement') return '/assets/aistudio/images__52__0eeaf907.jpeg';
    return idx % 2 === 0
      ? '/assets/aistudio/images__50__9b3cce83.jpeg'
      : '/assets/aistudio/images__52__0eeaf907.jpeg';
  };

  return (
    <div>
      {/* Hero Tableau de bord — Couvert par les vidéos */}
      <section
        className="relative overflow-hidden text-[#F4F3EB] pt-10 pb-14 md:pt-14 md:pb-16"
        style={{ backgroundColor: primaryColor }}
      >
        {/* Fond vidéo couvrant l'intégralité du tableau de bord — visible et remarquable */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          {isVideoHero && system.heroImageUrl ? (
            <video
              src={system.heroImageUrl}
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover opacity-85"
            />
          ) : (
            <div className="w-full h-full grid grid-cols-1 md:grid-cols-2">
              {DASHBOARD_AMBIENT_VIDEOS.map((vid) => (
                <video
                  key={vid.id}
                  src={vid.src}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover opacity-85"
                />
              ))}
            </div>
          )}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(155deg, rgba(8, 29, 20, 0.42) 0%, rgba(8, 28, 20, 0.24) 50%, rgba(8, 29, 20, 0.50) 100%)',
            }}
          />
        </div>

        <div className={`relative z-10 ${containerClass} mx-auto px-4 md:px-8 space-y-5`}>
          <motion.div
            initial={animateSmooth ? { opacity: 0, y: 14 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className="max-w-4xl space-y-5 py-1 md:py-2"
          >
              <p className="text-xs font-semibold tracking-wider" style={{ color: accentColor }}>
                {system.heroKicker}
              </p>
              <h1
                className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.08]"
                style={{ textWrap: 'balance' }}
              >
                {system.heroTitle}
              </h1>
              <p className="text-base md:text-lg text-[#DCE3DC] leading-relaxed max-w-xl">
                {system.heroSubtitle}
              </p>

              {/* Primary Branch Actions */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                {branches
                  .filter((b) => b.visible)
                  .slice(0, 4)
                  .map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => openBranch(b.id)}
                      style={{ backgroundColor: accentColor }}
                      className="min-h-[40px] sm:min-h-[42px] px-4 sm:px-5 py-2 sm:py-2.5 rounded-full hover:opacity-90 text-[#17231D] text-xs sm:text-sm font-semibold transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                    >
                      {b.name}
                    </button>
                  ))}
                <div className="flex items-center gap-2.5 sm:gap-3 flex-nowrap shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate('jobs')}
                    style={{ backgroundColor: accentColor }}
                    className="min-h-[40px] sm:min-h-[42px] px-4 sm:px-5 py-2 sm:py-2.5 rounded-full hover:opacity-90 text-[#17231D] text-xs sm:text-sm font-semibold transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                  >
                    Himara Emplois
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('publish-select')}
                    className="min-h-[40px] sm:min-h-[42px] px-4 sm:px-5 py-2 sm:py-2.5 rounded-full border border-white/40 text-white hover:bg-white/10 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Publier
                  </button>
                </div>
              </div>

              {/* Section Anchor Links as clean editorial typography */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-[#E7E5DA]/90">
                {[
                  { targetId: 'mweputite-vvip-promax', label: 'Mweputite « VVIP Promax »' },
                  { targetId: 'blocs', label: 'Publications & Carrousels' },
                  { targetId: 'boutiques-vendeurs', label: 'Boutiques vendeurs' },
                  { targetId: 'tunnels', label: 'Tunnels' },
                  { targetId: 'paiements', label: 'Paiements' },
                  { targetId: 'toutes-les-pages', label: 'Pages' },
                ].map((anchor) => (
                  <button
                    key={anchor.targetId}
                    type="button"
                    onClick={() =>
                      document
                        .getElementById(anchor.targetId)
                        ?.scrollIntoView({ behavior: animateSmooth ? 'smooth' : 'auto', block: 'start' })
                    }
                    className="hover:text-[#D4A537] hover:underline underline-offset-4 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {anchor.label}
                  </button>
                ))}
                {currentRole === 'Administrateur' && (
                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    className="inline-flex items-center gap-1.5 hover:text-[#D4A537] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>Architecture</span>
                  </button>
                )}
              </div>

              {/* 3 IA Mr Kwiti — Boutons ronds regroupés au bas du tableau de bord */}
              <div className="pt-4 mt-2 border-t border-white/15 flex flex-wrap items-center gap-4 sm:gap-5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E7E5DA]/90">
                  Nos 3 IA Mr Kwiti :
                </span>
                <div className="flex items-center gap-4">
                  {[
                    {
                      id: 'messagerie' as KwitiTargetRoute,
                      shortLabel: 'Messagerie',
                      title: 'Mr Kwiti Messagerie — Messages, e-mails et WhatsApp',
                      icon: Mail,
                      toneClass: 'bg-black/75 text-[#D4A537]',
                    },
                    {
                      id: 'support' as KwitiTargetRoute,
                      shortLabel: 'Assistance',
                      title: 'Mr Kwiti Assistance clientèle — Support et litiges',
                      icon: Headphones,
                      toneClass: 'bg-[#113B2B]/90 text-[#D4A537]',
                    },
                    {
                      id: 'innovation' as KwitiTargetRoute,
                      shortLabel: 'Innovation',
                      title: 'Mr Kwiti Innovation — Projets web, domaines et boutique',
                      icon: Sparkles,
                      toneClass: 'bg-[#1C1510]/90 text-[#D4A537]',
                    },
                  ].map((agent) => {
                    const Icon = agent.icon;
                    return (
                      <button
                        key={agent.id}
                        type="button"
                        title={agent.title}
                        aria-label={agent.title}
                        onClick={() =>
                          onOpenKwitiAgent
                            ? onOpenKwitiAgent(agent.id)
                            : onNavigate('help-center')
                        }
                        className="group flex flex-col items-center gap-1.5 cursor-pointer focus-visible:outline-none"
                      >
                        <span
                          className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full border border-[#D4A537] ${agent.toneClass} group-hover:bg-[#D4A537] group-hover:text-[#111312] shadow-lg group-hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-center`}
                        >
                          <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                        </span>
                        <span className="text-[11px] font-semibold text-white group-hover:text-[#D4A537] transition-colors">
                          {agent.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
          </motion.div>

          {!hiddenSections.has('presence') && (
            <motion.div
              initial={animateSmooth ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.1, ease: 'easeOut' }}
              className="border-t border-white/15 pt-2"
            >
              <GlobalPresenceShowcase
                primaryColor={primaryColor}
                accentColor={accentColor}
                cardRadius={cardRadius}
                animateSmooth={animateSmooth}
                containerClass={containerClass}
                embedded
              />
            </motion.div>
          )}
        </div>
      </section>

      {/* Okapi Dashed Gold Motif Separator */}
      {design.showOkapiDecor && (
        <div
          className="okapi-divider"
          style={{ backgroundColor: primaryColor }}
          aria-hidden="true"
        />
      )}

      {/* Un seul panneau publicitaire principal : Mweputite « VVIP Promax » */}
      <div id="mweputite-vvip-promax">
        <MweputiteVvipPromaxBanner
          slots={vvipPromaxSlots}
          items={items}
          branches={branches}
          system={system}
          accentColor={accentColor}
          primaryColor={primaryColor}
          cardRadius={cardRadius}
          animateSmooth={animateSmooth}
          containerClass={containerClass}
          reactionsMap={reactionsMap}
          userEmotionsMap={userEmotionsMap}
          onToggleEmotion={onToggleEmotion}
          onRenewSlot={
            onRenewVvipPromax ?? (async () => {})
          }
          onNavigate={onNavigate}
        />
      </div>

      {/* Sections ordonnées dynamiquement selon l’architecture définie par l’administrateur */}
      {sectionOrder
        .filter((secId) => !hiddenSections.has(secId))
        .map((secId) => {
          if (secId === 'presence') {
            return null;
          }

          if (secId === 'branches') {
            return (
              <section key="sec-branches" className={`${containerClass} mx-auto px-4 md:px-8 pt-10 pb-8`}>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {branches
            .filter((b) => b.visible)
            .map((branch, idx) => {
              const bgPhoto = getBranchImage(branch.id, idx);
              return (
                <motion.div
                  key={branch.id}
                  initial={animateSmooth ? { opacity: 0, y: 16 } : false}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.55, delay: idx * 0.08 }}
                  className={`${cardRadius} group relative overflow-hidden bg-[#131E18] text-[#F4F3EB] border border-[#D4A537]/50 p-7 min-h-[210px] flex flex-col justify-between gap-6 shadow-sm hover:shadow-xl transition-shadow duration-500`}
                >
                  <img
                    src={bgPhoto}
                    alt=""
                    aria-hidden="true"
                    className={`absolute inset-0 w-full h-full object-cover opacity-45 group-hover:scale-105 transition-transform duration-1000 ${
                      animateSmooth ? 'himara-ken-burns' : ''
                    }`}
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(110deg, rgba(14,27,20,0.92) 0%, rgba(14,27,20,0.75) 55%, rgba(14,27,20,0.42) 100%)',
                    }}
                    aria-hidden="true"
                  />

                  <div className="relative z-10 max-w-md">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">
                      {branch.name}
                    </h2>
                    <p className="text-sm text-[#E2E7E3] leading-relaxed">{branch.description}</p>
                  </div>
                  <div className="relative z-10">
                    <button
                      type="button"
                      onClick={() => openBranch(branch.id)}
                      style={{ backgroundColor: accentColor }}
                      className="inline-flex items-center gap-2 min-h-[40px] px-6 py-2 rounded-full hover:opacity-95 text-[#17231D] text-sm font-semibold transition-transform group-hover:translate-x-1 cursor-pointer shadow-sm"
                    >
                      {branch.ctaLabel}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              );
            })}

                  <motion.div
                    initial={animateSmooth ? { opacity: 0, y: 16 } : false}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.55, delay: 0.16 }}
                    className={`${cardRadius} group relative overflow-hidden bg-[#131E18] text-[#F4F3EB] border border-[#D4A537]/50 p-7 min-h-[210px] flex flex-col justify-between gap-6 shadow-sm hover:shadow-xl transition-shadow duration-500`}
                  >
                    <img
                      src="/assets/aistudio/images__50__9b3cce83.jpeg"
                      alt=""
                      aria-hidden="true"
                      className={`absolute inset-0 w-full h-full object-cover opacity-45 group-hover:scale-105 transition-transform duration-1000 ${
                        animateSmooth ? 'himara-ken-burns' : ''
                      }`}
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(110deg, rgba(14,27,20,0.92) 0%, rgba(14,27,20,0.75) 55%, rgba(14,27,20,0.42) 100%)',
                      }}
                      aria-hidden="true"
                    />
                    <div className="relative z-10 max-w-md">
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">
                        Himara Emplois
                      </h2>
                      <p className="text-sm text-[#E2E7E3] leading-relaxed">
                        Publicité des offres d&apos;emploi avec affiches et vidéo, et dépôt de
                        candidature en ligne.
                      </p>
                    </div>
                    <div className="relative z-10 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onNavigate('jobs')}
                        style={{ backgroundColor: accentColor }}
                        className="inline-flex items-center gap-2 min-h-[40px] px-5 py-2 rounded-full hover:opacity-95 text-[#17231D] text-sm font-semibold transition-transform group-hover:translate-x-1 cursor-pointer shadow-sm"
                      >
                        Voir les offres
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('jobs', { jobsTab: 'apply' })}
                        className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-full border border-white/35 text-white hover:bg-white/10 text-xs font-semibold cursor-pointer"
                      >
                        Postuler ici
                      </button>
                    </div>
                  </motion.div>
                </div>
              </section>
            );
          }

          if (secId === 'carousels') {
            const visibleBlocks = carouselBlocks.filter((block) => block.visible).slice(0, 6);
            return (
              <section key="sec-carousels" id="blocs" className={`${containerClass} mx-auto px-4 md:px-8 py-12`}>
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-[#113B2B] dark:text-[#D4A537] uppercase mb-1.5">
                      Publications en direct · Six grands carrousels
                    </p>
                    <h2
                      className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#17231D] dark:text-[#F2F0E6]"
                      style={{ textWrap: 'balance' }}
                    >
                      Nos publications à la une
                    </h2>
                    <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7] mt-1.5 max-w-2xl">
                      Six blocs carrousels ; chaque bloc présente quatre grands tableaux disposés deux en haut et deux en bas, mis à jour dès qu&apos;une publication est ajoutée.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('publish-select')}
                    style={{ backgroundColor: accentColor }}
                    className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 rounded-full text-[#17231D] text-xs sm:text-sm font-bold shadow-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Publier maintenant
                  </button>
                </div>

                <div className="space-y-10">
                  {visibleBlocks.map((block, bIdx) => {
                    const blockItems = getCarouselBlockItems(block.id);
                    const totalPages = Math.max(1, Math.ceil(blockItems.length / 4));
                    const currentPage = Math.min(blockPages[block.id] ?? 0, totalPages - 1);
                    const visibleFour = blockItems.slice(currentPage * 4, currentPage * 4 + 4);
                    const bannerPhoto =
                      BLOCK_BACKDROPS[block.id] ??
                      TUNNEL_BACKDROPS[bIdx % TUNNEL_BACKDROPS.length];

                    return (
                      <div
                        key={block.id}
                        onMouseEnter={() => setHoveredBlock(block.id)}
                        onMouseLeave={() => setHoveredBlock(null)}
                        className={`${cardRadius} bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 overflow-hidden shadow-sm`}
                      >
                        {/* En-tête raffiné du bloc carrousel */}
                        <div className="relative h-28 sm:h-32 overflow-hidden text-white px-6 sm:px-8 py-5 flex items-end justify-between gap-4">
                          <img
                            src={bannerPhoto}
                            alt=""
                            aria-hidden="true"
                            className={`absolute inset-0 w-full h-full object-cover ${
                              animateSmooth ? 'himara-ken-burns' : ''
                            }`}
                          />
                          <div
                            className="absolute inset-0"
                            style={{
                              background: `linear-gradient(110deg, ${primaryColor}F2 0%, ${primaryColor}CC 65%, #0C1B14EE 100%)`,
                            }}
                            aria-hidden="true"
                          />
                          <div className="relative z-10 min-w-0">
                            <span
                              className="text-[11px] font-bold tracking-wider uppercase block mb-1"
                              style={{ color: accentColor }}
                            >
                              {block.badge}
                            </span>
                            <h3 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
                              {block.title}
                            </h3>
                            <p className="text-xs sm:text-sm text-[#DCE3DC] truncate mt-0.5">
                              {block.subtitle}
                            </p>
                          </div>

                          <div className="relative z-10 hidden sm:flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleBlockPage(
                                  block.id,
                                  (currentPage - 1 + totalPages) % totalPages
                                )
                              }
                              aria-label={`Page précédente pour ${block.title}`}
                              className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 border border-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <span className="font-mono text-xs tabular-nums text-white/90 px-2">
                              {currentPage + 1} / {totalPages}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleBlockPage(block.id, (currentPage + 1) % totalPages)
                              }
                              aria-label={`Page suivante pour ${block.title}`}
                              className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 border border-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Grille stricte 2 en haut + 2 en bas = 4 gros tableaux par bloc */}
                        {visibleFour.length === 0 ? (
                          <div className="p-10 text-center text-sm text-[#5B675F] dark:text-[#B4BEB7]">
                            Aucune publication dans ce bloc pour le moment.
                          </div>
                        ) : (
                          <div className="p-5 sm:p-7 overflow-hidden">
                            <AnimatePresence mode="wait">
                              <motion.div
                                key={`${block.id}-page-${currentPage}`}
                                initial={animateSmooth ? { opacity: 0, y: 10 } : false}
                                animate={{ opacity: 1, y: 0 }}
                                exit={animateSmooth ? { opacity: 0, y: -10 } : undefined}
                                transition={{ duration: 0.3, ease: 'easeOut' }}
                                className="grid grid-cols-1 md:grid-cols-2 gap-6"
                              >
                                {visibleFour.map((item, itemIdx) => {
                                  const branchLabel = getBranchLabel(item.branch);
                                  const heroPhoto = item.coverImageUrl || bannerPhoto;
                                  return (
                                    <article
                                      key={`${block.id}-${currentPage}-${item.id}-${itemIdx}`}
                                      className={`${cardRadius} group bg-[#FAF9F5] dark:bg-[#17261F] border border-[#17231D]/12 dark:border-white/12 hover:border-[#D4A537]/80 overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md`}
                                    >
                                      {/* Visuel ajusté à la taille juste et naturelle de l'article */}
                                      <button
                                        type="button"
                                        onClick={() => onNavigate('product-detail', { itemId: item.id })}
                                        className="w-full overflow-hidden bg-[#F2F0E6] dark:bg-[#0F1E17] text-left cursor-pointer border-b border-[#17231D]/10 dark:border-white/10"
                                      >
                                        <ResilientImage
                                          src={heroPhoto}
                                          alt={item.title}
                                          fallbackTitle={item.title}
                                          className="block w-full h-auto max-h-[500px] object-contain mx-auto group-hover:scale-[1.01] transition-transform duration-500"
                                        />
                                        <div className="px-5 py-2.5 bg-[#113B2B] text-white flex items-center justify-between gap-3">
                                          <div className="text-xs font-medium text-[#E7E5DA] truncate">
                                            {branchLabel} · {item.category}
                                          </div>
                                          <div className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#D4A537] shrink-0">
                                            {formatStorePrice(item.priceUsd, system.defaultCurrency)}
                                          </div>
                                        </div>
                                      </button>

                                      {/* Contenu éditorial du gros tableau */}
                                      <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                                        <div className="space-y-1.5">
                                          <div className="text-xs text-[#5B675F] dark:text-[#A9B5AD] truncate">
                                            {item.creator} · {item.country} · {item.versionOrYear}
                                          </div>
                                          <h4 className="font-display text-lg sm:text-xl font-bold text-[#17231D] dark:text-white leading-snug line-clamp-2">
                                            {item.title}
                                          </h4>
                                          <p className="text-sm text-[#4F5B53] dark:text-[#C2CCC5] leading-relaxed line-clamp-3">
                                            {item.summary}
                                          </p>
                                        </div>

                                        <TableauActionsBar
                                          targetId={`item:${item.id}`}
                                          permalinkHash={`#produit/${encodeURIComponent(item.id)}`}
                                          title={item.title}
                                          externalUrl={findStoreItemExternalUrl(item)}
                                          externalLabel="Site / Accès"
                                          counts={reactionsMap[`item:${item.id}`]}
                                          userEmotions={userEmotionsMap[`item:${item.id}`]}
                                          onToggleEmotion={onToggleEmotion}
                                          onOpenInternal={() =>
                                            onNavigate('product-detail', { itemId: item.id })
                                          }
                                        />

                                        <div className="pt-3 border-t border-[#17231D]/10 dark:border-white/10 flex items-center justify-between gap-3">
                                          <button
                                            type="button"
                                            onClick={() => onNavigate('product-detail', { itemId: item.id })}
                                            style={{ backgroundColor: primaryColor }}
                                            className="flex-1 min-h-[42px] px-4 py-2 rounded-full hover:opacity-90 text-white text-xs sm:text-sm font-semibold transition-opacity whitespace-nowrap cursor-pointer"
                                          >
                                            Voir la fiche
                                          </button>
                                          {onAddToCart && (
                                            <button
                                              type="button"
                                              onClick={() => onAddToCart(item)}
                                              aria-label={`Ajouter ${item.title} au panier`}
                                              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-full border border-[#17231D]/20 dark:border-white/20 hover:border-[#D4A537] text-[#17231D] dark:text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                            >
                                              <ShoppingBag className="w-4 h-4" />
                                              <span>Panier</span>
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    </article>
                                  );
                                })}
                              </motion.div>
                            </AnimatePresence>
                          </div>
                        )}

                        {/* Barre de pagination du bloc */}
                        <div className="px-6 py-3.5 flex items-center justify-between gap-3 border-t border-[#17231D]/10 dark:border-white/10 bg-[#FAF9F5]/60 dark:bg-[#101C16]/60">
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleBlockPage(
                                block.id,
                                (currentPage - 1 + totalPages) % totalPages
                              )
                            }
                            aria-label={`Lot précédent pour ${block.title}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#4F5B53] dark:text-[#CFCBC0] hover:text-[#113B2B] dark:hover:text-[#D4A537] cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                            <span className="hidden sm:inline">Précédent</span>
                          </button>

                          <div className="flex items-center gap-2.5 text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                            <div className="flex items-center gap-1.5">
                              {Array.from({ length: totalPages }).map((_, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => handleToggleBlockPage(block.id, idx)}
                                  aria-label={`Afficher le lot ${idx + 1}`}
                                  className={`h-2 rounded-full transition-all cursor-pointer ${
                                    idx === currentPage
                                      ? 'w-5 bg-[#113B2B] dark:bg-[#D4A537]'
                                      : 'w-2 border border-[#113B2B]/40 dark:border-white/40'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="font-mono tabular-nums">
                              {blockItems.length} article{blockItems.length > 1 ? 's' : ''} · Auto {block.autoIntervalSec}s
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              handleToggleBlockPage(block.id, (currentPage + 1) % totalPages)
                            }
                            aria-label={`Lot suivant pour ${block.title}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#4F5B53] dark:text-[#CFCBC0] hover:text-[#113B2B] dark:hover:text-[#D4A537] cursor-pointer"
                          >
                            <span className="hidden sm:inline">Suivant</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          }

          if (secId === 'tunnels') {
            return (
              <section key="sec-tunnels" id="tunnels" className={`${containerClass} mx-auto px-4 md:px-8 py-10`}>
        <div className="mb-6">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-[#17231D] dark:text-[#F2F0E6] mb-1">
            Tunnels et passerelles
          </h2>
          <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
            Les tunnels guident pas à pas ; les passerelles relient chaque univers en douceur.
          </p>
        </div>

        <div className="space-y-5 mb-8">
          {tunnels.map((tunnel, tIdx) => {
            const tunnelBackdrop = TUNNEL_BACKDROPS[tIdx % TUNNEL_BACKDROPS.length];
            return (
              <motion.div
                key={tunnel.id}
                initial={animateSmooth ? { opacity: 0, y: 14 } : false}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: tIdx * 0.06 }}
                className={`${cardRadius} relative overflow-hidden border border-[#D4A537]/50 bg-[#10251C] text-white shadow-sm`}
              >
                <img
                  src={tunnelBackdrop}
                  alt=""
                  aria-hidden="true"
                  className={`absolute inset-0 w-full h-full object-cover opacity-30 ${
                    animateSmooth ? 'himara-ken-burns' : ''
                  }`}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(120deg, ${primaryColor}F0 0%, ${primaryColor}CC 55%, #0D1B14E6 100%)`,
                  }}
                  aria-hidden="true"
                />

                <div className="relative z-10 p-5 md:p-6">
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <h3 className="font-display text-lg font-bold text-white">{tunnel.title}</h3>
                    <span
                      className="text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: accentColor }}
                    >
                      {tunnel.steps.length} étapes guidées
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    {tunnel.steps.map((step, sIdx) => (
                      <motion.button
                        key={`${tunnel.id}-${step.stepNumber}-${step.title}`}
                        type="button"
                        onClick={() => onNavigate(step.targetRoute)}
                        whileHover={animateSmooth ? { y: -3 } : undefined}
                        transition={{ duration: 0.2 }}
                        className="rounded-xl bg-black/35 hover:bg-black/55 backdrop-blur-sm border border-white/15 hover:border-[#D4A537]/80 text-white p-3.5 text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span
                            className="text-[10px] font-bold tracking-wider"
                            style={{ color: accentColor }}
                          >
                            ÉTAPE {step.stepNumber}
                          </span>
                          {sIdx < tunnel.steps.length - 1 && (
                            <ArrowRight className="w-3 h-3 text-white/45" aria-hidden="true" />
                          )}
                        </div>
                        <div className="text-xs font-medium leading-snug">{step.title}</div>
                      </motion.button>
                    ))}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        <div className={`${cardRadius} bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-5 sm:p-6`}>
          <h3 className="font-display text-lg font-bold text-[#17231D] dark:text-white mb-4">
            Passerelles entre rubriques
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {passerelles.map((pas, pIdx) => {
              const pasThumb = PASSERELLE_THUMBS[pIdx % PASSERELLE_THUMBS.length];
              return (
                <motion.button
                  key={pas.id}
                  type="button"
                  onClick={() => onNavigate(pas.targetRoute)}
                  whileHover={animateSmooth ? { y: -3 } : undefined}
                  transition={{ duration: 0.22 }}
                  className={`${cardRadius} group relative overflow-hidden border border-[#17231D]/12 dark:border-white/12 bg-[#FAF9F5] dark:bg-[#17261F] hover:border-[#D4A537]/80 text-left transition-all cursor-pointer flex flex-col`}
                >
                  <div className="relative h-32 w-full overflow-hidden">
                    <img
                      src={pasThumb}
                      alt=""
                      aria-hidden="true"
                      className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ${
                        animateSmooth ? 'himara-ken-burns' : ''
                      }`}
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(17,59,43,0.12) 0%, rgba(17,59,43,0.78) 100%)',
                      }}
                    />
                    <div className="absolute bottom-2.5 left-4 right-4 flex items-center justify-between gap-2 text-white">
                      <span className="text-xs font-bold text-[#D4A537]">{pas.title}</span>
                      <ArrowRight className="w-4 h-4 text-[#D4A537] group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                  <div className="p-5">
                    <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7] leading-relaxed">
                      {pas.description}
                    </p>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
              </section>
            );
          }

          if (secId === 'payments') {
            const enabledPaymentCount = paymentMethods.filter((pm) => pm.enabled).length;
            return (
              <section key="sec-payments" id="paiements" className={`${containerClass} mx-auto px-4 md:px-8 py-10`}>
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-[#17231D] dark:text-[#F2F0E6] mb-1">
              Moyens de paiement connectés au serveur
            </h2>
            <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
              Cliquez sur le logo de votre choix pour vérifier le bénéficiaire et régler votre
              commande via le serveur Himara.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#113B2B] text-[#D4A537] border border-[#D4A537]/50 text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
            {paymentsServerConnected
              ? `Serveur connecté · ${enabledPaymentCount}/${enabledPaymentCount} canaux actifs`
              : 'Synchronisation serveur...'}
          </span>
        </div>

        <div
          className={`${cardRadius} relative overflow-hidden bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-5 sm:p-6`}
        >
          <img
            src="/assets/aistudio/images__47__91063d30.jpeg"
            alt=""
            aria-hidden="true"
            className={`absolute inset-0 w-full h-full object-cover opacity-[0.07] dark:opacity-[0.14] pointer-events-none ${
              animateSmooth ? 'himara-ken-burns' : ''
            }`}
          />
          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 mb-4">
            {paymentMethods
              .filter((pm) => pm.enabled)
              .map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => onNavigate('checkout', { paymentId: pm.id })}
                  aria-label={`Payer avec ${pm.name} (Connecté au serveur)`}
                  title={`${pm.name} · Connecté au serveur Himara`}
                  className={`relative min-h-[68px] p-2.5 ${cardRadius} border border-[#17231D]/12 dark:border-white/12 bg-[#FAF9F5] dark:bg-[#17261F] hover:border-[#D4A537] hover:-translate-y-0.5 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer shadow-xs`}
                >
                  <span
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500"
                    title="Connecté au serveur"
                    aria-hidden="true"
                  />
                  <PaymentBrandLogo id={pm.id} shortCode={pm.shortCode} name={pm.name} />
                </button>
              ))}
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2 text-xs text-[#5B675F] dark:text-[#B4BEB7]">
            <Lock className="w-3.5 h-3.5 text-[#113B2B] dark:text-[#D4A537] shrink-0" />
            <span>
              Coordonnées de paiement masquées par confidentialité (<span className="font-mono">•••• •••• 555</span>{' '}
              · <span className="font-mono">•••• •••• 075</span>) — vérification du bénéficiaire
              et validation serveur avant livraison.
            </span>
          </div>
        </div>
              </section>
            );
          }

          return (
            <div key="sec-directory-and-shops">
              {/* Boutiques en ligne créées par nos vendeurs */}
              <section
                id="boutiques-vendeurs"
                className={`${containerClass} mx-auto px-4 md:px-8 pt-6 pb-8`}
              >
                <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
                  <div>
                    <h2 className="font-display text-2xl md:text-3xl font-bold text-[#17231D] dark:text-[#F2F0E6] mb-1">
                      Boutiques en ligne de nos vendeurs
                    </h2>
                    <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
                      Chaque vendeur peut créer, personnaliser et ouvrir sa propre boutique en ligne sur Himara.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('seller-space')}
                    style={{ backgroundColor: accentColor }}
                    className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 rounded-full text-[#17231D] text-xs font-bold shadow-sm hover:opacity-90 cursor-pointer"
                  >
                    <Store className="w-4 h-4" />
                    Créer ma boutique en ligne
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {sellerShops
                    .filter((s) => !s.status || s.status === 'Ouverte' || s.status === 'Publiée')
                    .map((shop) => (
                    <div
                      key={shop.id}
                      className={`${cardRadius} overflow-hidden bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 hover:border-[#D4A537]/80 flex flex-col justify-between shadow-sm transition-colors`}
                    >
                      <div className="relative h-36 bg-[#113B2B] overflow-hidden">
                        {shop.bannerUrl && (
                          <img
                            src={shop.bannerUrl}
                            alt={shop.shopName}
                            className={`w-full h-full object-cover opacity-70 ${
                              animateSmooth ? 'himara-ken-burns' : ''
                            }`}
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                        <div className="absolute bottom-3.5 left-5 right-5 flex items-center gap-3 text-white">
                          <ResilientImage
                            src={shop.logoUrl || HIMARA_LOGO_PATH}
                            alt={shop.shopName}
                            fallbackTitle={shop.shopName}
                            className="w-10 h-10 rounded-full object-cover border border-[#D4A537] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold truncate">{shop.shopName}</div>
                            <div className="text-[11px] text-[#DCE3DC] truncate">
                              {shop.ownerName} · {shop.country} ({shop.language})
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1">
                          <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7] leading-relaxed">
                            {shop.tagline}
                          </p>
                          <div className="text-[11px] font-mono text-[#113B2B] dark:text-[#D4A537] truncate">
                            /boutique/{shop.slug}
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#17231D]/10 dark:border-white/10">
                          <span className="text-[11px] font-semibold text-[#113B2B] dark:text-[#D4A537]">
                            {shop.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => onNavigate('seller-space', { shopSlug: shop.slug })}
                            className="text-xs font-bold text-[#113B2B] dark:text-[#D4A537] hover:underline cursor-pointer"
                          >
                            Ouvrir l’espace boutique →
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section id="toutes-les-pages" className={`${containerClass} mx-auto px-4 md:px-8 py-10 pb-16`}>
        <div className="mb-5">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-[#17231D] dark:text-[#F2F0E6] mb-1">
            Toutes les pages
          </h2>
          <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
            Pages de la boutique et pages légales.
          </p>
        </div>

        <div
          className={`${cardRadius} bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-5 sm:p-6`}
        >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {branches
            .filter((b) => b.visible)
            .map((b) => (
              <button
                key={`dir-branch-${b.id}`}
                type="button"
                onClick={() => openBranch(b.id)}
                style={{ backgroundColor: primaryColor }}
                className="min-h-[44px] px-4 py-2.5 rounded-lg hover:opacity-90 text-white text-xs font-medium text-left transition-opacity cursor-pointer"
              >
                {b.name}
              </button>
            ))}
          {CORE_DIRECTORY.map((page) => (
            <button
              key={`${page.route}-${page.label}`}
              type="button"
              onClick={() => onNavigate(page.route, { branchId: page.branchId })}
              style={{ backgroundColor: primaryColor }}
              className="min-h-[44px] px-4 py-2.5 rounded-lg hover:opacity-90 text-white text-xs font-medium text-left transition-opacity cursor-pointer"
            >
              {page.label}
            </button>
          ))}
          {legalPages.map((lp) => (
            <button
              key={`dir-legal-${lp.slug}`}
              type="button"
              onClick={() => onNavigate('legal', { legalSlug: lp.slug })}
              style={{ backgroundColor: primaryColor }}
              className="min-h-[44px] px-4 py-2.5 rounded-lg hover:opacity-90 text-white text-xs font-medium text-left transition-opacity cursor-pointer"
            >
              {lp.title}
            </button>
          ))}
        </div>
        </div>
            </section>
            </div>
          );
        })}
    </div>
  );
}
