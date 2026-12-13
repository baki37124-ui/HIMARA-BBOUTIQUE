import { useState } from 'react';
import { Check, ExternalLink, Link2 } from 'lucide-react';
import { copyTextSafely, getLiveBoutiqueUrl, sanitizeExternalUrl } from '../utils/himaraHelpers';
import { OFFICIAL_BOUTIQUE_URL } from '../data/globalLanguagesAndCountries';

export type EmotionKey = 'like' | 'love' | 'fire' | 'clap' | 'idea' | 'wow';

export interface EmotionOption {
  key: EmotionKey;
  emoji: string;
  label: string;
}

export const EMOTION_OPTIONS: EmotionOption[] = [
  { key: 'like', emoji: '👍', label: "J'aime" },
  { key: 'love', emoji: '❤️', label: "J'adore" },
  { key: 'fire', emoji: '🔥', label: 'Top' },
  { key: 'clap', emoji: '👏', label: 'Bravo' },
  { key: 'idea', emoji: '💡', label: 'Utile' },
  { key: 'wow', emoji: '😮', label: 'Waouh' },
];

export type TableauReactionsMap = Record<string, Partial<Record<EmotionKey, number>>>;
export type UserEmotionsMap = Record<string, EmotionKey[]>;

interface TableauActionsBarProps {
  targetId: string;
  permalinkHash: string;
  title: string;
  externalUrl?: string;
  externalLabel?: string;
  counts?: Partial<Record<EmotionKey, number>>;
  userEmotions?: EmotionKey[];
  onToggleEmotion?: (targetId: string, emotion: EmotionKey) => void;
  onOpenInternal?: () => void;
  compact?: boolean;
  darkSurface?: boolean;
}

export function TableauActionsBar({
  targetId,
  permalinkHash,
  title,
  externalUrl,
  externalLabel = 'Lien officiel',
  counts,
  userEmotions = [],
  onToggleEmotion,
  onOpenInternal,
  compact = false,
  darkSurface = false,
}: TableauActionsBarProps) {
  const [copied, setCopied] = useState(false);

  const normalizedHash = permalinkHash.startsWith('#') ? permalinkHash : `#${permalinkHash}`;
  const fullShareUrl = `${getLiveBoutiqueUrl(OFFICIAL_BOUTIQUE_URL)}/${normalizedHash}`;
  const safeExternalUrl = sanitizeExternalUrl(externalUrl);

  const handleCopyLink = async () => {
    const ok = await copyTextSafely(fullShareUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div
      className={`${
        compact
          ? 'pt-2.5'
          : darkSurface
            ? 'pt-3 border-t border-white/15'
            : 'pt-3 border-t border-[#17231D]/10 dark:border-white/10'
      } space-y-2.5`}
    >
      {/* 6 boutons d'émotions différentes */}
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label={`Réactions pour ${title}`}
      >
        {EMOTION_OPTIONS.map((emo) => {
          const isSelected = userEmotions.includes(emo.key);
          const count = Math.max(0, Number(counts?.[emo.key] ?? 0));
          return (
            <button
              key={emo.key}
              type="button"
              onClick={() => onToggleEmotion?.(targetId, emo.key)}
              aria-pressed={isSelected}
              aria-label={`${emo.label} (${count})`}
              title={emo.label}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#D4A537] text-[#17231D] border-[#D4A537] shadow-xs scale-[1.02]'
                  : darkSurface
                    ? 'bg-black/45 text-[#F4F3EB] border-white/20 hover:border-[#D4A537] hover:text-[#D4A537]'
                    : 'bg-white dark:bg-[#13201A] text-[#4F5B53] dark:text-[#CFCBC0] border-[#17231D]/12 dark:border-white/12 hover:border-[#D4A537]/80 hover:text-[#113B2B] dark:hover:text-[#D4A537]'
              }`}
            >
              <span aria-hidden="true" className="leading-none">
                {emo.emoji}
              </span>
              <span className="hidden xl:inline">{emo.label}</span>
              {count > 0 && (
                <span className="font-mono tabular-nums text-[10px] font-bold">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Boutons de lien du tableau */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleCopyLink()}
          title={`Copier le lien direct de ${title}`}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
            copied
              ? 'bg-[#D4A537] text-[#17231D] border-[#D4A537]'
              : darkSurface
                ? 'bg-black/45 text-[#D4A537] border-[#D4A537]/50 hover:border-[#D4A537]'
                : 'bg-[#FAF9F4] dark:bg-[#1A2B23] text-[#113B2B] dark:text-[#D4A537] border-[#D4A537]/45 hover:border-[#D4A537]'
          }`}
        >
          {copied ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
          <span>{copied ? 'Lien copié' : 'Copier le lien'}</span>
        </button>

        <a
          href={normalizedHash}
          onClick={(e) => {
            if (onOpenInternal) {
              e.preventDefault();
              onOpenInternal();
            }
          }}
          title={`Ouvrir le lien direct : ${title}`}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
            darkSurface
              ? 'bg-black/45 text-white border-white/25 hover:border-[#D4A537]'
              : 'bg-[#FAF9F4] dark:bg-[#1A2B23] text-[#17231D] dark:text-[#E7E5DA] border-[#17231D]/15 dark:border-white/15 hover:border-[#D4A537]'
          }`}
        >
          <ExternalLink className="w-3 h-3 text-[#D4A537]" />
          <span>Lien direct</span>
        </a>

        {safeExternalUrl && (
          <a
            href={safeExternalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
              darkSurface
                ? 'bg-[#D4A537]/20 text-[#D4A537] border-[#D4A537]/55 hover:bg-[#D4A537] hover:text-[#17231D]'
                : 'bg-[#113B2B]/10 dark:bg-[#D4A537]/15 text-[#113B2B] dark:text-[#D4A537] border-[#D4A537]/45 hover:bg-[#D4A537] hover:text-[#17231D]'
            }`}
          >
            <ExternalLink className="w-3 h-3" />
            <span>{externalLabel}</span>
          </a>
        )}
      </div>
    </div>
  );
}
