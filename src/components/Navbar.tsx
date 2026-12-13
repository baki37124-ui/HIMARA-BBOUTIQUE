import { useState } from 'react';
import {
  Search,
  ShoppingBag,
  Home,
  Smartphone,
  BookOpen,
  PlusCircle,
  LifeBuoy,
  Briefcase,
  Menu,
  X,
} from 'lucide-react';
import type {
  BranchDefinition,
  DesignConfig,
  PageRoute,
  StoreItem,
  SystemConfig,
} from '../types/himara';
import { HIMARA_LOGO_PATH } from '../data/himaraInitialData';
import { formatStorePrice } from '../utils/formatPrice';
import { ResilientImage } from './ResilientImage';

interface NavbarProps {
  activeRoute: PageRoute;
  activeBranchId: string;
  branches: BranchDefinition[];
  items?: StoreItem[];
  onNavigate: (route: PageRoute, opts?: { branchId?: string; itemId?: string }) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  cartCount: number;
  currentRole: string;
  system: SystemConfig;
  design: DesignConfig;
}

export function Navbar({
  activeRoute,
  activeBranchId,
  branches,
  items = [],
  onNavigate,
  searchQuery,
  onSearchChange,
  cartCount,
  currentRole,
  system,
  design,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const visibleBranches = branches.filter((b) => b.visible);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const instantMatches =
    trimmedQuery.length > 0
      ? items
          .filter(
            (it) =>
              (!it.status || it.status === 'Publié') &&
              (it.title.toLowerCase().includes(trimmedQuery) ||
                (it.subtitle ?? '').toLowerCase().includes(trimmedQuery) ||
                it.category.toLowerCase().includes(trimmedQuery) ||
                it.creator.toLowerCase().includes(trimmedQuery) ||
                it.country.toLowerCase().includes(trimmedQuery) ||
                it.sha256OrIsbn.toLowerCase().includes(trimmedQuery))
          )
          .slice(0, 6)
      : [];

  const getBranchRoute = (branchId: string): PageRoute => {
    if (branchId === 'app') return 'app-branch';
    if (branchId === 'kiosque') return 'kiosque-branch';
    if (branchId === 'evenement') return 'event-branch';
    return 'custom-branch';
  };

  const isBranchActive = (branchId: string) => {
    if (branchId === 'app') return activeRoute === 'app-branch';
    if (branchId === 'kiosque') return activeRoute === 'kiosque-branch';
    if (branchId === 'evenement') return activeRoute === 'event-branch';
    return activeRoute === 'custom-branch' && activeBranchId === branchId;
  };

  const isPublishRoute =
    activeRoute === 'publish-select' ||
    activeRoute === 'publish-app' ||
    activeRoute === 'publish-kiosque' ||
    activeRoute === 'publish-event' ||
    activeRoute === 'publish-custom';

  const navigateAndClose = (
    route: PageRoute,
    opts?: { branchId?: string; itemId?: string }
  ) => {
    setMobileMenuOpen(false);
    setSearchFocused(false);
    onNavigate(route, opts);
  };

  return (
    <>
      <header
        className="sticky top-0 z-40 text-[#F4F3EB] border-b"
        style={{
          backgroundColor: design.primaryHex || '#113B2B',
          borderColor: `${design.accentHex || '#D4A537'}40`,
        }}
      >
        <div className="w-full px-3 sm:px-5 lg:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3 lg:gap-4">
          {/* Logo au coin supérieur gauche + Navigation principale */}
          <div className="flex items-center gap-3 xl:gap-6 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => navigateAndClose('home')}
              className="flex items-center gap-2 min-w-0 shrink cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A537] rounded-md"
            >
              <ResilientImage
                src={HIMARA_LOGO_PATH}
                alt="Logo Himara Group Okapi"
                fallbackTitle="H"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border border-[#D4A537]/70 shrink-0"
              />
              <div className="min-w-0 text-left">
                <span className="font-display text-xs sm:text-base xl:text-lg font-bold tracking-tight text-white truncate block leading-tight">
                  {system.brandTitle}
                </span>
                <span className="text-[9px] sm:text-[10px] font-medium tracking-wide text-[#D4A537] truncate block leading-tight">
                  L&apos;Okapi du monde
                </span>
              </div>
            </button>

            <nav
              aria-label="Navigation principale"
              className="hidden lg:flex items-center gap-2.5 xl:gap-4 text-xs xl:text-sm font-medium"
            >
              <button
                type="button"
                onClick={() => navigateAndClose('home')}
                style={
                  activeRoute === 'home'
                    ? {
                        color: design.accentHex || '#D4A537',
                        borderColor: design.accentHex || '#D4A537',
                      }
                    : undefined
                }
                className={`py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A537] ${
                  activeRoute === 'home'
                    ? ''
                    : 'text-[#E7E5DA] border-transparent hover:text-white'
                }`}
              >
                Accueil
              </button>

              {visibleBranches.map((branch) => {
                const active = isBranchActive(branch.id);
                return (
                  <button
                    key={branch.id}
                    type="button"
                    onClick={() =>
                      navigateAndClose(getBranchRoute(branch.id), { branchId: branch.id })
                    }
                    style={
                      active
                        ? {
                            color: design.accentHex || '#D4A537',
                            borderColor: design.accentHex || '#D4A537',
                          }
                        : undefined
                    }
                    className={`py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A537] ${
                      active ? '' : 'text-[#E7E5DA] border-transparent hover:text-white'
                    }`}
                  >
                    {branch.name}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => navigateAndClose('publish-select')}
                style={
                  isPublishRoute
                    ? {
                        color: design.accentHex || '#D4A537',
                        borderColor: design.accentHex || '#D4A537',
                      }
                    : undefined
                }
                className={`py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A537] ${
                  isPublishRoute ? '' : 'text-[#E7E5DA] border-transparent hover:text-white'
                }`}
              >
                Publier
              </button>

              <button
                type="button"
                onClick={() => navigateAndClose('jobs')}
                style={
                  activeRoute === 'jobs'
                    ? {
                        color: design.accentHex || '#D4A537',
                        borderColor: design.accentHex || '#D4A537',
                      }
                    : undefined
                }
                className={`py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A537] ${
                  activeRoute === 'jobs' ? '' : 'text-[#E7E5DA] border-transparent hover:text-white'
                }`}
              >
                Emplois
              </button>

              <button
                type="button"
                onClick={() => navigateAndClose('help-center')}
                style={
                  activeRoute === 'help-center'
                    ? {
                        color: design.accentHex || '#D4A537',
                        borderColor: design.accentHex || '#D4A537',
                      }
                    : undefined
                }
                className={`py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A537] ${
                  activeRoute === 'help-center'
                    ? ''
                    : 'text-[#E7E5DA] border-transparent hover:text-white'
                }`}
              >
                Centre d&apos;aide
              </button>
            </nav>
          </div>

          {/* Search + Actions */}
          <div className="flex items-center gap-2 md:gap-2.5 shrink-0">
            {system.showHeaderSearch !== false && (
              <div className="relative hidden sm:block w-44 md:w-52 lg:w-44 xl:w-64">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (trimmedQuery.length > 0) {
                      navigateAndClose('app-branch');
                    }
                  }}
                >
                  <Search className="w-4 h-4 text-[#526058] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                    onChange={(e) => {
                      onSearchChange(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder="Rechercher apps, livres, pays…"
                    aria-label="Rechercher dans la boutique"
                    className="w-full h-10 pl-9 pr-8 rounded-full bg-[#F4F3EB] text-[#17231D] placeholder:text-[#5E6B63] text-sm border border-[#D4A537]/40 focus:outline-none focus:ring-2 focus:ring-[#D4A537]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      aria-label="Effacer la recherche"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#526058] hover:text-[#113B2B] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </form>

                {searchFocused && trimmedQuery.length > 0 && (
                  <div className="absolute right-0 mt-2 w-80 rounded-xl bg-white dark:bg-[#14221C] text-[#17231D] dark:text-white border border-[#D4A537] shadow-2xl overflow-hidden z-50">
                    {instantMatches.length === 0 ? (
                      <div className="p-4 text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                        Aucun résultat pour « {searchQuery} ».
                      </div>
                    ) : (
                      <div className="divide-y divide-[#17231D]/10 dark:divide-white/10 max-h-72 overflow-y-auto">
                        {instantMatches.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onMouseDown={() => navigateAndClose('product-detail', { itemId: item.id })}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF9F4] dark:hover:bg-[#1A2B23] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">{item.title}</div>
                              <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7] truncate">
                                {item.branch === 'app'
                                  ? 'Himara App'
                                  : item.branch === 'kiosque'
                                    ? 'Himara Kiosque'
                                    : item.branch === 'evenement'
                                      ? 'Himara Événement'
                                      : item.branch}{' '}
                                · {item.category}
                              </div>
                            </div>
                            <span className="font-mono text-xs font-bold text-[#113B2B] dark:text-[#D4A537] shrink-0">
                              {formatStorePrice(item.priceUsd, system.defaultCurrency)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onMouseDown={() => navigateAndClose('app-branch')}
                      className="w-full px-3.5 py-2.5 bg-[#113B2B] text-[#D4A537] text-xs font-bold text-center hover:bg-[#184F3A] cursor-pointer"
                    >
                      Voir tout le catalogue ({instantMatches.length}+)
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => navigateAndClose('cart')}
              aria-label={`Panier (${cartCount} articles)`}
              className="relative inline-flex items-center justify-center min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3 rounded-full border border-white/25 bg-black/20 hover:bg-black/35 text-white transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A537]"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="ml-1 font-mono text-xs tabular-nums font-medium">{cartCount}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateAndClose('account')}
              style={{ backgroundColor: design.accentHex || '#D4A537' }}
              className="inline-flex items-center justify-center min-h-[36px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-[#17231D] text-[11px] sm:text-xs md:text-sm font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span className="sm:hidden">Mon compte</span>
              <span className="hidden sm:inline">
                {currentRole === 'Administrateur' ? 'Mon compte · Admin' : 'Mon compte'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Ouvrir le menu de navigation"
              className="lg:hidden p-1.5 sm:p-2 rounded-lg text-white hover:bg-white/10 cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-white/15 px-4 py-3 space-y-1 bg-[#0C2B1F]">
            <button
              type="button"
              onClick={() => navigateAndClose('home')}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-white hover:bg-white/10 cursor-pointer"
            >
              Accueil Boutique
            </button>
            {visibleBranches.map((branch) => (
              <button
                key={branch.id}
                type="button"
                onClick={() =>
                  navigateAndClose(getBranchRoute(branch.id), { branchId: branch.id })
                }
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-white hover:bg-white/10 cursor-pointer"
              >
                {branch.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigateAndClose('publish-select')}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-white hover:bg-white/10 cursor-pointer"
            >
              Publier
            </button>
            <button
              type="button"
              onClick={() => navigateAndClose('jobs')}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-[#D4A537] hover:bg-white/10 cursor-pointer"
            >
              Emplois (Offres &amp; Postuler)
            </button>
            <button
              type="button"
              onClick={() => navigateAndClose('seller-space')}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-white hover:bg-white/10 cursor-pointer"
            >
              Espace vendeur
            </button>
            <button
              type="button"
              onClick={() => navigateAndClose('developer-space')}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-white hover:bg-white/10 cursor-pointer"
            >
              Espace développeur
            </button>
            <button
              type="button"
              onClick={() => navigateAndClose('help-center')}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-white hover:bg-white/10 cursor-pointer"
            >
              Centre d&apos;aide &amp; Assistant King
            </button>
            <button
              type="button"
              onClick={() => navigateAndClose('status')}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-[#D4A537] hover:bg-white/10 cursor-pointer"
            >
              Statut du service (24/7)
            </button>
          </div>
        )}

        {/* Mobile Search Bar */}
        {system.showHeaderSearch !== false && (
          <div className="sm:hidden px-4 pb-3 relative">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (trimmedQuery.length > 0) {
                  navigateAndClose('app-branch');
                }
              }}
              className="relative"
            >
              <Search className="w-4 h-4 text-[#526058] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Rechercher applications, livres, articles…"
                aria-label="Rechercher sur mobile"
                className="w-full h-10 pl-10 pr-9 rounded-full bg-[#F4F3EB] text-[#17231D] placeholder:text-[#5E6B63] text-sm border border-[#D4A537]/40 focus:outline-none focus:ring-2 focus:ring-[#D4A537]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526058] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>

            {searchFocused && trimmedQuery.length > 0 && (
              <div className="mt-1.5 rounded-xl bg-white dark:bg-[#14221C] text-[#17231D] dark:text-white border border-[#D4A537] shadow-xl overflow-hidden z-50">
                {instantMatches.length === 0 ? (
                  <div className="p-3 text-xs text-[#5B675F] dark:text-[#B4BEB7]">
                    Aucun résultat pour « {searchQuery} ».
                  </div>
                ) : (
                  <div className="divide-y divide-[#17231D]/10 dark:divide-white/10 max-h-60 overflow-y-auto">
                    {instantMatches.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onMouseDown={() => navigateAndClose('product-detail', { itemId: item.id })}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF9F4] dark:hover:bg-[#1A2B23] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{item.title}</div>
                          <div className="text-[11px] text-[#5B675F] dark:text-[#B4BEB7] truncate">
                            {item.branch === 'app'
                              ? 'Himara App'
                              : item.branch === 'kiosque'
                                ? 'Himara Kiosque'
                                : item.branch === 'evenement'
                                  ? 'Himara Événement'
                                  : item.branch}{' '}
                            · {item.category}
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold text-[#113B2B] dark:text-[#D4A537] shrink-0">
                          {formatStorePrice(item.priceUsd, system.defaultCurrency)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </header>

      {/* Mobile Bottom Navigation Bar (publique, sans espace admin) */}
      <nav
        aria-label="Barre de navigation mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[#1C1510] text-[#E7E5DA] border-t border-[#D4A537]/25 grid grid-cols-5"
      >
        {[
          { route: 'home' as PageRoute, label: 'Accueil', icon: Home },
          { route: 'app-branch' as PageRoute, label: 'App', icon: Smartphone },
          { route: 'kiosque-branch' as PageRoute, label: 'Kiosque', icon: BookOpen },
          { route: 'jobs' as PageRoute, label: 'Emplois', icon: Briefcase },
          { route: 'publish-select' as PageRoute, label: 'Publier', icon: PlusCircle },
        ].map((tab) => {
          const Icon = tab.icon;
          const active =
            activeRoute === tab.route ||
            (tab.route === 'publish-select' && isPublishRoute);
          return (
            <button
              key={tab.route}
              type="button"
              onClick={() => navigateAndClose(tab.route)}
              style={active ? { color: design.accentHex || '#D4A537' } : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? '' : 'text-[#CFCBC0]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
