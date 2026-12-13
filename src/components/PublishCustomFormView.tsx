import { useState, type FormEvent } from 'react';
import { ArrowLeft, BookCheck, CheckCircle2, FileUp, RefreshCw } from 'lucide-react';
import type {
  CustomFormDefinition,
  FormFieldConfig,
  HeroGallerySlide,
  PageRoute,
  StoreItem,
} from '../types/himara';
import { computeFileSha256, generateFreeIsbn13 } from '../utils/himaraHelpers';
import { DynamicAdminFieldInput, GreenShowcaseUploader } from './GreenShowcaseUploader';
import { LegalSignatureClauseBox, type LegalContractSlug } from './LegalSignatureClauseBox';

interface PublishCustomFormViewProps {
  formDef: CustomFormDefinition;
  fields: FormFieldConfig[];
  onSubmitItem: (item: StoreItem) => void;
  onAddHeroGallerySlides?: (slides: HeroGallerySlide[]) => void;
  onNavigate: (route: PageRoute, opts?: { legalSlug?: string }) => void;
}

export function PublishCustomFormView({
  formDef,
  fields,
  onSubmitItem,
  onAddHeroGallerySlides,
  onNavigate,
}: PublishCustomFormViewProps) {
  const [title, setTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [price, setPrice] = useState('15');
  const [summary, setSummary] = useState('');
  const [isbn, setIsbn] = useState(() => generateFreeIsbn13());
  const [articleFileName, setArticleFileName] = useState('');
  const [articleFileSizeMb, setArticleFileSizeMb] = useState('');
  const [articleFileSha256, setArticleFileSha256] = useState('');
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [greenSlides, setGreenSlides] = useState<HeroGallerySlide[]>([]);
  const [pushToHero, setPushToHero] = useState(true);
  const [accepted, setAccepted] = useState(false);

  const formFields = fields.filter((f) => f.formTarget === formDef.id);
  const inputClass =
    'w-full h-10 px-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !creator.trim() || !accepted) return;

    if (pushToHero && greenSlides.length > 0 && onAddHeroGallerySlides) {
      onAddHeroGallerySlides(greenSlides);
    }

    const numPrice = Math.max(0, Number(price) || 0);
    const assignedIsbn = isbn.trim() || generateFreeIsbn13();
    const newItem: StoreItem = {
      id: `custom-item-${Date.now()}`,
      code: title.trim().slice(0, 2).toUpperCase(),
      title: title.trim(),
      category: formDef.title,
      branch: formDef.targetBranchId,
      blocks: ['bloc-1-vvip'],
      creator: creator.trim(),
      country: 'RD Congo',
      priceUsd: numPrice,
      priceLabel: numPrice === 0 ? 'Gratuit' : `${numPrice.toFixed(2).replace('.', ',')} $`,
      status: 'Publié',
      summary: summary.trim() || formDef.description,
      description:
        summary.trim() +
        (Object.keys(fieldValues).length > 0
          ? '\n\n' +
            formFields
              .map((f) => `${f.label} : ${fieldValues[f.id] ?? 'Non renseigné'}`)
              .join(' · ')
          : ''),
      versionOrYear: '2026',
      sha256OrIsbn: assignedIsbn,
      commissionRate: 15,
      rating: 5.0,
      reviewCount: 0,
      downloadLabel: articleFileName
        ? `Télécharger ${articleFileName}${articleFileSizeMb ? ` (${articleFileSizeMb} Mo)` : ''}`
        : `Accéder à ${title.trim()}`,
      accentTone: '#113B2B',
      coverImageUrl: greenSlides[0]?.src,
      galleryImages: greenSlides.map((s) => s.src),
      technicalSpecs: {
        ISBN_Gratuit: assignedIsbn,
        ...(articleFileName ? { Fichier_Article: articleFileName } : {}),
        ...(articleFileSizeMb ? { Taille_Mo: articleFileSizeMb } : {}),
        ...(articleFileSha256 ? { SHA256_Fichier: articleFileSha256 } : {}),
      },
      reviews: [],
    };
    onSubmitItem(newItem);
  };

  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-8 py-10 pb-20">
      <button
        type="button"
        onClick={() => onNavigate('publish-select')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#113B2B] dark:text-[#D4A537] hover:underline mb-4 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Retour aux formulaires
      </button>

      <div className="rounded-xl himara-panel-motion border border-[#D4A537]/50 overflow-hidden">
        <div className="himara-panel-dark-motion text-white px-6 py-4">
          <h1 className="font-display text-2xl font-bold">{formDef.title}</h1>
          <p className="text-xs text-[#DCE3DC] mt-1">{formDef.description}</p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* ISBN GRATUIT attribué automatiquement */}
          <div className="rounded-xl himara-panel-dark-motion text-white border border-[#D4A537] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <BookCheck className="w-5 h-5 text-[#D4A537] shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold text-[#D4A537]">
                  ISBN GRATUIT attribué automatiquement · 0 $
                </div>
                <div className="font-mono text-sm font-bold text-white mt-0.5">{isbn}</div>
                <div className="text-[11px] text-[#DCE3DC]">
                  Inclus gratuitement pour chaque article, document ou ouvrage publié.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsbn(generateFreeIsbn13())}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Générer un autre ISBN
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Titre *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Créateur / Prestataire *</label>
              <input
                type="text"
                required
                value={creator}
                onChange={(e) => setCreator(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Prix (USD)</label>
              <input
                type="number"
                min={0}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Présentation *</label>
            <textarea
              rows={3}
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full p-3 rounded-lg border border-[#17231D]/20 dark:border-white/20 bg-[#FAF9F4] dark:bg-[#1A2B23] text-sm"
            />
          </div>

          {/* Espace d'importation du fichier de l'article */}
          <div className="rounded-xl border border-dashed border-[#113B2B]/50 dark:border-[#D4A537]/60 himara-panel-soft-motion p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#113B2B] dark:text-[#D4A537]">
                <FileUp className="w-4 h-4 shrink-0" />
                <span>Espace d’importation du fichier de l’article *</span>
              </div>
              <span className="text-[11px] font-mono text-[#5B675F] dark:text-[#B4BEB7]">
                PDF, EPUB, DOCX, APK, ZIP, EXE, MP3, MP4 · 500 Mo max
              </span>
            </div>
            <input
              type="file"
              accept=".pdf,.epub,.docx,.doc,.odt,.txt,.apk,.aab,.zip,.exe,.msi,.dmg,.mp3,.m4a,.mp4,.pptx,.xlsx"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setArticleFileName(f.name);
                const { sha256, sizeMb } = await computeFileSha256(f);
                setArticleFileSizeMb(sizeMb);
                setArticleFileSha256(sha256);
              }}
              className="text-xs block w-full cursor-pointer"
            />
            {articleFileName ? (
              <div className="text-xs font-semibold text-[#113B2B] dark:text-[#D4A537] break-all">
                Fichier importé : {articleFileName} ({articleFileSizeMb} Mo)
                {articleFileSha256 && (
                  <span className="block font-mono text-[10px] text-[#5B675F] dark:text-[#B4BEB7] mt-0.5">
                    SHA-256 : {articleFileSha256}
                  </span>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
                Déposez le fichier principal livré au client après commande.
              </p>
            )}
          </div>

          <GreenShowcaseUploader
            slides={greenSlides}
            onChangeSlides={setGreenSlides}
            pushToHeroSpace={pushToHero}
            onTogglePushToHero={setPushToHero}
          />

          {formFields.map((field) => (
            <div key={field.id}>
              <label className="block text-xs font-bold mb-1">
                {field.label} {field.required ? '*' : ''} ({field.type})
              </label>
              <DynamicAdminFieldInput
                field={field}
                value={fieldValues[field.id] ?? ''}
                onChange={(val) =>
                  setFieldValues((prev) => ({ ...prev, [field.id]: val }))
                }
                inputClass={inputClass}
              />
            </div>
          ))}

          {(() => {
            const branchMap: Record<string, { slug: LegalContractSlug; label: string }> = {
              app: { slug: 'contrat-partenariat-app', label: 'Contrat Partenariat Himara App' },
              evenement: {
                slug: 'contrat-partenariat-evenement',
                label: 'Contrat Partenariat Himara Événement',
              },
              emplois: {
                slug: 'contrat-partenariat-emplois',
                label: 'Contrat Partenariat Himara Emplois',
              },
            };
            const contract = branchMap[formDef.targetBranchId] ?? {
              slug: 'contrat-partenariat-kiosque' as LegalContractSlug,
              label: 'Contrat Partenariat Himara Kiosque',
            };
            return (
              <LegalSignatureClauseBox
                checked={accepted}
                onChange={setAccepted}
                contractSlug={contract.slug}
                contractLabel={contract.label}
                onOpenLegal={(slug) => onNavigate('legal', { legalSlug: slug })}
              />
            );
          })()}

          <button
            type="submit"
            className="inline-flex items-center gap-2 min-h-[42px] px-6 py-2 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Soumettre dans la boutique
          </button>
        </form>
      </div>
    </div>
  );
}
