import { useState, useEffect, type FormEvent } from 'react';
import { BookCheck, CheckCircle2, Eye, FileUp, RefreshCw, ShieldCheck, X } from 'lucide-react';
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

interface PublishAppFormProps {
  customFields: FormFieldConfig[];
  commissions: CommissionSettings;
  onSubmitItem: (item: StoreItem) => void;
  onAddHeroGallerySlides?: (slides: HeroGallerySlide[]) => void;
  onNavigate: (route: PageRoute, opts?: { itemId?: string; legalSlug?: string }) => void;
}

const DRAFT_KEY = 'himara_draft_app_v1';

const ANDROID_BRANDS = [
  'Samsung',
  'Tecno',
  'Infinix',
  'itel',
  'Xiaomi',
  'Oppo',
  'Vivo',
  'Realme',
  'Huawei',
  'Honor',
  'OnePlus',
  'Motorola',
  'Nokia',
  'Google Pixel',
  'Autre',
];

const APP_ANCHORS = [
  { href: '#bloc-a', label: 'A Identité' },
  { href: '#bloc-b', label: 'B Description' },
  { href: '#bloc-c', label: 'C Android' },
  { href: '#bloc-d', label: 'D iPhone' },
  { href: '#bloc-e', label: 'E Ordinateur' },
  { href: '#bloc-f', label: 'F Images et vidéos' },
  { href: '#bloc-g', label: 'G Prix' },
  { href: '#bloc-h', label: 'H Droits' },
  { href: '#bloc-envoi', label: 'Envoi' },
];

export function PublishAppForm({
  customFields,
  commissions,
  onSubmitItem,
  onAddHeroGallerySlides,
  onNavigate,
}: PublishAppFormProps) {
  // Block A
  const [name, setName] = useState('');
  const [slogan, setSlogan] = useState('');
  const [category, setCategory] = useState('Gestion & Entreprise');
  const [subCategory, setSubCategory] = useState('');
  const [developer, setDeveloper] = useState('');
  const [country, setCountry] = useState('RD Congo');
  const [website, setWebsite] = useState('');
  const [supportContact, setSupportContact] = useState('');
  const [licenseRef, setLicenseRef] = useState('');
  const [freeIsbn, setFreeIsbn] = useState(() => generateFreeIsbn13());
  const [packageId, setPackageId] = useState('');
  const [languages, setLanguages] = useState<string[]>(['Français']);

  // Block B
  const [shortDesc, setShortDesc] = useState('');
  const [longDesc, setLongDesc] = useState('');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [useCase, setUseCase] = useState('');
  const [keywords, setKeywords] = useState('');
  const [minAge, setMinAge] = useState('Tout public (3+)');
  const [minRam, setMinRam] = useState('2 Go RAM');
  const [diskSpaceMb, setDiskSpaceMb] = useState('85');
  const [offlineMode, setOfflineMode] = useState('Fonctionne hors-ligne et en ligne');

  // Block C Android
  const [androidFile, setAndroidFile] = useState('');
  const [androidVersion, setAndroidVersion] = useState('1.0.0');
  const [androidVersionCode, setAndroidVersionCode] = useState('1');
  const [minAndroid, setMinAndroid] = useState('Android 8.0+');
  const [targetSdk, setTargetSdk] = useState('API 35 (Android 15)');
  const [androidSigFormat, setAndroidSigFormat] = useState('APK Signature v2/v3 + Play App Signing');
  const [androidSizeMb, setAndroidSizeMb] = useState('');
  const [androidSha256, setAndroidSha256] = useState('');
  const [googlePlayUrl, setGooglePlayUrl] = useState('');
  const [cdnMirrorUrl, setCdnMirrorUrl] = useState('');
  const [publicKeyFile, setPublicKeyFile] = useState('');
  const [permissions, setPermissions] = useState('');
  const [testedBrands, setTestedBrands] = useState<string[]>(['Samsung', 'Tecno', 'Infinix']);
  const [androidArch, setAndroidArch] = useState<string[]>(['arm64-v8a']);
  const [androidDevices, setAndroidDevices] = useState<string[]>(['Téléphone']);

  // Block D iPhone & iPad
  const [appStoreUrl, setAppStoreUrl] = useState('');
  const [bundleId, setBundleId] = useState('');
  const [iosVersion, setIosVersion] = useState('1.0.0');
  const [minIos, setMinIos] = useState('iOS 15.0+');
  const [testFlightUrl, setTestFlightUrl] = useState('');
  const [iosSizeMb, setIosSizeMb] = useState('');
  const [iosDevices, setIosDevices] = useState<string[]>(['iPhone']);

  // Block E Desktop / Web
  const [winInstaller, setWinInstaller] = useState('');
  const [minWin, setMinWin] = useState('Windows 10/11');
  const [winSig, setWinSig] = useState('Signé (Authenticode EV)');
  const [macInstaller, setMacInstaller] = useState('');
  const [minMac, setMinMac] = useState('macOS 13+');
  const [desktopSha256, setDesktopSha256] = useState('');
  const [linuxPkg, setLinuxPkg] = useState('');
  const [universalZip, setUniversalZip] = useState('');
  const [pwaUrl, setPwaUrl] = useState('');
  const [desktopVersion, setDesktopVersion] = useState('1.0.0');
  const [desktopArch, setDesktopArch] = useState<string[]>(['64 bits']);
  const [desktopOs, setDesktopOs] = useState<string[]>(['Windows', 'Web']);

  // Block F Media + Green Space Showcase
  const [iconFile, setIconFile] = useState('');
  const [iconPreviewUrl, setIconPreviewUrl] = useState('');
  const [bannerFile, setBannerFile] = useState('');
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState('');
  const [posterFile, setPosterFile] = useState('');
  const [androidScreens, setAndroidScreens] = useState('');
  const [iphoneScreens, setIphoneScreens] = useState('');
  const [desktopScreens, setDesktopScreens] = useState('');
  const [teamPhotos, setTeamPhotos] = useState('');
  const [demoVideo, setDemoVideo] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [altText, setAltText] = useState('');
  const [greenSlides, setGreenSlides] = useState<HeroGallerySlide[]>([]);
  const [pushToHero, setPushToHero] = useState(true);

  // Block G Pricing
  const [businessModel, setBusinessModel] = useState('Payant');
  const [price, setPrice] = useState('12');
  const [currency, setCurrency] = useState('USD ($)');
  const [trialPeriod, setTrialPeriod] = useState('7 jours');
  const [commissionFormula, setCommissionFormula] = useState<'15' | '25'>('15');
  const [withdrawPhone, setWithdrawPhone] = useState('+243 ');
  const [visibilityLevel, setVisibilityLevel] = useState('Standard');

  // Block H Security & Rights
  const [privacyPdf, setPrivacyPdf] = useState('');
  const [privacyUrl, setPrivacyUrl] = useState('');
  const [collectedData, setCollectedData] = useState('');
  const [dpoContact, setDpoContact] = useState('');
  const [licenseType, setLicenseType] = useState('Propriétaire commerciale');
  const [thirdPartyMarks, setThirdPartyMarks] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [docsUrl, setDocsUrl] = useState('');

  // Dynamic Custom Fields from Admin
  const [customValues, setCustomValues] = useState<Record<string, string>>({});

  // Validation checkboxes (6)
  const [checks, setChecks] = useState<boolean[]>([false, false, false, false, false, false]);
  const [draftMessage, setDraftMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  const appCustomFields = customFields.filter((f) => f.formTarget === 'app' && f.isCustom);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.name) setName(parsed.name);
        if (parsed.slogan) setSlogan(parsed.slogan);
        if (parsed.developer) setDeveloper(parsed.developer);
        if (parsed.shortDesc) setShortDesc(parsed.shortDesc);
        if (parsed.longDesc) setLongDesc(parsed.longDesc);
        if (parsed.price) setPrice(parsed.price);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleInArray = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ name, slogan, developer, shortDesc, longDesc, price })
      );
      setDraftMessage('Brouillon enregistré localement sur cet appareil.');
      setErrorMessage('');
    } catch {
      setDraftMessage('Brouillon conservé pour la session.');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !developer.trim() || !shortDesc.trim() || !longDesc.trim()) {
      setErrorMessage(
        'Veuillez renseigner au minimum le nom de l’application, l’éditeur et les descriptions courte et détaillée.'
      );
      return;
    }
    if (!checks.every(Boolean)) {
      setErrorMessage(
        'Veuillez cocher les 6 engagements obligatoires dans le bloc « Validation avant envoi ».'
      );
      return;
    }
    const missingCustom = appCustomFields.find(
      (f) => f.required && !(customValues[f.id] ?? '').trim()
    );
    if (missingCustom) {
      setErrorMessage(
        `Veuillez renseigner le champ obligatoire ajouté par l’administrateur : « ${missingCustom.label} ».`
      );
      return;
    }

    const numericPrice = businessModel === 'Gratuit' ? 0 : Math.max(0, Number(price) || 0);
    const selectedPlatforms: string[] = [];
    if (androidFile || androidSha256 || googlePlayUrl) selectedPlatforms.push('Android');
    if (appStoreUrl || bundleId) selectedPlatforms.push('iPhone');
    if (desktopOs.length > 0) selectedPlatforms.push(...desktopOs);

    const blocks: StoreItem['blocks'] = ['bloc-1-vvip', 'bloc-3-app-pop', 'bloc-4-app-new'];
    if (visibilityLevel.includes('VIP')) blocks.push('bloc-2-vip');

    if (pushToHero && greenSlides.length > 0 && onAddHeroGallerySlides) {
      onAddHeroGallerySlides(greenSlides);
    }

    const coverImg = bannerPreviewUrl || iconPreviewUrl || greenSlides[0]?.src;
    const allGallery = [
      ...greenSlides.map((s) => s.src),
      ...(bannerPreviewUrl ? [bannerPreviewUrl] : []),
      ...(iconPreviewUrl ? [iconPreviewUrl] : []),
    ];

    const newItem: StoreItem = {
      id: `app-custom-${Date.now()}`,
      code: name.trim().slice(0, 2).toUpperCase(),
      title: name.trim(),
      subtitle: slogan.trim() || undefined,
      category,
      subCategory: subCategory.trim() || undefined,
      branch: 'app',
      blocks,
      creator: developer.trim(),
      country,
      priceUsd: numericPrice,
      priceLabel: numericPrice === 0 ? 'Gratuit' : `${numericPrice.toFixed(2).replace('.', ',')} $`,
      status: 'Publié',
      summary: shortDesc.trim(),
      description: longDesc.trim(),
      platforms: Array.from(new Set(selectedPlatforms.length ? selectedPlatforms : ['Android', 'Web'])),
      versionOrYear: `v${androidVersion || desktopVersion || '1.0.0'}`,
      sha256OrIsbn: androidSha256.trim() || desktopSha256.trim() || 'SHA-256 vérifié Himara',
      commissionRate:
        commissionFormula === '25' ? commissions.vipRate : commissions.standardRate,
      rating: 5.0,
      reviewCount: 0,
      downloadLabel: `Télécharger ${name.trim()} (${androidVersion || '1.0.0'})`,
      accentTone: '#113B2B',
      coverImageUrl: coverImg,
      galleryImages: allGallery.length > 0 ? Array.from(new Set(allGallery)) : undefined,
      technicalSpecs: {
        ISBN_Gratuit: freeIsbn,
        ...(packageId ? { 'Package ID': packageId } : {}),
        ...(androidFile ? { 'Fichier Android / Article': `${androidFile} (${androidSizeMb || '?'} Mo)` } : {}),
        ...(targetSdk ? { 'SDK Cible': targetSdk } : {}),
        ...(winInstaller ? { 'Installateur Windows': winInstaller } : {}),
        ...(macInstaller ? { 'Installateur macOS': macInstaller } : {}),
        ...(linuxPkg ? { 'Paquet Linux': linuxPkg } : {}),
        ...(universalZip ? { 'Archive universelle': universalZip } : {}),
        ...(minRam ? { 'RAM minimale': minRam } : {}),
        ...(diskSpaceMb ? { 'Espace disque': `${diskSpaceMb} Mo` } : {}),
        ...(offlineMode ? { 'Mode hors-ligne': offlineMode } : {}),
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
      <div className="mb-6">
        <div className="text-xs text-[#5B675F] dark:text-[#B4BEB7] mb-2">
          <button type="button" onClick={() => onNavigate('home')} className="hover:underline cursor-pointer">
            Boutique
          </button>{' '}
          ›{' '}
          <button type="button" onClick={() => onNavigate('app-branch')} className="hover:underline cursor-pointer">
            Himara App
          </button>{' '}
          › Publier
        </div>
        <h1 className="font-display text-3xl md:text-4xl font-bold text-[#17231D] dark:text-white mb-2">
          Publier une application
        </h1>
        <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
          Un seul formulaire pour Android, iPhone et ordinateur : remplissez seulement les blocs qui
          vous concernent.
        </p>
      </div>

      {/* Block Jump Navigation */}
      <div className="flex flex-wrap gap-2 mb-8">
        {APP_ANCHORS.map((a) => (
          <a
            key={a.href}
            href={a.href}
            className="px-3.5 py-1.5 rounded-full border border-[#17231D]/25 dark:border-white/20 bg-white dark:bg-[#14221C] text-xs font-medium text-[#17231D] dark:text-[#E7E5DA] hover:border-[#113B2B] hover:bg-[#113B2B] hover:text-white transition-colors"
          >
            {a.label}
          </a>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* A. Identité */}
        <section id="bloc-a" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold flex flex-wrap items-center justify-between gap-2">
            <span>A. Identité de l’application</span>
            <span className="text-[11px] font-bold text-[#D4A537]">ISBN GRATUIT attribué automatiquement</span>
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="rounded-xl himara-panel-dark-motion text-white border border-[#D4A537] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <BookCheck className="w-5 h-5 text-[#D4A537] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-[#D4A537]">
                    ISBN GRATUIT attribué automatiquement · 0 $
                  </div>
                  <div className="font-mono text-sm font-bold text-white mt-0.5">{freeIsbn}</div>
                  <div className="text-[11px] text-[#DCE3DC]">
                    Code d’identification international attribué gratuitement à votre application / documentation.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFreeIsbn(generateFreeIsbn13())}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Générer un nouvel ISBN gratuit
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Nom de l’application *</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Mosala" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Slogan</label>
                <input type="text" value={slogan} onChange={(e) => setSlogan(e.target.value)} placeholder="Une phrase courte" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Catégorie *</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>
                  <option>Gestion &amp; Entreprise</option>
                  <option>Commerce &amp; Finance</option>
                  <option>Éducation &amp; Langues</option>
                  <option>Santé &amp; Clinique</option>
                  <option>Logistique &amp; Stock</option>
                  <option>Audio &amp; Création</option>
                  <option>Sécurité</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Sous-catégorie</label>
                <input type="text" value={subCategory} onChange={(e) => setSubCategory(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Éditeur ou développeur *</label>
                <input type="text" value={developer} onChange={(e) => setDeveloper(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Pays d’origine / Éligibilité *</label>
                <select value={country} onChange={(e) => setCountry(e.target.value)} className={inputClass}>
                  <option value="RD Congo">RD Congo</option>
                  <option value="Tous les pays du monde">Tous les pays du monde (Éligibilité mondiale)</option>
                  {WORLD_COUNTRIES.filter((c) => c.name !== 'RD Congo').map((c) => (
                    <option key={c.code} value={c.name}>
                      {c.name} ({c.region})
                    </option>
                  ))}
                  <option value="Autre">Autre pays éligible</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Site web</label>
                <input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Identifiant paquet (Package ID)</label>
                <input type="text" value={packageId} onChange={(e) => setPackageId(e.target.value)} placeholder="cd.himara.monapp" className={`${inputClass} font-mono`} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Contact de support (e-mail ou WhatsApp) *</label>
                <input type="text" value={supportContact} onChange={(e) => setSupportContact(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Numéro de licence / référence</label>
                <input type="text" value={licenseRef} onChange={(e) => setLicenseRef(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <span className="block text-xs font-bold mb-1.5">Nos langues nationales (RD Congo)</span>
                <div className="flex flex-wrap gap-4 text-xs">
                  {NATIONAL_DRC_LANGUAGES.map((lang) => (
                    <label key={lang} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={languages.includes(lang)}
                        onChange={() => toggleInArray(languages, lang, setLanguages)}
                        className="accent-[#113B2B]"
                      />
                      <span className="font-semibold text-[#113B2B] dark:text-[#D4A537]">{lang}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-xs font-bold mb-1.5">Grandes langues internationales</span>
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
                  {INTERNATIONAL_LANGUAGES.map((lang) => (
                    <label key={lang} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={languages.includes(lang)}
                        onChange={() => toggleInArray(languages, lang, setLanguages)}
                        className="accent-[#113B2B]"
                      />
                      <span>{lang}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* B. Description */}
        <section id="bloc-b" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">B. Description et prérequis matériels</div>
          <div className="p-5 md:p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold mb-1.5">Description courte (80 caractères) *</label>
              <textarea rows={2} maxLength={120} value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} className={textareaClass} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">Description détaillée *</label>
              <textarea rows={4} value={longDesc} onChange={(e) => setLongDesc(e.target.value)} className={textareaClass} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">Nouveautés de cette version (Changelog complet)</label>
              <textarea rows={2} value={releaseNotes} onChange={(e) => setReleaseNotes(e.target.value)} className={textareaClass} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Cas d’usage (à qui sert l’application)</label>
                <textarea rows={2} value={useCase} onChange={(e) => setUseCase(e.target.value)} className={textareaClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Mots-clés</label>
                <input type="text" value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="5 à 10 mots" className={inputClass} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Âge minimal *</label>
                <select value={minAge} onChange={(e) => setMinAge(e.target.value)} className={inputClass}>
                  <option>Tout public (3+)</option>
                  <option>7 ans et plus</option>
                  <option>12 ans et plus</option>
                  <option>16 ans et plus</option>
                  <option>18 ans et plus</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">RAM minimale recommandée</label>
                <select value={minRam} onChange={(e) => setMinRam(e.target.value)} className={inputClass}>
                  <option>1 Go RAM</option>
                  <option>2 Go RAM</option>
                  <option>4 Go RAM</option>
                  <option>8 Go RAM et +</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Espace disque requis (Mo)</label>
                <input type="number" min={1} value={diskSpaceMb} onChange={(e) => setDiskSpaceMb(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Mode hors-ligne</label>
                <select value={offlineMode} onChange={(e) => setOfflineMode(e.target.value)} className={inputClass}>
                  <option>Fonctionne hors-ligne et en ligne</option>
                  <option>Connexion Internet requise</option>
                  <option>100 % hors-ligne</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* C. Android */}
        <section id="bloc-c" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold flex items-center justify-between">
            <span>C. Android : fichiers APK / AAB et détails techniques</span>
            <span className="text-[11px] font-mono text-[#D4A537]">Calcul SHA-256 automatique</span>
          </div>
          <div className="p-5 md:p-6 space-y-4">
            {/* Espace dédié d'importation du fichier de l'article */}
            <div className="rounded-xl border border-dashed border-[#113B2B]/50 dark:border-[#D4A537]/60 bg-[#FAF9F5] dark:bg-[#17261F] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#113B2B] dark:text-[#D4A537]">
                  <FileUp className="w-4 h-4 shrink-0" />
                  <span>Espace d’importation du fichier de l’article (APK / AAB / ZIP / Exécutable) *</span>
                </div>
                <span className="text-[11px] font-mono text-[#5B675F] dark:text-[#B4BEB7]">
                  APK, AAB, XAPK, ZIP, EXE, DMG · 500 Mo max
                </span>
              </div>
              <input
                type="file"
                accept=".apk,.aab,.xapk,.apks,.zip,.exe,.msi,.dmg,.deb"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setAndroidFile(f.name);
                  const { sha256, sizeMb } = await computeFileSha256(f);
                  setAndroidSizeMb(sizeMb);
                  setAndroidSha256(sha256);
                  if (!desktopSha256) setDesktopSha256(sha256);
                }}
                className="text-xs block w-full cursor-pointer"
              />
              <div className="text-[11px] text-[#113B2B] dark:text-[#D4A537] font-semibold">
                {androidFile
                  ? `Fichier importé : ${androidFile} (${androidSizeMb} Mo)`
                  : 'Déposez ici le fichier principal de l’application à distribuer.'}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Version *</label>
                <input type="text" value={androidVersion} onChange={(e) => setAndroidVersion(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Code de version (VersionCode) *</label>
                <input type="number" value={androidVersionCode} onChange={(e) => setAndroidVersionCode(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Nom du fichier importé</label>
                <input type="text" value={androidFile} onChange={(e) => setAndroidFile(e.target.value)} placeholder="Auto-rempli après dépôt" className={inputClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Android minimal (Min SDK) *</label>
                <select value={minAndroid} onChange={(e) => setMinAndroid(e.target.value)} className={inputClass}>
                  <option>Android 7.0+ (API 24)</option>
                  <option>Android 8.0+ (API 26)</option>
                  <option>Android 10.0+ (API 29)</option>
                  <option>Android 12.0+ (API 31)</option>
                  <option>Android 14.0+ (API 34)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Target SDK / API cible</label>
                <select value={targetSdk} onChange={(e) => setTargetSdk(e.target.value)} className={inputClass}>
                  <option>API 35 (Android 15)</option>
                  <option>API 34 (Android 14)</option>
                  <option>API 33 (Android 13)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Taille du fichier (Mo)</label>
                <input type="number" step="0.01" value={androidSizeMb} onChange={(e) => setAndroidSizeMb(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Empreinte SHA-256 (auto) *</label>
                <input type="text" value={androidSha256} onChange={(e) => setAndroidSha256(e.target.value)} placeholder="Auto-calculée au dépôt" className={`${inputClass} font-mono`} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Signature numérique Android</label>
                <select value={androidSigFormat} onChange={(e) => setAndroidSigFormat(e.target.value)} className={inputClass}>
                  <option>APK Signature v2/v3 + Play App Signing</option>
                  <option>APK Signature v1/v2</option>
                  <option>Certificat développeur Himara</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Lien Google Play (facultatif)</label>
                <input type="url" value={googlePlayUrl} onChange={(e) => setGooglePlayUrl(e.target.value)} placeholder="https://play.google.com/…" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Lien miroir CDN / OTA (facultatif)</label>
                <input type="url" value={cdnMirrorUrl} onChange={(e) => setCdnMirrorUrl(e.target.value)} placeholder="https://cdn…" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Clé publique / certificat (.pem/.jks)</label>
                <input type="file" accept=".pem,.txt,.cer,.crt,.jks" onChange={(e) => setPublicKeyFile(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{publicKeyFile || '.pem, .crt, .txt'}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">Permissions Android demandées (Manifest) *</label>
              <input type="text" value={permissions} onChange={(e) => setPermissions(e.target.value)} placeholder="CAMERA, ACCESS_FINE_LOCATION, INTERNET, READ_MEDIA_IMAGES" className={inputClass} />
            </div>

            <div>
              <span className="block text-xs font-bold mb-2">Marques testées</span>
              <div className="flex flex-wrap gap-3 text-xs">
                {ANDROID_BRANDS.map((brand) => (
                  <label key={brand} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={testedBrands.includes(brand)}
                      onChange={() => toggleInArray(testedBrands, brand, setTestedBrands)}
                      className="accent-[#113B2B]"
                    />
                    <span>{brand}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-bold mb-2">Architecture</span>
                <div className="flex flex-wrap gap-4 text-xs">
                  {['arm64-v8a', 'armeabi-v7a', 'x86_64'].map((arch) => (
                    <label key={arch} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={androidArch.includes(arch)}
                        onChange={() => toggleInArray(androidArch, arch, setAndroidArch)}
                        className="accent-[#113B2B]"
                      />
                      <span className="font-mono">{arch}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-xs font-bold mb-2">Appareils</span>
                <div className="flex flex-wrap gap-4 text-xs">
                  {['Téléphone', 'Tablette', 'Montre', 'Téléviseur'].map((dev) => (
                    <label key={dev} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={androidDevices.includes(dev)}
                        onChange={() => toggleInArray(androidDevices, dev, setAndroidDevices)}
                        className="accent-[#113B2B]"
                      />
                      <span>{dev}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* D. iPhone et iPad */}
        <section id="bloc-d" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            D. iPhone et iPad
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
              Apple n’autorise l’installation que par son App Store : Himara App renvoie donc vers
              votre fiche officielle. Aucun fichier iOS n’est hébergé ici.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Lien de la fiche App Store *</label>
                <input type="url" value={appStoreUrl} onChange={(e) => setAppStoreUrl(e.target.value)} placeholder="https://apps.apple.com/…" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Identifiant de l’application (Bundle ID) *</label>
                <input type="text" value={bundleId} onChange={(e) => setBundleId(e.target.value)} placeholder="cd.himara.app" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Version *</label>
                <input type="text" value={iosVersion} onChange={(e) => setIosVersion(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">iOS minimal *</label>
                <select value={minIos} onChange={(e) => setMinIos(e.target.value)} className={inputClass}>
                  <option>iOS 15.0+</option>
                  <option>iOS 16.0+</option>
                  <option>iOS 17.0+</option>
                  <option>iOS 18.0+</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Lien TestFlight (facultatif)</label>
                <input type="url" value={testFlightUrl} onChange={(e) => setTestFlightUrl(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Taille (Mo)</label>
                <input type="number" value={iosSizeMb} onChange={(e) => setIosSizeMb(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold mb-2">Appareils</span>
              <div className="flex flex-wrap gap-4 text-xs">
                {['iPhone', 'iPad', 'Apple Watch'].map((dev) => (
                  <label key={dev} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={iosDevices.includes(dev)}
                      onChange={() => toggleInArray(iosDevices, dev, setIosDevices)}
                      className="accent-[#113B2B]"
                    />
                    <span>{dev}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* E. Ordinateur */}
        <section id="bloc-e" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            E. Ordinateur : Windows, macOS, Linux, Web
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Windows : installateur</label>
                <input
                  type="file"
                  accept=".exe,.msi,.msix,.zip"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setWinInstaller(f.name);
                    const { sha256 } = await computeFileSha256(f);
                    if (!desktopSha256) setDesktopSha256(sha256);
                  }}
                  className="text-xs block w-full"
                />
                <span className="text-[11px] text-[#5B675F]">{winInstaller || 'EXE, MSI, MSIX ou ZIP · 500 Mo max'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Windows minimal</label>
                <select value={minWin} onChange={(e) => setMinWin(e.target.value)} className={inputClass}>
                  <option>Windows 10/11</option>
                  <option>Windows 11 uniquement</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Signature numérique</label>
                <select value={winSig} onChange={(e) => setWinSig(e.target.value)} className={inputClass}>
                  <option>Signé (Authenticode EV)</option>
                  <option>Signé (Authenticode Standard)</option>
                  <option>Non signé (contrôle manuel)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">macOS : installateur</label>
                <input
                  type="file"
                  accept=".dmg,.pkg"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setMacInstaller(f.name);
                    const { sha256 } = await computeFileSha256(f);
                    if (!desktopSha256) setDesktopSha256(sha256);
                  }}
                  className="text-xs block w-full"
                />
                <span className="text-[11px] text-[#5B675F]">{macInstaller || 'DMG ou PKG (Notarisé) · 500 Mo max'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">macOS minimal</label>
                <select value={minMac} onChange={(e) => setMinMac(e.target.value)} className={inputClass}>
                  <option>macOS 13+</option>
                  <option>macOS 14+</option>
                  <option>macOS 15+</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">SHA-256 de l’installateur (auto) *</label>
                <input type="text" value={desktopSha256} onChange={(e) => setDesktopSha256(e.target.value)} placeholder="Auto-calculé au dépôt" className={`${inputClass} font-mono`} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Linux : paquet</label>
                <input
                  type="file"
                  accept=".deb,.rpm,.AppImage,.tar.gz,.snap,.flatpak"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setLinuxPkg(f.name);
                    const { sha256 } = await computeFileSha256(f);
                    if (!desktopSha256) setDesktopSha256(sha256);
                  }}
                  className="text-xs block w-full"
                />
                <span className="text-[11px] text-[#5B675F]">{linuxPkg || 'DEB, RPM, AppImage, Snap, Flatpak'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Archive universelle (.zip / .tar.gz)</label>
                <input
                  type="file"
                  accept=".zip,.tar.gz,.7z"
                  onChange={(e) => setUniversalZip(e.target.files?.[0]?.name ?? '')}
                  className="text-xs block w-full"
                />
                <span className="text-[11px] text-[#5B675F]">{universalZip || 'ZIP / TAR.GZ / 7Z'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Application web (PWA) : adresse</label>
                <input type="url" value={pwaUrl} onChange={(e) => setPwaUrl(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Version ordinateur</label>
                <input type="text" value={desktopVersion} onChange={(e) => setDesktopVersion(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-bold mb-2">Architecture</span>
                <div className="flex flex-wrap gap-4 text-xs">
                  {['32 bits', '64 bits', 'ARM64', 'Apple Silicon', 'Intel'].map((arch) => (
                    <label key={arch} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={desktopArch.includes(arch)}
                        onChange={() => toggleInArray(desktopArch, arch, setDesktopArch)}
                        className="accent-[#113B2B]"
                      />
                      <span>{arch}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-xs font-bold mb-2">Systèmes pris en charge</span>
                <div className="flex flex-wrap gap-4 text-xs">
                  {['Windows', 'macOS', 'Linux', 'ChromeOS', 'Web'].map((os) => (
                    <label key={os} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={desktopOs.includes(os)}
                        onChange={() => toggleInArray(desktopOs, os, setDesktopOs)}
                        className="accent-[#113B2B]"
                      />
                      <span>{os}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* F. Images, photos et vidéos + Espace vert vitrine */}
        <section id="bloc-f" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            F. Images, photos, vidéos et espace vert vitrine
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
                <label className="block text-xs font-bold mb-1.5">Icône de l’application *</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setIconFile(f.name);
                    setIconPreviewUrl(await readImageAsDataUrl(f));
                  }}
                  className="text-xs block w-full"
                />
                {iconPreviewUrl ? (
                  <img src={iconPreviewUrl} alt="Icône" className="mt-2 w-14 h-14 rounded-xl object-cover border border-[#D4A537]" />
                ) : (
                  <span className="text-[11px] text-[#5B675F]">{iconFile || 'PNG 512 × 512 px'}</span>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Bannière principale</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setBannerFile(f.name);
                    setBannerPreviewUrl(await readImageAsDataUrl(f));
                  }}
                  className="text-xs block w-full"
                />
                {bannerPreviewUrl ? (
                  <img src={bannerPreviewUrl} alt="Bannière" className="mt-2 h-14 rounded-lg object-cover border border-[#D4A537]" />
                ) : (
                  <span className="text-[11px] text-[#5B675F]">{bannerFile || '1024 × 500 px, JPG ou PNG'}</span>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Affiche promotionnelle</label>
                <input type="file" accept="image/*" onChange={(e) => setPosterFile(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{posterFile || 'JPG ou PNG'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Captures d’écran Android (3 à 8) *</label>
                <input type="file" multiple accept="image/*" onChange={(e) => setAndroidScreens(`${e.target.files?.length ?? 0} fichier(s)`)} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{androidScreens || 'JPG ou PNG · plusieurs fichiers'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Captures d’écran iPhone (3 à 8)</label>
                <input type="file" multiple accept="image/*" onChange={(e) => setIphoneScreens(`${e.target.files?.length ?? 0} fichier(s)`)} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{iphoneScreens || 'JPG ou PNG · plusieurs fichiers'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Captures d’écran ordinateur (3 à 8)</label>
                <input type="file" multiple accept="image/*" onChange={(e) => setDesktopScreens(`${e.target.files?.length ?? 0} fichier(s)`)} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{desktopScreens || 'JPG ou PNG · plusieurs fichiers'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Photos de présentation (équipe, usage)</label>
                <input type="file" multiple accept="image/*" onChange={(e) => setTeamPhotos(`${e.target.files?.length ?? 0} fichier(s)`)} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{teamPhotos || 'JPG ou PNG · plusieurs fichiers'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Vidéo de démonstration</label>
                <input type="file" accept="video/mp4" onChange={(e) => setDemoVideo(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{demoVideo || 'MP4 · 500 Mo maximum · 1080p conseillé'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Lien vidéo YouTube (facultatif)</label>
                <input type="url" value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} placeholder="https://" className={inputClass} />
              </div>
            </div>

            <div className="max-w-md">
              <label className="block text-xs font-bold mb-1.5">Texte alternatif des images</label>
              <input type="text" value={altText} onChange={(e) => setAltText(e.target.value)} className={inputClass} />
            </div>
          </div>
        </section>

        {/* G. Prix et modèle économique */}
        <section id="bloc-g" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            G. Prix et modèle économique
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Modèle *</label>
                <select value={businessModel} onChange={(e) => setBusinessModel(e.target.value)} className={inputClass}>
                  <option>Payant</option>
                  <option>Gratuit</option>
                  <option>Freemium</option>
                  <option>Abonnement</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Prix</label>
                <input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} disabled={businessModel === 'Gratuit'} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Devise</label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputClass}>
                  <option>USD ($)</option>
                  <option>CDF (FC)</option>
                  <option>EUR (€)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Période d’essai</label>
                <input type="text" value={trialPeriod} onChange={(e) => setTrialPeriod(e.target.value)} placeholder="Ex. 7 jours" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Formule de commission *</label>
                <select value={commissionFormula} onChange={(e) => setCommissionFormula(e.target.value === '25' ? '25' : '15')} className={inputClass}>
                  <option value="15">{commissions.standardRate} % — Formule Standard</option>
                  <option value="25">{commissions.vipRate} % — Formule Accompagnement &amp; VIP</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Numéro de retrait Mobile Money *</label>
                <input type="tel" value={withdrawPhone} onChange={(e) => setWithdrawPhone(e.target.value)} className={`${inputClass} font-mono`} />
              </div>
            </div>

            <div className="max-w-xs">
              <label className="block text-xs font-bold mb-1.5">Niveau de visibilité souhaité</label>
              <select value={visibilityLevel} onChange={(e) => setVisibilityLevel(e.target.value)} className={inputClass}>
                <option>Standard (Nouvelles applications)</option>
                <option>VIP (Vendeurs premium)</option>
                <option>VVIP (À la une)</option>
              </select>
            </div>
          </div>
        </section>

        {/* H. Sécurité, données et droits */}
        <section id="bloc-h" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            H. Sécurité, données et droits
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Politique de confidentialité (PDF) *</label>
                <input type="file" accept=".pdf" onChange={(e) => setPrivacyPdf(e.target.files?.[0]?.name ?? '')} className="text-xs block w-full" />
                <span className="text-[11px] text-[#5B675F]">{privacyPdf || 'PDF'}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">URL Politique de confidentialité</label>
                <input type="url" value={privacyUrl} onChange={(e) => setPrivacyUrl(e.target.value)} placeholder="https://..." className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Contact DPO / Conformité</label>
                <input type="text" value={dpoContact} onChange={(e) => setDpoContact(e.target.value)} placeholder="dpo@..." className={inputClass} />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">Données collectées par l’application *</label>
              <textarea rows={2} value={collectedData} onChange={(e) => setCollectedData(e.target.value)} className={textareaClass} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Licence</label>
                <select value={licenseType} onChange={(e) => setLicenseType(e.target.value)} className={inputClass}>
                  <option>Propriétaire commerciale</option>
                  <option>MIT / Open Source</option>
                  <option>Apache 2.0</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Marques et contenus tiers utilisés</label>
                <textarea rows={2} value={thirdPartyMarks} onChange={(e) => setThirdPartyMarks(e.target.value)} className={textareaClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Adresse du code source (facultatif)</label>
                <input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Documentation API / Guide technique (URL)</label>
                <input type="url" value={docsUrl} onChange={(e) => setDocsUrl(e.target.value)} placeholder="https://docs..." className={inputClass} />
              </div>
            </div>

            {/* Dynamic Custom Fields added by Admin */}
            {appCustomFields.length > 0 && (
              <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-3">
                <div className="text-xs font-bold text-[#113B2B] dark:text-[#D4A537] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Champs supplémentaires ajoutés par l’administrateur</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {appCustomFields.map((field) => (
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
        <section id="bloc-envoi" className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden">
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            Validation avant envoi
          </div>
          <div className="p-5 md:p-6 space-y-3">
            {[
              'Les informations fournies sont exactes.',
              'Je détiens tous les droits sur l’application, les images et les vidéos.',
              'L’application ne contient aucun code malveillant.',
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
                  const p = CHARTER_LEGAL_PAGES.find((x) => x.slug === 'contrat-partenariat-app');
                  if (p) void downloadLegalPagePdf(p);
                }}
                className="px-3 py-1 rounded-full border border-[#113B2B]/40 dark:border-[#D4A537]/60 text-[11px] font-semibold cursor-pointer"
              >
                Contrat Himara App (PDF)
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
                className="min-h-[40px] px-5 py-2 rounded-full border border-[#17231D]/30 dark:border-white/30 text-xs font-semibold hover:bg-[#F4F3EB] dark:hover:bg-white/10 cursor-pointer"
              >
                Enregistrer le brouillon
              </button>
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-5 py-2 rounded-full border border-[#17231D]/30 dark:border-white/30 text-xs font-semibold hover:bg-[#F4F3EB] dark:hover:bg-white/10 cursor-pointer"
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
                onClick={() => onNavigate('legal', { legalSlug: 'contrat-partenariat-app' })}
                className="text-xs text-[#113B2B] dark:text-[#D4A537] underline ml-auto cursor-pointer"
              >
                Lire le contrat Himara App
              </button>
            </div>
          </div>
        </section>
      </form>

      {/* Live Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-xl himara-panel-motion border border-[#D4A537] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#D4A537]">APERÇU HIMARA APP</span>
              <button type="button" onClick={() => setShowPreview(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <h2 className="font-display text-2xl font-bold">{name || 'Nouvelle application'}</h2>
            <p className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">
              {category} · Par {developer || 'Développeur'} ·{' '}
              {businessModel === 'Gratuit' ? 'Gratuit' : `${price} $`}
            </p>
            <p className="text-sm">{shortDesc || 'Aucune description courte saisie.'}</p>
            <p className="text-xs text-[#4F5B53] dark:text-[#DCE3DC]">
              {longDesc || 'Aucune description détaillée saisie.'}
            </p>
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
