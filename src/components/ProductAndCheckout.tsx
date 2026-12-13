import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  LifeBuoy,
  Lock,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  BranchDefinition,
  OrderReceipt,
  PageRoute,
  PaymentMethodConfig,
  StoreItem,
  SystemConfig,
} from '../types/himara';
import { formatStorePrice } from '../utils/formatPrice';
import {
  copyTextSafely,
  getLiveBoutiqueUrl,
  isFacebookOrInAppBrowser,
  readImageAsDataUrl,
  safeFetchJson,
  sanitizeExternalUrl,
} from '../utils/himaraHelpers';
import { PaymentBrandLogo, maskAccountInfo } from './PaymentBrandLogo';
import { LegalSignatureClauseBox } from './LegalSignatureClauseBox';
import { OFFICIAL_LEGAL_CHECKBOX_LABEL } from '../data/himaraLegalCharter';
import { downloadClientReceiptPdf } from '../utils/himaraPdfGenerator';
import {
  TableauActionsBar,
  type EmotionKey,
  type TableauReactionsMap,
  type UserEmotionsMap,
} from './TableauActionsBar';

function findItemDeliveryUrl(item: StoreItem): string {
  if (!item.technicalSpecs) return '';
  for (const [k, v] of Object.entries(item.technicalSpecs)) {
    if (
      /url|lien|pwa|store|play|web|billet|stream|mirror|download/i.test(k) &&
      typeof v === 'string'
    ) {
      const safe = sanitizeExternalUrl(v);
      if (safe) return safe;
    }
  }
  return '';
}

function buildItemDeliveryContent(
  item: StoreItem,
  order?: OrderReceipt
): string {
  const portalUrl = getLiveBoutiqueUrl('');
  const directUrl = findItemDeliveryUrl(item);
  const specLines = item.technicalSpecs
    ? Object.entries(item.technicalSpecs).map(([k, v]) => `${k} : ${v}`)
    : [];

  return [
    'HIMARA BOUTIQUE · L’OKAPI DU MONDE — PACK D’ACCÈS & LICENCE OFFICIELLE',
    '====================================================================',
    `Article : ${item.title} (${item.code})`,
    item.subtitle ? `Sous-titre : ${item.subtitle}` : '',
    `Branche : ${item.branch.toUpperCase()} · Catégorie : ${item.category}`,
    `Créateur / Éditeur : ${item.creator} (${item.country})`,
    `Version / Année : ${item.versionOrYear}`,
    `ISBN / SHA-256 / Code billet : ${item.sha256OrIsbn}`,
    order ? `Référence commande serveur : ${order.id}` : 'Accès direct confirmé',
    order ? `Statut paiement : ${order.status || 'Confirmée'}` : '',
    order ? `Titulaire : ${order.buyerName}` : '',
    directUrl ? `Lien d’accès / téléchargement direct : ${directUrl}` : '',
    '--------------------------------------------------------------------',
    'DESCRIPTION :',
    item.description || item.summary,
    specLines.length > 0 ? '\nCARACTÉRISTIQUES TECHNIQUES :\n' + specLines.join('\n') : '',
    '--------------------------------------------------------------------',
    `Portail officiel : ${portalUrl || '/'}`,
    'Support : himaragroup01@gmail.com · Centre d’aide intégré',
  ]
    .filter(Boolean)
    .join('\n');
}

function triggerItemDelivery(
  item: StoreItem,
  order?: OrderReceipt
): string {
  const content = buildItemDeliveryContent(item, order);
  try {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `Himara-${item.code}-${item.id}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  } catch {
    // Navigateur intégré (ex. Facebook WebView) peut bloquer les téléchargements blob
  }
  return content;
}

interface ProductDetailViewProps {
  item: StoreItem;
  allItems: StoreItem[];
  branches: BranchDefinition[];
  currency: SystemConfig['defaultCurrency'];
  orders?: OrderReceipt[];
  reactionsMap?: TableauReactionsMap;
  userEmotionsMap?: UserEmotionsMap;
  isAdminAuthenticated?: boolean;
  onAdminUpdateItem?: (updated: StoreItem) => Promise<void>;
  onAdminDeleteItem?: (itemId: string) => Promise<void>;
  onToggleEmotion?: (targetId: string, emotion: EmotionKey) => void;
  onNavigate: (
    route: PageRoute,
    opts?: { itemId?: string; branchId?: string; legalSlug?: string }
  ) => void;
  onAddToCart: (item: StoreItem, goCheckout?: boolean) => void;
  onAddReview: (itemId: string, author: string, rating: number, comment: string) => void;
}

export function ProductDetailView({
  item,
  allItems,
  branches,
  currency,
  orders = [],
  reactionsMap = {},
  userEmotionsMap = {},
  isAdminAuthenticated = false,
  onAdminUpdateItem,
  onAdminDeleteItem,
  onToggleEmotion,
  onNavigate,
  onAddToCart,
  onAddReview,
}: ProductDetailViewProps) {
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [deliveryDone, setDeliveryDone] = useState(false);
  const [inlineLicenseText, setInlineLicenseText] = useState('');

  // Private Admin Edit & Delete state
  const [isEditingAdmin, setIsEditingAdmin] = useState(false);
  const [confirmDeleteAdmin, setConfirmDeleteAdmin] = useState(false);
  const [adminActionBusy, setAdminActionBusy] = useState(false);
  const [adminActionMsg, setAdminActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [editDraft, setEditDraft] = useState({
    title: item.title,
    subtitle: item.subtitle || '',
    creator: item.creator,
    country: item.country,
    branch: item.branch,
    category: item.category,
    priceUsd: String(item.priceUsd ?? 0),
    priceLabel: item.priceLabel || '',
    summary: item.summary || '',
    description: item.description || '',
    coverImageUrl: item.coverImageUrl || '',
    galleryImages: item.galleryImages ?? [],
    formatOrType: item.formatOrType || '',
    versionOrYear: item.versionOrYear || '',
    sha256OrIsbn: item.sha256OrIsbn || '',
    downloadLabel: item.downloadLabel || '',
    status: item.status || 'Publié',
  });

  useEffect(() => {
    setIsEditingAdmin(false);
    setConfirmDeleteAdmin(false);
    setAdminActionMsg(null);
    setEditDraft({
      title: item.title,
      subtitle: item.subtitle || '',
      creator: item.creator,
      country: item.country,
      branch: item.branch,
      category: item.category,
      priceUsd: String(item.priceUsd ?? 0),
      priceLabel: item.priceLabel || '',
      summary: item.summary || '',
      description: item.description || '',
      coverImageUrl: item.coverImageUrl || '',
      galleryImages: item.galleryImages ?? [],
      formatOrType: item.formatOrType || '',
      versionOrYear: item.versionOrYear || '',
      sha256OrIsbn: item.sha256OrIsbn || '',
      downloadLabel: item.downloadLabel || '',
      status: item.status || 'Publié',
    });
  }, [item.id, item.title, item.coverImageUrl, item.creator, item.priceUsd, item.summary, item.description]);

  const unlockedOrder = orders.find(
    (ord) =>
      (ord.status === 'Confirmée (Gratuit)' ||
        ord.status === 'Payée & Confirmée' ||
        !ord.status) &&
      ord.items.some((oi) => oi.itemId === item.id)
  );
  const pendingOrder = !unlockedOrder
    ? orders.find(
        (ord) =>
          (ord.status === 'En attente de transfert' ||
            ord.status === 'Preuve soumise · En vérification admin') &&
          ord.items.some((oi) => oi.itemId === item.id)
      )
    : undefined;
  const directExternalDeliveryUrl = findItemDeliveryUrl(item);

  const branchName =
    branches.find((b) => b.id === item.branch)?.name ??
    (item.branch === 'app'
      ? 'Himara App'
      : item.branch === 'kiosque'
        ? 'Himara Kiosque'
        : item.branch === 'evenement'
          ? 'Himara Événement'
          : item.branch);
  const branchRoute: PageRoute =
    item.branch === 'app'
      ? 'app-branch'
      : item.branch === 'kiosque'
        ? 'kiosque-branch'
        : item.branch === 'evenement'
          ? 'event-branch'
          : 'custom-branch';

  const linkedItem = item.linkedItemId
    ? allItems.find((other) => other.id === item.linkedItemId)
    : undefined;

  const handleReviewSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!reviewAuthor.trim() || !reviewComment.trim()) return;
    onAddReview(item.id, reviewAuthor.trim(), reviewRating, reviewComment.trim());
    setReviewAuthor('');
    setReviewComment('');
    setReviewSubmitted(true);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-10 pb-20">
      <div className="flex flex-wrap items-center gap-4 mb-6">
        <button
          type="button"
          onClick={() => onNavigate(branchRoute, { branchId: item.branch })}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#113B2B] dark:text-[#D4A537] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Retour à {branchName}
        </button>
        <span className="text-[#17231D]/25 dark:text-white/25" aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#113B2B] dark:text-[#D4A537] hover:underline cursor-pointer"
        >
          Voir sur la page d&apos;accueil
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Info & Description */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-6 md:p-8">
            <div className="flex flex-wrap items-start gap-4 mb-6">
              {item.coverImageUrl ? (
                <img
                  src={item.coverImageUrl}
                  alt={item.title}
                  className="w-16 h-16 rounded-xl object-cover border border-[#D4A537]/60 shrink-0 shadow-sm"
                />
              ) : (
                <div
                  className="w-16 h-16 rounded-xl text-white font-display text-2xl font-bold flex items-center justify-center shrink-0"
                  style={{ backgroundColor: item.accentTone }}
                >
                  {item.code}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs text-[#5B675F] dark:text-[#B4BEB7] mb-1">
                  {branchName} · {item.category} · {item.versionOrYear}
                </div>
                <h1 className="font-display text-2xl md:text-3xl font-bold text-[#17231D] dark:text-white">
                  {item.title}
                </h1>
                {item.subtitle && (
                  <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7] mt-1">
                    {item.subtitle}
                  </p>
                )}
              </div>

              {isAdminAuthenticated && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#113B2B] dark:text-[#D4A537] mr-1">
                    <Lock className="w-3 h-3" />
                    Privé Admin
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteAdmin(false);
                      setAdminActionMsg(null);
                      setIsEditingAdmin((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#113B2B] hover:bg-[#19533D] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{isEditingAdmin ? 'Fermer l’édition' : 'Modifier'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingAdmin(false);
                      setAdminActionMsg(null);
                      setConfirmDeleteAdmin((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-full border border-red-600/50 bg-red-600/10 hover:bg-red-600 text-red-700 dark:text-red-300 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Supprimer</span>
                  </button>
                </div>
              )}
            </div>

            {isAdminAuthenticated && adminActionMsg && (
              <div
                className={`mb-5 rounded-lg border px-4 py-2.5 text-xs font-medium ${
                  adminActionMsg.type === 'ok'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                    : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
                }`}
              >
                {adminActionMsg.text}
              </div>
            )}

            {isAdminAuthenticated && confirmDeleteAdmin && (
              <div className="mb-6 rounded-xl border border-red-500/50 bg-red-50 dark:bg-red-950/30 p-4 space-y-3">
                <div className="text-xs font-bold text-red-800 dark:text-red-200">
                  Confirmation privée Administrateur · Supprimer « {item.title} » ?
                </div>
                <p className="text-xs text-red-700 dark:text-red-300 leading-relaxed">
                  Cette action retire définitivement la publication du catalogue public et de Mweputite « VVIP Promax ».
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={adminActionBusy}
                    onClick={async () => {
                      if (!onAdminDeleteItem) return;
                      setAdminActionBusy(true);
                      setAdminActionMsg(null);
                      try {
                        await onAdminDeleteItem(item.id);
                      } catch (err) {
                        setAdminActionMsg({
                          type: 'err',
                          text: err instanceof Error ? err.message : 'Erreur lors de la suppression.',
                        });
                      } finally {
                        setAdminActionBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{adminActionBusy ? 'Suppression...' : 'Confirmer la suppression'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={adminActionBusy}
                    onClick={() => setConfirmDeleteAdmin(false)}
                    className="px-4 py-2 rounded-full border border-[#17231D]/20 dark:border-white/20 text-xs font-semibold text-[#17231D] dark:text-white cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}

            {isAdminAuthenticated && isEditingAdmin && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!onAdminUpdateItem) return;
                  setAdminActionBusy(true);
                  setAdminActionMsg(null);
                  try {
                    const numericPrice = Math.max(0, Number(editDraft.priceUsd) || 0);
                    await onAdminUpdateItem({
                      ...item,
                      title: editDraft.title.trim() || item.title,
                      subtitle: editDraft.subtitle.trim(),
                      creator: editDraft.creator.trim() || item.creator,
                      country: editDraft.country.trim() || item.country,
                      branch: editDraft.branch,
                      category: editDraft.category.trim() || item.category,
                      priceUsd: numericPrice,
                      priceLabel:
                        editDraft.priceLabel.trim() ||
                        (numericPrice === 0
                          ? 'Gratuit'
                          : `${numericPrice.toFixed(2).replace('.', ',')} $`),
                      summary: editDraft.summary.trim(),
                      description: editDraft.description.trim(),
                      coverImageUrl: editDraft.coverImageUrl.trim() || undefined,
                      galleryImages: editDraft.galleryImages,
                      formatOrType: editDraft.formatOrType.trim() || undefined,
                      versionOrYear: editDraft.versionOrYear.trim() || item.versionOrYear,
                      sha256OrIsbn: editDraft.sha256OrIsbn.trim() || item.sha256OrIsbn,
                      downloadLabel: editDraft.downloadLabel.trim() || item.downloadLabel,
                      status: editDraft.status as StoreItem['status'],
                      adminEditedAt: new Date().toISOString(),
                    });
                    setIsEditingAdmin(false);
                    setAdminActionMsg({
                      type: 'ok',
                      text: 'Modifications enregistrées et publiées immédiatement.',
                    });
                  } catch (err) {
                    setAdminActionMsg({
                      type: 'err',
                      text: err instanceof Error ? err.message : 'Échec de l’enregistrement.',
                    });
                  } finally {
                    setAdminActionBusy(false);
                  }
                }}
                className="mb-6 rounded-xl border border-[#D4A537]/60 bg-[#FAF9F4] dark:bg-[#13221B] p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#17231D]/10 dark:border-white/10 pb-2.5">
                  <span className="text-xs font-bold text-[#113B2B] dark:text-[#D4A537] inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    Édition directe Administrateur · {item.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditingAdmin(false)}
                    className="text-xs text-[#5B675F] hover:text-[#17231D] dark:text-[#B4BEB7] dark:hover:text-white cursor-pointer"
                  >
                    Fermer
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA]">Titre</span>
                    <input
                      type="text"
                      required
                      value={editDraft.title}
                      onChange={(e) => setEditDraft((p) => ({ ...p, title: e.target.value }))}
                      className="w-full h-10 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0D1914] text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA]">Auteur / Créateur</span>
                    <input
                      type="text"
                      required
                      value={editDraft.creator}
                      onChange={(e) => setEditDraft((p) => ({ ...p, creator: e.target.value }))}
                      className="w-full h-10 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0D1914] text-xs"
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA]">Sous-titre</span>
                    <input
                      type="text"
                      value={editDraft.subtitle}
                      onChange={(e) => setEditDraft((p) => ({ ...p, subtitle: e.target.value }))}
                      className="w-full h-10 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0D1914] text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA]">Branche</span>
                    <select
                      value={editDraft.branch}
                      onChange={(e) => setEditDraft((p) => ({ ...p, branch: e.target.value }))}
                      className="w-full h-10 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0D1914] text-xs"
                    >
                      <option value="app">Himara App</option>
                      <option value="kiosque">Himara Kiosque</option>
                      <option value="evenement">Himara Événement</option>
                      {branches
                        .filter((b) => !['app', 'kiosque', 'evenement'].includes(b.id))
                        .map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA]">Catégorie</span>
                    <input
                      type="text"
                      value={editDraft.category}
                      onChange={(e) => setEditDraft((p) => ({ ...p, category: e.target.value }))}
                      className="w-full h-10 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0D1914] text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA]">Prix (USD $)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={editDraft.priceUsd}
                      onChange={(e) =>
                        setEditDraft((p) => ({
                          ...p,
                          priceUsd: e.target.value,
                          priceLabel:
                            Number(e.target.value) === 0
                              ? 'Gratuit'
                              : `${Number(e.target.value || 0).toFixed(2).replace('.', ',')} $`,
                        }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0D1914] text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA]">Statut de publication</span>
                    <select
                      value={editDraft.status}
                      onChange={(e) =>
                        setEditDraft((p) => ({
                          ...p,
                          status: e.target.value as StoreItem['status'],
                        }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0D1914] text-xs"
                    >
                      <option value="Publié">Publié (Public + VVIP Promax)</option>
                      <option value="Brouillon">Brouillon (Privé)</option>
                      <option value="Retiré">Retiré du public</option>
                    </select>
                  </label>
                </div>

                {/* Couverture / Image principale */}
                <div className="space-y-2 text-xs">
                  <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA] block">
                    Image / Couverture de l’article
                  </span>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#113B2B] hover:bg-[#19533D] text-white font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Choisir une image</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const dataUrl = await readImageAsDataUrl(file);
                            setEditDraft((p) => ({ ...p, coverImageUrl: dataUrl }));
                          } catch {
                            setAdminActionMsg({
                              type: 'err',
                              text: 'Impossible de charger ce fichier image.',
                            });
                          }
                        }}
                      />
                    </label>
                    <input
                      type="text"
                      value={editDraft.coverImageUrl}
                      onChange={(e) =>
                        setEditDraft((p) => ({ ...p, coverImageUrl: e.target.value }))
                      }
                      placeholder="/assets/... ou https://..."
                      className="flex-1 min-w-[200px] h-9 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0D1914] text-xs font-mono"
                    />
                  </div>
                </div>

                {editDraft.galleryImages.length > 0 && (
                  <div className="space-y-1.5 text-xs">
                    <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA] block">
                      Images de galerie ({editDraft.galleryImages.length})
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {editDraft.galleryImages.map((gUrl, gIdx) => (
                        <div
                          key={`${gIdx}-${gUrl.slice(0, 24)}`}
                          className="relative w-16 h-12 rounded-md overflow-hidden border border-[#D4A537]/50"
                        >
                          <img src={gUrl} alt="" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            aria-label="Retirer cette image"
                            onClick={() =>
                              setEditDraft((p) => ({
                                ...p,
                                galleryImages: p.galleryImages.filter((_, i) => i !== gIdx),
                              }))
                            }
                            className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA]">Version / Année</span>
                    <input
                      type="text"
                      value={editDraft.versionOrYear}
                      onChange={(e) => setEditDraft((p) => ({ ...p, versionOrYear: e.target.value }))}
                      className="w-full h-9 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0D1914] text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA]">Format / Livraison</span>
                    <input
                      type="text"
                      value={editDraft.formatOrType}
                      onChange={(e) => setEditDraft((p) => ({ ...p, formatOrType: e.target.value }))}
                      className="w-full h-9 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0D1914] text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA]">ISBN / SHA-256</span>
                    <input
                      type="text"
                      value={editDraft.sha256OrIsbn}
                      onChange={(e) => setEditDraft((p) => ({ ...p, sha256OrIsbn: e.target.value }))}
                      className="w-full h-9 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0D1914] text-xs font-mono"
                    />
                  </label>
                </div>

                <label className="space-y-1 block text-xs">
                  <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA]">Résumé court (panneau &amp; carrousels)</span>
                  <textarea
                    rows={2}
                    value={editDraft.summary}
                    onChange={(e) => setEditDraft((p) => ({ ...p, summary: e.target.value }))}
                    className="w-full p-2.5 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0D1914] text-xs"
                  />
                </label>

                <label className="space-y-1 block text-xs">
                  <span className="font-semibold text-[#17231D] dark:text-[#E7E5DA]">Description complète</span>
                  <textarea
                    rows={4}
                    value={editDraft.description}
                    onChange={(e) => setEditDraft((p) => ({ ...p, description: e.target.value }))}
                    className="w-full p-2.5 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0D1914] text-xs"
                  />
                </label>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={adminActionBusy}
                    className="px-5 py-2 rounded-full bg-[#D4A537] hover:opacity-95 text-[#17231D] text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    {adminActionBusy ? 'Enregistrement...' : 'Enregistrer les modifications'}
                  </button>
                  <button
                    type="button"
                    disabled={adminActionBusy}
                    onClick={() => setIsEditingAdmin(false)}
                    className="px-4 py-2 rounded-full border border-[#17231D]/20 dark:border-white/20 text-xs font-semibold text-[#17231D] dark:text-white cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </form>
            )}

            {item.coverImageUrl && (
              <div className="mb-6 flex justify-center">
                <div className="inline-block max-w-full rounded-xl overflow-hidden border border-[#D4A537]/45 shadow-md bg-[#FAF9F5] dark:bg-[#101C16]">
                  <img
                    src={item.coverImageUrl}
                    alt={item.title}
                    className="block w-auto h-auto max-w-full max-h-[580px] object-contain"
                  />
                </div>
              </div>
            )}

            <p className="text-sm md:text-base text-[#17231D] dark:text-[#E7E5DA] leading-relaxed mb-6">
              {item.description}
            </p>

            {item.galleryImages && item.galleryImages.length > 0 && (
              <div className="mb-6">
                <div className="text-xs font-bold text-[#113B2B] dark:text-[#D4A537] mb-2">
                  Galerie visuelle &amp; Espace vert ({item.galleryImages.length})
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {item.galleryImages.map((imgSrc, idx) => (
                    <div
                      key={`${item.id}-gal-${idx}`}
                      className="rounded-lg overflow-hidden border border-[#D4A537]/40 bg-[#0C2B1F] aspect-[4/3]"
                    >
                      <img
                        src={imgSrc}
                        alt={`${item.title} — visuel ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-[#17231D]/10 dark:border-white/10 text-xs">
              <div>
                <span className="text-[#5B675F] dark:text-[#B4BEB7] block mb-0.5">
                  Créateur / Éditeur
                </span>
                <span className="font-semibold text-[#17231D] dark:text-white">
                  {item.creator} ({item.country})
                </span>
              </div>
              <div>
                <span className="text-[#5B675F] dark:text-[#B4BEB7] block mb-0.5">
                  {item.branch === 'app'
                    ? 'Empreinte SHA-256 / Référence'
                    : item.branch === 'evenement'
                      ? 'Code Événement / Billetterie'
                      : 'ISBN / Certificat'}
                </span>
                <span className="font-mono text-[#17231D] dark:text-[#D4A537] break-all">
                  {item.sha256OrIsbn}
                </span>
              </div>
              {item.platforms && (
                <div>
                  <span className="text-[#5B675F] dark:text-[#B4BEB7] block mb-0.5">
                    Plateformes compatibles
                  </span>
                  <span className="font-medium text-[#17231D] dark:text-white">
                    {item.platforms.join(' · ')}
                  </span>
                </div>
              )}
              {item.formatOrType && (
                <div>
                  <span className="text-[#5B675F] dark:text-[#B4BEB7] block mb-0.5">
                    Format / Livraison
                  </span>
                  <span className="font-medium text-[#17231D] dark:text-white">
                    {item.formatOrType}
                  </span>
                </div>
              )}
            </div>

            {item.technicalSpecs && Object.keys(item.technicalSpecs).length > 0 && (
              <div className="mt-5 pt-5 border-t border-[#17231D]/10 dark:border-white/10">
                <div className="text-xs font-bold text-[#113B2B] dark:text-[#D4A537] mb-3">
                  Détails techniques, fichiers &amp; métadonnées complètes
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {Object.entries(item.technicalSpecs).map(([specKey, specVal]) => (
                    <div
                      key={specKey}
                      className="rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#17231D]/10 dark:border-white/10 px-3 py-2"
                    >
                      <span className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7] block">
                        {specKey}
                      </span>
                      <span className="font-medium text-[#17231D] dark:text-white break-all">
                        {specVal}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Passerelle Kiosque <-> App */}
          {linkedItem && (
            <div className="rounded-xl himara-panel-dark-motion text-[#F4F3EB] border border-[#D4A537]/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ArrowLeftRight className="w-5 h-5 text-[#D4A537] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-[#D4A537] mb-0.5">
                    Passerelle Kiosque ↔ App
                  </div>
                  <div className="text-sm font-semibold text-white">
                    Complément officiel : {linkedItem.title}
                  </div>
                  <div className="text-xs text-[#CFCBC0]">{linkedItem.summary}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('product-detail', { itemId: linkedItem.id })}
                className="min-h-[38px] px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold shrink-0 cursor-pointer"
              >
                Ouvrir ({formatStorePrice(linkedItem.priceUsd, currency)})
              </button>
            </div>
          )}

          {/* Customer Reviews (Étape 7 du tunnel Acheter) */}
          <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#17231D] dark:text-white">
                Avis clients ({item.reviews.length})
              </h2>
              <span className="inline-flex items-center gap-1 font-mono text-sm font-semibold text-[#113B2B] dark:text-[#D4A537]">
                <Star className="w-4 h-4 fill-[#D4A537] text-[#D4A537]" />
                {item.rating.toFixed(1)} / 5
              </span>
            </div>

            {item.reviews.length > 0 && (
              <div className="space-y-3">
                {item.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-4 rounded-lg bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#17231D]/10 dark:border-white/10"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <strong className="text-[#17231D] dark:text-white">{rev.author}</strong>
                      <span className="font-mono text-[#5B675F] dark:text-[#B4BEB7]">
                        {rev.date} · {rev.rating}/5
                      </span>
                    </div>
                    <p className="text-xs text-[#4F5B53] dark:text-[#DCE3DC]">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleReviewSubmit} className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-3">
              <div className="text-xs font-semibold text-[#17231D] dark:text-white">
                Laisser un avis après acquisition
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={reviewAuthor}
                  onChange={(e) => setReviewAuthor(e.target.value)}
                  placeholder="Votre nom"
                  className="sm:col-span-2 h-10 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                />
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  aria-label="Note sur 5"
                  className="h-10 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
                >
                  <option value={5}>5 / 5 — Excellent</option>
                  <option value={4}>4 / 5 — Très bien</option>
                  <option value={3}>3 / 5 — Correct</option>
                  <option value={2}>2 / 5 — Moyen</option>
                  <option value={1}>1 / 5 — Insuffisant</option>
                </select>
              </div>
              <textarea
                rows={2}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Votre retour d'expérience..."
                className="w-full p-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-[#FAF9F4] dark:bg-[#1A2B23] text-xs"
              />
              <div className="flex items-center justify-between gap-3">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-[#113B2B] hover:bg-[#1A533D] text-white text-xs font-semibold cursor-pointer"
                >
                  Publier l'avis
                </button>
                {reviewSubmitted && (
                  <span className="text-xs text-[#113B2B] dark:text-[#D4A537] font-medium">
                    Avis ajouté avec succès.
                  </span>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Right Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 rounded-xl himara-panel-motion border border-[#D4A537]/60 p-6 space-y-5 shadow-sm">
          <div className="flex items-baseline justify-between pb-4 border-b border-[#17231D]/10 dark:border-white/10">
            <span className="text-xs font-medium text-[#5B675F] dark:text-[#B4BEB7]">
              Prix public
            </span>
            <span className="font-display text-3xl font-bold tabular-nums text-[#113B2B] dark:text-[#D4A537]">
              {formatStorePrice(item.priceUsd, currency)}
            </span>
          </div>

          <div className="space-y-2 text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
            <div>• Délivrance immédiate dès confirmation du paiement</div>
            <div>• Reçu officiel et certificat d’accès générés sur le serveur</div>
            <div>• Formule créateur appliquée : {item.commissionRate} %</div>
          </div>

          {unlockedOrder && (
            <div className="rounded-xl bg-[#113B2B] text-white border border-[#D4A537] p-4 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-[#D4A537]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Accès débloqué · Commande {unlockedOrder.id}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const deliveredContent = triggerItemDelivery(item, unlockedOrder);
                  if (isFacebookOrInAppBrowser()) {
                    setInlineLicenseText(deliveredContent);
                  }
                  setDeliveryDone(true);
                  window.setTimeout(() => setDeliveryDone(false), 3000);
                }}
                className="w-full min-h-[42px] rounded-full bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {deliveryDone ? 'Téléchargement lancé !' : `${item.downloadLabel} maintenant`}
              </button>
              <button
                type="button"
                onClick={() =>
                  setInlineLicenseText((prev) =>
                    prev ? '' : buildItemDeliveryContent(item, unlockedOrder)
                  )
                }
                className="text-[11px] font-semibold text-[#D4A537] underline cursor-pointer block"
              >
                {inlineLicenseText
                  ? 'Masquer le certificat texte'
                  : 'Afficher le certificat & accès ici (mobile / Facebook)'}
              </button>
              {inlineLicenseText && (
                <pre className="whitespace-pre-wrap rounded-lg bg-black/35 p-3 text-[11px] font-mono text-[#F4F3EB] max-h-56 overflow-y-auto">
                  {inlineLicenseText}
                </pre>
              )}
              {directExternalDeliveryUrl && (
                <a
                  href={directExternalDeliveryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#D4A537] hover:underline"
                >
                  Ouvrir le lien direct du produit
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          {pendingOrder && !unlockedOrder && (
            <div className="rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537] p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-[#113B2B] dark:text-[#D4A537]">
                <Clock className="w-4 h-4 shrink-0" />
                <span>Commande {pendingOrder.id} en cours</span>
              </div>
              <p className="text-[#4F5B53] dark:text-[#B4BEB7]">
                Statut : {pendingOrder.status}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('checkout')}
                className="text-[#113B2B] dark:text-[#D4A537] font-bold hover:underline cursor-pointer"
              >
                Finaliser / actualiser ma commande →
              </button>
            </div>
          )}

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => onAddToCart(item, true)}
              className="w-full min-h-[44px] rounded-full bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-sm font-bold transition-colors cursor-pointer"
            >
              {item.priceUsd === 0 ? 'Obtenir gratuitement maintenant' : 'Acheter maintenant'}
            </button>
            <button
              type="button"
              onClick={() => onAddToCart(item, false)}
              className="w-full min-h-[42px] rounded-full bg-[#113B2B] hover:bg-[#19543D] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              Ajouter au panier
            </button>
          </div>

          <TableauActionsBar
            targetId={`item:${item.id}`}
            permalinkHash={`#produit/${encodeURIComponent(item.id)}`}
            title={item.title}
            externalUrl={directExternalDeliveryUrl}
            externalLabel="Lien direct produit"
            counts={reactionsMap[`item:${item.id}`]}
            userEmotions={userEmotionsMap[`item:${item.id}`]}
            onToggleEmotion={onToggleEmotion}
          />

          <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => onNavigate('help-center')}
              className="inline-flex items-center gap-1.5 text-[#113B2B] dark:text-[#D4A537] hover:underline cursor-pointer"
            >
              <LifeBuoy className="w-3.5 h-3.5" />
              Centre d'aide & Assistant King
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="text-[#4F5B53] dark:text-[#B4BEB7] hover:underline cursor-pointer"
            >
              Contacter le support
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PaymentsServerStatus {
  serverConnected: boolean;
  connectedRailsCount?: number;
  stripeLive?: boolean;
  paypalLive?: boolean;
  cinetpayLive?: boolean;
  flutterwaveLive?: boolean;
  mobileMoneyGateway?: string | null;
  rails?: Record<
    string,
    { id?: string; name?: string; mode: string; provider: string; serverConnected?: boolean }
  >;
}

interface CartCheckoutViewProps {
  mode: 'cart' | 'checkout';
  cart: { item: StoreItem; quantity: number }[];
  paymentMethods: PaymentMethodConfig[];
  branches: BranchDefinition[];
  currency: SystemConfig['defaultCurrency'];
  initialPaymentId?: string;
  lastReceipt: OrderReceipt | null;
  paymentNotice?: string;
  defaultBuyerName?: string;
  defaultBuyerContact?: string;
  onUpdateQuantity: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onCompletePayment: (
    buyerName: string,
    buyerContact: string,
    paymentMethod: PaymentMethodConfig,
    legalAccepted: boolean
  ) => Promise<void>;
  onConfirmTransferProof?: (
    orderId: string,
    orderToken: string,
    transactionRef: string,
    buyerContact: string
  ) => Promise<void>;
  onRefreshOrderStatus?: (orderId: string, orderToken: string) => Promise<void>;
  onNavigate: (route: PageRoute, opts?: { itemId?: string; legalSlug?: string }) => void;
}

export function CartCheckoutView({
  mode,
  cart,
  paymentMethods,
  branches,
  currency,
  initialPaymentId,
  lastReceipt,
  paymentNotice,
  defaultBuyerName = '',
  defaultBuyerContact = '',
  onUpdateQuantity,
  onRemoveItem,
  onCompletePayment,
  onConfirmTransferProof,
  onRefreshOrderStatus,
  onNavigate,
}: CartCheckoutViewProps) {
  const enabledPayments = paymentMethods.filter((p) => p.enabled);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>(
    initialPaymentId && enabledPayments.some((p) => p.id === initialPaymentId)
      ? initialPaymentId
      : (enabledPayments[0]?.id ?? 'mpesa')
  );
  const [buyerName, setBuyerName] = useState(defaultBuyerName || 'Client Himara');
  const [buyerContact, setBuyerContact] = useState(defaultBuyerContact || '');
  const [revealAccount, setRevealAccount] = useState(false);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [legalHighlightError, setLegalHighlightError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [txRefInput, setTxRefInput] = useState('');
  const [txSubmitting, setTxSubmitting] = useState(false);
  const [txFeedback, setTxFeedback] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [serverStatus, setServerStatus] = useState<PaymentsServerStatus | null>(null);
  const [checkingServer, setCheckingServer] = useState(false);
  const [receiptDownloading, setReceiptDownloading] = useState(false);
  const [inlineOrderLicenseText, setInlineOrderLicenseText] = useState('');
  const [showInlineReceiptSummary, setShowInlineReceiptSummary] = useState(false);

  useEffect(() => {
    if (defaultBuyerName && buyerName === 'Client Himara') {
      setBuyerName(defaultBuyerName);
    }
    if (defaultBuyerContact && !buyerContact) {
      setBuyerContact(defaultBuyerContact);
    }
  }, [defaultBuyerName, defaultBuyerContact]);

  const refreshPaymentsStatus = async () => {
    setCheckingServer(true);
    try {
      const res = await safeFetchJson<PaymentsServerStatus>('/api/payments/status', undefined, 0);
      if (res.ok && res.data) {
        setServerStatus(res.data);
      } else {
        setServerStatus({ serverConnected: false });
      }
    } finally {
      setCheckingServer(false);
    }
  };

  useEffect(() => {
    void refreshPaymentsStatus();
  }, []);

  const selectedMethod =
    enabledPayments.find((p) => p.id === selectedPaymentId) ?? enabledPayments[0];

  const totalUsd = cart.reduce((acc, entry) => acc + entry.item.priceUsd * entry.quantity, 0);

  const handleDownloadReceipt = async (receipt: OrderReceipt) => {
    setReceiptDownloading(true);
    try {
      await downloadClientReceiptPdf(receipt, currency);
    } finally {
      setReceiptDownloading(false);
    }
  };

  // Post-payment server order screen (instant unlock for free/verified paid, transfer proof for pending)
  if (mode === 'checkout' && lastReceipt && cart.length === 0) {
    const receiptStatus = lastReceipt.status || 'Confirmée (Gratuit)';
    const isUnlocked =
      receiptStatus === 'Confirmée (Gratuit)' || receiptStatus === 'Payée & Confirmée';
    const isRejected = receiptStatus === 'Refusée';
    const isWaitingProof = receiptStatus === 'En attente de transfert';

    return (
      <div className="max-w-[900px] mx-auto px-4 md:px-8 py-12 pb-20">
        <div className="rounded-xl himara-panel-motion border border-[#D4A537] p-6 md:p-8 space-y-6">
          {paymentNotice && (
            <div className="rounded-xl border border-[#D4A537]/60 bg-[#FAF9F4] dark:bg-[#1A2B23] px-4 py-3 text-xs font-medium text-[#17231D] dark:text-[#F4F3EB]">
              {paymentNotice}
            </div>
          )}

          <div className="flex items-start gap-3">
            {isUnlocked ? (
              <CheckCircle2 className="w-7 h-7 text-[#113B2B] dark:text-[#D4A537] shrink-0 mt-0.5" />
            ) : (
              <Clock className="w-7 h-7 text-[#D4A537] shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-mono text-xs font-bold text-[#D4A537] mb-1">
                {receiptStatus.toUpperCase()} · COMMANDE SERVEUR {lastReceipt.id}
              </div>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-[#17231D] dark:text-white">
                {isUnlocked
                  ? 'Vos téléchargements et accès sont déverrouillés'
                  : isRejected
                    ? 'Paiement non validé — vérification requise'
                    : 'Commande enregistrée sur le serveur · En attente de confirmation'}
              </h1>
              <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7] mt-1">
                Canal : {lastReceipt.paymentMethod} → {lastReceipt.beneficiary} ·{' '}
                {lastReceipt.date}
                {lastReceipt.gatewayProvider ? ` · ${lastReceipt.gatewayProvider}` : ''}
              </p>
              {lastReceipt.transactionRef && (
                <p className="text-xs font-mono text-[#113B2B] dark:text-[#D4A537] mt-1">
                  Référence transmise : {lastReceipt.transactionRef}
                </p>
              )}
              {lastReceipt.adminNote && (
                <p className="text-xs text-red-700 dark:text-red-300 mt-1">
                  Note administrateur : {lastReceipt.adminNote}
                </p>
              )}
              <p className="text-[11px] text-[#113B2B] dark:text-[#D4A537] mt-1 font-medium">
                Signature électronique validée : «{' '}
                {lastReceipt.legalAgreementText || OFFICIAL_LEGAL_CHECKBOX_LABEL} »
              </p>
            </div>
          </div>

          {/* Transfer proof form when waiting for manual transfer / SMS ID */}
          {!isUnlocked && !isRejected && lastReceipt.orderToken && onConfirmTransferProof && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setTxFeedback('');
                if (txRefInput.trim().length < 4) {
                  setTxFeedback('Saisissez la référence exacte reçue par SMS ou reçu bancaire.');
                  return;
                }
                setTxSubmitting(true);
                try {
                  await onConfirmTransferProof(
                    lastReceipt.id,
                    lastReceipt.orderToken!,
                    txRefInput.trim(),
                    buyerContact.trim() || lastReceipt.buyerContact || ''
                  );
                  setTxFeedback(
                    'Preuve enregistrée sur le serveur. L’administrateur Himara valide votre accès.'
                  );
                  setTxRefInput('');
                } catch (err) {
                  setTxFeedback(
                    err instanceof Error ? err.message : 'Erreur d’envoi au serveur.'
                  );
                } finally {
                  setTxSubmitting(false);
                }
              }}
              className="rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/50 p-4 md:p-5 space-y-3"
            >
              <div className="text-xs font-bold text-[#113B2B] dark:text-[#D4A537]">
                {isWaitingProof
                  ? 'Étape finale : Confirmer votre transfert au serveur'
                  : 'Mettre à jour la référence de transfert'}
              </div>
              <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                Effectuez le transfert de{' '}
                <strong className="font-mono">
                  {formatStorePrice(lastReceipt.totalUsd, currency)}
                </strong>{' '}
                vers <strong>{lastReceipt.beneficiary}</strong>, puis saisissez ci-dessous
                l’identifiant de transaction reçu (SMS M-Pesa / Airtel / Orange / IllicoCash ou
                référence bancaire).
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={txRefInput}
                  onChange={(e) => setTxRefInput(e.target.value)}
                  placeholder="Ex. MP261209.1045.A88912"
                  className="flex-1 h-10 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-white dark:bg-[#0E1713] text-sm font-mono"
                />
                <button
                  type="submit"
                  disabled={txSubmitting}
                  className="min-h-[40px] px-5 rounded-full bg-[#D4A537] hover:bg-[#C29327] disabled:opacity-60 text-[#17231D] text-xs font-bold cursor-pointer shrink-0"
                >
                  {txSubmitting ? 'Envoi au serveur...' : 'Envoyer la référence'}
                </button>
              </div>
              {txFeedback && (
                <div className="text-xs font-medium text-[#113B2B] dark:text-[#D4A537]">
                  {txFeedback}
                </div>
              )}
            </form>
          )}

          {!isUnlocked && lastReceipt.orderToken && onRefreshOrderStatus && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#17231D]/10 dark:border-white/10 p-3.5 text-xs">
              <span className="text-[#4F5B53] dark:text-[#B4BEB7]">
                Dès que l’administrateur confirme la réception dans Réglages → Paiements, cliquez
                ici pour débloquer vos fichiers :
              </span>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await onRefreshOrderStatus(lastReceipt.id, lastReceipt.orderToken!);
                  } catch {
                    // ignore refresh error
                  }
                }}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-4 rounded-full border border-[#113B2B] dark:border-[#D4A537] text-[#113B2B] dark:text-[#D4A537] font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Actualiser le statut serveur
              </button>
            </div>
          )}

          <div className="space-y-3 pt-4 border-t border-[#17231D]/10 dark:border-white/10">
            {lastReceipt.items.map((item) => (
              <div
                key={item.itemId}
                className="p-4 rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold text-[#17231D] dark:text-white">
                    {item.title}
                  </div>
                  <div className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                    Quantité : {item.quantity} · {item.priceUsd.toFixed(2)} $
                  </div>
                </div>
                {isUnlocked ? (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const deliveredText = triggerItemDelivery(
                          {
                            id: item.itemId,
                            code: item.itemId.slice(0, 4).toUpperCase(),
                            title: item.title,
                            category: item.branch,
                            branch: item.branch,
                            blocks: [],
                            creator: 'Himara Boutique',
                            country: 'RD Congo',
                            priceUsd: item.priceUsd,
                            priceLabel:
                              item.priceUsd === 0 ? 'Gratuit' : `${item.priceUsd.toFixed(2)} $`,
                            status: 'Publié',
                            summary: item.title,
                            description: item.title,
                            versionOrYear: '2026',
                            sha256OrIsbn: `HIM-${lastReceipt.id}`,
                            commissionRate: 15,
                            rating: 5,
                            reviewCount: 0,
                            downloadLabel: item.downloadLabel,
                            accentTone: '#113B2B',
                            reviews: [],
                          },
                          lastReceipt
                        );
                        if (isFacebookOrInAppBrowser()) {
                          setInlineOrderLicenseText(deliveredText);
                          return;
                        }
                        onNavigate('product-detail', { itemId: item.itemId });
                      }}
                      className="inline-flex items-center gap-2 min-h-[38px] px-4 py-2 rounded-full bg-[#113B2B] hover:bg-[#19543D] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {item.downloadLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInlineOrderLicenseText((prev) =>
                          prev
                            ? ''
                            : buildItemDeliveryContent(
                                {
                                  id: item.itemId,
                                  code: item.itemId.slice(0, 4).toUpperCase(),
                                  title: item.title,
                                  category: item.branch,
                                  branch: item.branch,
                                  blocks: [],
                                  creator: 'Himara Boutique',
                                  country: 'RD Congo',
                                  priceUsd: item.priceUsd,
                                  priceLabel:
                                    item.priceUsd === 0
                                      ? 'Gratuit'
                                      : `${item.priceUsd.toFixed(2)} $`,
                                  status: 'Publié',
                                  summary: item.title,
                                  description: item.title,
                                  versionOrYear: '2026',
                                  sha256OrIsbn: `HIM-${lastReceipt.id}`,
                                  commissionRate: 15,
                                  rating: 5,
                                  reviewCount: 0,
                                  downloadLabel: item.downloadLabel,
                                  accentTone: '#113B2B',
                                  reviews: [],
                                },
                                lastReceipt
                              )
                        );
                      }}
                      className="min-h-[38px] px-3.5 py-2 rounded-full border border-[#D4A537]/60 text-xs font-semibold text-[#113B2B] dark:text-[#D4A537] cursor-pointer"
                    >
                      Voir accès
                    </button>
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#D4A537]/50 text-xs font-semibold text-[#5B675F] dark:text-[#B4BEB7] shrink-0">
                    <Clock className="w-3.5 h-3.5 text-[#D4A537]" />
                    Déblocage après confirmation
                  </span>
                )}
              </div>
            ))}
          </div>

          {inlineOrderLicenseText && (
            <div className="rounded-xl border border-[#D4A537]/60 bg-[#FAF9F4] dark:bg-[#1A2B23] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#113B2B] dark:text-[#D4A537]">
                <span>Certificat &amp; accès officiel (lisible sur mobile / Facebook)</span>
                <button
                  type="button"
                  onClick={() => setInlineOrderLicenseText('')}
                  className="underline cursor-pointer"
                >
                  Fermer
                </button>
              </div>
              <pre className="whitespace-pre-wrap text-[11px] font-mono text-[#17231D] dark:text-[#F4F3EB] max-h-60 overflow-y-auto">
                {inlineOrderLicenseText}
              </pre>
            </div>
          )}

          {showInlineReceiptSummary && (
            <div className="rounded-xl border border-[#113B2B]/30 dark:border-[#D4A537]/40 bg-[#FAF9F4] dark:bg-[#14221C] p-4 text-xs space-y-1.5">
              <div className="font-bold text-[#113B2B] dark:text-[#D4A537]">
                Reçu Officiel · {lastReceipt.id}
              </div>
              <div>Client : {lastReceipt.buyerName}</div>
              <div>Contact : {lastReceipt.buyerContact || lastReceipt.buyerEmail || 'Non précisé'}</div>
              <div>Moyen de paiement : {lastReceipt.paymentMethod}</div>
              <div>Bénéficiaire : {lastReceipt.beneficiary}</div>
              <div>Total : {formatStorePrice(lastReceipt.totalUsd, currency)}</div>
              <div>Statut : {receiptStatus}</div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#17231D]/10 dark:border-white/10">
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={receiptDownloading}
                onClick={async () => {
                  await handleDownloadReceipt(lastReceipt);
                  if (isFacebookOrInAppBrowser()) {
                    setShowInlineReceiptSummary(true);
                  }
                }}
                className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <FileText className="w-4 h-4" />
                {receiptDownloading
                  ? 'Génération du reçu PDF...'
                  : 'Télécharger le reçu officiel (PDF)'}
              </button>
              {lastReceipt.orderToken && (
                <a
                  href={`/api/orders/${encodeURIComponent(lastReceipt.id)}/receipt?token=${encodeURIComponent(lastReceipt.orderToken)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-full bg-[#113B2B] text-[#D4A537] text-xs font-bold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Reçu officiel en ligne (Mobile / Facebook)
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowInlineReceiptSummary((v) => !v);
                  try {
                    window.print();
                  } catch {
                    // Ignorer si WebView bloque window.print
                  }
                }}
                className="min-h-[42px] px-5 py-2 rounded-full border border-[#113B2B] dark:border-[#D4A537] text-[#113B2B] dark:text-[#D4A537] text-xs font-semibold cursor-pointer"
              >
                Imprimer / Afficher le reçu
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="text-xs font-semibold text-[#113B2B] dark:text-[#D4A537] hover:underline cursor-pointer"
            >
              Retour à la boutique
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-8 py-10 pb-20">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#17231D] dark:text-white">
            {mode === 'cart' ? 'Votre panier' : 'Paiement sécurisé Himara'}
          </h1>
          <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
            Le nom exact du bénéficiaire s’affiche avant toute confirmation de paiement.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="text-xs font-semibold text-[#113B2B] dark:text-[#D4A537] hover:underline cursor-pointer"
        >
          Continuer mes achats
        </button>
      </div>

      {cart.length === 0 ? (
        <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-10 text-center space-y-4">
          <p className="text-base font-medium text-[#17231D] dark:text-white">
            Votre panier est actuellement vide.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('app-branch')}
              className="px-5 py-2.5 rounded-full bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
            >
              Explorer Himara App
            </button>
            <button
              type="button"
              onClick={() => onNavigate('kiosque-branch')}
              className="px-5 py-2.5 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-semibold cursor-pointer"
            >
              Explorer Himara Kiosque
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Items List */}
          <div className="lg:col-span-7 space-y-3">
            {cart.map(({ item, quantity }) => (
              <div
                key={item.id}
                className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="w-12 h-12 rounded-xl text-white font-display font-bold flex items-center justify-center shrink-0"
                    style={{ backgroundColor: item.accentTone }}
                  >
                    {item.code}
                  </div>
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onNavigate('product-detail', { itemId: item.id })}
                      className="text-sm font-bold text-[#17231D] dark:text-white hover:underline text-left truncate block cursor-pointer"
                    >
                      {item.title}
                    </button>
                    <div className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                      {branches.find((b) => b.id === item.branch)?.name ??
                        (item.branch === 'app' ? 'Himara App' : 'Himara Kiosque')}{' '}
                      · <span className="font-mono">{formatStorePrice(item.priceUsd, currency)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="inline-flex items-center border border-[#17231D]/15 dark:border-white/15 rounded-full">
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(item.id, -1)}
                      className="w-8 h-8 text-sm font-bold cursor-pointer"
                      aria-label="Diminuer la quantité"
                    >
                      −
                    </button>
                    <span className="px-2.5 font-mono text-xs tabular-nums">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(item.id, 1)}
                      className="w-8 h-8 text-sm font-bold cursor-pointer"
                      aria-label="Augmenter la quantité"
                    >
                      +
                    </button>
                  </div>

                  <span className="font-mono text-sm font-bold tabular-nums w-24 text-right">
                    {formatStorePrice(item.priceUsd * quantity, currency)}
                  </span>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Retirer ${item.title}`}
                    className="p-2 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-full cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Payment Panel */}
          <div className="lg:col-span-5 rounded-xl himara-panel-motion border border-[#D4A537]/60 p-6 space-y-5 shadow-sm">
            <div className="flex items-baseline justify-between pb-4 border-b border-[#17231D]/10 dark:border-white/10">
              <span className="text-sm font-medium text-[#4F5B53] dark:text-[#B4BEB7]">
                Total à payer
              </span>
              <span className="font-display text-3xl font-bold tabular-nums text-[#113B2B] dark:text-[#D4A537]">
                {totalUsd === 0 ? 'Gratuit' : formatStorePrice(totalUsd, currency)}
              </span>
            </div>

            {mode === 'cart' ? (
              <button
                type="button"
                onClick={() => onNavigate('checkout')}
                className="w-full min-h-[44px] rounded-full bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-sm font-bold cursor-pointer"
              >
                Passer au paiement
              </button>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Nom complet sur le reçu PDF
                  </label>
                  <input
                    type="text"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Numéro Mobile Money / Courriel
                  </label>
                  <input
                    type="text"
                    value={buyerContact}
                    onChange={(e) => setBuyerContact(e.target.value)}
                    placeholder="+243… ou nom@exemple.com"
                    className="w-full h-10 px-3 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold">
                      Choisissez un moyen de paiement ({enabledPayments.length} connectés)
                    </span>
                    <button
                      type="button"
                      onClick={() => void refreshPaymentsStatus()}
                      disabled={checkingServer}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#113B2B] dark:text-[#D4A537] hover:underline cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${checkingServer ? 'animate-spin' : ''}`} />
                      {serverStatus?.serverConnected ? 'Serveur OK' : 'Vérifier serveur'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
                    {enabledPayments.map((pm) => {
                      const active = pm.id === selectedMethod?.id;
                      const railInfo = serverStatus?.rails?.[pm.id];
                      const isDirect = railInfo?.mode === 'api_direct';
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => {
                            setSelectedPaymentId(pm.id);
                            setRevealAccount(false);
                          }}
                          title={`${pm.name} · ${railInfo?.provider || 'Connecté au serveur Himara'}`}
                          aria-label={pm.name}
                          className={`relative p-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                            active
                              ? 'bg-[#113B2B] border-[#D4A537] ring-2 ring-[#D4A537]'
                              : 'bg-[#FAF9F4] dark:bg-[#1A2B23] border-[#D4A537]/40 hover:border-[#113B2B]'
                          }`}
                        >
                          <PaymentBrandLogo
                            id={pm.id}
                            shortCode={pm.shortCode}
                            name={pm.name}
                            compact
                          />
                          <span
                            className={`text-[9px] font-semibold tracking-wide ${
                              active
                                ? 'text-[#D4A537]'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {isDirect ? '● API Directe' : '● Serveur connecté'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Beneficiary box & server rail connection status */}
                {selectedMethod && (
                  <div className="rounded-xl himara-panel-dark-motion text-[#F4F3EB] border border-[#D4A537]/60 p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[#D4A537] font-bold">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Bénéficiaire vérifié avant paiement
                      </span>
                      <button
                        type="button"
                        onClick={() => setRevealAccount((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] text-[#D4A537] hover:underline cursor-pointer"
                      >
                        {revealAccount ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            Masquer
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            Afficher
                          </>
                        )}
                      </button>
                    </div>
                    <div className="font-semibold text-white">{selectedMethod.beneficiary}</div>
                    <div className="font-mono text-[#CFCBC0] tracking-wider">
                      {revealAccount
                        ? selectedMethod.accountInfo
                        : maskAccountInfo(selectedMethod.accountInfo)}
                    </div>

                    {serverStatus && (
                      <div className="pt-1.5 border-t border-white/10 text-[11px] text-[#CFCBC0]">
                        {serverStatus.serverConnected ? (
                          <span>
                            Serveur Himara connecté ({selectedMethod.name}) ·{' '}
                            {serverStatus.rails?.[selectedMethod.id]?.mode === 'api_direct'
                              ? `Passerelle automatique (${serverStatus.rails[selectedMethod.id]?.provider})`
                              : totalUsd === 0
                                ? 'Déblocage serveur instantané (0 $)'
                                : serverStatus.rails?.[selectedMethod.id]?.provider ||
                                  'Enregistrement commande serveur + validation référence transfert'}
                          </span>
                        ) : (
                          <span>Connexion serveur en cours de vérification…</span>
                        )}
                      </div>
                    )}

                    {(() => {
                      const safeOfficialUrl = sanitizeExternalUrl(selectedMethod.officialUrl);
                      if (!safeOfficialUrl) return null;
                      return (
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <a
                            href={safeOfficialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#D4A537] hover:underline"
                          >
                            Site officiel {selectedMethod.name}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await copyTextSafely(safeOfficialUrl);
                              if (ok) {
                                setCopiedUrl(true);
                                window.setTimeout(() => setCopiedUrl(false), 2000);
                              }
                            }}
                            className="inline-flex items-center gap-1 text-[11px] text-[#CFCBC0] hover:text-white cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            {copiedUrl ? 'Lien copié' : 'Copier le lien'}
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                )}

                <LegalSignatureClauseBox
                  boxId="checkout-legal-box"
                  checked={legalAccepted}
                  highlightError={legalHighlightError}
                  onChange={(checkedVal) => {
                    setLegalAccepted(checkedVal);
                    if (checkedVal) {
                      setLegalHighlightError(false);
                      setSubmitError('');
                    }
                  }}
                  contractSlug="contrat-achat-vente"
                  contractLabel="Contrat d'Achat & de Vente"
                  onOpenLegal={(slug) => onNavigate('legal', { legalSlug: slug })}
                />

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-400/50 bg-red-950/20 px-3 py-2 text-xs text-red-700 dark:text-red-300"
                  >
                    {submitError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={submitting || !selectedMethod}
                  onClick={async () => {
                    if (!selectedMethod) return;
                    if (!legalAccepted) {
                      setLegalHighlightError(true);
                      setSubmitError(
                        `Veuillez cocher la case « ${OFFICIAL_LEGAL_CHECKBOX_LABEL} » avant toute validation de commande.`
                      );
                      document
                        .getElementById('checkout-legal-box')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      return;
                    }
                    setLegalHighlightError(false);
                    setSubmitError('');
                    setSubmitting(true);
                    try {
                      await onCompletePayment(
                        buyerName.trim() || 'Client Himara',
                        buyerContact.trim(),
                        selectedMethod,
                        true
                      );
                    } catch (err) {
                      setSubmitError(
                        err instanceof Error
                          ? err.message
                          : 'Erreur lors de la connexion au serveur de paiement.'
                      );
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="w-full min-h-[46px] rounded-full bg-[#D4A537] hover:bg-[#C29327] disabled:opacity-60 text-[#17231D] text-sm font-bold transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Connexion au serveur Himara...'
                    : `Payer (${totalUsd === 0 ? 'Gratuit' : formatStorePrice(totalUsd, currency)})`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
