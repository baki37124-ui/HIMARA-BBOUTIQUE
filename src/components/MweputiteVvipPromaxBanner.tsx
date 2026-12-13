import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type {
  BranchDefinition,
  PageRoute,
  StoreItem,
  SystemConfig,
  VvipPromaxSlot,
} from '../types/himara';
import { formatStorePrice } from '../utils/formatPrice';
import { sanitizeExternalUrl } from '../utils/himaraHelpers';
import { ResilientImage } from './ResilientImage';
import {
  TableauActionsBar,
  type EmotionKey,
  type TableauReactionsMap,
  type UserEmotionsMap,
} from './TableauActionsBar';

export const MWEPUTITE_VVIP_PROMAX_PHOTOS = [
  {
    src: '/assets/aistudio/images__56__34bbe7d6.jpeg',
    caption: 'Horizon Crépuscule · Vitrine Mweputite VVIP Promax',
  },
  {
    src: '/assets/aistudio/images__53__dc0480fb.jpeg',
    caption: 'Lumière Matinale · Vitrine Mweputite VVIP Promax',
  },
  {
    src: '/assets/aistudio/images__54__5d39f717.jpeg',
    caption: 'Grandes Perspectives · Vitrine Mweputite VVIP Promax',
  },
  {
    src: '/assets/aistudio/images__55__058d6c9c.jpeg',
    caption: 'Heure Dorée · Vitrine Mweputite VVIP Promax',
  },
] as const;

interface MweputiteVvipPromaxBannerProps {
  slots: VvipPromaxSlot[];
  items: StoreItem[];
  branches: BranchDefinition[];
  system: SystemConfig;
  accentColor: string;
  primaryColor: string;
  cardRadius: string;
  animateSmooth: boolean;
  containerClass: string;
  reactionsMap?: TableauReactionsMap;
  userEmotionsMap?: UserEmotionsMap;
  onToggleEmotion?: (targetId: string, emotion: EmotionKey) => void;
  onRenewSlot: (slotId: string) => Promise<void>;
  onNavigate: (
    route: PageRoute,
    opts?: {
      itemId?: string;
      jobsTab?: 'browse' | 'publish' | 'apply';
      jobOfferId?: string;
      shopSlug?: string;
    }
  ) => void;
}

const NDOTO_OFFICIAL_COVER = '/assets/aistudio/ndoto-couverture-1600x2400_888f7043.png';
const NDOTO_OFFICIAL_AUTHOR = 'Fabrice Mwepu';
const NDOTO_OFFICIAL_SUMMARY =
  "Roman de Fabrice Mwepu (Himara Éditions) : « Et si c'était la réalité, qu'allais tu faire ? » Édition officielle certifiée et accès instantané.";

function isNdotoBannerEntry(entry?: { itemId?: string; id?: string; title?: string } | null): boolean {
  if (!entry) return false;
  return (
    entry.itemId === 'book-ndoto' ||
    entry.id === 'book-ndoto' ||
    (entry.title || '').trim().toLowerCase() === 'ndoto'
  );
}

function isLegacyNdotoAsset(url?: string): boolean {
  const clean = (url || '').trim();
  if (!clean) return true;
  return (
    clean === '/assets/aistudio/images__51__cef744fd.jpeg' ||
    clean === '/assets/aistudio/ndoto-couverture-placeholder.jpg' ||
    (!clean.startsWith('data:image/') && clean !== NDOTO_OFFICIAL_COVER)
  );
}

function isLegacyNdotoCopy(text?: string): boolean {
  if (!text || !text.trim()) return true;
  return /Œuvre phare inaugurale|récit visionnaire|Himara Kiosque\s*:/i.test(text);
}

function formatRemainingDuration(expiresAtIso: string, nowMs: number): string {
  const diffMs = Math.max(0, new Date(expiresAtIso).getTime() - nowMs);
  if (diffMs <= 0) return 'Expiré · Renouvelable';
  const totalHours = Math.floor(diffMs / 3_600_000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return `${days}j ${hours}h restants`;
  const mins = Math.max(1, Math.floor((diffMs % 3_600_000) / 60_000));
  return hours > 0 ? `${hours}h ${mins}m restants` : `${mins} min restantes`;
}

export function MweputiteVvipPromaxBanner({
  slots,
  items,
  branches,
  system,
  accentColor,
  primaryColor,
  cardRadius,
  animateSmooth,
  containerClass,
  reactionsMap = {},
  userEmotionsMap = {},
  onToggleEmotion,
  onRenewSlot,
  onNavigate,
}: MweputiteVvipPromaxBannerProps) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [slotIdx, setSlotIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [renewingId, setRenewingId] = useState<string | null>(null);
  const [renewMessage, setRenewMessage] = useState<string>('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  // All active 7-day non-evicted promotions; fallback gracefully from items if server still warming up
  const activeSlots = useMemo<VvipPromaxSlot[]>(() => {
    const valid = slots.filter((s) => new Date(s.expiresAt).getTime() > nowMs);
    if (valid.length > 0) return valid;

    return items
      .filter((it) => !it.status || it.status === 'Publié')
      .map((it, idx) => ({
        id: `promax-${it.id}`,
        itemId: it.id,
        title: it.title,
        creator: it.creator,
        branch: it.branch,
        category: it.category,
        summary: it.summary,
        priceUsd: it.priceUsd,
        priceLabel: it.priceLabel,
        coverImageUrl:
          it.coverImageUrl ||
          MWEPUTITE_VVIP_PROMAX_PHOTOS[idx % MWEPUTITE_VVIP_PROMAX_PHOTOS.length].src,
        publishedAt: new Date(nowMs - idx * 3_600_000).toISOString(),
        promoStartedAt: new Date(nowMs - idx * 3_600_000).toISOString(),
        expiresAt: new Date(nowMs + 7 * 24 * 60 * 60 * 1000).toISOString(),
        renewalCount: 0,
        lockedNonEvict: true,
      }));
  }, [slots, items, nowMs]);

  const topSlotId = activeSlots[0]?.id ?? '';
  useEffect(() => {
    if (topSlotId) {
      setSlotIdx(0);
    }
  }, [topSlotId]);

  useEffect(() => {
    if (slotIdx >= activeSlots.length && activeSlots.length > 0) {
      setSlotIdx(0);
    }
  }, [activeSlots.length, slotIdx]);

  // Smooth auto-rotation for both the 4 panoramic skyline photos & active 7-day works
  useEffect(() => {
    if (!animateSmooth || paused) return;
    const photoTimer = window.setInterval(() => {
      setPhotoIdx((prev) => (prev + 1) % MWEPUTITE_VVIP_PROMAX_PHOTOS.length);
    }, 5200);

    const workTimer =
      activeSlots.length > 1
        ? window.setInterval(() => {
            setSlotIdx((prev) => (prev + 1) % activeSlots.length);
          }, 6800)
        : undefined;

    return () => {
      window.clearInterval(photoTimer);
      if (workTimer !== undefined) window.clearInterval(workTimer);
    };
  }, [animateSmooth, paused, activeSlots.length]);

  const currentPhoto = MWEPUTITE_VVIP_PROMAX_PHOTOS[photoIdx] ?? MWEPUTITE_VVIP_PROMAX_PHOTOS[0];
  const currentSlot = activeSlots[slotIdx] ?? activeSlots[0];

  const matchedItem = items.find(
    (it) =>
      it.id === currentSlot?.itemId ||
      (isNdotoBannerEntry(currentSlot) && isNdotoBannerEntry(it))
  );
  const currentIsNdoto = isNdotoBannerEntry(currentSlot) || isNdotoBannerEntry(matchedItem);
  const rawCover =
    matchedItem?.coverImageUrl ||
    currentSlot?.coverImageUrl ||
    currentPhoto.src;
  const resolvedCover = currentIsNdoto && isLegacyNdotoAsset(rawCover)
    ? NDOTO_OFFICIAL_COVER
    : rawCover;
  const resolvedCreator = currentIsNdoto
    ? NDOTO_OFFICIAL_AUTHOR
    : matchedItem?.creator || currentSlot?.creator || 'Partenaire Himara';
  const rawSummary = matchedItem?.summary || currentSlot?.summary || '';
  const resolvedSummary =
    currentIsNdoto && isLegacyNdotoCopy(rawSummary) ? NDOTO_OFFICIAL_SUMMARY : rawSummary;

  const getBranchName = (branchId: string) => {
    if (branchId === 'app') return 'Himara App';
    if (branchId === 'kiosque') return 'Himara Kiosque';
    if (branchId === 'evenement') return 'Himara Événement';
    if (branchId === 'emplois') return 'Himara Emplois';
    if (branchId === 'boutique') return 'Boutique Vendeur';
    return branches.find((b) => b.id === branchId)?.name || branchId;
  };

  const openSlotTarget = (slot: VvipPromaxSlot) => {
    if (slot.branch === 'emplois' || slot.itemId.startsWith('job:')) {
      onNavigate('jobs', {
        jobsTab: 'browse',
        jobOfferId: slot.itemId.replace(/^job:/, ''),
      });
      return;
    }
    if (slot.branch === 'boutique' || slot.itemId.startsWith('shop:')) {
      onNavigate('seller-space', {
        shopSlug: slot.itemId.replace(/^shop:/, ''),
      });
      return;
    }
    onNavigate('product-detail', { itemId: slot.itemId });
  };

  const getSlotPermalink = (slot: VvipPromaxSlot) => {
    if (slot.branch === 'emplois' || slot.itemId.startsWith('job:')) {
      return `#offre/${encodeURIComponent(slot.itemId.replace(/^job:/, ''))}`;
    }
    if (slot.branch === 'boutique' || slot.itemId.startsWith('shop:')) {
      return `#boutique/${encodeURIComponent(slot.itemId.replace(/^shop:/, ''))}`;
    }
    return `#produit/${encodeURIComponent(slot.itemId)}`;
  };

  const handleRenewClick = async (slot: VvipPromaxSlot) => {
    setRenewingId(slot.id);
    setRenewMessage('');
    try {
      await onRenewSlot(slot.id);
      setRenewMessage(
        `« ${slot.title} » renouvelé pour 7 jours supplémentaires dans Mweputite « VVIP Promax ».`
      );
      window.setTimeout(() => setRenewMessage(''), 5000);
    } catch (err) {
      setRenewMessage(
        err instanceof Error ? err.message : 'Impossible de renouveler cette promotion pour le moment.'
      );
    } finally {
      setRenewingId(null);
    }
  };

  const safeExternal = sanitizeExternalUrl(currentSlot?.externalUrl);

  return (
    <section
      aria-label="Mweputite VVIP Promax"
      className={`${containerClass} mx-auto px-4 md:px-8 pt-8 pb-4`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className={`${cardRadius} relative overflow-hidden border border-[#D4A537]/65 bg-[#081A12] text-white shadow-xl`}
      >
        {/* Fond photographique rotatif lumineux des 4 panoramas transmis */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          <AnimatePresence mode="sync">
            <motion.img
              key={currentPhoto.src}
              src={currentPhoto.src}
              alt={currentPhoto.caption}
              initial={animateSmooth ? { opacity: 0, scale: 1.03 } : false}
              animate={{ opacity: 0.94, scale: 1 }}
              exit={animateSmooth ? { opacity: 0 } : undefined}
              transition={{ duration: 1.05, ease: 'easeOut' }}
              className="absolute inset-0 w-full h-full object-cover"
            />
          </AnimatePresence>
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(100deg, rgba(6, 22, 15, 0.88) 0%, rgba(8, 28, 20, 0.72) 48%, rgba(6, 22, 15, 0.24) 100%)',
            }}
          />
        </div>

        {/* Contenu principal du grand panneau publicitaire unique */}
        <div className="relative z-10 p-5 sm:p-8 lg:p-10 space-y-6">
          {/* En-tête éditorial du panneau + contrôle de défilement des 4 photos */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/15 pb-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#D4A537]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Panneau publicitaire principal</span>
                <span aria-hidden="true">·</span>
                <span>Cycle garanti 7 jours sans éviction</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {slotIdx + 1} / {activeSlots.length} en rotation
                </span>
              </div>
              <h2
                className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                Mweputite &laquo; VVIP Promax &raquo;
              </h2>
              <p className="text-xs sm:text-sm text-[#EEF3EE] max-w-3xl leading-relaxed">
                Toute œuvre ou article nouvellement publié intègre automatiquement ce grand panneau rotatif pendant{' '}
                <strong className="text-white">7 jours complets</strong>, sans jamais être chassé ni remplacé par de nouvelles publications, avec renouvellement à la demande.
              </p>
            </div>

            {/* Vignettes des 4 photos en défilement continu */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                {MWEPUTITE_VVIP_PROMAX_PHOTOS.map((photo, idx) => (
                  <button
                    key={photo.src}
                    type="button"
                    onClick={() => setPhotoIdx(idx)}
                    aria-label={`Afficher le visuel ${idx + 1} du panneau Mweputite VVIP Promax`}
                    className={`relative w-12 h-9 sm:w-14 sm:h-10 rounded-md overflow-hidden border transition-all cursor-pointer ${
                      idx === photoIdx
                        ? 'border-[#D4A537] ring-2 ring-[#D4A537]/50 scale-105'
                        : 'border-white/30 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <ResilientImage
                      src={photo.src}
                      alt={photo.caption}
                      fallbackTitle={`Visuel ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Reprendre le défilement automatique' : 'Mettre en pause le défilement'}
                className="w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 border border-white/25 flex items-center justify-center text-white cursor-pointer"
              >
                {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Corps en 2 colonnes : Fiche œuvre active + Grande image directe sans petit tableau */}
          {currentSlot && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
              {/* Colonne gauche : détails & actions */}
              <div className="lg:col-span-6 flex flex-col justify-between gap-5">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentSlot.id}
                    initial={animateSmooth ? { opacity: 0, y: 8 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    exit={animateSmooth ? { opacity: 0, y: -8 } : undefined}
                    transition={{ duration: 0.28 }}
                    className="space-y-3.5"
                  >
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#D4A537] font-semibold">
                      <span>{getBranchName(currentSlot.branch)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#EEF3EE]">{currentSlot.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-emerald-300 font-mono tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        {formatRemainingDuration(currentSlot.expiresAt, nowMs)}
                      </span>
                      {currentSlot.renewalCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#D4A537] font-mono tabular-nums">
                            {currentSlot.renewalCount} renouvellement{currentSlot.renewalCount > 1 ? 's' : ''}
                          </span>
                        </>
                      )}
                    </div>

                    <h3
                      className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight"
                      style={{ textWrap: 'balance' }}
                    >
                      {currentSlot.title}
                    </h3>

                    <div className="text-xs sm:text-sm text-[#EEF3EE]">
                      Par <span className="font-semibold text-white">{resolvedCreator}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums text-base sm:text-lg font-bold text-[#D4A537]">
                        {currentSlot.branch === 'emplois' || currentSlot.branch === 'boutique'
                          ? currentSlot.priceLabel ||
                            (currentSlot.branch === 'emplois' ? 'Offre d’emploi' : 'Boutique en ligne')
                          : formatStorePrice(currentSlot.priceUsd, system.defaultCurrency)}
                      </span>
                    </div>

                    <p className="text-sm sm:text-base text-[#F2F5F2] leading-relaxed max-w-2xl">
                      {resolvedSummary}
                    </p>
                  </motion.div>
                </AnimatePresence>

                <div className="space-y-4">
                  <TableauActionsBar
                    targetId={`item:${currentSlot.itemId}`}
                    permalinkHash={getSlotPermalink(currentSlot)}
                    title={currentSlot.title}
                    externalUrl={safeExternal}
                    externalLabel="Lien officiel"
                    counts={reactionsMap[`item:${currentSlot.itemId}`]}
                    userEmotions={userEmotionsMap[`item:${currentSlot.itemId}`]}
                    onToggleEmotion={onToggleEmotion}
                    onOpenInternal={() => openSlotTarget(currentSlot)}
                    darkSurface
                  />

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openSlotTarget(currentSlot)}
                      style={{ backgroundColor: accentColor }}
                      className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full hover:opacity-95 text-[#17231D] text-xs sm:text-sm font-bold shadow-md transition-transform hover:-translate-y-0.5 whitespace-nowrap cursor-pointer"
                    >
                      <span>
                        {currentSlot.branch === 'emplois'
                          ? 'Voir l’offre'
                          : currentSlot.branch === 'boutique'
                            ? 'Visiter la boutique'
                            : 'Découvrir l’œuvre'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={renewingId === currentSlot.id}
                      onClick={() => void handleRenewClick(currentSlot)}
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-full border border-[#D4A537]/75 bg-black/40 hover:bg-[#D4A537] hover:text-[#17231D] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${renewingId === currentSlot.id ? 'animate-spin' : ''}`}
                      />
                      <span>
                        {renewingId === currentSlot.id ? 'Renouvellement...' : 'Renouveler +7 jours'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate('publish-select')}
                      style={{ backgroundColor: primaryColor }}
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-full border border-white/25 hover:border-[#D4A537] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Publier ici (7 jours)</span>
                    </button>
                  </div>

                  {renewMessage && (
                    <div className="text-xs font-medium text-emerald-300">{renewMessage}</div>
                  )}
                </div>
              </div>

              {/* Colonne droite : Visuel pleine couverture, net et sans rognage du titre ou de l'auteur */}
              <div className="lg:col-span-6 relative min-h-[420px] sm:min-h-[480px] lg:min-h-[520px] rounded-xl overflow-hidden shadow-2xl bg-[#07150F] border border-[#D4A537]/40 flex items-center justify-center">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${currentSlot.id}-visual`}
                    initial={animateSmooth ? { opacity: 0, scale: 1.02 } : false}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={animateSmooth ? { opacity: 0 } : undefined}
                    transition={{ duration: 0.35 }}
                    className="relative w-full h-full min-h-[420px] sm:min-h-[480px] lg:min-h-[520px] flex items-center justify-center p-3 sm:p-4"
                  >
                    <img
                      src={resolvedCover}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-45 pointer-events-none"
                    />
                    <ResilientImage
                      src={resolvedCover}
                      alt={currentSlot.title}
                      fallbackTitle={currentSlot.title}
                      className="relative z-10 w-full h-full max-h-[500px] object-contain mx-auto rounded-lg drop-shadow-2xl"
                    />
                  </motion.div>
                </AnimatePresence>

                {activeSlots.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setSlotIdx((prev) => (prev - 1 + activeSlots.length) % activeSlots.length)
                      }
                      aria-label="Œuvre précédente dans Mweputite VVIP Promax"
                      className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/45 hover:bg-black/75 border border-white/30 flex items-center justify-center text-white transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlotIdx((prev) => (prev + 1) % activeSlots.length)}
                      aria-label="Œuvre suivante dans Mweputite VVIP Promax"
                      className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/45 hover:bg-black/75 border border-white/30 flex items-center justify-center text-white transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* File de rotation protégée : toutes les œuvres actives restent visibles sans jamais être chassées */}
          {activeSlots.length > 0 && (
            <div className="pt-4 border-t border-white/15">
              <div className="flex items-center justify-between gap-2 mb-3 text-xs text-[#DCE3DC]">
                <span className="font-semibold text-white">
                  File de rotation active (7 jours · Aucune exclusion par les nouveautés)
                </span>
                <span className="font-mono tabular-nums text-[#D4A537]">
                  {activeSlots.length} publication{activeSlots.length > 1 ? 's' : ''} maintenue{activeSlots.length > 1 ? 's' : ''}
                </span>
              </div>
              <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
                {activeSlots.map((slot, idx) => {
                  const isCurrent = idx === slotIdx;
                  const itemMatch = items.find(
                    (it) =>
                      it.id === slot.itemId ||
                      (isNdotoBannerEntry(slot) && isNdotoBannerEntry(it))
                  );
                  const slotIsNdoto = isNdotoBannerEntry(slot) || isNdotoBannerEntry(itemMatch);
                  const rawThumb = itemMatch?.coverImageUrl || slot.coverImageUrl || currentPhoto.src;
                  const thumb = slotIsNdoto && isLegacyNdotoAsset(rawThumb) ? NDOTO_OFFICIAL_COVER : rawThumb;
                  const thumbCreator = slotIsNdoto
                    ? NDOTO_OFFICIAL_AUTHOR
                    : itemMatch?.creator || slot.creator;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setSlotIdx(idx)}
                      className={`shrink-0 w-56 sm:w-64 rounded-lg p-2.5 border text-left transition-all flex items-center gap-3 cursor-pointer ${
                        isCurrent
                          ? 'bg-white/15 border-[#D4A537] shadow-md'
                          : 'bg-black/35 border-white/15 hover:border-white/40'
                      }`}
                    >
                      <ResilientImage
                        src={thumb}
                        alt={slot.title}
                        fallbackTitle={slot.title}
                        className="w-11 h-12 rounded-md object-contain bg-black/50 shrink-0 border border-white/15"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white truncate">{slot.title}</div>
                        <div className="text-[11px] text-[#DCE3DC] truncate">{thumbCreator}</div>
                        <div className="text-[10px] font-mono tabular-nums text-[#D4A537] truncate">
                          {formatRemainingDuration(slot.expiresAt, nowMs)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
