import type { SystemConfig } from '../types/himara';

export function formatStorePrice(
  priceUsd: number,
  currency: SystemConfig['defaultCurrency']
): string {
  if (priceUsd === 0) return 'Gratuit';
  if (currency === 'CDF (FC)') {
    const cdf = Math.round(priceUsd * 2850);
    return `${cdf.toLocaleString('fr-FR')} FC`;
  }
  if (currency === 'EUR (€)') {
    const eur = priceUsd * 0.92;
    return `${eur.toFixed(2).replace('.', ',')} €`;
  }
  return `${priceUsd.toFixed(2).replace('.', ',')} $`;
}
