import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, Clock, CloudSun, MapPin } from 'lucide-react';
import { DRC_CITIES, WORLD_COUNTRIES } from '../data/globalLanguagesAndCountries';

interface GlobalPresenceShowcaseProps {
  primaryColor: string;
  accentColor: string;
  cardRadius: string;
  animateSmooth: boolean;
  containerClass: string;
  embedded?: boolean;
}

type TelemetrySlot = 'time' | 'date' | 'weather' | 'location';

const TELEMETRY_SLOTS: TelemetrySlot[] = ['time', 'date', 'weather', 'location'];

interface WeatherSnapshot {
  temperatureC: number;
  conditionLabel: string;
}

interface LocationSnapshot {
  label: string;
  lat: number;
  lon: number;
}

function describeWmoWeatherCode(code: number): string {
  if (code === 0) return 'Ciel dégagé';
  if (code <= 3) return 'Partiellement nuageux';
  if (code === 45 || code === 48) return 'Brouillard';
  if (code >= 51 && code <= 67) return 'Pluie';
  if (code >= 71 && code <= 77) return 'Neige';
  if (code >= 80 && code <= 82) return 'Averses';
  if (code >= 95) return 'Orage';
  return 'Temps variable';
}

export function GlobalPresenceShowcase({
  animateSmooth,
  containerClass,
  embedded = false,
}: GlobalPresenceShowcaseProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [slotIndex, setSlotIndex] = useState<number>(0);
  const [cityIndex, setCityIndex] = useState<number>(0);
  const [countryIndex, setCountryIndex] = useState<number>(0);

  const [location, setLocation] = useState<LocationSnapshot>({
    label: 'Kinshasa, RDC',
    lat: -4.4419,
    lon: 15.2663,
  });
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!animateSmooth) return;
    const t = window.setInterval(() => {
      setSlotIndex((prev) => (prev + 1) % TELEMETRY_SLOTS.length);
    }, 3000);
    return () => window.clearInterval(t);
  }, [animateSmooth]);

  useEffect(() => {
    if (!animateSmooth) return;
    const t = window.setInterval(() => {
      setCityIndex((prev) => (prev + 1) % DRC_CITIES.length);
    }, 2300);
    return () => window.clearInterval(t);
  }, [animateSmooth]);

  useEffect(() => {
    if (!animateSmooth) return;
    const t = window.setInterval(() => {
      setCountryIndex((prev) => (prev + 1) % WORLD_COUNTRIES.length);
    }, 2500);
    return () => window.clearInterval(t);
  }, [animateSmooth]);

  useEffect(() => {
    let active = true;
    const loadWeather = async () => {
      try {
        const url = `/api/weather?lat=${encodeURIComponent(String(location.lat))}&lon=${encodeURIComponent(String(location.lon))}`;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = (await res.json()) as {
          current?: { temperature_2m?: number; weather_code?: number };
        };
        if (active && data.current) {
          setWeather({
            temperatureC: Math.round(data.current.temperature_2m ?? 27),
            conditionLabel: describeWmoWeatherCode(data.current.weather_code ?? 1),
          });
        }
      } catch {
        // ignore offline weather errors
      }
    };
    void loadWeather();
    return () => {
      active = false;
    };
  }, [location.lat, location.lon]);

  const handleRequestPosition = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          label: `${pos.coords.latitude.toFixed(2)}°, ${pos.coords.longitude.toFixed(2)}°`,
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
        setSlotIndex(3);
      },
      () => {
        // Keep default silently if denied
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  };

  const activeSlot = TELEMETRY_SLOTS[slotIndex];
  const activeCity = DRC_CITIES[cityIndex];
  const activeCountry = WORLD_COUNTRIES[countryIndex];

  const timeFormatted = now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const dateRaw = now.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const dateFormatted = dateRaw.charAt(0).toUpperCase() + dateRaw.slice(1);

  return (
    <div
      className={
        embedded
          ? 'w-full pt-3 pb-1 flex items-center justify-start sm:justify-between gap-4 sm:gap-6 flex-nowrap overflow-x-auto select-none'
          : `${containerClass} mx-auto px-4 md:px-8 py-3 flex items-center justify-start sm:justify-between gap-4 sm:gap-6 flex-nowrap overflow-x-auto select-none`
      }
    >
      {/* 1. Drapeau RDC (taille réduite) + ville & province à côté */}
      <div className="flex items-center gap-2 shrink-0">
        <span
          className="text-2xl sm:text-3xl leading-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.85)] shrink-0"
          role="img"
          aria-label="Drapeau de la République Démocratique du Congo"
        >
          🇨🇩
        </span>
        <div className="min-w-[96px] min-h-[32px] flex items-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={`city-${activeCity.name}`}
              initial={animateSmooth ? { opacity: 0, y: 4 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={animateSmooth ? { opacity: 0, y: -4 } : undefined}
              transition={{ duration: 0.25 }}
              className="leading-tight"
            >
              <div
                className="font-display text-xs sm:text-sm font-bold text-white whitespace-nowrap"
                style={{ textShadow: '0 2px 8px rgba(0,0,0,0.98)' }}
              >
                {activeCity.name}
              </div>
              <div
                className="text-[10px] font-semibold text-[#F7D618] whitespace-nowrap"
                style={{ textShadow: '0 2px 6px rgba(0,0,0,0.98)' }}
              >
                {activeCity.province}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* 2. Globe terrestre en rotation (taille réduite) + pays & région à côté */}
      <div className="flex items-center gap-2 shrink-0">
        <motion.span
          animate={animateSmooth ? { rotate: 360 } : undefined}
          transition={
            animateSmooth
              ? { repeat: Infinity, duration: 14, ease: 'linear' }
              : undefined
          }
          className="inline-block text-2xl sm:text-3xl leading-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.85)] shrink-0 will-change-transform"
          role="img"
          aria-label="Globe terrestre"
        >
          🌍
        </motion.span>
        <div className="min-w-[100px] min-h-[32px] flex items-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={`country-${activeCountry.code}-${activeCountry.name}`}
              initial={animateSmooth ? { opacity: 0, y: 4 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={animateSmooth ? { opacity: 0, y: -4 } : undefined}
              transition={{ duration: 0.25 }}
              className="leading-tight"
            >
              <div
                className="font-display text-xs sm:text-sm font-bold text-white whitespace-nowrap"
                style={{ textShadow: '0 2px 8px rgba(0,0,0,0.98)' }}
              >
                {activeCountry.name}
              </div>
              <div
                className="text-[10px] font-semibold text-[#D4A537] whitespace-nowrap"
                style={{ textShadow: '0 2px 6px rgba(0,0,0,0.98)' }}
              >
                {activeCountry.region}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* 3. Heure -> Date -> Météo -> Position sur la même ligne */}
      <div
        onClick={
          activeSlot === 'location'
            ? handleRequestPosition
            : () => setSlotIndex((p) => (p + 1) % TELEMETRY_SLOTS.length)
        }
        title={
          activeSlot === 'location'
            ? 'Appuyer pour actualiser votre position'
            : 'Appuyer pour passer au suivant'
        }
        className="min-w-[130px] min-h-[32px] flex items-center justify-start sm:justify-end cursor-pointer shrink-0"
      >
        <AnimatePresence mode="wait">
          {activeSlot === 'time' && (
            <motion.div
              key="tel-time"
              initial={animateSmooth ? { opacity: 0, y: 4 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={animateSmooth ? { opacity: 0, y: -4 } : undefined}
              transition={{ duration: 0.25 }}
              className="flex items-center gap-1.5 text-white whitespace-nowrap drop-shadow-[0_2px_8px_rgba(0,0,0,0.98)]"
            >
              <Clock className="w-4 h-4 text-[#D4A537] shrink-0" />
              <span className="font-mono text-xs sm:text-sm font-bold tabular-nums">
                {timeFormatted}
              </span>
            </motion.div>
          )}

          {activeSlot === 'date' && (
            <motion.div
              key="tel-date"
              initial={animateSmooth ? { opacity: 0, y: 4 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={animateSmooth ? { opacity: 0, y: -4 } : undefined}
              transition={{ duration: 0.25 }}
              className="flex items-center gap-1.5 text-white whitespace-nowrap drop-shadow-[0_2px_8px_rgba(0,0,0,0.98)]"
            >
              <Calendar className="w-4 h-4 text-[#D4A537] shrink-0" />
              <span className="font-display text-xs sm:text-sm font-bold">
                {dateFormatted}
              </span>
            </motion.div>
          )}

          {activeSlot === 'weather' && (
            <motion.div
              key="tel-weather"
              initial={animateSmooth ? { opacity: 0, y: 4 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={animateSmooth ? { opacity: 0, y: -4 } : undefined}
              transition={{ duration: 0.25 }}
              className="flex items-center gap-1.5 text-white whitespace-nowrap drop-shadow-[0_2px_8px_rgba(0,0,0,0.98)]"
            >
              <CloudSun className="w-4 h-4 text-[#D4A537] shrink-0" />
              <span className="font-display text-xs sm:text-sm font-bold tabular-nums">
                {weather
                  ? `${weather.temperatureC}°C · ${weather.conditionLabel}`
                  : 'Météo en direct'}
              </span>
            </motion.div>
          )}

          {activeSlot === 'location' && (
            <motion.div
              key="tel-location"
              initial={animateSmooth ? { opacity: 0, y: 4 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={animateSmooth ? { opacity: 0, y: -4 } : undefined}
              transition={{ duration: 0.25 }}
              className="flex items-center gap-1.5 text-white whitespace-nowrap drop-shadow-[0_2px_8px_rgba(0,0,0,0.98)]"
            >
              <MapPin className="w-4 h-4 text-[#D4A537] shrink-0" />
              <span className="font-display text-xs sm:text-sm font-bold">
                {location.label}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
