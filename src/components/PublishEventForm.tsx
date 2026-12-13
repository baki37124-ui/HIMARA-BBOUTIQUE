import { useState, useEffect, type FormEvent } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Eye,
  FileUp,
  MapPin,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import type {
  CommissionSettings,
  FormFieldConfig,
  HeroGallerySlide,
  PageRoute,
  StoreItem,
} from '../types/himara';
import { computeFileSha256, readImageAsDataUrl } from '../utils/himaraHelpers';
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

interface PublishEventFormProps {
  customFields: FormFieldConfig[];
  commissions: CommissionSettings;
  onSubmitItem: (item: StoreItem) => void;
  onAddHeroGallerySlides?: (slides: HeroGallerySlide[]) => void;
  onNavigate: (route: PageRoute, opts?: { itemId?: string; legalSlug?: string }) => void;
}

const DRAFT_KEY = 'himara_draft_event_v1';

const EVENT_ANCHORS = [
  { href: '#evt-a', label: 'A Identité' },
  { href: '#evt-b', label: 'B Dates & Heures' },
  { href: '#evt-c', label: 'C Lieu & Streaming' },
  { href: '#evt-d', label: 'D Programme' },
  { href: '#evt-e', label: 'E Billetterie' },
  { href: '#evt-f', label: 'F Affiches & Vidéo' },
  { href: '#evt-g', label: 'G Documents & QR' },
  { href: '#evt-h', label: 'H Contacts & Droits' },
  { href: '#evt-envoi', label: 'Envoi' },
];

function generateEventCode(): string {
  const yr = new Date().getFullYear();
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return `HIM-EVT-${yr}-${rnd}`;
}

export function PublishEventForm({
  customFields,
  commissions,
  onSubmitItem,
  onAddHeroGallerySlides,
  onNavigate,
}: PublishEventFormProps) {
  // A. Identité & Référence
  const [eventCode, setEventCode] = useState(() => generateEventCode());
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState('Conférence & Forum');
  const [subCategory, setSubCategory] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [coOrganizer, setCoOrganizer] = useState('');
  const [country, setCountry] = useState('RD Congo');
  const [cityDistrict, setCityDistrict] = useState('Kinshasa · Gombe');
  const [languages, setLanguages] = useState<string[]>(['Français']);

  // B. Dates, horaires & format
  const [eventFormat, setEventFormat] = useState('Hybride (Présentiel + En ligne)');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('09:00');
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [endTime, setEndTime] = useState('18:00');
  const [doorsOpenTime, setDoorsOpenTime] = useState('08:15');
  const [timezone, setTimezone] = useState('WAT (Kinshasa · UTC+1)');
  const [recurrence, setRecurrence] = useState('Événement unique');
  const [minAge, setMinAge] = useState('Tout public');

  // C. Lieu, accès physique & streaming
  const [venueName, setVenueName] = useState('');
  const [venueAddress, setVenueAddress] = useState('');
  const [landmarksAccess, setLandmarksAccess] = useState('');
  const [mapsUrl, setMapsUrl] = useState('');
  const [totalCapacity, setTotalCapacity] = useState('500');
  const [accessibilityParking, setAccessibilityParking] = useState(
    'Accès PMR disponible · Parking sécurisé'
  );
  const [streamUrl, setStreamUrl] = useState('');

  // D. Programme, intervenants & présentation
  const [shortSummary, setShortSummary] = useState('');
  const [longDesc, setLongDesc] = useState('');
  const [scheduleAgenda, setScheduleAgenda] = useState('');
  const [speakersArtists, setSpeakersArtists] = useState('');
  const [moderatorHost, setModeratorHost] = useState('');
  const [dressCode, setDressCode] = useState('Tenue de ville / Élégante');
  const [keywords, setKeywords] = useState('');

  // E. Billetterie, tarifs, quotas & visibilité
  const [accessModel, setAccessModel] = useState('Multi-catégories (Standard / VIP / VVIP)');
  const [standardPrice, setStandardPrice] = useState('15');
  const [vipPrice, setVipPrice] = useState('45');
  const [vvipPrice, setVvipPrice] = useState('120');
  const [ticketCurrency, setTicketCurrency] = useState('USD ($)');
  const [quotaStandard, setQuotaStandard] = useState('350');
  const [quotaVip, setQuotaVip] = useState('100');
  const [quotaVvip, setQuotaVvip] = useState('50');
  const [salesCloseDate, setSalesCloseDate] = useState(new Date().toISOString().slice(0, 10));
  const [promoCodeNote, setPromoCodeNote] = useState('');
  const [refundPolicy, setRefundPolicy] = useState(
    'Remboursable ou transférable jusqu’à 48h avant l’événement'
  );
  const [commissionFormula, setCommissionFormula] = useState<'15' | '25'>('15');
  const [payoutPhone, setPayoutPhone] = useState('+243 ');
  const [visibilityLevel, setVisibilityLevel] = useState('VIP (Vendeurs premium)');

  // F. Images, affiches, vidéo & espace vert
  const [posterFile, setPosterFile] = useState('');
  const [posterPreviewUrl, setPosterPreviewUrl] = useState('');
  const [bannerFile, setBannerFile] = useState('');
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState('');
  const [venuePhotos, setVenuePhotos] = useState('');
  const [speakerPhotos, setSpeakerPhotos] = useState('');
  const [teaserVideoFile, setTeaserVideoFile] = useState('');
  const [videoExternalUrl, setVideoExternalUrl] = useState('');
  const [altText, setAltText] = useState('');
  const [greenSlides, setGreenSlides] = useState<HeroGallerySlide[]>([]);
  const [pushToHero, setPushToHero] = useState(true);

  // G. Documents PDF, programme & sécurité QR Code
  const [programFile, setProgramFile] = useState('');
  const [programSizeMb, setProgramSizeMb] = useState('');
  const [programSha256, setProgramSha256] = useState('');
  const [venuePermitFile, setVenuePermitFile] = useState('');
  const [seatingPlanFile, setSeatingPlanFile] = useState('');
  const [qrControlMode, setQrControlMode] = useState(
    'Billet QR Code Himara chiffré + liste d’émargement'
  );

  // H. Contacts, sponsors & droits
  const [ticketPhoneWhatsapp, setTicketPhoneWhatsapp] = useState('+243 ');
  const [eventEmail, setEventEmail] = useState('');
  const [officialWebsite, setOfficialWebsite] = useState('');
  const [sponsorsPartners, setSponsorsPartners] = useState('');
  const [permitReference, setPermitReference] = useState('');
  const [captureRights, setCaptureRights] = useState(
    'Captation photo & vidéo autorisée par l’organisateur'
  );

  // Dynamic admin custom fields + validation
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [checks, setChecks] = useState<boolean[]>([false, false, false, false, false, false]);
  const [draftMessage, setDraftMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  const eventCustomFields = customFields.filter(
    (f) => f.formTarget === 'evenement' && f.isCustom
  );

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.title) setTitle(parsed.title);
        if (parsed.organizer) setOrganizer(parsed.organizer);
        if (parsed.venueName) setVenueName(parsed.venueName);
        if (parsed.shortSummary) setShortSummary(parsed.shortSummary);
        if (parsed.longDesc) setLongDesc(parsed.longDesc);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLanguage = (lang: string) => {
    setLanguages((prev) =>
      prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
    );
  };

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ title, organizer, venueName, shortSummary, longDesc })
      );
      setDraftMessage('Brouillon Himara Événement enregistré localement.');
      setErrorMessage('');
    } catch {
      setDraftMessage('Brouillon conservé pour la session.');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !organizer.trim() || !shortSummary.trim() || !longDesc.trim()) {
      setErrorMessage(
        'Veuillez renseigner le titre, l’organisateur, l’accroche courte et la description détaillée de l’événement.'
      );
      return;
    }
    if (!eventFormat.includes('100 % En ligne') && !venueName.trim()) {
      setErrorMessage(
        'Veuillez indiquer le nom du lieu (salle, hôtel, espace ou stade) pour un événement présentiel ou hybride.'
      );
      return;
    }
    if (!checks.every(Boolean)) {
      setErrorMessage(
        'Veuillez cocher les 6 engagements obligatoires dans le bloc « Validation avant envoi ».'
      );
      return;
    }
    const missingCustom = eventCustomFields.find(
      (f) => f.required && !(customValues[f.id] ?? '').trim()
    );
    if (missingCustom) {
      setErrorMessage(
        `Veuillez renseigner le champ obligatoire ajouté par l’administrateur : « ${missingCustom.label} ».`
      );
      return;
    }

    const numericPrice = accessModel.startsWith('Gratuit')
      ? 0
      : Math.max(0, Number(standardPrice) || 0);

    const blocks: StoreItem['blocks'] = ['bloc-1-vvip', 'bloc-2-vip', 'bloc-6-kiosque-other'];

    if (pushToHero && greenSlides.length > 0 && onAddHeroGallerySlides) {
      onAddHeroGallerySlides(greenSlides);
    }

    const coverImg = posterPreviewUrl || bannerPreviewUrl || greenSlides[0]?.src;
    const allGallery = [
      ...(posterPreviewUrl ? [posterPreviewUrl] : []),
      ...(bannerPreviewUrl ? [bannerPreviewUrl] : []),
      ...greenSlides.map((s) => s.src),
    ];

    const formattedSchedule =
      startDate === endDate || !endDate
        ? `${startDate} · ${startTime}${endTime ? `–${endTime}` : ''}`
        : `Du ${startDate} (${startTime}) au ${endDate} (${endTime || 'fin'})`;

    const ticketTiersLabel = accessModel.startsWith('Gratuit')
      ? 'Gratuit sur inscription'
      : accessModel.includes('Multi-catégories')
        ? `Standard ${numericPrice} $ · VIP ${vipPrice || '-'} $ · VVIP ${vvipPrice || '-'} $ (${ticketCurrency})`
        : `Billet unique ${numericPrice} $ (${ticketCurrency})`;

    const customSpecs: Record<string, string> = {};
    eventCustomFields.forEach((f) => {
      const val = (customValues[f.id] ?? '').trim();
      if (val) customSpecs[f.label] = val;
    });

    const newItem: StoreItem = {
      id: `event-custom-${Date.now()}`,
      code: 'E9',
      title: title.trim(),
      subtitle: subtitle.trim() || `${cityDistrict} · ${formattedSchedule}`,
      category,
      subCategory: subCategory.trim() || undefined,
      branch: 'evenement',
      blocks,
      creator: organizer.trim(),
      country,
      priceUsd: numericPrice,
      priceLabel:
        numericPrice === 0
          ? 'Gratuit'
          : `${numericPrice.toFixed(2).replace('.', ',')} $`,
      status: 'Publié',
      summary: shortSummary.trim(),
      description: [
        longDesc.trim(),
        scheduleAgenda.trim() ? `\n\nProgramme :\n${scheduleAgenda.trim()}` : '',
        speakersArtists.trim()
          ? `\n\nIntervenants & Artistes : ${speakersArtists.trim()}`
          : '',
      ]
        .filter(Boolean)
        .join(''),
      platforms: [
        eventFormat,
        ...(cityDistrict.trim() ? [cityDistrict.trim()] : []),
      ],
      formatOrType: `${qrControlMode} · ${ticketTiersLabel}`,
      versionOrYear: formattedSchedule,
      sha256OrIsbn: eventCode.trim() || generateEventCode(),
      commissionRate:
        commissionFormula === '25' ? commissions.vipRate : commissions.standardRate,
      rating: 5.0,
      reviewCount: 0,
      downloadLabel:
        numericPrice === 0
          ? `Réserver Badge QR Gratuit · ${title.trim()}`
          : `Obtenir Billet QR Code · ${title.trim()}`,
      accentTone: '#113B2B',
      coverImageUrl: coverImg,
      galleryImages: allGallery.length > 0 ? Array.from(new Set(allGallery)) : undefined,
      technicalSpecs: {
        'Code Événement': eventCode.trim(),
        'Dates & Horaires': `${formattedSchedule} (${timezone})`,
        ...(doorsOpenTime ? { 'Ouverture des portes': doorsOpenTime } : {}),
        Format: eventFormat,
        ...(venueName ? { 'Lieu / Salle': venueName } : {}),
        ...(venueAddress ? { Adresse: venueAddress } : {}),
        ...(cityDistrict ? { 'Ville & Commune': cityDistrict } : {}),
        ...(totalCapacity ? { 'Capacité totale': `${totalCapacity} places` } : {}),
        Billetterie: ticketTiersLabel,
        'Contrôle d’accès': qrControlMode,
        ...(speakersArtists ? { 'Intervenants / Artistes': speakersArtists } : {}),
        ...(moderatorHost ? { Modérateur: moderatorHost } : {}),
        ...(dressCode ? { 'Tenue / Dress code': dressCode } : {}),
        ...(streamUrl ? { 'Lien Streaming': streamUrl } : {}),
        ...(mapsUrl ? { 'Carte / GPS': mapsUrl } : {}),
        ...(programFile
          ? {
              'Programme PDF': `${programFile} (${programSizeMb || '?'} Mo · SHA-256 ${programSha256.slice(0, 16)}…)`,
            }
          : {}),
        ...(sponsorsPartners ? { 'Sponsors & Partenaires': sponsorsPartners } : {}),
        ...(ticketPhoneWhatsapp ? { 'Contact Billetterie': ticketPhoneWhatsapp } : {}),
        ...(eventEmail ? { 'E-mail Organisateur': eventEmail } : {}),
        'Langues événement': languages.join(', '),
        'Politique annulation': refundPolicy,
        ...customSpecs,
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
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="hover:underline cursor-pointer"
            >
              Boutique
            </button>{' '}
            ›{' '}
            <button
              type="button"
              onClick={() => onNavigate('event-branch')}
              className="hover:underline cursor-pointer"
            >
              Himara Événement
            </button>{' '}
            › Publier
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-[#17231D] dark:text-white mb-2">
            Publier un événement (Himara Événement)
          </h1>
          <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
            Conférences, concerts, festivals, formations, galas, salons et événements en ligne :
            formulaire complet avec billetterie multi-catégories, QR Code, affiches et programme PDF.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('help-center')}
          className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-full bg-[#1C1510] text-[#D4A537] text-xs font-semibold border border-[#D4A537]/50 shrink-0 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Aide rédaction (Wonder)
        </button>
      </div>

      {/* Section Jump Anchors */}
      <div className="flex flex-wrap gap-2 mb-8">
        {EVENT_ANCHORS.map((a) => (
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
        {/* A. Identité */}
        <section
          id="evt-a"
          className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden"
        >
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold flex flex-wrap items-center justify-between gap-2">
            <span>A. Identité de l’événement et accréditation</span>
            <span className="text-[11px] font-bold text-[#D4A537]">
              Code d’accréditation attribué automatiquement
            </span>
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="rounded-xl himara-panel-dark-motion text-white border border-[#D4A537] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <CalendarCheck className="w-5 h-5 text-[#D4A537] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-[#D4A537]">
                    Code officiel Himara Événement · Billetterie vérifiée
                  </div>
                  <div className="font-mono text-sm font-bold text-white mt-0.5">{eventCode}</div>
                  <div className="text-[11px] text-[#DCE3DC]">
                    Identifiant unique utilisé sur vos billets QR Code et certificats d’entrée.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEventCode(generateEventCode())}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Générer un nouveau code
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Titre de l’événement *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex. Forum Okapi Tech Kinshasa 2026"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Sous-titre / Thème</label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Thématique ou slogan de l’édition"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Catégorie *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={inputClass}
                >
                  <option>Conférence &amp; Forum</option>
                  <option>Concert &amp; Festival</option>
                  <option>Formation &amp; Atelier</option>
                  <option>Gala &amp; Cérémonie</option>
                  <option>Salon &amp; Foire</option>
                  <option>Sport &amp; Compétition</option>
                  <option>Théâtre &amp; Cinéma</option>
                  <option>Lancement &amp; Dédicace</option>
                  <option>Événement communautaire</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Sous-catégorie</label>
                <input
                  type="text"
                  value={subCategory}
                  onChange={(e) => setSubCategory(e.target.value)}
                  placeholder="Ex. Musique live, IA, Business"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Organisateur / Promoteur *
                </label>
                <input
                  type="text"
                  value={organizer}
                  onChange={(e) => setOrganizer(e.target.value)}
                  placeholder="Nom de l’entreprise ou association"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Co-organisateur / Agence</label>
                <input
                  type="text"
                  value={coOrganizer}
                  onChange={(e) => setCoOrganizer(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Pays &amp; Éligibilité *</label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className={inputClass}
                >
                  <option value="RD Congo">RD Congo</option>
                  <option value="Tous les pays du monde">
                    Tous les pays du monde (International)
                  </option>
                  {WORLD_COUNTRIES.filter((c) => c.name !== 'RD Congo').map((c) => (
                    <option key={c.code} value={c.name}>
                      {c.name} ({c.region})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Ville &amp; Commune / Quartier *
                </label>
                <input
                  type="text"
                  value={cityDistrict}
                  onChange={(e) => setCityDistrict(e.target.value)}
                  placeholder="Ex. Kinshasa · Gombe / Lubumbashi · Goma / Paris"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Public cible &amp; Âge</label>
                <select
                  value={minAge}
                  onChange={(e) => setMinAge(e.target.value)}
                  className={inputClass}
                >
                  <option>Tout public</option>
                  <option>Professionnels &amp; Entrepreneurs</option>
                  <option>Étudiants &amp; Chercheurs</option>
                  <option>16 ans et plus</option>
                  <option>18 ans et plus (VIP / Soirée)</option>
                </select>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <span className="block text-xs font-bold mb-1.5">
                  Langues nationales parlées (RD Congo)
                </span>
                <div className="flex flex-wrap gap-4 text-xs">
                  {NATIONAL_DRC_LANGUAGES.map((lang) => (
                    <label key={lang} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={languages.includes(lang)}
                        onChange={() => toggleLanguage(lang)}
                        className="accent-[#113B2B]"
                      />
                      <span className="font-semibold text-[#113B2B] dark:text-[#D4A537]">
                        {lang}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-xs font-bold mb-1.5">
                  Langues internationales de l’événement
                </span>
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
                  {INTERNATIONAL_LANGUAGES.map((lang) => (
                    <label key={lang} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={languages.includes(lang)}
                        onChange={() => toggleLanguage(lang)}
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

        {/* B. Dates, horaires & format */}
        <section
          id="evt-b"
          className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden"
        >
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            B. Dates, horaires, fuseau et format
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Format de l’événement *</label>
                <select
                  value={eventFormat}
                  onChange={(e) => setEventFormat(e.target.value)}
                  className={inputClass}
                >
                  <option>Présentiel</option>
                  <option>Hybride (Présentiel + En ligne)</option>
                  <option>100 % En ligne (Webinaire / Live)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Fuseau horaire</label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className={inputClass}
                >
                  <option>WAT (Kinshasa · UTC+1)</option>
                  <option>CAT (Lubumbashi / Goma / Bukavu · UTC+2)</option>
                  <option>UTC / GMT</option>
                  <option>CET (Paris / Bruxelles · UTC+1/+2)</option>
                  <option>EST (New York / Montréal · UTC-5)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Fréquence</label>
                <select
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value)}
                  className={inputClass}
                >
                  <option>Événement unique</option>
                  <option>Édition sur plusieurs jours</option>
                  <option>Événement mensuel</option>
                  <option>Événement annuel</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Date de début *</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Heure de début *</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Date de fin</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Heure de fin</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Ouverture des portes</label>
                <input
                  type="time"
                  value={doorsOpenTime}
                  onChange={(e) => setDoorsOpenTime(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        </section>

        {/* C. Lieu, accès & streaming */}
        <section
          id="evt-c"
          className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden"
        >
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#D4A537]" />
            <span>C. Lieu physique, capacité d’accueil et diffusion en ligne</span>
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Nom du lieu / Salle / Hôtel / Stade *
                </label>
                <input
                  type="text"
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  placeholder="Ex. Palais du Peuple / Pullman / Silikin Village"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Adresse complète</label>
                <input
                  type="text"
                  value={venueAddress}
                  onChange={(e) => setVenueAddress(e.target.value)}
                  placeholder="Avenue, n°, commune, ville"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Capacité totale d’accueil (places)
                </label>
                <input
                  type="number"
                  min={1}
                  value={totalCapacity}
                  onChange={(e) => setTotalCapacity(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Points de repère / Accès</label>
                <input
                  type="text"
                  value={landmarksAccess}
                  onChange={(e) => setLandmarksAccess(e.target.value)}
                  placeholder="Ex. En face de..."
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Lien Google Maps / Coordonnées GPS
                </label>
                <input
                  type="url"
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  placeholder="https://maps.google.com/…"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Accessibilité PMR &amp; Parking
                </label>
                <input
                  type="text"
                  value={accessibilityParking}
                  onChange={(e) => setAccessibilityParking(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">
                Lien de diffusion en ligne / Streaming privé (si hybride ou en ligne)
              </label>
              <input
                type="url"
                value={streamUrl}
                onChange={(e) => setStreamUrl(e.target.value)}
                placeholder="https://zoom.us/… ou https://youtube.com/live/…"
                className={inputClass}
              />
            </div>
          </div>
        </section>

        {/* D. Programme & Intervenants */}
        <section
          id="evt-d"
          className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden"
        >
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            D. Programme détaillé, intervenants et présentation
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold mb-1.5">
                Accroche courte (300 caractères) *
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={shortSummary}
                onChange={(e) => setShortSummary(e.target.value)}
                placeholder="Résumé percutant visible dans les cartes et carrousels..."
                className={textareaClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1.5">
                Description complète de l’événement *
              </label>
              <textarea
                rows={4}
                value={longDesc}
                onChange={(e) => setLongDesc(e.target.value)}
                placeholder="Objectifs, public attendu, expérience proposée, avantages inclus dans chaque billet..."
                className={textareaClass}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Programme heure par heure / Ordre du jour
                </label>
                <textarea
                  rows={3}
                  value={scheduleAgenda}
                  onChange={(e) => setScheduleAgenda(e.target.value)}
                  placeholder="09h00 Accueil · 10h00 Conférence d'ouverture · 12h30 Déjeuner VIP..."
                  className={textareaClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Intervenants, artistes ou conférenciers principaux
                </label>
                <textarea
                  rows={3}
                  value={speakersArtists}
                  onChange={(e) => setSpeakersArtists(e.target.value)}
                  placeholder="Noms, titres et fonctions des invités phares"
                  className={textareaClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Modérateur / Maître de cérémonie
                </label>
                <input
                  type="text"
                  value={moderatorHost}
                  onChange={(e) => setModeratorHost(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Tenue exigée / Dress code</label>
                <input
                  type="text"
                  value={dressCode}
                  onChange={(e) => setDressCode(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Mots-clés SEO</label>
                <input
                  type="text"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  placeholder="concert, conférence, Kinshasa, tech..."
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        </section>

        {/* E. Billetterie & Tarifs */}
        <section
          id="evt-e"
          className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden"
        >
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[#D4A537]" />
            <span>E. Billetterie, catégories de places, commissions et visibilité</span>
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Modèle d’accès *</label>
                <select
                  value={accessModel}
                  onChange={(e) => setAccessModel(e.target.value)}
                  className={inputClass}
                >
                  <option>Multi-catégories (Standard / VIP / VVIP)</option>
                  <option>Payant · Billet unique</option>
                  <option>Gratuit sur inscription</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Prix Standard (USD) *</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={standardPrice}
                  onChange={(e) => setStandardPrice(e.target.value)}
                  disabled={accessModel.startsWith('Gratuit')}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Prix VIP (USD)</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={vipPrice}
                  onChange={(e) => setVipPrice(e.target.value)}
                  disabled={accessModel.startsWith('Gratuit')}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Prix VVIP / Table Prestige (USD)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={vvipPrice}
                  onChange={(e) => setVvipPrice(e.target.value)}
                  disabled={accessModel.startsWith('Gratuit')}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Devise affichée</label>
                <select
                  value={ticketCurrency}
                  onChange={(e) => setTicketCurrency(e.target.value)}
                  className={inputClass}
                >
                  <option>USD ($)</option>
                  <option>CDF (FC)</option>
                  <option>EUR (€)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Quota Standard</label>
                <input
                  type="number"
                  min={0}
                  value={quotaStandard}
                  onChange={(e) => setQuotaStandard(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Quota VIP</label>
                <input
                  type="number"
                  min={0}
                  value={quotaVip}
                  onChange={(e) => setQuotaVip(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Quota VVIP</label>
                <input
                  type="number"
                  min={0}
                  value={quotaVvip}
                  onChange={(e) => setQuotaVvip(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Clôture des ventes</label>
                <input
                  type="date"
                  value={salesCloseDate}
                  onChange={(e) => setSalesCloseDate(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Formule de commission *</label>
                <select
                  value={commissionFormula}
                  onChange={(e) =>
                    setCommissionFormula(e.target.value === '25' ? '25' : '15')
                  }
                  className={inputClass}
                >
                  <option value="15">{commissions.standardRate} % — Formule Standard</option>
                  <option value="25">
                    {commissions.vipRate} % — Formule Accompagnement &amp; VIP
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Numéro Mobile Money versement *
                </label>
                <input
                  type="text"
                  value={payoutPhone}
                  onChange={(e) => setPayoutPhone(e.target.value)}
                  placeholder="+243 ..."
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Code promo / Tarif groupe
                </label>
                <input
                  type="text"
                  value={promoCodeNote}
                  onChange={(e) => setPromoCodeNote(e.target.value)}
                  placeholder="Ex. -20% groupes de 5+"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Visibilité sur la page d’accueil
                </label>
                <select
                  value={visibilityLevel}
                  onChange={(e) => setVisibilityLevel(e.target.value)}
                  className={inputClass}
                >
                  <option>VIP (Vendeurs premium)</option>
                  <option>VVIP (À la une + VIP)</option>
                  <option>Standard (Branche Événement)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">
                Politique d’annulation, échange et transfert de billet
              </label>
              <input
                type="text"
                value={refundPolicy}
                onChange={(e) => setRefundPolicy(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </section>

        {/* F. Images, affiches, vidéo & espace vert */}
        <section
          id="evt-f"
          className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden"
        >
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            F. Affiches, photos, vidéo teaser et espace vert vitrine
          </div>
          <div className="p-5 md:p-6 space-y-5">
            <GreenShowcaseUploader
              slides={greenSlides}
              onChangeSlides={setGreenSlides}
              pushToHeroSpace={pushToHero}
              onTogglePushToHero={setPushToHero}
              title="Ajouter les visuels de l’événement dans l’espace vert (Vitrine & Hero)"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Affiche officielle principale (Verticale / Carrée) *
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setPosterFile(f.name);
                    setPosterPreviewUrl(await readImageAsDataUrl(f));
                  }}
                  className="text-xs block w-full"
                />
                {posterPreviewUrl ? (
                  <img
                    src={posterPreviewUrl}
                    alt="Aperçu affiche"
                    className="mt-2 h-24 rounded-lg object-cover border border-[#D4A537]"
                  />
                ) : (
                  <span className="text-[11px] text-[#5B675F]">
                    {posterFile || 'JPG ou PNG haute définition'}
                  </span>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Bannière panoramique (16:9)
                </label>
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
                  <img
                    src={bannerPreviewUrl}
                    alt="Aperçu bannière"
                    className="mt-2 h-24 rounded-lg object-cover border border-[#D4A537]"
                  />
                ) : (
                  <span className="text-[11px] text-[#5B675F]">
                    {bannerFile || 'JPG ou PNG · 1920 × 1080 px conseillé'}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Photos du lieu / éditions précédentes
                </label>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => setVenuePhotos(`${e.target.files?.length ?? 0} photo(s)`)}
                  className="text-xs block w-full"
                />
                <span className="text-[11px] text-[#5B675F]">
                  {venuePhotos || 'Plusieurs photos JPG / PNG'}
                </span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Portraits des intervenants / artistes
                </label>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => setSpeakerPhotos(`${e.target.files?.length ?? 0} portrait(s)`)}
                  className="text-xs block w-full"
                />
                <span className="text-[11px] text-[#5B675F]">
                  {speakerPhotos || 'JPG ou PNG'}
                </span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Vidéo teaser / spot officiel (MP4)
                </label>
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={(e) => setTeaserVideoFile(e.target.files?.[0]?.name ?? '')}
                  className="text-xs block w-full"
                />
                <span className="text-[11px] text-[#5B675F]">
                  {teaserVideoFile || 'MP4 · 500 Mo max'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Lien vidéo externe (YouTube, TikTok, Facebook, Vimeo)
                </label>
                <input
                  type="url"
                  value={videoExternalUrl}
                  onChange={(e) => setVideoExternalUrl(e.target.value)}
                  placeholder="https://"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Texte alternatif accessibilité (affiches)
                </label>
                <input
                  type="text"
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        </section>

        {/* G. Documents & Contrôle QR */}
        <section
          id="evt-g"
          className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden"
        >
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold flex items-center justify-between">
            <span className="inline-flex items-center gap-2">
              <QrCode className="w-4 h-4 text-[#D4A537]" />
              <span>G. Dossier programme PDF et contrôle d’accès QR Code</span>
            </span>
            <span className="text-[11px] font-mono text-[#D4A537]">SHA-256 automatique</span>
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="rounded-xl border border-dashed border-[#113B2B]/50 dark:border-[#D4A537]/60 himara-panel-soft-motion p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#113B2B] dark:text-[#D4A537]">
                  <FileUp className="w-4 h-4 shrink-0" />
                  <span>Programme officiel ou Dossier de presse (PDF / DOCX)</span>
                </div>
                <span className="text-[11px] font-mono text-[#5B675F] dark:text-[#B4BEB7]">
                  PDF, DOCX · 100 Mo max
                </span>
              </div>
              <input
                type="file"
                accept=".pdf,.docx,.doc"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setProgramFile(f.name);
                  const { sha256, sizeMb } = await computeFileSha256(f);
                  setProgramSizeMb(sizeMb);
                  setProgramSha256(sha256);
                }}
                className="text-xs block w-full cursor-pointer"
              />
              <div className="text-[11px] text-[#113B2B] dark:text-[#D4A537] font-semibold">
                {programFile
                  ? `Prêt : ${programFile} (${programSizeMb} Mo)`
                  : 'Déposez le programme détaillé remis aux participants après achat du billet.'}
              </div>
              {programSha256 && (
                <div className="text-[10px] font-mono text-[#5B675F] dark:text-[#B4BEB7] truncate">
                  SHA-256 : {programSha256}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Protocole de contrôle à l’entrée
                </label>
                <select
                  value={qrControlMode}
                  onChange={(e) => setQrControlMode(e.target.value)}
                  className={inputClass}
                >
                  <option>Billet QR Code Himara chiffré + liste d’émargement</option>
                  <option>Badge nominatif imprimable</option>
                  <option>Lien d’accès streaming privé sécurisé</option>
                  <option>Guichet physique + contrôle SMS</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Plan de salle / placement (PDF ou Image)
                </label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => setSeatingPlanFile(e.target.files?.[0]?.name ?? '')}
                  className="text-xs block w-full"
                />
                <span className="text-[11px] text-[#5B675F]">
                  {seatingPlanFile || 'Optionnel'}
                </span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Autorisation de la salle / autorité locale (PDF)
                </label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => setVenuePermitFile(e.target.files?.[0]?.name ?? '')}
                  className="text-xs block w-full"
                />
                <span className="text-[11px] text-[#5B675F]">
                  {venuePermitFile || 'Optionnel · accélère la validation'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* H. Contacts, sponsors & droits */}
        <section
          id="evt-h"
          className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden"
        >
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            H. Contacts billetterie, sponsors, partenaires et droits
          </div>
          <div className="p-5 md:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Téléphone / WhatsApp billetterie *
                </label>
                <input
                  type="text"
                  value={ticketPhoneWhatsapp}
                  onChange={(e) => setTicketPhoneWhatsapp(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  E-mail officiel de l’événement *
                </label>
                <input
                  type="email"
                  value={eventEmail}
                  onChange={(e) => setEventEmail(e.target.value)}
                  placeholder="contact@evenement.cd"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Site web ou page officielle</label>
                <input
                  type="url"
                  value={officialWebsite}
                  onChange={(e) => setOfficialWebsite(e.target.value)}
                  placeholder="https://"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Sponsors &amp; Partenaires</label>
                <input
                  type="text"
                  value={sponsorsPartners}
                  onChange={(e) => setSponsorsPartners(e.target.value)}
                  placeholder="Noms des sponsors officiels"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Référence d’autorisation / Déclaration
                </label>
                <input
                  type="text"
                  value={permitReference}
                  onChange={(e) => setPermitReference(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Droits d’image et captation
                </label>
                <select
                  value={captureRights}
                  onChange={(e) => setCaptureRights(e.target.value)}
                  className={inputClass}
                >
                  <option>Captation photo &amp; vidéo autorisée par l’organisateur</option>
                  <option>Photos autorisées · Captation vidéo restreinte</option>
                  <option>Événement privé sans captation publique</option>
                </select>
              </div>
            </div>

            {eventCustomFields.length > 0 && (
              <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-3">
                <div className="text-xs font-bold text-[#113B2B] dark:text-[#D4A537] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Champs supplémentaires ajoutés par l’administrateur</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {eventCustomFields.map((field) => (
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
        <section
          id="evt-envoi"
          className="rounded-xl border border-[#D4A537]/50 himara-panel-motion overflow-hidden"
        >
          <div className="bg-[#113B2B] text-white px-5 py-3 text-sm font-bold">
            Validation avant envoi
          </div>
          <div className="p-5 md:p-6 space-y-3">
            {[
              'Les informations (dates, lieu, tarifs, capacité) sont exactes et vérifiées.',
              'Je suis dûment autorisé(e) par l’organisateur à publier cet événement et vendre ses billets.',
              'L’événement respecte la sécurité publique, la loi et le règlement intérieur Himara.',
              OFFICIAL_LEGAL_CHECKBOX_LABEL,
              `Je comprends les commissions de ${commissions.standardRate} % ou ${commissions.vipRate} % et les conditions de reversement.`,
              "J'accepte que l'administrateur et les systèmes de contrôle Himara puissent sanctionner ou suspendre la billetterie en cas d'annulation ou de non-conformité.",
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
                    (x) => x.slug === 'contrat-partenariat-evenement'
                  );
                  if (p) void downloadLegalPagePdf(p);
                }}
                className="px-3 py-1 rounded-full border border-[#113B2B]/40 dark:border-[#D4A537]/60 text-[11px] font-semibold cursor-pointer"
              >
                Contrat Himara Événement (PDF)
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
                Publier l’événement
              </button>
              <button
                type="button"
                onClick={() =>
                  onNavigate('legal', { legalSlug: 'contrat-partenariat-evenement' })
                }
                className="text-xs text-[#113B2B] dark:text-[#D4A537] underline ml-auto cursor-pointer"
              >
                Lire le contrat Himara Événement
              </button>
            </div>
          </div>
        </section>
      </form>

      {showPreview && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-xl himara-panel-motion border border-[#D4A537] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#D4A537]">APERÇU HIMARA ÉVÉNEMENT</span>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <h2 className="font-display text-2xl font-bold">
              {title || 'Nouvel événement Himara'}
            </h2>
            <p className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">
              {category} · {organizer || 'Organisateur'} · {startDate} à {startTime} ·{' '}
              {accessModel.startsWith('Gratuit') ? 'Gratuit' : `${standardPrice} $`}
            </p>
            <p className="text-xs text-[#113B2B] dark:text-[#D4A537] font-medium">
              {venueName ? `${venueName} (${cityDistrict})` : cityDistrict} · {eventFormat}
            </p>
            <p className="text-sm">{shortSummary || 'Aucune accroche saisie.'}</p>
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
