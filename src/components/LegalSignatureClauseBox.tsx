import { useState } from 'react';
import { Download, FileText, ShieldCheck } from 'lucide-react';
import {
  CHARTER_LEGAL_PAGES,
  OFFICIAL_LEGAL_CHECKBOX_LABEL,
} from '../data/himaraLegalCharter';
import {
  downloadCompleteLegalPackPdf,
  downloadLegalPagePdf,
} from '../utils/himaraPdfGenerator';

export type LegalContractSlug =
  | 'contrat-achat-vente'
  | 'contrat-partenariat-app'
  | 'contrat-partenariat-kiosque'
  | 'contrat-partenariat-emplois'
  | 'contrat-partenariat-evenement';

interface LegalSignatureClauseBoxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  contractSlug: LegalContractSlug;
  contractLabel: string;
  onOpenLegal?: (slug: string) => void;
  darkSurface?: boolean;
  required?: boolean;
  highlightError?: boolean;
  boxId?: string;
}

export function LegalSignatureClauseBox({
  checked,
  onChange,
  contractSlug,
  contractLabel,
  onOpenLegal,
  darkSurface = false,
  required = true,
  highlightError = false,
  boxId,
}: LegalSignatureClauseBoxProps) {
  const [busyDoc, setBusyDoc] = useState<string | null>(null);

  const handleDownloadSlug = async (slug: string) => {
    const page = CHARTER_LEGAL_PAGES.find((p) => p.slug === slug);
    if (!page) return;
    setBusyDoc(slug);
    try {
      await downloadLegalPagePdf(page);
    } finally {
      setBusyDoc(null);
    }
  };

  const handleDownloadPack = async () => {
    setBusyDoc('pack');
    try {
      await downloadCompleteLegalPackPdf(CHARTER_LEGAL_PAGES);
    } finally {
      setBusyDoc(null);
    }
  };

  return (
    <div
      id={boxId}
      className={`rounded-xl border p-4 space-y-3 transition-all ${
        highlightError && !checked
          ? 'border-red-500 ring-2 ring-red-500/40 bg-red-50/70 dark:bg-red-950/25 text-[#17231D] dark:text-[#F4F3EB]'
          : darkSurface
            ? 'bg-black/35 border-[#D4A537]/60 text-white'
            : 'bg-[#FAF9F4] dark:bg-[#1A2B23] border-[#D4A537]/60 text-[#17231D] dark:text-[#F4F3EB]'
      }`}
    >
      <div className="flex items-center gap-2 text-xs font-bold text-[#113B2B] dark:text-[#D4A537]">
        <ShieldCheck className="w-4 h-4 shrink-0 text-[#D4A537]" />
        <span className={darkSurface ? 'text-[#D4A537]' : ''}>
          Engagement juridique obligatoire (Signature électronique par case à cocher)
        </span>
      </div>

      <label
        className={`flex items-start gap-3 p-2.5 rounded-lg border text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
          checked
            ? 'border-[#113B2B]/50 bg-[#113B2B]/5 dark:border-[#D4A537]/60 dark:bg-[#D4A537]/10'
            : 'border-[#D4A537]/40 hover:border-[#D4A537]'
        }`}
      >
        <input
          type="checkbox"
          checked={checked}
          required={required}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 w-5 h-5 accent-[#113B2B] shrink-0 cursor-pointer"
        />
        <span>{OFFICIAL_LEGAL_CHECKBOX_LABEL}</span>
      </label>

      <p
        className={`text-[11px] leading-relaxed ${
          darkSurface ? 'text-[#DCE3DC]' : 'text-[#4F5B53] dark:text-[#B4BEB7]'
        }`}
      >
        Cette case cochée remplace la signature manuscrite et vaut adhésion au{' '}
        <strong>Règlement intérieur général</strong> (applicable à tous sans exception) ainsi
        qu’au <strong>{contractLabel}</strong>, conformes aux lois nationales (RDC / OHADA) et
        internationales.
      </p>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          disabled={busyDoc !== null}
          onClick={() => void handleDownloadSlug('reglement-interieur')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer border transition-colors ${
            darkSurface
              ? 'border-[#D4A537]/60 text-[#D4A537] hover:bg-white/10'
              : 'border-[#113B2B]/40 dark:border-[#D4A537]/60 text-[#113B2B] dark:text-[#D4A537] hover:bg-[#113B2B]/5'
          }`}
        >
          <Download className="w-3 h-3" />
          {busyDoc === 'reglement-interieur' ? 'PDF...' : 'Règlement intérieur (PDF)'}
        </button>

        <button
          type="button"
          disabled={busyDoc !== null}
          onClick={() => void handleDownloadSlug(contractSlug)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer border transition-colors ${
            darkSurface
              ? 'border-[#D4A537]/60 text-[#D4A537] hover:bg-white/10'
              : 'border-[#113B2B]/40 dark:border-[#D4A537]/60 text-[#113B2B] dark:text-[#D4A537] hover:bg-[#113B2B]/5'
          }`}
        >
          <Download className="w-3 h-3" />
          {busyDoc === contractSlug ? 'PDF...' : `${contractLabel} (PDF)`}
        </button>

        <button
          type="button"
          disabled={busyDoc !== null}
          onClick={() => void handleDownloadPack()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer bg-[#D4A537] text-[#17231D] hover:opacity-95"
        >
          <FileText className="w-3 h-3" />
          {busyDoc === 'pack' ? 'Génération...' : 'Pack complet (PDF)'}
        </button>

        {onOpenLegal && (
          <button
            type="button"
            onClick={() => onOpenLegal(contractSlug)}
            className={`text-[11px] underline ml-auto cursor-pointer ${
              darkSurface ? 'text-[#DCE3DC]' : 'text-[#113B2B] dark:text-[#D4A537]'
            }`}
          >
            Consulter en ligne
          </button>
        )}
      </div>
    </div>
  );
}
