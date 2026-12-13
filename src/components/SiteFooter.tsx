import { useState } from 'react';
import { ChevronDown, Copy, Minus, Plus } from 'lucide-react';
import type {
  LegalPageContent,
  PageRoute,
  SocialNetworkConfig,
  SystemConfig,
} from '../types/himara';
import { HIMARA_LOGO_PATH } from '../data/himaraInitialData';
import {
  INTERNATIONAL_LANGUAGES,
  NATIONAL_DRC_LANGUAGES,
  OFFICIAL_BOUTIQUE_URL,
} from '../data/globalLanguagesAndCountries';
import {
  copyTextSafely,
  getLiveBoutiqueUrl,
  sanitizeExternalUrl,
} from '../utils/himaraHelpers';
import { ResilientImage } from './ResilientImage';
import { SocialBrandIcon } from './SocialBrandIcon';

interface SiteFooterProps {
  system: SystemConfig;
  socialNetworks: SocialNetworkConfig[];
  legalPages: LegalPageContent[];
  onNavigate: (
    route: PageRoute,
    opts?: { legalSlug?: string; jobsTab?: 'browse' | 'publish' | 'apply' }
  ) => void;
  onChangeCurrency: (currency: SystemConfig['defaultCurrency']) => void;
  onChangeLanguage: (language: SystemConfig['defaultLanguage']) => void;
}

export function SiteFooter({
  system,
  socialNetworks,
  legalPages,
  onNavigate,
  onChangeCurrency,
  onChangeLanguage,
}: SiteFooterProps) {
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [copiedFooterLink, setCopiedFooterLink] = useState(false);
  const liveUrl = getLiveBoutiqueUrl(OFFICIAL_BOUTIQUE_URL);

  const footerGroups: {
    id: string;
    title: string;
    links: {
      label: string;
      route: PageRoute;
      legalSlug?: string;
      jobsTab?: 'browse' | 'publish' | 'apply';
    }[];
  }[] = [
    {
      id: 'about',
      title: 'À propos de Himara Group',
      links: [
        { label: 'Le fondateur (Fabrice Mwepu)', route: 'founder' },
        { label: 'Contacter Himara', route: 'contact' },
        { label: 'Accueil Boutique', route: 'home' },
      ],
    },
    {
      id: 'support',
      title: 'Support technique',
      links: [
        { label: "Centre d'aide & Guides", route: 'help-center' },
        { label: 'Assistant King & Wonder', route: 'help-center' },
        { label: 'Politique de remboursement', route: 'legal', legalSlug: 'remboursement' },
      ],
    },
    {
      id: 'resources',
      title: 'Ressources & Publication',
      links: [
        { label: 'Publier une application', route: 'publish-app' },
        { label: 'Publier un livre ou un article', route: 'publish-kiosque' },
        { label: 'Publier un événement', route: 'publish-event' },
        { label: 'Publier une offre d’emploi', route: 'jobs', jobsTab: 'publish' },
        { label: 'Sécurité des applications', route: 'legal', legalSlug: 'securite-applications' },
      ],
    },
    {
      id: 'partners',
      title: 'Emplois & Partenaires',
      links: [
        { label: 'Offres & Publicité emplois', route: 'jobs', jobsTab: 'browse' },
        { label: 'Postuler à un emploi', route: 'jobs', jobsTab: 'apply' },
        { label: 'Espace vendeur', route: 'seller-space' },
        { label: 'Espace développeur', route: 'developer-space' },
        { label: 'Commissions et retraits', route: 'legal', legalSlug: 'commissions-retraits' },
      ],
    },
    {
      id: 'account',
      title: 'Compte & Permanence',
      links: [
        { label: 'Mon compte', route: 'account' },
        { label: 'Statut du service (24/7)', route: 'status' },
      ],
    },
    {
      id: 'shopping',
      title: 'Shopping',
      links: [
        { label: 'Himara App', route: 'app-branch' },
        { label: 'Himara Kiosque', route: 'kiosque-branch' },
        { label: 'Himara Événement', route: 'event-branch' },
        { label: 'Panier & Paiement', route: 'cart' },
      ],
    },
  ];

  const enabledSocials = socialNetworks.filter((s) => s.enabled);

  return (
    <footer className="relative overflow-hidden bg-[#050606] text-[#F2F2EE] border-t border-[#D4A537]/40 mb-14 lg:mb-0">
      {/* Fond noir avec l'Okapi visible mais remarquable */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <img
          src="/assets/aistudio/images__47__91063d30.jpeg"
          alt=""
          className="w-full h-full object-cover object-[55%_28%] opacity-35 scale-105 himara-ken-burns"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(4,5,5,0.82) 0%, rgba(5,6,6,0.46) 48%, rgba(3,4,4,0.88) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-[1360px] mx-auto px-5 md:px-8 pt-6 pb-10 space-y-6">
        {/* Expandable Accordion Sections matching Screenshot 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-6 gap-x-6 gap-y-1">
          {footerGroups.map((group) => {
            const isOpen = openSection === group.id;
            return (
              <div key={group.id} className="border-b border-white/10 lg:border-none py-2.5 lg:py-0">
                <button
                  type="button"
                  onClick={() => setOpenSection(isOpen ? null : group.id)}
                  className="w-full flex items-center justify-between text-left text-sm font-semibold text-white py-1 cursor-pointer lg:cursor-default"
                  aria-expanded={isOpen}
                >
                  <span>{group.title}</span>
                  <span className="lg:hidden text-white/80">
                    {isOpen ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  </span>
                </button>
                <ul className={`mt-2 space-y-1.5 text-xs text-[#B8C0BA] ${isOpen ? 'block' : 'hidden lg:block'}`}>
                  {group.links.map((lnk) => (
                    <li key={lnk.label}>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(lnk.route, {
                            legalSlug: lnk.legalSlug,
                            jobsTab: lnk.jobsTab,
                          })
                        }
                        className="hover:text-[#D4A537] transition-colors text-left cursor-pointer"
                      >
                        {lnk.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Brand Mark & Official Boutique Contact Link */}
        <div className="pt-2 border-b border-white/20 pb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ResilientImage
              src={HIMARA_LOGO_PATH}
              alt="Logo Himara Group"
              fallbackTitle="H"
              className="w-10 h-10 rounded-full object-cover border border-[#D4A537]/60 shrink-0"
            />
            <div>
              <span className="font-display text-xl font-bold tracking-tight text-white block leading-tight">
                {system.brandTitle}
              </span>
              <span className="text-xs font-medium tracking-wide text-[#D4A537] block mt-0.5">
                L&apos;Okapi du monde
              </span>
            </div>
          </div>
          <div className="text-xs text-[#B8C0BA] flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>Support : himaragroup01@gmail.com</span>
            {liveUrl && (
              <a
                href={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={`Ouvrir ${liveUrl}`}
                className="text-[#D4A537] hover:underline font-semibold"
              >
                {liveUrl.replace(/^https?:\/\//, '')}
              </a>
            )}
            <button
              type="button"
              onClick={async () => {
                const ok = await copyTextSafely(liveUrl);
                if (ok) {
                  setCopiedFooterLink(true);
                  window.setTimeout(() => setCopiedFooterLink(false), 2000);
                }
              }}
              className="inline-flex items-center gap-1 text-[#D4A537] hover:underline font-medium cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              {copiedFooterLink ? 'Copié' : 'Copier le lien'}
            </button>
          </div>
        </div>

        {/* Language, Currency & Crisp Social Icons Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-white">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <span className="sr-only">Langue</span>
              <select
                value={system.defaultLanguage}
                onChange={(e) =>
                  onChangeLanguage(e.target.value as SystemConfig['defaultLanguage'])
                }
                aria-label="Choisir la langue"
                className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer pr-1"
              >
                <optgroup label="Langues nationales (RD Congo)" className="bg-[#111312] text-[#D4A537]">
                  <option value="Français" className="bg-[#111312] text-white">
                    RD Congo - Français
                  </option>
                  {NATIONAL_DRC_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang} className="bg-[#111312] text-white">
                      RD Congo - {lang}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Grandes langues internationales" className="bg-[#111312] text-[#D4A537]">
                  {INTERNATIONAL_LANGUAGES.filter((l) => l !== 'Français').map((lang) => (
                    <option key={lang} value={lang} className="bg-[#111312] text-white">
                      Monde - {lang}
                    </option>
                  ))}
                </optgroup>
              </select>
              <ChevronDown className="w-3.5 h-3.5 opacity-75 pointer-events-none" />
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <span className="sr-only">Devise</span>
              <select
                value={system.defaultCurrency}
                onChange={(e) =>
                  onChangeCurrency(e.target.value as SystemConfig['defaultCurrency'])
                }
                aria-label="Choisir la devise"
                className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer pr-1"
              >
                <option value="USD ($)" className="bg-[#111312] text-white">
                  USD $
                </option>
                <option value="CDF (FC)" className="bg-[#111312] text-white">
                  CDF (FC)
                </option>
                <option value="EUR (€)" className="bg-[#111312] text-white">
                  EUR €
                </option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 opacity-75 pointer-events-none" />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            {enabledSocials.map((social) => {
              const safeHref = sanitizeExternalUrl(social.url);
              if (!safeHref) return null;
              return (
                <a
                  key={social.id}
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${social.name} (${social.handle})`}
                  title={`${social.name} · ${social.handle}`}
                  className="text-white hover:text-[#D4A537] transition-colors"
                >
                  <SocialBrandIcon id={social.id} shortCode={social.shortCode} className="w-6 h-6" />
                </a>
              );
            })}
          </div>
        </div>

        {/* Legal Links & Copyright Notice */}
        <div className="pt-2 border-t border-white/10 space-y-4 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2 text-[11px] font-medium text-[#E0E4E1]">
            {legalPages.slice(0, 10).map((link) => (
              <button
                key={link.slug}
                type="button"
                onClick={() => onNavigate('legal', { legalSlug: link.slug })}
                className="hover:text-[#D4A537] transition-colors cursor-pointer"
              >
                {link.title}
              </button>
            ))}
          </div>

          <p className="text-[11px] text-[#9EA7A1] leading-relaxed max-w-4xl">
            {system.footerCopyright}. Tous droits réservés. Himara Boutique est une entité
            officielle de <strong className="text-white">Himara Group</strong>, composée des quatre
            branches : <strong className="text-white">Himara App</strong>,{' '}
            <strong className="text-white">Himara Kiosque</strong>,{' '}
            <strong className="text-white">Himara Emplois</strong> et{' '}
            <strong className="text-white">Himara Événement</strong>. En utilisant cette boutique,
            vous acceptez nos{' '}
            <button
              type="button"
              onClick={() => onNavigate('legal', { legalSlug: 'reglement-interieur' })}
              className="text-[#D4A537] underline cursor-pointer"
            >
              Règlement intérieur général
            </button>{' '}
            et{' '}
            <button
              type="button"
              onClick={() => onNavigate('legal', { legalSlug: 'contrat-achat-vente' })}
              className="text-[#D4A537] underline cursor-pointer"
            >
              Contrats d&apos;achat et de vente
            </button>
            .
          </p>
        </div>
      </div>
    </footer>
  );
}
