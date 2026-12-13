import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CalendarDays,
  FilePlus2,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import type { CustomFormDefinition, PageRoute } from '../types/himara';
import type { JobsSubTab } from './JobsHubView';

interface PublishSelectViewProps {
  customForms: CustomFormDefinition[];
  onNavigate: (
    route: PageRoute,
    opts?: { customFormId?: string; jobsTab?: JobsSubTab }
  ) => void;
}

export function PublishSelectView({ customForms, onNavigate }: PublishSelectViewProps) {
  return (
    <div className="max-w-[1100px] mx-auto px-4 md:px-8 py-12 pb-20">
      <div className="mb-8">
        <div className="text-xs font-medium text-[#5B675F] dark:text-[#B4BEB7] mb-2">
          Boutique › Publier
        </div>
        <h1 className="font-display text-3xl md:text-4xl font-bold text-[#17231D] dark:text-white mb-2">
          Que souhaitez-vous publier sur Himara ?
        </h1>
        <p className="text-sm text-[#4F5B53] dark:text-[#B4BEB7]">
          Choisissez la branche correspondant à votre création : chaque formulaire s’adapte
          automatiquement aux réglages définis par l’administrateur.
        </p>
        <div className="mt-4 rounded-xl border border-[#D4A537]/45 bg-[#FAF9F4] dark:bg-[#14221C] px-4 py-3 text-xs text-[#17231D] dark:text-[#E7E5DA] flex flex-wrap items-center justify-between gap-3">
          <span>
            <strong>Règles de publication :</strong> connectez votre compte Membre validé dans{' '}
            <strong>Mon compte</strong>. Toute publication de membre démarre au statut{' '}
            <strong>« En attente »</strong> jusqu’à approbation par l’Administrateur.
          </span>
          <button
            type="button"
            onClick={() => onNavigate('account')}
            className="px-3.5 py-1.5 rounded-full bg-[#113B2B] text-[#D4A537] font-bold cursor-pointer shrink-0"
          >
            Mon compte &amp; statut
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="relative overflow-hidden rounded-xl himara-panel-dark-motion text-white border border-[#D4A537]/60 p-7 flex flex-col justify-between gap-6">
          <img
            src="/assets/aistudio/images__49__16a3c999.jpeg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-20 himara-ken-burns pointer-events-none"
          />
          <div className="relative z-10">
            <Smartphone className="w-8 h-8 text-[#D4A537] mb-4" />
            <h2 className="font-display text-2xl font-bold mb-2">
              Publier une application (Himara App)
            </h2>
            <p className="text-sm text-[#DCE3DC] leading-relaxed">
              Un seul formulaire complet pour Android (APK/AAB), iPhone et iPad (lien App Store),
              Windows, macOS, Linux et applications web (PWA).
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('publish-app')}
            className="relative z-10 inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-sm font-bold cursor-pointer self-start"
          >
            Ouvrir le formulaire App
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="relative overflow-hidden rounded-xl himara-panel-dark-motion text-white border border-[#D4A537]/60 p-7 flex flex-col justify-between gap-6">
          <img
            src="/assets/aistudio/images__51__cef744fd.jpeg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-20 himara-ken-burns pointer-events-none"
          />
          <div className="relative z-10">
            <BookOpen className="w-8 h-8 text-[#D4A537] mb-4" />
            <h2 className="font-display text-2xl font-bold mb-2">
              Publier un livre ou un article (Himara Kiosque)
            </h2>
            <p className="text-sm text-[#CFCBC0] leading-relaxed">
              Livres numériques ou papier, mémoires académiques, livres audio, musique, films,
              œuvres d’art et papeterie avec certificat HIM-DROITS et demande d’ISBN gratuit.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('publish-kiosque')}
            className="relative z-10 inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-sm font-bold cursor-pointer self-start"
          >
            Ouvrir le formulaire Kiosque
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="relative overflow-hidden rounded-xl bg-[#113B2B] text-white border border-[#D4A537]/60 p-7 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <Briefcase className="w-7 h-7 text-[#D4A537]" />
            <h2 className="font-display text-2xl font-bold">
              Publier une offre d&apos;emploi ou postuler (Himara Emplois)
            </h2>
            <p className="text-sm text-[#DCE3DC] leading-relaxed">
              Diffusez vos offres d&apos;emploi et campagnes publicitaires avec affiches, vidéo de
              présentation, site source et e-mail de l&apos;entreprise, ou déposez votre candidature.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('jobs', { jobsTab: 'publish' })}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-sm font-bold cursor-pointer"
            >
              Publier une offre
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('jobs', { jobsTab: 'apply' })}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full border border-white/30 text-white hover:bg-white/10 text-sm font-semibold cursor-pointer"
            >
              Postuler ici
            </button>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl himara-panel-dark-motion text-white border border-[#D4A537]/60 p-7 flex flex-col justify-between gap-6">
          <img
            src="/assets/aistudio/images__52__0eeaf907.jpeg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-20 himara-ken-burns pointer-events-none"
          />
          <div className="relative z-10">
            <CalendarDays className="w-8 h-8 text-[#D4A537] mb-4" />
            <h2 className="font-display text-2xl font-bold mb-2">
              Publier un événement &amp; billetterie (Himara Événement)
            </h2>
            <p className="text-sm text-[#DCE3DC] leading-relaxed">
              Conférences, concerts, formations, galas, salons et événements en ligne : programme,
              affiches, vidéo teaser, places Standard/VIP/VVIP et billets QR Code.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('publish-event')}
            className="relative z-10 inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-sm font-bold cursor-pointer self-start"
          >
            Ouvrir le formulaire Événement
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Custom forms created by Administrator */}
      {customForms.length > 0 && (
        <div className="mb-8 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#17231D] dark:text-white">
            Formulaires personnalisés ajoutés par l’administrateur
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {customForms.map((cf) => (
              <div
                key={cf.id}
                className="rounded-xl himara-panel-motion border border-[#D4A537]/50 p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <FilePlus2 className="w-6 h-6 text-[#113B2B] dark:text-[#D4A537] mb-2" />
                  <h3 className="font-display text-lg font-bold">{cf.title}</h3>
                  <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7] mt-1">
                    {cf.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('publish-custom', { customFormId: cf.id })}
                  className="inline-flex items-center gap-2 min-h-[40px] px-5 py-2 rounded-full bg-[#113B2B] text-white text-xs font-semibold cursor-pointer self-start"
                >
                  Ouvrir ce formulaire
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl himara-panel-motion border border-[#D4A537]/40 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <UserCheck className="w-5 h-5 text-[#113B2B] dark:text-[#D4A537] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-[#17231D] dark:text-white">
              Nouveau créateur ou éditeur ?
            </h3>
            <p className="text-xs text-[#4F5B53] dark:text-[#B4BEB7]">
              Déposez votre demande d’ouverture de boutique vendeur : elle arrive directement dans
              la file d’examen de l’administrateur.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('seller-space')}
          className="min-h-[40px] px-5 py-2 rounded-full border border-[#113B2B] dark:border-[#D4A537] text-[#113B2B] dark:text-[#D4A537] text-xs font-semibold shrink-0 cursor-pointer"
        >
          Devenir vendeur
        </button>
      </div>
    </div>
  );
}
