export interface CountryMeta {
  code: string;
  name: string;
  lat: number;
  lng: number;
}

export const COUNTRIES: CountryMeta[] = [
  { code: "JP", name: "Japan", lat: 36.2, lng: 138.25 },
  { code: "US", name: "United States", lat: 39.8, lng: -98.5 },
  { code: "CN", name: "China", lat: 35.9, lng: 104.2 },
  { code: "IN", name: "India", lat: 20.6, lng: 79.0 },
  { code: "GB", name: "United Kingdom", lat: 54.7, lng: -3.4 },
  { code: "DE", name: "Germany", lat: 51.2, lng: 10.4 },
  { code: "FR", name: "France", lat: 46.2, lng: 2.2 },
  { code: "IT", name: "Italy", lat: 41.9, lng: 12.6 },
  { code: "ES", name: "Spain", lat: 40.5, lng: -3.7 },
  { code: "PT", name: "Portugal", lat: 39.4, lng: -8.2 },
  { code: "NL", name: "Netherlands", lat: 52.1, lng: 5.3 },
  { code: "BE", name: "Belgium", lat: 50.5, lng: 4.5 },
  { code: "SE", name: "Sweden", lat: 60.1, lng: 18.6 },
  { code: "NO", name: "Norway", lat: 60.5, lng: 8.5 },
  { code: "FI", name: "Finland", lat: 61.9, lng: 25.7 },
  { code: "DK", name: "Denmark", lat: 56.3, lng: 9.5 },
  { code: "PL", name: "Poland", lat: 51.9, lng: 19.1 },
  { code: "CZ", name: "Czechia", lat: 49.8, lng: 15.5 },
  { code: "AT", name: "Austria", lat: 47.5, lng: 14.5 },
  { code: "CH", name: "Switzerland", lat: 46.8, lng: 8.2 },
  { code: "IE", name: "Ireland", lat: 53.1, lng: -8.2 },
  { code: "CA", name: "Canada", lat: 56.1, lng: -106.3 },
  { code: "MX", name: "Mexico", lat: 23.6, lng: -102.5 },
  { code: "BR", name: "Brazil", lat: -14.2, lng: -51.9 },
  { code: "AR", name: "Argentina", lat: -38.4, lng: -63.6 },
  { code: "CL", name: "Chile", lat: -35.7, lng: -71.5 },
  { code: "CO", name: "Colombia", lat: 4.6, lng: -74.3 },
  { code: "PE", name: "Peru", lat: -9.2, lng: -75.0 },
  { code: "AU", name: "Australia", lat: -25.3, lng: 133.8 },
  { code: "NZ", name: "New Zealand", lat: -40.9, lng: 174.9 },
  { code: "KR", name: "South Korea", lat: 35.9, lng: 127.8 },
  { code: "TW", name: "Taiwan", lat: 23.7, lng: 121.0 },
  { code: "SG", name: "Singapore", lat: 1.35, lng: 103.82 },
  { code: "TH", name: "Thailand", lat: 15.9, lng: 100.99 },
  { code: "VN", name: "Vietnam", lat: 14.06, lng: 108.28 },
  { code: "ID", name: "Indonesia", lat: -2.5, lng: 118.0 },
  { code: "MY", name: "Malaysia", lat: 4.2, lng: 101.98 },
  { code: "PH", name: "Philippines", lat: 12.9, lng: 121.8 },
  { code: "PK", name: "Pakistan", lat: 30.4, lng: 69.3 },
  { code: "BD", name: "Bangladesh", lat: 23.7, lng: 90.4 },
  { code: "TR", name: "Türkiye", lat: 38.96, lng: 35.24 },
  { code: "SA", name: "Saudi Arabia", lat: 23.9, lng: 45.1 },
  { code: "AE", name: "United Arab Emirates", lat: 23.4, lng: 53.8 },
  { code: "IL", name: "Israel", lat: 31.05, lng: 34.85 },
  { code: "EG", name: "Egypt", lat: 26.8, lng: 30.8 },
  { code: "ZA", name: "South Africa", lat: -30.6, lng: 22.9 },
  { code: "NG", name: "Nigeria", lat: 9.08, lng: 8.68 },
  { code: "KE", name: "Kenya", lat: -0.02, lng: 37.9 },
  { code: "ET", name: "Ethiopia", lat: 9.1, lng: 40.5 },
  { code: "MA", name: "Morocco", lat: 31.8, lng: -7.1 },
  { code: "GH", name: "Ghana", lat: 7.95, lng: -1.02 },
  { code: "UA", name: "Ukraine", lat: 48.4, lng: 31.2 },
  { code: "RO", name: "Romania", lat: 45.9, lng: 25.0 },
  { code: "GR", name: "Greece", lat: 39.07, lng: 21.82 },
  { code: "HU", name: "Hungary", lat: 47.16, lng: 19.5 },
  { code: "RU", name: "Russia", lat: 61.5, lng: 105.3 },
  { code: "KZ", name: "Kazakhstan", lat: 48.0, lng: 67.0 },
  { code: "UZ", name: "Uzbekistan", lat: 41.4, lng: 64.6 },
  { code: "IR", name: "Iran", lat: 32.4, lng: 53.7 },
  { code: "IQ", name: "Iraq", lat: 33.2, lng: 43.7 },
];

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));

export const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  "Asia/Tokyo": "JP",
  "Asia/Osaka": "JP",
  "America/New_York": "US",
  "America/Chicago": "US",
  "America/Denver": "US",
  "America/Los_Angeles": "US",
  "America/Phoenix": "US",
  "America/Toronto": "CA",
  "America/Vancouver": "CA",
  "America/Sao_Paulo": "BR",
  "America/Mexico_City": "MX",
  "America/Argentina/Buenos_Aires": "AR",
  "Europe/London": "GB",
  "Europe/Dublin": "IE",
  "Europe/Paris": "FR",
  "Europe/Berlin": "DE",
  "Europe/Rome": "IT",
  "Europe/Madrid": "ES",
  "Europe/Amsterdam": "NL",
  "Europe/Stockholm": "SE",
  "Europe/Oslo": "NO",
  "Europe/Helsinki": "FI",
  "Europe/Warsaw": "PL",
  "Europe/Zurich": "CH",
  "Europe/Vienna": "AT",
  "Europe/Athens": "GR",
  "Europe/Istanbul": "TR",
  "Europe/Moscow": "RU",
  "Europe/Kyiv": "UA",
  "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU",
  "Pacific/Auckland": "NZ",
  "Asia/Seoul": "KR",
  "Asia/Shanghai": "CN",
  "Asia/Hong_Kong": "CN",
  "Asia/Taipei": "TW",
  "Asia/Singapore": "SG",
  "Asia/Bangkok": "TH",
  "Asia/Ho_Chi_Minh": "VN",
  "Asia/Jakarta": "ID",
  "Asia/Kuala_Lumpur": "MY",
  "Asia/Manila": "PH",
  "Asia/Kolkata": "IN",
  "Asia/Dhaka": "BD",
  "Asia/Karachi": "PK",
  "Asia/Dubai": "AE",
  "Asia/Riyadh": "SA",
  "Africa/Cairo": "EG",
  "Africa/Johannesburg": "ZA",
  "Africa/Lagos": "NG",
  "Africa/Nairobi": "KE",
};

export function countryByCode(code: string | undefined): CountryMeta | undefined {
  if (!code) return undefined;
  return BY_CODE.get(code.trim().toUpperCase());
}

export function countryFromTimezone(tz: string | undefined): CountryMeta | undefined {
  if (!tz) return undefined;
  const code = TIMEZONE_TO_COUNTRY[tz];
  return countryByCode(code);
}

export function clampLat(lat: number): number {
  return Math.max(-89.9, Math.min(89.9, lat));
}

export function wrapLng(lng: number): number {
  let x = lng;
  while (x < -180) x += 360;
  while (x >= 180) x -= 360;
  return x;
}

export function resolveLocation(input: {
  lat?: number;
  lng?: number;
  country?: string;
  timezone?: string;
  fallbackCountry?: string;
}): { lat: number; lng: number; country?: string } {
  if (typeof input.lat === "number" && typeof input.lng === "number" && Number.isFinite(input.lat) && Number.isFinite(input.lng)) {
    const country = countryByCode(input.country)?.code;
    return { lat: clampLat(input.lat), lng: wrapLng(input.lng), country };
  }
  const fromCode = countryByCode(input.country) ?? countryByCode(input.fallbackCountry);
  if (fromCode) return { lat: fromCode.lat, lng: fromCode.lng, country: fromCode.code };
  const fromTz = countryFromTimezone(input.timezone);
  if (fromTz) return { lat: fromTz.lat, lng: fromTz.lng, country: fromTz.code };
  return { lat: 8, lng: 20 };
}
