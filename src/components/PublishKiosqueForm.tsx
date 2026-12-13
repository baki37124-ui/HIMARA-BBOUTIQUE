import { useState, useEffect, type FormEvent } from 'react';
import { BookCheck, CheckCircle2, Eye, FileUp, RefreshCw, ShieldCheck, Sparkles, X } from 'lucide-react';
import type {
  CommissionSettings,
  FormFieldConfig,
  HeroGallerySlide,
  PageRoute,
  StoreItem,
} from '../types/himara';
import { computeFileSha256, generateFreeIsbn13, readImageAsDataUrl } from '../utils/himaraHelpers';
import {
  INTERNATIONAL_LANGUAGES,
  NATIONAL_DRC_LANGUAGES,
  WORLD_COUNTRIES,
} from '../data/globalLanguagesAndCountries';
import { DynamicAdminFieldInput, GreenShowcaseUploader } from './GreenShowcaseUploader';
import {
  CHARTER_LEGAL_PAGES,
  OFFICIAL_LEGAL_CHECKBOX_LABEL,
} from '../data/himaraLegalCharter';
import {
  downloadCompleteLegalPackPdf,
  downloadLegalPagePdf,
} from '../utils/himaraPdfGenerator';

interface PublishKiosqueFormProps {
  customFields: FormFieldConfig[];
  commissions: CommissionSettings;
  onSubmitItem: (item: StoreItem) => void;
  onAddHeroGallerySlides?: (slides: HeroGallerySlide[]) => void;
  onNavigate: (route: PageRoute, opts?: { itemId?: string; legalSlug?: string }) => void;
}

const DRAFT_KEY = 'himara_draft_kiosque_v1';

const KIOSQUE_ANCHORS = [
  { href: '#kiosque-a', label: 'A Type' },
  { href: '#kiosque-b', label: 'B Auteur' },
  { href: '#kiosque-c', label: 'C Présentation' },
  { href: '#kiosque-d', label: 'D Caractéristiques' },
  { href: '#kiosque-e', label: 'E Images' },
  { href: '#kiosque-f', label: 'F Fichiers' },
  { href: '#kiosque-g', label: 'G Prix' },
  { href: '#kiosque-h', label: 'H Droits' },
  { href: '#kiosque-envoi', label: 'Envoi' },
];

export function PublishKiosqueForm({
  customFields,
  commissions,
  onSubmitItem,
  onAddHeroGallerySlides,
  onNavigate,
}: PublishKiosqueFormProps) {
  // A Type
  const [articleType, setArticleType] = useState('Livre numérique (EPUB / PDF)');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [originalTitle, setOriginalTitle] = useState('');
  const [rayon, setRayon] = useState('Économie & Essais');
  const [subCategory, setSubCategory] = useState('');
  const [sku, setSku] = useState('');
  const [deweyCode, setDeweyCode] = useState('');
  const [language, setLanguage] = useState('Français');
  const [collection, setCollection] = useState('');
  const [condition, setCondition] = useState('Neuf / Édition originale');

  // B Auteur & Édition + ISBN GRATUIT automatique
  const [authorName, setAuthorName] = useState('');
  const [penName, setPenName] = useState('');
  const [coAuthors, setCoAuthors] = useState('');
  const [translatorPrefacer, setTranslatorPrefacer] = useState('');
  const [institutionName, setInstitutionName] = useState('');
  const [thesisDirector, setThesisDirector] = useState('');
  const [academicGrade, setAcademicGrade] = useState('');
  const [publisher, setPublisher] = useState('Himara Éditions');
  const [authorCountry, setAuthorCountry] = useState('RD Congo');
  const [pubCityCountry, setPubCityCountry] = useState('Kinshasa, RD Congo');
  const [pubDate, setPubDate] = useState(new Date().toISOString().slice(0, 10));
  const [pubYear, setPubYear] = useState('2026');
  const [editionNum, setEditionNum] = useState('1re édition');
  const [legalDepositRef, setLegalDepositRef] = useState('');
  const [isbn, setIsbn] = useState(() => generateFreeIsbn13());
  const [requestFreeIsbn, setRequestFreeIsbn] = useState('Oui — ISBN GRATUIT Himara Group attribué automatiquement (0 $)');
  const [authorBio, setAuthorBio] = useState('');

  // C Présentation
  const [shortSummary, setShortSummary] = useState('');
  const [longDesc, setLongDesc] = useState('');
  const [backCoverText, setBackCoverText] = useState('');
  const [incipitExcerpt, setIncipitExcerpt] = useState('');
  const [toc, setToc] = useState('');
  const [keywords, setKeywords] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [readingAge, setReadingAge] = useState('');
  const [themes, setThemes] = useState('');

  // D Caractéristiques
  const [pagesCount, setPagesCount] = useState('');
  const [wordCount, setWordCount] = useState('');
  const [chapterCount, setChapterCount] = useState('');
  const [format, setFormat] = useState('PDF + EPUB');
  const [binding, setBinding] = useState('Numérique uniquement');
  const [coverFinish, setCoverFinish] = useState('Numérique HD / Mat souple');
  const [interiorColor, setInteriorColor] = useState('Noir & Blanc + Couleur couverture');
  const [paperWeight, setPaperWeight] = useState('90 g/m²');
  const [dimensions, setDimensions] = useState('15 × 23 cm');
  const [weightGrams, setWeightGrams] = useState('');
  const [material, setMaterial] = useState('');
  const [duration, setDuration] = useState('');
  const [variants, setVariants] = useState('');

  // E Images + Green Space Showcase
  const [frontCoverFile, setFrontCoverFile] = useState('');
  const [frontCoverPreviewUrl, setFrontCoverPreviewUrl] = useState('');
  const [backCoverFile, setBackCoverFile] = useState('');
  const [spineFile, setSpineFile] = useState('');
  const [articlePhotos, setArticlePhotos] = useState('');
  const [previewPagesFiles, setPreviewPagesFiles] = useState('');
  const [authorPhotoFile, setAuthorPhotoFile] = useState('');
  const [promoVideoFile, setPromoVideoFile] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [altText, setAltText] = useState('');
  const [greenSlides, setGreenSlides] = useState<HeroGallerySlide[]>([]);
  const [pushToHero, setPushToHero] = useState(true);

  // F Fichiers (PDF / Manuscrits / Print / Audio / Vidéo)
  const [interiorFile, setInteriorFile] = useState('');
  const [interiorFileSizeMb, setInteriorFileSizeMb] = useState('');
  const [interiorSha256, setInteriorSha256] = useState('');
  const [printFullCoverPdf, setPrintFullCoverPdf] = useState('');
  const [freeExcerptFile, setFreeExcerptFile] = useState('');
  const [audioFile, setAudioFile] = useState('');
  const [filmFile, setFilmFile] = useState('');
  const [specSheetFile, setSpecSheetFile] = useState('');
  const [annexFiles, setAnnexFiles] = useState('');
  const [antiPlagiarismFile, setAntiPlagiarismFile] = useState('');
  const [publisherAuthFile, setPublisherAuthFile] = useState('');
  const [downloadRules, setDownloadRules] = useState('Téléchargement immédiat après paiement');

  // G Prix
  const [price, setPrice] = useState('12');
  const [currency, setCurrency] = useState('USD ($)');
  const [promoPrice, setPromoPrice] = useState('');
  const [promoDates, setPromoDates] = useState('');
  const [stockQty, setStockQty] = useState('100');
  const [commissionFormula, setCommissionFormula] = useState<'15' | '25'>('15');
  const [deliveryZones, setDeliveryZones] = useState('Monde entier (numérique) / RDC');
  const [shippingFee, setShippingFee] = useState('0');
  const [shippingDelay, setShippingDelay] = useState('Immédiat (numérique) / 48h');
  const [pickupOption, setPickupOption] = useState('Point retrait Kinshasa / en ligne');
  const [refundPolicyNote, setRefundPolicyNote] = useState('Selon la politique de remboursement Himara');
  const [visibilityLevel, setVisibilityLevel] = useState('Standard');

  // H Droits
  const [license, setLicense] = useState('Tous droits réservés');
  const [heldRights, setHeldRights] = useState('');
  const [territories, setTerritories] = useState('Tous les pays du monde (195+ États éligibles)');
  const [himDroits, setHimDroits] = useState('HIM-DROITS-2026');

  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [checks, setChecks] = useState<boolean[]>([false, false, false, false, false, false]);
  const [draftMessage, setDraftMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  const kiosqueCustomFields = customFields.filter((f) => f.formTarget === 'kiosque' && f.isCustom);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.title) setTitle(parsed.title);
        if (parsed.authorName) setAuthorName(parsed.authorName);
        if (parsed.shortSummary) setShortSummary(parsed.shortSummary);
        if (parsed.longDesc) setLongDesc(parsed.longDesc);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ title, authorName, shortSummary, longDesc })
      );
      setDraftMessage('Brouillon Kiosque enregistré localement.');
      setErrorMessage('');
    } catch {
      setDraftMessage('Brouillon conservé pour la session.');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !authorName.trim() || !shortSummary.trim() || !longDesc.trim()) {
      setErrorMessage(
        'Veuillez remplir le titre, le nom de l’auteur/créateur, le résumé court et la description détaillée.'
      );
      return;
    }
    if (!checks.every(Boolean)) {
      setErrorMessage('Veuillez cocher les 6 cases de validation avant envoi.');
      return;
    }
    const missingRequired = kiosqueCustomFields.find(
      (f) => f.required && !(customValues[f.id] ?? '').trim()
    );
    if (missingRequired) {
      setErrorMessage(`Veuillez renseigner le champ obligatoire ajouté par l’administrateur : « ${missingRequired.label} ».`);
      return;
    }

    const numericPrice = Math.max(0, Number(price) || 0);
    const isBook =
      articleType.toLowerCase().includes('livre') || articleType.toLowerCase().includes('mémoire');
    const blocks: StoreItem['blocks'] = [
      'bloc-1-vvip',
      isBook ? 'bloc-5-kiosque-books' : 'bloc-6-kiosque-other',
    ];
    if (visibilityLevel.includes('VIP')) blocks.push('bloc-2-vip');

    if (pushToHero && greenSlides.length > 0 && onAddHeroGallerySlides) {
      onAddHeroGallerySlides(greenSlides);
    }

    const coverImg = frontCoverPreviewUrl || greenSlides[0]?.src;
    const allGallery = [
      ...greenSlides.map((s) => s.src),
      ...(frontCoverPreviewUrl ? [frontCoverPreviewUrl] : []),
    ];

    const newItem: StoreItem = {
      id: `kiosque-custom-${Date.now()}`,
      code: isBook ? 'L9' : 'A9',
      title: title.trim(),
      subtitle: subtitle.trim() || undefined,
      category: rayon,
      subCategory: subCategory.trim() || undefined,
      branch: 'kiosque',
      blocks,
      creator: authorName.trim(),
      country: authorCountry,
      priceUsd: numericPrice,
      priceLabel: numericPrice === 0 ? 'Gratuit' : `${numericPrice.toFixed(2).replace('.', ',')} $`,
      status: 'Publié',
      summary: shortSummary.trim(),
      description: longDesc.trim(),
      formatOrType: `${articleType} · ${format}`,
      versionOrYear: pubYear || '2026',
      sha256OrIsbn: isbn.trim() || generateFreeIsbn13(),
      commissionRate:
        commissionFormula === '25' ? commissions.vipRate : commissions.standardRate,
      rating: 5.0,
      reviewCount: 0,
      downloadLabel: `Télécharger ${title.trim()} (${format})`,
      accentTone: '#2E2115',
      coverImageUrl: coverImg,
      galleryImages: allGallery.length > 0 ? Array.from(new Set(allGallery)) : undefined,
      technicalSpecs: {
        ...(isbn ? { 'ISBN-13 (Offert)': isbn } : {}),
        ...(interiorFile ? { 'Manuscrit / PDF': `${interiorFile} (${interiorFileSizeMb || '?'} Mo)` } : {}),
        ...(interiorSha256 ? { 'SHA-256 Manuscrit': interiorSha256.slice(0, 24) + '…' } : {}),
        ...(pagesCount ? { Pages: pagesCount } : {}),
        ...(wordCount ? { Mots: wordCount } : {}),
        ...(institutionName ? { Institution: institutionName } : {}),
        ...(publisher ? { Éditeur: publisher } : {}),
        ...(pubCityCountry ? { 'Lieu d’édition': pubCityCountry } : {}),
        ...(legalDepositRef ? { 'Dépôt légal': legalDepositRef } : {}),
      },
      reviews: [],
    };

    localStorage.removeItem(DRAFT_KEY);
    onSubmitItem(newItem);
  };

  const inputClass =
    'w-full h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-white dark:bg-[#1A2B23] text-xs md:text-sm text-[#17231D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A537]';
  const textareaClass =
    'w-full p-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-white dark:bg-[#1A2B23] text-xs md:text-sm text-[#17231D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A537]';

  return (
    <div className="max-w-[1160px] mx-auto px-4 md:px-8 py-10 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <div className="text-xs text-[#5B675F] dark:text-[#B4BEB7] mb-2">
            <button type="button" onClick={() => onNavigate('home')} className="hover:underline cursor-pointer">
              Boutique
            </button>{' '}
            ›{' '}
            <button type="button" onClick={() => onNavigate('kiosque-branch')} className="hover:underline cursor-pointer">
              Himara Kiosque
            </button>{' '}
            › Publier
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-[#17231D] dark:text-white mb-2">
            Publier un livre ou un article
          </h1>
          <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
            Livres, mémoires, musique, films, œuvres d’art, papeterie et autres articles : un
            formulaire complet avec images et fichiers. Les publications effectuées sur Facebook ou un
            autre réseau restent sur ce réseau et doivent être publiées ici pour figurer dans Himara
            Kiosque.
          </p>
        </div>

        {/* Passerelle Auteur <-> Accompagnement */}
        <button
          type="button"
          onClick={() => onNavigate('help-center')}
          className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-full bg-[#1C1510] text-[#D4A537] text-xs font-semibold border border-[#D4A537]/50 shrink-0 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Aide à la rédaction (Wonder)
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-8">
        {KIOSQUE_ANCHORS.map((a) => (
          <a
            key={a.href}
            href={a.href}
            className="px-3.5 py-1.5 rounded-full border border-[#17231D]/25 dark:border-white/20 bg-white dark:bg-[#14221C] text-xs font-medium text-[#17231D] dark:text-[#E7E5DA] hover:bg-[#113B2B] hover:text-white transition-colors"
          >
            {a.label}
          </a>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* A. Type */}
        <section id="kiosque-a" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            A. Type et identité de l’article
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Type d’article *</label>
                <select value={articleType} onChange={(e) => setArticleType(e.target.value)} className={inputClass}>
                  <option>Livre numérique (EPUB / PDF)</option>
                  <option>Livre papier</option>
                  <option>Manuscrit d’auteur (PDF / DOCX)</option>
                  <option>Mémoire ou thèse universitaire</option>
                  <option>Livre audio</option>
                  <option>Musique / Album</option>
                  <option>Film / Documentaire</option>
                  <option>Œuvre d’art</option>
                  <option>Papeterie &amp; Autre article</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Titre *</label>
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Sous-titre</label>
                <input type="text" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Titre original (si traduction)</label>
                <input type="text" value={originalTitle} onChange={(e) => setOriginalTitle(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Rayon *</label>
                <select value={rayon} onChange={(e) => setRayon(e.target.value)} className={inputClass}>
                  <option>Économie &amp; Essais</option>
                  <option>Droit &amp; Affaires</option>
                  <option>Ingénierie &amp; Sciences</option>
                  <option>Mémoires &amp; Recherche</option>
                  <option>Jeunesse &amp; Littérature</option>
                  <option>Musique</option>
                  <option>Films &amp; Documentaires</option>
                  <option>Œuvres d’art</option>
                  <option>Papeterie &amp; Objets</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Sous-catégorie</label>
                <input type="text" value={subCategory} onChange={(e) => setSubCategory(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Classification Dewey / CDU</label>
                <input type="text" value={deweyCode} onChange={(e) => setDeweyCode(e.target.value)} placeholder="Ex. 330.967" className={`${inputClass} font-mono`} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Référence interne ou SKU</label>
                <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Langue de l’œuvre *</label>
                <select value={language} onChange={(e) => setLanguage(e.target.value)} className={inputClass}>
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
                  <option value="Multilingue">Multilingue</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Pays de l’auteur (Tous pays éligibles) *</label>
                <select value={authorCountry} onChange={(e) => setAuthorCountry(e.target.value)} className={inputClass}>
                  <option value="RD Congo">RD Congo</option>
                  <option value="Tous les pays du monde">Tous les pays du monde</option>
                  {WORLD_COUNTRIES.filter((c) => c.name !== 'RD Congo').map((c) => (
                    <option key={c.code} value={c.name}>
                      {c.name} ({c.region})
                    </option>
                  ))}
                  <option value="Autre">Autre pays éligible</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Collection, série, tome</label>
                <input type="text" value={collection} onChange={(e) => setCollection(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">État *</label>
                <select value={condition} onChange={(e) => setCondition(e.target.value)} className={inputClass}>
                  <option>Neuf / Édition originale</option>
                  <option>Réédition augmentée</option>
                  <option>Exemplaire d’occasion vérifié</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* B. Auteur + ISBN GRATUIT AUTOMATIQUE */}
        <section id="kiosque-b" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold flex flex-wrap items-center justify-between gap-2">
            <span>B. Auteur, université et édition</span>
            <span className="text-[11px] font-bold text-[#D4A537]">ISBN GRATUIT offert automatiquement</span>
          </div>
          <div className="p-5 md:p-6 space-y-4">
            {/* Automatic Free ISBN Highlight Banner */}
            <div className="rounded-xl himara-panel-dark-motion text-white border border-[#D4A537] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <BookCheck className="w-5 h-5 text-[#D4A537] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-[#D4A537]">
                    ISBN GRATUIT Himara Group attribué automatiquement · 0 $
                  </div>
                  <div className="font-mono text-sm font-bold text-white mt-0.5">{isbn}</div>
                  <div className="text-[11px] text-[#DCE3DC]">
                    Code ISBN-13 officiel inclus gratuitement avec votre publication (ou saisissez le vôtre).
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsbn(generateFreeIsbn13());
                  setRequestFreeIsbn('Oui — ISBN GRATUIT Himara Group attribué automatiquement (0 $)');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Générer un nouvel ISBN gratuit
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Nom de l’auteur ou du créateur *</label>
                <input type="text" value={authorName} onChange={(e) => setAuthorName(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Nom de plume</label>
                <input type="text" value={penName} onChange={(e) => setPenName(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Coauteurs / Illustrateurs</label>
                <input type="text" value={coAuthors} onChange={(e) => setCoAuthors(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Traducteur / Préfacier</label>
                <input type="text" value={translatorPrefacer} onChange={(e) => setTranslatorPrefacer(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Université / Institution (si mémoire ou thèse)</label>
                <input type="text" value={institutionName} onChange={(e) => setInstitutionName(e.target.value)} placeholder="Ex. UNIKIN, UPN, ISC..." className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Directeur de recherche / Promoteur</label>
                <input type="text" value={thesisDirector} onChange={(e) => setThesisDirector(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Grade / Mention académique</label>
                <input type="text" value={academicGrade} onChange={(e) => setAcademicGrade(e.target.value)} placeholder="Ex. Grande Distinction" className={inputClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Maison d’édition</label>
                <input type="text" value={publisher} onChange={(e) => setPublisher(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Ville &amp; Pays de publication</label>
                <input type="text" value={pubCityCountry} onChange={(e) => setPubCityCountry(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Date exacte de parution</label>
                <input type="date" value={pubDate} onChange={(e) => setPubDate(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Année &amp; Édition *</label>
                <div className="flex gap-2">
                  <input type="number" value={pubYear} onChange={(e) => setPubYear(e.target.value)} className={inputClass} />
                  <input type="text" value={editionNum} onChange={(e) => setEditionNum(e.target.value)} className={inputClass} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">ISBN-13 / EAN attribué *</label>
                <input type="text" value={isbn} onChange={(e) => setIsbn(e.target.value)} className={`${inputClass} font-mono font-semibold`} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Attribution ISBN gratuit Himara</label>
                <select value={requestFreeIsbn} onChange={(e) => setRequestFreeIsbn(e.target.value)} className={inputClass}>
                  <option>Oui — ISBN GRATUIT Himara Group attribué automatiquement (0 $)</option>
                  <option>Non — J’utilise mon propre ISBN personnel</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Numéro de dépôt légal</label>
                <input type="text" value={legalDepositRef} onChange={(e) => setLegalDepositRef(e.target.value)} placeholder="Bibliothèque nationale / Dépôt légal" className={inputClass} />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">Biographie de l’auteur *</label>
              <textarea rows={2} value={authorBio} onChange={(e) => setAuthorBio(e.target.value)} className={textareaClass} />
            </div>
          </div>
        </section>

        {/* C. Présentation */}
        <section id="kiosque-c" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">C. Présentation éditoriale</div>
          <div className="p-5 md:p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold mb-1.5">Résumé court (300 caractères) *</label>
              <textarea rows={2} maxLength={300} value={shortSummary} onChange={(e) => setShortSummary(e.target.value)} className={textareaClass} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">Description détaillée *</label>
              <textarea rows={4} value={longDesc} onChange={(e) => setLongDesc(e.target.value)} className={textareaClass} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Quatrième de couverture</label>
                <textarea rows={2} value={backCoverText} onChange={(e) => setBackCoverText(e.target.value)} className={textareaClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Premières lignes / Incipit (aperçu lecteur)</label>
                <textarea rows={2} value={incipitExcerpt} onChange={(e) => setIncipitExcerpt(e.target.value)} placeholder="Extrait du chapitre 1..." className={textareaClass} />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Table des matières ou sommaire complet</label>
                <textarea rows={2} value={toc} onChange={(e) => setToc(e.target.value)} className={textareaClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Mots-clés</label>
                <input type="text" value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="5 à 10 mots" className={inputClass} />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Public visé</label>
                <input type="text" value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Niveau de lecture ou âge</label>
                <input type="text" value={readingAge} onChange={(e) => setReadingAge(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Thèmes abordés</label>
                <input type="text" value={themes} onChange={(e) => setThemes(e.target.value)} className={inputClass} />
              </div>
            </div>
          </div>
        </section>

        {/* D. Caractéristiques */}
        <section id="kiosque-d" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">D. Caractéristiques détaillées</div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Nombre de pages</label>
                <input type="number" value={pagesCount} onChange={(e) => setPagesCount(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Nombre de mots</label>
                <input type="number" value={wordCount} onChange={(e) => setWordCount(e.target.value)} placeholder="Ex. 45000" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Nombre de chapitres</label>
                <input type="number" value={chapterCount} onChange={(e) => setChapterCount(e.target.value)} placeholder="Ex. 12" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Format principal</label>
                <select value={format} onChange={(e) => setFormat(e.target.value)} className={inputClass}>
                  <option>PDF + EPUB</option>
                  <option>PDF Haute Définition</option>
                  <option>Manuscrit DOCX / ODT</option>
                  <option>Broché 15 × 23 cm</option>
                  <option>Broché A5</option>
                  <option>Grand format A4</option>
                  <option>Audio M4A / MP3</option>
                  <option>Vidéo MP4 1080p</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Reliure</label>
                <select value={binding} onChange={(e) => setBinding(e.target.value)} className={inputClass}>
                  <option>Numérique uniquement</option>
                  <option>Broché dos carré collé</option>
                  <option>Relié couverture rigide</option>
                  <option>Spirale universitaire</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Finition de couverture</label>
                <select value={coverFinish} onChange={(e) => setCoverFinish(e.target.value)} className={inputClass}>
                  <option>Numérique HD / Mat souple</option>
                  <option>Pelliculage brillant</option>
                  <option>Toilé luxe doré</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Impression intérieure</label>
                <select value={interiorColor} onChange={(e) => setInteriorColor(e.target.value)} className={inputClass}>
                  <option>Noir &amp; Blanc + Couleur couverture</option>
                  <option>Couleur intégrale haute définition</option>
                  <option>Crème éditorial 90g</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Grammage papier</label>
                <input type="text" value={paperWeight} onChange={(e) => setPaperWeight(e.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Dimensions (cm)</label>
                <input type="text" value={dimensions} onChange={(e) => setDimensions(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Poids (g)</label>
                <input type="number" value={weightGrams} onChange={(e) => setWeightGrams(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Matière ou support</label>
                <input type="text" value={material} onChange={(e) => setMaterial(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Durée / Variantes</label>
                <input type="text" value={duration || variants} onChange={(e) => { setDuration(e.target.value); setVariants(e.target.value); }} placeholder="Ex. 6h40 ou éditions" className={inputClass} />
              </div>
            </div>
          </div>
        </section>

        {/* E. Images + Espace vert vitrine */}
        <section id="kiosque-e" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            E. Images de l’article et espace vert vitrine
          </div>
          <div className="p-5 md:p-6 space-y-5">
            <GreenShowcaseUploader
              slides={greenSlides}
              onChangeSlides={setGreenSlides}
              pushToHeroSpace={pushToHero}
              onTogglePushToHero={setPushToHero}
              title="Ajouter des images dans l’espace vert (Vitrine & Hero)"
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Couverture avant *</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setFrontCoverFile(f.name);
                    setFrontCoverPreviewUrl(await readImageAsDataUrl(f));
                  }}
                  className="text-xs block w-full"
                />
                {frontCoverPreviewUrl ? (
                  <img src={frontCoverPreviewUrl} alt="Couverture" className="mt-2 h-20 rounded-lg object-cover border border-[#D4A537]" />
                ) : (
                  <span className="text-[11px] text-[#5B675F]">{frontCoverFile || 'JPG ou PNG · 1600 × 2560 px conseillé'}</span>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Quatrième de couverture</label>
                <input type="file" accept="image/*" onChange={(e) => setBackCoverFile(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{backCoverFile || 'JPG ou PNG'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Dos de l’ouvrage</label>
                <input type="file" accept="image/*" onChange={(e) => setSpineFile(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{spineFile || 'JPG ou PNG'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Photos de l’article (5 à 8) *</label>
                <input type="file" multiple accept="image/*" onChange={(e) => setArticlePhotos(`${e.target.files?.length ?? 0} fichier(s)`)} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{articlePhotos || 'Plusieurs angles · JPG ou PNG'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Pages d’aperçu en images</label>
                <input type="file" multiple accept="image/*" onChange={(e) => setPreviewPagesFiles(`${e.target.files?.length ?? 0} fichier(s)`)} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{previewPagesFiles || 'JPG ou PNG · plusieurs fichiers'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Photo de l’auteur</label>
                <input type="file" accept="image/*" onChange={(e) => setAuthorPhotoFile(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{authorPhotoFile || 'JPG ou PNG'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Vidéo de présentation</label>
                <input type="file" accept="video/mp4" onChange={(e) => setPromoVideoFile(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{promoVideoFile || 'MP4 · 500 Mo maximum'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Lien vidéo YouTube (facultatif)</label>
                <input type="url" value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} placeholder="https://" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Texte alternatif des images</label>
                <input type="text" value={altText} onChange={(e) => setAltText(e.target.value)} className={inputClass} />
              </div>
            </div>
          </div>
        </section>

        {/* F. Fichiers PDF, Manuscrits & Médias */}
        <section id="kiosque-f" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold flex items-center justify-between">
            <span>F. Fichiers : PDF, manuscrits et intérieur complet</span>
            <span className="text-[11px] font-mono text-[#D4A537]">Empreinte SHA-256 automatique</span>
          </div>
          <div className="p-5 md:p-6 space-y-4">
            {/* Espace principal d'importation du fichier de l'article */}
            <div className="rounded-xl border border-dashed border-[#113B2B]/50 dark:border-[#D4A537]/60 himara-panel-soft-motion p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#113B2B] dark:text-[#D4A537]">
                  <FileUp className="w-4 h-4 shrink-0" />
                  <span>Espace d’importation du fichier de l’article (PDF, Manuscrit, EPUB, Word) *</span>
                </div>
                <span className="text-[11px] font-mono text-[#5B675F] dark:text-[#B4BEB7]">
                  PDF, DOCX, DOC, ODT, RTF, EPUB, MOBI · 500 Mo max
                </span>
              </div>
              <input
                type="file"
                accept=".pdf,.epub,.mobi,.azw3,.docx,.doc,.odt,.rtf,.txt,.md"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setInteriorFile(f.name);
                  const { sha256, sizeMb } = await computeFileSha256(f);
                  setInteriorFileSizeMb(sizeMb);
                  setInteriorSha256(sha256);
                }}
                className="text-xs block w-full cursor-pointer"
              />
              <div className="text-[11px] text-[#113B2B] dark:text-[#D4A537] font-semibold">
                {interiorFile
                  ? `Prêt : ${interiorFile} (${interiorFileSizeMb} Mo)`
                  : 'Importez ici votre livre, mémoire, manuscrit ou article numérique.'}
              </div>
              {interiorSha256 && (
                <div className="text-[10px] font-mono text-[#5B675F] dark:text-[#B4BEB7] truncate">
                  SHA-256 : {interiorSha256}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Couverture complète prête à l’impression (PDF CMJN)</label>
                <input type="file" accept=".pdf" onChange={(e) => setPrintFullCoverPdf(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{printFullCoverPdf || 'PDF · 1re + dos + 4e avec fond perdu'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Extrait gratuit (PDF)</label>
                <input type="file" accept=".pdf" onChange={(e) => setFreeExcerptFile(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{freeExcerptFile || 'PDF · premiers chapitres gratuits'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Fichier audio (livre audio, musique)</label>
                <input type="file" accept=".mp3,.m4a,.wav,.flac" onChange={(e) => setAudioFile(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{audioFile || 'MP3, M4A, WAV ou FLAC'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Fichier du film / documentaire</label>
                <input type="file" accept="video/*" onChange={(e) => setFilmFile(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{filmFile || 'MP4, MOV ou MKV'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Fiche technique ou notice (PDF)</label>
                <input type="file" accept=".pdf" onChange={(e) => setSpecSheetFile(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{specSheetFile || 'PDF'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Annexes, tableaux, bibliographie</label>
                <input type="file" multiple accept=".zip,.pdf,.docx" onChange={(e) => setAnnexFiles(`${e.target.files?.length ?? 0} fichier(s)`)} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{annexFiles || 'ZIP, PDF ou DOCX'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Rapport anti-plagiat</label>
                <input type="file" accept=".pdf" onChange={(e) => setAntiPlagiarismFile(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{antiPlagiarismFile || 'PDF'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Autorisation université / éditeur</label>
                <input type="file" accept=".pdf" onChange={(e) => setPublisherAuthFile(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{publisherAuthFile || 'PDF'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Règles de téléchargement *</label>
                <select value={downloadRules} onChange={(e) => setDownloadRules(e.target.value)} className={inputClass}>
                  <option>Téléchargement immédiat après paiement</option>
                  <option>Lecture en ligne uniquement (Himara Reader)</option>
                  <option>Expédition physique + Reçu PDF</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* G. Prix */}
        <section id="kiosque-g" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            G. Prix, stock et livraison
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Prix *</label>
                <input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Devise *</label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputClass}>
                  <option>USD ($)</option>
                  <option>CDF (FC)</option>
                  <option>EUR (€)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Prix promotionnel</label>
                <input type="number" min={0} value={promoPrice} onChange={(e) => setPromoPrice(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Dates de la promotion</label>
                <input type="text" value={promoDates} onChange={(e) => setPromoDates(e.target.value)} placeholder="Ex. 10 déc. — 25 déc." className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Quantité en stock (papier)</label>
                <input type="number" value={stockQty} onChange={(e) => setStockQty(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Formule de commission *</label>
                <select value={commissionFormula} onChange={(e) => setCommissionFormula(e.target.value === '25' ? '25' : '15')} className={inputClass}>
                  <option value="15">{commissions.standardRate} % — Formule Standard</option>
                  <option value="25">{commissions.vipRate} % — Formule Accompagnement &amp; VIP</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Zones de livraison</label>
                <input type="text" value={deliveryZones} onChange={(e) => setDeliveryZones(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Frais de livraison ($)</label>
                <input type="number" min={0} value={shippingFee} onChange={(e) => setShippingFee(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Délai de livraison</label>
                <input type="text" value={shippingDelay} onChange={(e) => setShippingDelay(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Retrait ou remise en main propre</label>
                <input type="text" value={pickupOption} onChange={(e) => setPickupOption(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Retours et remboursement</label>
                <input type="text" value={refundPolicyNote} onChange={(e) => setRefundPolicyNote(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="max-w-xs">
              <label className="block text-xs font-bold mb-1.5">Niveau de visibilité souhaité</label>
              <select value={visibilityLevel} onChange={(e) => setVisibilityLevel(e.target.value)} className={inputClass}>
                <option>Standard (Rayon Kiosque)</option>
                <option>VIP (Vendeurs premium)</option>
                <option>VVIP (À la une)</option>
              </select>
            </div>
          </div>
        </section>

        {/* H. Droits */}
        <section id="kiosque-h" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">H. Droits</div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Licence *</label>
                <select value={license} onChange={(e) => setLicense(e.target.value)} className={inputClass}>
                  <option>Tous droits réservés</option>
                  <option>Licence académique Himara</option>
                  <option>Creative Commons CC BY-NC</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Droits et autorisations détenus *</label>
                <textarea rows={2} value={heldRights} onChange={(e) => setHeldRights(e.target.value)} className={textareaClass} />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Territoires de vente</label>
                <input type="text" value={territories} onChange={(e) => setTerritories(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Certificat de droits (HIM-DROITS)</label>
                <input type="text" value={himDroits} onChange={(e) => setHimDroits(e.target.value)} className={`${inputClass} font-mono`} />
              </div>
            </div>

            {kiosqueCustomFields.length > 0 && (
              <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-3">
                <div className="text-xs font-bold text-[#113B2B] dark:text-[#D4A537] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Champs supplémentaires ajoutés par l’administrateur</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {kiosqueCustomFields.map((field) => (
                    <div key={field.id}>
                      <label className="block text-xs font-bold mb-1.5">
                        {field.label} {field.required ? '*' : ''} ({field.type})
                      </label>
                      <DynamicAdminFieldInput
                        field={field}
                        value={customValues[field.id] ?? ''}
                        onChange={(val) =>
                          setCustomValues((prev) => ({ ...prev, [field.id]: val }))
                        }
                        inputClass={inputClass}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Validation avant envoi */}
        <section id="kiosque-envoi" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            Validation avant envoi
          </div>
          <div className="p-5 md:p-6 space-y-3">
            {[
              'Les informations fournies sont exactes.',
              'Je détiens les droits sur le texte, les images, les vidéos et les fichiers déposés.',
              "L'œuvre est originale : ni plagiat, ni contenu illégal, haineux ou diffamatoire.",
              OFFICIAL_LEGAL_CHECKBOX_LABEL,
              `Je comprends les commissions de ${commissions.standardRate} % ou ${commissions.vipRate} % et les conditions de retrait.`,
              "J'accepte que l'administrateur et les systèmes de contrôle Himara puissent sanctionner ou retirer ma fiche en cas de non-respect des règles.",
            ].map((text, idx) => (
              <label key={text} className="flex items-start gap-2.5 text-xs md:text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={checks[idx]}
                  onChange={() =>
                    setChecks((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                  }
                  className="mt-0.5 accent-[#113B2B]"
                />
                <span className={idx === 3 ? 'font-semibold text-[#113B2B] dark:text-[#D4A537]' : ''}>
                  {text}
                </span>
              </label>
            ))}

            <div className="rounded-xl bg-[#FAF9F4] dark:bg-[#1A2B23] border border-[#D4A537]/50 p-3.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-[#113B2B] dark:text-[#D4A537] mr-1">
                Documents juridiques (PDF) :
              </span>
              <button
                type="button"
                onClick={() => {
                  const p = CHARTER_LEGAL_PAGES.find((x) => x.slug === 'reglement-interieur');
                  if (p) void downloadLegalPagePdf(p);
                }}
                className="px-3 py-1 rounded-full border border-[#113B2B]/40 dark:border-[#D4A537]/60 text-[11px] font-semibold cursor-pointer"
              >
                Règlement général (PDF)
              </button>
              <button
                type="button"
                onClick={() => {
                  const p = CHARTER_LEGAL_PAGES.find(
                    (x) => x.slug === 'contrat-partenariat-kiosque'
                  );
                  if (p) void downloadLegalPagePdf(p);
                }}
                className="px-3 py-1 rounded-full border border-[#113B2B]/40 dark:border-[#D4A537]/60 text-[11px] font-semibold cursor-pointer"
              >
                Contrat Himara Kiosque (PDF)
              </button>
              <button
                type="button"
                onClick={() => void downloadCompleteLegalPackPdf(CHARTER_LEGAL_PAGES)}
                className="px-3 py-1 rounded-full bg-[#D4A537] text-[#17231D] text-[11px] font-bold cursor-pointer"
              >
                Pack complet (PDF)
              </button>
            </div>

            {errorMessage && (
              <p className="text-xs font-semibold text-red-700 dark:text-red-400 pt-2" role="alert">
                {errorMessage}
              </p>
            )}
            {draftMessage && (
              <p className="text-xs font-semibold text-[#113B2B] dark:text-[#D4A537] pt-2">
                {draftMessage}
              </p>
            )}

            <div className="pt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="min-h-[40px] px-5 py-2 rounded-full border border-[#17231D]/30 dark:border-white/30 text-xs font-semibold cursor-pointer"
              >
                Enregistrer le brouillon
              </button>
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-5 py-2 rounded-full border border-[#17231D]/30 dark:border-white/30 text-xs font-semibold cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Aperçu
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 min-h-[42px] px-6 py-2 rounded-full bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-xs font-bold cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Soumettre
              </button>
              <button
                type="button"
                onClick={() => onNavigate('legal', { legalSlug: 'contrat-partenariat-kiosque' })}
                className="text-xs text-[#113B2B] dark:text-[#D4A537] underline ml-auto cursor-pointer"
              >
                Lire le contrat Himara Kiosque
              </button>
            </div>
          </div>
        </section>
      </form>

      {showPreview && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-xl himara-panel-motion border border-[#D4A537] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#D4A537]">APERÇU HIMARA KIOSQUE</span>
              <button type="button" onClick={() => setShowPreview(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <h2 className="font-display text-2xl font-bold">{title || 'Nouvel article Kiosque'}</h2>
            <p className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">
              {rayon} · Par {authorName || 'Auteur'} · {price} $
            </p>
            <p className="text-sm">{shortSummary || 'Aucun résumé saisi.'}</p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="px-5 py-2 rounded-full bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
              >
                Fermer l’aperçu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
