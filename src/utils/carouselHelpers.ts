import type { CarouselBlockConfig } from '../types/himara';

export const CAROUSEL_BLOCKS_PER_VIEW = 6;
export const TABLEAUX_PER_CAROUSEL = 4;

export interface UniformCarouselSpec {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  autoIntervalSec: number;
  backdropUrl: string;
}

const DEFAULT_INTERVALS = [8, 9, 10, 10, 11, 11];

const DEFAULT_BACKDROPS = [
  '/assets/aistudio/images__48__702fcbc2.jpeg',
  '/assets/aistudio/images__52__0eeaf907.jpeg',
  '/assets/aistudio/images__49__16a3c999.jpeg',
  '/assets/aistudio/images__46__987ad6af.jpeg',
  '/assets/aistudio/images__51__cef744fd.jpeg',
  '/assets/aistudio/images__50__9b3cce83.jpeg',
];

const BRANCH_CAROUSEL_TEMPLATES: Record<
  string,
  { badge: string; title: string; subtitle: string }[]
> = {
  app: [
    {
      badge: 'BLOC 01 · APP VVIP À LA UNE',
      title: 'Sélection VVIP & Publications Récentes',
      subtitle: 'Les applications phares et dernières publications de Himara App',
    },
    {
      badge: 'BLOC 02 · APP VIP & CERTIFIÉES',
      title: 'Applications Pro & Entreprises',
      subtitle: 'Outils de gestion, facturation, paie et cliniques vérifiés SHA-256',
    },
    {
      badge: 'BLOC 03 · APP POPULAIRES',
      title: 'Applications les Plus Demandées',
      subtitle: 'Compatibles Android, iPhone (App Store), Windows, macOS et Web',
    },
    {
      badge: 'BLOC 04 · APP NOUVEAUTÉS',
      title: 'Nouvelles Sorties Mobiles & PC',
      subtitle: 'Innovations récentes, utilitaires hors-ligne et services locaux',
    },
    {
      badge: 'BLOC 05 · PRODUCTIVITÉ & GESTION',
      title: 'Commerce, Santé & Éducation',
      subtitle: 'Solutions conçues pour les réseaux bas débit et le paiement Mobile Money',
    },
    {
      badge: 'BLOC 06 · DÉCOUVERTES APP',
      title: 'Sélection Technique & Audio',
      subtitle: 'Création, sécurité des données et navigation hors connexion',
    },
  ],
  kiosque: [
    {
      badge: 'BLOC 01 · KIOSQUE VVIP À LA UNE',
      title: 'Sélection VVIP & Publications Récentes',
      subtitle: 'Ouvrages phares et nouveautés protégés par ISBN-13 et HIM-DROITS',
    },
    {
      badge: 'BLOC 02 · KIOSQUE VIP & ÉDITEURS',
      title: 'Éditions Certifiées & Monographies',
      subtitle: 'Livres professionnels, architecture, droit OHADA et manuels de référence',
    },
    {
      badge: 'BLOC 03 · LIVRES & ESSAIS ISBN',
      title: 'Littérature, Économie & Guides',
      subtitle: 'Formats numériques EPUB, PDF haute résolution et éditions imprimées',
    },
    {
      badge: 'BLOC 04 · MÉMOIRES & RECHERCHE',
      title: 'Thèses Académiques & Ingénierie',
      subtitle: 'Travaux universitaires vérifiés et documentation scientifique',
    },
    {
      badge: 'BLOC 05 · MUSIQUE, AUDIO & FILMS',
      title: 'Albums Studio, Documentaires & Audio',
      subtitle: 'Enregistrements haute fidélité, livres narrés et cinéma indépendant',
    },
    {
      badge: 'BLOC 06 · ARTS & PAPETERIE',
      title: "Œuvres d'Art, Tirages & Coffrets",
      subtitle: 'Collections culturelles numérotées et papeterie officielle Okapi',
    },
  ],
  evenement: [
    {
      badge: 'BLOC 01 · ÉVÉNEMENTS VVIP À LA UNE',
      title: 'Grands Rendez-Vous & Publications Récentes',
      subtitle: 'Sommets, forums internationaux et billetteries QR Code prioritaires',
    },
    {
      badge: 'BLOC 02 · BILLETTERIES VIP & GALAS',
      title: 'Concerts, Soirées & Tables d’Honneur',
      subtitle: 'Accès nominatifs Standard, VIP et VVIP sécurisés par Himara',
    },
    {
      badge: 'BLOC 03 · CONFÉRENCES & BUSINESS',
      title: 'Forums Économiques, Tech & Investisseurs',
      subtitle: 'Rencontres professionnelles à Kinshasa, Lubumbashi, Goma et à l’international',
    },
    {
      badge: 'BLOC 04 · FORMATIONS & ATELIERS',
      title: 'Bootcamps, Masterclasses & Certificats',
      subtitle: 'Sessions pratiques en ligne et en présentiel avec attestation',
    },
    {
      badge: 'BLOC 05 · SALONS & FESTIVALS',
      title: 'Foires du Livre, Arts & Expositions',
      subtitle: 'Rencontres d’auteurs, spectacles vivants et patrimoines culturels',
    },
    {
      badge: 'BLOC 06 · EN LIGNE & HYBRIDE',
      title: 'Webinaires Internationaux & Streaming',
      subtitle: 'Événements accessibles depuis la RDC et partout dans le monde',
    },
  ],
  emplois: [
    {
      badge: 'BLOC 01 · EMPLOIS VVIP À LA UNE',
      title: 'Campagnes VVIP & Dernières Offres',
      subtitle: 'Recrutements prioritaires vérifiés avec affiches et vidéos officielles',
    },
    {
      badge: 'BLOC 02 · OFFRES VIP & CADRES',
      title: 'Postes Stratégiques, Tech & Direction',
      subtitle: 'Ingénierie, gestion de projets, finance et management B2B',
    },
    {
      badge: 'BLOC 03 · CDI & POSTES STABLES',
      title: 'Contrats à Durée Indéterminée',
      subtitle: 'Opportunités durables au sein des entreprises partenaires de Himara',
    },
    {
      badge: 'BLOC 04 · CDD, MISSIONS & FREELANCE',
      title: 'Missions Spécialisées & Contrats Projets',
      subtitle: 'Consultance, développement, terrain commercial et opérations',
    },
    {
      badge: 'BLOC 05 · STAGES & JEUNES TALENTS',
      title: 'Stages Académiques & Premiers Emplois',
      subtitle: 'Édition numérique, communication, assistance et apprentissage',
    },
    {
      badge: 'BLOC 06 · TÉLÉTRAVAIL & INTERNATIONAL',
      title: 'Postes Hybrides, Remote & Toutes Régions',
      subtitle: 'Candidatures sans frais obligatoires, conformes au contrat Himara Emplois',
    },
  ],
};

export function getBranchCarouselSpecs(
  branchId: string,
  branchLabel: string,
  baseBlocks?: CarouselBlockConfig[]
): UniformCarouselSpec[] {
  const templates = BRANCH_CAROUSEL_TEMPLATES[branchId];
  return Array.from({ length: CAROUSEL_BLOCKS_PER_VIEW }).map((_, idx) => {
    const base = baseBlocks?.[idx];
    const tpl = templates?.[idx];
    const interval = base?.autoIntervalSec || DEFAULT_INTERVALS[idx] || 9;
    return {
      id: base?.id || `bloc-${idx + 1}`,
      badge: tpl?.badge || `BLOC 0${idx + 1} · ${branchLabel.toUpperCase()}`,
      title:
        tpl?.title ||
        [
          'Sélection VVIP & Publications Récentes',
          'Sélection VIP & Certifiés',
          'Publications Populaires',
          'Nouveautés de la Branche',
          'Coups de Cœur & Solutions Pro',
          'Découvertes & Catalogue Complet',
        ][idx],
      subtitle:
        tpl?.subtitle ||
        `Quatre grands tableaux présentés deux à deux dans ${branchLabel}.`,
      autoIntervalSec: interval,
      backdropUrl: DEFAULT_BACKDROPS[idx % DEFAULT_BACKDROPS.length],
    };
  });
}

/**
 * Guarantees a multiple of 4 (and at least `minItems` when the source pool has >= 4 entries)
 * so every carousel slide always renders 4 full tableaux (2 on top, 2 on bottom).
 */
export function padCarouselListToFour<T extends { id: string }>(
  primaryList: T[],
  fallbackPool: T[],
  minItems = 8
): T[] {
  const result = [...primaryList];
  const seenIds = new Set(result.map((x) => x.id));

  const targetMin =
    fallbackPool.length >= 4
      ? Math.max(minItems, Math.ceil(Math.max(result.length, 4) / 4) * 4)
      : result.length;

  for (const candidate of fallbackPool) {
    if (result.length >= targetMin) break;
    if (!seenIds.has(candidate.id)) {
      result.push(candidate);
      seenIds.add(candidate.id);
    }
  }

  // If the pool itself has >= 4 items (e.g. 5 or 6 items) and we need exact multiple of 4
  if (result.length >= 4 && result.length % 4 !== 0 && fallbackPool.length > 0) {
    let cursor = 0;
    while (result.length % 4 !== 0 && cursor < fallbackPool.length * 2) {
      result.push(fallbackPool[cursor % fallbackPool.length]);
      cursor += 1;
    }
  }

  // Ensure at least 4 cards on a branch when fallbackPool has items (< 4 items total)
  if (result.length === 0 && fallbackPool.length > 0) {
    return fallbackPool.slice(0, 4);
  }

  return result;
}

export function isNdotoPriorityItem(item: { id: string; title?: string }): boolean {
  return (
    item.id === 'book-ndoto' ||
    (typeof item.title === 'string' && item.title.trim().toLowerCase() === 'ndoto')
  );
}

export function buildUniformBranchCarouselItems<T extends { id: string; title?: string }>(
  blockIndex: number,
  blockId: string,
  allBranchItems: T[],
  getBlockTags: (item: T) => string[],
  isRecentUserItem: (item: T) => boolean
): T[] {
  const getPriorityScore = (item: T) =>
    isNdotoPriorityItem(item) ? 2 : isRecentUserItem(item) ? 1 : 0;

  const sortedPool = [...allBranchItems].sort(
    (a, b) => getPriorityScore(b) - getPriorityScore(a)
  );

  if (sortedPool.length === 0) return [];

  // Offset pool per block so all 6 carousels showcase distinct items cleanly
  const offset = sortedPool.length > 4 ? (blockIndex * 2) % sortedPool.length : 0;
  const rotatedPool =
    offset > 0 ? [...sortedPool.slice(offset), ...sortedPool.slice(0, offset)] : sortedPool;

  const matched = rotatedPool.filter((item) => {
    if (blockIndex === 0 && (isNdotoPriorityItem(item) || isRecentUserItem(item))) return true;
    return getBlockTags(item).includes(blockId);
  });

  const orderedMatched = [...matched].sort(
    (a, b) => getPriorityScore(b) - getPriorityScore(a)
  );

  return padCarouselListToFour(orderedMatched, rotatedPool, 8);
}
