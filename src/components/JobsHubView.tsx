import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { User } from 'firebase/auth';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Film,
  Globe,
  ImagePlus,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  CarouselBlockConfig,
  DesignConfig,
  JobApplication,
  JobMediaAsset,
  JobOffer,
  PageRoute,
  PartnerAcknowledgmentRecord,
} from '../types/himara';
import {
  INTERNATIONAL_LANGUAGES,
  NATIONAL_DRC_LANGUAGES,
  WORLD_COUNTRIES,
} from '../data/globalLanguagesAndCountries';
import { OFFICIAL_LEGAL_CHECKBOX_LABEL } from '../data/himaraLegalCharter';
import {
  buildUniformBranchCarouselItems,
  getBranchCarouselSpecs,
} from '../utils/carouselHelpers';
import { downloadPartnerAcknowledgmentPdf } from '../utils/himaraPdfGenerator';
import { readImageAsDataUrl, sanitizeExternalUrl } from '../utils/himaraHelpers';
import { ResilientImage } from './ResilientImage';
import { LegalSignatureClauseBox } from './LegalSignatureClauseBox';
import {
  TableauActionsBar,
  type EmotionKey,
  type TableauReactionsMap,
  type UserEmotionsMap,
} from './TableauActionsBar';

export type JobsSubTab = 'browse' | 'publish' | 'apply';

interface JobsHubViewProps {
  jobOffers: JobOffer[];
  jobApplications: JobApplication[];
  carouselBlocks?: CarouselBlockConfig[];
  design?: DesignConfig;
  initialTab?: JobsSubTab;
  initialSelectedOfferId?: string;
  reactionsMap?: TableauReactionsMap;
  userEmotionsMap?: UserEmotionsMap;
  onToggleEmotion?: (targetId: string, emotion: EmotionKey) => void;
  firebaseUser?: User | null;
  firebaseAuthReady?: boolean;
  onFirebaseGoogleSignIn?: () => Promise<User>;
  onFirebaseSignOut?: () => Promise<void>;
  onCreateJobOffer: (offer: JobOffer) => void;
  onSubmitJobApplication: (application: JobApplication) => void;
  onNavigate: (route: PageRoute, opts?: { legalSlug?: string }) => void;
}

const JOB_SECTORS = [
  'Technologie & Digital',
  'Commerce & Vente',
  'Finance, Banque & Comptabilité',
  'Édition, Médias & Culture',
  'BTP, Architecture & Ingénierie',
  'Santé & Pharmacie',
  'Éducation & Formation',
  'Transport, Logistique & Import-Export',
  'Agriculture & Agro-industrie',
  'Hôtellerie, Tourisme & Restauration',
  'Administration, Droit & RH',
  'ONG & Coopération internationale',
  'Artisanat & Industrie',
  'Autre secteur',
];

const COMPANY_SIZES = [
  'Indépendant / Auto-entrepreneur',
  'Startup (1–10 employés)',
  'PME (11–50 employés)',
  'Entreprise moyenne (51–250 employés)',
  'Grande entreprise (250+ employés)',
  'Institution / ONG',
];

const CONTRACT_TYPES: JobOffer['contractType'][] = [
  'CDI',
  'CDD',
  'Stage',
  'Freelance / Mission',
  'Temps partiel',
  'Apprentissage',
  'Bénévolat / ONG',
];

const WORK_MODES: JobOffer['workMode'][] = ['Présentiel', 'Hybride', 'Télétravail 100%'];

const EXPERIENCE_LEVELS = [
  'Débutant (0–1 an)',
  'Junior (1–3 ans)',
  'Confirmé (3–5 ans)',
  'Senior (5–10 ans)',
  'Direction / Expert (10+ ans)',
];

const EDUCATION_LEVELS = [
  'Sans diplôme exigé',
  'Diplôme d’État / Baccalauréat',
  'Brevet professionnel / Technique',
  'Graduat / Licence (Bac+3)',
  'Master / Ingénieur (Bac+5)',
  'Doctorat / PhD',
];

const BENEFIT_OPTIONS = [
  'Assurance santé',
  'Frais de transport',
  'Logement / Indemnité',
  'Primes de performance',
  'Téléphone & Internet offerts',
  'Formation continue',
  'Restauration / Ticket repas',
  'Congés payés bonifiés',
];

const REQUIRED_DOC_OPTIONS = [
  'CV détaillé',
  'Lettre de motivation',
  'Copie des diplômes',
  'Pièce d’identité / Passeport',
  'Portfolio / Réalisations',
  'Attestations de service',
  'Extrait de casier judiciaire',
];

const ALL_LANGUAGE_OPTIONS = Array.from(
  new Set([...NATIONAL_DRC_LANGUAGES, ...INTERNATIONAL_LANGUAGES])
);

const JOB_DRAFT_STORAGE_KEY = 'himara_job_offer_draft_v1';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

function readSmallFileAsDataUrl(file: File, maxBytes = 2_500_000): Promise<string | undefined> {
  if (file.size > maxBytes) {
    return Promise.resolve(URL.createObjectURL(file));
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve(URL.createObjectURL(file));
    reader.readAsDataURL(file);
  });
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function JobsHubView({
  jobOffers,
  jobApplications,
  carouselBlocks,
  design,
  initialTab = 'browse',
  initialSelectedOfferId,
  reactionsMap = {},
  userEmotionsMap = {},
  onToggleEmotion,
  firebaseUser,
  firebaseAuthReady,
  onFirebaseGoogleSignIn,
  onFirebaseSignOut,
  onCreateJobOffer,
  onSubmitJobApplication,
  onNavigate,
}: JobsHubViewProps) {
  const [activeTab, setActiveTab] = useState<JobsSubTab>(initialTab);
  const [selectedOfferId, setSelectedOfferId] = useState<string>(
    initialSelectedOfferId || jobOffers[0]?.id || ''
  );
  const [blockPages, setBlockPages] = useState<Record<string, number>>({});
  const [hoveredBlock, setHoveredBlock] = useState<string | null>(null);

  useEffect(() => {
    if (!initialSelectedOfferId) return;
    setActiveTab('browse');
    setSelectedOfferId(initialSelectedOfferId);
    window.setTimeout(() => {
      document.getElementById('job-detail-panel')?.scrollIntoView({ behavior: 'smooth' });
    }, 120);
  }, [initialSelectedOfferId]);

  const primaryColor = design?.primaryHex || '#113B2B';
  const accentColor = design?.accentHex || '#D4A537';
  const cardRadius = design?.cornerStyle === 'sharp' ? 'rounded-md' : 'rounded-xl';
  const animateSmooth = design?.smoothAnimations !== false;

  // Quick local guest connection (easy access even without Google popup)
  const [quickAccountName, setQuickAccountName] = useState('');
  const [quickAccountEmail, setQuickAccountEmail] = useState('');
  const [quickConnectedUser, setQuickConnectedUser] = useState<{
    name: string;
    email: string;
  } | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState('');

  // Filters on Browse tab
  const [searchTerm, setSearchTerm] = useState('');
  const [filterContract, setFilterContract] = useState('Tous');
  const [filterMode, setFilterMode] = useState('Tous');
  const [filterCountry, setFilterCountry] = useState('Tous');

  // --- PUBLISH OFFER FORM STATE ---
  const [pubCompanyName, setPubCompanyName] = useState('');
  const [pubCompanySector, setPubCompanySector] = useState(JOB_SECTORS[0]);
  const [pubCompanySize, setPubCompanySize] = useState(COMPANY_SIZES[2]);
  const [pubCompanyEmail, setPubCompanyEmail] = useState('');
  const [pubCompanyPhone, setPubCompanyPhone] = useState('+243 ');
  const [pubSourceWebsiteUrl, setPubSourceWebsiteUrl] = useState('');
  const [pubRecruiterName, setPubRecruiterName] = useState('');
  const [pubRecruiterRole, setPubRecruiterRole] = useState('Responsable Recrutement / RH');
  const [pubCountry, setPubCountry] = useState('RD Congo');
  const [pubCity, setPubCity] = useState('Kinshasa');
  const [pubWorkAddress, setPubWorkAddress] = useState('');

  const [pubTitle, setPubTitle] = useState('');
  const [pubRefCode, setPubRefCode] = useState(
    () => `JOB-HIM-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`
  );
  const [pubContractType, setPubContractType] = useState<JobOffer['contractType']>('CDI');
  const [pubDepartment, setPubDepartment] = useState('');
  const [pubWorkMode, setPubWorkMode] = useState<JobOffer['workMode']>('Présentiel');
  const [pubExperience, setPubExperience] = useState(EXPERIENCE_LEVELS[1]);
  const [pubEducation, setPubEducation] = useState(EDUCATION_LEVELS[3]);
  const [pubPositionsCount, setPubPositionsCount] = useState('1');
  const [pubSalaryMin, setPubSalaryMin] = useState('');
  const [pubSalaryMax, setPubSalaryMax] = useState('');
  const [pubSalaryCurrency, setPubSalaryCurrency] =
    useState<JobOffer['salaryCurrency']>('USD ($)');
  const [pubSalaryPeriod, setPubSalaryPeriod] =
    useState<JobOffer['salaryPeriod']>('Par mois');
  const [pubSalaryNegotiable, setPubSalaryNegotiable] = useState(true);
  const [pubBenefits, setPubBenefits] = useState<string[]>([
    'Assurance santé',
    'Primes de performance',
  ]);
  const [pubDeadline, setPubDeadline] = useState('');
  const [pubAdVisibility, setPubAdVisibility] =
    useState<JobOffer['adVisibility']>('Publicité mise en avant');

  const [pubSummary, setPubSummary] = useState('');
  const [pubDescription, setPubDescription] = useState('');
  const [pubResponsibilities, setPubResponsibilities] = useState('');
  const [pubRequirements, setPubRequirements] = useState('');
  const [pubLanguages, setPubLanguages] = useState<string[]>(['Français']);
  const [pubRequiredDocs, setPubRequiredDocs] = useState<string[]>([
    'CV détaillé',
    'Lettre de motivation',
  ]);

  const [pubCompanyLogoUrl, setPubCompanyLogoUrl] = useState('');
  const [pubPosterImages, setPubPosterImages] = useState<JobMediaAsset[]>([]);
  const [pubExternalPosterUrl, setPubExternalPosterUrl] = useState('');
  const [pubVideoMedia, setPubVideoMedia] = useState<JobMediaAsset | undefined>(undefined);
  const [pubVideoExternalUrl, setPubVideoExternalUrl] = useState('');
  const [pubCertified, setPubCertified] = useState(false);
  const [pubFeedback, setPubFeedback] = useState('');
  const [pubError, setPubError] = useState('');

  // --- APPLY FORM STATE ---
  const [applyTargetOfferId, setApplyTargetOfferId] = useState<string>(
    jobOffers[0]?.id ?? 'spontaneous'
  );
  const [appFullName, setAppFullName] = useState('');
  const [appBirthDate, setAppBirthDate] = useState('');
  const [appNationality, setAppNationality] = useState('Congolaise (RDC)');
  const [appGender, setAppGender] = useState('Préfère ne pas préciser');
  const [appEmail, setAppEmail] = useState('');
  const [appPhone, setAppPhone] = useState('+243 ');
  const [appWhatsapp, setAppWhatsapp] = useState('+243 ');
  const [appCountry, setAppCountry] = useState('RD Congo');
  const [appCity, setAppCity] = useState('Kinshasa');
  const [appAddress, setAppAddress] = useState('');
  const [appPhotoDataUrl, setAppPhotoDataUrl] = useState('');

  const [appCurrentTitle, setAppCurrentTitle] = useState('');
  const [appExperienceYears, setAppExperienceYears] = useState('2 ans');
  const [appHighestDegree, setAppHighestDegree] = useState(EDUCATION_LEVELS[3]);
  const [appSchoolName, setAppSchoolName] = useState('');
  const [appSpecialization, setAppSpecialization] = useState('');
  const [appSkills, setAppSkills] = useState('');
  const [appLanguages, setAppLanguages] = useState<string[]>(['Français']);
  const [appLastEmployer, setAppLastEmployer] = useState('');
  const [appAchievements, setAppAchievements] = useState('');

  const [appDesiredContract, setAppDesiredContract] = useState('CDI');
  const [appDesiredMode, setAppDesiredMode] = useState('Présentiel ou Hybride');
  const [appAvailability, setAppAvailability] = useState('Immédiate');
  const [appExpectedSalary, setAppExpectedSalary] = useState('');
  const [appExpectedCurrency, setAppExpectedCurrency] =
    useState<JobApplication['expectedCurrency']>('USD ($)');
  const [appMobility, setAppMobility] = useState('Mobile sur place · Sans restriction');

  const [appCvFile, setAppCvFile] = useState<JobMediaAsset | undefined>(undefined);
  const [appExtraDocs, setAppExtraDocs] = useState<JobMediaAsset[]>([]);
  const [appPitchVideo, setAppPitchVideo] = useState<JobMediaAsset | undefined>(undefined);
  const [appPitchVideoUrl, setAppPitchVideoUrl] = useState('');
  const [appPortfolioUrl, setAppPortfolioUrl] = useState('');
  const [appReferenceEmail, setAppReferenceEmail] = useState('');
  const [appCoverLetter, setAppCoverLetter] = useState('');
  const [appConsent, setAppConsent] = useState(false);
  const [appError, setAppError] = useState('');
  const [lastSubmittedApplication, setLastSubmittedApplication] = useState<JobApplication | null>(
    null
  );
  const [lastPublishedPartnerAck, setLastPublishedPartnerAck] =
    useState<PartnerAcknowledgmentRecord | null>(null);
  const [ackPdfBusy, setAckPdfBusy] = useState(false);

  // Sync Firebase or quick user info into forms automatically when connected
  const activeIdentity = useMemo(() => {
    if (firebaseUser) {
      return {
        name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Utilisateur Google',
        email: firebaseUser.email || '',
        uid: firebaseUser.uid,
        source: 'Google Firebase',
      };
    }
    if (quickConnectedUser) {
      return {
        name: quickConnectedUser.name,
        email: quickConnectedUser.email,
        uid: `quick-${quickConnectedUser.email}`,
        source: 'Connexion rapide',
      };
    }
    return null;
  }, [firebaseUser, quickConnectedUser]);

  useEffect(() => {
    if (!activeIdentity) return;
    setPubRecruiterName((prev) => prev || activeIdentity.name);
    setPubCompanyEmail((prev) => prev || activeIdentity.email);
    setAppFullName((prev) => prev || activeIdentity.name);
    setAppEmail((prev) => prev || activeIdentity.email);
  }, [activeIdentity]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(JOB_DRAFT_STORAGE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.pubTitle) setPubTitle(d.pubTitle);
      if (d.pubCompanyName) setPubCompanyName(d.pubCompanyName);
      if (d.pubCompanyEmail) setPubCompanyEmail(d.pubCompanyEmail);
      if (d.pubSourceWebsiteUrl) setPubSourceWebsiteUrl(d.pubSourceWebsiteUrl);
      if (d.pubDescription) setPubDescription(d.pubDescription);
    } catch {
      // ignore invalid draft
    }
  }, []);

  const selectedOffer =
    jobOffers.find((o) => o.id === selectedOfferId) ?? jobOffers[0] ?? null;

  const isFiltering =
    searchTerm.trim().length > 0 ||
    filterContract !== 'Tous' ||
    filterMode !== 'Tous' ||
    filterCountry !== 'Tous';

  const filteredOffers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return jobOffers.filter((offer) => {
      if (offer.status && offer.status !== 'Publiée' && offer.status !== 'Publié') return false;
      if (filterContract !== 'Tous' && offer.contractType !== filterContract) return false;
      if (filterMode !== 'Tous' && offer.workMode !== filterMode) return false;
      if (filterCountry !== 'Tous' && offer.country !== filterCountry) return false;
      if (!q) return true;
      return (
        offer.title.toLowerCase().includes(q) ||
        offer.companyName.toLowerCase().includes(q) ||
        offer.companySector.toLowerCase().includes(q) ||
        offer.city.toLowerCase().includes(q) ||
        offer.country.toLowerCase().includes(q) ||
        offer.summary.toLowerCase().includes(q) ||
        offer.referenceCode.toLowerCase().includes(q)
      );
    });
  }, [jobOffers, searchTerm, filterContract, filterMode, filterCountry]);

  const jobCarouselSpecs = useMemo(
    () => getBranchCarouselSpecs('emplois', 'Himara Emplois', carouselBlocks),
    [carouselBlocks]
  );

  const mapJobBlockTags = (offer: JobOffer): string[] => {
    const tags: string[] = [];
    if (offer.adVisibility.includes('VVIP')) tags.push('bloc-1-vvip');
    if (offer.adVisibility.includes('avant') || offer.adVisibility.includes('VVIP')) {
      tags.push('bloc-2-vip');
    }
    if (offer.contractType === 'CDI') tags.push('bloc-3-app-pop');
    if (offer.contractType === 'CDD' || offer.contractType === 'Freelance / Mission') {
      tags.push('bloc-4-app-new');
    }
    if (offer.contractType === 'Stage' || offer.contractType === 'Apprentissage') {
      tags.push('bloc-5-kiosque-books');
    }
    if (offer.workMode !== 'Présentiel' || offer.country !== 'RD Congo') {
      tags.push('bloc-6-kiosque-other');
    }
    return tags.length > 0 ? tags : ['bloc-1-vvip'];
  };

  const getJobBlockOffers = (bIdx: number, blockId: string) =>
    buildUniformBranchCarouselItems(
      bIdx,
      blockId,
      jobOffers,
      mapJobBlockTags,
      (offer) => !offer.id.startsWith('job-himara-') && !offer.id.startsWith('job-kongotech-') && !offer.id.startsWith('job-editions-') && !offer.id.startsWith('job-finances-') && !offer.id.startsWith('job-cybersecurite-') && !offer.id.startsWith('job-logistique-') && !offer.id.startsWith('job-support-') && !offer.id.startsWith('job-design-')
    );

  useEffect(() => {
    if (!animateSmooth || activeTab !== 'browse' || isFiltering || jobOffers.length === 0) return;
    const timers: number[] = [];

    jobCarouselSpecs.forEach((spec, bIdx) => {
      const blockItems = getJobBlockOffers(bIdx, spec.id);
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
  }, [animateSmooth, activeTab, isFiltering, jobOffers, jobCarouselSpecs, hoveredBlock]);

  const handleToggleBlockPage = (blockId: string, nextPage: number) => {
    setBlockPages((prev) => ({ ...prev, [blockId]: nextPage }));
  };

  const handleSelectOfferAndScroll = (offerId: string) => {
    setSelectedOfferId(offerId);
    window.setTimeout(() => {
      document.getElementById('job-detail-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleEasyGoogleLogin = async () => {
    if (!onFirebaseGoogleSignIn) return;
    setAuthBusy(true);
    setAuthMessage('');
    try {
      const user = await onFirebaseGoogleSignIn();
      setAuthMessage(
        `Connecté avec succès (${user.displayName || user.email}). Vos formulaires sont pré-remplis.`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Connexion Google impossible sur ce domaine. Utilisez la connexion rapide ci-dessous.';
      setAuthMessage(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleQuickGuestConnect = (e: FormEvent) => {
    e.preventDefault();
    if (!quickAccountName.trim() || !quickAccountEmail.trim()) {
      setAuthMessage('Indiquez votre nom et votre adresse e-mail pour vous connecter rapidement.');
      return;
    }
    setQuickConnectedUser({
      name: quickAccountName.trim(),
      email: quickAccountEmail.trim(),
    });
    setAuthMessage(`Session rapide activée pour ${quickAccountName.trim()}.`);
  };

  const toggleItemInList = (
    list: string[],
    setter: (next: string[]) => void,
    value: string
  ) => {
    if (list.includes(value)) {
      setter(list.filter((v) => v !== value));
    } else {
      setter([...list, value]);
    }
  };

  const handleUploadPosters = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const uploaded: JobMediaAsset[] = [];
    for (const file of Array.from(files).slice(0, 6)) {
      try {
        const dataUrl = await readImageAsDataUrl(file);
        uploaded.push({
          name: file.name,
          dataUrl,
          mimeType: file.type,
          sizeLabel: formatFileSize(file.size),
        });
      } catch {
        // skip unreadable file
      }
    }
    if (uploaded.length > 0) {
      setPubPosterImages((prev) => [...prev, ...uploaded]);
    }
  };

  const handleUploadCompanyLogo = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setPubCompanyLogoUrl(dataUrl);
    } catch {
      // ignore
    }
  };

  const handleUploadOfferVideo = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const previewUrl = await readSmallFileAsDataUrl(file, 2_000_000);
    setPubVideoMedia({
      name: file.name,
      dataUrl: previewUrl,
      mimeType: file.type || 'video/mp4',
      sizeLabel: formatFileSize(file.size),
    });
  };

  const handleUploadCandidatePhoto = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setAppPhotoDataUrl(dataUrl);
    } catch {
      // ignore
    }
  };

  const handleUploadCv = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const dataUrl = await readSmallFileAsDataUrl(file, 1_500_000);
    setAppCvFile({
      name: file.name,
      dataUrl,
      mimeType: file.type,
      sizeLabel: formatFileSize(file.size),
    });
  };

  const handleUploadExtraDocs = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list: JobMediaAsset[] = [];
    for (const file of Array.from(files).slice(0, 5)) {
      const dataUrl = await readSmallFileAsDataUrl(file, 1_000_000);
      list.push({
        name: file.name,
        dataUrl,
        mimeType: file.type,
        sizeLabel: formatFileSize(file.size),
      });
    }
    setAppExtraDocs((prev) => [...prev, ...list]);
  };

  const handleUploadPitchVideo = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const dataUrl = await readSmallFileAsDataUrl(file, 2_000_000);
    setAppPitchVideo({
      name: file.name,
      dataUrl,
      mimeType: file.type || 'video/mp4',
      sizeLabel: formatFileSize(file.size),
    });
  };

  const saveOfferDraft = () => {
    try {
      localStorage.setItem(
        JOB_DRAFT_STORAGE_KEY,
        JSON.stringify({
          pubTitle,
          pubCompanyName,
          pubCompanyEmail,
          pubSourceWebsiteUrl,
          pubDescription,
        })
      );
      setPubFeedback('Brouillon enregistré sur cet appareil.');
    } catch {
      setPubFeedback('Impossible d’enregistrer le brouillon localement.');
    }
  };

  const handlePublishOfferSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPubError('');
    setPubFeedback('');

    if (!pubCompanyName.trim()) {
      setPubError('Veuillez indiquer le nom de la société ou de l’entreprise.');
      return;
    }
    if (!pubCompanyEmail.trim() || !pubCompanyEmail.includes('@')) {
      setPubError('Veuillez saisir une adresse e-mail valide pour la société ou l’entreprise.');
      return;
    }
    if (!pubTitle.trim()) {
      setPubError('Veuillez saisir l’intitulé du poste à pourvoir.');
      return;
    }
    if (!pubSummary.trim() || !pubDescription.trim()) {
      setPubError('Veuillez compléter le résumé et la description détaillée de l’offre.');
      return;
    }
    if (!pubCertified) {
      setPubError(
        `Veuillez cocher la case « ${OFFICIAL_LEGAL_CHECKBOX_LABEL} » avant toute publication sur Himara Emplois.`
      );
      return;
    }

    const combinedPosters = [...pubPosterImages];
    if (pubExternalPosterUrl.trim()) {
      combinedPosters.push({
        name: 'Affiche externe (lien)',
        dataUrl: normalizeUrl(pubExternalPosterUrl),
        externalUrl: normalizeUrl(pubExternalPosterUrl),
      });
    }

    const finalVideo: JobMediaAsset | undefined =
      pubVideoMedia ||
      (pubVideoExternalUrl.trim()
        ? {
            name: 'Vidéo de présentation de l’offre',
            externalUrl: normalizeUrl(pubVideoExternalUrl),
          }
        : undefined);

    const newOffer: JobOffer = {
      id: `job-${Date.now()}`,
      referenceCode: pubRefCode.trim() || `JOB-${Date.now().toString().slice(-6)}`,
      title: pubTitle.trim(),
      companyName: pubCompanyName.trim(),
      companySector: pubCompanySector,
      companySize: pubCompanySize,
      companyEmail: pubCompanyEmail.trim(),
      companyPhone: pubCompanyPhone.trim(),
      sourceWebsiteUrl: normalizeUrl(pubSourceWebsiteUrl),
      recruiterName: pubRecruiterName.trim() || pubCompanyName.trim(),
      recruiterRole: pubRecruiterRole.trim() || 'Recrutement',
      country: pubCountry,
      city: pubCity.trim() || 'Kinshasa',
      workAddress: pubWorkAddress.trim(),
      contractType: pubContractType,
      department: pubDepartment.trim() || pubCompanySector,
      workMode: pubWorkMode,
      experienceLevel: pubExperience,
      educationLevel: pubEducation,
      positionsCount: Math.max(1, Number(pubPositionsCount) || 1),
      salaryMin: pubSalaryMin.trim(),
      salaryMax: pubSalaryMax.trim(),
      salaryCurrency: pubSalaryCurrency,
      salaryPeriod: pubSalaryPeriod,
      salaryNegotiable: pubSalaryNegotiable,
      benefits: pubBenefits,
      publishedAt: new Date().toLocaleDateString('fr-FR'),
      deadlineAt: pubDeadline || 'Ouverte jusqu’au recrutement',
      adVisibility: pubAdVisibility,
      summary: pubSummary.trim(),
      description: pubDescription.trim(),
      responsibilities: pubResponsibilities.trim(),
      requirements: pubRequirements.trim(),
      languages: pubLanguages.length > 0 ? pubLanguages : ['Français'],
      requiredDocuments: pubRequiredDocs,
      companyLogoUrl: pubCompanyLogoUrl || undefined,
      posterImages: combinedPosters,
      externalPosterUrl: pubExternalPosterUrl.trim()
        ? normalizeUrl(pubExternalPosterUrl)
        : undefined,
      videoMedia: finalVideo,
      createdByUid: activeIdentity?.uid,
      createdByEmail: activeIdentity?.email || pubCompanyEmail.trim(),
      status: 'Publiée',
    };

    onCreateJobOffer(newOffer);
    localStorage.removeItem(JOB_DRAFT_STORAGE_KEY);
    setSelectedOfferId(newOffer.id);
    setLastPublishedPartnerAck({
      referenceCode: `ACC-EMP-${newOffer.referenceCode}`,
      dateTime: new Date().toLocaleString('fr-FR'),
      partnerName: `${newOffer.companyName} (${newOffer.recruiterName})`,
      branchName: 'Himara Emplois',
      operationType: 'Publication d’offre d’emploi & publicité partenaire',
      itemTitle: newOffer.title,
      identifierOrIsbn: newOffer.referenceCode,
      commissionFormula: newOffer.adVisibility,
      status: 'Offre publiée et conforme au Contrat Partenariat Himara Emplois',
      summaryNote: `Aucun frais illégal ne peut être exigé aux candidats (Art. 3 du Contrat Himara Emplois et Code du Travail). Dossier sous contrôle de conformité Himara Group.`,
    });
    setActiveTab('browse');
    setPubFeedback('Offre et publicité publiées avec succès.');
    // Reset core fields for next entry
    setPubTitle('');
    setPubSummary('');
    setPubDescription('');
    setPubResponsibilities('');
    setPubRequirements('');
    setPubPosterImages([]);
    setPubExternalPosterUrl('');
    setPubVideoMedia(undefined);
    setPubVideoExternalUrl('');
    setPubCertified(false);
  };

  const handleOpenApplyForOffer = (offer: JobOffer) => {
    setApplyTargetOfferId(offer.id);
    setLastSubmittedApplication(null);
    setActiveTab('apply');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplySubmit = (e: FormEvent) => {
    e.preventDefault();
    setAppError('');

    if (!appFullName.trim()) {
      setAppError('Veuillez saisir votre nom complet.');
      return;
    }
    if (!appEmail.trim() || !appEmail.includes('@')) {
      setAppError('Veuillez saisir une adresse e-mail valide.');
      return;
    }
    if (!appPhone.trim()) {
      setAppError('Veuillez indiquer votre numéro de téléphone / WhatsApp.');
      return;
    }
    if (!appCoverLetter.trim()) {
      setAppCoverLetter('Je souhaite proposer ma candidature pour ce poste.');
    }
    if (!appConsent) {
      setAppError(
        `Veuillez cocher la case « ${OFFICIAL_LEGAL_CHECKBOX_LABEL} » avant l’envoi de votre candidature.`
      );
      return;
    }

    const targetOffer = jobOffers.find((o) => o.id === applyTargetOfferId);
    const application: JobApplication = {
      id: `app-${Date.now()}`,
      dossierNumber: `CAND-${Math.floor(100000 + Math.random() * 900000)}`,
      jobOfferId: targetOffer ? targetOffer.id : 'spontaneous',
      jobTitle: targetOffer ? targetOffer.title : 'Candidature spontanée · Himara Emplois',
      companyName: targetOffer ? targetOffer.companyName : 'Réseau Entreprises Himara Boutique',
      companyEmail: targetOffer ? targetOffer.companyEmail : 'himaragroup01@gmail.com',
      fullName: appFullName.trim(),
      birthDate: appBirthDate,
      nationality: appNationality.trim(),
      gender: appGender,
      email: appEmail.trim(),
      phone: appPhone.trim(),
      whatsapp: appWhatsapp.trim() || appPhone.trim(),
      country: appCountry,
      city: appCity.trim(),
      address: appAddress.trim(),
      photoDataUrl: appPhotoDataUrl || undefined,
      currentTitle: appCurrentTitle.trim() || 'Candidat disponible',
      experienceYears: appExperienceYears,
      highestDegree: appHighestDegree,
      schoolName: appSchoolName.trim(),
      specialization: appSpecialization.trim(),
      skills: appSkills.trim(),
      languagesSpoken: appLanguages,
      lastEmployer: appLastEmployer.trim(),
      achievements: appAchievements.trim(),
      desiredContractType: appDesiredContract,
      desiredWorkMode: appDesiredMode,
      availability: appAvailability,
      expectedSalary: appExpectedSalary.trim(),
      expectedCurrency: appExpectedCurrency,
      mobilityAndLicense: appMobility,
      cvFile: appCvFile,
      extraDocuments: appExtraDocs,
      pitchVideo:
        appPitchVideo ||
        (appPitchVideoUrl.trim()
          ? { name: 'Lien vidéo candidat', externalUrl: normalizeUrl(appPitchVideoUrl) }
          : undefined),
      portfolioOrSourceUrl: normalizeUrl(appPortfolioUrl),
      referenceEmail: appReferenceEmail.trim(),
      coverLetter: appCoverLetter.trim(),
      submittedAt: `${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString(
        'fr-FR',
        { hour: '2-digit', minute: '2-digit' }
      )}`,
      applicantUid: activeIdentity?.uid,
    };

    onSubmitJobApplication(application);
    setLastSubmittedApplication(application);
  };

  const targetOfferForApply = jobOffers.find((o) => o.id === applyTargetOfferId) ?? null;

  const inputClass =
    'w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-white dark:bg-[#101C17] text-sm text-[#17231D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A537]';
  const labelClass = 'block text-xs font-semibold text-[#17231D] dark:text-[#E7E5DA] mb-1.5';

  return (
    <div className="max-w-[1360px] mx-auto px-4 md:px-8 py-8 pb-20 space-y-6">
      {/* Breadcrumb & Header */}
      <div className="rounded-xl bg-[#113B2B] text-white border border-[#D4A537]/50 p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-[#D4A537]">
            Himara Boutique · Rubrique Emplois &amp; Recrutement
          </div>
          <h1 className="font-display text-2xl md:text-4xl font-bold leading-tight text-balance">
            Offres d&apos;emploi, publicité des recruteurs &amp; candidatures
          </h1>
          <p className="text-sm text-[#DCE3DC] leading-relaxed">
            Consultez les opportunités vérifiées, diffusez vos offres avec affiches, vidéo, site
            source et e-mail entreprise, ou postulez en quelques minutes.
          </p>
        </div>

        {/* Easy connection box directly inside Emplois */}
        <div className="rounded-xl bg-black/25 border border-[#D4A537]/40 p-4 w-full lg:w-[390px] shrink-0 space-y-3">
          {activeIdentity ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#D4A537]">
                    Connecté ({activeIdentity.source})
                  </div>
                  <div className="text-sm font-bold text-white truncate">{activeIdentity.name}</div>
                  <div className="text-xs text-[#DCE3DC] truncate">{activeIdentity.email}</div>
                </div>
                <UserCheck className="w-5 h-5 text-[#D4A537] shrink-0" />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (firebaseUser && onFirebaseSignOut) {
                      void onFirebaseSignOut();
                    }
                    setQuickConnectedUser(null);
                    setAuthMessage('Vous êtes déconnecté.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/25 text-xs font-medium text-white hover:bg-white/10 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Se déconnecter
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[#D4A537]">
                Connexion facile (pré-remplit vos formulaires)
              </div>
              <button
                type="button"
                disabled={authBusy || firebaseAuthReady === false}
                onClick={handleEasyGoogleLogin}
                className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
                {authBusy ? 'Connexion en cours…' : 'Se connecter facilement avec Google'}
              </button>
              <form onSubmit={handleQuickGuestConnect} className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={quickAccountName}
                  onChange={(e) => setQuickAccountName(e.target.value)}
                  placeholder="Votre nom"
                  className="px-2.5 py-1.5 rounded-md bg-white/95 text-[#17231D] text-xs focus:outline-none"
                />
                <div className="flex gap-1.5">
                  <input
                    type="email"
                    value={quickAccountEmail}
                    onChange={(e) => setQuickAccountEmail(e.target.value)}
                    placeholder="E-mail"
                    className="min-w-0 flex-1 px-2.5 py-1.5 rounded-md bg-white/95 text-[#17231D] text-xs focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              </form>
            </div>
          )}
          {authMessage && <div className="text-[11px] text-[#F4D984]">{authMessage}</div>}
        </div>
      </div>

      {/* Main Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#17231D]/15 dark:border-white/15 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('browse')}
            className={`min-h-[42px] px-5 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'browse'
                ? 'bg-[#113B2B] text-[#D4A537]'
                : 'bg-white dark:bg-[#14221C] text-[#17231D] dark:text-white border border-[#17231D]/15 dark:border-white/15 hover:border-[#D4A537]'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            Publicité &amp; Offres d&apos;emploi ({jobOffers.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('publish')}
            className={`min-h-[42px] px-5 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'publish'
                ? 'bg-[#113B2B] text-[#D4A537]'
                : 'bg-white dark:bg-[#14221C] text-[#17231D] dark:text-white border border-[#17231D]/15 dark:border-white/15 hover:border-[#D4A537]'
            }`}
          >
            <Plus className="w-4 h-4" />
            Publier une offre / publicité
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('apply')}
            className={`min-h-[42px] px-5 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'apply'
                ? 'bg-[#D4A537] text-[#17231D]'
                : 'bg-white dark:bg-[#14221C] text-[#17231D] dark:text-white border border-[#17231D]/15 dark:border-white/15 hover:border-[#D4A537]'
            }`}
          >
            <Send className="w-4 h-4" />
            Postuler ici ({jobApplications.length})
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

      {/* TAB 1: BROWSE OFFERS & JOB ADVERTISING */}
      {activeTab === 'browse' && (
        <div className="space-y-6">
          {lastPublishedPartnerAck && (
            <div className="rounded-xl bg-[#113B2B] text-white border border-[#D4A537] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-bold text-[#D4A537]">
                  Accusé de réception Partenaire disponible · {lastPublishedPartnerAck.referenceCode}
                </div>
                <div className="text-sm font-bold">{lastPublishedPartnerAck.itemTitle}</div>
                <div className="text-xs text-[#DCE3DC]">
                  {lastPublishedPartnerAck.partnerName} · Enregistré le{' '}
                  {lastPublishedPartnerAck.dateTime}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  disabled={ackPdfBusy}
                  onClick={async () => {
                    setAckPdfBusy(true);
                    try {
                      await downloadPartnerAcknowledgmentPdf(lastPublishedPartnerAck);
                    } finally {
                      setAckPdfBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  {ackPdfBusy
                    ? 'Génération PDF...'
                    : 'Télécharger l’Accusé de réception (PDF)'}
                </button>
                <button
                  type="button"
                  onClick={() => setLastPublishedPartnerAck(null)}
                  className="px-3 py-2 rounded-lg border border-white/25 text-xs text-white cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          )}

          {/* Search and filters */}
          <div className="rounded-xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 text-[#5B675F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Poste, entreprise, ville, secteur, référence…"
                className={`${inputClass} pl-10`}
              />
            </div>

            <select
              value={filterContract}
              onChange={(e) => setFilterContract(e.target.value)}
              aria-label="Filtrer par type de contrat"
              className={inputClass}
            >
              <option value="Tous">Tous les contrats</option>
              {CONTRACT_TYPES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value)}
                aria-label="Filtrer par mode de travail"
                className={inputClass}
              >
                <option value="Tous">Tous modes</option>
                {WORK_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={filterCountry}
                onChange={(e) => setFilterCountry(e.target.value)}
                aria-label="Filtrer par pays"
                className={inputClass}
              >
                <option value="Tous">Tous pays</option>
                {Array.from(new Set(jobOffers.map((j) => j.country))).map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isFiltering ? (
            filteredOffers.length === 0 ? (
              <div className="rounded-xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-10 text-center space-y-3">
                <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
                  Aucune offre ne correspond à votre recherche actuelle.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setFilterContract('Tous');
                    setFilterMode('Tous');
                    setFilterCountry('Tous');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#113B2B] text-white text-xs font-semibold cursor-pointer"
                >
                  Réinitialiser les filtres (afficher les 6 carrousels)
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
                  <span>
                    {filteredOffers.length} offre{filteredOffers.length > 1 ? 's' : ''} correspondant à vos critères
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setFilterContract('Tous');
                      setFilterMode('Tous');
                      setFilterCountry('Tous');
                    }}
                    className="font-semibold text-[#113B2B] dark:text-[#D4A537] underline cursor-pointer"
                  >
                    Tout afficher (6 carrousels)
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredOffers.map((offer) => {
                    const isSelected = selectedOffer?.id === offer.id;
                    const mainPoster =
                      offer.posterImages[0]?.dataUrl ||
                      offer.externalPosterUrl ||
                      offer.companyLogoUrl ||
                      '/assets/aistudio/images__49__16a3c999.jpeg';
                    const salaryText =
                      offer.salaryMin || offer.salaryMax
                        ? `${offer.salaryMin || '—'}–${offer.salaryMax || '—'} ${offer.salaryCurrency}`
                        : 'À négocier';
                    return (
                      <article
                        key={offer.id}
                        className={`${cardRadius} group bg-[#FAF9F5] dark:bg-[#17261F] border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                          isSelected
                            ? 'border-[#D4A537] ring-1 ring-[#D4A537]/40'
                            : 'border-[#17231D]/12 dark:border-white/12 hover:border-[#D4A537]/80'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectOfferAndScroll(offer.id)}
                          className="w-full overflow-hidden bg-[#F2F0E6] dark:bg-[#101C16] text-left cursor-pointer"
                        >
                          <ResilientImage
                            src={mainPoster}
                            alt={`Affiche ${offer.title}`}
                            fallbackTitle={offer.companyName}
                            className="block w-full h-auto max-h-[500px] object-contain mx-auto group-hover:scale-[1.015] transition-transform duration-500"
                          />
                          <div className="px-4 py-2.5 bg-[#113B2B] flex items-center justify-between gap-3 text-white border-t border-[#D4A537]/25">
                            <div className="text-xs font-medium text-[#E7E5DA] truncate">
                              {offer.contractType} · {offer.workMode}
                            </div>
                            <div className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#D4A537] shrink-0">
                              {salaryText}
                            </div>
                          </div>
                        </button>

                        <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                          <div className="space-y-1.5">
                            <div className="text-xs text-[#5B675F] dark:text-[#A9B5AD] truncate">
                              {offer.companyName} · {offer.city}, {offer.country}
                            </div>
                            <h3 className="font-display text-lg sm:text-xl font-bold text-[#17231D] dark:text-white leading-snug line-clamp-2">
                              {offer.title}
                            </h3>
                            <p className="text-sm text-[#4F5B53] dark:text-[#C2CCC5] leading-relaxed line-clamp-3">
                              {offer.summary}
                            </p>
                          </div>

                          <TableauActionsBar
                            targetId={`job:${offer.id}`}
                            permalinkHash={`#offre/${encodeURIComponent(offer.id)}`}
                            title={offer.title}
                            externalUrl={offer.sourceWebsiteUrl}
                            externalLabel="Site recruteur"
                            counts={reactionsMap[`job:${offer.id}`]}
                            userEmotions={userEmotionsMap[`job:${offer.id}`]}
                            onToggleEmotion={onToggleEmotion}
                            onOpenInternal={() => handleSelectOfferAndScroll(offer.id)}
                          />

                          <div className="pt-3 border-t border-[#17231D]/10 dark:border-white/10 flex items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => handleSelectOfferAndScroll(offer.id)}
                              style={{ backgroundColor: primaryColor }}
                              className="flex-1 min-h-[42px] px-4 py-2 rounded-full hover:opacity-90 text-white text-xs sm:text-sm font-semibold transition-opacity whitespace-nowrap cursor-pointer"
                            >
                              Voir détails &amp; vidéo
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenApplyForOffer(offer)}
                              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-full border border-[#17231D]/20 dark:border-white/20 hover:border-[#D4A537] text-[#17231D] dark:text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Send className="w-4 h-4" />
                              <span>Postuler</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )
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

              {jobCarouselSpecs.map((spec, bIdx) => {
                const blockItems = getJobBlockOffers(bIdx, spec.id);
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
                          {visibleFour.map((offer, offerIdx) => {
                            const isSelected = selectedOffer?.id === offer.id;
                            const mainPoster =
                              offer.posterImages[0]?.dataUrl ||
                              offer.externalPosterUrl ||
                              offer.companyLogoUrl ||
                              spec.backdropUrl;
                            const salaryText =
                              offer.salaryMin || offer.salaryMax
                                ? `${offer.salaryMin || '—'}–${offer.salaryMax || '—'} ${offer.salaryCurrency}`
                                : 'À négocier';
                            return (
                              <article
                                key={`${spec.id}-${currentPage}-${offer.id}-${offerIdx}`}
                                className={`${cardRadius} group bg-[#FAF9F5] dark:bg-[#17261F] border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                                  isSelected
                                    ? 'border-[#D4A537] ring-1 ring-[#D4A537]/40'
                                    : 'border-[#17231D]/12 dark:border-white/12 hover:border-[#D4A537]/80'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleSelectOfferAndScroll(offer.id)}
                                  className="w-full overflow-hidden bg-[#F2F0E6] dark:bg-[#101C16] text-left cursor-pointer"
                                >
                                  <ResilientImage
                                    src={mainPoster}
                                    alt={`Affiche ${offer.title}`}
                                    fallbackTitle={offer.companyName}
                                    className="block w-full h-auto max-h-[500px] object-contain mx-auto group-hover:scale-[1.015] transition-transform duration-500"
                                  />
                                  <div className="px-4 py-2.5 bg-[#113B2B] flex items-center justify-between gap-3 text-white border-t border-[#D4A537]/25">
                                    <div className="text-xs font-medium text-[#E7E5DA] truncate">
                                      {offer.contractType} · {offer.workMode}
                                    </div>
                                    <div className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#D4A537] shrink-0">
                                      {salaryText}
                                    </div>
                                  </div>
                                </button>

                                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                                  <div className="space-y-1.5">
                                    <div className="text-xs text-[#5B675F] dark:text-[#A9B5AD] truncate">
                                      {offer.companyName} · {offer.city}, {offer.country}
                                    </div>
                                    <h4 className="font-display text-lg sm:text-xl font-bold text-[#17231D] dark:text-white leading-snug line-clamp-2">
                                      {offer.title}
                                    </h4>
                                    <p className="text-sm text-[#4F5B53] dark:text-[#C2CCC5] leading-relaxed line-clamp-3">
                                      {offer.summary}
                                    </p>
                                  </div>

                                  <TableauActionsBar
                                    targetId={`job:${offer.id}`}
                                    permalinkHash={`#offre/${encodeURIComponent(offer.id)}`}
                                    title={offer.title}
                                    externalUrl={offer.sourceWebsiteUrl}
                                    externalLabel="Site recruteur"
                                    counts={reactionsMap[`job:${offer.id}`]}
                                    userEmotions={userEmotionsMap[`job:${offer.id}`]}
                                    onToggleEmotion={onToggleEmotion}
                                    onOpenInternal={() => handleSelectOfferAndScroll(offer.id)}
                                  />

                                  <div className="pt-3 border-t border-[#17231D]/10 dark:border-white/10 flex items-center justify-between gap-3">
                                    <button
                                      type="button"
                                      onClick={() => handleSelectOfferAndScroll(offer.id)}
                                      style={{ backgroundColor: primaryColor }}
                                      className="flex-1 min-h-[42px] px-4 py-2 rounded-full hover:opacity-90 text-white text-xs sm:text-sm font-semibold transition-opacity whitespace-nowrap cursor-pointer"
                                    >
                                      Voir détails &amp; vidéo
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenApplyForOffer(offer)}
                                      className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-full border border-[#17231D]/20 dark:border-white/20 hover:border-[#D4A537] text-[#17231D] dark:text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Send className="w-4 h-4" />
                                      <span>Postuler</span>
                                    </button>
                                  </div>
                                </div>
                              </article>
                            );
                          })}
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

          {/* Detailed offer & poster/video viewer */}
          {selectedOffer && (
            <div
              id="job-detail-panel"
              className="rounded-xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 overflow-hidden scroll-mt-24"
            >
              <div className="p-6 md:p-7 space-y-6">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#17231D]/10 dark:border-white/10 pb-5">
                      <div className="flex items-start gap-3.5">
                        {selectedOffer.companyLogoUrl && (
                          <ResilientImage
                            src={selectedOffer.companyLogoUrl}
                            alt={selectedOffer.companyName}
                            fallbackTitle={selectedOffer.companyName}
                            className="w-12 h-12 rounded-lg object-cover border border-[#D4A537]/50 shrink-0"
                          />
                        )}
                        <div className="space-y-1">
                          <div className="text-xs text-[#5B675F] dark:text-[#B4BEB7] flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#113B2B] dark:text-[#D4A537]">
                              {selectedOffer.adVisibility}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{selectedOffer.referenceCode}</span>
                            <span aria-hidden="true">·</span>
                            <span>{selectedOffer.positionsCount} poste(s)</span>
                          </div>
                          <h2 className="font-display text-2xl font-bold text-[#17231D] dark:text-white leading-tight">
                            {selectedOffer.title}
                          </h2>
                          <div className="text-sm font-medium text-[#4F5B53] dark:text-[#DCE3DC]">
                            {selectedOffer.companyName} · {selectedOffer.companySize}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenApplyForOffer(selectedOffer)}
                        className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        Postuler à cette offre
                      </button>
                    </div>

                    {/* Posters gallery (Affiches) */}
                    {selectedOffer.posterImages.length > 0 && (
                      <div className="space-y-2.5">
                        <h3 className="text-xs font-bold text-[#113B2B] dark:text-[#D4A537]">
                          Affiches publicitaires de l&apos;offre ({selectedOffer.posterImages.length})
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {selectedOffer.posterImages.map((poster, idx) => (
                            <div
                              key={`${poster.name}-${idx}`}
                              className="rounded-lg overflow-hidden border border-[#17231D]/15 dark:border-white/15 bg-[#F4F3EB] dark:bg-[#101C17]"
                            >
                              {poster.dataUrl && (
                                <ResilientImage
                                  src={poster.dataUrl}
                                  alt={poster.name}
                                  fallbackTitle={poster.name}
                                  className="block w-full h-auto max-h-[560px] object-contain mx-auto"
                                />
                              )}
                              <div className="px-3 py-1.5 text-[11px] text-[#5B675F] dark:text-[#B4BEB7] truncate">
                                {poster.name}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Embedded Offer Video */}
                    {selectedOffer.videoMedia && (
                      <div className="space-y-2">
                        <h3 className="text-xs font-bold text-[#113B2B] dark:text-[#D4A537]">
                          Vidéo de présentation de l&apos;offre
                        </h3>
                        {selectedOffer.videoMedia.dataUrl ? (
                          <video
                            src={selectedOffer.videoMedia.dataUrl}
                            controls
                            className="w-full max-h-72 rounded-lg bg-black border border-[#17231D]/15"
                          />
                        ) : sanitizeExternalUrl(selectedOffer.videoMedia.externalUrl) ? (
                          <a
                            href={sanitizeExternalUrl(selectedOffer.videoMedia.externalUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4A537] text-xs font-semibold text-[#113B2B] dark:text-[#D4A537] hover:bg-[#D4A537]/10"
                          >
                            <Film className="w-4 h-4" />
                            Regarder la vidéo de l&apos;offre
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : null}
                      </div>
                    )}

                    {/* Key metadata grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FAF9F4] dark:bg-[#101C17] rounded-xl p-4 border border-[#17231D]/10 dark:border-white/10">
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-[#113B2B] dark:text-[#D4A537] shrink-0 mt-0.5" />
                        <div>
                          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Lieu &amp; Mode</div>
                          <div className="font-semibold">
                            {selectedOffer.city}, {selectedOffer.country} ({selectedOffer.workMode})
                          </div>
                          {selectedOffer.workAddress && (
                            <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
                              {selectedOffer.workAddress}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <Briefcase className="w-4 h-4 text-[#113B2B] dark:text-[#D4A537] shrink-0 mt-0.5" />
                        <div>
                          <div className="text-[#5B675F] dark:text-[#B4BEB7]">Contrat &amp; Salaire</div>
                          <div className="font-semibold tabular-nums">
                            {selectedOffer.contractType} ·{' '}
                            {selectedOffer.salaryMin || selectedOffer.salaryMax
                              ? `${selectedOffer.salaryMin || '—'} à ${selectedOffer.salaryMax || '—'} ${selectedOffer.salaryCurrency} (${selectedOffer.salaryPeriod})`
                              : 'Selon profil'}
                          </div>
                          <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
                            Expérience : {selectedOffer.experienceLevel} · Date limite :{' '}
                            {selectedOffer.deadlineAt}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <Mail className="w-4 h-4 text-[#113B2B] dark:text-[#D4A537] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-[#5B675F] dark:text-[#B4BEB7]">
                            E-mail de la société / entreprise
                          </div>
                          <a
                            href={`mailto:${selectedOffer.companyEmail}?subject=${encodeURIComponent(
                              `Candidature : ${selectedOffer.title} (${selectedOffer.referenceCode})`
                            )}`}
                            className="font-semibold text-[#113B2B] dark:text-[#D4A537] hover:underline break-all"
                          >
                            {selectedOffer.companyEmail}
                          </a>
                          {selectedOffer.companyPhone && (
                            <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
                              Tél / WhatsApp : {selectedOffer.companyPhone}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <Globe className="w-4 h-4 text-[#113B2B] dark:text-[#D4A537] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-[#5B675F] dark:text-[#B4BEB7]">
                            Site source de l&apos;offre
                          </div>
                          {sanitizeExternalUrl(selectedOffer.sourceWebsiteUrl) ? (
                            <a
                              href={sanitizeExternalUrl(selectedOffer.sourceWebsiteUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-[#113B2B] dark:text-[#D4A537] hover:underline inline-flex items-center gap-1 break-all"
                            >
                              <span>{sanitizeExternalUrl(selectedOffer.sourceWebsiteUrl)}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ) : (
                            <span className="text-[#5B675F]">Publiée directement sur Himara</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Rich text sections */}
                    <div className="space-y-4 text-sm text-[#17231D] dark:text-[#E7E5DA] leading-relaxed">
                      <div>
                        <h3 className="font-bold text-xs text-[#113B2B] dark:text-[#D4A537] mb-1">
                          Description du poste
                        </h3>
                        <p>{selectedOffer.description}</p>
                      </div>

                      {selectedOffer.responsibilities && (
                        <div>
                          <h3 className="font-bold text-xs text-[#113B2B] dark:text-[#D4A537] mb-1">
                            Missions &amp; responsabilités
                          </h3>
                          <p>{selectedOffer.responsibilities}</p>
                        </div>
                      )}

                      {selectedOffer.requirements && (
                        <div>
                          <h3 className="font-bold text-xs text-[#113B2B] dark:text-[#D4A537] mb-1">
                            Profil &amp; compétences recherchées
                          </h3>
                          <p>{selectedOffer.requirements}</p>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#17231D]/10 dark:border-white/10 text-xs">
                        <div>
                          <div className="font-bold text-[#113B2B] dark:text-[#D4A537] mb-1">
                            Langues &amp; Études
                          </div>
                          <div>Diplôme : {selectedOffer.educationLevel}</div>
                          <div>Langues : {selectedOffer.languages.join(' · ')}</div>
                        </div>
                        <div>
                          <div className="font-bold text-[#113B2B] dark:text-[#D4A537] mb-1">
                            Avantages &amp; Pièces demandées
                          </div>
                          <div>
                            Avantages :{' '}
                            {selectedOffer.benefits.length > 0
                              ? selectedOffer.benefits.join(' · ')
                              : 'Selon politique entreprise'}
                          </div>
                          <div>
                            Documents : {selectedOffer.requiredDocuments.join(' · ')}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Footer actions */}
                    <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                        Recruteur : <span className="font-semibold">{selectedOffer.recruiterName}</span>{' '}
                        ({selectedOffer.recruiterRole})
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenApplyForOffer(selectedOffer)}
                        className="min-h-[42px] px-5 py-2 rounded-lg bg-[#113B2B] hover:bg-[#19543D] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Postuler maintenant
                      </button>
                    </div>
                  </div>
                </div>
              )}
        </div>
      )}

      {/* TAB 2: PUBLISH JOB OFFER & ADVERTISING FORM */}
      {activeTab === 'publish' && (
        <form onSubmit={handlePublishOfferSubmit} className="space-y-6">
          <div className="rounded-xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-6 md:p-8 space-y-6">
            <div className="border-b border-[#17231D]/10 dark:border-white/10 pb-4">
              <h2 className="font-display text-2xl font-bold text-[#17231D] dark:text-white">
                Publier une offre d&apos;emploi &amp; publicité entreprise
              </h2>
              <p className="text-xs text-[#5B675F] dark:text-[#B4BEB7] mt-1">
                Remplissez les champs ci-dessous pour diffuser votre annonce avec ses affiches, sa
                vidéo promotionnelle, le lien de votre site source et l&apos;e-mail de votre
                société ou entreprise.
              </p>
            </div>

            {pubError && (
              <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-700 p-3.5 text-xs font-medium text-red-800 dark:text-red-200">
                {pubError}
              </div>
            )}
            {pubFeedback && (
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 p-3.5 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                {pubFeedback}
              </div>
            )}

            {/* Bloc 1 : Société / Entreprise & Source */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#113B2B] dark:text-[#D4A537]">
                <Building2 className="w-4 h-4" />
                <span>1. Identité de la société ou de l&apos;entreprise &amp; source officielle</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Nom de la société / entreprise *</label>
                  <input
                    type="text"
                    required
                    value={pubCompanyName}
                    onChange={(e) => setPubCompanyName(e.target.value)}
                    placeholder="Ex. Himara Group SARL"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Adresse e-mail de la société / entreprise *
                  </label>
                  <input
                    type="email"
                    required
                    value={pubCompanyEmail}
                    onChange={(e) => setPubCompanyEmail(e.target.value)}
                    placeholder="recrutement@entreprise.com"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Lien du site web comme source</label>
                  <input
                    type="url"
                    value={pubSourceWebsiteUrl}
                    onChange={(e) => setPubSourceWebsiteUrl(e.target.value)}
                    placeholder="https://www.votre-entreprise.com/offres"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Téléphone / WhatsApp RH</label>
                  <input
                    type="tel"
                    value={pubCompanyPhone}
                    onChange={(e) => setPubCompanyPhone(e.target.value)}
                    placeholder="+243 ..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Secteur d&apos;activité</label>
                  <select
                    value={pubCompanySector}
                    onChange={(e) => setPubCompanySector(e.target.value)}
                    className={inputClass}
                  >
                    {JOB_SECTORS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Taille de l&apos;entreprise</label>
                  <select
                    value={pubCompanySize}
                    onChange={(e) => setPubCompanySize(e.target.value)}
                    className={inputClass}
                  >
                    {COMPANY_SIZES.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Nom du responsable / recruteur</label>
                  <input
                    type="text"
                    value={pubRecruiterName}
                    onChange={(e) => setPubRecruiterName(e.target.value)}
                    placeholder="Prénom et Nom"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Fonction du responsable</label>
                  <input
                    type="text"
                    value={pubRecruiterRole}
                    onChange={(e) => setPubRecruiterRole(e.target.value)}
                    placeholder="DRH, Gérant, Fondateur..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Pays du poste</label>
                  <select
                    value={pubCountry}
                    onChange={(e) => setPubCountry(e.target.value)}
                    className={inputClass}
                  >
                    {WORLD_COUNTRIES.map((c) => (
                      <option key={`${c.code}-${c.name}`} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Ville / Province</label>
                  <input
                    type="text"
                    value={pubCity}
                    onChange={(e) => setPubCity(e.target.value)}
                    placeholder="Kinshasa, Lubumbashi, Paris..."
                    className={inputClass}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className={labelClass}>Adresse physique complète du lieu de travail</label>
                  <input
                    type="text"
                    value={pubWorkAddress}
                    onChange={(e) => setPubWorkAddress(e.target.value)}
                    placeholder="Avenue, Numéro, Commune / Quartier"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            {/* Bloc 2 : Détails du poste & Rémunération */}
            <div className="space-y-4 pt-4 border-t border-[#17231D]/10 dark:border-white/10">
              <div className="flex items-center gap-2 text-sm font-bold text-[#113B2B] dark:text-[#D4A537]">
                <Briefcase className="w-4 h-4" />
                <span>2. Détails complets du poste, contrat &amp; rémunération</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2">
                  <label className={labelClass}>Intitulé / Titre du poste *</label>
                  <input
                    type="text"
                    required
                    value={pubTitle}
                    onChange={(e) => setPubTitle(e.target.value)}
                    placeholder="Ex. Comptable Senior, Développeur Mobile, Caissier..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Référence de l&apos;offre</label>
                  <input
                    type="text"
                    value={pubRefCode}
                    onChange={(e) => setPubRefCode(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>

                <div>
                  <label className={labelClass}>Type de contrat</label>
                  <select
                    value={pubContractType}
                    onChange={(e) => setPubContractType(e.target.value as JobOffer['contractType'])}
                    className={inputClass}
                  >
                    {CONTRACT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Mode de travail</label>
                  <select
                    value={pubWorkMode}
                    onChange={(e) => setPubWorkMode(e.target.value as JobOffer['workMode'])}
                    className={inputClass}
                  >
                    {WORK_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Département / Service</label>
                  <input
                    type="text"
                    value={pubDepartment}
                    onChange={(e) => setPubDepartment(e.target.value)}
                    placeholder="Commercial, Informatique, Finance..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Expérience requise</label>
                  <select
                    value={pubExperience}
                    onChange={(e) => setPubExperience(e.target.value)}
                    className={inputClass}
                  >
                    {EXPERIENCE_LEVELS.map((lv) => (
                      <option key={lv} value={lv}>
                        {lv}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Niveau d&apos;études minimum</label>
                  <select
                    value={pubEducation}
                    onChange={(e) => setPubEducation(e.target.value)}
                    className={inputClass}
                  >
                    {EDUCATION_LEVELS.map((ed) => (
                      <option key={ed} value={ed}>
                        {ed}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Nombre de postes à pourvoir</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={pubPositionsCount}
                    onChange={(e) => setPubPositionsCount(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Salaire minimum</label>
                  <input
                    type="text"
                    value={pubSalaryMin}
                    onChange={(e) => setPubSalaryMin(e.target.value)}
                    placeholder="Ex. 600"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Salaire maximum</label>
                  <input
                    type="text"
                    value={pubSalaryMax}
                    onChange={(e) => setPubSalaryMax(e.target.value)}
                    placeholder="Ex. 1500"
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelClass}>Devise</label>
                    <select
                      value={pubSalaryCurrency}
                      onChange={(e) =>
                        setPubSalaryCurrency(e.target.value as JobOffer['salaryCurrency'])
                      }
                      className={inputClass}
                    >
                      <option value="USD ($)">USD ($)</option>
                      <option value="CDF (FC)">CDF (FC)</option>
                      <option value="EUR (€)">EUR (€)</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Période</label>
                    <select
                      value={pubSalaryPeriod}
                      onChange={(e) =>
                        setPubSalaryPeriod(e.target.value as JobOffer['salaryPeriod'])
                      }
                      className={inputClass}
                    >
                      <option value="Par mois">Par mois</option>
                      <option value="Par semaine">Par semaine</option>
                      <option value="Par heure">Par heure</option>
                      <option value="Par mission">Par mission</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Date limite de candidature</label>
                  <input
                    type="date"
                    value={pubDeadline}
                    onChange={(e) => setPubDeadline(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Format publicitaire sur Himara</label>
                  <select
                    value={pubAdVisibility}
                    onChange={(e) =>
                      setPubAdVisibility(e.target.value as JobOffer['adVisibility'])
                    }
                    className={inputClass}
                  >
                    <option value="Standard">Annonce Standard</option>
                    <option value="Publicité mise en avant">Publicité mise en avant</option>
                    <option value="Campagne VVIP à la une">Campagne VVIP à la une</option>
                  </select>
                </div>

                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pubSalaryNegotiable}
                      onChange={(e) => setPubSalaryNegotiable(e.target.checked)}
                      className="rounded border-[#17231D]/30"
                    />
                    Salaire négociable selon profil
                  </label>
                </div>
              </div>

              <div>
                <div className={labelClass}>Avantages proposés avec le poste</div>
                <div className="flex flex-wrap gap-2">
                  {BENEFIT_OPTIONS.map((b) => {
                    const active = pubBenefits.includes(b);
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => toggleItemInList(pubBenefits, setPubBenefits, b)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#113B2B] text-[#D4A537] border-[#113B2B]'
                            : 'bg-[#FAF9F4] dark:bg-[#101C17] text-[#17231D] dark:text-[#E7E5DA] border-[#17231D]/15 dark:border-white/15'
                        }`}
                      >
                        {b}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bloc 3 : Description, missions, compétences, langues, pièces */}
            <div className="space-y-4 pt-4 border-t border-[#17231D]/10 dark:border-white/10">
              <div className="flex items-center gap-2 text-sm font-bold text-[#113B2B] dark:text-[#D4A537]">
                <FileText className="w-4 h-4" />
                <span>3. Description détaillée, compétences &amp; pièces demandées</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className={labelClass}>Résumé accrocheur de l&apos;offre *</label>
                  <input
                    type="text"
                    required
                    value={pubSummary}
                    onChange={(e) => setPubSummary(e.target.value)}
                    placeholder="Phrase clé présentant l’opportunité en 1 ou 2 lignes"
                    className={inputClass}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className={labelClass}>Description complète du poste *</label>
                  <textarea
                    rows={4}
                    required
                    value={pubDescription}
                    onChange={(e) => setPubDescription(e.target.value)}
                    placeholder="Présentez l’entreprise, le contexte du recrutement, l’environnement de travail..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Missions &amp; responsabilités principales</label>
                  <textarea
                    rows={3}
                    value={pubResponsibilities}
                    onChange={(e) => setPubResponsibilities(e.target.value)}
                    placeholder="Liste des tâches quotidiennes et objectifs"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Compétences techniques &amp; qualités requises</label>
                  <textarea
                    rows={3}
                    value={pubRequirements}
                    onChange={(e) => setPubRequirements(e.target.value)}
                    placeholder="Outils maîtrisés, certifications, savoir-être..."
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className={labelClass}>Langues demandées</div>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-[#FAF9F4] dark:bg-[#101C17]">
                    {ALL_LANGUAGE_OPTIONS.map((lang) => {
                      const active = pubLanguages.includes(lang);
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => toggleItemInList(pubLanguages, setPubLanguages, lang)}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                            active
                              ? 'bg-[#113B2B] text-[#D4A537]'
                              : 'bg-white dark:bg-[#14221C] text-[#17231D] dark:text-[#E7E5DA] border border-[#17231D]/10'
                          }`}
                        >
                          {lang}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className={labelClass}>Documents demandés aux candidats</div>
                  <div className="flex flex-wrap gap-1.5 p-2 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-[#FAF9F4] dark:bg-[#101C17]">
                    {REQUIRED_DOC_OPTIONS.map((doc) => {
                      const active = pubRequiredDocs.includes(doc);
                      return (
                        <button
                          key={doc}
                          type="button"
                          onClick={() => toggleItemInList(pubRequiredDocs, setPubRequiredDocs, doc)}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                            active
                              ? 'bg-[#D4A537] text-[#17231D] font-semibold'
                              : 'bg-white dark:bg-[#14221C] text-[#17231D] dark:text-[#E7E5DA] border border-[#17231D]/10'
                          }`}
                        >
                          {doc}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Bloc 4 : Affiches publicitaires & Vidéo de l'offre */}
            <div className="space-y-4 pt-4 border-t border-[#17231D]/10 dark:border-white/10">
              <div className="flex items-center gap-2 text-sm font-bold text-[#113B2B] dark:text-[#D4A537]">
                <ImagePlus className="w-4 h-4" />
                <span>4. Affiches publicitaires, logo &amp; vidéo de l&apos;offre</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Posters multi-upload */}
                <div className="rounded-xl border border-dashed border-[#D4A537] bg-[#FAF9F4] dark:bg-[#101C17] p-4 space-y-3">
                  <div className="text-xs font-bold text-[#17231D] dark:text-white">
                    Affiche(s) de l&apos;offre d&apos;emploi (JPG, PNG, WebP · plusieurs fichiers)
                  </div>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#113B2B] hover:bg-[#19543D] text-[#D4A537] text-xs font-semibold cursor-pointer">
                    <Upload className="w-4 h-4" />
                    Importer une ou plusieurs affiches
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => {
                        void handleUploadPosters(e.target.files);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                  <div>
                    <label className="block text-[11px] text-[#5B675F] dark:text-[#B4BEB7] mb-1">
                      Ou coller le lien d&apos;une affiche externe (facultatif)
                    </label>
                    <input
                      type="url"
                      value={pubExternalPosterUrl}
                      onChange={(e) => setPubExternalPosterUrl(e.target.value)}
                      placeholder="https://.../affiche-offre.jpg"
                      className={inputClass}
                    />
                  </div>
                  {pubPosterImages.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {pubPosterImages.map((p, idx) => (
                        <div
                          key={`${p.name}-${idx}`}
                          className="relative rounded-lg overflow-hidden border border-[#17231D]/15 bg-white dark:bg-[#14221C]"
                        >
                          {p.dataUrl && (
                            <img src={p.dataUrl} alt={p.name} className="w-full h-24 object-cover" />
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setPubPosterImages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Supprimer cette affiche"
                            className="absolute top-1 right-1 p-1 rounded-full bg-black/70 text-white hover:bg-red-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                          <div className="px-2 py-1 text-[10px] truncate">{p.name}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Video upload + external URL + Company Logo */}
                <div className="space-y-4">
                  <div className="rounded-xl border border-dashed border-[#113B2B]/40 dark:border-[#D4A537]/50 bg-[#FAF9F4] dark:bg-[#101C17] p-4 space-y-3">
                    <div className="text-xs font-bold text-[#17231D] dark:text-white">
                      Vidéo de présentation / publicité de l&apos;offre (MP4, WebM, MOV)
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-xs font-bold cursor-pointer">
                      <Film className="w-4 h-4" />
                      Importer une vidéo depuis l&apos;appareil
                      <input
                        type="file"
                        accept="video/*"
                        onChange={(e) => {
                          void handleUploadOfferVideo(e.target.files);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                    {pubVideoMedia && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium truncate">
                            {pubVideoMedia.name} ({pubVideoMedia.sizeLabel})
                          </span>
                          <button
                            type="button"
                            onClick={() => setPubVideoMedia(undefined)}
                            className="text-red-600 hover:underline text-xs cursor-pointer"
                          >
                            Retirer
                          </button>
                        </div>
                        {pubVideoMedia.dataUrl && (
                          <video
                            src={pubVideoMedia.dataUrl}
                            controls
                            className="w-full max-h-40 rounded-lg bg-black"
                          />
                        )}
                      </div>
                    )}
                    <div>
                      <label className="block text-[11px] text-[#5B675F] dark:text-[#B4BEB7] mb-1">
                        Ou lien vidéo (YouTube, TikTok, Facebook, Vimeo)
                      </label>
                      <input
                        type="url"
                        value={pubVideoExternalUrl}
                        onChange={(e) => setPubVideoExternalUrl(e.target.value)}
                        placeholder="https://youtube.com/watch?v=..."
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#17231D]/15 dark:border-white/15 p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {pubCompanyLogoUrl ? (
                        <img
                          src={pubCompanyLogoUrl}
                          alt="Logo entreprise"
                          className="w-10 h-10 rounded-lg object-cover border border-[#D4A537]"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-[#113B2B]/10 dark:bg-white/10 flex items-center justify-center shrink-0">
                          <Building2 className="w-5 h-5 text-[#113B2B] dark:text-[#D4A537]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold">Logo de la société / entreprise</div>
                        <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
                          Format carré recommandé
                        </div>
                      </div>
                    </div>
                    <label className="px-3 py-1.5 rounded-lg border border-[#113B2B] dark:border-[#D4A537] text-xs font-semibold cursor-pointer shrink-0">
                      Importer
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          void handleUploadCompanyLogo(e.target.files);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Bloc 5 : Validation & Boutons */}
            <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-4">
              <LegalSignatureClauseBox
                checked={pubCertified}
                onChange={setPubCertified}
                contractSlug="contrat-partenariat-emplois"
                contractLabel="Contrat Partenariat Himara Emplois"
                onOpenLegal={(slug) => onNavigate('legal', { legalSlug: slug })}
              />
              <p className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">
                En cochant cette case, vous certifiez également que l&apos;offre d&apos;emploi est
                authentique et qu&apos;aucun frais illégal de dossier ou de recrutement n&apos;est
                exigé aux candidats.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  className="min-h-[46px] px-6 py-2.5 rounded-lg bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Publier l&apos;offre &amp; sa publicité
                </button>
                <button
                  type="button"
                  onClick={saveOfferDraft}
                  className="min-h-[46px] px-5 py-2.5 rounded-lg border border-[#17231D]/20 dark:border-white/20 text-xs font-semibold cursor-pointer"
                >
                  Enregistrer en brouillon
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: APPLY HERE FORM */}
      {activeTab === 'apply' && (
        <div className="space-y-6">
          {lastSubmittedApplication && (
            <div className="rounded-xl bg-[#113B2B] text-white border border-[#D4A537] p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[#D4A537]">
                    Dossier enregistré · {lastSubmittedApplication.dossierNumber}
                  </div>
                  <h2 className="font-display text-2xl font-bold">
                    Candidature envoyée avec succès !
                  </h2>
                  <p className="text-xs text-[#DCE3DC]">
                    Poste : {lastSubmittedApplication.jobTitle} — Entreprise :{' '}
                    {lastSubmittedApplication.companyName} ({lastSubmittedApplication.submittedAt})
                  </p>
                </div>
                <CheckCircle2 className="w-8 h-8 text-[#D4A537] shrink-0" />
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={ackPdfBusy}
                  onClick={async () => {
                    setAckPdfBusy(true);
                    try {
                      await downloadPartnerAcknowledgmentPdf({
                        referenceCode: lastSubmittedApplication.dossierNumber,
                        dateTime: lastSubmittedApplication.submittedAt,
                        partnerName: `${lastSubmittedApplication.fullName} (Candidat)`,
                        branchName: 'Himara Emplois',
                        operationType: 'Dépôt de candidature officielle',
                        itemTitle: `${lastSubmittedApplication.jobTitle} — ${lastSubmittedApplication.companyName}`,
                        identifierOrIsbn: lastSubmittedApplication.dossierNumber,
                        commissionFormula: 'Service candidat gratuit (0 $)',
                        status: 'Candidature enregistrée et transmise',
                        summaryNote:
                          'Aucun frais de recrutement ne doit être exigé au candidat. Signalez toute demande suspecte sur himaragroup01@gmail.com.',
                      });
                    } finally {
                      setAckPdfBusy(false);
                    }
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-white text-[#113B2B] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  {ackPdfBusy
                    ? 'Génération PDF...'
                    : 'Télécharger l’Accusé de réception (PDF)'}
                </button>
                <a
                  href={`mailto:${lastSubmittedApplication.companyEmail}?subject=${encodeURIComponent(
                    `[${lastSubmittedApplication.dossierNumber}] Candidature : ${lastSubmittedApplication.jobTitle} — ${lastSubmittedApplication.fullName}`
                  )}&body=${encodeURIComponent(
                    `Bonjour ${lastSubmittedApplication.companyName},\n\nJe viens de déposer ma candidature (${lastSubmittedApplication.dossierNumber}) sur Himara Emplois pour le poste "${lastSubmittedApplication.jobTitle}".\n\nNom : ${lastSubmittedApplication.fullName}\nTéléphone / WhatsApp : ${lastSubmittedApplication.phone}\nE-mail : ${lastSubmittedApplication.email}\nDiplôme : ${lastSubmittedApplication.highestDegree}\nPortfolio / Site source : ${lastSubmittedApplication.portfolioOrSourceUrl || 'Non renseigné'}\n\nMessage de motivation :\n${lastSubmittedApplication.coverLetter}`
                  )}`}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#D4A537] text-[#17231D] text-xs font-bold inline-flex items-center gap-2"
                >
                  <Mail className="w-4 h-4" />
                  Transmettre aussi par e-mail à {lastSubmittedApplication.companyEmail}
                </a>
                <button
                  type="button"
                  onClick={() => setLastSubmittedApplication(null)}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-white/25 text-xs font-semibold text-white cursor-pointer"
                >
                  Nouvelle candidature
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={handleApplySubmit}
            className="rounded-xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-6 md:p-8 space-y-6"
          >
            <div className="border-b border-[#17231D]/10 dark:border-white/10 pb-4">
              <h2 className="font-display text-2xl font-bold text-[#17231D] dark:text-white">
                Postuler ici — Formulaire complet de candidature
              </h2>
              <p className="text-xs text-[#5B675F] dark:text-[#B4BEB7] mt-1">
                Connectez-vous facilement en haut de page ou remplissez directement votre profil
                complet, votre CV, vos diplômes, votre vidéo de présentation et vos liens sources.
              </p>
            </div>

            {appError && (
              <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-700 p-3.5 text-xs font-medium text-red-800 dark:text-red-200">
                {appError}
              </div>
            )}

            {/* Choix du poste cible */}
            <div className="rounded-xl bg-[#FAF9F4] dark:bg-[#101C17] border border-[#D4A537]/40 p-4 space-y-2">
              <label className={labelClass}>Offre d&apos;emploi visée *</label>
              <select
                value={applyTargetOfferId}
                onChange={(e) => setApplyTargetOfferId(e.target.value)}
                className={inputClass}
              >
                {jobOffers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title} — {o.companyName} ({o.city}, {o.contractType})
                  </option>
                ))}
                <option value="spontaneous">
                  Candidature spontanée (transmise au réseau d&apos;entreprises Himara)
                </option>
              </select>
              {targetOfferForApply && (
                <div className="text-xs text-[#5B675F] dark:text-[#B4BEB7] flex flex-wrap gap-x-4 gap-y-1 pt-1">
                  <span>
                    Société : <strong>{targetOfferForApply.companyName}</strong>
                  </span>
                  <span>
                    E-mail entreprise : <strong>{targetOfferForApply.companyEmail}</strong>
                  </span>
                  {sanitizeExternalUrl(targetOfferForApply.sourceWebsiteUrl) && (
                    <span>
                      Site source :{' '}
                      <a
                        href={sanitizeExternalUrl(targetOfferForApply.sourceWebsiteUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline text-[#113B2B] dark:text-[#D4A537]"
                      >
                        {sanitizeExternalUrl(targetOfferForApply.sourceWebsiteUrl)}
                      </a>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Bloc 1 : Identité & Coordonnées du candidat */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-[#113B2B] dark:text-[#D4A537]">
                1. Identité &amp; coordonnées personnelles
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Nom complet (Prénom, Nom, Post-nom) *</label>
                  <input
                    type="text"
                    required
                    value={appFullName}
                    onChange={(e) => setAppFullName(e.target.value)}
                    placeholder="Ex. Marie-Claire Mutombo"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Adresse e-mail personnelle *</label>
                  <input
                    type="email"
                    required
                    value={appEmail}
                    onChange={(e) => setAppEmail(e.target.value)}
                    placeholder="nom@exemple.com"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Téléphone principal *</label>
                  <input
                    type="tel"
                    required
                    value={appPhone}
                    onChange={(e) => setAppPhone(e.target.value)}
                    placeholder="+243 ..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Numéro WhatsApp</label>
                  <input
                    type="tel"
                    value={appWhatsapp}
                    onChange={(e) => setAppWhatsapp(e.target.value)}
                    placeholder="+243 ..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Date de naissance</label>
                  <input
                    type="date"
                    value={appBirthDate}
                    onChange={(e) => setAppBirthDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Nationalité</label>
                  <input
                    type="text"
                    value={appNationality}
                    onChange={(e) => setAppNationality(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Genre</label>
                  <select
                    value={appGender}
                    onChange={(e) => setAppGender(e.target.value)}
                    className={inputClass}
                  >
                    <option value="Préfère ne pas préciser">Préfère ne pas préciser</option>
                    <option value="Femme">Femme</option>
                    <option value="Homme">Homme</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Pays de résidence</label>
                  <select
                    value={appCountry}
                    onChange={(e) => setAppCountry(e.target.value)}
                    className={inputClass}
                  >
                    {WORLD_COUNTRIES.map((c) => (
                      <option key={`${c.code}-${c.name}`} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Ville / Commune</label>
                  <input
                    type="text"
                    value={appCity}
                    onChange={(e) => setAppCity(e.target.value)}
                    placeholder="Kinshasa, Goma, Bruxelles..."
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>Adresse physique complète</label>
                  <input
                    type="text"
                    value={appAddress}
                    onChange={(e) => setAppAddress(e.target.value)}
                    placeholder="Rue / Avenue, Numéro, Quartier"
                    className={inputClass}
                  />
                </div>
                <div className="flex items-center gap-3">
                  {appPhotoDataUrl && (
                    <img
                      src={appPhotoDataUrl}
                      alt="Photo candidat"
                      className="w-12 h-12 rounded-lg object-cover border border-[#D4A537]"
                    />
                  )}
                  <div className="flex-1">
                    <label className={labelClass}>Photo de profil / Passeport</label>
                    <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#17231D]/20 dark:border-white/20 text-xs font-semibold cursor-pointer">
                      <ImagePlus className="w-4 h-4" />
                      Choisir une photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          void handleUploadCandidatePhoto(e.target.files);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Bloc 2 : Parcours, Formation & Compétences */}
            <div className="space-y-4 pt-4 border-t border-[#17231D]/10 dark:border-white/10">
              <h3 className="text-sm font-bold text-[#113B2B] dark:text-[#D4A537]">
                2. Formation, expérience professionnelle &amp; compétences
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Titre / Poste actuel</label>
                  <input
                    type="text"
                    value={appCurrentTitle}
                    onChange={(e) => setAppCurrentTitle(e.target.value)}
                    placeholder="Ex. Développeur Web, Gestionnaire RH..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Années d&apos;expérience</label>
                  <select
                    value={appExperienceYears}
                    onChange={(e) => setAppExperienceYears(e.target.value)}
                    className={inputClass}
                  >
                    <option value="Débutant (moins d’1 an)">Débutant (moins d’1 an)</option>
                    <option value="1 à 2 ans">1 à 2 ans</option>
                    <option value="2 ans">2 à 3 ans</option>
                    <option value="3 à 5 ans">3 à 5 ans</option>
                    <option value="5 à 10 ans">5 à 10 ans</option>
                    <option value="Plus de 10 ans">Plus de 10 ans</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Dernier diplôme obtenu</label>
                  <select
                    value={appHighestDegree}
                    onChange={(e) => setAppHighestDegree(e.target.value)}
                    className={inputClass}
                  >
                    {EDUCATION_LEVELS.map((ed) => (
                      <option key={ed} value={ed}>
                        {ed}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Université / École / Institut</label>
                  <input
                    type="text"
                    value={appSchoolName}
                    onChange={(e) => setAppSchoolName(e.target.value)}
                    placeholder="Ex. UNIKIN, UNILU, ISTA, UPC..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Filière / Spécialisation</label>
                  <input
                    type="text"
                    value={appSpecialization}
                    onChange={(e) => setAppSpecialization(e.target.value)}
                    placeholder="Informatique, Droit, Économie..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Dernier employeur / Organisation</label>
                  <input
                    type="text"
                    value={appLastEmployer}
                    onChange={(e) => setAppLastEmployer(e.target.value)}
                    placeholder="Nom de votre dernier employeur"
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>Compétences clés (séparées par des virgules)</label>
                  <input
                    type="text"
                    value={appSkills}
                    onChange={(e) => setAppSkills(e.target.value)}
                    placeholder="Ex. React, Comptabilité OHADA, Excel avancé, Vente B2B..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Réalisations marquantes</label>
                  <input
                    type="text"
                    value={appAchievements}
                    onChange={(e) => setAppAchievements(e.target.value)}
                    placeholder="Projet mené, chiffre d’affaires, distinction..."
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <div className={labelClass}>Langues maîtrisées</div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-lg border border-[#17231D]/15 dark:border-white/15 bg-[#FAF9F4] dark:bg-[#101C17]">
                  {ALL_LANGUAGE_OPTIONS.map((lang) => {
                    const active = appLanguages.includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleItemInList(appLanguages, setAppLanguages, lang)}
                        className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                          active
                            ? 'bg-[#113B2B] text-[#D4A537]'
                            : 'bg-white dark:bg-[#14221C] text-[#17231D] dark:text-[#E7E5DA] border border-[#17231D]/10'
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bloc 3 : Souhaits, Disponibilité & Prétentions */}
            <div className="space-y-4 pt-4 border-t border-[#17231D]/10 dark:border-white/10">
              <h3 className="text-sm font-bold text-[#113B2B] dark:text-[#D4A537]">
                3. Disponibilité &amp; prétentions salariales
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Type de contrat souhaité</label>
                  <select
                    value={appDesiredContract}
                    onChange={(e) => setAppDesiredContract(e.target.value)}
                    className={inputClass}
                  >
                    {CONTRACT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Mode de travail préféré</label>
                  <select
                    value={appDesiredMode}
                    onChange={(e) => setAppDesiredMode(e.target.value)}
                    className={inputClass}
                  >
                    <option value="Présentiel ou Hybride">Présentiel ou Hybride</option>
                    <option value="Présentiel uniquement">Présentiel uniquement</option>
                    <option value="Télétravail 100%">Télétravail 100%</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Disponibilité</label>
                  <select
                    value={appAvailability}
                    onChange={(e) => setAppAvailability(e.target.value)}
                    className={inputClass}
                  >
                    <option value="Immédiate">Immédiate</option>
                    <option value="Sous 15 jours">Sous 15 jours</option>
                    <option value="Préavis 1 mois">Préavis 1 mois</option>
                    <option value="À convenir">À convenir</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Prétention salariale (par mois)</label>
                  <input
                    type="text"
                    value={appExpectedSalary}
                    onChange={(e) => setAppExpectedSalary(e.target.value)}
                    placeholder="Ex. 900 ou À négocier"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Devise souhaitée</label>
                  <select
                    value={appExpectedCurrency}
                    onChange={(e) =>
                      setAppExpectedCurrency(
                        e.target.value as JobApplication['expectedCurrency']
                      )
                    }
                    className={inputClass}
                  >
                    <option value="USD ($)">USD ($)</option>
                    <option value="CDF (FC)">CDF (FC)</option>
                    <option value="EUR (€)">EUR (€)</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Mobilité &amp; permis de conduire</label>
                  <input
                    type="text"
                    value={appMobility}
                    onChange={(e) => setAppMobility(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            {/* Bloc 4 : Pièces jointes, Vidéo, Lien source & Lettre */}
            <div className="space-y-4 pt-4 border-t border-[#17231D]/10 dark:border-white/10">
              <h3 className="text-sm font-bold text-[#113B2B] dark:text-[#D4A537]">
                4. Pièces jointes, vidéo de présentation, site source &amp; motivation
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* CV + Documents */}
                <div className="rounded-xl border border-dashed border-[#D4A537] bg-[#FAF9F4] dark:bg-[#101C17] p-4 space-y-3">
                  <div>
                    <div className="text-xs font-bold mb-1.5">
                      CV (PDF, Word .doc/.docx ou image)
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#113B2B] text-[#D4A537] text-xs font-semibold cursor-pointer">
                      <Upload className="w-4 h-4" />
                      Importer mon CV
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,image/*"
                        onChange={(e) => {
                          void handleUploadCv(e.target.files);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                    {appCvFile && (
                      <div className="mt-2 flex items-center justify-between text-xs bg-white dark:bg-[#14221C] px-3 py-1.5 rounded border border-[#17231D]/15">
                        <span className="truncate">
                          {appCvFile.name} ({appCvFile.sizeLabel})
                        </span>
                        <button
                          type="button"
                          onClick={() => setAppCvFile(undefined)}
                          className="text-red-600 cursor-pointer ml-2"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-bold mb-1.5">
                      Autres documents (Diplômes, Attestations, Carte d&apos;identité…)
                    </div>
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#113B2B] dark:border-[#D4A537] text-xs font-semibold cursor-pointer">
                      <Plus className="w-3.5 h-3.5" />
                      Ajouter des justificatifs
                      <input
                        type="file"
                        multiple
                        accept=".pdf,.doc,.docx,image/*"
                        onChange={(e) => {
                          void handleUploadExtraDocs(e.target.files);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                    {appExtraDocs.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {appExtraDocs.map((doc, idx) => (
                          <li
                            key={`${doc.name}-${idx}`}
                            className="flex items-center justify-between text-xs bg-white dark:bg-[#14221C] px-2.5 py-1 rounded border border-[#17231D]/10"
                          >
                            <span className="truncate">
                              {doc.name} ({doc.sizeLabel})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setAppExtraDocs((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-red-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Video + Portfolio Source + Reference Email */}
                <div className="rounded-xl border border-[#17231D]/15 dark:border-white/15 p-4 space-y-3">
                  <div>
                    <div className="text-xs font-bold mb-1.5">
                      Vidéo de présentation du candidat (facultatif)
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer">
                      <Film className="w-4 h-4" />
                      Importer une courte vidéo
                      <input
                        type="file"
                        accept="video/*"
                        onChange={(e) => {
                          void handleUploadPitchVideo(e.target.files);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                    {appPitchVideo && (
                      <div className="mt-2 text-xs text-emerald-700 dark:text-emerald-300">
                        Vidéo ajoutée : {appPitchVideo.name} ({appPitchVideo.sizeLabel})
                      </div>
                    )}
                  </div>

                  <div>
                    <label className={labelClass}>Ou lien vidéo de présentation</label>
                    <input
                      type="url"
                      value={appPitchVideoUrl}
                      onChange={(e) => setAppPitchVideoUrl(e.target.value)}
                      placeholder="https://..."
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>
                      Lien du site personnel / Portfolio / LinkedIn (source)
                    </label>
                    <input
                      type="url"
                      value={appPortfolioUrl}
                      onChange={(e) => setAppPortfolioUrl(e.target.value)}
                      placeholder="https://linkedin.com/in/... ou https://monportfolio.com"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>
                      Adresse e-mail de référence / ancien employeur (facultatif)
                    </label>
                    <input
                      type="email"
                      value={appReferenceEmail}
                      onChange={(e) => setAppReferenceEmail(e.target.value)}
                      placeholder="reference@entreprise.com"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className={labelClass}>Lettre de motivation / Message au recruteur *</label>
                <textarea
                  rows={5}
                  required
                  value={appCoverLetter}
                  onChange={(e) => setAppCoverLetter(e.target.value)}
                  placeholder="Expliquez pourquoi vous êtes la personne idéale pour ce poste, vos motivations et votre disponibilité..."
                  className={inputClass}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#17231D]/10 dark:border-white/10 space-y-4">
              <LegalSignatureClauseBox
                checked={appConsent}
                onChange={setAppConsent}
                contractSlug="contrat-partenariat-emplois"
                contractLabel="Contrat Partenariat Himara Emplois"
                onOpenLegal={(slug) => onNavigate('legal', { legalSlug: slug })}
              />
              <p className="text-[11px] text-[#4F5B53] dark:text-[#B4BEB7]">
                En cochant cette case, vous autorisez Himara Boutique et l&apos;entreprise
                recruteuse à examiner votre candidature et à vous contacter par e-mail, téléphone
                ou WhatsApp.
              </p>

              <button
                type="submit"
                className="min-h-[46px] px-7 py-2.5 rounded-lg bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Envoyer ma candidature complète
              </button>
            </div>
          </form>

          {/* Submitted Applications History */}
          {jobApplications.length > 0 && (
            <div className="rounded-xl bg-white dark:bg-[#13201A] border border-[#17231D]/12 dark:border-white/12 p-6 space-y-4">
              <h3 className="font-display text-lg font-bold text-[#17231D] dark:text-white">
                Candidatures enregistrées ({jobApplications.length})
              </h3>
              <div className="divide-y divide-[#17231D]/10 dark:divide-white/10">
                {jobApplications.map((app) => (
                  <div
                    key={app.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-sm text-[#17231D] dark:text-white">
                        {app.fullName} — {app.jobTitle}
                      </div>
                      <div className="text-[#5B675F] dark:text-[#B4BEB7]">
                        <span className="font-mono font-semibold text-[#113B2B] dark:text-[#D4A537]">
                          {app.dossierNumber}
                        </span>{' '}
                        · {app.companyName} · {app.submittedAt}
                      </div>
                      <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7] flex flex-wrap gap-x-3">
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3 h-3" /> {app.email}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {app.phone}
                        </span>
                        {app.cvFile && <span>CV : {app.cvFile.name}</span>}
                      </div>
                    </div>
                    <a
                      href={`mailto:${app.companyEmail}?subject=${encodeURIComponent(
                        `[${app.dossierNumber}] Suivi candidature : ${app.jobTitle}`
                      )}`}
                      className="px-3 py-1.5 rounded-lg border border-[#113B2B] dark:border-[#D4A537] text-[#113B2B] dark:text-[#D4A537] font-semibold shrink-0 self-start sm:self-center"
                    >
                      Contacter l&apos;entreprise
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
