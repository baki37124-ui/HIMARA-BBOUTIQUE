export type PageRoute =
  | 'home'
  | 'app-branch'
  | 'kiosque-branch'
  | 'event-branch'
  | 'custom-branch'
  | 'product-detail'
  | 'publish-select'
  | 'publish-app'
  | 'publish-kiosque'
  | 'publish-event'
  | 'publish-custom'
  | 'cart'
  | 'checkout'
  | 'account'
  | 'seller-space'
  | 'developer-space'
  | 'help-center'
  | 'founder'
  | 'contact'
  | 'legal'
  | 'jobs'
  | 'status'
  | 'admin';

export type CarouselBlockId = string;

export type BranchType = string;

export interface StoreItem {
  id: string;
  code: string;
  title: string;
  subtitle?: string;
  category: string;
  subCategory?: string;
  branch: BranchType;
  blocks: CarouselBlockId[];
  creator: string;
  country: string;
  priceUsd: number;
  priceLabel: string;
  status:
    | 'Brouillon'
    | 'En attente'
    | 'En examen'
    | 'Publié'
    | 'Refusé'
    | 'Modification demandée'
    | 'Retiré';
  ownerAccountId?: string;
  ownerEmail?: string;
  moderationReason?: string;
  statusHistory?: PublicationStatusChange[];
  summary: string;
  description: string;
  platforms?: string[];
  formatOrType?: string;
  versionOrYear: string;
  sha256OrIsbn: string;
  commissionRate: number;
  rating: number;
  reviewCount: number;
  linkedItemId?: string;
  downloadLabel: string;
  accentTone: string;
  coverImageUrl?: string;
  galleryImages?: string[];
  adminEditedAt?: string;
  technicalSpecs?: Record<string, string>;
  reviews: {
    id: string;
    author: string;
    date: string;
    rating: number;
    comment: string;
  }[];
}

export interface BranchDefinition {
  id: string;
  name: string;
  description: string;
  visible: boolean;
  ctaLabel: string;
}

export interface CarouselBlockConfig {
  id: CarouselBlockId;
  badge: string;
  title: string;
  subtitle: string;
  visible: boolean;
  autoIntervalSec: number;
}

export interface FormFieldConfig {
  id: string;
  formTarget: string;
  label: string;
  type:
    | 'Texte'
    | 'Nombre'
    | 'Liste'
    | 'Date'
    | 'Image'
    | 'Image (multi)'
    | 'Vidéo'
    | 'Fichier'
    | 'Lien';
  required: boolean;
  isCustom?: boolean;
  placeholder?: string;
  options?: string;
}

export interface CustomFormDefinition {
  id: string;
  title: string;
  description: string;
  targetBranchId: string;
}

export interface TunnelStep {
  stepNumber: number;
  title: string;
  targetRoute: PageRoute;
}

export interface TunnelDefinition {
  id: string;
  title: string;
  steps: TunnelStep[];
}

export interface PasserelleItem {
  id: string;
  title: string;
  description: string;
  targetRoute: PageRoute;
}

export interface PaymentMethodConfig {
  id: string;
  shortCode: string;
  name: string;
  accountInfo: string;
  beneficiary: string;
  officialUrl: string;
  enabled: boolean;
}

export interface CommissionSettings {
  standardRate: number;
  vipRate: number;
  minWithdrawalUsd: number;
  withdrawalNote: string;
}

export interface SocialNetworkConfig {
  id: string;
  shortCode: string;
  name: string;
  handle: string;
  url: string;
  enabled: boolean;
}

export type PlatformRole =
  | 'Visiteur'
  | 'Membre validé'
  | 'Client'
  | 'Vendeur'
  | 'Développeur'
  | 'Administrateur';

export interface PublicationStatusChange {
  id: string;
  fromStatus: string;
  toStatus: string;
  actor: string;
  reason?: string;
  timestamp: string;
}

export interface MemberNotification {
  id: string;
  timestamp: string;
  type: 'account' | 'publication' | 'security';
  title: string;
  message: string;
  read: boolean;
}

export interface MemberAccountSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  specialty: string;
  role: 'Membre validé' | 'Vendeur' | 'Développeur' | 'Client';
  status: 'En attente' | 'Actif' | 'Refusé' | 'Suspendu' | 'Banni';
  statusReason?: string;
  createdAt: string;
  updatedAt: string;
  approvedBy?: string;
  notifications: MemberNotification[];
}

export interface UserSellerRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: PlatformRole;
  status: 'Actif' | 'En attente' | 'Refusé' | 'Suspendu' | 'Banni';
  statusReason?: string;
  appliedAt: string;
  specialty: string;
}

export interface LegalPageContent {
  slug: string;
  title: string;
  version: string;
  updatedAt: string;
  requireAcceptanceBeforeContract: boolean;
  sections: {
    heading: string;
    body: string;
  }[];
}

export interface AiAssistantConfig {
  id: string;
  name: string;
  role: string;
  directive: string;
  enabled: boolean;
  canModifyStructure: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  ip?: string;
  module: string;
  action: string;
  details: string;
  beforeValue?: unknown;
  afterValue?: unknown;
  prevHash?: string;
  entryHash?: string;
}

export interface ConfigVersionRecord {
  versionId: string;
  timestamp: string;
  actor: string;
  note: string;
  design: DesignConfig;
  system: SystemConfig;
}

export interface ServerAlertRecord {
  id: string;
  timestamp: string;
  channel: 'email' | 'whatsapp' | 'all';
  severity: 'info' | 'warning' | 'critical';
  subject: string;
  message: string;
  actor: string;
  ip?: string;
  recipientEmail: string;
  recipientPhone: string;
  deliveryStatus: string;
}

export interface EncryptedBackupSummary {
  id: string;
  createdAt: string;
  createdBy: string;
  note: string;
  sizeBytes: number;
  sha256: string;
  lastVerifiedAt?: string;
  verifiedOk?: boolean;
}

export interface DesignConfig {
  darkMode: boolean;
  showOkapiDecor: boolean;
  smoothAnimations: boolean;
  accentColor: 'gold' | 'copper' | 'emerald';
  primaryHex: string;
  accentHex: string;
  fontPairing: 'fraunces-jakarta' | 'jakarta-mono';
  cornerStyle: 'rounded' | 'sharp';
}

export type HomeSectionId =
  | 'presence'
  | 'branches'
  | 'carousels'
  | 'tunnels'
  | 'payments'
  | 'directory';

export interface HeroGallerySlide {
  src: string;
  caption: string;
}

export type StoreLanguageOption =
  | 'Français'
  | 'Anglais'
  | 'Lingala'
  | 'Swahili'
  | 'Kikongo'
  | 'Tshiluba'
  | 'Espagnol'
  | 'Portugais'
  | 'Arabe'
  | 'Chinois'
  | 'Allemand'
  | 'Italien'
  | 'Russe'
  | 'Japonais'
  | 'Coréen'
  | 'Hindi'
  | 'Néerlandais'
  | 'Turc';

export interface SystemConfig {
  brandTitle: string;
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroGalleryImages?: HeroGallerySlide[];
  homeSectionOrder?: HomeSectionId[];
  hiddenHomeSections?: HomeSectionId[];
  containerWidth?: 'compact' | 'standard' | 'full';
  showHeaderSearch?: boolean;
  showFooter?: boolean;
  defaultLanguage: StoreLanguageOption;
  defaultCurrency: 'USD ($)' | 'CDF (FC)' | 'EUR (€)';
  seoTitle: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  twoFactorRequired: boolean;
  footerCopyright: string;
}

export type OrderPaymentStatus =
  | 'Confirmée (Gratuit)'
  | 'En attente de transfert'
  | 'Preuve soumise · En vérification admin'
  | 'Payée & Confirmée'
  | 'Refusée';

export interface OrderReceipt {
  id: string;
  date: string;
  buyerName: string;
  buyerEmail?: string;
  buyerContact?: string;
  paymentMethodId?: string;
  paymentMethod: string;
  beneficiary: string;
  items: {
    itemId: string;
    title: string;
    branch: BranchType;
    quantity: number;
    priceUsd: number;
    downloadLabel: string;
  }[];
  totalUsd: number;
  status?: OrderPaymentStatus;
  gatewayMode?: 'instant_free' | 'gateway_redirect' | 'manual_transfer_verification';
  gatewayProvider?: string;
  gatewaySessionId?: string;
  transactionRef?: string;
  adminNote?: string;
  orderToken?: string;
  updatedAt?: string;
  legalAccepted?: boolean;
  legalAcceptedAt?: string;
  legalAgreementText?: string;
}

export interface PartnerAcknowledgmentRecord {
  id?: string;
  referenceCode: string;
  dateTime: string;
  partnerName: string;
  partnerEmail?: string;
  partnerPhone?: string;
  country?: string;
  branchId?: string;
  branchName: string;
  operationType: string;
  itemTitle: string;
  identifierOrIsbn?: string;
  commissionFormula?: string;
  legalClauseSigned?: string;
  status: string;
  summaryNote?: string;
}

export interface SanctionRecord {
  id: string;
  timestamp: string;
  source: string;
  actorIdentifier: string;
  category: string;
  articleViolated: string;
  severity: 'Avertissement formel' | 'Blocage automatique' | 'Suspension de compte recommandée';
  reason: string;
  excerpt: string;
}

export interface SellerShop {
  id: string;
  ownerName: string;
  shopName: string;
  slug: string;
  tagline: string;
  specialty: string;
  country: string;
  language: string;
  phone: string;
  email: string;
  logoUrl?: string;
  bannerUrl?: string;
  createdAt: string;
  status: 'Ouverte' | 'Publiée' | 'En attente' | 'En examen' | 'Refusée' | 'Modification demandée' | 'Retirée';
  ownerAccountId?: string;
  moderationReason?: string;
  statusHistory?: PublicationStatusChange[];
}

export interface JobMediaAsset {
  name: string;
  dataUrl?: string;
  externalUrl?: string;
  mimeType?: string;
  sizeLabel?: string;
}

export interface JobOffer {
  id: string;
  referenceCode: string;
  title: string;
  companyName: string;
  companySector: string;
  companySize: string;
  companyEmail: string;
  companyPhone: string;
  sourceWebsiteUrl: string;
  recruiterName: string;
  recruiterRole: string;
  country: string;
  city: string;
  workAddress: string;
  contractType:
    | 'CDI'
    | 'CDD'
    | 'Stage'
    | 'Freelance / Mission'
    | 'Temps partiel'
    | 'Apprentissage'
    | 'Bénévolat / ONG';
  department: string;
  workMode: 'Présentiel' | 'Hybride' | 'Télétravail 100%';
  experienceLevel: string;
  educationLevel: string;
  positionsCount: number;
  salaryMin: string;
  salaryMax: string;
  salaryCurrency: 'USD ($)' | 'CDF (FC)' | 'EUR (€)';
  salaryPeriod: 'Par mois' | 'Par semaine' | 'Par heure' | 'Par mission';
  salaryNegotiable: boolean;
  benefits: string[];
  publishedAt: string;
  deadlineAt: string;
  adVisibility: 'Standard' | 'Publicité mise en avant' | 'Campagne VVIP à la une';
  summary: string;
  description: string;
  responsibilities: string;
  requirements: string;
  languages: string[];
  requiredDocuments: string[];
  companyLogoUrl?: string;
  posterImages: JobMediaAsset[];
  externalPosterUrl?: string;
  videoMedia?: JobMediaAsset;
  createdByUid?: string;
  createdByEmail?: string;
  ownerAccountId?: string;
  moderationReason?: string;
  statusHistory?: PublicationStatusChange[];
  status: 'Publiée' | 'Publié' | 'En attente' | 'Brouillon' | 'Refusée' | 'Modification demandée' | 'Retirée' | 'Clôturée';
}

export interface JobApplication {
  id: string;
  dossierNumber: string;
  jobOfferId: string;
  jobTitle: string;
  companyName: string;
  companyEmail: string;
  fullName: string;
  birthDate: string;
  nationality: string;
  gender: string;
  email: string;
  phone: string;
  whatsapp: string;
  country: string;
  city: string;
  address: string;
  photoDataUrl?: string;
  currentTitle: string;
  experienceYears: string;
  highestDegree: string;
  schoolName: string;
  specialization: string;
  skills: string;
  languagesSpoken: string[];
  lastEmployer: string;
  achievements: string;
  desiredContractType: string;
  desiredWorkMode: string;
  availability: string;
  expectedSalary: string;
  expectedCurrency: 'USD ($)' | 'CDF (FC)' | 'EUR (€)';
  mobilityAndLicense: string;
  cvFile?: JobMediaAsset;
  extraDocuments: JobMediaAsset[];
  pitchVideo?: JobMediaAsset;
  portfolioOrSourceUrl: string;
  referenceEmail: string;
  coverLetter: string;
  submittedAt: string;
  applicantUid?: string;
}

export interface VvipPromaxSlot {
  id: string;
  itemId: string;
  title: string;
  creator: string;
  branch: BranchType;
  category: string;
  summary: string;
  priceUsd: number;
  priceLabel: string;
  coverImageUrl: string;
  externalUrl?: string;
  publishedAt: string;
  promoStartedAt: string;
  expiresAt: string;
  renewalCount: number;
  lastRenewedAt?: string;
  adminEditedAt?: string;
  lockedNonEvict: boolean;
}

export interface EdificeSnapshot {
  branches: BranchDefinition[];
  carouselBlocks: CarouselBlockConfig[];
  items: StoreItem[];
  deletedItemIds?: string[];
  formFields: FormFieldConfig[];
  customForms: CustomFormDefinition[];
  tunnels: TunnelDefinition[];
  passerelles: PasserelleItem[];
  paymentMethods: PaymentMethodConfig[];
  commissions: CommissionSettings;
  socialNetworks: SocialNetworkConfig[];
  usersSellers: UserSellerRecord[];
  sellerShops?: SellerShop[];
  jobOffers?: JobOffer[];
  jobApplications?: JobApplication[];
  legalPages: LegalPageContent[];
  aiAssistants: AiAssistantConfig[];
  design: DesignConfig;
  system: SystemConfig;
  auditLogs: AuditLogEntry[];
}
