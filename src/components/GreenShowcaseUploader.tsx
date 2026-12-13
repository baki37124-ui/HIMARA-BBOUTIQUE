import { useState } from 'react';
import { ImagePlus, Sparkles, Trash2 } from 'lucide-react';
import type { FormFieldConfig, HeroGallerySlide } from '../types/himara';
import { readImageAsDataUrl } from '../utils/himaraHelpers';

interface GreenShowcaseUploaderProps {
  slides: HeroGallerySlide[];
  onChangeSlides: (next: HeroGallerySlide[]) => void;
  pushToHeroSpace: boolean;
  onTogglePushToHero: (next: boolean) => void;
  title?: string;
}

export function GreenShowcaseUploader({
  slides,
  onChangeSlides,
  pushToHeroSpace,
  onTogglePushToHero,
  title = 'Espace vert vitrine · Ajouter des images',
}: GreenShowcaseUploaderProps) {
  const [urlInput, setUrlInput] = useState('');
  const [captionInput, setCaptionInput] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setLoading(true);
    try {
      const added: HeroGallerySlide[] = [];
      for (const file of Array.from(files).slice(0, 8)) {
        const dataUrl = await readImageAsDataUrl(file);
        added.push({
          src: dataUrl,
          caption: captionInput.trim() || file.name.replace(/\.[^.]+$/, ''),
        });
      }
      onChangeSlides([...slides, ...added]);
      setCaptionInput('');
    } finally {
      setLoading(false);
    }
  };

  const handleAddUrl = () => {
    const clean = urlInput.trim();
    if (!clean) return;
    onChangeSlides([
      ...slides,
      { src: clean, caption: captionInput.trim() || 'Visuel Himara Boutique' },
    ]);
    setUrlInput('');
    setCaptionInput('');
  };

  return (
    <div className="rounded-xl bg-[#113B2B] text-[#F4F3EB] border border-[#D4A537]/60 p-5 md:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#D4A537] shrink-0" />
          <h3 className="font-display text-base md:text-lg font-bold text-white">{title}</h3>
        </div>
        <span className="text-[11px] font-mono text-[#D4A537]">
          {slides.length} image(s) prête(s)
        </span>
      </div>

      <p className="text-xs text-[#DCE3DC] leading-relaxed">
        Ajoutez vos propres images directement dans cet espace vert : elles illustrent votre fiche
        produit et peuvent être exposées dans l’espace vert d’accueil de la boutique.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-4">
          <label className="block text-[11px] font-bold text-[#D4A537] mb-1">
            Légende de l’image (facultatif)
          </label>
          <input
            type="text"
            value={captionInput}
            onChange={(e) => setCaptionInput(e.target.value)}
            placeholder="Ex. Aperçu écran principal"
            className="w-full h-10 px-3 rounded-lg border border-white/20 bg-black/25 text-xs text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#D4A537]"
          />
        </div>

        <div className="md:col-span-5">
          <label className="block text-[11px] font-bold text-[#D4A537] mb-1">
            Ou adresse d’image (URL)
          </label>
          <div className="flex gap-2">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://..."
              className="flex-1 h-10 px-3 rounded-lg border border-white/20 bg-black/25 text-xs text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#D4A537]"
            />
            <button
              type="button"
              onClick={handleAddUrl}
              className="h-10 px-3.5 rounded-lg border border-[#D4A537] text-[#D4A537] hover:bg-[#D4A537] hover:text-[#17231D] text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              Ajouter URL
            </button>
          </div>
        </div>

        <div className="md:col-span-3">
          <label className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 rounded-lg bg-[#D4A537] hover:bg-[#C29327] text-[#17231D] text-xs font-bold cursor-pointer transition-colors">
            <ImagePlus className="w-4 h-4 shrink-0" />
            <span>{loading ? 'Chargement...' : 'Choisir des images'}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => void handleFilesSelected(e.target.files)}
            />
          </label>
        </div>
      </div>

      {slides.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {slides.map((slide, idx) => (
            <div
              key={`${slide.src.slice(0, 32)}-${idx}`}
              className="relative group rounded-lg overflow-hidden border border-[#D4A537]/50 bg-black/30 aspect-[16/10]"
            >
              <img
                src={slide.src}
                alt={slide.caption}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-black/70 px-2 py-1 text-[10px] text-white truncate">
                {slide.caption}
              </div>
              <button
                type="button"
                onClick={() => onChangeSlides(slides.filter((_, i) => i !== idx))}
                aria-label={`Retirer ${slide.caption}`}
                className="absolute top-1.5 right-1.5 p-1 rounded-full bg-red-700/90 text-white hover:bg-red-600 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <label className="inline-flex items-center gap-2 text-xs text-[#E7E5DA] cursor-pointer pt-1">
        <input
          type="checkbox"
          checked={pushToHeroSpace}
          onChange={(e) => onTogglePushToHero(e.target.checked)}
          className="accent-[#D4A537]"
        />
        <span>Publier aussi ces images dans l’espace vert d’accueil de la boutique</span>
      </label>
    </div>
  );
}

interface DynamicAdminFieldInputProps {
  field: FormFieldConfig;
  value: string;
  onChange: (next: string) => void;
  inputClass: string;
}

export function DynamicAdminFieldInput({
  field,
  value,
  onChange,
  inputClass,
}: DynamicAdminFieldInputProps) {
  if (field.type === 'Image' || field.type === 'Image (multi)') {
    const multiple = field.type === 'Image (multi)';
    return (
      <div className="space-y-2">
        <input
          type="file"
          accept="image/*"
          multiple={multiple}
          onChange={async (e) => {
            const files = e.target.files;
            if (!files || files.length === 0) return;
            if (multiple) {
              onChange(`${files.length} image(s) : ${Array.from(files).map((f) => f.name).join(', ')}`);
            } else {
              const dataUrl = await readImageAsDataUrl(files[0]);
              onChange(dataUrl);
            }
          }}
          className="text-xs block w-full"
        />
        {value.startsWith('data:image/') ? (
          <img src={value} alt={field.label} className="h-16 rounded-lg border border-[#D4A537]/50 object-cover" />
        ) : (
          <span className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">
            {value || (multiple ? 'Plusieurs images JPG/PNG' : 'Image JPG/PNG')}
          </span>
        )}
      </div>
    );
  }

  if (field.type === 'Fichier' || field.type === 'Vidéo') {
    const accept = field.type === 'Vidéo' ? 'video/*' : '.pdf,.docx,.doc,.odt,.zip,.apk,.aab,.exe,.dmg,.deb,.epub';
    return (
      <div className="space-y-1">
        <input
          type="file"
          accept={accept}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              const sizeMb = (f.size / (1024 * 1024)).toFixed(2);
              onChange(`${f.name} (${sizeMb} Mo)`);
            }
          }}
          className="text-xs block w-full"
        />
        <span className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7]">{value || 'Aucun fichier sélectionné'}</span>
      </div>
    );
  }

  if (field.type === 'Liste' && field.options) {
    const opts = field.options
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        <option value="">Sélectionner…</option>
        {opts.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  }

  return (
    <input
      type={
        field.type === 'Nombre'
          ? 'number'
          : field.type === 'Date'
            ? 'date'
            : field.type === 'Lien'
              ? 'url'
              : 'text'
      }
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.placeholder || ''}
      className={inputClass}
    />
  );
}
