export interface DrcCityEntry {
  name: string;
  province: string;
}

export interface WorldCountryEntry {
  name: string;
  region: string;
  code: string;
}

export const DRC_CITIES: DrcCityEntry[] = [
  { name: 'Kinshasa', province: 'Ville-Province de Kinshasa' },
  { name: 'Lubumbashi', province: 'Haut-Katanga' },
  { name: 'Mbuji-Mayi', province: 'Kasaï-Oriental' },
  { name: 'Kisangani', province: 'Tshopo' },
  { name: 'Goma', province: 'Nord-Kivu' },
  { name: 'Bukavu', province: 'Sud-Kivu' },
  { name: 'Kananga', province: 'Kasaï-Central' },
  { name: 'Kolwezi', province: 'Lualaba' },
  { name: 'Likasi', province: 'Haut-Katanga' },
  { name: 'Matadi', province: 'Kongo-Central' },
  { name: 'Boma', province: 'Kongo-Central' },
  { name: 'Bunia', province: 'Ituri' },
  { name: 'Beni', province: 'Nord-Kivu' },
  { name: 'Butembo', province: 'Nord-Kivu' },
  { name: 'Kikwit', province: 'Kwilu' },
  { name: 'Mbandaka', province: 'Équateur' },
  { name: 'Kindu', province: 'Maniema' },
  { name: 'Tshikapa', province: 'Kasaï' },
  { name: 'Isiro', province: 'Haut-Uélé' },
  { name: 'Kalemie', province: 'Tanganyika' },
  { name: 'Kamina', province: 'Haut-Lomami' },
  { name: 'Uvira', province: 'Sud-Kivu' },
  { name: 'Gemena', province: 'Sud-Ubangi' },
  { name: 'Lisala', province: 'Mongala' },
  { name: 'Mwene-Ditu', province: 'Lomami' },
  { name: 'Bandundu', province: 'Kwilu' },
  { name: 'Kabinda', province: 'Lomami' },
  { name: 'Inongo', province: 'Mai-Ndombe' },
  { name: 'Boende', province: 'Tshuapa' },
  { name: 'Lusambo', province: 'Sankuru' },
  { name: 'Bumba', province: 'Mongala' },
  { name: 'Zongo', province: 'Sud-Ubangi' },
  { name: 'Kenge', province: 'Kwango' },
  { name: 'Buta', province: 'Bas-Uélé' },
  { name: 'Gbadolite', province: 'Nord-Ubangi' },
  { name: 'Moanda', province: 'Kongo-Central' },
  { name: 'Kasumbalesa', province: 'Haut-Katanga' },
  { name: 'Fungurume', province: 'Lualaba' },
];

export const WORLD_COUNTRIES: WorldCountryEntry[] = [
  { name: 'RD Congo', region: 'Afrique Centrale', code: 'CD' },
  { name: 'France', region: 'Europe', code: 'FR' },
  { name: 'États-Unis', region: 'Amérique du Nord', code: 'US' },
  { name: 'Canada', region: 'Amérique du Nord', code: 'CA' },
  { name: 'Belgique', region: 'Europe', code: 'BE' },
  { name: 'Suisse', region: 'Europe', code: 'CH' },
  { name: 'Royaume-Uni', region: 'Europe', code: 'GB' },
  { name: 'Allemagne', region: 'Europe', code: 'DE' },
  { name: 'Espagne', region: 'Europe', code: 'ES' },
  { name: 'Italie', region: 'Europe', code: 'IT' },
  { name: 'Portugal', region: 'Europe', code: 'PT' },
  { name: 'Pays-Bas', region: 'Europe', code: 'NL' },
  { name: 'Brésil', region: 'Amérique du Sud', code: 'BR' },
  { name: 'Mexique', region: 'Amérique du Nord', code: 'MX' },
  { name: 'Argentine', region: 'Amérique du Sud', code: 'AR' },
  { name: 'Colombie', region: 'Amérique du Sud', code: 'CO' },
  { name: 'Japon', region: 'Asie', code: 'JP' },
  { name: 'Chine', region: 'Asie', code: 'CN' },
  { name: 'Corée du Sud', region: 'Asie', code: 'KR' },
  { name: 'Inde', region: 'Asie', code: 'IN' },
  { name: 'Singapour', region: 'Asie', code: 'SG' },
  { name: 'Émirats arabes unis', region: 'Moyen-Orient', code: 'AE' },
  { name: 'Arabie saoudite', region: 'Moyen-Orient', code: 'SA' },
  { name: 'Afrique du Sud', region: 'Afrique Australe', code: 'ZA' },
  { name: 'Côte d’Ivoire', region: 'Afrique de l’Ouest', code: 'CI' },
  { name: 'Sénégal', region: 'Afrique de l’Ouest', code: 'SN' },
  { name: 'Maroc', region: 'Afrique du Nord', code: 'MA' },
  { name: 'Algérie', region: 'Afrique du Nord', code: 'DZ' },
  { name: 'Tunisie', region: 'Afrique du Nord', code: 'TN' },
  { name: 'Égypte', region: 'Afrique du Nord', code: 'EG' },
  { name: 'Nigeria', region: 'Afrique de l’Ouest', code: 'NG' },
  { name: 'Ghana', region: 'Afrique de l’Ouest', code: 'GH' },
  { name: 'Kenya', region: 'Afrique de l’Est', code: 'KE' },
  { name: 'Éthiopie', region: 'Afrique de l’Est', code: 'ET' },
  { name: 'Rwanda', region: 'Afrique Centrale & Est', code: 'RW' },
  { name: 'Burundi', region: 'Afrique Centrale & Est', code: 'BI' },
  { name: 'Ouganda', region: 'Afrique de l’Est', code: 'UG' },
  { name: 'Tanzanie', region: 'Afrique de l’Est', code: 'TZ' },
  { name: 'Angola', region: 'Afrique Centrale & Australe', code: 'AO' },
  { name: 'Zambie', region: 'Afrique Australe', code: 'ZM' },
  { name: 'Congo-Brazzaville', region: 'Afrique Centrale', code: 'CG' },
  { name: 'Cameroun', region: 'Afrique Centrale', code: 'CM' },
  { name: 'Gabon', region: 'Afrique Centrale', code: 'GA' },
  { name: 'Australie', region: 'Océanie', code: 'AU' },
  { name: 'Nouvelle-Zélande', region: 'Océanie', code: 'NZ' },
  { name: 'Turquie', region: 'Eurasie', code: 'TR' },
  { name: 'Pologne', region: 'Europe', code: 'PL' },
  { name: 'Suède', region: 'Europe', code: 'SE' },
  { name: 'Norvège', region: 'Europe', code: 'NO' },
  { name: 'Indonésie', region: 'Asie', code: 'ID' },
  { name: 'Vietnam', region: 'Asie', code: 'VN' },
  { name: 'Thaïlande', region: 'Asie', code: 'TH' },
  { name: 'Malaisie', region: 'Asie', code: 'MY' },
  { name: 'Chili', region: 'Amérique du Sud', code: 'CL' },
  { name: 'Pérou', region: 'Amérique du Sud', code: 'PE' },
];

export const NATIONAL_DRC_LANGUAGES = ['Lingala', 'Swahili', 'Kikongo', 'Tshiluba'] as const;

export const INTERNATIONAL_LANGUAGES = [
  'Français',
  'Anglais',
  'Espagnol',
  'Portugais',
  'Arabe',
  'Chinois',
  'Allemand',
  'Italien',
  'Russe',
  'Japonais',
  'Coréen',
  'Hindi',
  'Néerlandais',
  'Turc',
] as const;

export const OFFICIAL_BOUTIQUE_URL =
  typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin
    : '';

export const DASHBOARD_AMBIENT_VIDEOS = [
  {
    id: 'vid-peacenova',
    title: 'Pluie & Sérénité Créative',
    subtitle: 'Travail nocturne, concentration et vision digitale — Himara Studio',
    src: '/assets/aistudio/Peacenova.1.ai_--_______Rain_outside__peace_inside__and_dreams_on_my_screen._____sharemark_60f82707.mp4',
  },
  {
    id: 'vid-night-aesthetic',
    title: 'Ambiance Nocturne & Lecture',
    subtitle: 'Inspiration tardive sous la pleine lune — Himara Kiosque & App',
    src: '/assets/aistudio/Late_night_doom_scrolling_hits_different___peaceful_asthetic__Nostalgia__trending__reels__viral_7744c455.mp4',
  },
];
