import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  PlusCircle,
  ShoppingBag,
  Star,
} from 'lucide-react';
import type {
  BranchDefinition,
  BranchType,
  CarouselBlockConfig,
  DesignConfig,
  PageRoute,
  StoreItem,
  SystemConfig,
} from '../types/himara';
import {
  buildUniformBranchCarouselItems,
  getBranchCarouselSpecs,
} from '../utils/carouselHelpers';
import { formatStorePrice } from '../utils/formatPrice';
import { sanitizeExternalUrl } from '../utils/himaraHelpers';
import { ResilientImage } from './ResilientImage';
import {
  TableauActionsBar,
  type EmotionKey,
  type TableauReactionsMap,
  type UserEmotionsMap,
} from './TableauActionsBar';

function findBranchItemExternalUrl(item: StoreItem): string {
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

const BRANCH_COVER_FALLBACKS: Record<string, string> = {
  app: '/assets/aistudio/images__49__16a3c999.jpeg',
  kiosque: '/assets/aistudio/images__51__cef744fd.jpeg',
  evenement: '/assets/aistudio/images__52__0eeaf907.jpeg',
};

interface CatalogBranchViewProps {
  branch: BranchType;
  branchDef?: BranchDefinition;
  carouselBlocks?: CarouselBlockConfig[];
  design?: DesignConfig;
  currency: SystemConfig['defaultCurrency'];
  items: StoreItem[];
  searchQuery: string;
  reactionsMap?: TableauReactionsMap;
  userEmotionsMap?: UserEmotionsMap;
  onToggleEmotion?: (targetId: string, emotion: EmotionKey) => void;
  onSearchChange: (q: string) => void;
  onNavigate: (route: PageRoute, opts?: { itemId?: string }) => void;
  onAddToCart: (item: StoreItem) => void;
}

export function CatalogBranchView({
  branch,
  branchDef,
  carouselBlocks,
  design,
  currency,
  items,
  searchQuery,
  reactionsMap = {},
  userEmotionsMap = {},
  onToggleEmotion,
  onSearchChange,
  onNavigate,
  onAddToCart,
}: CatalogBranchViewProps) {
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes');
  const [blockPages, setBlockPages] = useState<Record<string, number>>({});
  const [hoveredBlock, setHoveredBlock] = useState<string | null>(null);

  const primaryColor = design?.primaryHex || '#113B2B';
  const accentColor = design?.accentHex || '#D4A537';
  const cardRadius = design?.cornerStyle === 'sharp' ? 'rounded-md' : 'rounded-xl';
  const animateSmooth = design?.smoothAnimations !== false;

  const isAppBranch = branch === 'app';
  const isKiosqueBranch = branch === 'kiosque';
  const isEventBranch = branch === 'evenement';

  const branchItems = items.filter((item) => {
    if (item.status && item.status !== 'Publié') return false;
    if (searchQuery.trim().length > 0) return true;
    return item.branch === branch;
  });

  const categories = ['Toutes', ...Array.from(new Set(branchItems.map((i) => i.category)))];

  const isFiltering =
    searchQuery.trim().length > 0 ||
    selectedCategory !== 'Toutes' ||
    priceFilter !== 'all';

  const filtered = branchItems.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      q.length === 0 ||
      item.title.toLowerCase().includes(q) ||
      (item.subtitle ?? '').toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.creator.toLowerCase().includes(q) ||
      item.country.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.sha256OrIsbn.toLowerCase().includes(q);

    const matchesCategory = selectedCategory === 'Toutes' || item.category === selectedCategory;
    const matchesPrice =
      priceFilter === 'all' ||
      (priceFilter === 'free' && item.priceUsd === 0) ||
      (priceFilter === 'paid' && item.priceUsd > 0);

    return matchesSearch && matchesCategory && matchesPrice;
  });

  const headingTitle =
    searchQuery.trim().length > 0
      ? `Résultats pour « ${searchQuery} »`
      : branchDef?.name ||
        (isAppBranch
          ? 'Himara App — Applications'
          : isKiosqueBranch
            ? 'Himara Kiosque — Livres & Articles'
            : isEventBranch
              ? 'Himara Événement — Événements & Billetterie'
              : branch);

  const headingDescription =
    branchDef?.description ||
    (isAppBranch
      ? 'Applications vérifiées pour Android, iPhone, Windows, macOS, Linux et Web.'
      : isKiosqueBranch
        ? "Livres, mémoires, musique, films, œuvres d'art et papeterie officielle."
        : isEventBranch
          ? 'Conférences, concerts, salons, formations, galas et billetterie QR Code.'
          : 'Catalogue officiel de la branche.');

  const resolveBranchLabel = (itemBranch: string) =>
    itemBranch === 'app'
      ? 'Himara App'
      : itemBranch === 'kiosque'
        ? 'Himara Kiosque'
        : itemBranch === 'evenement'
          ? 'Himara Événement'
          : branchDef?.name ?? itemBranch;

  const isRecentUserItem = (item: StoreItem) =>
    item.id.startsWith('app-custom-') ||
    item.id.startsWith('kiosque-custom-') ||
    item.id.startsWith('event-custom-') ||
    item.id.startsWith('custom-item-') ||
    item.id.startsWith('ai-item-');

  const branchCarouselSpecs = getBranchCarouselSpecs(branch, headingTitle, carouselBlocks);

  const getBlockItems = (bIdx: number, blockId: string) =>
    buildUniformBranchCarouselItems(
      bIdx,
      blockId,
      branchItems,
      (it) => it.blocks,
      isRecentUserItem
    );

  // Reset carousel pages when branch or item count changes
  useEffect(() => {
    setBlockPages({});
    setSelectedCategory('Toutes');
    setPriceFilter('all');
  }, [branch]);

  // Harmonious auto-advance matching StorefrontHome
  useEffect(() => {
    if (!animateSmooth || isFiltering || branchItems.length === 0) return;
    const timers: number[] = [];

    branchCarouselSpecs.forEach((spec, bIdx) => {
      const blockItems = getBlockItems(bIdx, spec.id);
      const totalPages = Math.max(1, Math.ceil(blockItems.length / 4));
      if (totalPages <= 1) return;

      const intervalMs = Math.max(4, spec.autoIntervalSec || 9) * 1000;
      const t = window.setInterval(() => {
        if (hoveredBlock === spec.id) return;
        setBlockPages((prev) => ({
          ...prev,
          [spec.id]: ((prev[spec.id] ?? 0) + 1) % totalPages,
        }));
      }, intervalMs);
      timers.push(t);
    });

    return () => timers.forEach((t) => window.clearInterval(t));
  }, [animateSmooth, isFiltering, branch, branchItems.length, hoveredBlock]);

  const handleToggleBlockPage = (blockId: string, nextPage: number) => {
    setBlockPages((prev) => ({ ...prev, [blockId]: nextPage }));
  };

  const renderStoreItemCard = (item: StoreItem, keyValue: string, fallbackBackdrop?: string) => {
    const heroPhoto =
      item.coverImageUrl ||
      BRANCH_COVER_FALLBACKS[item.branch] ||
      fallbackBackdrop ||
      '/assets/aistudio/images__48__702fcbc2.jpeg';
    return (
      <article
        key={keyValue}
        className={`${cardRadius} group bg-[#FAF9F5] dark:bg-[#17261F] border border-[#17231D]/12 dark:border-white/12 hover:border-[#D4A537]/80 overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md`}
      >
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
              {resolveBranchLabel(item.branch)} · {item.category}
            </div>
            <div className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#D4A537] shrink-0">
              {formatStorePrice(item.priceUsd, currency)}
            </div>
          </div>
        </button>

        <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-xs text-[#5B675F] dark:text-[#A9B5AD]">
              <span className="truncate">
                {item.creator} · {item.country} · {item.versionOrYear}
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0">
                <Star className="w-3.5 h-3.5 fill-[#D4A537] text-[#D4A537]" />
                {item.rating.toFixed(1)} ({item.reviewCount})
              </span>
            </div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#17231D] dark:text-white leading-snug line-clamp-2">
              {item.title}
            </h3>
            <p className="text-sm text-[#4F5B53] dark:text-[#C2CCC5] leading-relaxed line-clamp-3">
              {item.summary}
            </p>
          </div>

          <TableauActionsBar
            targetId={`item:${item.id}`}
            permalinkHash={`#produit/${encodeURIComponent(item.id)}`}
            title={item.title}
            externalUrl={findBranchItemExternalUrl(item)}
            externalLabel="Site / Accès"
            counts={reactionsMap[`item:${item.id}`]}
            userEmotions={userEmotionsMap[`item:${item.id}`]}
            onToggleEmotion={onToggleEmotion}
            onOpenInternal={() => onNavigate('product-detail', { itemId: item.id })}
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
            <button
              type="button"
              onClick={() => onAddToCart(item)}
              aria-label={`Ajouter ${item.title} au panier`}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-full border border-[#17231D]/20 dark:border-white/20 hover:border-[#D4A537] text-[#17231D] dark:text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Panier</span>
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 md:px-8 py-10 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#113B2B] dark:text-[#D4A537] hover:underline mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Retour à l’accueil boutique
          </button>
          <h1 className="font-display text-3xl font-bold text-[#17231D] dark:text-white">
            {headingTitle}
          </h1>
          <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7] mt-1">{headingDescription}</p>
        </div>

        <button
          type="button"
          onClick={() =>
            onNavigate(
              isAppBranch
                ? 'publish-app'
                : isKiosqueBranch
                  ? 'publish-kiosque'
                  : isEventBranch
                    ? 'publish-event'
                    : 'publish-select'
            )
          }
          className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2.5 rounded-full bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-sm font-semibold transition-colors cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          {isAppBranch
            ? 'Publier une application'
            : isKiosqueBranch
              ? 'Publier un livre ou article'
              : isEventBranch
                ? 'Publier un événement'
                : 'Publier dans la boutique'}
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-4 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#113B2B] text-white'
                  : 'bg-[#FAF9F5] dark:bg-[#17261F] text-[#17231D] dark:text-[#E7E5DA] border border-[#17231D]/10 dark:border-white/10 hover:border-[#D4A537]/60'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isFiltering && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Toutes');
                setPriceFilter('all');
                onSearchChange('');
              }}
              className="px-3 py-1.5 rounded-lg text-xs text-[#113B2B] dark:text-[#D4A537] underline cursor-pointer"
            >
              Tout afficher (6 carrousels)
            </button>
          )}
          <div className="inline-flex p-1 rounded-lg bg-[#FAF9F5] dark:bg-[#17261F] border border-[#17231D]/10 dark:border-white/10">
            {[
              { id: 'all' as const, label: 'Tous' },
              { id: 'free' as const, label: 'Gratuit' },
              { id: 'paid' as const, label: 'Payant' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPriceFilter(opt.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  priceFilter === opt.id
                    ? 'bg-white dark:bg-[#113B2B] text-[#17231D] dark:text-white shadow-xs'
                    : 'text-[#5B675F] dark:text-[#B4BEB7]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mode filtré OU 6 Blocs Carrousels x 4 gros tableaux uniformes */}
      {isFiltering ? (
        filtered.length === 0 ? (
          <div className="rounded-xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-10 text-center">
            <p className="text-base font-medium text-[#17231D] dark:text-white mb-2">
              Aucun article disponible pour ces critères pour le moment.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Toutes');
                setPriceFilter('all');
                onSearchChange('');
              }}
              className="mt-2 px-5 py-2 rounded-full bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
              <span>
                {filtered.length} tableau{filtered.length > 1 ? 'x' : ''} correspondant
                {filtered.length > 1 ? 's' : ''} à votre sélection
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filtered.map((item) => renderStoreItemCard(item, item.id))}
            </div>
          </div>
        )
      ) : branchItems.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-10 text-center">
          <p className="text-base font-medium text-[#17231D] dark:text-white mb-2">
            Aucun article publié dans cette branche pour le moment.
          </p>
        </div>
      ) : (
        <div className="space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#113B2B] dark:text-[#D4A537] uppercase mb-1">
                Présentation uniforme · Six grands carrousels
              </p>
              <h2 className="font-display text-2xl font-bold text-[#17231D] dark:text-white">
                Six blocs carrousels · Quatre tableaux par bloc
              </h2>
            </div>
            <span className="text-xs font-mono text-[#5B675F] dark:text-[#B4BEB7]">
              6 carrousels × 4 tableaux (2 en haut + 2 en bas)
            </span>
          </div>

          {branchCarouselSpecs.map((spec, bIdx) => {
            const blockItems = getBlockItems(bIdx, spec.id);
            const totalPages = Math.max(1, Math.ceil(blockItems.length / 4));
            const currentPage = Math.min(blockPages[spec.id] ?? 0, totalPages - 1);
            const visibleFour = blockItems.slice(currentPage * 4, currentPage * 4 + 4);

            return (
              <div
                key={spec.id}
                onMouseEnter={() => setHoveredBlock(spec.id)}
                onMouseLeave={() => setHoveredBlock(null)}
                className={`${cardRadius} bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 overflow-hidden shadow-sm`}
              >
                {/* En-tête raffiné du bloc carrousel */}
                <div className="relative h-28 sm:h-32 overflow-hidden text-white px-6 sm:px-8 py-5 flex items-end justify-between gap-4">
                  <img
                    src={spec.backdropUrl}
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
                      {spec.badge}
                    </span>
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
                      {spec.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#DCE3DC] truncate mt-0.5">
                      {spec.subtitle}
                    </p>
                  </div>

                  <div className="relative z-10 hidden sm:flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleBlockPage(
                          spec.id,
                          (currentPage - 1 + totalPages) % totalPages
                        )
                      }
                      aria-label={`Page précédente pour ${spec.title}`}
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
                        handleToggleBlockPage(spec.id, (currentPage + 1) % totalPages)
                      }
                      aria-label={`Page suivante pour ${spec.title}`}
                      className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 border border-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Grille stricte 2 en haut + 2 en bas = 4 gros tableaux par bloc */}
                <div className="p-5 sm:p-7 overflow-hidden">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${spec.id}-page-${currentPage}`}
                      initial={animateSmooth ? { opacity: 0, y: 10 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      exit={animateSmooth ? { opacity: 0, y: -10 } : undefined}
                      transition={{ duration: 0.3, ease: 'easeOut' }}
                      className="grid grid-cols-1 md:grid-cols-2 gap-6"
                    >
                      {visibleFour.map((item, itemIdx) =>
                        renderStoreItemCard(
                          item,
                          `${spec.id}-${currentPage}-${item.id}-${itemIdx}`,
                          spec.backdropUrl
                        )
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Barre de pagination du bloc */}
                <div className="px-6 py-3.5 flex items-center justify-between gap-3 border-t border-[#17231D]/10 dark:border-white/10 bg-[#FAF9F5]/60 dark:bg-[#101C16]/60">
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleBlockPage(
                        spec.id,
                        (currentPage - 1 + totalPages) % totalPages
                      )
                    }
                    aria-label={`Lot précédent pour ${spec.title}`}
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
                          onClick={() => handleToggleBlockPage(spec.id, idx)}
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
                      {blockItems.length} tableaux · Auto {spec.autoIntervalSec}s
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleToggleBlockPage(spec.id, (currentPage + 1) % totalPages)
                    }
                    aria-label={`Lot suivant pour ${spec.title}`}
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
      )}
    </div>
  );
}
