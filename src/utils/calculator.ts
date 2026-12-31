export interface MmasivosBracket {
  id: string;
  rangeLabel: string;
  rangeNotation: string;
  percentageLabel: string;
  rate: number;
  matches: (amount: number) => boolean;
}

export const MMASIVOS_BRACKETS: readonly MmasivosBracket[] = [
  {
    id: 'b1',
    rangeLabel: 'De $1 a menos de $10.000',
    rangeNotation: '1 < 10.000',
    percentageLabel: '+10,00%',
    rate: 0.1,
    matches: (amount) => amount > 0 && amount < 10000,
  },
  {
    id: 'b2',
    rangeLabel: 'De $10.000 a menos de $30.000',
    rangeNotation: '10.000 < 30.000',
    percentageLabel: '+10,00%',
    rate: 0.1,
    matches: (amount) => amount >= 10000 && amount < 30000,
  },
  {
    id: 'b3',
    rangeLabel: 'De $30.000 a menos de $50.000',
    rangeNotation: '30.000 < 50.000',
    percentageLabel: '+10,00%',
    rate: 0.1,
    matches: (amount) => amount >= 30000 && amount < 50000,
  },
  {
    id: 'b4',
    rangeLabel: 'De $50.000 a menos de $100.000',
    rangeNotation: '50.000 < 100.000',
    percentageLabel: '+6,00%',
    rate: 0.06,
    matches: (amount) => amount >= 50000 && amount < 100000,
  },
  {
    id: 'b5',
    rangeLabel: 'De $100.000 a menos de $150.000',
    rangeNotation: '100.000 < 150.000',
    percentageLabel: '+5,00%',
    rate: 0.05,
    matches: (amount) => amount >= 100000 && amount < 150000,
  },
  {
    id: 'b6',
    rangeLabel: 'Mayor a $150.000',
    rangeNotation: '> 150.000',
    percentageLabel: '+5,00%',
    rate: 0.05,
    matches: (amount) => amount >= 150000,
  },
];

export const OFFER_MONTH_PRESETS = [1, 2, 3, 6, 9, 12] as const;
export type OfferMonthPreset = (typeof OFFER_MONTH_PRESETS)[number];

export const DISCOUNT_PERCENT_OPTIONS = [0, 10, 15, 20, 30] as const;
export type DiscountPercentOption = (typeof DISCOUNT_PERCENT_OPTIONS)[number];

const SHORT_MONTHS_ES = [
  'ene.',
  'feb.',
  'mar.',
  'abr.',
  'may.',
  'jun.',
  'jul.',
  'ago.',
  'sep.',
  'oct.',
  'nov.',
  'dic.',
] as const;

export function makeClampedLocalDate(year: number, month1Based: number, day: number): Date {
  const lastDay = new Date(year, month1Based, 0).getDate();
  return new Date(year, month1Based - 1, Math.min(Math.max(1, day), lastDay));
}

export function formatShortDateEs(date: Date): string {
  const day = date.getDate();
  const month = SHORT_MONTHS_ES[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function parseIsoDateString(isoDate: string): {
  year: number;
  month: number;
  day: number;
} | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const test = new Date(year, month - 1, day);
  if (
    test.getFullYear() !== year ||
    test.getMonth() !== month - 1 ||
    test.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export interface AdvanceBillingStatus {
  vigencyDay: number;
  overdueMonths: number;
  daysInMora: number;
  periodStart: Date;
  periodEnd: Date;
  isCoveredInFuture: boolean;
}

/**
 * Calcula los meses adeudados bajo cobro anticipado a partir de la fecha que cubrio el pago.
 */
export function calculateVigencyBillingStatus(
  today: Date,
  coveredUntilIso: string,
): AdvanceBillingStatus | null {
  const parsed = parseIsoDateString(coveredUntilIso);
  if (!parsed) return null;

  const { year, month, day } = parsed;
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const coveredDate = makeClampedLocalDate(year, month, day);

  if (coveredDate.getTime() > todayMidnight.getTime()) {
    return {
      vigencyDay: day,
      overdueMonths: 0,
      daysInMora: 0,
      periodStart: coveredDate,
      periodEnd: coveredDate,
      isCoveredInFuture: true,
    };
  }

  let overdueMonths = 0;
  for (let k = 0; k < 120; k += 1) {
    const zeroBasedMonth = month - 1 + k;
    const y = year + Math.floor(zeroBasedMonth / 12);
    const m = (zeroBasedMonth % 12) + 1;
    const cycleStart = makeClampedLocalDate(y, m, day);
    if (cycleStart.getTime() <= todayMidnight.getTime()) {
      overdueMonths += 1;
    } else {
      break;
    }
  }

  const endZeroBasedMonth = month - 1 + overdueMonths;
  const endYear = year + Math.floor(endZeroBasedMonth / 12);
  const endMonth = (endZeroBasedMonth % 12) + 1;
  const periodEnd = makeClampedLocalDate(endYear, endMonth, day);

  const msPerDay = 1000 * 60 * 60 * 24;
  const daysInMora = Math.max(
    0,
    Math.round((todayMidnight.getTime() - coveredDate.getTime()) / msPerDay),
  );

  return {
    vigencyDay: day,
    overdueMonths,
    daysInMora,
    periodStart: coveredDate,
    periodEnd,
    isCoveredInFuture: false,
  };
}

export type ParsedInput =
  | { status: 'empty' }
  | { status: 'invalid' }
  | { status: 'non_positive'; value: number }
  | { status: 'valid'; value: number };

function roundPeso(value: number): number {
  return Math.round(value);
}

export function parseQuotaInput(raw: string): ParsedInput {
  const trimmed = raw.replace(/[$\s]/g, '');
  if (!trimmed) {
    return { status: 'empty' };
  }

  if (trimmed === '-') {
    return { status: 'non_positive', value: 0 };
  }

  if (!/^-?[\d.,]+$/.test(trimmed)) {
    return { status: 'invalid' };
  }

  const hasDot = trimmed.includes('.');
  const hasComma = trimmed.includes(',');

  let normalized = trimmed;

  if (hasDot && hasComma) {
    const lastDot = trimmed.lastIndexOf('.');
    const lastComma = trimmed.lastIndexOf(',');
    if (lastComma > lastDot) {
      normalized = trimmed.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = trimmed.replace(/,/g, '');
    }
  } else if (hasDot) {
    if (/^-?\d{1,3}(\.\d{3})+$/.test(trimmed)) {
      normalized = trimmed.replace(/\./g, '');
    } else {
      const parts = trimmed.split('.');
      if (parts.length > 2) {
        return { status: 'invalid' };
      }
    }
  } else if (hasComma) {
    if (/^-?\d{1,3}(,\d{3})+$/.test(trimmed)) {
      normalized = trimmed.replace(/,/g, '');
    } else {
      const parts = trimmed.split(',');
      if (parts.length > 2) {
        return { status: 'invalid' };
      }
      normalized = trimmed.replace(',', '.');
    }
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return { status: 'invalid' };
  }

  if (parsed <= 0) {
    return { status: 'non_positive', value: parsed };
  }

  return { status: 'valid', value: parsed };
}

const INCREMENT_START_DATE = new Date(2027, 0, 1); // 01 de enero de 2027

export interface OfferSimulationInput {
  currentAmount: number;
  coveredUntilIso?: string;
  totalMonths: number;
  discountPercent: number;
}

export interface OfferSimulationResult {
  currentAmount: number;
  bracket: MmasivosBracket;
  rangeIncrementUnit: number;
  newQuotaUnit: number;
  totalMonths: number;
  monthsWithoutIncrement: number;
  monthsWithIncrement: number;
  noIncrementPeriodLabel: string | null;
  incrementPeriodLabel: string | null;
  subtotalWithoutIncrement: number;
  subtotalWithIncrement: number;
  subtotalBeforeDiscount: number;
  discountPercent: number;
  discountAmount: number;
  grandTotal: number;
}

export function calculateOfferSimulation({
  currentAmount,
  coveredUntilIso,
  totalMonths,
  discountPercent,
}: OfferSimulationInput): OfferSimulationResult | null {
  if (!Number.isFinite(currentAmount) || currentAmount <= 0) {
    return null;
  }

  const safeTotalMonths = Math.max(1, Math.floor(Number.isFinite(totalMonths) ? totalMonths : 1));
  const safeDiscountPercent = Math.min(
    100,
    Math.max(0, Number.isFinite(discountPercent) ? discountPercent : 0),
  );

  const bracket =
    MMASIVOS_BRACKETS.find((item) => item.matches(currentAmount)) ??
    MMASIVOS_BRACKETS[MMASIVOS_BRACKETS.length - 1];

  const baseQuota = roundPeso(currentAmount);
  const rangeIncrementUnit = roundPeso(baseQuota * bracket.rate);
  const newQuotaUnit = roundPeso(baseQuota + rangeIncrementUnit);

  const parsedDate = coveredUntilIso ? parseIsoDateString(coveredUntilIso) : null;

  let monthsWithoutIncrement = 0;
  let monthsWithIncrement = 0;
  let noIncrementPeriodLabel: string | null = null;
  let incrementPeriodLabel: string | null = null;

  if (!parsedDate) {
    // Sin fecha ingresada: proyecta las cuotas con el incremento del rango.
    monthsWithIncrement = safeTotalMonths;
  } else {
    const { year, month, day } = parsedDate;
    let firstNoIncStart: Date | null = null;
    let lastNoIncEnd: Date | null = null;
    let firstIncStart: Date | null = null;
    let lastIncEnd: Date | null = null;

    for (let k = 0; k < safeTotalMonths; k += 1) {
      const startZeroMonth = month - 1 + k;
      const startY = year + Math.floor(startZeroMonth / 12);
      const startM = (startZeroMonth % 12) + 1;
      const cycleStart = makeClampedLocalDate(startY, startM, day);

      const endZeroMonth = month - 1 + k + 1;
      const endY = year + Math.floor(endZeroMonth / 12);
      const endM = (endZeroMonth % 12) + 1;
      const cycleEnd = makeClampedLocalDate(endY, endM, day);

      // Todo ciclo con vigencia desde el 01 de enero de 2027 en adelante lleva incremento.
      // Vigencias anteriores (ej. 24 dic. 2026 al 24 ene. 2027) no llevan incremento.
      if (cycleStart.getTime() < INCREMENT_START_DATE.getTime()) {
        monthsWithoutIncrement += 1;
        if (!firstNoIncStart) firstNoIncStart = cycleStart;
        lastNoIncEnd = cycleEnd;
      } else {
        monthsWithIncrement += 1;
        if (!firstIncStart) firstIncStart = cycleStart;
        lastIncEnd = cycleEnd;
      }
    }

    if (firstNoIncStart && lastNoIncEnd) {
      noIncrementPeriodLabel = `${formatShortDateEs(firstNoIncStart)} al ${formatShortDateEs(lastNoIncEnd)}`;
    }
    if (firstIncStart && lastIncEnd) {
      incrementPeriodLabel = `${formatShortDateEs(firstIncStart)} al ${formatShortDateEs(lastIncEnd)}`;
    }
  }

  const subtotalWithoutIncrement = roundPeso(monthsWithoutIncrement * baseQuota);
  const subtotalWithIncrement = roundPeso(monthsWithIncrement * newQuotaUnit);
  const subtotalBeforeDiscount = roundPeso(subtotalWithoutIncrement + subtotalWithIncrement);

  // Despues de haber multiplicado el valor de los meses, se resta el descuento ofrecido.
  const discountRate = safeDiscountPercent / 100;
  const discountAmount = roundPeso(subtotalBeforeDiscount * discountRate);
  const grandTotal = roundPeso(subtotalBeforeDiscount - discountAmount);

  return {
    currentAmount: baseQuota,
    bracket,
    rangeIncrementUnit,
    newQuotaUnit,
    totalMonths: safeTotalMonths,
    monthsWithoutIncrement,
    monthsWithIncrement,
    noIncrementPeriodLabel,
    incrementPeriodLabel,
    subtotalWithoutIncrement,
    subtotalWithIncrement,
    subtotalBeforeDiscount,
    discountPercent: safeDiscountPercent,
    discountAmount,
    grandTotal,
  };
}

export function formatPesos(amount: number): string {
  const rounded = roundPeso(amount);

  const formatted = new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(rounded);

  return `$ ${formatted}`;
}

export function addClampedMonths(date: Date, months: number): Date {
  const zeroBasedMonth = date.getMonth() + months;
  const targetYear = date.getFullYear() + Math.floor(zeroBasedMonth / 12);
  const targetMonth1Based = (zeroBasedMonth % 12) + 1;
  return makeClampedLocalDate(targetYear, targetMonth1Based, date.getDate());
}

export function formatSlashDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

function formatTipificacionAmount(amount: number): string {
  const rounded = roundPeso(amount);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(rounded);
  return `$${formatted}`;
}

export type PaymentChannel =
  | 'Cobrador'
  | 'Nequi'
  | 'Bancolombia'
  | 'Oficina'
  | 'Bre-B'
  | 'Wompi'
  | 'Davivienda'
  | 'Efecty'
  | 'SuperGIROS'
  | 'Chancera';

export const PAYMENT_CHANNEL_OPTIONS: PaymentChannel[] = [
  'Bancolombia',
  'Nequi',
  'Bre-B',
  'Wompi',
  'Davivienda',
  'Efecty',
  'SuperGIROS',
  'Chancera',
  'Cobrador',
  'Oficina',
];

const PAYMENT_CHANNEL_PATTERNS: Array<{ channel: PaymentChannel; regex: RegExp }> = [
  {
    channel: 'Bre-B',
    regex: /@?9003407247|\b(?:bre[\s-]*b|breeb|llave\s+bre[\s-]*b|por\s+llave|con\s+la\s+llave|llave\s+de\s+pago)\b/g,
  },
  {
    channel: 'Nequi',
    regex: /\b(?:nequi|newqui|neki|nequy|necki|nekui)\b/g,
  },
  {
    channel: 'SuperGIROS',
    regex: /\b(?:super\s*giros?|super\s*jiros?)\b/g,
  },
  {
    channel: 'Chancera',
    regex: /\b(?:chancer[oa]s?|(?:punto|casa|puesto|kiosko|kiosco)\s+de\s+chance|(?:en|por)\s+(?:la|el)\s+chance)\b/g,
  },
  {
    channel: 'Efecty',
    regex: /\b(?:efecty|efecti|efectti)\b/g,
  },
  {
    channel: 'Davivienda',
    regex: /\b(?:davivienda|dabivienda|davi[\s-]*bienda|davi[\s-]*vienda)\b/g,
  },
  {
    channel: 'Wompi',
    regex: /\b(?:wompi|wonpi|guompi)\b/g,
  },
  {
    channel: 'Cobrador',
    regex: /\b(?:cobrador(?:a)?|recoleccion(?:es)?|domiciliari[oa]s?|domicilio|mensajer[oa]|pasa(?:r|ria)?\s+a\s+cobrar|recoger\s+(?:la\s+)?(?:cuota|plata|pago))\b/g,
  },
  {
    channel: 'Oficina',
    regex: /\b(?:en\s+(?:la\s+)?oficina|oficina|sede\s+principal|ventanilla|punto\s+de\s+atencion|ir\s+a\s+(?:la\s+)?oficina)\b/g,
  },
  {
    channel: 'Bancolombia',
    regex: /\b(?:bancolombia|banco\s+colombia|corresponsal(?:es)?(?:\s+bancario(?:s)?)?)\b/g,
  },
];

export function detectPaymentChannelFromText(rawText: string): PaymentChannel | null {
  const norm = rawText
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return null;

  const hits: Array<{
    channel: PaymentChannel;
    start: number;
    end: number;
    negated: boolean;
  }> = [];

  for (const { channel, regex } of PAYMENT_CHANNEL_PATTERNS) {
    regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(norm)) !== null) {
      const start = m.index;
      const end = m.index + m[0].length;
      const afterSlice = norm.slice(end, Math.min(norm.length, end + 24));
      // Evitar confundir "corresponsal de supergiros / efecty / davivienda" con Bancolombia
      if (
        channel === 'Bancolombia' &&
        /^corresponsal/.test(m[0]) &&
        /^\s*(?:de\s+|del\s+|en\s+)?(?:super\s*giros?|efecty|efecti|davivienda)\b/.test(afterSlice)
      ) {
        continue;
      }
      const beforeSlice = norm.slice(Math.max(0, start - 22), start);
      const negated =
        /\bno\s+(?:por|en|con|va\s+a\s+ser\s+por|es\s+por|quiero\s+por|me\s+sirve\s+por)\s*$/.test(
          beforeSlice,
        ) || /\bno\s+$/.test(beforeSlice);
      hits.push({ channel, start, end, negated });
    }
  }

  if (hits.length === 0) return null;

  const affirmative = hits.filter((h) => !h.negated);
  const candidates = affirmative.length > 0 ? affirmative : [];
  if (candidates.length === 0) return null;

  // Preferir siempre la última mención confirmada (ej. "primero dije Nequi, mejor por Bancolombia")
  candidates.sort((a, b) => b.end - a.end || b.start - a.start);
  return candidates[0].channel;
}

const DOMAIN_PHONETIC_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bjardines?\s+(?:del?\s+)?rena\s*ser\b|\bjardin(?:es)?\s+(?:de\s+)?renacer\b|\bjardines\s+renacer\b/gi, 'Jardines del Renacer'],
  [/\b(?:bre[\s-]*ve[\s-]*[bv]e?|brief[\s-]*b|breeb|bre[\s-]+b|breb)\b/gi, 'Bre-B'],
  [/\b(?:wonpi|guompi|wompy|huompi|bompi|wompi)\b/gi, 'Wompi'],
  [/\b(?:banco\s+(?:de\s+)?colombia|ban\s+colombia|vanco\s*colombia|bancolonia|bancolombia)\b/gi, 'Bancolombia'],
  [/\b(?:new\s*qui|neki|nequy|necki|nekui|negui|ne\s+ki|nequi)\b/gi, 'Nequi'],
  [/\b(?:dabivienda|davi[\s-]*bienda|davi[\s-]*vienda|davivenda|davivienda)\b/gi, 'Davivienda'],
  [/\b(?:efecti|efectti|efeti|efecty)\b/gi, 'Efecty'],
  [/\b(?:super\s*jiros?|super\s*giros?)\b/gi, 'SuperGIROS'],
  [/\b(?:chanzera|chan\s+cera|chanceras|chancero|chancera)\b/gi, 'Chancera'],
  [/\b(?:ofisina|hoficina|o\s+ficina|oficina)\b/gi, 'Oficina'],
  [/\b(?:cobradoor|corbrador|cobradorr|cobrador)\b/gi, 'Cobrador'],
];

export function normalizeVoiceDomainTerms(rawText: string): string {
  let out = rawText.replace(/\s+/g, ' ').trim();
  if (!out) return '';
  for (const [pattern, replacement] of DOMAIN_PHONETIC_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function sanitizeContractNumber(raw: unknown): string | null {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const trimmed = String(raw).trim().replace(/\s*-\s*/g, '-');
  if (!trimmed || /\s/.test(trimmed)) return null;
  if (/^[A-Za-z0-9][A-Za-z0-9\-]{2,23}$/.test(trimmed) && /\d/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return null;
}

export function sanitizeClientName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>{}[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || cleaned.length < 2 || cleaned.length > 60) return null;
  if (/\d/.test(cleaned)) return null;
  if (cleaned.split(' ').length > 5) return null;
  if (
    /\b(?:cuota|vigencia|descuento|bancolombia|nequi|wompi|davivienda|efecty|supergiros|chancera|cobrador|oficina|acuerdo|quedaria|meses|mora|saldo|hola|buenos|dias|tardes|noches)\b/i.test(
      cleaned,
    )
  ) {
    return null;
  }
  return cleaned;
}

const VALID_PAYMENT_CHANNEL_SET = new Set<string>(PAYMENT_CHANNEL_OPTIONS);

const TIPIFICACION_MONTH_MAP: Record<string, number> = {
  enero: 1,
  ene: 1,
  febrero: 2,
  feb: 2,
  marzo: 3,
  mar: 3,
  abril: 4,
  abr: 4,
  mayo: 5,
  may: 5,
  junio: 6,
  jun: 6,
  julio: 7,
  jul: 7,
  agosto: 8,
  ago: 8,
  septiembre: 9,
  setiembre: 9,
  sept: 9,
  sep: 9,
  set: 9,
  octubre: 10,
  oct: 10,
  noviembre: 11,
  nov: 11,
  diciembre: 12,
  dic: 12,
};

export function formatTipificacionDeadlineDate(
  rawText: string | null | undefined,
  today: Date = new Date(),
): string | null {
  if (!rawText || typeof rawText !== 'string') return null;
  const norm = rawText
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return null;

  const refYear = today.getFullYear();
  const refMonth = today.getMonth() + 1;

  const buildIfValid = (year: number, month: number, day: number): string | null => {
    if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000 || year > 2100) {
      return null;
    }
    const maxDay = new Date(year, month, 0).getDate();
    if (day > maxDay) return null;
    return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${String(year).slice(-2)}`;
  };

  const resolveYear = (month: number, explicitYear?: string): number => {
    if (explicitYear) {
      const y = Number.parseInt(explicitYear, 10);
      return explicitYear.length === 2 ? 2000 + y : y;
    }
    return month < refMonth ? refYear + 1 : refYear;
  };

  // ISO: YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /\b(20\d{2})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/.exec(norm);
  if (isoMatch) {
    return buildIfValid(
      Number.parseInt(isoMatch[1], 10),
      Number.parseInt(isoMatch[2], 10),
      Number.parseInt(isoMatch[3], 10),
    );
  }

  // Numeric: DD/MM/YYYY, DD-MM-YY, or DD/MM
  const numMatch = /\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](20\d{2}|\d{2}))?\b/.exec(norm);
  if (numMatch) {
    const day = Number.parseInt(numMatch[1], 10);
    const month = Number.parseInt(numMatch[2], 10);
    const year = resolveYear(month, numMatch[3]);
    return buildIfValid(year, month, day);
  }

  // Spanish text: "04 de Enero", "4 enero 2027", "16 de diciembre", "4 ene"
  const monthNamesAlt = Object.keys(TIPIFICACION_MONTH_MAP).join('|');
  const textRegex = new RegExp(
    `\\b(\\d{1,2})\\s*(?:de\\s+|del\\s+)?(${monthNamesAlt})\\b\\.?\\s*(?:(?:de|del)\\s+)?(20\\d{2}|\\d{2})?`,
  );
  const textMatch = textRegex.exec(norm);
  if (textMatch) {
    const day = Number.parseInt(textMatch[1], 10);
    const month = TIPIFICACION_MONTH_MAP[textMatch[2]];
    const year = resolveYear(month, textMatch[3]);
    return buildIfValid(year, month, day);
  }

  return null;
}

export function buildTipificacionText(
  simulation: OfferSimulationResult,
  billingStatus: AdvanceBillingStatus | null,
  today: Date = new Date(),
  isWhatsApp: boolean = false,
  paymentChannel: PaymentChannel | string | null = null,
  prefixDateText: string | null = null,
): string {
  const baseDate = billingStatus ? billingStatus.periodStart : today;
  const paidThroughDate = addClampedMonths(baseDate, simulation.totalMonths);
  const cuotaWord = simulation.totalMonths === 1 ? 'Cuota' : 'Cuotas';
  const amountText = formatTipificacionAmount(simulation.grandTotal);
  const dateText = formatSlashDate(paidThroughDate);
  const currentMonth = String(today.getMonth() + 1).padStart(2, '0');
  const currentYear2 = String(today.getFullYear()).slice(-2);
  const cleanPrefix = typeof prefixDateText === 'string' ? prefixDateText.trim() : '';
  const prefixDate = cleanPrefix || `XX-${currentMonth}-${currentYear2}`;
  const agreementTitle = isWhatsApp ? 'Acuerdo De Pago Whatsapp' : 'Acuerdo De Pago';
  const trimmedChannel = typeof paymentChannel === 'string' ? paymentChannel.trim() : '';
  const channelLabel = VALID_PAYMENT_CHANNEL_SET.has(trimmedChannel)
    ? trimmedChannel
    : 'Bancolombia';

  if (simulation.discountPercent > 0) {
    return `${agreementTitle}: ${prefixDate} ${channelLabel} ${amountText}, Paga ${simulation.totalMonths} ${cuotaWord} Con El ${simulation.discountPercent}% De Descuento Quedando Al Dia Hasta El ${dateText}`;
  }

  return `${agreementTitle}: ${prefixDate} ${channelLabel} ${amountText}, Paga ${simulation.totalMonths} ${cuotaWord} Quedando Al Dia Hasta El ${dateText}`;
}

export function normalizeWhatsAppPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10 && digits.startsWith('3')) {
    return `57${digits}`;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export type ClientMessageMode = 'retention' | 'reminder';

export interface ClientWhatsAppMessageInput {
  simulation: OfferSimulationResult | null;
  billingStatus: AdvanceBillingStatus | null;
  today?: Date;
  clientName?: string;
  contractNumber?: string;
  mode?: ClientMessageMode;
}

export function buildClientPaymentMessage({
  simulation,
  billingStatus,
  today = new Date(),
  clientName = '',
  contractNumber = '',
  mode = 'retention',
}: ClientWhatsAppMessageInput): string {
  const cleanName = clientName.trim() || 'Cliente';
  const cleanContract = contractNumber.trim() || '000000';

  const lines: string[] = [];

  if (mode === 'retention') {
    lines.push(
      `Hola ${cleanName}, ¿cómo estás? Te saludamos de Jardines del Renacer.`,
      '',
      `Queremos acompañarte para que no pierdas la protección, los beneficios ni la antigüedad que ya has construido en tu contrato ${cleanContract}. Es una excelente oportunidad para aprovechar la prima y tener la tranquilidad de estar seguros ante cualquier gasto imprevisto; dejar vencer el plan puede hacerte perder lo ya avanzado, quedando sujeto a nuevas tarifas y periodos de carencia.`,
    );

    if (simulation) {
      const baseDate = billingStatus ? billingStatus.periodStart : today;
      const paidThroughDate = addClampedMonths(baseDate, simulation.totalMonths);
      const cuotaWord = simulation.totalMonths === 1 ? 'cuota' : 'cuotas';
      const discountSuffix =
        simulation.discountPercent > 0
          ? ` · con ${simulation.discountPercent}% de descuento especial`
          : '';
      lines.push(
        '',
        `Para ayudarte a conservar tu plan activo hoy: ${formatPesos(simulation.grandTotal)} (${simulation.totalMonths} ${cuotaWord}${discountSuffix} · quedas al día hasta el ${formatSlashDate(paidThroughDate)}).`,
      );
    }

    lines.push(
      '',
      'Queremos que sigas contando con nuestro respaldo. Si presentas alguna dificultad o necesitas revisar otra alternativa para no perder tu cobertura, cuéntanos por este mismo chat y con gusto te ayudamos; si ya puedes realizar el pago, compártenos por aquí el comprobante para dejarlo aplicado de inmediato.',
    );
  } else {
    lines.push(
      `Hola ${cleanName}, ¿cómo estás? Esperamos que te encuentres muy bien. Te saludamos de Jardines del Renacer.`,
      '',
      `Vemos registrado tu compromiso en el contrato ${cleanContract}, pero aún no nos aparece el soporte cargado en sistema. Si ya pudiste hacer el abono, nos ayudas por favor con la foto del comprobante; si todavía está pendiente, aquí tienes los canales autorizados para realizarlo con tranquilidad.`,
    );

    if (simulation) {
      const baseDate = billingStatus ? billingStatus.periodStart : today;
      const paidThroughDate = addClampedMonths(baseDate, simulation.totalMonths);
      const cuotaWord = simulation.totalMonths === 1 ? 'cuota' : 'cuotas';
      const discountSuffix =
        simulation.discountPercent > 0
          ? ` · con ${simulation.discountPercent}% de descuento`
          : '';
      lines.push(
        '',
        `Valor del acuerdo: ${formatPesos(simulation.grandTotal)} (${simulation.totalMonths} ${cuotaWord}${discountSuffix} · al día hasta el ${formatSlashDate(paidThroughDate)}).`,
      );
    }

    lines.push(
      '',
      'Cuando realices tu pago, por favor compártenos el comprobante por este mismo chat para cargarlo en el sistema.',
    );
  }

  lines.push(
    '',
    'Canales autorizados para tu pago:',
    '',
    '🔹 Bre-B',
    '(Llave): @9003407247',
    '',
    '🔹 Wompi:',
    'checkout.wompi.co/l/mjP6uJ',
    '(o en jardinesdelrenacer.com)',
    '',
    '🔹 Davivienda',
    '(Cta. Corriente): 127-669-999-972',
    '',
    '🔹 Bancolombia',
    '(Cta. Corriente): 72133789471',
    '(Corresponsal: 94064)',
    '',
    '🔹 Nequi:',
    '3232516832',
    '(a nombre de Adriana Ospina Ocampo)',
    '',
    '🔹 Efecty:',
    'Convenio 111489',
    '',
    '🔹 SuperGIROS:',
    'Convenio Jardines del Renacer',
  );

  return lines.join('\n');
}

export type IncrementObjectionType = 'origin' | 'budget' | 'necessity' | 'summary';

export interface AnnualIncrementDefenseInput {
  beforeAmount: number | null;
  afterAmount: number | null;
  incrementAmount?: number | null;
  incrementPercentLabel?: string | null;
  objectionType?: IncrementObjectionType;
  customObjection?: string;
  additionalContext?: string;
  clientName?: string;
  overdueMonths?: number | null;
  daysInMora?: number | null;
  coveredUntilIso?: string | null;
  monthsWithoutIncrement?: number | null;
  monthsWithIncrement?: number | null;
}

export interface AnnualIncrementDefenseResult {
  responseText: string;
  supportingBullets: string[];
  alertaCarteraText: string;
  missingFields: string[];
  beforeFormatted: string | null;
  afterFormatted: string | null;
  incrementFormatted: string | null;
  percentLabel: string | null;
}

export function formatPercentEs(percentValue: number): string {
  const rounded = Math.round(percentValue * 100) / 100;
  return `${rounded.toFixed(2).replace('.', ',')}%`;
}

export function buildAnnualIncrementDefenseScript({
  beforeAmount,
  afterAmount,
  incrementAmount = null,
  incrementPercentLabel = null,
  objectionType = 'origin',
  customObjection = '',
  additionalContext = '',
  clientName = '',
  overdueMonths = null,
  daysInMora = null,
  coveredUntilIso = null,
  monthsWithoutIncrement = null,
  monthsWithIncrement = null,
}: AnnualIncrementDefenseInput): AnnualIncrementDefenseResult {
  const hasBefore =
    beforeAmount !== null && Number.isFinite(beforeAmount) && beforeAmount > 0;
  const hasAfter =
    afterAmount !== null && Number.isFinite(afterAmount) && afterAmount > 0;

  const beforeRounded = hasBefore ? roundPeso(beforeAmount) : null;
  const afterRounded = hasAfter ? roundPeso(afterAmount) : null;

  let resolvedIncrement: number | null = null;
  if (incrementAmount !== null && Number.isFinite(incrementAmount)) {
    resolvedIncrement = roundPeso(incrementAmount);
  } else if (beforeRounded !== null && afterRounded !== null) {
    resolvedIncrement = roundPeso(afterRounded - beforeRounded);
  }

  let resolvedPercentDisplay: string | null = null;
  const rawPercentTrimmed = incrementPercentLabel?.trim() || '';
  if (rawPercentTrimmed) {
    resolvedPercentDisplay = rawPercentTrimmed.replace(/^\+/, '');
  } else if (
    beforeRounded !== null &&
    afterRounded !== null &&
    beforeRounded > 0
  ) {
    const calculatedPct = ((afterRounded - beforeRounded) / beforeRounded) * 100;
    resolvedPercentDisplay = formatPercentEs(calculatedPct);
  }

  const beforeFormatted =
    beforeRounded !== null ? formatCompactPesos(beforeRounded) : null;
  const afterFormatted =
    afterRounded !== null ? formatCompactPesos(afterRounded) : null;
  const incrementFormatted =
    resolvedIncrement !== null ? formatCompactPesos(resolvedIncrement) : null;

  const missingFields: string[] = [];
  if (!beforeFormatted) missingFields.push('valor anterior (ANTES)');
  if (!afterFormatted) missingFields.push('valor nuevo desde enero de 2027 (DESPUÉS)');
  if (!incrementFormatted) missingFields.push('valor del incremento en pesos');
  if (!resolvedPercentDisplay) missingFields.push('porcentaje del incremento');

  const cleanClient = clientName.trim();
  const cleanCustomObj = customObjection.trim();
  const cleanContext = additionalContext.trim();
  const greeting = cleanClient ? `Hola ${cleanClient}, ` : '';
  const customAck = cleanCustomObj
    ? `Entiendo su inquietud sobre "${cleanCustomObj}". `
    : '';
  const prefix = `${greeting}${customAck}`;
  const contextSuffix = cleanContext ? ` (Caso: ${cleanContext}).` : '';

  const safeOverdue =
    typeof overdueMonths === 'number' && Number.isFinite(overdueMonths) && overdueMonths > 0
      ? Math.round(overdueMonths)
      : 0;
  const safeDaysMora =
    typeof daysInMora === 'number' && Number.isFinite(daysInMora) && daysInMora > 0
      ? Math.round(daysInMora)
      : 0;
  const safeNoIncM =
    typeof monthsWithoutIncrement === 'number' && Number.isFinite(monthsWithoutIncrement) && monthsWithoutIncrement > 0
      ? Math.round(monthsWithoutIncrement)
      : 0;
  const safeIncM =
    typeof monthsWithIncrement === 'number' && Number.isFinite(monthsWithIncrement) && monthsWithIncrement > 0
      ? Math.round(monthsWithIncrement)
      : 0;

  let arrearsSeparationParagraph = '';
  if (safeOverdue > 0 && beforeFormatted && afterFormatted) {
    if (safeNoIncM > 0 && safeIncM > 0) {
      arrearsSeparationParagraph = `Para total claridad en su caso (${safeOverdue} ${safeOverdue === 1 ? 'cuota atrasada' : 'cuotas atrasadas'}): 1) las ${safeNoIncM} ${safeNoIncM === 1 ? 'cuota' : 'cuotas'} con vigencia anterior al 1 de enero de 2027 se cobran a la tarifa sin incremento de ${beforeFormatted}; 2) las ${safeIncM} ${safeIncM === 1 ? 'cuota' : 'cuotas'} con vigencia desde el 1 de enero de 2027 en adelante aplican el nuevo valor de ${afterFormatted}.`;
    } else {
      arrearsSeparationParagraph = `Para total claridad sobre sus ${safeOverdue} ${safeOverdue === 1 ? 'cuota atrasada' : 'cuotas atrasadas'}: 1) todas las cuotas con vigencia anterior al 1 de enero de 2027 se cobran a la tarifa sin incremento de ${beforeFormatted}; 2) únicamente las cuotas con vigencia desde el 1 de enero de 2027 en adelante aplican el incremento anual a ${afterFormatted}.`;
    }
  } else if (safeOverdue > 0 && beforeFormatted) {
    arrearsSeparationParagraph = `Sobre sus ${safeOverdue} ${safeOverdue === 1 ? 'cuota atrasada' : 'cuotas atrasadas'}: las cuotas con vigencia anterior al 1 de enero de 2027 se mantienen sin incremento en ${beforeFormatted}, mientras que el ajuste anual rige desde las cuotas con vigencia a partir del 1 de enero de 2027.`;
  }

  const costDriversPhrase =
    'como los servicios religiosos, las flores, el transporte de las carrozas, las bóvedas y los procesos de cremación, entre otros';

  let changeClause = '';
  let missingNote = '';
  if (beforeFormatted && afterFormatted && incrementFormatted && resolvedPercentDisplay) {
    changeClause = `pasando de ${beforeFormatted} a ${afterFormatted} (un incremento de ${incrementFormatted}, equivalente al ${resolvedPercentDisplay})`;
  } else if (beforeFormatted && afterFormatted) {
    const missingParts: string[] = [];
    if (!incrementFormatted) missingParts.push('valor del incremento');
    if (!resolvedPercentDisplay) missingParts.push('porcentaje');
    changeClause = `pasando de ${beforeFormatted} a ${afterFormatted}${
      incrementFormatted
        ? ` (un incremento de ${incrementFormatted})`
        : resolvedPercentDisplay
          ? ` (equivalente al ${resolvedPercentDisplay})`
          : ''
    }`;
    if (missingParts.length > 0) {
      missingNote = ` (Nota: no está disponible en los datos el ${missingParts.join(' ni el ')}).`;
    }
  } else if (beforeFormatted) {
    changeClause = `tomando como base su cuota actual de ${beforeFormatted}${
      resolvedPercentDisplay ? ` (porcentaje registrado: ${resolvedPercentDisplay})` : ''
    }`;
    missingNote =
      ' (Dato no disponible en este caso: aún no se cuenta con el valor exacto DESPUÉS desde enero de 2027 ni el incremento en pesos).';
  } else if (afterFormatted) {
    changeClause = `quedando en ${afterFormatted} desde enero de 2027`;
    missingNote =
      ' (Dato no disponible en este caso: aún no se cuenta con el valor exacto ANTES, el incremento en pesos ni el porcentaje).';
  } else {
    changeClause = 'con actualización de tarifa según los datos registrados en sistema';
    missingNote =
      ' (Datos no disponibles en este caso: ingrese ANTES y DESPUÉS o el valor en calculadora para informar las cifras exactas).';
  }

  const moraAlertSuffix =
    safeOverdue > 0
      ? ` · Mora: ${safeOverdue} ${safeOverdue === 1 ? 'cuota atrasada' : 'cuotas atrasadas'}${safeDaysMora > 0 ? ` (${safeDaysMora} días en mora)` : ''}${coveredUntilIso ? ` · cobertura al ${coveredUntilIso}` : ''}`
      : '';

  const alertaCarteraText =
    beforeFormatted && afterFormatted
      ? `Alerta Cartera: Valor en sistema ${beforeFormatted} → ${afterFormatted}${
          incrementFormatted || resolvedPercentDisplay
            ? ` (incremento de ${incrementFormatted ?? 'dato no disponible'}, equivalente al ${resolvedPercentDisplay ?? 'dato no disponible'})`
            : ''
        }${moraAlertSuffix}.`
      : `Alerta Cartera: ${
          beforeFormatted
            ? `Valor ANTES disponible: ${beforeFormatted}. `
            : afterFormatted
              ? `Valor DESPUÉS disponible: ${afterFormatted}. `
              : 'Sin valores numéricos cargados en calculadora. '
        }Faltan por definir: ${missingFields.join(', ')}${moraAlertSuffix}.`;

  let responseText = '';
  let supportingBullets: string[] = [];

  if (objectionType === 'origin') {
    const paras = [
      `${prefix}A partir de enero de 2027 su cuota funeraria tendrá una actualización anual, ${changeClause}.${missingNote}`,
      `Esto se debe a que la actualización se realiza cada año porque los costos necesarios para prestar los servicios funerarios también aumentan anualmente, ${costDriversPhrase}.`,
      `Esta actualización nos permite mantener la prestación de nuestros servicios y brindarle el respaldo y acompañamiento que usted y su familia necesitan en esos momentos difíciles.${contextSuffix}`,
    ];
    if (arrearsSeparationParagraph) paras.push(arrearsSeparationParagraph);
    responseText = paras.join('\n\n');

    supportingBullets = [
      alertaCarteraText,
      'Causa anual del guion: los servicios religiosos, las flores, el transporte de las carrozas, las bóvedas y los procesos de cremación, entre otros, aumentan cada año.',
      'Propósito: mantener la prestación de los servicios y el respaldo y acompañamiento familiar en momentos difíciles.',
    ];
  } else if (objectionType === 'budget') {
    const impactComparison =
      beforeFormatted && afterFormatted && incrementFormatted && resolvedPercentDisplay
        ? `pasando de ${beforeFormatted} a ${afterFormatted}, lo que representa un incremento puntual de ${incrementFormatted} (equivalente al ${resolvedPercentDisplay})`
        : `${changeClause}${missingNote}`;

    const paras = [
      `${prefix}Comprendo su inquietud frente al ajuste. En su caso específico, a partir de enero de 2027 su cuota funeraria tendrá una actualización anual, ${impactComparison}.`,
      `Este incremento responde directamente a que los costos necesarios para prestar los servicios funerarios también aumentan cada año, ${costDriversPhrase}.`,
      `Mantener la cuota actualizada nos permite sostener la prestación de nuestros servicios y darle la tranquilidad de contar con el respaldo y acompañamiento que usted y su familia necesitan en esos momentos difíciles, sin enfrentar costos imprevistos al momento del servicio.${contextSuffix}`,
    ];
    if (arrearsSeparationParagraph) paras.push(arrearsSeparationParagraph);
    responseText = paras.join('\n\n');

    supportingBullets = [
      alertaCarteraText,
      'Contraste frente a alza alta o inesperada: anclar el debate en el incremento exacto en pesos y porcentaje frente a tener el servicio cubierto sin costos imprevistos.',
      'Respaldo operativo: financia servicios religiosos, flores, transporte de carrozas, bóvedas y procesos de cremación, entre otros.',
    ];
  } else if (objectionType === 'necessity') {
    const baseText = `${prefix}A partir de enero de 2027 su cuota funeraria tendrá una actualización anual, ${changeClause}.${missingNote} Esto se debe a que los costos necesarios para prestar los servicios funerarios también aumentan cada año, ${costDriversPhrase}. Esta actualización nos permite mantener la prestación de nuestros servicios y brindarle el respaldo y acompañamiento que usted y su familia necesitan en esos momentos difíciles.${contextSuffix}`;
    responseText = arrearsSeparationParagraph
      ? `${baseText}\n\n${arrearsSeparationParagraph}`
      : baseText;

    supportingBullets = [
      alertaCarteraText,
      'Guion base adaptado: mantiene la redacción oficial anclada en los datos exactos del caso.',
      'Regla de datos: no inventar cifras faltantes, causas adicionales ni beneficios o descuentos no registrados.',
    ];
  } else {
    const sumBase = `${prefix}En resumen, a partir de enero de 2027 su cuota funeraria pasa ${
      beforeFormatted && afterFormatted
        ? `de ${beforeFormatted} a ${afterFormatted}${
            incrementFormatted && resolvedPercentDisplay
              ? ` (incremento de ${incrementFormatted}, equivalente al ${resolvedPercentDisplay})`
              : ''
          }`
        : changeClause
    } debido al aumento anual en costos de servicios religiosos, flores, carrozas, bóvedas y cremación, entre otros, para mantener la prestación del servicio y el respaldo a usted y su familia.${missingNote}${contextSuffix}`;
    responseText = arrearsSeparationParagraph
      ? `${sumBase}\n\n${arrearsSeparationParagraph}`
      : sumBase;

    supportingBullets = [
      alertaCarteraText,
      'Resumen en una frase: muestra cambio exacto ANTES → DESPUÉS, incremento/porcentaje y propósito del servicio.',
      'Causa única del guion: aumento anual de servicios religiosos, flores, transporte de carrozas, bóvedas y cremación, entre otros.',
    ];
  }

  if (arrearsSeparationParagraph) {
    supportingBullets.push(
      'Separación mora vs. 2027: cuotas anteriores al 01/01/2027 van sin incremento; desde 01/01/2027 aplican incremento por rango.',
    );
  }

  return {
    responseText,
    supportingBullets,
    alertaCarteraText,
    missingFields,
    beforeFormatted,
    afterFormatted,
    incrementFormatted,
    percentLabel: resolvedPercentDisplay,
  };
}


export function formatCompactPesos(amount: number): string {
  const rounded = roundPeso(amount);
  const formatted = new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(rounded);
  return `$${formatted}`;
}

export interface DiscountOfferWhatsAppInput {
  clientName?: string;
  advisorName?: string;
  deadlineText?: string;
  saldoActual: number | null;
  value3Cuotas: number | null;
  value6Cuotas: number | null;
  value12Cuotas?: number | null;
  includePrimaMessage?: boolean;
}

export function buildDiscountOfferWhatsAppMessage({
  clientName = '',
  advisorName = '',
  deadlineText = '16 de diciembre',
  saldoActual,
  value3Cuotas,
  value6Cuotas,
  value12Cuotas = null,
  includePrimaMessage = true,
}: DiscountOfferWhatsAppInput): string {
  if (saldoActual === null || !Number.isFinite(saldoActual) || saldoActual <= 0) {
    return '';
  }

  const cleanClient = clientName.trim();
  const cleanAdvisor = advisorName.trim();
  const cleanDeadline = deadlineText.trim() || '16 de diciembre';
  const greetingPrefix = cleanAdvisor
    ? cleanClient
      ? `Hola ${cleanClient}, mi nombre es ${cleanAdvisor}.`
      : `Hola, mi nombre es ${cleanAdvisor}.`
    : cleanClient
      ? `Hola ${cleanClient}, te saludo de Jardines del Renacer.`
      : 'Hola, te saludo de Jardines del Renacer.';

  const openingLine = includePrimaMessage
    ? `${greetingPrefix} Te informo que puedes ponerte al día pagando tu saldo actual de *${formatCompactPesos(saldoActual)}*, o aprovechar la prima y nuestros descuentos vigentes por pago anticipado hasta el *${cleanDeadline}* para tener la tranquilidad de estar seguros ante cualquier gasto imprevisto:`
    : `${greetingPrefix} Te informo que puedes ponerte al día pagando tu saldo actual de *${formatCompactPesos(saldoActual)}*, o aprovechar nuestros descuentos vigentes por pago anticipado hasta el *${cleanDeadline}*:`;

  const lines: string[] = [openingLine];

  const offerLines: string[] = [];
  if (value3Cuotas !== null && Number.isFinite(value3Cuotas) && value3Cuotas > 0) {
    offerLines.push(
      `• *Pago de 3 cuotas con descuento:* ${formatCompactPesos(value3Cuotas)}`,
    );
  }
  if (value6Cuotas !== null && Number.isFinite(value6Cuotas) && value6Cuotas > 0) {
    offerLines.push(
      `• *Pago de 6 cuotas con descuento:* ${formatCompactPesos(value6Cuotas)}`,
    );
  }
  if (value12Cuotas !== null && Number.isFinite(value12Cuotas) && value12Cuotas > 0) {
    offerLines.push(
      `• *Pago de 12 cuotas con descuento:* ${formatCompactPesos(value12Cuotas)}`,
    );
  }

  if (offerLines.length > 0) {
    lines.push('', ...offerLines);
  }

  lines.push(
    '',
    '*Medios de pago:*',
    '🔹 *Bre-B (Llave):* @9003407247',
    '🔹 *Wompi:* checkout.wompi.co/l/mjP6uJ (o en jardinesdelrenacer.com)',
    '🔹 *Davivienda (Cta. Corriente):* 127-669-999-972',
    '🔹 *Bancolombia (Cta. Corriente):* 72133789471 (Corresponsal: 94064)',
    '🔹 *Nequi:* 3232516832 (a nombre de Adriana Ospina Ocampo)',
    '🔹 *Efecty:* Convenio 111489',
    '🔹 *SuperGIROS:* Convenio Jardines del Renacer',
    '',
    'Quedo atento a tu comprobante por este medio para registrar el pago. ¡Gracias!',
  );

  return lines.join('\n');
}

export interface VoicePreviousCallState {
  currentAmount?: number | null;
  coveredUntilIso?: string | null;
  totalMonths?: number | null;
  discountPercent?: number | null;
  objectionType?: IncrementObjectionType | null;
  paymentChannel?: PaymentChannel | null;
  grandTotal?: number | null;
  subtotalBeforeDiscount?: number | null;
  newQuotaUnit?: number | null;
  paidThroughIso?: string | null;
}

export interface VoiceCalculatorParseOptions {
  speechConfidence?: number | null;
  referenceYear?: number;
  referenceDate?: Date;
  clientName?: string;
  previousState?: VoicePreviousCallState;
}

export interface VoiceCalculatorExtractedFields {
  currentAmount: number | null;
  coveredUntilIso: string | null;
  totalMonths: number | null;
  discountPercent: number | null;
  objectionType: IncrementObjectionType | null;
  paymentChannel: PaymentChannel | null;
}

export interface VoiceParseInferenceMeta {
  rawAmountCandidate: number | null;
  amountScaleMode: 'thousand' | 'literal' | null;
  dateHadExplicitYear: boolean;
  inferredYear: number | null;
  isBeforeToday: boolean;
  isEndOfMonthOrClamped: boolean;
  isCompleteQuotaUntilPhrase: boolean;
  hasUntilClosureCue: boolean;
  hasMultipleAmountConflict: boolean;
  missingExactDay: boolean;
  suspectedBalanceAmount: number | null;
  isSuspectedBalanceOnly: boolean;
  excludedPromiseDateCount: number;
  excludedClosingDateCount: number;
  hasClosingAgreementPhrase: boolean;
  ignoredAsScreenEcho: boolean;
  ignoredReason: string | null;
  isOfferOnlyTurn: boolean;
  hasExplicitQuotaCorrection: boolean;
  hasExplicitVigencyCorrection: boolean;
  ambiguousOfferValue: number | null;
  isNonPresetDiscount: boolean;
  canOfferSwapMonthsOrDiscount: boolean;
  suggestedInterpretations: string[];
  inferredFromPreviousState: string[];
}

export interface VoiceCalculatorParseResult {
  transcript: string;
  extracted: VoiceCalculatorExtractedFields;
  ambiguousFields: string[];
  confidence: number;
  needsConfirmation: boolean;
  warnings: string[];
  simulation: OfferSimulationResult | null;
  incrementDefense: AnnualIncrementDefenseResult | null;
  inferenceMeta?: VoiceParseInferenceMeta;
}

const SPANISH_MONTH_NAME_MAP: Record<string, number> = {
  enero: 1,
  ene: 1,
  febrero: 2,
  feb: 2,
  marzo: 3,
  mar: 3,
  abril: 4,
  abr: 4,
  mayo: 5,
  may: 5,
  junio: 6,
  jun: 6,
  julio: 7,
  jul: 7,
  agosto: 8,
  ago: 8,
  septiembre: 9,
  setiembre: 9,
  sep: 9,
  sept: 9,
  octubre: 10,
  oct: 10,
  noviembre: 11,
  nov: 11,
  diciembre: 12,
  dic: 12,
};

const SPANISH_UNITS_MAP: Record<string, number> = {
  cero: 0,
  un: 1,
  uno: 1,
  una: 1,
  primer: 1,
  primero: 1,
  '1ro': 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciseis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  veintiun: 21,
  veintiuno: 21,
  veintiuna: 21,
  veintidos: 22,
  veintitres: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiseis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
};

const SPANISH_TENS_MAP: Record<string, number> = {
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
};

const SPANISH_HUNDREDS_MAP: Record<string, number> = {
  cien: 100,
  ciento: 100,
  doscientos: 200,
  doscientas: 200,
  trescientos: 300,
  trescientas: 300,
  cuatrocientos: 400,
  cuatrocientas: 400,
  quinientos: 500,
  quinientas: 500,
  seiscientos: 600,
  seiscientas: 600,
  setecientos: 700,
  setecientas: 700,
  ochocientos: 800,
  ochocientas: 800,
  novecientos: 900,
  novecientas: 900,
};

function stripAccentsLower(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function maskSpan(source: string, start: number, length: number): string {
  const safeStart = Math.max(0, start);
  const safeEnd = Math.min(source.length, safeStart + length);
  return (
    source.slice(0, safeStart) +
    ' '.repeat(safeEnd - safeStart) +
    source.slice(safeEnd)
  );
}

function isNumberToken(token: string): boolean {
  if (/^\$?\d+(?:[.,]\d{3})*(?:[.,]\d{1,2})?$/.test(token)) return true;
  if (token in SPANISH_UNITS_MAP) return true;
  if (token in SPANISH_TENS_MAP) return true;
  if (token in SPANISH_HUNDREDS_MAP) return true;
  if (token === 'mil' || token === 'millon' || token === 'millones') return true;
  return false;
}

export function parseSpanishNumberExpression(rawInput: string): number | null {
  const normalized = stripAccentsLower(rawInput)
    .replace(/[$]/g, ' ')
    .replace(/\b(pesos|peso|cop)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return null;

  const directParsed = parseQuotaInput(normalized);
  if (directParsed.status === 'valid') {
    return Math.round(directParsed.value);
  }

  const tokens = normalized.split(' ').filter(Boolean);
  if (tokens.length === 0) return null;

  let total = 0;
  let current = 0;
  let consumedNumericToken = false;

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (tok === 'y') {
      if (!consumedNumericToken || i === tokens.length - 1) return null;
      continue;
    }

    if (/^\d+(?:[.,]\d{3})*(?:[.,]\d{1,2})?$/.test(tok)) {
      const parsedNum = parseQuotaInput(tok);
      if (parsedNum.status !== 'valid') return null;
      current += parsedNum.value;
      consumedNumericToken = true;
      continue;
    }

    if (tok in SPANISH_UNITS_MAP) {
      current += SPANISH_UNITS_MAP[tok];
      consumedNumericToken = true;
      continue;
    }

    if (tok in SPANISH_TENS_MAP) {
      current += SPANISH_TENS_MAP[tok];
      consumedNumericToken = true;
      continue;
    }

    if (tok in SPANISH_HUNDREDS_MAP) {
      current += SPANISH_HUNDREDS_MAP[tok];
      consumedNumericToken = true;
      continue;
    }

    if (tok === 'mil') {
      const factor = current === 0 ? 1 : current;
      total += factor * 1000;
      current = 0;
      consumedNumericToken = true;
      continue;
    }

    if (tok === 'millon' || tok === 'millones') {
      const factor = current === 0 ? 1 : current;
      total += factor * 1000000;
      current = 0;
      consumedNumericToken = true;
      continue;
    }

    return null;
  }

  if (!consumedNumericToken) return null;
  const result = Math.round(total + current);
  return Number.isFinite(result) && result > 0 ? result : null;
}

function toIsoDateIfValid(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(year, month - 1, day);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function toIsoDateClamped(
  year: number,
  month: number,
  day: number,
): { iso: string; clamped: boolean } | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const lastDayOfMonth = new Date(year, month, 0).getDate();
  const clamped = day > lastDayOfMonth;
  const safeDay = Math.min(day, lastDayOfMonth);
  return {
    iso: `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`,
    clamped,
  };
}

interface NumberCandidateMeta {
  value: number;
  rawExpr: string;
  start: number;
  end: number;
  hasCurrencyHint: boolean;
  hasQuotaOrSaldoContext: boolean;
  hasExplicitQuotaKeyword: boolean;
  hasMonthlyQuotaContext: boolean;
  isBalanceOrArrearsContext: boolean;
  isPaymentTotalContext: boolean;
  isObjectionDeltaContext: boolean;
  isExplicitDayContext: boolean;
  hasExplicitScaleOrDecimal: boolean;
  isMonthOrPercentAfter: boolean;
}

function extractNumberCandidatesWithPositions(
  maskedLowerText: string,
  originalLowerText: string = maskedLowerText,
): NumberCandidateMeta[] {
  const tokenRegex = /\$?\d+(?:[.,]\d{3})*(?:[.,]\d{1,2})?|[a-z]+/g;
  const matches: Array<{ token: string; start: number; end: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(maskedLowerText)) !== null) {
    matches.push({ token: m[0], start: m.index, end: m.index + m[0].length });
  }

  const candidates: NumberCandidateMeta[] = [];

  let i = 0;
  while (i < matches.length) {
    const cur = matches[i];
    if (!isNumberToken(cur.token)) {
      i += 1;
      continue;
    }

    const spanTokens: string[] = [cur.token];
    const start = cur.start;
    let end = cur.end;
    let j = i + 1;

    while (j < matches.length) {
      const next = matches[j];
      const gap = maskedLowerText.slice(end, next.start);
      if (!/^\s+$/.test(gap)) break;

      if (isNumberToken(next.token)) {
        spanTokens.push(next.token);
        end = next.end;
        j += 1;
        continue;
      }

      if (
        next.token === 'y' &&
        j + 1 < matches.length &&
        isNumberToken(matches[j + 1].token) &&
        /^\s+$/.test(maskedLowerText.slice(next.end, matches[j + 1].start))
      ) {
        spanTokens.push('y', matches[j + 1].token);
        end = matches[j + 1].end;
        j += 2;
        continue;
      }

      break;
    }

    const expr = spanTokens.join(' ');
    const val = parseSpanishNumberExpression(expr);
    if (val !== null) {
      const beforeContext = maskedLowerText.slice(Math.max(0, start - 36), start);
      const afterContext = maskedLowerText.slice(
        end,
        Math.min(maskedLowerText.length, end + 28),
      );
      const origBeforeContext = originalLowerText.slice(Math.max(0, start - 40), start);
      const origAfterContext = originalLowerText.slice(
        end,
        Math.min(originalLowerText.length, end + 30),
      );

      const hasMonthlyQuotaContext =
        /\b(?:cuotas?\s+(?:actual|mensual|base|normal|fija|es|era|quedo|queda)|la\s+cuota(?:\s+(?:es|era|quedo|queda))?|su\s+cuota(?:\s+(?:es|era|quedo|queda))?|valor\s+(?:de\s+(?:la|su)\s+)?cuota|mensualidad|pago\s+mensual|paga\s+mensual(?:mente)?|mensualmente\s+paga|cada\s+cuota|por\s+cuota)\b(?:\s+(?:es|era|son|quedo|queda|de|en|a))?\s*$/.test(
          origBeforeContext,
        ) ||
        /\b(?:cuotas?|mes(?:es)?)\s+(?:de|a|por)\s*$/.test(origBeforeContext) ||
        /(?:^|[,.;]\s*)cuota\s+\$?\s*$/.test(origBeforeContext) ||
        /^\s*(?:mensual(?:es|mente)?|cada\s+(?:cuota|mes)|por\s+(?:cuota|mes)|de\s+cuota(?:\s+mensual)?|la\s+cuota|es\s+la\s+cuota)\b/.test(
          origAfterContext,
        );

      const hasPaymentTotalCueBefore =
        /\b(?:pagaria|pagarian|total\s+a\s+pagar|valor\s+a\s+pagar|monto\s+a\s+pagar|valor\s+total|monto\s+total|le\s+quedaria|me\s+quedaria|nos\s+quedaria|le\s+queda|quedaria\s+en|le\s+saldria|le\s+sale|saldria\s+en|toca(?:ria)?\s+pagar|tendria\s+que\s+pagar|debe\s+cancelar|a\s+cancelar|debe\s+pagar|cancelaria)\b(?:\s+(?:en|de|por|es|son|un|el|unos|serian|como|aproximadamente))*\s*$/.test(
          origBeforeContext,
        );
      const isPaymentTotalContext = !hasMonthlyQuotaContext && hasPaymentTotalCueBefore;

      const hasSaldoCueBefore =
        /\b(?:saldo(?:\s+total|\s+atrasado|\s+vencido|\s+en\s+mora|\s+pendiente)?|debe|adeuda|deuda|atrasad[oa]s?|en\s+mora|mora|acumulado|total(?:\s+a\s+pagar|\s+atrasado|\s+de\s+la\s+deuda)?|ponerse\s+al\s+dia(?:\s+con)?)\b(?:\s+(?:actual|total|atrasado|vencido|es|de|por|en|con))*\s*$/.test(
          origBeforeContext,
        );
      const hasSaldoCueAfter =
        /^\s*(?:de\s+saldo|de\s+mora|atrasad[oa]s?|en\s+mora|vencid[oa]s?|total(?:es)?|de\s+(?:\d+|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\s+(?:cuotas?|mes(?:es)?))\b/.test(
          origAfterContext,
        );

      const isBalanceOrArrearsContext =
        !hasMonthlyQuotaContext &&
        (hasSaldoCueBefore || hasSaldoCueAfter || isPaymentTotalContext);

      const hasCurrencyHint =
        expr.includes('$') ||
        /\$\s*$/.test(beforeContext) ||
        /^\s*(?:pesos|peso|cop)\b/.test(afterContext) ||
        (!isPaymentTotalContext &&
          /\b(?:cuota|valor|mensualidad|saldo|antes|paga(?:ndo)?|pago|abono|cobro)(?:\s+\w+){0,2}\s*$/.test(
            beforeContext,
          ));

      const hasExplicitQuotaKeyword =
        hasMonthlyQuotaContext ||
        (!isPaymentTotalContext &&
          !isBalanceOrArrearsContext &&
          /\b(?:cuota|mensualidad|pago|paga(?:ndo)?|abono|valor|cobro|tarifa|plan)\b(?:\s+\w+){0,3}\s*$/.test(
            beforeContext,
          )) ||
        /^\s*(?:pesos|peso|cop|de\s+cuota|mensual|mensuales)\b/.test(
          afterContext,
        );

      const hasQuotaOrSaldoContext =
        !isPaymentTotalContext &&
        (hasCurrencyHint ||
          hasExplicitQuotaKeyword ||
          isBalanceOrArrearsContext ||
          /\b(?:es|de|en|son|era|paso\s+a|pasa\s+a|la\s+de)\s*$/.test(
            beforeContext,
          ));

      const isObjectionDeltaContext =
        /\b(?:incremento|incrementa|sube|subio|aumento|aumenta|alza|ajuste|reajuste|tramo|rango|ipc|interes(?:es)?|diferencia|subida|solo\s+tengo|me\s+alcanza(?:\s+con)?|presupuesto)\b(?:\s+\w+){0,3}\s*$/.test(
          beforeContext,
        ) && !/\b(?:cuota|mensualidad|saldo|descuento)\b\s*(?:es|de|del|en|al)?\s*$/.test(beforeContext);

      const hasExplicitThousandsOrDecimal =
        /\d[.,]\d{3}\b/.test(expr) || /\d[.,]\d{1,2}$/.test(expr);
      const hasExplicitScaleWord =
        /\b(?:mil|millon|millones)\b/.test(expr) ||
        /^\s*(?:mil|millon|millones)\b/.test(afterContext);
      const hasExplicitScaleOrDecimal =
        hasExplicitThousandsOrDecimal || hasExplicitScaleWord;
      const isMonthOrPercentAfter =
        /^\s*(?:mes(?:es)?|cuotas?|%|por\s*ciento|de\s+descuento|descuento)\b/.test(
          afterContext,
        );
      const isDayOfMonthAfter =
        /^\s*(?:de\s+|del\s+)?(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre|ene|feb|mar|abr|may|jun|jul|ago|sep|sept|oct|nov|dic)\b/.test(
          origAfterContext,
        );

      const isExplicitDayContext =
        (/\b(?:dia|vigencia|corte|hasta\s+el|desde\s+el|para\s+el)\s*$/.test(
          beforeContext,
        ) &&
          !/^\s*(?:cuotas?|mes(?:es)?|por\s*ciento|%|mil)\b/.test(afterContext)) ||
        isDayOfMonthAfter;

      candidates.push({
        value: val,
        rawExpr: expr,
        start,
        end,
        hasCurrencyHint,
        hasQuotaOrSaldoContext,
        hasExplicitQuotaKeyword,
        hasMonthlyQuotaContext,
        isBalanceOrArrearsContext,
        isPaymentTotalContext,
        isObjectionDeltaContext,
        isExplicitDayContext,
        hasExplicitScaleOrDecimal,
        isMonthOrPercentAfter,
      });
    }

    i = j;
  }

  return candidates;
}

const SPANISH_OFFER_NUM_REGEX_PART =
  '(?:\\d{1,3}|cero|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veintiun|veintiuno|veintiuna|veintidos|veintitres|veinticuatro|veinticinco|veintiseis|veintisiete|veintiocho|veintinueve|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien)(?:\\s+y\\s+(?:un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve))?';

export function parseVoiceCalculatorCommand(
  transcript: string,
  options: VoiceCalculatorParseOptions = {},
): VoiceCalculatorParseResult {
  const cleanTranscript = normalizeVoiceDomainTerms(transcript);
  const normalized = stripAccentsLower(cleanTranscript);
  const referenceDate = options.referenceDate ?? new Date();
  const referenceYear = options.referenceYear ?? referenceDate.getFullYear();
  const todayIso = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}-${String(referenceDate.getDate()).padStart(2, '0')}`;
  const prev = options.previousState;

  const ambiguousFields: string[] = [];
  const warnings: string[] = [];
  const suggestedInterpretations: string[] = [];
  const inferredFromPreviousState: string[] = [];
  let working = normalized;

  // Enmascarar fragmentos numéricos rotos (ej. ",000", ".000", ",500", "000" aislado) para nunca inferir ni mostrar basura
  let hadBrokenNumericFragment = false;
  const brokenNumericFragmentRegex = /(?:^|[\s$])[.,]\d{1,3}\b|(?:^|\s)0{2,}(?=\s|$)/g;
  working = working.replace(brokenNumericFragmentRegex, (hit) => {
    hadBrokenNumericFragment = true;
    return ' '.repeat(hit.length);
  });

  const pushUniqueAmbiguous = (field: string) => {
    if (!ambiguousFields.includes(field)) {
      ambiguousFields.push(field);
    }
  };

  const hasExplicitCorrectionVerb =
    /\b(?:corrijo|correccion|rectifico|cambi(?:ar|o|emos)|modific(?:ar|o)|actualiz(?:ar|o)|no\s+era\s+(?:\d+|el|hasta)|en\s+realidad\s+(?:es|son|paga|cubr|vence)|nueva\s+cuota|nuevo\s+valor|cuota\s+(?:real|correcta))\b/.test(
      normalized,
    );
  const isAnnualIncrementScriptQuote =
    /\b(?:a\s+partir\s+de\s+enero|pasando\s+de\s+\$?\d|actualizacion\s+anual|incremento\s+(?:anual|del?|por\s+rango|en\s+enero)|tarifa\s+(?:de\s+)?2027|nuevo\s+valor\s+en\s+enero|en\s+enero\s+(?:de\s+)?2027\s+(?:su\s+cuota|la\s+cuota|queda|pasa|sube))\b/.test(
      normalized,
    );
  const hasExplicitQuotaCorrection =
    hasExplicitCorrectionVerb ||
    (!isAnnualIncrementScriptQuote &&
      (/\b(?:(?:el\s+)?valor\s+de\s+(?:la|su|las|sus)\s+cuotas?(?:\s+(?:actual|mensual|es|era|son|quedo|queda|de))?|(?:la|su|las|sus)\s+cuotas?\s+(?:es|era|son|real|correcta|de|(?:quedo|queda)\s+en)|cuotas?\s+(?:actual|mensual|base)\s+(?:de|es|son|(?:quedo|queda)\s+en)|paga\s+mensual(?:mente)?|mensualmente\s+paga|pago\s+mensual)\b/.test(
        normalized,
      ) ||
        /(?:^|[,.;]\s*)cuota\s+(?:de\s+|por\s+)?\$?\s*(?:\d|[a-z]+(?:\s+y\s+[a-z]+)?\s+mil)\b/.test(
          normalized,
        )));
  const hasPaymentTotalPhrase =
    /\b(?:pagaria|pagarian|total\s+a\s+pagar|valor\s+a\s+pagar|monto\s+a\s+pagar|valor\s+total|monto\s+total|le\s+quedaria\s+en|me\s+quedaria\s+en|nos\s+quedaria\s+en|le\s+queda\s+en|le\s+saldria\s+en|le\s+sale\s+en|toca(?:ria)?\s+pagar|tendria\s+que\s+pagar|cancelaria)\b/.test(
      normalized,
    ) ||
    (!/\b(?:cuota|mensualidad)\s+(?:quedo|queda|quedaria)\s+en\b/.test(normalized) &&
      /\bquedaria\s+en\b/.test(normalized));
  const hasExplicitVigencyCorrection =
    /\b(?:corrijo|correccion|rectifico|cambi(?:ar|o|emos)|modific(?:ar|o)|actualiz(?:ar|o)|nueva\s+vigencia|nueva\s+fecha|no\s+era\s+(?:el|hasta)|en\s+realidad\s+(?:es\s+hasta|cubr|vence)|vigencia\s+(?:real|correcta|nueva|hasta\s+el))\b/.test(
      normalized,
    );

  // 1. Enmascarar cierres de acuerdo ("queda al día hasta...") antes de detectar objeciones o vigencias
  const monthNamesAlternation = Object.keys(SPANISH_MONTH_NAME_MAP).join('|');
  const closingDateFragmentPattern = `(?:20\\d{2}-\\d{1,2}-\\d{1,2}|\\d{1,2}[\\/\\-]\\d{1,2}(?:[\\/\\-]20\\d{2})?|(?:[a-z0-9]+\\s+(?:de\\s+|del\\s+|en\\s+)?(?:${monthNamesAlternation})(?:\\s+(?:de|del)\\s+20\\d{2}|\\s+20\\d{2})?)|(?:${monthNamesAlternation})(?:\\s+(?:de|del))?\\s+20\\d{2}|(?:fin|final|cierre|ultimo\\s+dia)\\s+(?:del?\\s+)?(?:mes(?:\\s+(?:de|del)\\s+(?:${monthNamesAlternation}))?|(?:${monthNamesAlternation}))(?:\\s+(?:de|del)?\\s*20\\d{2})?)`;
  const closingPaidThroughRegex = new RegExp(
    `\\b(?:(?:queda(?:ria|ndo|mos|ra|s)?|va\\s+a\\s+quedar|le\\s+queda(?:ria)?)\\s+(?:al\\s+dia\\s+)?(?:hasta(?:\\s+(?:el|la|al))?|al|el)|(?:se\\s+pone|poniendose|ponerse|ponte)\\s+al\\s+dia\\s+hasta(?:\\s+(?:el|la|al))?|(?:el\\s+)?(?:acuerdo|plan|convenio)\\s+(?:le\\s+)?(?:queda(?:ria)?|iria|va|cierra|finaliza|termina)\\s+(?:hasta(?:\\s+(?:el|la|al))?|al|el)|(?:acuerdo|convenio)\\s+hasta(?:\\s+(?:el|la|al))?|(?:finaliz(?:a|amos|aria|ar)|cerramos|cierra|termina(?:ria|mos|r)?|completamos|proyecta(?:do)?)\\s+(?:hasta(?:\\s+(?:el|la|al))?|al|el))\\s+${closingDateFragmentPattern}\\b`,
    'g',
  );
  let excludedClosingDateCount = 0;
  let closingMatch: RegExpExecArray | null;
  while ((closingMatch = closingPaidThroughRegex.exec(working)) !== null) {
    const beforeClosing = working.slice(Math.max(0, closingMatch.index - 24), closingMatch.index);
    const isActuallyBaseVigency = /\b(?:vigencia|ultimo\s+pago|cubrio|cubierto)\s*$/.test(
      beforeClosing,
    );
    if (!isActuallyBaseVigency) {
      excludedClosingDateCount += 1;
      working = maskSpan(working, closingMatch.index, closingMatch[0].length);
    }
  }
  const hasClosingAgreementPhrase =
    excludedClosingDateCount > 0 ||
    /\b(?:queda(?:ria|ndo|mos|ra)?\s+(?:al\s+dia\s+)?hasta|(?:acuerdo|convenio)\s+(?:le\s+)?(?:queda(?:ria)?|va|cierra|finaliza|termina)\s+hasta|finaliz(?:a|amos|aria)\s+hasta)\b/.test(
      normalized,
    );

  // 1b. Debate / objeción por intención (sin exigir palabras clave "objeción"/"debate")
  const workingNoDayJan2027 = working.replace(
    /\b\d{1,2}\s+de\s+enero\s+(?:de\s+|del\s+)?2027\b/g,
    ' ',
  );
  let objectionType: IncrementObjectionType | null = null;
  if (
    /(alza\s+(?:es\s+)?alta|subio\s+mucho|muy\s+car|demasiado\s+car|costos|presupuesto|inesperad|no\s+me\s+alcanza|no\s+tengo|no\s+puedo\s+pagar|no\s+me\s+da|muy\s+pesad|apretad|exagerad|excesiv|esta\s+car|carisimo)/.test(
      workingNoDayJan2027,
    )
  ) {
    objectionType = 'budget';
  } else if (
    /(por\s*que\s+(?:sube|aumenta|incrementa|cambio|llega\s+mas\s+car)|cada\s+ano|todos\s+los\s+anos|siempre\s+lo\s+mismo|otra\s+vez\s+sub|motivo|razon|origen|de\s+donde\s+sale)/.test(
      workingNoDayJan2027,
    )
  ) {
    objectionType = 'origin';
  } else if (
    /(resum|claridad|breve|en\s+pocas\s+palabras|concret|al\s+grano|digame\s+rapido|cuanto\s+queda\s+en\s+total)/.test(
      workingNoDayJan2027,
    )
  ) {
    objectionType = 'summary';
  } else if (
    /(guion|enero\s+(?:de\s+)?2027|sube\s+en\s+2027|necesidad|respaldo|cremacion|boveda|carroza|flores|religios|cobertura|que\s+incluye|para\s+que\s+sirve|beneficios|vale\s+la\s+pena)/.test(
      workingNoDayJan2027,
    )
  ) {
    objectionType = 'necessity';
  }

  // Enmascarar referencia explícita al incremento de enero 2027 si NO es vigencia del cliente
  const incrementRef2027Match =
    /\b(?:a\s+partir\s+de|desde|en|incremento\s+(?:de|en)|sube\s+en|aumento\s+(?:de|en)|actualizacion\s+(?:de|en)|guion\s+(?:de|para)|ipc\s+(?:de|en))\s+(?:el\s+)?enero\s+(?:de\s+|del\s+)?2027\b|\bsube\s+en\s+2027\b/.exec(
      working,
    );
  if (
    incrementRef2027Match &&
    !/\b(?:vigencia|al\s+dia|cubierto|pague|pago\s+hasta|cubre\s+hasta)\s+(?:el\s+|hasta\s+)?(?:enero\s+(?:de\s+|del\s+)?)?2027\b/.test(
      working,
    )
  ) {
    suggestedInterpretations.push('Referencia incremento anual → 2027-01-01');
    working = maskSpan(
      working,
      incrementRef2027Match.index,
      incrementRef2027Match[0].length,
    );
  }

  // Enmascarar números no financieros de guion/conversación (contrato, póliza, celular, cédula, radicado, etc.)
  const nonFinancialIdRegex =
    /\b(?:num(?:ero)?\s+de\s+(?:contrato|poliza|radicado|cedula|documento|telefono|celular|cuenta|referencia|codigo|factura|recibo)|contrato|poliza|radicado|referencia|codigo|cedula|documento|nit|celular|telefono|tel|whatsapp|extension|ext|linea|ticket|caso|orden|factura|recibo|comprobante)\s*(?:es|fue|numero|num|no\.?|nro\.?|#|:)?\s*[\d\s\-]{3,16}\b/g;
  let idMatch: RegExpExecArray | null;
  while ((idMatch = nonFinancialIdRegex.exec(working)) !== null) {
    working = maskSpan(working, idMatch.index, idMatch[0].length);
  }

  // 2. Vigencia (fecha que le cubrió el pago, excluyendo promesas futuras)
  let coveredUntilIso: string | null = null;
  let vigencyAmbiguous = false;
  let dateHadExplicitYear = false;
  let inferredYear: number | null = null;
  let isBeforeToday = false;
  let isEndOfMonthOrClamped = false;
  let missingExactDay = false;
  let excludedPromiseDateCount = 0;

  const promiseDateRegex = new RegExp(
    `\\b(?:promesa(?:\\s+de\\s+pago)?|compromis[oa]|me\\s+comprometo|se\\s+compromete|acuerdo\\s+de\\s+pago|(?:va\\s+a\\s+|voy\\s+a\\s+|puede\\s+|pasa\\s+a\\s+)?(?:pagar|paga|pago|cancelar|cancela|cancelo|consignar|consigna|consigno|abonar|abona|abono|transferir|transfiere))\\s+(?:para(?:\\s+el)?|el)\\s+(?:20\\d{2}-\\d{1,2}-\\d{1,2}|\\d{1,2}[\\/\\-]\\d{1,2}(?:[\\/\\-]20\\d{2})?|(?:[a-z0-9]+\\s+(?:de\\s+|del\\s+|en\\s+)?(?:${monthNamesAlternation})(?:\\s+(?:de|del)\\s+20\\d{2}|\\s+20\\d{2})?)|(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|manana|quincena|fin\\s+de\\s+semana)|(?:\\d{1,2}|[a-z]+)(?!\\s*(?:mil|pesos|cop|cuotas?|mes(?:es)?|%|por\\s*ciento)))\\b`,
    'g',
  );
  let promiseMatch: RegExpExecArray | null;
  while ((promiseMatch = promiseDateRegex.exec(working)) !== null) {
    const beforePromise = working.slice(Math.max(0, promiseMatch.index - 28), promiseMatch.index);
    const isActuallyCoverageHistory =
      /\b(?:ultimo|anterior|cubrio|cubierto|realizo|hizo|hasta|vigencia)\s*$/.test(
        beforePromise,
      );
    if (!isActuallyCoverageHistory) {
      excludedPromiseDateCount += 1;
      working = maskSpan(working, promiseMatch.index, promiseMatch[0].length);
    }
  }

  const hasUntilClosureCue =
    /\b(?:hasta(?:\s+(?:el|la|al|fin))?|vigencia(?:\s+(?:hasta|al|del?))?|al\s+dia(?:\s+hasta)?|cubr(?:e|io)\s+hasta|cubierto\s+hasta)\b/.test(
      working,
    );

  const isoMatch = /\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/.exec(working);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const mo = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    const clampedRes = toIsoDateClamped(y, mo, d);
    if (clampedRes) {
      coveredUntilIso = clampedRes.iso;
      dateHadExplicitYear = true;
      inferredYear = y;
      working = maskSpan(working, isoMatch.index, isoMatch[0].length);
      if (clampedRes.clamped) {
        vigencyAmbiguous = true;
        isEndOfMonthOrClamped = true;
        warnings.push(
          `El día ${d} excede los días del mes; se ajustó tentativamente a ${clampedRes.iso}.`,
        );
      }
    }
  }

  if (!coveredUntilIso) {
    const dmyMatch = /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/.exec(working);
    if (dmyMatch) {
      const y = Number(dmyMatch[3]);
      const mo = Number(dmyMatch[2]);
      const d = Number(dmyMatch[1]);
      const clampedRes = toIsoDateClamped(y, mo, d);
      if (clampedRes) {
        coveredUntilIso = clampedRes.iso;
        dateHadExplicitYear = true;
        inferredYear = y;
        working = maskSpan(working, dmyMatch.index, dmyMatch[0].length);
        if (clampedRes.clamped) {
          vigencyAmbiguous = true;
          isEndOfMonthOrClamped = true;
          warnings.push(
            `El día ${d} excede los días del mes; se ajustó tentativamente a ${clampedRes.iso}.`,
          );
        }
      }
    }
  }

  if (!coveredUntilIso) {
    const endOfMonthRegex = new RegExp(
      `\\b(?:(?:hasta|al|a)\\s+)?(?:fin|final|cierre|ultimo\\s+dia)\\s+(?:del?\\s+)?(?:mes(?:\\s+(?:de|del)\\s+(${monthNamesAlternation}))?|(${monthNamesAlternation}))(?:\\s+(?:de|del)?\\s*(20\\d{2}))?\\b`,
    );
    const eomMatch = endOfMonthRegex.exec(working);
    if (eomMatch) {
      const monthName = eomMatch[1] || eomMatch[2];
      const explicitYear = eomMatch[3];
      const mo = monthName
        ? SPANISH_MONTH_NAME_MAP[monthName]
        : referenceDate.getMonth() + 1;
      const yr = explicitYear ? Number(explicitYear) : referenceYear;
      const lastDay = new Date(yr, mo, 0).getDate();
      const iso = toIsoDateIfValid(yr, mo, lastDay);
      if (iso) {
        coveredUntilIso = iso;
        vigencyAmbiguous = true;
        isEndOfMonthOrClamped = true;
        missingExactDay = true;
        dateHadExplicitYear = Boolean(explicitYear);
        inferredYear = yr;
        working = maskSpan(working, eomMatch.index, eomMatch[0].length);
        suggestedInterpretations.push(`"${eomMatch[0].trim()}" → ${iso}`);
        warnings.push(
          `Cierre de mes ambiguo ("${eomMatch[0].trim()}"); se estimó ${iso}. Confirma la fecha exacta.`,
        );
      }
    }
  }

  if (!coveredUntilIso) {
    const cuedDayMonthYear = new RegExp(
      `\\b(?:hasta|vigencia(?:\\s+(?:hasta|al|del?))?|al\\s+dia\\s+hasta|cubr(?:e|io)\\s+hasta|cubierto\\s+hasta)\\s+(?:el\\s+|la\\s+|al\\s+)?([a-z0-9]+)\\s+(?:de\\s+|del\\s+|en\\s+)?(${monthNamesAlternation})(?:\\s+(?:de|del)\\s+(20\\d{2})|\\s+(20\\d{2}))?\\b`,
    );
    const wordOrNumDayMonthYear = new RegExp(
      `(?:\\b(?:hasta\\s+)?(?:el|al)\\s+)?\\b([a-z0-9]+)\\s+(?:de\\s+|del\\s+|en\\s+)?(${monthNamesAlternation})(?:\\s+(?:de|del)\\s+(20\\d{2})|\\s+(20\\d{2}))?\\b`,
    );
    const dmyTextMatch = cuedDayMonthYear.exec(working) ?? wordOrNumDayMonthYear.exec(working);
    if (dmyTextMatch) {
      const dayParsed = parseSpanishNumberExpression(dmyTextMatch[1]);
      const monthNum = SPANISH_MONTH_NAME_MAP[dmyTextMatch[2]];
      const explicitYear = dmyTextMatch[3] || dmyTextMatch[4];
      const yearNum = explicitYear ? Number(explicitYear) : referenceYear;

      if (dayParsed !== null && dayParsed >= 1 && dayParsed <= 31 && monthNum) {
        const clampedRes = toIsoDateClamped(yearNum, monthNum, dayParsed);
        if (clampedRes) {
          coveredUntilIso = clampedRes.iso;
          dateHadExplicitYear = Boolean(explicitYear);
          inferredYear = yearNum;
          working = maskSpan(working, dmyTextMatch.index, dmyTextMatch[0].length);
          suggestedInterpretations.push(
            `${dmyTextMatch[0].trim()} → ${clampedRes.iso}`,
          );
          if (clampedRes.clamped) {
            vigencyAmbiguous = true;
            isEndOfMonthOrClamped = true;
            warnings.push(
              `El día ${dayParsed} no existe en ${dmyTextMatch[2]} de ${yearNum}; se ajustó al cierre ${clampedRes.iso} para confirmar.`,
            );
          }
        }
      }
    }
  }

  if (!coveredUntilIso) {
    const dmSlashMatch = /\b(\d{1,2})[\/\-](\d{1,2})\b/.exec(working);
    if (dmSlashMatch) {
      const d = Number(dmSlashMatch[1]);
      const mo = Number(dmSlashMatch[2]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        const clampedRes = toIsoDateClamped(referenceYear, mo, d);
        if (clampedRes) {
          coveredUntilIso = clampedRes.iso;
          dateHadExplicitYear = false;
          inferredYear = referenceYear;
          working = maskSpan(working, dmSlashMatch.index, dmSlashMatch[0].length);
          suggestedInterpretations.push(`${dmSlashMatch[0]} → ${clampedRes.iso}`);
          if (clampedRes.clamped) {
            vigencyAmbiguous = true;
            isEndOfMonthOrClamped = true;
            warnings.push(
              `El día ${d} excede los días del mes; se ajustó tentativamente a ${clampedRes.iso}.`,
            );
          }
        }
      }
    }
  }

  if (!coveredUntilIso) {
    const numericMonthYear = /\b(\d{1,2})[\/\-](20\d{2})\b/.exec(working);
    if (numericMonthYear) {
      const monthNum = Number(numericMonthYear[1]);
      const yearNum = Number(numericMonthYear[2]);
      const iso = toIsoDateIfValid(yearNum, monthNum, 1);
      if (iso) {
        coveredUntilIso = iso;
        vigencyAmbiguous = true;
        missingExactDay = true;
        dateHadExplicitYear = true;
        inferredYear = yearNum;
        working = maskSpan(working, numericMonthYear.index, numericMonthYear[0].length);
        warnings.push('Vigencia sin día exacto (solo mes/año); confirma el día de corte.');
      }
    }
  }

  if (!coveredUntilIso) {
    const textMonthYear = new RegExp(
      `\\b(${monthNamesAlternation})(?:\\s+(?:de|del))?\\s+(20\\d{2})\\b`,
    ).exec(working);
    if (textMonthYear) {
      const monthNum = SPANISH_MONTH_NAME_MAP[textMonthYear[1]];
      const yearNum = Number(textMonthYear[2]);
      const iso = toIsoDateIfValid(yearNum, monthNum, 1);
      if (iso) {
        coveredUntilIso = iso;
        vigencyAmbiguous = true;
        missingExactDay = true;
        dateHadExplicitYear = true;
        inferredYear = yearNum;
        working = maskSpan(working, textMonthYear.index, textMonthYear[0].length);
        warnings.push('Vigencia sin día exacto (solo mes/año); confirma el día de corte.');
      }
    }
  }

  if (excludedClosingDateCount > 0) {
    suggestedInterpretations.push('Fecha de cierre de acuerdo excluida de vigencia');
  }

  if (excludedPromiseDateCount > 0) {
    suggestedInterpretations.push('Promesa/pago futuro excluido de vigencia');
    if (!coveredUntilIso) {
      warnings.push(
        'Se detectó una fecha de promesa o pago futuro; no se asignó como día de vigencia (fecha cubierta por el último pago).',
      );
    }
  }

  const hasMoraOrPastCoverageCue =
    /\b(?:atrasad[oa]s?|en\s+mora|mora|vencid[oa]s?|ultimo\s+pago|cubrio|deb[ea]|deuda)\b/.test(
      normalized,
    );
  if (coveredUntilIso && coveredUntilIso < todayIso) {
    isBeforeToday = true;
    const autoMoraStatus = calculateVigencyBillingStatus(referenceDate, coveredUntilIso);
    if (autoMoraStatus && autoMoraStatus.overdueMonths > 0) {
      suggestedInterpretations.push(
        `Mora automática (${autoMoraStatus.overdueMonths} ${
          autoMoraStatus.overdueMonths === 1 ? 'cuota vencida' : 'cuotas vencidas'
        })`,
      );
    }
  } else if (
    coveredUntilIso &&
    coveredUntilIso > todayIso &&
    dateHadExplicitYear &&
    hasMoraOrPastCoverageCue
  ) {
    vigencyAmbiguous = true;
    warnings.push(
      `Año contradictorio para mora: la fecha ${coveredUntilIso} es posterior a hoy (${todayIso}); confirma el año correcto.`,
    );
  }

  // 3. Ofrecimiento amplio de meses (>= 1) y descuentos (0%–100%), incluyendo giros coloquiales
  const hasFixedBaseCallState = Boolean(
    prev?.currentAmount && prev.currentAmount > 0 && prev?.coveredUntilIso,
  );
  let discountPercent: number | null = null;
  let totalMonths: number | null = null;
  let discountAmbiguous = false;
  let monthsAmbiguous = false;
  let isNonPresetDiscount = false;
  let ambiguousOfferValue: number | null = null;
  let canOfferSwapMonthsOrDiscount = false;

  const isPresetDiscount = (pct: number): boolean =>
    (DISCOUNT_PERCENT_OPTIONS as readonly number[]).includes(pct);

  const INCREMENT_CLAUSE_BEFORE_RE =
    /\b(?:increment[aoe][a-z]*|aument[aoe][a-z]*|sub[eia][a-z]*|alza|ajuste|reajuste|tramo|rango|ipc|interes(?:es)?)\b(?![^,.]*\b(?:descuento|rebaja|promocion)\b)[^,.]*$/;
  const INCREMENT_POST_RE =
    /^\s*(?:de\s+)?(?:incremento|aumento|alza|ajuste|reajuste|subida|ipc|interes(?:es)?)\b/;

  // 3a. Solo descuento por mención EXPLÍCITA (0% por defecto; prohibido inferir desde MMASIVOS_BRACKETS o asumir 10%)
  const noDiscountMatch =
    /\b(?:sin\s+descuento|sin\s+ningun\s+descuento|cero\s+(?:de\s+)?descuento|(?:al|en)\s+(?:0|cero)(?:\s*(?:%|por\s*ciento|de\s+descuento))?|0\s*(?:%|por\s*ciento)|cero\s+por\s*ciento)\b/.exec(
      working,
    );
  if (noDiscountMatch) {
    discountPercent = 0;
    working = maskSpan(working, noDiscountMatch.index, noDiscountMatch[0].length);
  } else {
    const explicitPctRegex = new RegExp(
      `(?:\\bdescuento\\s+(?:del?\\s+)?(${SPANISH_OFFER_NUM_REGEX_PART})(?:\\s*(?:%|por\\s*ciento))?\\b(?!\\s*(?:mil|pesos|cop)))|(?:\\b(${SPANISH_OFFER_NUM_REGEX_PART})\\s*(?:%|por\\s*ciento)?\\s+de\\s+descuento\\b)|(?:\\b(${SPANISH_OFFER_NUM_REGEX_PART})\\s*(?:%|por\\s*ciento)\\s+descuento\\b)|(?:\\b(${SPANISH_OFFER_NUM_REGEX_PART})\\s*(?:%|por\\s*ciento)(?!\\s*(?:de\\s+)?(?:incremento|aumento|alza|ajuste|reajuste|subida|ipc|interes)))`,
      'g',
    );
    let pctMatch: RegExpExecArray | null;
    while ((pctMatch = explicitPctRegex.exec(working)) !== null) {
      const hasExplicitDiscountWord = /\bdescuento\b/.test(pctMatch[0]);
      const beforePct = working.slice(Math.max(0, pctMatch.index - 42), pctMatch.index);
      const afterPct = working.slice(
        pctMatch.index + pctMatch[0].length,
        Math.min(working.length, pctMatch.index + pctMatch[0].length + 32),
      );
      if (
        !hasExplicitDiscountWord &&
        (INCREMENT_CLAUSE_BEFORE_RE.test(beforePct) || INCREMENT_POST_RE.test(afterPct))
      ) {
        working = maskSpan(working, pctMatch.index, pctMatch[0].length);
        continue;
      }
      const rawPctExpr = pctMatch[1] || pctMatch[2] || pctMatch[3] || pctMatch[4];
      const pctVal = parseSpanishNumberExpression(rawPctExpr);
      working = maskSpan(working, pctMatch.index, pctMatch[0].length);
      if (pctVal !== null && pctVal >= 0 && pctVal <= 100) {
        discountPercent = Math.round(pctVal);
        if (!isPresetDiscount(discountPercent)) {
          discountAmbiguous = true;
          isNonPresetDiscount = true;
          ambiguousOfferValue = discountPercent;
          warnings.push(
            `Descuento explícito (${discountPercent}%) fuera de los presets estándar (0, 10, 15, 20, 30%); confirma antes de aplicar.`,
          );
        }
        break;
      }
    }
  }

  // 3b. Pares abreviados: "3 con el 15", "6 al 30", "4 con 10" — conservar solo meses si aplica, ignorar descuento por voz
  if (totalMonths === null) {
    const pairedOfferRegex = new RegExp(
      `\\b(${SPANISH_OFFER_NUM_REGEX_PART})\\s+(?:(?:cuotas?|mes(?:es)?)\\s+)?(?:con\\s+el|con|al)\\s+(${SPANISH_OFFER_NUM_REGEX_PART})\\b(?!\\s*(?:mil|millon|pesos|cop|cuotas?|mes(?:es)?))`,
    );
    const pairedMatch = pairedOfferRegex.exec(working);
    if (pairedMatch) {
      const mVal = parseSpanishNumberExpression(pairedMatch[1]);
      const dVal = parseSpanishNumberExpression(pairedMatch[2]);
      const hasMonthWord = /\b(?:cuotas?|mes(?:es)?)\b/.test(pairedMatch[0]);
      const beforePair = working.slice(Math.max(0, pairedMatch.index - 28), pairedMatch.index);
      const precededByQuotaWord =
        /\b(?:cuota|mensualidad|valor|saldo|deuda|paga(?:ndo)?|abono|cobro)\b(?:\s+(?:de|es|era|por|en))?\s*$/.test(
          beforePair,
        ) && !/\bque\s+pague\s*$/.test(beforePair);

      if (
        mVal !== null &&
        dVal !== null &&
        mVal >= 1 &&
        (hasMonthWord ? mVal <= 120 : mVal <= 24) &&
        !precededByQuotaWord &&
        dVal >= 0 &&
        dVal <= 100
      ) {
        totalMonths = Math.round(mVal);
        working = maskSpan(working, pairedMatch.index, pairedMatch[0].length);
      }
    }
  }

  // 3c. Meses / Cuotas explícitos ("4 cuotas", "8 meses", "18 cuotas", etc.)
  if (totalMonths === null) {
    const monthsRegex = new RegExp(
      `\\b(${SPANISH_OFFER_NUM_REGEX_PART})\\s*(?:cuotas?|mes(?:es)?)\\b`,
    );
    const monthsMatch = monthsRegex.exec(working);
    if (monthsMatch) {
      const beforeMonths = working.slice(Math.max(0, monthsMatch.index - 28), monthsMatch.index);
      const afterMonths = working.slice(
        monthsMatch.index + monthsMatch[0].length,
        Math.min(working.length, monthsMatch.index + monthsMatch[0].length + 32),
      );
      const isArrearsReferenceWithDiscount =
        hasFixedBaseCallState &&
        discountPercent !== null &&
        (/\b(?:sobre|en|de|por|a|para)\s+(?:(?:las?|los?|esas?|esos?|estas?|estos?|sus?|mis?)\s+)?$/.test(
          beforeMonths,
        ) ||
          /^\s*(?:atrasad[oa]s?|vencid[oa]s?|en\s+mora|de\s+mora|adeudad[oa]s?|pendientes?|que\s+(?:debe|lleva|tiene|adeuda|estan?)|del\s+saldo)\b/.test(
            afterMonths,
          ) ||
          !/\b(?:cambi|pas|ofre(?:zc|c)|manej|trabaj|cuadr|paut|acord|pact|ampli|extiend|extend|sub[ea]|baj[ea]|pag(?:ar|ue)\s+\d)/.test(
            normalized,
          ));

      working = maskSpan(working, monthsMatch.index, monthsMatch[0].length);
      if (!isArrearsReferenceWithDiscount) {
        const mVal = parseSpanishNumberExpression(monthsMatch[1]);
        if (mVal !== null && mVal >= 1 && mVal <= 120) {
          totalMonths = Math.round(mVal);
        } else if (mVal !== null) {
          monthsAmbiguous = true;
          warnings.push(
            `Cantidad de meses detectada (${mVal}) fuera del rango permitido (1 a 120).`,
          );
        }
      }
    }
  }

  // 3d. Giros coloquiales de meses ("ofrezcámosle 6", "manejémoslo a 3", "que pague 4", "ponte al día con 5")
  const skipColloquialMonthsForDiscountOnly =
    hasFixedBaseCallState &&
    discountPercent !== null &&
    !hasExplicitQuotaCorrection &&
    !hasExplicitVigencyCorrection;
  if (totalMonths === null && !skipColloquialMonthsForDiscountOnly) {
    const verbOfferMonthsRegex = new RegExp(
      `\\b(?:ofre(?:zc|c)[a-z]*|manej[a-z]*|trabaj[a-z]*|hag[a-z]*|cuadr[a-z]*|paut[a-z]*|acord[a-z]*|pact[a-z]*|cerremos|cerrar)(?:\\s+(?:a|en|por|con))?\\s+(${SPANISH_OFFER_NUM_REGEX_PART})\\b(?!\\s*(?:mil|millon|pesos|cop|%|por\\s*ciento|de\\s+descuento))`,
    );
    const verbMatch = verbOfferMonthsRegex.exec(working);
    if (verbMatch) {
      const mVal = parseSpanishNumberExpression(verbMatch[1]);
      if (mVal !== null && mVal >= 1 && mVal <= 24) {
        if (mVal === 10 || mVal === 15 || mVal === 20) {
          // No confundir posibles porcentajes hablados con meses; enmascarar para que se aplique descuento manualmente
          working = maskSpan(working, verbMatch.index, verbMatch[0].length);
        } else {
          totalMonths = Math.round(mVal);
          working = maskSpan(working, verbMatch.index, verbMatch[0].length);
        }
      }
    }
  }

  if (totalMonths === null && !skipColloquialMonthsForDiscountOnly) {
    const payMonthsRegex = new RegExp(
      `\\b(?:que\\s+(?:nos\\s+)?(?:pague|cancele|abone|aplique)|(?:ponte|ponerse|ponernos|se\\s+pone|queda(?:r|ndo)?)\\s+al\\s+dia\\s+con)\\s+(?:a\\s+)?(${SPANISH_OFFER_NUM_REGEX_PART})\\b(?!\\s*(?:mil|millon|pesos|cop|%|por\\s*ciento|de\\s+descuento|hasta))`,
    );
    const payMatch = payMonthsRegex.exec(working);
    if (payMatch) {
      const mVal = parseSpanishNumberExpression(payMatch[1]);
      const maxColloquial = /al\s+dia\s+con/.test(payMatch[0]) ? 24 : 12;
      if (mVal !== null && mVal >= 1 && mVal <= maxColloquial) {
        totalMonths = Math.round(mVal);
        working = maskSpan(working, payMatch.index, payMatch[0].length);
      }
    }
  }

  // 3e. Giros coloquiales de descuento sin "%": solo enmascarar para que nunca contaminen cuota ni meses (descuento manual)
  const colloquialDiscountRegex = new RegExp(
    `\\b(?:con\\s+el|al|dejesel[oa]\\s+(?:en|al)|dejem[oa]sl[oa]\\s+(?:en|al)|dejel[oa]\\s+(?:en|al)|se\\s+l[oa]\\s+dejo\\s+(?:en|al)|ofre(?:zc|c)[a-z]*\\s+el|aplique[a-z]*\\s+(?:el|un)|darle\\s+(?:el|un)|hagale\\s+(?:el|un))\\s+(${SPANISH_OFFER_NUM_REGEX_PART})\\b(?!\\s*(?:mil|millon|pesos|cop|cuotas?|mes(?:es)?))`,
    'g',
  );
  let colDtoMatch: RegExpExecArray | null;
  while ((colDtoMatch = colloquialDiscountRegex.exec(working)) !== null) {
    const dVal = parseSpanishNumberExpression(colDtoMatch[1]);
    const beforeCol = working.slice(Math.max(0, colDtoMatch.index - 40), colDtoMatch.index);
    const afterCol = working.slice(
      colDtoMatch.index + colDtoMatch[0].length,
      Math.min(working.length, colDtoMatch.index + colDtoMatch[0].length + 28),
    );
    const isCuotaOrVigencyBefore = /\b(?:cuota|mensualidad|vigencia|hasta)\s*$/.test(beforeCol);
    const isIncrementContext =
      INCREMENT_CLAUSE_BEFORE_RE.test(beforeCol) || INCREMENT_POST_RE.test(afterCol);
    if (
      dVal !== null &&
      dVal >= 0 &&
      dVal <= 50 &&
      !isCuotaOrVigencyBefore &&
      !isIncrementContext
    ) {
      working = maskSpan(working, colDtoMatch.index, colDtoMatch[0].length);
    }
  }
  void discountPercent;
  void discountAmbiguous;
  void isNonPresetDiscount;
  void ambiguousOfferValue;
  void canOfferSwapMonthsOrDiscount;
  void isPresetDiscount;

  // 4. Valor de la cuota mensual en COP (distinguiendo cuota mensual vs saldo total atrasado y protegiendo cuota ya fijada)
  let currentAmount: number | null = null;
  let quotaAmbiguous = false;
  let hasMultipleAmountConflict = false;
  let rawAmountCandidate: number | null = null;
  let amountScaleMode: 'thousand' | 'literal' | null = null;
  let suspectedBalanceAmount: number | null = null;
  let isSuspectedBalanceOnly = false;

  const numberCandidates = extractNumberCandidatesWithPositions(working, normalized);

  const hasFixedVigencyState = Boolean(prev?.coveredUntilIso);
  if (hasFixedVigencyState && coveredUntilIso && !hasExplicitVigencyCorrection) {
    coveredUntilIso = null;
    vigencyAmbiguous = false;
    missingExactDay = false;
    isEndOfMonthOrClamped = false;
    suggestedInterpretations.push(`Vigencia fija conservada (${prev?.coveredUntilIso})`);
  }

  if (!coveredUntilIso && !hasFixedVigencyState) {
    const dayCandidateIdx = numberCandidates.findIndex(
      (c) =>
        c.isExplicitDayContext &&
        c.value >= 1 &&
        c.value <= 31 &&
        !c.hasExplicitQuotaKeyword &&
        !c.isBalanceOrArrearsContext,
    );
    if (dayCandidateIdx !== -1) {
      const dayCand = numberCandidates[dayCandidateIdx];
      let baseYr = referenceYear;
      let baseMo = referenceDate.getMonth() + 1;
      if (prev?.coveredUntilIso && /^\d{4}-\d{2}-\d{2}$/.test(prev.coveredUntilIso)) {
        baseYr = Number(prev.coveredUntilIso.slice(0, 4));
        baseMo = Number(prev.coveredUntilIso.slice(5, 7));
        inferredFromPreviousState.push('coveredUntilIso');
      }
      const clampedRes = toIsoDateClamped(baseYr, baseMo, Math.round(dayCand.value));
      if (clampedRes) {
        coveredUntilIso = clampedRes.iso;
        vigencyAmbiguous = true;
        inferredYear = baseYr;
        if (clampedRes.clamped) isEndOfMonthOrClamped = true;
        if (coveredUntilIso < todayIso) isBeforeToday = true;
        suggestedInterpretations.push(
          `día ${Math.round(dayCand.value)} → ${clampedRes.iso}`,
        );
        warnings.push(
          `Día de vigencia (${Math.round(dayCand.value)}) completado con mes ${String(baseMo).padStart(2, '0')}/${baseYr} → ${clampedRes.iso}. Confirma la fecha.`,
        );
        numberCandidates.splice(dayCandidateIdx, 1);
      }
    }
  }

  if (vigencyAmbiguous) {
    pushUniqueAmbiguous('coveredUntilIso');
  }

  const nonObjectionCandidates = numberCandidates.filter((c) => {
    if (
      prev?.currentAmount &&
      prev.currentAmount > 0 &&
      c.isObjectionDeltaContext &&
      !c.hasExplicitQuotaKeyword
    ) {
      return false;
    }
    return true;
  });

  const nonBalanceCandidates = nonObjectionCandidates.filter(
    (c) =>
      (!c.isBalanceOrArrearsContext || c.hasMonthlyQuotaContext) &&
      !c.isPaymentTotalContext &&
      c.rawExpr.trim().toLowerCase() !== 'primero' &&
      Math.round(c.value) !== 9003407247,
  );
  const balanceOnlyCandidates = nonObjectionCandidates.filter(
    (c) =>
      (c.isBalanceOrArrearsContext || c.isPaymentTotalContext) &&
      !c.hasMonthlyQuotaContext &&
      Math.round(c.value) !== 9003407247,
  );

  // Si cuota y vigencia ya están fijadas y solo dicen un número aislado (ej. "10", "15", "20", "30"),
  // NO lo conviertas en descuento ni sobrescribas la cuota (el descuento se ajusta manualmente).
  if (
    hasFixedBaseCallState &&
    !hasExplicitQuotaCorrection &&
    totalMonths === null &&
    nonBalanceCandidates.length === 1 &&
    !nonBalanceCandidates[0].hasMonthlyQuotaContext &&
    !nonBalanceCandidates[0].hasExplicitQuotaKeyword &&
    !nonBalanceCandidates[0].hasCurrencyHint &&
    nonBalanceCandidates[0].value >= 1 &&
    nonBalanceCandidates[0].value <= 50
  ) {
    nonBalanceCandidates.splice(0, 1);
  }

  const hasExistingQuotaOnly = Boolean(prev?.currentAmount && prev.currentAmount > 0);
  const hasExplicitBaseQuotaCandidate = nonBalanceCandidates.some(
    (c) => c.hasMonthlyQuotaContext,
  );
  const shouldSuppressQuotaReplacement =
    (hasExistingQuotaOnly &&
      !hasExplicitQuotaCorrection &&
      !hasExplicitBaseQuotaCandidate) ||
    (hasPaymentTotalPhrase &&
      !hasExplicitQuotaCorrection &&
      !hasExplicitBaseQuotaCandidate) ||
    (hasExistingQuotaOnly &&
      !hasExplicitQuotaCorrection &&
      (excludedClosingDateCount > 0 || hasClosingAgreementPhrase));

  const nonNumericWordCount = working
    .replace(/\$?\d+(?:[.,]\d{3})*(?:[.,]\d{1,2})?/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const isStandaloneShortUtterance =
    nonBalanceCandidates.length === 1 && nonNumericWordCount <= 4;

  // Filtrar montos que coinciden exactamente con un total/subtotal/valor ya calculado en pantalla
  const matchesPrevCalculatedTotal = (val: number): boolean => {
    const rv = Math.round(val);
    const checkMatch = (target: number | null | undefined): boolean => {
      if (!target || target <= 0) return false;
      const rt = Math.round(target);
      return rv === rt || (rt >= 10000 && rt % 1000 === 0 && rv === Math.round(rt / 1000));
    };
    if (checkMatch(prev?.grandTotal) || checkMatch(prev?.subtotalBeforeDiscount)) {
      return true;
    }
    if (
      prev?.newQuotaUnit &&
      prev.newQuotaUnit > 0 &&
      rv === Math.round(prev.newQuotaUnit) &&
      rv !== Math.round(prev.currentAmount ?? 0)
    ) {
      return true;
    }
    return false;
  };

  const literalLargeCandidates = shouldSuppressQuotaReplacement
    ? []
    : nonBalanceCandidates.filter((c) => {
        if (c.value < 1000) return false;
        if (matchesPrevCalculatedTotal(c.value)) {
          return false;
        }
        return true;
      });
  const ellipticShortCandidates = shouldSuppressQuotaReplacement
    ? []
    : nonBalanceCandidates.filter(
        (c) =>
          c.value >= 1 &&
          c.value <= 999 &&
          !c.hasExplicitScaleOrDecimal &&
          !c.isMonthOrPercentAfter &&
          !c.isExplicitDayContext &&
          Number.isInteger(c.value) &&
          !matchesPrevCalculatedTotal(c.value * 1000) &&
          (c.hasQuotaOrSaldoContext ||
            c.hasMonthlyQuotaContext ||
            isStandaloneShortUtterance ||
            Boolean(prev?.currentAmount)),
      );

  if (
    balanceOnlyCandidates.length > 0 &&
    (literalLargeCandidates.length > 0 || ellipticShortCandidates.length > 0)
  ) {
    const ignoredSaldo = balanceOnlyCandidates[0];
    const ignoredVal =
      ignoredSaldo.value >= 1 &&
      ignoredSaldo.value <= 999 &&
      !ignoredSaldo.hasExplicitScaleOrDecimal &&
      !ignoredSaldo.isMonthOrPercentAfter &&
      !ignoredSaldo.isExplicitDayContext
        ? Math.round(ignoredSaldo.value * 1000)
        : Math.round(ignoredSaldo.value);
    suspectedBalanceAmount = ignoredVal;
    suggestedInterpretations.push(
      `Saldo/mora omitido (${formatCompactPesos(ignoredVal)}) → se usó cuota mensual`,
    );
  }

  if (literalLargeCandidates.length > 0) {
    const monthlyPreferred = literalLargeCandidates.filter((c) => c.hasMonthlyQuotaContext);
    const hinted = literalLargeCandidates.filter((c) => c.hasCurrencyHint);
    const chosen = monthlyPreferred[0] ?? hinted[0] ?? literalLargeCandidates[0];
    currentAmount = Math.round(chosen.value);
    rawAmountCandidate = currentAmount;
    amountScaleMode = 'literal';

    const distinctLargeValues = Array.from(
      new Set(literalLargeCandidates.map((c) => Math.round(c.value))),
    );
    if (distinctLargeValues.length > 1 && monthlyPreferred.length !== 1) {
      quotaAmbiguous = true;
      hasMultipleAmountConflict = true;
      warnings.push(
        'Se detectaron múltiples valores en COP; confirma el valor exacto de la cuota.',
      );
    }

    if (
      prev?.currentAmount &&
      prev.currentAmount > 0 &&
      Math.round(prev.currentAmount) !== currentAmount &&
      !chosen.hasExplicitQuotaKeyword &&
      !hasUntilClosureCue &&
      !hasExplicitQuotaCorrection
    ) {
      quotaAmbiguous = true;
      inferredFromPreviousState.push('currentAmount');
      warnings.push(
        `Se detectó ${formatCompactPesos(currentAmount)} sin palabra clave; confirma si reemplaza la cuota previa (${formatCompactPesos(prev.currentAmount)}).`,
      );
    }
  } else if (ellipticShortCandidates.length > 0) {
    const monthlyPreferred = ellipticShortCandidates.filter((c) => c.hasMonthlyQuotaContext);
    const hinted = ellipticShortCandidates.filter((c) => c.hasCurrencyHint);
    const chosen = monthlyPreferred[0] ?? hinted[0] ?? ellipticShortCandidates[0];
    const scaled = Math.round(chosen.value * 1000);
    rawAmountCandidate = Math.round(chosen.value);
    amountScaleMode = 'thousand';
    currentAmount = scaled;

    const isClearAutoScaledQuota =
      chosen.hasMonthlyQuotaContext ||
      chosen.hasExplicitQuotaKeyword ||
      (isStandaloneShortUtterance && chosen.value >= 10);
    const replacesExistingWithoutCue =
      Boolean(prev?.currentAmount && prev.currentAmount > 0) &&
      !chosen.hasExplicitQuotaKeyword &&
      !hasUntilClosureCue &&
      !hasExplicitQuotaCorrection;

    suggestedInterpretations.push(
      `${chosen.rawExpr} → ${formatCompactPesos(scaled)} (×1.000)`,
    );

    if (replacesExistingWithoutCue) {
      quotaAmbiguous = true;
      inferredFromPreviousState.push('currentAmount');
      warnings.push(
        `Valor corto "${chosen.rawExpr}" interpretado como ${formatCompactPesos(scaled)} (×1.000); confirma si reemplaza ${formatCompactPesos(prev?.currentAmount ?? 0)} o es literal.`,
      );
    } else if (!isClearAutoScaledQuota) {
      quotaAmbiguous = true;
      warnings.push(
        `Valor corto "${chosen.rawExpr}" interpretado como ${formatCompactPesos(scaled)} (×1.000); confirma con el chip antes de aplicar.`,
      );
    }

    const distinctShortValues = Array.from(
      new Set(ellipticShortCandidates.map((c) => Math.round(c.value))),
    );
    if (distinctShortValues.length > 1 && monthlyPreferred.length !== 1) {
      quotaAmbiguous = true;
      hasMultipleAmountConflict = true;
      warnings.push('Se detectaron múltiples montos cortos; confirma cuál corresponde a la cuota.');
    }
  } else if (!shouldSuppressQuotaReplacement && balanceOnlyCandidates.length > 0) {
    const balCand = balanceOnlyCandidates[0];
    const balAmount =
      balCand.value >= 1 &&
      balCand.value <= 999 &&
      !balCand.hasExplicitScaleOrDecimal &&
      !balCand.isMonthOrPercentAfter &&
      !balCand.isExplicitDayContext
        ? Math.round(balCand.value * 1000)
        : Math.round(balCand.value);
    suspectedBalanceAmount = balAmount;
    isSuspectedBalanceOnly = true;
    rawAmountCandidate = Math.round(balCand.value);
    amountScaleMode =
      balCand.value >= 1 &&
      balCand.value <= 999 &&
      !balCand.hasExplicitScaleOrDecimal &&
      !balCand.isMonthOrPercentAfter &&
      !balCand.isExplicitDayContext
        ? 'thousand'
        : 'literal';
    quotaAmbiguous = true;
    suggestedInterpretations.push(
      `Posible saldo atrasado (${formatCompactPesos(balAmount)}) — no sobrescrito`,
    );
    warnings.push(
      `Parece un saldo atrasado (${formatCompactPesos(balAmount)}), confirma si es la cuota mensual o el total.`,
    );
  } else if (
    !shouldSuppressQuotaReplacement &&
    nonBalanceCandidates.length > 0 &&
    nonBalanceCandidates[0].hasCurrencyHint &&
    !nonBalanceCandidates[0].isMonthOrPercentAfter &&
    !nonBalanceCandidates[0].isExplicitDayContext &&
    !matchesPrevCalculatedTotal(nonBalanceCandidates[0].value) &&
    !(
      nonBalanceCandidates[0].value >= 1 &&
      nonBalanceCandidates[0].value <= 999 &&
      matchesPrevCalculatedTotal(nonBalanceCandidates[0].value * 1000)
    )
  ) {
    currentAmount = Math.round(nonBalanceCandidates[0].value);
    rawAmountCandidate = currentAmount;
    amountScaleMode = 'literal';
    quotaAmbiguous = true;
    warnings.push(
      'El valor detectado no está escalado como cuota mensual; confirma antes de aplicar.',
    );
  } else if (hadBrokenNumericFragment) {
    quotaAmbiguous = true;
    warnings.push(
      'Se omitió un fragmento numérico incompleto (ej. ",000"); confirma el valor exacto de la cuota.',
    );
  } else if (prev?.currentAmount && prev.currentAmount > 0) {
    inferredFromPreviousState.push('currentAmount');
    if (
      !coveredUntilIso &&
      totalMonths === null &&
      discountPercent === null &&
      objectionType === null
    ) {
      quotaAmbiguous = true;
      warnings.push('No se identificó un monto o instrucción clara en este segmento.');
    }
  } else {
    quotaAmbiguous = true;
    warnings.push('No se detectó un valor explícito de cuota en COP.');
  }

  // Guardrail de coherencia de cartera: salto brusco de orden de magnitud en currentAmount (sin decir "saldo total")
  const mentionsSaldoTotal = /\bsaldo\s+total\b/.test(normalized);
  if (
    currentAmount !== null &&
    currentAmount > 0 &&
    prev?.currentAmount &&
    prev.currentAmount > 0 &&
    !mentionsSaldoTotal
  ) {
    const magnitudeRatio = currentAmount / prev.currentAmount;
    if (magnitudeRatio >= 5 || magnitudeRatio <= 0.2) {
      quotaAmbiguous = true;
      hasMultipleAmountConflict = true;
      suggestedInterpretations.push(
        `Salto brusco: ${formatCompactPesos(prev.currentAmount)} → ${formatCompactPesos(currentAmount)}`,
      );
      warnings.push(
        `Salto brusco detectado en la cuota (${formatCompactPesos(prev.currentAmount)} → ${formatCompactPesos(currentAmount)}); confirma antes de aplicar.`,
      );
    }
  }

  if (quotaAmbiguous) {
    pushUniqueAmbiguous('currentAmount');
  }
  if (discountAmbiguous) {
    pushUniqueAmbiguous('discountPercent');
  }
  if (monthsAmbiguous) {
    pushUniqueAmbiguous('totalMonths');
  }

  if (totalMonths !== null) {
    suggestedInterpretations.push(`${totalMonths} ${totalMonths === 1 ? 'mes' : 'meses'}`);
  }
  if (discountPercent !== null) {
    suggestedInterpretations.push(`${discountPercent}% descuento`);
  }
  if (objectionType !== null) {
    const objLbl: Record<IncrementObjectionType, string> = {
      origin: 'por qué sube (origen)',
      budget: 'impacto / presupuesto',
      necessity: 'cobertura / respaldo',
      summary: 'resumen claro',
    };
    suggestedInterpretations.push(`Debate: ${objLbl[objectionType]}`);
  }

  // 5. Detección de eco de pantalla, cierres sin oferta y frases retóricas/meta (Regla 4)
  const isStrictMetaQuestion =
    /\bcuant[oa]s\s+(?:mes(?:es)?|cuotas?)\s+(?:tiene|son|lleva|serian?|equivale)\b/.test(
      normalized,
    );
  const hasScreenEchoPhrase =
    /\b(?:no\s+lo\s+ve[oa]\s+ahi|no\s+se\s+ve\s+ahi|no\s+aparece\s+ahi|ahi\s+no\s+se\s+ve|en\s+la\s+pantalla|en\s+la\s+calculadora|lo\s+que\s+(?:sale|dice|aparece)\s+ahi)\b/.test(
      normalized,
    );
  const hasHypotheticalMetaPhrase =
    /(?:^|\b)(?:y\s+)?(?:si\s+yo\s+(?:le\s+)?digo|como\s+si\s+yo\s+digo|por\s+ejemplo\s+si\s+(?:yo\s+)?digo)\b/.test(
      normalized,
    );
  const hasIncompleteClosingDayPhrase =
    coveredUntilIso === null &&
    excludedClosingDateCount === 0 &&
    /\b(?:quedaria|queda)\s+(?:el|al)\s+dia\b/.test(normalized);
  const hasMetaOrRhetoricalCue =
    isStrictMetaQuestion ||
    hasScreenEchoPhrase ||
    hasHypotheticalMetaPhrase ||
    hasIncompleteClosingDayPhrase;

  const paymentChannel = detectPaymentChannelFromText(cleanTranscript);

  const isClosingAgreementOnly =
    (excludedClosingDateCount > 0 || hasClosingAgreementPhrase) &&
    currentAmount === null &&
    coveredUntilIso === null &&
    totalMonths === null &&
    discountPercent === null &&
    objectionType === null &&
    paymentChannel === null;

  const allRawNumberCandidates = extractNumberCandidatesWithPositions(normalized, normalized);
  const matchesCalculatedOutputValue = (target: number | null | undefined): boolean => {
    if (!target || target <= 0) return false;
    const roundedTarget = Math.round(target);
    return allRawNumberCandidates.some((c) => {
      const rv = Math.round(c.value);
      return (
        rv === roundedTarget ||
        (roundedTarget >= 10000 &&
          roundedTarget % 1000 === 0 &&
          rv === Math.round(roundedTarget / 1000))
      );
    });
  };
  const mentionsGrandTotal = matchesCalculatedOutputValue(prev?.grandTotal);
  const mentionsSubtotal = matchesCalculatedOutputValue(prev?.subtotalBeforeDiscount);
  const mentionsNewQuota = matchesCalculatedOutputValue(prev?.newQuotaUnit);
  const hasExplicitNewOfferTermVerb =
    /\b(?:cambi(?:ar|o|emos)|pas(?:ar|o|emos)|ofre(?:zc|c)[a-z]*|manej[a-z]*|trabaj[a-z]*|cuadr[a-z]*|paut[a-z]*|acord[a-z]*|pact[a-z]*|ampli[a-z]*|extiend[a-z]*|extend[a-z]*)\b/.test(
      normalized,
    );
  if (
    totalMonths !== null &&
    (hasPaymentTotalPhrase || mentionsGrandTotal || mentionsSubtotal) &&
    !hasExplicitNewOfferTermVerb
  ) {
    totalMonths = null;
    monthsAmbiguous = false;
  }
  const mentionsPaidThrough =
    Boolean(prev?.paidThroughIso) &&
    (normalized.includes(stripAccentsLower(prev?.paidThroughIso ?? '')) ||
      excludedClosingDateCount > 0);
  const hasScreenSummaryPhrase =
    hasPaymentTotalPhrase ||
    /\b(?:total\s+(?:a\s+pagar|general\s+a\s+ofrecer)|alerta\s+cartera|valor\s+en\s+(?:el\s+)?sistema|acuerdo\s+de\s+pago|quedando\s+al\s+dia|queda(?:ria)?\s+al\s+dia\s+hasta)\b/.test(
      normalized,
    );
  const hasNewOfferChange =
    (totalMonths !== null && totalMonths !== (prev?.totalMonths ?? null)) ||
    (discountPercent !== null && discountPercent !== (prev?.discountPercent ?? null)) ||
    (objectionType !== null && objectionType !== (prev?.objectionType ?? null)) ||
    (paymentChannel !== null && paymentChannel !== (prev?.paymentChannel ?? null));
  const quotaUnchangedOrEmpty =
    currentAmount === null ||
    (Boolean(prev?.currentAmount && prev.currentAmount > 0) &&
      currentAmount === Math.round(prev?.currentAmount ?? 0));

  const isLiteralScreenSummaryEcho =
    Boolean(prev?.currentAmount && prev.currentAmount > 0) &&
    !hasExplicitQuotaCorrection &&
    !hasExplicitVigencyCorrection &&
    !hasNewOfferChange &&
    quotaUnchangedOrEmpty &&
    coveredUntilIso === null &&
    (mentionsGrandTotal ||
      mentionsSubtotal ||
      mentionsNewQuota ||
      mentionsPaidThrough ||
      hasScreenSummaryPhrase);

  const hasActionableSignal =
    currentAmount !== null ||
    coveredUntilIso !== null ||
    totalMonths !== null ||
    discountPercent !== null ||
    objectionType !== null ||
    paymentChannel !== null;
  const hasStrongQuotaOrDateCorrection =
    hasExplicitQuotaCorrection ||
    hasExplicitVigencyCorrection ||
    (hasUntilClosureCue && currentAmount !== null && coveredUntilIso !== null);

  let ignoredAsScreenEcho = false;
  let ignoredReason: string | null = null;
  if (
    (isStrictMetaQuestion || hasHypotheticalMetaPhrase || hasIncompleteClosingDayPhrase) &&
    !hasStrongQuotaOrDateCorrection
  ) {
    ignoredAsScreenEcho = true;
    ignoredReason = 'Frase retórica o meta omitida';
  } else if (
    hasMetaOrRhetoricalCue &&
    !hasActionableSignal &&
    !hasExplicitQuotaCorrection &&
    !hasExplicitVigencyCorrection
  ) {
    ignoredAsScreenEcho = true;
    ignoredReason = 'Frase retórica o meta sobre la pantalla omitida';
  } else if (isClosingAgreementOnly) {
    ignoredAsScreenEcho = true;
    ignoredReason = 'Cierre de acuerdo / fecha de salida omitida';
  } else if (isLiteralScreenSummaryEcho) {
    ignoredAsScreenEcho = true;
    ignoredReason = 'Eco literal del resumen en pantalla omitido';
  }

  if (ignoredAsScreenEcho) {
    return {
      transcript: cleanTranscript,
      extracted: {
        currentAmount: null,
        coveredUntilIso: null,
        totalMonths: null,
        discountPercent: null,
        objectionType: null,
        paymentChannel: null,
      },
      ambiguousFields: [],
      confidence: 0,
      needsConfirmation: false,
      warnings: [],
      simulation: null,
      incrementDefense: null,
      inferenceMeta: {
        rawAmountCandidate: null,
        amountScaleMode: null,
        dateHadExplicitYear: false,
        inferredYear: null,
        isBeforeToday: false,
        isEndOfMonthOrClamped: false,
        isCompleteQuotaUntilPhrase: false,
        hasUntilClosureCue: false,
        hasMultipleAmountConflict: false,
        missingExactDay: false,
        suspectedBalanceAmount: null,
        isSuspectedBalanceOnly: false,
        excludedPromiseDateCount,
        excludedClosingDateCount,
        hasClosingAgreementPhrase,
        ignoredAsScreenEcho: true,
        ignoredReason,
        isOfferOnlyTurn: false,
        hasExplicitQuotaCorrection,
        hasExplicitVigencyCorrection,
        ambiguousOfferValue: null,
        isNonPresetDiscount: false,
        canOfferSwapMonthsOrDiscount: false,
        suggestedInterpretations: [ignoredReason ?? 'Segmento omitido'],
        inferredFromPreviousState: [],
      },
    };
  }

  // 6. Confianza y confirmación obligatoria
  const hasExplicitSpeechConfidence =
    typeof options.speechConfidence === 'number' &&
    Number.isFinite(options.speechConfidence) &&
    options.speechConfidence > 0;

  let confidence = hasExplicitSpeechConfidence ? Number(options.speechConfidence) : 0.94;
  if (!cleanTranscript) {
    confidence = 0;
  } else {
    if (currentAmount === null && !(prev?.currentAmount && prev.currentAmount > 0)) {
      confidence = Math.min(confidence, 0.55);
    }
    if (isSuspectedBalanceOnly) confidence = Math.min(confidence, 0.62);
    if (vigencyAmbiguous) confidence -= 0.12;
    if (quotaAmbiguous && currentAmount !== null) confidence -= 0.18;
    if (monthsAmbiguous) confidence -= 0.1;
    if (discountAmbiguous) confidence -= 0.1;
  }
  confidence = Math.max(0, Math.min(1, Math.round(confidence * 100) / 100));

  const effectiveAmountForCalc =
    currentAmount !== null && currentAmount > 0
      ? currentAmount
      : prev?.currentAmount && prev.currentAmount > 0
        ? Math.round(prev.currentAmount)
        : null;

  const needsConfirmation =
    ambiguousFields.length > 0 ||
    effectiveAmountForCalc === null ||
    isSuspectedBalanceOnly ||
    confidence < 0.85;

  // 7. Cálculo exacto con calculator.ts (conservando cuota/vigencia previa y recalculando oferta en vivo)
  const effectiveVigency = coveredUntilIso ?? prev?.coveredUntilIso ?? '';
  const vigStatusForVoice = effectiveVigency
    ? calculateVigencyBillingStatus(referenceDate, effectiveVigency)
    : null;
  const effectiveMonths =
    totalMonths ??
    (coveredUntilIso !== null && vigStatusForVoice && vigStatusForVoice.overdueMonths > 0
      ? vigStatusForVoice.overdueMonths
      : prev?.totalMonths ??
        (vigStatusForVoice && vigStatusForVoice.overdueMonths > 0
          ? vigStatusForVoice.overdueMonths
          : 1));
  const isNewBaseCaseWithoutDiscount =
    discountPercent === null && (currentAmount !== null || coveredUntilIso !== null);
  const effectiveDiscount =
    discountPercent !== null
      ? discountPercent
      : isNewBaseCaseWithoutDiscount
        ? 0
        : (prev?.discountPercent ?? 0);

  const simulation =
    effectiveAmountForCalc !== null && effectiveAmountForCalc > 0
      ? calculateOfferSimulation({
          currentAmount: effectiveAmountForCalc,
          coveredUntilIso: effectiveVigency,
          totalMonths: effectiveMonths,
          discountPercent: effectiveDiscount,
        })
      : null;

  const incrementDefense = buildAnnualIncrementDefenseScript({
    beforeAmount: simulation?.currentAmount ?? null,
    afterAmount: simulation?.newQuotaUnit ?? null,
    incrementAmount: simulation?.rangeIncrementUnit ?? null,
    incrementPercentLabel: simulation?.bracket.percentageLabel ?? null,
    objectionType: objectionType ?? prev?.objectionType ?? 'origin',
    clientName: options.clientName ?? '',
    overdueMonths: vigStatusForVoice?.overdueMonths ?? null,
    daysInMora: vigStatusForVoice?.daysInMora ?? null,
    coveredUntilIso: effectiveVigency || null,
    monthsWithoutIncrement: simulation?.monthsWithoutIncrement ?? null,
    monthsWithIncrement: simulation?.monthsWithIncrement ?? null,
  });

  const isCompleteQuotaUntilPhrase =
    hasUntilClosureCue &&
    currentAmount !== null &&
    currentAmount > 0 &&
    coveredUntilIso !== null &&
    !hasMultipleAmountConflict &&
    !missingExactDay &&
    !isSuspectedBalanceOnly;

  const isOfferOnlyTurn =
    (totalMonths !== null || discountPercent !== null) &&
    currentAmount === null &&
    coveredUntilIso === null;

  const isDiscountOnlyOverFixedBase =
    hasFixedBaseCallState &&
    discountPercent !== null &&
    totalMonths === null &&
    !hasExplicitQuotaCorrection &&
    !hasExplicitVigencyCorrection;

  if (isCompleteQuotaUntilPhrase) {
    suggestedInterpretations.unshift('Frase completa cuota + hasta fecha → volcado inmediato');
  } else if (isDiscountOnlyOverFixedBase) {
    suggestedInterpretations.unshift(
      `Descuento ${discountPercent}% solo sobre ${effectiveMonths} ${effectiveMonths === 1 ? 'mes atrasado' : 'meses atrasados'} (vigencia conservada)`,
    );
  } else if (isOfferOnlyTurn) {
    suggestedInterpretations.unshift('Ofrecimiento sobre base fija → recálculo en vivo');
  }

  if (paymentChannel !== null) {
    suggestedInterpretations.push(`Medio de pago: ${paymentChannel}`);
  }

  return {
    transcript: cleanTranscript,
    extracted: {
      currentAmount,
      coveredUntilIso,
      totalMonths,
      discountPercent,
      objectionType,
      paymentChannel,
    },
    ambiguousFields,
    confidence,
    needsConfirmation,
    warnings,
    simulation,
    incrementDefense,
    inferenceMeta: {
      rawAmountCandidate,
      amountScaleMode,
      dateHadExplicitYear,
      inferredYear,
      isBeforeToday,
      isEndOfMonthOrClamped,
      isCompleteQuotaUntilPhrase,
      hasUntilClosureCue,
      hasMultipleAmountConflict,
      missingExactDay,
      suspectedBalanceAmount,
      isSuspectedBalanceOnly,
      excludedPromiseDateCount,
      excludedClosingDateCount,
      hasClosingAgreementPhrase,
      ignoredAsScreenEcho: false,
      ignoredReason: null,
      isOfferOnlyTurn,
      hasExplicitQuotaCorrection,
      hasExplicitVigencyCorrection,
      ambiguousOfferValue,
      isNonPresetDiscount,
      canOfferSwapMonthsOrDiscount,
      suggestedInterpretations,
      inferredFromPreviousState,
    },
  };
}



