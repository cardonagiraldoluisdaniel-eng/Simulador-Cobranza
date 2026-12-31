/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileText,
  Mic,
  MicOff,
  OctagonAlert,
  Phone,
  PhoneOff,
  RotateCcw,
  Send,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  DISCOUNT_PERCENT_OPTIONS,
  MMASIVOS_BRACKETS,
  OFFER_MONTH_PRESETS,
  addClampedMonths,
  buildAnnualIncrementDefenseScript,
  buildClientPaymentMessage,
  buildDiscountOfferWhatsAppMessage,
  buildTipificacionText,
  calculateOfferSimulation,
  calculateVigencyBillingStatus,
  formatCompactPesos,
  formatPesos,
  formatShortDateEs,
  formatSlashDate,
  formatTipificacionDeadlineDate,
  normalizeVoiceDomainTerms,
  normalizeWhatsAppPhone,
  parseQuotaInput,
  parseSpanishNumberExpression,
  parseVoiceCalculatorCommand,
  sanitizeClientName,
  sanitizeContractNumber,
  type ClientMessageMode,
  type IncrementObjectionType,
  type PaymentChannel,
  type VoiceCalculatorParseResult,
  type VoicePreviousCallState,
} from './utils/calculator';
import { buildPortableHtmlDocument } from './utils/portableHtml';
import {
  SheetsApiError,
  appendAdaptiveSheetRow,
  buildAdaptiveDraftCells,
  clearSheetsAccessToken,
  extractSpreadsheetId,
  fetchSpreadsheetMeta,
  formatSheetsAuthError,
  getSheetsAccessToken,
  googleSheetsSignIn,
  initSheetsAuth,
  inspectSheetSchema,
  loadSavedSheetsPrefs,
  loadSheetColumnOverrides,
  saveSheetColumnOverrides,
  saveSheetsPrefs,
  sheetsLogout,
  type AdaptiveDraftCell,
  type SheetSchema,
  type SheetTabMeta,
  type SheetTrackingContext,
  type SheetsPreferences,
  type TrackingFieldKey,
} from './utils/googleSheets';
import {
  GoogleSheetsAppendModal,
  GoogleSheetsConfigModal,
} from './components/GoogleSheetsPanel';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal?: boolean;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

interface CallDetectedTurn {
  id: string;
  createdAtLabel: string;
  source: 'voz' | 'manual';
  parsed: VoiceCalculatorParseResult;
  status: 'pending' | 'applied' | 'auto_applied' | 'ignored';
  partialApplied?: boolean;
  appliedFieldsSummary?: string;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitAudioContext?: typeof AudioContext;
  }
}

const NO_AGREEMENT_TEMPLATES = [
  {
    id: 'cartera_sin_comunicacion',
    shortLabel: 'Gestión cartera',
    text: 'Gestión cartera: Se realiza marcación a los números registrados y no se encuentra comunicación alguna. Se realiza seguimiento mediante mensajería WP',
  },
  {
    id: 'retiro_sin_comunicacion',
    shortLabel: 'Gestión Retiro',
    text: 'Gestión Retiro: Se realiza marcación a los números registrados y no se encuentra comunicación alguna. Se realiza seguimiento mediante mensajería WP',
  },
  {
    id: 'retencion_ya_pago',
    shortLabel: 'Retención (ya pagó)',
    text: 'Gestion retencion. Ciente indica que ya realizó el pago, se realiza comunicacion via Whatsapp para reportar los pagos',
  },
  {
    id: 'retiro_ya_retirado',
    shortLabel: 'Retiro (ya retirado)',
    text: 'Gestión retiro: Cliente con contrato ya retirado',
  },
] as const;

const DIAL_SUBSTATUS_OPTIONS = [
  'Ambos números buzón',
  'Ambos números no contestan',
  'único número no contesta',
  'Único numero buzón',
  'Contesta tercero',
  'Contesta y cuelga',
] as const;

const CALL_DRAFT_STORAGE_KEY = 'jardines_renacer_call_draft_v1';

interface SavedCallDraft {
  dateKey: string;
  activeTab?: 'simulator' | 'offer_whatsapp';
  rawQuota?: string;
  coveredUntilDate?: string;
  totalMonthsInput?: string;
  discountPercent?: number;
  paymentChannel?: PaymentChannel | null;
  isWhatsApp?: boolean;
  clientPhone?: string;
  clientName?: string;
  contractNumber?: string;
  offerTemplateMode?: 'offer36' | ClientMessageMode;
  deadlineEdited?: boolean;
  discount3Cuotas?: number | null;
  discount6Cuotas?: number | null;
  discount12Cuotas?: number | null;
  manualSaldoInput?: string;
  manual3CuotasInput?: string;
  manual6CuotasInput?: string;
  manual12CuotasInput?: string;
  includePrimaOffer?: boolean;
  incrementObjection?: IncrementObjectionType;
  manualBeforeInput?: string;
  manualAfterInput?: string;
  customObjectionInput?: string;
}

function getLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

function loadTodayCallDraft(todayKey: string): SavedCallDraft | null {
  try {
    const raw = window.localStorage.getItem(CALL_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedCallDraft;
    if (!parsed || parsed.dateKey !== todayKey) {
      window.localStorage.removeItem(CALL_DRAFT_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export default function App() {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => getLocalDateKey(today), [today]);
  const initialDraft = useMemo(() => loadTodayCallDraft(todayKey), [todayKey]);

  const [activeTab, setActiveTab] = useState<'simulator' | 'offer_whatsapp'>(
    initialDraft?.activeTab === 'offer_whatsapp' ? 'offer_whatsapp' : 'simulator',
  );
  const [incrementModalOpen, setIncrementModalOpen] = useState(false);
  const [rawQuota, setRawQuota] = useState(
    typeof initialDraft?.rawQuota === 'string' ? initialDraft.rawQuota : '',
  );
  const [coveredUntilDate, setCoveredUntilDate] = useState(
    typeof initialDraft?.coveredUntilDate === 'string' ? initialDraft.coveredUntilDate : '',
  );
  const [totalMonthsInput, setTotalMonthsInput] = useState(
    typeof initialDraft?.totalMonthsInput === 'string' ? initialDraft.totalMonthsInput : '1',
  );
  const [discountPercent, setDiscountPercent] = useState<number>(
    typeof initialDraft?.discountPercent === 'number' ? initialDraft.discountPercent : 0,
  );
  const [paymentChannel, setPaymentChannel] = useState<PaymentChannel | null>(
    initialDraft?.paymentChannel ?? null,
  );
  const [isWhatsApp, setIsWhatsApp] = useState(Boolean(initialDraft?.isWhatsApp));
  const [clientPhone, setClientPhone] = useState(
    typeof initialDraft?.clientPhone === 'string' ? initialDraft.clientPhone : '',
  );
  const [clientName, setClientName] = useState(
    typeof initialDraft?.clientName === 'string' ? initialDraft.clientName : '',
  );
  const [contractNumber, setContractNumber] = useState(
    typeof initialDraft?.contractNumber === 'string' ? initialDraft.contractNumber : '',
  );
  const [offerTemplateMode, setOfferTemplateMode] = useState<'offer36' | ClientMessageMode>(
    initialDraft?.offerTemplateMode ?? 'offer36',
  );
  const [advisorName, setAdvisorName] = useState(() => {
    try {
      return window.localStorage.getItem('jardines_renacer_advisor_name_v1') ?? '';
    } catch {
      return '';
    }
  });
  const [deadlineText, setDeadlineText] = useState(() => {
    try {
      return window.localStorage.getItem('jardines_renacer_deadline_text_v1') ?? '16 de diciembre';
    } catch {
      return '16 de diciembre';
    }
  });
  const [deadlineEdited, setDeadlineEdited] = useState(Boolean(initialDraft?.deadlineEdited));
  const [discount3Cuotas, setDiscount3Cuotas] = useState<number | null>(
    initialDraft?.discount3Cuotas !== undefined ? initialDraft.discount3Cuotas : 10,
  );
  const [discount6Cuotas, setDiscount6Cuotas] = useState<number | null>(
    initialDraft?.discount6Cuotas !== undefined ? initialDraft.discount6Cuotas : 10,
  );
  const [discount12Cuotas, setDiscount12Cuotas] = useState<number | null>(
    initialDraft?.discount12Cuotas !== undefined ? initialDraft.discount12Cuotas : 10,
  );
  const [manualSaldoInput, setManualSaldoInput] = useState(
    typeof initialDraft?.manualSaldoInput === 'string' ? initialDraft.manualSaldoInput : '',
  );
  const [manual3CuotasInput, setManual3CuotasInput] = useState(
    typeof initialDraft?.manual3CuotasInput === 'string' ? initialDraft.manual3CuotasInput : '',
  );
  const [manual6CuotasInput, setManual6CuotasInput] = useState(
    typeof initialDraft?.manual6CuotasInput === 'string' ? initialDraft.manual6CuotasInput : '',
  );
  const [manual12CuotasInput, setManual12CuotasInput] = useState(
    typeof initialDraft?.manual12CuotasInput === 'string' ? initialDraft.manual12CuotasInput : '',
  );
  const [includePrimaOffer, setIncludePrimaOffer] = useState(
    typeof initialDraft?.includePrimaOffer === 'boolean' ? initialDraft.includePrimaOffer : true,
  );
  const [incrementObjection, setIncrementObjection] = useState<IncrementObjectionType>(
    initialDraft?.incrementObjection ?? 'origin',
  );
  const [manualBeforeInput, setManualBeforeInput] = useState(
    typeof initialDraft?.manualBeforeInput === 'string' ? initialDraft.manualBeforeInput : '',
  );
  const [manualAfterInput, setManualAfterInput] = useState(
    typeof initialDraft?.manualAfterInput === 'string' ? initialDraft.manualAfterInput : '',
  );
  const [customObjectionInput, setCustomObjectionInput] = useState(
    typeof initialDraft?.customObjectionInput === 'string' ? initialDraft.customObjectionInput : '',
  );
  const [copied, setCopied] = useState(false);
  const [copiedOffer, setCopiedOffer] = useState(false);
  const [copiedIncrement, setCopiedIncrement] = useState(false);
  const [selectedNoAgreementId, setSelectedNoAgreementId] = useState<string | null>(null);
  const [selectedDialSubstatus, setSelectedDialSubstatus] = useState<string | null>(null);
  const [copiedNoAgreement, setCopiedNoAgreement] = useState(false);

  const [sheetsUser, setSheetsUser] = useState<User | null>(null);
  const [sheetsNeedsAuth, setSheetsNeedsAuth] = useState(true);
  const [sheetsIsSigningIn, setSheetsIsSigningIn] = useState(false);
  const [sheetsAuthNotice, setSheetsAuthNotice] = useState<string | null>(null);
  const [sheetsPrefs, setSheetsPrefs] = useState<SheetsPreferences | null>(() =>
    loadSavedSheetsPrefs(),
  );
  const [sheetsTabNames, setSheetsTabNames] = useState<string[]>([]);
  const [sheetsTabsMeta, setSheetsTabsMeta] = useState<SheetTabMeta[]>([]);
  const [sheetsLoadingMeta, setSheetsLoadingMeta] = useState(false);
  const [sheetsMetaError, setSheetsMetaError] = useState<string | null>(null);
  const [sheetsConfigOpen, setSheetsConfigOpen] = useState(false);
  const [sheetsAppendOpen, setSheetsAppendOpen] = useState(false);
  const [sheetsSchema, setSheetsSchema] = useState<SheetSchema | null>(null);
  const [sheetsLoadingSchema, setSheetsLoadingSchema] = useState(false);
  const [sheetsContext, setSheetsContext] = useState<SheetTrackingContext | null>(null);
  const [sheetsCells, setSheetsCells] = useState<AdaptiveDraftCell[]>([]);
  const [sheetsSubmitting, setSheetsSubmitting] = useState(false);
  const [sheetsAppendError, setSheetsAppendError] = useState<string | null>(null);
  const [sheetsAppendNeedsReauth, setSheetsAppendNeedsReauth] = useState(false);
  const [sheetsSavedBanner, setSheetsSavedBanner] = useState<{ text: string; url?: string } | null>(
    null,
  );

  const [callActive, setCallActive] = useState(false);
  const [callMuted, setCallMuted] = useState(false);
  const [speechEngineStatus, setSpeechEngineStatus] = useState<
    'idle' | 'listening' | 'reconnecting' | 'muted' | 'blocked'
  >('idle');
  const [rmsLevel, setRmsLevel] = useState(0);
  const [autoApplyInCall, setAutoApplyInCall] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [liveSpeechText, setLiveSpeechText] = useState('');
  const [lastRawHeardText, setLastRawHeardText] = useState('');
  const [callTranscriptBuffer, setCallTranscriptBuffer] = useState<string[]>([]);
  const [archivedTranscriptBuffer, setArchivedTranscriptBuffer] = useState<string[]>([]);
  const [droppedArchiveCount, setDroppedArchiveCount] = useState(0);
  const [copiedCallBuffer, setCopiedCallBuffer] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [callTurns, setCallTurns] = useState<CallDetectedTurn[]>([]);
  const [showTestPhrases, setShowTestPhrases] = useState(false);
  const [voiceAudioUrl, setVoiceAudioUrl] = useState<string | null>(null);
  const [voiceAudioName, setVoiceAudioName] = useState<string | null>(null);

  const quotaInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafMeterRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const watchdogTimerRef = useRef<number | null>(null);
  const pauseCommitTimerRef = useRef<number | null>(null);
  const sheetsBannerTimerRef = useRef<number | null>(null);
  const consecutiveSpeechErrorsRef = useRef(0);
  const callActiveRef = useRef(false);
  const isCallActiveRef = useRef(false);
  const callMutedRef = useRef(false);
  const autoApplyInCallRef = useRef(false);
  const fatalSpeechErrorRef = useRef(false);
  const speechEngineRunningRef = useRef(false);
  const pendingFinalTextRef = useRef('');
  const pendingInterimTextRef = useRef('');
  const lastSpeechConfidenceRef = useRef<number | null>(null);
  const lastSpeechEventAtRef = useRef(0);
  const lastEngineStartedAtRef = useRef(0);
  const lastEngineStoppedAtRef = useRef(0);
  const liveParseTimerRef = useRef<number | null>(null);
  const recentFinalSegmentsRef = useRef<string[]>([]);
  const lastAppliedHashRef = useRef('');
  const lastBufferedFinalNormRef = useRef('');
  const processedFinalIndicesRef = useRef<Set<number>>(new Set());
  const processLiveTranscriptRef = useRef<
    (segmentText: string, speechConf: number | null, isFinal: boolean) => void
  >(() => {});
  const enqueueDetectedTurnRef = useRef<
    (
      text: string,
      speechConfidence: number | null,
      source: 'voz' | 'manual',
      ignoreShortNoise: boolean,
      alwaysBuffer?: boolean,
    ) => void
  >(() => {});
  const voiceAudioUrlRef = useRef<string | null>(null);
  const callAnchorRef = useRef<VoicePreviousCallState>({});
  const previousCallStateRef = useRef<VoicePreviousCallState>({});

  const speechRecognitionCtor = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
  }, []);

  const isMobileSpeechDevice = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    return (
      /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
  }, []);

  const parsedQuota = useMemo(() => parseQuotaInput(rawQuota), [rawQuota]);

  const billingStatus = useMemo(() => {
    if (!coveredUntilDate) return null;
    return calculateVigencyBillingStatus(today, coveredUntilDate);
  }, [coveredUntilDate, today]);

  const daysInMora = billingStatus?.daysInMora ?? 0;

  const totalMonths = useMemo(() => {
    const n = Number.parseInt(totalMonthsInput, 10);
    if (!Number.isFinite(n) || n < 1) return 1;
    return Math.min(n, 120);
  }, [totalMonthsInput]);

  const simulation = useMemo(() => {
    if (parsedQuota.status !== 'valid') {
      return null;
    }
    return calculateOfferSimulation({
      currentAmount: parsedQuota.value,
      coveredUntilIso: coveredUntilDate,
      totalMonths,
      discountPercent,
    });
  }, [parsedQuota, coveredUntilDate, totalMonths, discountPercent]);

  const paidThroughDateText = useMemo(() => {
    if (!simulation) return null;
    const baseDate = billingStatus ? billingStatus.periodStart : today;
    return formatSlashDate(addClampedMonths(baseDate, simulation.totalMonths));
  }, [simulation, billingStatus, today]);

  const tipificacionText = useMemo(() => {
    if (!simulation) return '';
    const useDeadlinePrefix =
      activeTab === 'offer_whatsapp' ||
      ((simulation.totalMonths === 3 ||
        simulation.totalMonths === 6 ||
        simulation.totalMonths === 12) &&
        deadlineEdited);
    const parsedDeadlinePrefix = useDeadlinePrefix
      ? formatTipificacionDeadlineDate(deadlineText, today)
      : null;
    return buildTipificacionText(
      simulation,
      billingStatus,
      today,
      isWhatsApp,
      paymentChannel,
      parsedDeadlinePrefix,
    );
  }, [
    simulation,
    billingStatus,
    today,
    isWhatsApp,
    paymentChannel,
    activeTab,
    deadlineText,
    deadlineEdited,
  ]);

  const clientMessageText = useMemo(
    () =>
      buildClientPaymentMessage({
        simulation,
        billingStatus,
        today,
        clientName,
        contractNumber,
        mode: offerTemplateMode === 'reminder' ? 'reminder' : 'retention',
      }),
    [simulation, billingStatus, today, clientName, contractNumber, offerTemplateMode],
  );

  const normalizedWaPhone = useMemo(
    () => normalizeWhatsAppPhone(clientPhone),
    [clientPhone],
  );

  const calcSaldoActual = useMemo(() => {
    if (parsedQuota.status !== 'valid') return null;
    const overdueCount =
      billingStatus && billingStatus.overdueMonths >= 1
        ? billingStatus.overdueMonths
        : 1;
    const simSaldo = calculateOfferSimulation({
      currentAmount: parsedQuota.value,
      coveredUntilIso: coveredUntilDate,
      totalMonths: overdueCount,
      discountPercent: 0,
    });
    return simSaldo ? simSaldo.grandTotal : null;
  }, [parsedQuota, billingStatus, coveredUntilDate]);

  const calc3Cuotas = useMemo(() => {
    if (parsedQuota.status !== 'valid' || discount3Cuotas === null) return null;
    const sim3 = calculateOfferSimulation({
      currentAmount: parsedQuota.value,
      coveredUntilIso: coveredUntilDate,
      totalMonths: 3,
      discountPercent: discount3Cuotas,
    });
    return sim3 ? sim3.grandTotal : null;
  }, [parsedQuota, coveredUntilDate, discount3Cuotas]);

  const calc6Cuotas = useMemo(() => {
    if (parsedQuota.status !== 'valid' || discount6Cuotas === null) return null;
    const sim6 = calculateOfferSimulation({
      currentAmount: parsedQuota.value,
      coveredUntilIso: coveredUntilDate,
      totalMonths: 6,
      discountPercent: discount6Cuotas,
    });
    return sim6 ? sim6.grandTotal : null;
  }, [parsedQuota, coveredUntilDate, discount6Cuotas]);

  const calc12Cuotas = useMemo(() => {
    if (parsedQuota.status !== 'valid' || discount12Cuotas === null) return null;
    const sim12 = calculateOfferSimulation({
      currentAmount: parsedQuota.value,
      coveredUntilIso: coveredUntilDate,
      totalMonths: 12,
      discountPercent: discount12Cuotas,
    });
    return sim12 ? sim12.grandTotal : null;
  }, [parsedQuota, coveredUntilDate, discount12Cuotas]);

  const resolvedSaldoActual = useMemo(() => {
    const manualParsed = parseQuotaInput(manualSaldoInput);
    if (manualParsed.status === 'valid') return manualParsed.value;
    return calcSaldoActual;
  }, [manualSaldoInput, calcSaldoActual]);

  const resolved3Cuotas = useMemo(() => {
    if (discount3Cuotas === null && manual3CuotasInput.trim() === '') return null;
    const manualParsed = parseQuotaInput(manual3CuotasInput);
    if (manualParsed.status === 'valid') return manualParsed.value;
    return calc3Cuotas;
  }, [discount3Cuotas, manual3CuotasInput, calc3Cuotas]);

  const resolved6Cuotas = useMemo(() => {
    if (discount6Cuotas === null && manual6CuotasInput.trim() === '') return null;
    const manualParsed = parseQuotaInput(manual6CuotasInput);
    if (manualParsed.status === 'valid') return manualParsed.value;
    return calc6Cuotas;
  }, [discount6Cuotas, manual6CuotasInput, calc6Cuotas]);

  const resolved12Cuotas = useMemo(() => {
    if (discount12Cuotas === null && manual12CuotasInput.trim() === '') return null;
    const manualParsed = parseQuotaInput(manual12CuotasInput);
    if (manualParsed.status === 'valid') return manualParsed.value;
    return calc12Cuotas;
  }, [discount12Cuotas, manual12CuotasInput, calc12Cuotas]);

  const offerMessageText = useMemo(
    () =>
      buildDiscountOfferWhatsAppMessage({
        clientName,
        advisorName,
        deadlineText,
        saldoActual: resolvedSaldoActual,
        value3Cuotas: resolved3Cuotas,
        value6Cuotas: resolved6Cuotas,
        value12Cuotas: resolved12Cuotas,
        includePrimaMessage: includePrimaOffer,
      }),
    [
      clientName,
      advisorName,
      deadlineText,
      resolvedSaldoActual,
      resolved3Cuotas,
      resolved6Cuotas,
      resolved12Cuotas,
      includePrimaOffer,
    ],
  );

  const activeOfferMessageText =
    offerTemplateMode === 'offer36' ? offerMessageText : clientMessageText;

  const offerWhatsappHref = useMemo(() => {
    if (!normalizedWaPhone || !activeOfferMessageText) return null;
    return `https://wa.me/${normalizedWaPhone}?text=${encodeURIComponent(activeOfferMessageText)}`;
  }, [normalizedWaPhone, activeOfferMessageText]);

  const parsedManualBefore = useMemo(() => parseQuotaInput(manualBeforeInput), [manualBeforeInput]);
  const parsedManualAfter = useMemo(() => parseQuotaInput(manualAfterInput), [manualAfterInput]);

  const resolvedBeforeAmount =
    parsedManualBefore.status === 'valid'
      ? parsedManualBefore.value
      : (simulation?.currentAmount ?? null);

  const resolvedAfterAmount =
    parsedManualAfter.status === 'valid'
      ? parsedManualAfter.value
      : parsedManualBefore.status === 'valid'
        ? (simulation && Math.round(parsedManualBefore.value) === simulation.currentAmount
            ? simulation.newQuotaUnit
            : null)
        : (simulation?.newQuotaUnit ?? null);

  const usingManualIncrementAmounts =
    parsedManualBefore.status === 'valid' || parsedManualAfter.status === 'valid';

  const resolvedIncrementAmount = usingManualIncrementAmounts
    ? (resolvedBeforeAmount !== null && resolvedAfterAmount !== null
        ? Math.round(resolvedAfterAmount - resolvedBeforeAmount)
        : null)
    : (simulation?.rangeIncrementUnit ?? null);

  const resolvedIncrementPercentLabel = usingManualIncrementAmounts
    ? null
    : (simulation?.bracket.percentageLabel ?? null);

  const incrementDefense = useMemo(
    () =>
      buildAnnualIncrementDefenseScript({
        beforeAmount: resolvedBeforeAmount,
        afterAmount: resolvedAfterAmount,
        incrementAmount: resolvedIncrementAmount,
        incrementPercentLabel: resolvedIncrementPercentLabel,
        objectionType: incrementObjection,
        customObjection: customObjectionInput,
        clientName,
        overdueMonths: billingStatus?.overdueMonths ?? null,
        daysInMora: billingStatus?.daysInMora ?? null,
        coveredUntilIso: coveredUntilDate || null,
        monthsWithoutIncrement: simulation?.monthsWithoutIncrement ?? null,
        monthsWithIncrement: simulation?.monthsWithIncrement ?? null,
      }),
    [
      resolvedBeforeAmount,
      resolvedAfterAmount,
      resolvedIncrementAmount,
      resolvedIncrementPercentLabel,
      incrementObjection,
      customObjectionInput,
      clientName,
      billingStatus,
      coveredUntilDate,
      simulation,
    ],
  );

  const incrementWhatsappHref = useMemo(() => {
    if (!normalizedWaPhone || !incrementDefense.responseText) return null;
    return `https://wa.me/${normalizedWaPhone}?text=${encodeURIComponent(incrementDefense.responseText)}`;
  }, [normalizedWaPhone, incrementDefense.responseText]);

  useEffect(() => {
    setCopied(false);
    setCopiedOffer(false);
    setCopiedIncrement(false);
  }, [
    rawQuota,
    coveredUntilDate,
    totalMonths,
    discountPercent,
    isWhatsApp,
    clientName,
    contractNumber,
    offerTemplateMode,
    advisorName,
    deadlineText,
    discount3Cuotas,
    discount6Cuotas,
    discount12Cuotas,
    manualSaldoInput,
    manual3CuotasInput,
    manual6CuotasInput,
    manual12CuotasInput,
    includePrimaOffer,
    incrementObjection,
    manualBeforeInput,
    manualAfterInput,
    customObjectionInput,
  ]);

  // Persiste el borrador de la gestión del día (sin tokens) para evitar pérdidas si Chrome suspende la pestaña o se recarga.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const draft: SavedCallDraft = {
          dateKey: todayKey,
          activeTab,
          rawQuota,
          coveredUntilDate,
          totalMonthsInput,
          discountPercent,
          paymentChannel,
          isWhatsApp,
          clientPhone,
          clientName,
          contractNumber,
          offerTemplateMode,
          deadlineEdited,
          discount3Cuotas,
          discount6Cuotas,
          discount12Cuotas,
          manualSaldoInput,
          manual3CuotasInput,
          manual6CuotasInput,
          manual12CuotasInput,
          includePrimaOffer,
          incrementObjection,
          manualBeforeInput,
          manualAfterInput,
          customObjectionInput,
        };
        window.localStorage.setItem(CALL_DRAFT_STORAGE_KEY, JSON.stringify(draft));
      } catch {
        // Ignore storage quota or private-mode restrictions.
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [
    todayKey,
    activeTab,
    rawQuota,
    coveredUntilDate,
    totalMonthsInput,
    discountPercent,
    paymentChannel,
    isWhatsApp,
    clientPhone,
    clientName,
    contractNumber,
    offerTemplateMode,
    deadlineEdited,
    discount3Cuotas,
    discount6Cuotas,
    discount12Cuotas,
    manualSaldoInput,
    manual3CuotasInput,
    manual6CuotasInput,
    manual12CuotasInput,
    includePrimaOffer,
    incrementObjection,
    manualBeforeInput,
    manualAfterInput,
    customObjectionInput,
  ]);

  const shortcutHandlersRef = useRef<{
    clear: () => void;
    copyTipi: () => void;
    toggleScale: () => void;
  }>({ clear: () => {}, copyTipi: () => {}, toggleScale: () => {} });

  useEffect(() => {
    const onWinKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (sheetsAppendOpen && !sheetsSubmitting) {
          setSheetsAppendOpen(false);
          setSheetsAppendError(null);
          setSheetsAppendNeedsReauth(false);
          return;
        }
        if (sheetsConfigOpen) {
          setSheetsConfigOpen(false);
          return;
        }
        if (incrementModalOpen) {
          setIncrementModalOpen(false);
          return;
        }
      }
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const tgt = e.target as HTMLElement | null;
      if (
        tgt &&
        (tgt.tagName === 'INPUT' ||
          tgt.tagName === 'TEXTAREA' ||
          tgt.tagName === 'SELECT' ||
          tgt.isContentEditable)
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'n') {
        e.preventDefault();
        shortcutHandlersRef.current.clear();
      } else if (key === 'c') {
        e.preventDefault();
        shortcutHandlersRef.current.copyTipi();
      } else if (key === 'm') {
        e.preventDefault();
        shortcutHandlersRef.current.toggleScale();
      }
    };
    window.addEventListener('keydown', onWinKeyDown);
    return () => window.removeEventListener('keydown', onWinKeyDown);
  }, [incrementModalOpen, sheetsAppendOpen, sheetsConfigOpen, sheetsSubmitting]);

  const applyMonthsSelection = (nextMonths: number) => {
    setTotalMonthsInput(String(nextMonths));
  };

  const handleTotalMonthsInputChange = (nextValue: string) => {
    setTotalMonthsInput(nextValue);
  };

  const handleDiscountSelection = (pct: number) => {
    setDiscountPercent(pct);
    if (pct > 0 && totalMonths === 3) {
      setDiscount3Cuotas(pct);
      setManual3CuotasInput('');
    } else if (pct > 0 && totalMonths === 6) {
      setDiscount6Cuotas(pct);
      setManual6CuotasInput('');
    } else if (pct > 0 && totalMonths === 12) {
      setDiscount12Cuotas(pct);
      setManual12CuotasInput('');
    }
  };

  const handleVigencyDateChange = (nextDate: string) => {
    setCoveredUntilDate(nextDate);
    if (!nextDate) {
      setTotalMonthsInput('1');
      setDiscountPercent(0);
      return;
    }
    const status = calculateVigencyBillingStatus(today, nextDate);
    if (status) {
      setTotalMonthsInput(String(Math.max(1, status.overdueMonths)));
    }
  };

  useEffect(() => {
    voiceAudioUrlRef.current = voiceAudioUrl;
  }, [voiceAudioUrl]);

  useEffect(() => {
    autoApplyInCallRef.current = autoApplyInCall;
  }, [autoApplyInCall]);

  useEffect(() => {
    callActiveRef.current = callActive;
    isCallActiveRef.current = callActive;
  }, [callActive]);

  useEffect(() => {
    const onExternalMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return;
      const payload = data as { contractNumber?: unknown; clientName?: unknown };
      if (!('contractNumber' in payload) && !('clientName' in payload)) return;
      const safeContract = sanitizeContractNumber(payload.contractNumber);
      if (safeContract !== null) {
        setContractNumber(safeContract);
      }
      const safeName = sanitizeClientName(payload.clientName);
      if (safeName !== null) {
        setClientName(safeName);
      }
    };
    window.addEventListener('message', onExternalMessage);
    return () => window.removeEventListener('message', onExternalMessage);
  }, []);

  useEffect(() => {
    const nextState: VoicePreviousCallState = {
      currentAmount: parsedQuota.status === 'valid' ? Math.round(parsedQuota.value) : null,
      coveredUntilIso: coveredUntilDate || null,
      totalMonths,
      discountPercent,
      objectionType: incrementObjection,
      paymentChannel,
      grandTotal: simulation?.grandTotal ?? null,
      subtotalBeforeDiscount: simulation?.subtotalBeforeDiscount ?? null,
      newQuotaUnit: simulation?.newQuotaUnit ?? null,
      paidThroughIso: paidThroughDateText,
    };
    previousCallStateRef.current = nextState;
    // Memoria anclada de llamada (+10 min): nunca perder valores ya fijados durante la llamada
    const prevAnchor = callAnchorRef.current;
    callAnchorRef.current = {
      currentAmount: nextState.currentAmount ?? prevAnchor.currentAmount ?? null,
      coveredUntilIso: nextState.coveredUntilIso ?? prevAnchor.coveredUntilIso ?? null,
      totalMonths: nextState.currentAmount !== null || nextState.coveredUntilIso !== null
        ? nextState.totalMonths
        : (prevAnchor.totalMonths ?? nextState.totalMonths),
      discountPercent: nextState.discountPercent ?? prevAnchor.discountPercent ?? 0,
      objectionType: nextState.objectionType ?? prevAnchor.objectionType ?? 'origin',
      paymentChannel: nextState.paymentChannel ?? prevAnchor.paymentChannel ?? null,
      grandTotal: nextState.grandTotal ?? prevAnchor.grandTotal ?? null,
      subtotalBeforeDiscount:
        nextState.subtotalBeforeDiscount ?? prevAnchor.subtotalBeforeDiscount ?? null,
      newQuotaUnit: nextState.newQuotaUnit ?? prevAnchor.newQuotaUnit ?? null,
      paidThroughIso: nextState.paidThroughIso ?? prevAnchor.paidThroughIso ?? null,
    };
  }, [
    parsedQuota,
    coveredUntilDate,
    totalMonths,
    discountPercent,
    incrementObjection,
    paymentChannel,
    simulation,
    paidThroughDateText,
  ]);

  const stopAudioStreamAndMeter = () => {
    if (rafMeterRef.current !== null) {
      cancelAnimationFrame(rafMeterRef.current);
      rafMeterRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        void audioContextRef.current.close();
      } catch {
        // ignore close error
      }
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore stop error
        }
      });
      mediaStreamRef.current = null;
    }
    setRmsLevel(0);
  };

  const stopWatchdog = () => {
    if (watchdogTimerRef.current !== null) {
      window.clearInterval(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
  };

  const stopSpeechRecognitionOnly = (clearPendingTimer = false) => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (clearPendingTimer && pauseCommitTimerRef.current !== null) {
      window.clearTimeout(pauseCommitTimerRef.current);
      pauseCommitTimerRef.current = null;
    }
    if (clearPendingTimer && liveParseTimerRef.current !== null) {
      window.clearTimeout(liveParseTimerRef.current);
      liveParseTimerRef.current = null;
    }
    speechEngineRunningRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onstart = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.stop();
      } catch {
        // ignore stop error
      }
      recognitionRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      callActiveRef.current = false;
      isCallActiveRef.current = false;
      stopWatchdog();
      stopSpeechRecognitionOnly(true);
      stopAudioStreamAndMeter();
      if (voiceAudioUrlRef.current) {
        URL.revokeObjectURL(voiceAudioUrlRef.current);
      }
    };
  }, []);

  const applyVoiceFieldsToCalculator = (
    parsed: VoiceCalculatorParseResult,
    options: { preserveUncertainFields?: boolean } = {},
  ): {
    appliedAmount: number | null;
    appliedVigencyIso: string | null;
    appliedMonths: number | null;
    appliedDiscount: number | null;
    appliedChannel: PaymentChannel | null;
  } => {
    const { extracted, inferenceMeta: meta } = parsed;
    const preserveUncertain = options.preserveUncertainFields ?? true;
    const prevSnapshot = {
      ...callAnchorRef.current,
      ...previousCallStateRef.current,
      currentAmount:
        previousCallStateRef.current.currentAmount ??
        callAnchorRef.current.currentAmount ??
        null,
      coveredUntilIso:
        previousCallStateRef.current.coveredUntilIso ??
        callAnchorRef.current.coveredUntilIso ??
        null,
      paymentChannel:
        previousCallStateRef.current.paymentChannel ??
        callAnchorRef.current.paymentChannel ??
        null,
    };
    const hasConfirmedExistingAmount =
      prevSnapshot.currentAmount !== null &&
      prevSnapshot.currentAmount !== undefined &&
      prevSnapshot.currentAmount > 0;
    const hasConfirmedExistingVigency = Boolean(prevSnapshot.coveredUntilIso);

    const quotaExplicitlyReplaces = Boolean(
      meta?.hasExplicitQuotaCorrection ||
        (meta?.isCompleteQuotaUntilPhrase && /\bcuotas?\b/i.test(parsed.transcript)),
    );
    const vigencyExplicitlyReplaces = Boolean(
      meta?.hasExplicitVigencyCorrection ||
        (meta?.isCompleteQuotaUntilPhrase && /\bcuotas?\b/i.test(parsed.transcript)),
    );

    const amountIsConflicted = Boolean(meta?.hasMultipleAmountConflict);
    const amountIsSuspectedBalance = Boolean(meta?.isSuspectedBalanceOnly);
    const nonUntilAmbiguousReplace =
      hasConfirmedExistingAmount &&
      !meta?.hasUntilClosureCue &&
      parsed.ambiguousFields.includes('currentAmount');
    const allowAmount =
      extracted.currentAmount !== null &&
      extracted.currentAmount > 0 &&
      !amountIsSuspectedBalance &&
      (!hasConfirmedExistingAmount || quotaExplicitlyReplaces || !preserveUncertain) &&
      (!preserveUncertain || (!amountIsConflicted && !nonUntilAmbiguousReplace));

    const vigencyMissingDay = Boolean(meta?.missingExactDay);
    const allowVigency =
      extracted.coveredUntilIso !== null &&
      (!hasConfirmedExistingVigency || vigencyExplicitlyReplaces || !preserveUncertain) &&
      (!preserveUncertain || !vigencyMissingDay);

    const isDiscountOnlyOverFixedBase =
      hasConfirmedExistingAmount &&
      hasConfirmedExistingVigency &&
      extracted.discountPercent !== null &&
      extracted.totalMonths === null &&
      !quotaExplicitlyReplaces &&
      !vigencyExplicitlyReplaces;

    let appliedAmount: number | null = null;
    if (!isDiscountOnlyOverFixedBase && allowAmount && extracted.currentAmount !== null) {
      appliedAmount = Math.round(extracted.currentAmount);
      setRawQuota(String(appliedAmount));
      setManualBeforeInput('');
      setManualAfterInput('');
    }

    let appliedVigencyIso: string | null = null;
    if (!isDiscountOnlyOverFixedBase && allowVigency && extracted.coveredUntilIso !== null) {
      appliedVigencyIso = extracted.coveredUntilIso;
      setCoveredUntilDate(appliedVigencyIso);
    }

    let resolvedMonths: number | null = isDiscountOnlyOverFixedBase
      ? null
      : extracted.totalMonths;
    if (!isDiscountOnlyOverFixedBase && resolvedMonths === null && appliedVigencyIso !== null) {
      const vigStatus = calculateVigencyBillingStatus(today, appliedVigencyIso);
      if (vigStatus) {
        resolvedMonths = Math.max(1, vigStatus.overdueMonths);
      }
    }

    if (resolvedMonths !== null) {
      setTotalMonthsInput(String(resolvedMonths));
    }

    const amountChanged =
      appliedAmount !== null &&
      (!hasConfirmedExistingAmount ||
        Math.round(prevSnapshot.currentAmount ?? 0) !== appliedAmount);

    let appliedDiscount: number | null = null;
    if (extracted.discountPercent !== null) {
      appliedDiscount = extracted.discountPercent;
      setDiscountPercent(appliedDiscount);
      const activeMonthsAfter =
        resolvedMonths ?? prevSnapshot.totalMonths ?? totalMonths;
      if (!isDiscountOnlyOverFixedBase && appliedDiscount > 0) {
        if (activeMonthsAfter === 3) {
          setDiscount3Cuotas(appliedDiscount);
        } else if (activeMonthsAfter === 6) {
          setDiscount6Cuotas(appliedDiscount);
        } else if (activeMonthsAfter === 12) {
          setDiscount12Cuotas(appliedDiscount);
        }
      }
    } else if (amountChanged || (!hasConfirmedExistingVigency && appliedVigencyIso !== null)) {
      appliedDiscount = 0;
      setDiscountPercent(0);
    }

    if (extracted.objectionType !== null) {
      setIncrementObjection(extracted.objectionType);
    }

    let appliedChannel: PaymentChannel | null = null;
    if (extracted.paymentChannel !== null) {
      appliedChannel = extracted.paymentChannel;
      setPaymentChannel(appliedChannel);
      callAnchorRef.current = {
        ...callAnchorRef.current,
        paymentChannel: appliedChannel,
      };
      previousCallStateRef.current = {
        ...previousCallStateRef.current,
        paymentChannel: appliedChannel,
      };
    }

    return {
      appliedAmount,
      appliedVigencyIso,
      appliedMonths: resolvedMonths,
      appliedDiscount,
      appliedChannel,
    };
  };

  const isShortNoiseSegment = (
    text: string,
    parsed: VoiceCalculatorParseResult,
  ): boolean => {
    const compact = text.trim().replace(/\s+/g, ' ');
    if (compact.length < 4) return true;
    const hasAnyUsefulSignal =
      parsed.extracted.currentAmount !== null ||
      parsed.extracted.coveredUntilIso !== null ||
      parsed.extracted.totalMonths !== null ||
      parsed.extracted.discountPercent !== null ||
      parsed.extracted.objectionType !== null ||
      parsed.extracted.paymentChannel !== null ||
      Boolean(parsed.inferenceMeta?.suspectedBalanceAmount) ||
      Boolean(parsed.inferenceMeta?.missingExactDay) ||
      Boolean(parsed.inferenceMeta?.hasUntilClosureCue);
    return !hasAnyUsefulSignal;
  };

  const enqueueDetectedTurn = (
    text: string,
    speechConfidence: number | null,
    source: 'voz' | 'manual',
    ignoreShortNoise: boolean,
    alwaysBuffer = false,
  ) => {
    const trimmed = normalizeVoiceDomainTerms(text);
    if (!trimmed) {
      if (source === 'manual') {
        setVoiceError(
          'Pega o escribe un segmento de la llamada antes de capturar el turno.',
        );
      }
      return;
    }

    const MAX_ACTIVE_BUFFER_LINES = 60;
    const MAX_ARCHIVED_BUFFER_LINES = 300;
    const appendSlidingBufferLine = (line: string) => {
      setCallTranscriptBuffer((prev) => {
        const next = [...prev, line];
        if (next.length <= MAX_ACTIVE_BUFFER_LINES) return next;
        const overflow = next.slice(0, next.length - MAX_ACTIVE_BUFFER_LINES);
        const keep = next.slice(next.length - MAX_ACTIVE_BUFFER_LINES);
        setArchivedTranscriptBuffer((prevArch) => {
          const merged = [...prevArch, ...overflow];
          if (merged.length <= MAX_ARCHIVED_BUFFER_LINES) return merged;
          const dropped = merged.length - MAX_ARCHIVED_BUFFER_LINES;
          setDroppedArchiveCount((d) => d + dropped);
          return merged.slice(dropped);
        });
        return keep;
      });
    };

    const prevSnapshot: VoicePreviousCallState = {
      ...callAnchorRef.current,
      ...previousCallStateRef.current,
      currentAmount:
        previousCallStateRef.current.currentAmount ??
        callAnchorRef.current.currentAmount ??
        null,
      coveredUntilIso:
        previousCallStateRef.current.coveredUntilIso ??
        callAnchorRef.current.coveredUntilIso ??
        null,
      paymentChannel:
        previousCallStateRef.current.paymentChannel ??
        callAnchorRef.current.paymentChannel ??
        null,
    };
    const parsed = parseVoiceCalculatorCommand(trimmed, {
      speechConfidence,
      referenceDate: today,
      referenceYear: today.getFullYear(),
      clientName,
      previousState: prevSnapshot,
    });

    if (parsed.inferenceMeta?.ignoredAsScreenEcho) {
      if (source === 'voz' && alwaysBuffer && trimmed.length >= 2) {
        const bufferTime = new Date().toLocaleTimeString('es-CO', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        appendSlidingBufferLine(`[${bufferTime}] ${trimmed}`);
      } else if (source === 'manual') {
        setVoiceError(
          parsed.inferenceMeta.ignoredReason ??
            'Segmento omitido (eco de pantalla o frase retórica).',
        );
      }
      return;
    }

    if (ignoreShortNoise && isShortNoiseSegment(trimmed, parsed)) {
      if (alwaysBuffer || trimmed.split(' ').filter(Boolean).length >= 2) {
        const bufferTime = new Date().toLocaleTimeString('es-CO', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        appendSlidingBufferLine(`[${bufferTime}] ${trimmed}`);
      }
      return;
    }

    setVoiceError(null);
    const nowTime = new Date();
    const createdAtLabel = nowTime.toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    appendSlidingBufferLine(`[${createdAtLabel}] ${trimmed}`);

    const meta = parsed.inferenceMeta;
    const hasConfirmedExistingAmount =
      prevSnapshot.currentAmount !== null &&
      prevSnapshot.currentAmount !== undefined &&
      prevSnapshot.currentAmount > 0;
    const wouldSilentlyOverwriteConfirmedAmount =
      hasConfirmedExistingAmount &&
      parsed.extracted.currentAmount !== null &&
      !meta?.hasUntilClosureCue &&
      !meta?.hasExplicitQuotaCorrection &&
      parsed.ambiguousFields.includes('currentAmount');

    const isCompletePhraseDump = Boolean(meta?.isCompleteQuotaUntilPhrase);
    const hasClearAmountInUntil =
      Boolean(meta?.hasUntilClosureCue) &&
      parsed.extracted.currentAmount !== null &&
      parsed.extracted.currentAmount > 0 &&
      !meta?.hasMultipleAmountConflict;
    const hasClearVigencyInUntil =
      Boolean(meta?.hasUntilClosureCue) &&
      parsed.extracted.coveredUntilIso !== null &&
      !meta?.missingExactDay;

    const isPartialSafeUntilDump =
      !isCompletePhraseDump &&
      (hasClearAmountInUntil || hasClearVigencyInUntil);

    const hasClearAmountSignal =
      parsed.extracted.currentAmount !== null &&
      parsed.extracted.currentAmount > 0 &&
      !meta?.hasMultipleAmountConflict &&
      !meta?.isSuspectedBalanceOnly &&
      !parsed.ambiguousFields.includes('currentAmount');
    const hasClearVigencySignal =
      parsed.extracted.coveredUntilIso !== null &&
      !meta?.missingExactDay &&
      !parsed.ambiguousFields.includes('coveredUntilIso');
    const hasSelectiveFieldDump = hasClearAmountSignal || hasClearVigencySignal;

    const isOfferUpdateDump =
      parsed.extracted.totalMonths !== null || parsed.extracted.discountPercent !== null;

    const standardAutoApply =
      autoApplyInCallRef.current &&
      !parsed.needsConfirmation &&
      !wouldSilentlyOverwriteConfirmedAmount;

    const isChannelUpdateDump = parsed.extracted.paymentChannel !== null;

    const shouldDumpNow =
      isCompletePhraseDump ||
      isPartialSafeUntilDump ||
      isOfferUpdateDump ||
      hasSelectiveFieldDump ||
      isChannelUpdateDump ||
      standardAutoApply;

    let partialApplied = false;
    let appliedFieldsSummary: string | undefined;

    if (shouldDumpNow) {
      const {
        appliedAmount,
        appliedVigencyIso,
        appliedMonths,
        appliedDiscount,
        appliedChannel,
      } = applyVoiceFieldsToCalculator(parsed, { preserveUncertainFields: true });

      const appliedLabels: string[] = [];
      if (appliedAmount !== null) {
        appliedLabels.push(`Cuota ${formatCompactPesos(appliedAmount)}`);
      }
      if (appliedVigencyIso !== null) {
        appliedLabels.push(`Vigencia ${appliedVigencyIso}`);
      }
      if (appliedMonths !== null) {
        appliedLabels.push(
          `${appliedMonths} ${appliedMonths === 1 ? 'mes' : 'meses'}`,
        );
      }
      if (appliedDiscount !== null) {
        appliedLabels.push(`${appliedDiscount}% dto.`);
      }
      if (appliedChannel !== null) {
        appliedLabels.push(`Canal ${appliedChannel}`);
      }

      const hasOfferAmbiguity =
        isOfferUpdateDump &&
        (parsed.ambiguousFields.includes('discountPercent') ||
          parsed.ambiguousFields.includes('totalMonths'));

      const isDiscountOnlySummary =
        appliedAmount === null &&
        appliedVigencyIso === null &&
        appliedMonths === null &&
        appliedDiscount !== null &&
        Boolean(prevSnapshot.currentAmount && prevSnapshot.coveredUntilIso);
      const preservedMonthsCount =
        parsed.simulation?.totalMonths ?? prevSnapshot.totalMonths ?? totalMonths;

      if (
        (isPartialSafeUntilDump &&
          (meta?.missingExactDay || meta?.hasMultipleAmountConflict)) ||
        hasOfferAmbiguity
      ) {
        partialApplied = true;
        if (hasOfferAmbiguity) {
          appliedFieldsSummary = isDiscountOnlySummary
            ? `Descuento ${appliedDiscount}% para confirmar sobre ${preservedMonthsCount} ${preservedMonthsCount === 1 ? 'mes' : 'meses'} (vigencia conservada)`
            : `Oferta aplicada para confirmar: ${appliedLabels.join(' · ')}`;
        } else {
          const omitted: string[] = [];
          if (meta?.hasMultipleAmountConflict || appliedAmount === null) {
            omitted.push('cuota');
          }
          if (meta?.missingExactDay || appliedVigencyIso === null) {
            omitted.push('vigencia exacta');
          }
          appliedFieldsSummary = `Volcado parcial (${appliedLabels.join(' · ') || 'campo claro'}) — se conservó sin sobrescribir: ${omitted.join(' y ')}`;
        }
      } else if (isDiscountOnlySummary) {
        appliedFieldsSummary = `Descuento ${appliedDiscount}% sobre ${preservedMonthsCount} ${preservedMonthsCount === 1 ? 'mes' : 'meses'} (vigencia conservada)`;
      } else if (appliedLabels.length > 0) {
        appliedFieldsSummary =
          isOfferUpdateDump && appliedAmount === null && appliedVigencyIso === null
            ? `Oferta en vivo: ${appliedLabels.join(' · ')}`
            : `Volcado automático: ${appliedLabels.join(' · ')}`;
      }

      const nextFixedAmt = appliedAmount ?? prevSnapshot.currentAmount ?? null;
      const nextFixedVig = appliedVigencyIso ?? prevSnapshot.coveredUntilIso ?? null;
      const nextVigSt = nextFixedVig
        ? calculateVigencyBillingStatus(today, nextFixedVig)
        : null;
      const nextFixedMonths =
        appliedMonths ??
        (appliedVigencyIso
          ? Math.max(1, nextVigSt?.overdueMonths ?? 1)
          : prevSnapshot.totalMonths ??
            (nextVigSt && nextVigSt.overdueMonths > 0 ? nextVigSt.overdueMonths : 1));
      const nextFixedDiscount = appliedDiscount ?? prevSnapshot.discountPercent ?? 0;
      const nextSimSnapshot =
        nextFixedAmt && nextFixedAmt > 0
          ? calculateOfferSimulation({
              currentAmount: nextFixedAmt,
              coveredUntilIso: nextFixedVig ?? '',
              totalMonths: nextFixedMonths,
              discountPercent: nextFixedDiscount,
            })
          : null;
      const nextPaidThrough = nextSimSnapshot
        ? formatSlashDate(
            addClampedMonths(
              nextVigSt ? nextVigSt.periodStart : today,
              nextSimSnapshot.totalMonths,
            ),
          )
        : prevSnapshot.paidThroughIso ?? null;

      const nextChannel = appliedChannel ?? prevSnapshot.paymentChannel ?? null;
      const nextAnchoredState: VoicePreviousCallState = {
        currentAmount: nextFixedAmt,
        coveredUntilIso: nextFixedVig,
        totalMonths: nextFixedMonths,
        discountPercent: nextFixedDiscount,
        objectionType:
          parsed.extracted.objectionType ?? prevSnapshot.objectionType ?? 'origin',
        paymentChannel: nextChannel,
        grandTotal: nextSimSnapshot?.grandTotal ?? prevSnapshot.grandTotal ?? null,
        subtotalBeforeDiscount:
          nextSimSnapshot?.subtotalBeforeDiscount ?? prevSnapshot.subtotalBeforeDiscount ?? null,
        newQuotaUnit: nextSimSnapshot?.newQuotaUnit ?? prevSnapshot.newQuotaUnit ?? null,
        paidThroughIso: nextPaidThrough,
      };
      previousCallStateRef.current = nextAnchoredState;
      callAnchorRef.current = {
        ...callAnchorRef.current,
        ...nextAnchoredState,
      };
    }

    const nextStatus: CallDetectedTurn['status'] = shouldDumpNow
      ? partialApplied
        ? 'pending'
        : 'auto_applied'
      : 'pending';

    const newTurn: CallDetectedTurn = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAtLabel,
      source,
      parsed,
      status: nextStatus,
      partialApplied,
      appliedFieldsSummary,
    };

    setCallTurns((prev) => [newTurn, ...prev].slice(0, 15));
  };

  enqueueDetectedTurnRef.current = enqueueDetectedTurn;

  const normalizeDedupKey = (txt: string): string =>
    txt
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const buildAppliedFieldsHash = (fields: {
    currentAmount: number | null;
    coveredUntilIso: string | null;
    totalMonths: number | null;
    discountPercent: number | null;
    objectionType: IncrementObjectionType | null;
    paymentChannel: PaymentChannel | null;
  }): string =>
    `${fields.currentAmount ?? ''}|${fields.coveredUntilIso ?? ''}|${fields.totalMonths ?? ''}|${fields.discountPercent ?? ''}|${fields.objectionType ?? ''}|${fields.paymentChannel ?? ''}`;

  const appendUniqueToBuffer = (rawText: string) => {
    const MAX_ACTIVE_BUFFER_LINES = 60;
    const MAX_ARCHIVED_BUFFER_LINES = 300;
    const clean = rawText.trim().replace(/\s+/g, ' ');
    if (!clean) return false;
    const norm = normalizeDedupKey(clean);
    if (!norm || norm === lastBufferedFinalNormRef.current) return false;
    lastBufferedFinalNormRef.current = norm;
    const bufferTime = new Date().toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const entry = `[${bufferTime}] ${clean}`;
    setCallTranscriptBuffer((prev) => {
      const next = [...prev, entry];
      if (next.length <= MAX_ACTIVE_BUFFER_LINES) return next;
      const overflow = next.slice(0, next.length - MAX_ACTIVE_BUFFER_LINES);
      const keep = next.slice(next.length - MAX_ACTIVE_BUFFER_LINES);
      setArchivedTranscriptBuffer((prevArch) => {
        const merged = [...prevArch, ...overflow];
        if (merged.length <= MAX_ARCHIVED_BUFFER_LINES) return merged;
        const dropped = merged.length - MAX_ARCHIVED_BUFFER_LINES;
        setDroppedArchiveCount((d) => d + dropped);
        return merged.slice(dropped);
      });
      return keep;
    });
    return true;
  };

  const processLiveSpeechChunk = (
    segmentText: string,
    speechConf: number | null,
    isFinal: boolean,
  ) => {
    const cleanSegment = normalizeVoiceDomainTerms(segmentText);
    if (!cleanSegment) return;

    const prevSnapshot: VoicePreviousCallState = {
      ...callAnchorRef.current,
      ...previousCallStateRef.current,
      currentAmount:
        previousCallStateRef.current.currentAmount ??
        callAnchorRef.current.currentAmount ??
        null,
      coveredUntilIso:
        previousCallStateRef.current.coveredUntilIso ??
        callAnchorRef.current.coveredUntilIso ??
        null,
      paymentChannel:
        previousCallStateRef.current.paymentChannel ??
        callAnchorRef.current.paymentChannel ??
        null,
    };
    const continuousParts = [...recentFinalSegmentsRef.current.slice(-4), cleanSegment];
    const continuousText = continuousParts.join(' ').trim();

    const directParsed = parseVoiceCalculatorCommand(cleanSegment, {
      speechConfidence: speechConf,
      referenceDate: today,
      referenceYear: today.getFullYear(),
      clientName,
      previousState: prevSnapshot,
    });

    const directHasSignal =
      directParsed.extracted.currentAmount !== null ||
      directParsed.extracted.coveredUntilIso !== null ||
      directParsed.extracted.totalMonths !== null ||
      directParsed.extracted.discountPercent !== null ||
      directParsed.extracted.objectionType !== null ||
      directParsed.extracted.paymentChannel !== null;

    const hasFixedBaseAlready = Boolean(
      prevSnapshot.currentAmount &&
        prevSnapshot.currentAmount > 0 &&
        prevSnapshot.coveredUntilIso,
    );
    const directIsClearOfferOverFixed =
      hasFixedBaseAlready &&
      (directParsed.extracted.discountPercent !== null ||
        directParsed.extracted.totalMonths !== null);

    const directIsExplicitQuotaChange = Boolean(
      directParsed.inferenceMeta?.hasExplicitQuotaCorrection &&
        directParsed.extracted.currentAmount !== null &&
        directParsed.extracted.currentAmount > 0,
    );

    const needsContinuousMerge =
      recentFinalSegmentsRef.current.length > 0 &&
      !directIsClearOfferOverFixed &&
      !directIsExplicitQuotaChange &&
      (!directHasSignal ||
        (directParsed.extracted.currentAmount === null &&
          directParsed.extracted.coveredUntilIso !== null) ||
        (directParsed.extracted.currentAmount !== null &&
          directParsed.extracted.coveredUntilIso === null) ||
        /^(?:y|e|o|pero|hasta|de|del|al|el|la|en|con|por|para|mil|pesos|octubre|noviembre|diciembre|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|cubre|cubierto|descuento)\b/i.test(
          cleanSegment,
        ));

    const continuousParsed = needsContinuousMerge
      ? parseVoiceCalculatorCommand(continuousText, {
          speechConfidence: speechConf,
          referenceDate: today,
          referenceYear: today.getFullYear(),
          clientName,
          previousState: prevSnapshot,
        })
      : directParsed;

    // Preferir el texto continuo cuando completa una frase partida por pausa (ej. cuota + pausa + hasta fecha)
    const chosenText =
      needsContinuousMerge &&
      ((directParsed.extracted.currentAmount === null &&
        continuousParsed.extracted.currentAmount !== null) ||
        (directParsed.extracted.coveredUntilIso === null &&
          continuousParsed.extracted.coveredUntilIso !== null) ||
        (directParsed.extracted.discountPercent === null &&
          continuousParsed.extracted.discountPercent !== null) ||
        (!directHasSignal &&
          (continuousParsed.extracted.currentAmount !== null ||
            continuousParsed.extracted.coveredUntilIso !== null ||
            continuousParsed.extracted.totalMonths !== null ||
            continuousParsed.extracted.discountPercent !== null)))
        ? continuousText
        : cleanSegment;

    const parsed = chosenText === continuousText ? continuousParsed : directParsed;
    const meta = parsed.inferenceMeta;

    if (meta?.ignoredAsScreenEcho) {
      if (isFinal && cleanSegment.length >= 2) {
        appendUniqueToBuffer(cleanSegment);
      }
      return;
    }

    const hasClearAmt =
      parsed.extracted.currentAmount !== null &&
      parsed.extracted.currentAmount > 0 &&
      !meta?.hasMultipleAmountConflict &&
      !meta?.isSuspectedBalanceOnly &&
      !parsed.ambiguousFields.includes('currentAmount');
    const hasClearVig =
      parsed.extracted.coveredUntilIso !== null &&
      !meta?.missingExactDay &&
      !parsed.ambiguousFields.includes('coveredUntilIso');
    const hasClearOffer =
      (parsed.extracted.totalMonths !== null &&
        !parsed.ambiguousFields.includes('totalMonths')) ||
      (parsed.extracted.discountPercent !== null &&
        !parsed.ambiguousFields.includes('discountPercent'));
    const hasObj = parsed.extracted.objectionType !== null;
    const hasChannel = parsed.extracted.paymentChannel !== null;

    const resolvedVigForHash = hasClearVig
      ? parsed.extracted.coveredUntilIso
      : (prevSnapshot.coveredUntilIso ?? null);
    const vigStForHash = resolvedVigForHash
      ? calculateVigencyBillingStatus(today, resolvedVigForHash)
      : null;
    const resolvedMonthsForHash =
      parsed.extracted.totalMonths !== null &&
      !parsed.ambiguousFields.includes('totalMonths')
        ? parsed.extracted.totalMonths
        : hasClearVig && vigStForHash && vigStForHash.overdueMonths > 0
          ? vigStForHash.overdueMonths
          : (prevSnapshot.totalMonths ?? null);
    const amountChangedForHash =
      hasClearAmt &&
      parsed.extracted.currentAmount !== null &&
      (!prevSnapshot.currentAmount ||
        Math.round(prevSnapshot.currentAmount) !== Math.round(parsed.extracted.currentAmount));
    const resolvedDtoForHash =
      parsed.extracted.discountPercent !== null &&
      !parsed.ambiguousFields.includes('discountPercent')
        ? parsed.extracted.discountPercent
        : amountChangedForHash
          ? 0
          : (prevSnapshot.discountPercent ?? 0);
    const resolvedAmtForHash = hasClearAmt
      ? parsed.extracted.currentAmount
      : (prevSnapshot.currentAmount ?? null);
    const stateHash = buildAppliedFieldsHash({
      currentAmount: resolvedAmtForHash,
      coveredUntilIso: resolvedVigForHash,
      totalMonths: resolvedMonthsForHash,
      discountPercent: resolvedDtoForHash,
      objectionType: parsed.extracted.objectionType ?? prevSnapshot.objectionType ?? null,
      paymentChannel: parsed.extracted.paymentChannel ?? prevSnapshot.paymentChannel ?? null,
    });

    // En modo interim, SOLO aplicar señales claras y sin ambigüedad (nunca bloquear ni escribir en buffer)
    if (!isFinal) {
      if (!hasClearAmt && !hasClearVig && !hasClearOffer && !hasObj && !hasChannel) {
        return;
      }
      if (stateHash === lastAppliedHashRef.current) {
        return;
      }
      lastAppliedHashRef.current = stateHash;
      applyVoiceFieldsToCalculator(parsed, { preserveUncertainFields: true });
      return;
    }

    // En segmento final: anexar una sola vez al buffer y al historial continuo
    const addedToBuf = appendUniqueToBuffer(cleanSegment);
    if (!addedToBuf) return;

    if (directIsExplicitQuotaChange) {
      recentFinalSegmentsRef.current = [cleanSegment];
    } else {
      recentFinalSegmentsRef.current = [
        ...recentFinalSegmentsRef.current,
        cleanSegment,
      ].slice(-4);
    }

    if (isShortNoiseSegment(cleanSegment, parsed)) {
      return;
    }

    const alreadyAppliedSameClearValues =
      stateHash === lastAppliedHashRef.current &&
      parsed.ambiguousFields.length === 0;

    if (alreadyAppliedSameClearValues) {
      // Ya fue volcado en tiempo real durante el interim; evita doble actualización
      return;
    }

    lastAppliedHashRef.current = stateHash;
    enqueueDetectedTurnRef.current(chosenText, speechConf, 'voz', true, false);
  };

  processLiveTranscriptRef.current = processLiveSpeechChunk;

  const commitPendingSpeechTurn = (force = false) => {
    if (pauseCommitTimerRef.current !== null) {
      window.clearTimeout(pauseCommitTimerRef.current);
      pauseCommitTimerRef.current = null;
    }
    if (liveParseTimerRef.current !== null) {
      window.clearTimeout(liveParseTimerRef.current);
      liveParseTimerRef.current = null;
    }

    const combined = [pendingFinalTextRef.current, pendingInterimTextRef.current]
      .filter((s) => s.trim().length > 0)
      .join(' ')
      .trim();
    const conf = lastSpeechConfidenceRef.current;

    pendingFinalTextRef.current = '';
    pendingInterimTextRef.current = '';
    lastSpeechConfidenceRef.current = null;
    setLiveSpeechText('');

    if (combined) {
      if (force) {
        lastAppliedHashRef.current = '';
        enqueueDetectedTurnRef.current(combined, conf, 'voz', false, true);
      } else {
        processLiveTranscriptRef.current(combined, conf, true);
      }
    } else if (force && voiceTranscript.trim()) {
      lastAppliedHashRef.current = '';
      enqueueDetectedTurnRef.current(voiceTranscript, null, 'manual', false, false);
      setVoiceTranscript('');
    } else if (force) {
      setVoiceError('No hay voz en curso ni texto escrito para capturar.');
    }
  };

  const schedulePauseCommit = (delayMs = 1500) => {
    if (pauseCommitTimerRef.current !== null) {
      window.clearTimeout(pauseCommitTimerRef.current);
    }
    pauseCommitTimerRef.current = window.setTimeout(() => {
      pauseCommitTimerRef.current = null;
      const pending = [pendingFinalTextRef.current, pendingInterimTextRef.current]
        .filter((s) => s.trim().length > 0)
        .join(' ')
        .trim();
      const conf = lastSpeechConfidenceRef.current;
      pendingFinalTextRef.current = '';
      pendingInterimTextRef.current = '';
      lastSpeechConfidenceRef.current = null;
      setLiveSpeechText('');
      if (pending) {
        processLiveTranscriptRef.current(pending, conf, true);
      }
    }, delayMs);
  };

  const scheduleLiveInterimParse = (interimText: string, conf: number | null) => {
    if (liveParseTimerRef.current !== null) {
      window.clearTimeout(liveParseTimerRef.current);
    }
    liveParseTimerRef.current = window.setTimeout(() => {
      liveParseTimerRef.current = null;
      processLiveTranscriptRef.current(interimText, conf, false);
    }, 280);
  };

  const scheduleSpeechReconnect = (delayMs = 300) => {
    if (
      !isCallActiveRef.current ||
      callMutedRef.current ||
      fatalSpeechErrorRef.current ||
      !speechRecognitionCtor
    ) {
      return;
    }
    setSpeechEngineStatus('reconnecting');
    if (reconnectTimerRef.current !== null) {
      return;
    }
    reconnectTimerRef.current = window.setTimeout(() => {
      reconnectTimerRef.current = null;
      if (
        isCallActiveRef.current &&
        !callMutedRef.current &&
        !fatalSpeechErrorRef.current
      ) {
        startContinuousSpeechRecognition();
      }
    }, delayMs);
  };

  const startWatchdog = () => {
    stopWatchdog();
    const LONG_CALL_ROTATE_MS = 9 * 60 * 1000;
    watchdogTimerRef.current = window.setInterval(() => {
      if (
        !isCallActiveRef.current ||
        callMutedRef.current ||
        fatalSpeechErrorRef.current ||
        !speechRecognitionCtor
      ) {
        return;
      }
      const now = Date.now();
      const stoppedUnexpectedly =
        !speechEngineRunningRef.current || recognitionRef.current === null;
      const reconnectStalled = now - lastEngineStoppedAtRef.current >= 2500;
      // Renovación preventiva suave en llamadas largas (+9 min) sin cortar memoria anclada ni tipificación
      const needsPreventiveRotate =
        speechEngineRunningRef.current &&
        recognitionRef.current !== null &&
        lastEngineStartedAtRef.current > 0 &&
        now - lastEngineStartedAtRef.current >= LONG_CALL_ROTATE_MS &&
        !pendingInterimTextRef.current;
      if (
        (stoppedUnexpectedly && (reconnectTimerRef.current === null || reconnectStalled)) ||
        needsPreventiveRotate
      ) {
        setSpeechEngineStatus('reconnecting');
        startContinuousSpeechRecognition();
      }
    }, 2500);
  };

  const startContinuousSpeechRecognition = () => {
    if (
      !speechRecognitionCtor ||
      !isCallActiveRef.current ||
      callMutedRef.current ||
      fatalSpeechErrorRef.current
    ) {
      return;
    }

    // Reemplaza la instancia anterior SIN borrar timers/texto pendiente ni la memoria anclada
    stopSpeechRecognitionOnly(false);
    processedFinalIndicesRef.current = new Set();

    try {
      const recognition = new speechRecognitionCtor();
      recognition.lang = 'es-CO';
      // En Android/iOS, continuous=true suele congelarse o duplicar palabras;
      // continuous=false con reinicio rápido en onend mantiene escucha continua estable.
      recognition.continuous = !isMobileSpeechDevice;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      recognition.onstart = () => {
        if (recognitionRef.current !== recognition) return;
        speechEngineRunningRef.current = true;
        consecutiveSpeechErrorsRef.current = 0;
        const now = Date.now();
        lastEngineStartedAtRef.current = now;
        lastSpeechEventAtRef.current = now;
        setSpeechEngineStatus('listening');
        setVoiceError(null);
      };

      recognition.onresult = (event) => {
        if (recognitionRef.current !== recognition) return;
        speechEngineRunningRef.current = true;
        lastSpeechEventAtRef.current = Date.now();
        setSpeechEngineStatus('listening');

        const startIdx = typeof event.resultIndex === 'number' ? event.resultIndex : 0;
        let interimBatch = '';
        let sawAnyInterim = false;
        const newlyFinalizedChunks: Array<{ text: string; conf: number | null }> = [];

        for (let i = startIdx; i < event.results.length; i += 1) {
          const result = event.results[i];
          const alt = result?.[0];
          const rawChunk = alt?.transcript?.trim() ?? '';
          if (!rawChunk) continue;

          const chunkConf =
            typeof alt?.confidence === 'number' && alt.confidence > 0
              ? alt.confidence
              : null;
          if (chunkConf !== null) {
            lastSpeechConfidenceRef.current = chunkConf;
          }

          if (result.isFinal) {
            if (processedFinalIndicesRef.current.has(i)) continue;
            processedFinalIndicesRef.current.add(i);
            if (processedFinalIndicesRef.current.size > 200) {
              const firstKey = processedFinalIndicesRef.current.values().next().value;
              if (firstKey !== undefined) {
                processedFinalIndicesRef.current.delete(firstKey);
              }
            }
            newlyFinalizedChunks.push({ text: rawChunk, conf: chunkConf });
          } else {
            sawAnyInterim = true;
            interimBatch = [interimBatch, rawChunk].filter(Boolean).join(' ').trim();
          }
        }

        // Procesar inmediatamente cada nuevo segmento final con contexto continuo + dedup
        if (newlyFinalizedChunks.length > 0) {
          if (pauseCommitTimerRef.current !== null) {
            window.clearTimeout(pauseCommitTimerRef.current);
            pauseCommitTimerRef.current = null;
          }
          if (liveParseTimerRef.current !== null) {
            window.clearTimeout(liveParseTimerRef.current);
            liveParseTimerRef.current = null;
          }
          const combinedFinal = newlyFinalizedChunks
            .map((c) => c.text)
            .join(' ')
            .trim();
          const finalConf =
            newlyFinalizedChunks[newlyFinalizedChunks.length - 1]?.conf ??
            lastSpeechConfidenceRef.current;
          pendingFinalTextRef.current = '';
          if (combinedFinal) {
            setLastRawHeardText(combinedFinal);
            processLiveTranscriptRef.current(combinedFinal, finalConf, true);
          }
        }

        if (sawAnyInterim) {
          pendingInterimTextRef.current = interimBatch;
          setLiveSpeechText(interimBatch);
          // Debounce corto (280 ms) para extraer cuota, vigencia y descuento sin esperar pausas largas
          scheduleLiveInterimParse(interimBatch, lastSpeechConfidenceRef.current);
          schedulePauseCommit(1800);
        } else {
          pendingInterimTextRef.current = '';
          setLiveSpeechText('');
        }
      };

      recognition.onerror = (event) => {
        if (recognitionRef.current !== recognition) return;
        const errCode = event.error ?? 'desconocido';
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          fatalSpeechErrorRef.current = true;
          speechEngineRunningRef.current = false;
          setSpeechEngineStatus('blocked');
          setVoiceError(
            isMobileSpeechDevice
              ? `El navegador bloqueó el micrófono (${errCode}). Toca el candado/ajustes del sitio, permite el micrófono (en iPhone activa Dictado) o usa el pegado rápido.`
              : `El navegador bloqueó el micrófono o servicio de voz (${errCode}). Haz clic en el ícono de permisos junto a la URL, permite el micrófono o usa el pegado rápido.`,
          );
          stopSpeechRecognitionOnly(false);
          stopAudioStreamAndMeter();
          return;
        }
        // Silencio normal o cancelación benigna: NO aplicar backoff ni mostrar error.
        if (errCode === 'no-speech') {
          speechEngineRunningRef.current = false;
          lastEngineStoppedAtRef.current = Date.now();
          return;
        }
        if (errCode === 'aborted') {
          speechEngineRunningRef.current = false;
          lastEngineStoppedAtRef.current = Date.now();
          return;
        }
        speechEngineRunningRef.current = false;
        lastEngineStoppedAtRef.current = Date.now();
        if (errCode === 'network') {
          setVoiceError(
            'Error temporal de red en reconocimiento de voz; reconectando automáticamente...',
          );
        } else if (errCode === 'audio-capture') {
          // Libera inmediatamente el medidor getUserMedia para ceder el micrófono en exclusiva a SpeechRecognition.
          stopAudioStreamAndMeter();
          setVoiceError(
            'Liberando el micrófono para escucha exclusiva; reconectando...',
          );
        }
        if (isCallActiveRef.current && !callMutedRef.current && !fatalSpeechErrorRef.current) {
          consecutiveSpeechErrorsRef.current = Math.min(4, consecutiveSpeechErrorsRef.current + 1);
          const backoffDelays = [300, 800, 1800, 3500];
          const delay = backoffDelays[consecutiveSpeechErrorsRef.current - 1] ?? 3500;
          scheduleSpeechReconnect(delay);
        }
      };

      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;
        recognitionRef.current = null;
        speechEngineRunningRef.current = false;
        lastEngineStoppedAtRef.current = Date.now();

        // Volcar cualquier frase interina pendiente antes de reiniciar
        const trailingInterim = [pendingFinalTextRef.current, pendingInterimTextRef.current]
          .filter((s) => s.trim().length > 0)
          .join(' ')
          .trim();
        if (trailingInterim) {
          const conf = lastSpeechConfidenceRef.current;
          pendingFinalTextRef.current = '';
          pendingInterimTextRef.current = '';
          lastSpeechConfidenceRef.current = null;
          setLiveSpeechText('');
          if (pauseCommitTimerRef.current !== null) {
            window.clearTimeout(pauseCommitTimerRef.current);
            pauseCommitTimerRef.current = null;
          }
          if (liveParseTimerRef.current !== null) {
            window.clearTimeout(liveParseTimerRef.current);
            liveParseTimerRef.current = null;
          }
          processLiveTranscriptRef.current(trailingInterim, conf, true);
        }

        if (
          isCallActiveRef.current &&
          !callMutedRef.current &&
          !fatalSpeechErrorRef.current
        ) {
          scheduleSpeechReconnect(isMobileSpeechDevice ? 150 : 250);
        }
      };

      setSpeechEngineStatus('reconnecting');
      recognition.start();
    } catch {
      speechEngineRunningRef.current = false;
      recognitionRef.current = null;
      if (
        isCallActiveRef.current &&
        !callMutedRef.current &&
        !fatalSpeechErrorRef.current
      ) {
        scheduleSpeechReconnect(350);
      } else {
        setSpeechEngineStatus('blocked');
        setVoiceError(
          'No se pudo iniciar la escucha continua es-CO. Usa el pegado rápido de transcripción.',
        );
      }
    }
  };

  const startDesktopAudioMeter = async () => {
    if (isMobileSpeechDevice || !navigator.mediaDevices?.getUserMedia) return;
    if (!isCallActiveRef.current || fatalSpeechErrorRef.current) return;
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        // Fallback sin restricciones para micrófonos USB o diademas que lanzan OverconstrainedError.
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      if (!isCallActiveRef.current || fatalSpeechErrorRef.current) {
        stream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore stop error
          }
        });
        return;
      }

      mediaStreamRef.current = stream;
      const AudioCtx = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      audioContextRef.current = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.fftSize);

      const updateMeter = () => {
        if (!isCallActiveRef.current) return;
        if (callMutedRef.current) {
          setRmsLevel(0);
        } else {
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i += 1) {
            const normSample = (dataArray[i] - 128) / 128;
            sumSq += normSample * normSample;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);
          setRmsLevel(Math.min(100, Math.round(rms * 320)));
        }
        rafMeterRef.current = requestAnimationFrame(updateMeter);
      };
      rafMeterRef.current = requestAnimationFrame(updateMeter);
    } catch {
      // El medidor visual es opcional: nunca debe impedir la escucha por SpeechRecognition.
    }
  };

  const handleStartCall = () => {
    setVoiceError(null);
    fatalSpeechErrorRef.current = false;
    callMutedRef.current = false;
    consecutiveSpeechErrorsRef.current = 0;
    setCallMuted(false);

    if (
      typeof window !== 'undefined' &&
      !window.isSecureContext &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      setVoiceError(
        'El micrófono continuo requiere HTTPS (contexto seguro). Abre la página desde https:// o usa el pegado rápido.',
      );
      return;
    }

    if (!speechRecognitionCtor) {
      setVoiceError(
        isMobileSpeechDevice
          ? 'Este navegador móvil no soporta escucha directa en español. Ábrela en Chrome (Android) o Safari (iPhone), o usa el pegado rápido.'
          : 'Este navegador no soporta escucha directa (Web Speech API). Ábrela en Google Chrome o Microsoft Edge, o usa el pegado rápido.',
      );
      return;
    }

    // Limpia el estado de cálculo/voz previo para que el micrófono acepte de inmediato
    // nuevos valores y fechas sin bloquearse por valores antiguos, conservando contrato/cliente/teléfono.
    const freshAnchor: VoicePreviousCallState = {
      currentAmount: null,
      coveredUntilIso: null,
      totalMonths: 1,
      discountPercent: 0,
      objectionType: 'origin',
      paymentChannel: null,
      grandTotal: null,
      newQuotaUnit: null,
      paidThroughIso: null,
    };
    callAnchorRef.current = freshAnchor;
    previousCallStateRef.current = freshAnchor;
    setRawQuota('');
    setCoveredUntilDate('');
    setTotalMonthsInput('1');
    setDiscountPercent(0);
    setPaymentChannel(null);
    setVoiceTranscript('');
    setLiveSpeechText('');
    setLastRawHeardText('');
    setCallTranscriptBuffer([]);
    setArchivedTranscriptBuffer([]);
    setDroppedArchiveCount(0);
    setCallTurns([]);
    pendingFinalTextRef.current = '';
    pendingInterimTextRef.current = '';
    lastSpeechConfidenceRef.current = null;
    lastAppliedHashRef.current = '';
    lastBufferedFinalNormRef.current = '';
    recentFinalSegmentsRef.current = [];
    processedFinalIndicesRef.current = new Set();

    callActiveRef.current = true;
    isCallActiveRef.current = true;
    setCallActive(true);
    setSpeechEngineStatus('reconnecting');

    // Arranca SpeechRecognition de forma síncrona dentro del clic (requisito clave en iOS Safari y Android Chrome).
    startContinuousSpeechRecognition();
    startWatchdog();

    // En PC abre el medidor visual de nivel en segundo plano sin bloquear ni competir en celular.
    if (!isMobileSpeechDevice) {
      void startDesktopAudioMeter();
    }
  };

  const handleHangUpCall = () => {
    callActiveRef.current = false;
    isCallActiveRef.current = false;
    callMutedRef.current = false;
    fatalSpeechErrorRef.current = false;
    stopWatchdog();
    setCallActive(false);
    setCallMuted(false);
    setSpeechEngineStatus('idle');
    stopSpeechRecognitionOnly(true);
    stopAudioStreamAndMeter();
    handleClear();
  };

  const handleToggleMute = () => {
    if (!isCallActiveRef.current) return;
    const nextMuted = !callMutedRef.current;
    callMutedRef.current = nextMuted;
    setCallMuted(nextMuted);

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
    }

    if (nextMuted) {
      commitPendingSpeechTurn(false);
      stopWatchdog();
      stopSpeechRecognitionOnly(true);
      setSpeechEngineStatus('muted');
      setRmsLevel(0);
    } else {
      fatalSpeechErrorRef.current = false;
      setSpeechEngineStatus('reconnecting');
      startContinuousSpeechRecognition();
      startWatchdog();
    }
  };

  const handleAudioFileUpload = (file: File | null) => {
    if (!file) return;
    if (voiceAudioUrlRef.current) {
      URL.revokeObjectURL(voiceAudioUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    setVoiceAudioUrl(nextUrl);
    setVoiceAudioName(file.name);

    const fileBase = file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
    if (
      fileBase &&
      (parseSpanishNumberExpression(fileBase) !== null ||
        /(cuota|vigencia|mes|cuotas|descuento|\d{4})/i.test(fileBase))
    ) {
      enqueueDetectedTurn(fileBase, 0.78, 'manual', false);
    }
  };

  const rebuildTurnSimulationAndDefense = (
    p: VoiceCalculatorParseResult,
    nextAmount: number | null,
    nextVigencyIso: string | null,
    nextAmbiguousFields: string[],
    nextInferenceMeta: VoiceCalculatorParseResult['inferenceMeta'],
  ): VoiceCalculatorParseResult => {
    const prevState = previousCallStateRef.current;
    const effectiveAmount =
      nextAmount !== null && nextAmount > 0
        ? nextAmount
        : prevState.currentAmount && prevState.currentAmount > 0
          ? Math.round(prevState.currentAmount)
          : null;
    const effectiveVigency = nextVigencyIso ?? prevState.coveredUntilIso ?? '';
    const vigSt = effectiveVigency
      ? calculateVigencyBillingStatus(today, effectiveVigency)
      : null;
    const effectiveMonths =
      p.extracted.totalMonths ??
      (vigSt && vigSt.overdueMonths > 0 ? vigSt.overdueMonths : prevState.totalMonths ?? 1);
    const effectiveDiscount =
      p.extracted.discountPercent ?? prevState.discountPercent ?? 0;

    const simulation =
      effectiveAmount !== null && effectiveAmount > 0
        ? calculateOfferSimulation({
            currentAmount: effectiveAmount,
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
      objectionType: p.extracted.objectionType ?? prevState.objectionType ?? 'origin',
      clientName,
      overdueMonths: vigSt?.overdueMonths ?? null,
      daysInMora: vigSt?.daysInMora ?? null,
      coveredUntilIso: effectiveVigency || null,
      monthsWithoutIncrement: simulation?.monthsWithoutIncrement ?? null,
      monthsWithIncrement: simulation?.monthsWithIncrement ?? null,
    });

    const needsConfirmation =
      nextAmbiguousFields.length > 0 ||
      effectiveAmount === null ||
      Boolean(nextInferenceMeta?.isSuspectedBalanceOnly) ||
      p.confidence < 0.85;

    return {
      ...p,
      extracted: {
        ...p.extracted,
        currentAmount: nextAmount,
        coveredUntilIso: nextVigencyIso,
      },
      ambiguousFields: nextAmbiguousFields,
      needsConfirmation,
      simulation,
      incrementDefense,
      inferenceMeta: nextInferenceMeta,
    };
  };

  const handleAdjustTurnAmountScale = (
    turnId: string,
    mode: 'thousand' | 'literal',
  ) => {
    const target = callTurns.find((t) => t.id === turnId);
    if (!target) return;
    const p = target.parsed;
    const meta = p.inferenceMeta;
    const rawCandidate = meta?.rawAmountCandidate ?? p.extracted.currentAmount;
    if (!rawCandidate || rawCandidate <= 0) return;

    const baseVal =
      rawCandidate >= 1000 && meta?.amountScaleMode === 'thousand'
        ? Math.round(rawCandidate / 1000)
        : rawCandidate;
    const nextAmount =
      mode === 'thousand'
        ? baseVal < 1000
          ? Math.round(baseVal * 1000)
          : Math.round(baseVal)
        : Math.round(baseVal);

    const nextAmbiguous = p.ambiguousFields.filter((f) => f !== 'currentAmount');
    const nextHasUntilCue = meta?.hasUntilClosureCue ?? false;
    const nextMissingExactDay = meta?.missingExactDay ?? false;
    const nextMeta = {
      rawAmountCandidate: baseVal,
      amountScaleMode: mode,
      dateHadExplicitYear: meta?.dateHadExplicitYear ?? Boolean(p.extracted.coveredUntilIso),
      inferredYear: meta?.inferredYear ?? null,
      isBeforeToday: meta?.isBeforeToday ?? false,
      isEndOfMonthOrClamped: meta?.isEndOfMonthOrClamped ?? false,
      isCompleteQuotaUntilPhrase:
        nextHasUntilCue &&
        nextAmount > 0 &&
        p.extracted.coveredUntilIso !== null &&
        !nextMissingExactDay,
      hasUntilClosureCue: nextHasUntilCue,
      hasMultipleAmountConflict: false,
      missingExactDay: nextMissingExactDay,
      suspectedBalanceAmount: meta?.suspectedBalanceAmount ?? null,
      isSuspectedBalanceOnly: false,
      excludedPromiseDateCount: meta?.excludedPromiseDateCount ?? 0,
      excludedClosingDateCount: meta?.excludedClosingDateCount ?? 0,
      hasClosingAgreementPhrase: meta?.hasClosingAgreementPhrase ?? false,
      ignoredAsScreenEcho: false,
      ignoredReason: null,
      isOfferOnlyTurn: meta?.isOfferOnlyTurn ?? false,
      hasExplicitQuotaCorrection: meta?.hasExplicitQuotaCorrection ?? false,
      hasExplicitVigencyCorrection: meta?.hasExplicitVigencyCorrection ?? false,
      ambiguousOfferValue: meta?.ambiguousOfferValue ?? null,
      isNonPresetDiscount: meta?.isNonPresetDiscount ?? false,
      canOfferSwapMonthsOrDiscount: meta?.canOfferSwapMonthsOrDiscount ?? false,
      suggestedInterpretations: [
        `${baseVal} → ${formatCompactPesos(nextAmount)} (${mode === 'thousand' ? '×1.000' : 'valor literal'} confirmado)`,
        ...(meta?.suggestedInterpretations.filter((s) => !s.includes('→ $') && !s.includes('Posible saldo atrasado')) ?? []),
      ],
      inferredFromPreviousState: meta?.inferredFromPreviousState ?? [],
    };

    const rebuilt = rebuildTurnSimulationAndDefense(
      p,
      nextAmount,
      p.extracted.coveredUntilIso,
      nextAmbiguous,
      nextMeta,
    );

    if (target.status === 'auto_applied' || target.status === 'applied' || target.partialApplied) {
      setRawQuota(String(nextAmount));
      previousCallStateRef.current = {
        ...previousCallStateRef.current,
        currentAmount: nextAmount,
      };
    }

    setCallTurns((prev) =>
      prev.map((item) =>
        item.id === turnId
          ? {
              ...item,
              parsed: rebuilt,
              appliedFieldsSummary:
                item.status === 'auto_applied' || item.status === 'applied'
                  ? `Volcado confirmado: Cuota ${formatCompactPesos(nextAmount)}${rebuilt.extracted.coveredUntilIso ? ` · Vigencia ${rebuilt.extracted.coveredUntilIso}` : ''}`
                  : item.appliedFieldsSummary,
            }
          : item,
      ),
    );
  };

  const handleConfirmSuspectedBalanceAsQuota = (turnId: string) => {
    const target = callTurns.find((t) => t.id === turnId);
    if (!target) return;
    const p = target.parsed;
    const meta = p.inferenceMeta;
    const balAmt = meta?.suspectedBalanceAmount;
    if (!balAmt || balAmt <= 0) return;

    const nextAmbiguous = p.ambiguousFields.filter((f) => f !== 'currentAmount');
    const nextHasUntilCue = meta?.hasUntilClosureCue ?? false;
    const nextMissingExactDay = meta?.missingExactDay ?? false;
    const nextMeta = {
      rawAmountCandidate: meta?.rawAmountCandidate ?? balAmt,
      amountScaleMode: meta?.amountScaleMode ?? ('literal' as const),
      dateHadExplicitYear: meta?.dateHadExplicitYear ?? Boolean(p.extracted.coveredUntilIso),
      inferredYear: meta?.inferredYear ?? null,
      isBeforeToday: meta?.isBeforeToday ?? false,
      isEndOfMonthOrClamped: meta?.isEndOfMonthOrClamped ?? false,
      isCompleteQuotaUntilPhrase:
        nextHasUntilCue && p.extracted.coveredUntilIso !== null && !nextMissingExactDay,
      hasUntilClosureCue: nextHasUntilCue,
      hasMultipleAmountConflict: false,
      missingExactDay: nextMissingExactDay,
      suspectedBalanceAmount: balAmt,
      isSuspectedBalanceOnly: false,
      excludedPromiseDateCount: meta?.excludedPromiseDateCount ?? 0,
      excludedClosingDateCount: meta?.excludedClosingDateCount ?? 0,
      hasClosingAgreementPhrase: meta?.hasClosingAgreementPhrase ?? false,
      ignoredAsScreenEcho: false,
      ignoredReason: null,
      isOfferOnlyTurn: meta?.isOfferOnlyTurn ?? false,
      hasExplicitQuotaCorrection: meta?.hasExplicitQuotaCorrection ?? false,
      hasExplicitVigencyCorrection: meta?.hasExplicitVigencyCorrection ?? false,
      ambiguousOfferValue: meta?.ambiguousOfferValue ?? null,
      isNonPresetDiscount: meta?.isNonPresetDiscount ?? false,
      canOfferSwapMonthsOrDiscount: meta?.canOfferSwapMonthsOrDiscount ?? false,
      suggestedInterpretations: [
        `Confirmado como cuota mensual: ${formatCompactPesos(balAmt)}`,
        ...(meta?.suggestedInterpretations.filter((s) => !s.includes('Posible saldo atrasado')) ?? []),
      ],
      inferredFromPreviousState: meta?.inferredFromPreviousState ?? [],
    };

    const rebuilt = rebuildTurnSimulationAndDefense(
      p,
      balAmt,
      p.extracted.coveredUntilIso,
      nextAmbiguous,
      nextMeta,
    );

    setRawQuota(String(balAmt));
    previousCallStateRef.current = {
      ...previousCallStateRef.current,
      currentAmount: balAmt,
    };

    setCallTurns((prev) =>
      prev.map((item) =>
        item.id === turnId
          ? {
              ...item,
              status: 'applied',
              partialApplied: false,
              parsed: rebuilt,
              appliedFieldsSummary: `Cuota mensual confirmada: ${formatCompactPesos(balAmt)}`,
            }
          : item,
      ),
    );
  };

  const handleAdjustTurnDateYear = (turnId: string, nextYear: 2026 | 2027) => {
    const target = callTurns.find((t) => t.id === turnId);
    if (!target) return;
    const p = target.parsed;
    const curIso = p.extracted.coveredUntilIso;
    if (!curIso || !/^\d{4}-\d{2}-\d{2}$/.test(curIso)) return;
    const mo = Number(curIso.slice(5, 7));
    const da = Number(curIso.slice(8, 10));
    const lastDay = new Date(nextYear, mo, 0).getDate();
    const safeDay = Math.min(da, lastDay);
    const nextIso = `${nextYear}-${String(mo).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
    const nextAmbiguous = p.ambiguousFields.filter((f) => f !== 'coveredUntilIso');
    const meta = p.inferenceMeta;
    const nextHasUntilCue = meta?.hasUntilClosureCue ?? false;
    const nextHasMultConflict = meta?.hasMultipleAmountConflict ?? false;
    const nextMissingExactDay = meta?.missingExactDay ?? false;
    const nextMeta = {
      rawAmountCandidate: meta?.rawAmountCandidate ?? p.extracted.currentAmount,
      amountScaleMode: meta?.amountScaleMode ?? null,
      dateHadExplicitYear: true,
      inferredYear: nextYear,
      isBeforeToday: false,
      isEndOfMonthOrClamped: da > lastDay,
      isCompleteQuotaUntilPhrase:
        nextHasUntilCue &&
        p.extracted.currentAmount !== null &&
        p.extracted.currentAmount > 0 &&
        !nextHasMultConflict &&
        !nextMissingExactDay &&
        !meta?.isSuspectedBalanceOnly,
      hasUntilClosureCue: nextHasUntilCue,
      hasMultipleAmountConflict: nextHasMultConflict,
      missingExactDay: nextMissingExactDay,
      suspectedBalanceAmount: meta?.suspectedBalanceAmount ?? null,
      isSuspectedBalanceOnly: meta?.isSuspectedBalanceOnly ?? false,
      excludedPromiseDateCount: meta?.excludedPromiseDateCount ?? 0,
      excludedClosingDateCount: meta?.excludedClosingDateCount ?? 0,
      hasClosingAgreementPhrase: meta?.hasClosingAgreementPhrase ?? false,
      ignoredAsScreenEcho: false,
      ignoredReason: null,
      isOfferOnlyTurn: meta?.isOfferOnlyTurn ?? false,
      hasExplicitQuotaCorrection: meta?.hasExplicitQuotaCorrection ?? false,
      hasExplicitVigencyCorrection: meta?.hasExplicitVigencyCorrection ?? false,
      ambiguousOfferValue: meta?.ambiguousOfferValue ?? null,
      isNonPresetDiscount: meta?.isNonPresetDiscount ?? false,
      canOfferSwapMonthsOrDiscount: meta?.canOfferSwapMonthsOrDiscount ?? false,
      suggestedInterpretations: [
        `Vigencia → ${nextIso} (año ${nextYear} confirmado)`,
        ...(meta?.suggestedInterpretations.filter((s) => !s.includes('Vigencia →')) ?? []),
      ],
      inferredFromPreviousState: meta?.inferredFromPreviousState ?? [],
    };

    const rebuilt = rebuildTurnSimulationAndDefense(
      p,
      p.extracted.currentAmount,
      nextIso,
      nextAmbiguous,
      nextMeta,
    );

    if (target.status === 'auto_applied' || target.status === 'applied' || target.partialApplied) {
      if (!nextMissingExactDay) {
        handleVigencyDateChange(nextIso);
        previousCallStateRef.current = {
          ...previousCallStateRef.current,
          coveredUntilIso: nextIso,
        };
      }
    }

    setCallTurns((prev) =>
      prev.map((item) =>
        item.id === turnId
          ? {
              ...item,
              parsed: rebuilt,
              appliedFieldsSummary:
                item.status === 'auto_applied' || item.status === 'applied'
                  ? `Volcado confirmado:${rebuilt.extracted.currentAmount ? ` Cuota ${formatCompactPesos(rebuilt.extracted.currentAmount)} ·` : ''} Vigencia ${nextIso}`
                  : item.appliedFieldsSummary,
            }
          : item,
      ),
    );
  };

  const handleConfirmOrSwapOfferTurn = (
    turnId: string,
    action: 'confirm' | 'as_months' | 'as_discount' | 'snap_preset',
    presetPct?: number,
  ) => {
    const target = callTurns.find((t) => t.id === turnId);
    if (!target) return;
    const p = target.parsed;
    const meta = p.inferenceMeta;
    const prevState = previousCallStateRef.current;

    let nextMonths = p.extracted.totalMonths;
    let nextDiscount = p.extracted.discountPercent;
    const swapVal =
      meta?.ambiguousOfferValue ??
      p.extracted.discountPercent ??
      p.extracted.totalMonths;

    if (action === 'snap_preset' && typeof presetPct === 'number') {
      nextDiscount = presetPct;
    } else if (action === 'as_months' && swapVal !== null && swapVal >= 1) {
      nextMonths = Math.round(swapVal);
      if (nextDiscount === swapVal) {
        nextDiscount = null;
      }
    } else if (
      action === 'as_discount' &&
      swapVal !== null &&
      swapVal >= 0 &&
      swapVal <= 100
    ) {
      nextDiscount = Math.round(swapVal);
      if (nextMonths === swapVal) {
        nextMonths = null;
      }
    }

    const resolvedMonths = nextMonths ?? prevState.totalMonths ?? totalMonths;
    const resolvedDiscount =
      nextDiscount !== null
        ? nextDiscount
        : action === 'as_months'
          ? 0
          : (prevState.discountPercent ?? 0);

    if (nextMonths !== null) {
      setTotalMonthsInput(String(resolvedMonths));
    }
    setDiscountPercent(resolvedDiscount);
    if (resolvedMonths === 3 && resolvedDiscount > 0) {
      setDiscount3Cuotas(resolvedDiscount);
      setManual3CuotasInput('');
    } else if (resolvedMonths === 6 && resolvedDiscount > 0) {
      setDiscount6Cuotas(resolvedDiscount);
      setManual6CuotasInput('');
    } else if (resolvedMonths === 12 && resolvedDiscount > 0) {
      setDiscount12Cuotas(resolvedDiscount);
      setManual12CuotasInput('');
    }

    previousCallStateRef.current = {
      ...prevState,
      totalMonths: resolvedMonths,
      discountPercent: resolvedDiscount,
    };

    const nextAmbiguous = p.ambiguousFields.filter(
      (f) => f !== 'discountPercent' && f !== 'totalMonths',
    );
    const nextMeta: NonNullable<VoiceCalculatorParseResult['inferenceMeta']> = {
      rawAmountCandidate: meta?.rawAmountCandidate ?? p.extracted.currentAmount,
      amountScaleMode: meta?.amountScaleMode ?? null,
      dateHadExplicitYear:
        meta?.dateHadExplicitYear ?? Boolean(p.extracted.coveredUntilIso),
      inferredYear: meta?.inferredYear ?? null,
      isBeforeToday: meta?.isBeforeToday ?? false,
      isEndOfMonthOrClamped: meta?.isEndOfMonthOrClamped ?? false,
      isCompleteQuotaUntilPhrase: meta?.isCompleteQuotaUntilPhrase ?? false,
      hasUntilClosureCue: meta?.hasUntilClosureCue ?? false,
      hasMultipleAmountConflict: meta?.hasMultipleAmountConflict ?? false,
      missingExactDay: meta?.missingExactDay ?? false,
      suspectedBalanceAmount: meta?.suspectedBalanceAmount ?? null,
      isSuspectedBalanceOnly: meta?.isSuspectedBalanceOnly ?? false,
      excludedPromiseDateCount: meta?.excludedPromiseDateCount ?? 0,
      excludedClosingDateCount: meta?.excludedClosingDateCount ?? 0,
      hasClosingAgreementPhrase: meta?.hasClosingAgreementPhrase ?? false,
      ignoredAsScreenEcho: false,
      ignoredReason: null,
      isOfferOnlyTurn: meta?.isOfferOnlyTurn ?? false,
      hasExplicitQuotaCorrection: meta?.hasExplicitQuotaCorrection ?? false,
      hasExplicitVigencyCorrection: meta?.hasExplicitVigencyCorrection ?? false,
      ambiguousOfferValue: null,
      isNonPresetDiscount: false,
      canOfferSwapMonthsOrDiscount: false,
      suggestedInterpretations: [
        `Oferta confirmada: ${resolvedMonths} ${resolvedMonths === 1 ? 'mes' : 'meses'} · ${resolvedDiscount}% dto.`,
        ...(meta?.suggestedInterpretations.filter(
          (s) => !s.includes('mes') && !s.includes('descuento'),
        ) ?? []),
      ],
      inferredFromPreviousState: meta?.inferredFromPreviousState ?? [],
    };

    const patchedParsed: VoiceCalculatorParseResult = {
      ...p,
      extracted: {
        ...p.extracted,
        totalMonths: nextMonths,
        discountPercent: resolvedDiscount,
      },
    };
    const rebuilt = rebuildTurnSimulationAndDefense(
      patchedParsed,
      p.extracted.currentAmount,
      p.extracted.coveredUntilIso,
      nextAmbiguous,
      nextMeta,
    );

    setCallTurns((prev) =>
      prev.map((item) =>
        item.id === turnId
          ? {
              ...item,
              status: 'applied',
              partialApplied: false,
              parsed: rebuilt,
              appliedFieldsSummary: `Oferta confirmada: ${resolvedMonths} ${resolvedMonths === 1 ? 'mes' : 'meses'} · ${resolvedDiscount}% dto.`,
            }
          : item,
      ),
    );
  };

  const handleApplyTurn = (turnId: string) => {
    const target = callTurns.find((t) => t.id === turnId);
    if (!target) return;
    const {
      appliedAmount,
      appliedVigencyIso,
      appliedMonths,
      appliedDiscount,
      appliedChannel,
    } = applyVoiceFieldsToCalculator(target.parsed, {
      preserveUncertainFields: false,
    });
    const prevSnapshot = previousCallStateRef.current;
    const nextState: VoicePreviousCallState = {
      currentAmount: appliedAmount ?? prevSnapshot.currentAmount ?? null,
      coveredUntilIso: appliedVigencyIso ?? prevSnapshot.coveredUntilIso ?? null,
      totalMonths: appliedMonths ?? prevSnapshot.totalMonths ?? 1,
      discountPercent: appliedDiscount ?? prevSnapshot.discountPercent ?? 0,
      objectionType:
        target.parsed.extracted.objectionType ?? prevSnapshot.objectionType ?? 'origin',
      paymentChannel: appliedChannel ?? prevSnapshot.paymentChannel ?? null,
    };
    previousCallStateRef.current = nextState;
    callAnchorRef.current = {
      ...callAnchorRef.current,
      ...nextState,
    };
    setCallTurns((prev) =>
      prev.map((item) =>
        item.id === turnId
          ? { ...item, status: 'applied', partialApplied: false }
          : item,
      ),
    );
  };

  const handleIgnoreTurn = (turnId: string) => {
    setCallTurns((prev) =>
      prev.map((item) =>
        item.id === turnId ? { ...item, status: 'ignored' } : item,
      ),
    );
  };

  const handleCopyCallBuffer = async () => {
    const combined = [...archivedTranscriptBuffer, ...callTranscriptBuffer];
    if (combined.length === 0) return;
    const content = combined.join('\n');
    await copyToClipboard(
      content,
      () => {
        setCopiedCallBuffer(true);
        window.setTimeout(() => setCopiedCallBuffer(false), 1800);
      },
      () => setCopiedCallBuffer(false),
    );
  };

  const handleClear = () => {
    if (liveParseTimerRef.current !== null) {
      window.clearTimeout(liveParseTimerRef.current);
      liveParseTimerRef.current = null;
    }
    if (pauseCommitTimerRef.current !== null) {
      window.clearTimeout(pauseCommitTimerRef.current);
      pauseCommitTimerRef.current = null;
    }
    pendingFinalTextRef.current = '';
    pendingInterimTextRef.current = '';
    lastSpeechConfidenceRef.current = null;
    lastEngineStartedAtRef.current = 0;
    recentFinalSegmentsRef.current = [];
    lastAppliedHashRef.current = '';
    lastBufferedFinalNormRef.current = '';
    processedFinalIndicesRef.current.clear();
    const emptyAnchor: VoicePreviousCallState = {
      currentAmount: null,
      coveredUntilIso: null,
      totalMonths: 1,
      discountPercent: 0,
      objectionType: 'origin',
      paymentChannel: null,
      grandTotal: null,
      newQuotaUnit: null,
      paidThroughIso: null,
    };
    callAnchorRef.current = emptyAnchor;
    previousCallStateRef.current = emptyAnchor;
    setRawQuota('');
    setCoveredUntilDate('');
    setTotalMonthsInput('1');
    setDiscountPercent(0);
    setPaymentChannel(null);
    setIsWhatsApp(false);
    setClientPhone('');
    setClientName('');
    setContractNumber('');
    setOfferTemplateMode('offer36');
    setManualSaldoInput('');
    setManual3CuotasInput('');
    setManual6CuotasInput('');
    setManual12CuotasInput('');
    setDiscount3Cuotas(10);
    setDiscount6Cuotas(10);
    setDiscount12Cuotas(10);
    setManualBeforeInput('');
    setManualAfterInput('');
    setCustomObjectionInput('');
    setIncrementObjection('origin');
    setIncrementModalOpen(false);
    setVoiceTranscript('');
    setLiveSpeechText('');
    setLastRawHeardText('');
    setCallTranscriptBuffer([]);
    setArchivedTranscriptBuffer([]);
    setDroppedArchiveCount(0);
    setCallTurns([]);
    setVoiceError(null);
    if (voiceAudioUrlRef.current) {
      URL.revokeObjectURL(voiceAudioUrlRef.current);
      setVoiceAudioUrl(null);
      setVoiceAudioName(null);
    }
    setCopied(false);
    setCopiedOffer(false);
    setCopiedIncrement(false);
    setCopiedCallBuffer(false);
    setSelectedNoAgreementId(null);
    setSelectedDialSubstatus(null);
    setCopiedNoAgreement(false);
    setSheetsContext(null);
    setSheetsCells([]);
    setSheetsAppendOpen(false);
    setSheetsAppendError(null);
    setSheetsAppendNeedsReauth(false);
    try {
      window.localStorage.removeItem(CALL_DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions.
    }
    if (!isCallActiveRef.current) {
      requestAnimationFrame(() => {
        quotaInputRef.current?.focus();
      });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    quotaInputRef.current?.select();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (sheetsAppendOpen && !sheetsSubmitting) {
        setSheetsAppendOpen(false);
        setSheetsAppendError(null);
        setSheetsAppendNeedsReauth(false);
      } else if (sheetsConfigOpen) {
        setSheetsConfigOpen(false);
      } else if (incrementModalOpen) {
        setIncrementModalOpen(false);
      } else {
        // Evitar borrados accidentales durante una llamada: solo desenfoca el campo.
        event.currentTarget.blur();
      }
    }
  };

  const copyToClipboard = async (
    value: string,
    onSuccess: () => void,
    onError: () => void,
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      onSuccess();
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        onSuccess();
      } catch {
        onError();
      }
      document.body.removeChild(textarea);
    }
  };

  const handleCopyTipificacion = async () => {
    if (!tipificacionText) return;
    await copyToClipboard(
      tipificacionText,
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      },
      () => setCopied(false),
    );
  };

  const handleCopyOfferMessage = async () => {
    if (!activeOfferMessageText) return;
    await copyToClipboard(
      activeOfferMessageText,
      () => {
        setCopiedOffer(true);
        window.setTimeout(() => setCopiedOffer(false), 1800);
      },
      () => setCopiedOffer(false),
    );
  };

  const handleCopyIncrementResponse = async () => {
    if (!incrementDefense.responseText) return;
    await copyToClipboard(
      incrementDefense.responseText,
      () => {
        setCopiedIncrement(true);
        window.setTimeout(() => setCopiedIncrement(false), 1800);
      },
      () => setCopiedIncrement(false),
    );
  };

  const buildNoAgreementText = (
    templateId: string | null,
    substatus: string | null,
  ): string => {
    const base = templateId
      ? NO_AGREEMENT_TEMPLATES.find((t) => t.id === templateId)?.text ?? ''
      : '';
    if (base && substatus) {
      return `${base.replace(/\.$/, '')}. ${substatus}`;
    }
    return base || substatus || '';
  };

  const noAgreementFinalText = useMemo(
    () => buildNoAgreementText(selectedNoAgreementId, selectedDialSubstatus),
    [selectedNoAgreementId, selectedDialSubstatus],
  );

  const handleCopyNoAgreementValue = async (value: string) => {
    if (!value) return;
    await copyToClipboard(
      value,
      () => {
        setCopiedNoAgreement(true);
        window.setTimeout(() => setCopiedNoAgreement(false), 1800);
      },
      () => setCopiedNoAgreement(false),
    );
  };

  const handleSelectNoAgreementTemplate = (templateId: string) => {
    const nextId = selectedNoAgreementId === templateId ? null : templateId;
    setSelectedNoAgreementId(nextId);
    const nextText = buildNoAgreementText(nextId, selectedDialSubstatus);
    if (nextText) {
      void handleCopyNoAgreementValue(nextText);
    } else {
      setCopiedNoAgreement(false);
    }
  };

  const handleSelectDialSubstatus = (substatus: string) => {
    const nextSub = selectedDialSubstatus === substatus ? null : substatus;
    setSelectedDialSubstatus(nextSub);
    const nextText = buildNoAgreementText(selectedNoAgreementId, nextSub);
    if (nextText) {
      void handleCopyNoAgreementValue(nextText);
    } else {
      setCopiedNoAgreement(false);
    }
  };

  useEffect(() => {
    const unsubscribe = initSheetsAuth(
      (signedInUser) => {
        setSheetsUser(signedInUser);
        setSheetsNeedsAuth(false);
      },
      () => {
        setSheetsUser(null);
        setSheetsNeedsAuth(true);
      },
      (rememberedUser) => {
        // Mantiene visible el correo recordado para renovar el token temporal en 1 clic.
        setSheetsUser(rememberedUser);
        setSheetsNeedsAuth(true);
      },
    );
    return () => {
      unsubscribe();
      if (sheetsBannerTimerRef.current !== null) {
        window.clearTimeout(sheetsBannerTimerRef.current);
      }
    };
  }, []);

  const showSheetsBanner = (message: string, url?: string) => {
    if (sheetsBannerTimerRef.current !== null) {
      window.clearTimeout(sheetsBannerTimerRef.current);
    }
    setSheetsSavedBanner({ text: message, url });
    sheetsBannerTimerRef.current = window.setTimeout(() => {
      sheetsBannerTimerRef.current = null;
      setSheetsSavedBanner((prev) => (prev?.text === message ? null : prev));
    }, 8000);
  };

  const handleLoadSpreadsheetMeta = async (urlOrId: string, tokenOverride?: string) => {
    const extractedId = extractSpreadsheetId(urlOrId);
    if (!extractedId) {
      setSheetsMetaError(
        'Enlace o ID inválido. Pega la URL completa de tu hoja de Google Sheets.',
      );
      return;
    }

    const token = tokenOverride ?? getSheetsAccessToken();
    if (!token) {
      setSheetsNeedsAuth(true);
      setSheetsMetaError('Inicia sesión con Google para cargar las pestañas.');
      return;
    }

    setSheetsLoadingMeta(true);
    setSheetsMetaError(null);
    try {
      const meta = await fetchSpreadsheetMeta(token, extractedId);
      setSheetsTabNames(meta.sheetNames);
      setSheetsTabsMeta(meta.sheets);
      const nextSheetName =
        sheetsPrefs?.spreadsheetId === meta.spreadsheetId &&
        meta.sheetNames.includes(sheetsPrefs.sheetName)
          ? sheetsPrefs.sheetName
          : (meta.sheetNames[0] ?? '');
      const matchedTab = meta.sheets.find((s) => s.title === nextSheetName);
      const nextPrefs: SheetsPreferences = {
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
        sheetName: nextSheetName,
        sheetId: matchedTab?.sheetId,
      };
      setSheetsPrefs(nextPrefs);
      saveSheetsPrefs(nextPrefs);
    } catch (error) {
      if (error instanceof SheetsApiError && error.requiresReauth) {
        clearSheetsAccessToken();
        setSheetsNeedsAuth(true);
        setSheetsAuthNotice(error.message);
      }
      setSheetsMetaError(
        error instanceof Error ? error.message : 'No se pudo cargar la hoja de cálculo.',
      );
    } finally {
      setSheetsLoadingMeta(false);
    }
  };

  const handleSheetsSignIn = async () => {
    setSheetsIsSigningIn(true);
    setSheetsAuthNotice(null);
    setSheetsMetaError(null);
    setSheetsAppendError(null);
    try {
      const result = await googleSheetsSignIn({
        loginHint: sheetsUser?.email ?? undefined,
      });
      setSheetsUser(result.user);
      setSheetsNeedsAuth(false);
      setSheetsAppendNeedsReauth(false);
      if (!advisorName.trim() && result.user.displayName?.trim()) {
        const gName = result.user.displayName.trim();
        setAdvisorName(gName);
        try {
          window.localStorage.setItem('jardines_renacer_advisor_name_v1', gName);
        } catch {
          // Ignore storage restrictions.
        }
      }
      if (sheetsPrefs?.spreadsheetId) {
        await handleLoadSpreadsheetMeta(sheetsPrefs.spreadsheetId, result.accessToken);
      }
    } catch (error) {
      const message = formatSheetsAuthError(error);
      setSheetsAuthNotice(message);
      if (sheetsAppendOpen) {
        setSheetsAppendError(message);
      }
    } finally {
      setSheetsIsSigningIn(false);
    }
  };

  const handleSheetsLogout = async () => {
    await sheetsLogout();
    setSheetsUser(null);
    setSheetsNeedsAuth(true);
    setSheetsTabNames([]);
    setSheetsTabsMeta([]);
    setSheetsMetaError(null);
    setSheetsAuthNotice(null);
  };

  const handleSelectSheetName = (sheetName: string) => {
    if (!sheetsPrefs) return;
    const matchedTab = sheetsTabsMeta.find((s) => s.title === sheetName);
    const nextPrefs: SheetsPreferences = {
      ...sheetsPrefs,
      sheetName,
      sheetId: matchedTab?.sheetId,
    };
    setSheetsPrefs(nextPrefs);
    saveSheetsPrefs(nextPrefs);
    setSheetsSchema(null);
  };

  const buildSheetsContextFromCurrentState = (
    kind: 'agreement' | 'no_agreement',
    observacionesText: string,
  ): SheetTrackingContext => {
    const useDeadlinePrefix =
      kind === 'agreement' &&
      (activeTab === 'offer_whatsapp' ||
        ((simulation?.totalMonths === 3 ||
          simulation?.totalMonths === 6 ||
          simulation?.totalMonths === 12) &&
          deadlineEdited));
    const obsDateMatch =
      kind === 'agreement'
        ? observacionesText.match(/Acuerdo\s+De\s+Pago[^:]*:\s*(\d{2}-\d{2}-\d{2})\b/i)
        : null;
    const deadlinePrefix = obsDateMatch?.[1]
      ? obsDateMatch[1]
      : useDeadlinePrefix
        ? formatTipificacionDeadlineDate(deadlineText, today)
        : null;

    const paidThroughIso = simulation
      ? (() => {
          const baseDate = billingStatus ? billingStatus.periodStart : today;
          const d = addClampedMonths(baseDate, simulation.totalMonths);
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
            d.getDate(),
          ).padStart(2, '0')}`;
        })()
      : '';

    return {
      kind,
      today,
      contrato: contractNumber.trim(),
      nombreCliente: clientName.trim(),
      telefono: clientPhone.trim(),
      isWhatsApp,
      fechaLimiteIsoOrPrefix: deadlinePrefix ?? '',
      observaciones: observacionesText.trim(),
      asesor: advisorName.trim(),
      cuotaActual: simulation?.currentAmount ?? null,
      cuotaNueva: simulation?.newQuotaUnit ?? null,
      mesesAcuerdo: simulation?.totalMonths ?? null,
      descuentoPercent: simulation?.discountPercent ?? null,
      totalAPagar: simulation?.grandTotal ?? null,
      saldoActual: resolvedSaldoActual,
      vigenciaBaseIso: coveredUntilDate,
      quedaAlDiaIso: paidThroughIso,
      diasMora: billingStatus ? billingStatus.daysInMora : null,
    };
  };

  const loadSchemaAndBuildCells = async (
    ctx: SheetTrackingContext,
    forceRefresh = false,
  ) => {
    if (!sheetsPrefs?.spreadsheetId || !sheetsPrefs?.sheetName) return;
    const token = getSheetsAccessToken();
    if (!token) {
      setSheetsNeedsAuth(true);
      setSheetsAppendNeedsReauth(true);
      setSheetsAppendError('Tu sesión de Google venció. Vuelve a iniciar sesión para leer el formato.');
      return;
    }

    const canReuse =
      !forceRefresh &&
      sheetsSchema &&
      sheetsSchema.spreadsheetId === sheetsPrefs.spreadsheetId &&
      sheetsSchema.sheetName === sheetsPrefs.sheetName;

    if (canReuse && sheetsSchema) {
      setSheetsCells(buildAdaptiveDraftCells(sheetsSchema, ctx));
      return;
    }

    setSheetsLoadingSchema(true);
    setSheetsAppendError(null);
    try {
      const detected = await inspectSheetSchema(
        token,
        sheetsPrefs.spreadsheetId,
        sheetsPrefs.sheetName,
        sheetsPrefs.sheetId,
      );
      setSheetsSchema(detected);
      setSheetsCells(buildAdaptiveDraftCells(detected, ctx));
    } catch (error) {
      if (error instanceof SheetsApiError && error.requiresReauth) {
        clearSheetsAccessToken();
        setSheetsNeedsAuth(true);
        setSheetsAppendNeedsReauth(true);
      }
      setSheetsAppendError(
        error instanceof Error
          ? error.message
          : 'No se pudo leer el formato de la hoja de cálculo.',
      );
    } finally {
      setSheetsLoadingSchema(false);
    }
  };

  const handleOpenSendToSheets = (
    kind: 'agreement' | 'no_agreement',
    observacionesText: string,
  ) => {
    if (!observacionesText.trim()) return;
    const ctx = buildSheetsContextFromCurrentState(kind, observacionesText);
    setSheetsContext(ctx);
    setSheetsAppendError(null);
    setSheetsAppendNeedsReauth(false);

    const token = getSheetsAccessToken();
    const hasConfiguredSheet = Boolean(sheetsPrefs?.spreadsheetId && sheetsPrefs?.sheetName);
    if (!token || sheetsNeedsAuth || !hasConfiguredSheet) {
      setSheetsAuthNotice(
        !token || sheetsNeedsAuth
          ? 'Conecta tu cuenta de Google para detectar el formato de tu hoja y guardar esta fila.'
          : null,
      );
      setSheetsConfigOpen(true);
      return;
    }

    setSheetsAppendOpen(true);
    void loadSchemaAndBuildCells(ctx, false);
  };

  const handleChangeSheetCellValue = (colIndex: number, nextValue: string) => {
    setSheetsCells((prev) =>
      prev.map((c) => (c.colIndex === colIndex ? { ...c, value: nextValue } : c)),
    );
  };

  const handleChangeSheetColumnMapping = (colIndex: number, nextKey: TrackingFieldKey) => {
    if (!sheetsSchema || !sheetsContext) return;
    const overrides = loadSheetColumnOverrides(sheetsSchema.spreadsheetId, sheetsSchema.sheetName);
    overrides[colIndex] = nextKey;
    saveSheetColumnOverrides(sheetsSchema.spreadsheetId, sheetsSchema.sheetName, overrides);

    const updatedSchema: SheetSchema = {
      ...sheetsSchema,
      columns: sheetsSchema.columns.map((col) => {
        if (col.colIndex !== colIndex) return col;
        const isSkipped = nextKey === 'skip' || nextKey === 'linkComprobante';
        return {
          ...col,
          fieldKey: nextKey,
          autoProtected: isSkipped,
          protectedReason:
            nextKey === 'linkComprobante'
              ? 'comprobante'
              : nextKey === 'skip'
                ? 'unmapped'
                : undefined,
        };
      }),
    };
    setSheetsSchema(updatedSchema);
    setSheetsCells(buildAdaptiveDraftCells(updatedSchema, sheetsContext));
  };

  const handleConfirmAppendSheet = async () => {
    if (!sheetsSchema || !sheetsPrefs?.spreadsheetId || !sheetsPrefs?.sheetName) return;
    const token = getSheetsAccessToken();
    if (!token) {
      setSheetsNeedsAuth(true);
      setSheetsAppendNeedsReauth(true);
      setSheetsAppendError('Tu sesión de Google venció. Vuelve a iniciar sesión para guardar.');
      return;
    }

    setSheetsSubmitting(true);
    setSheetsAppendError(null);
    setSheetsAppendNeedsReauth(false);
    try {
      const result = await appendAdaptiveSheetRow(token, sheetsSchema, sheetsCells);
      setSheetsAppendOpen(false);
      setSheetsContext(null);
      setSheetsCells([]);
      showSheetsBanner(
        result.formatCopiedFromRow && result.statusUsed
          ? `Guardado en la fila ${result.rowNumber} de "${sheetsPrefs.sheetName}" (${result.writtenColumnsCount} columnas, formato "${result.statusUsed}").`
          : `Guardado en la fila ${result.rowNumber} de "${sheetsPrefs.sheetName}" (${result.writtenColumnsCount} columnas actualizadas).`,
        result.rowUrl,
      );
    } catch (error) {
      if (error instanceof SheetsApiError && error.requiresReauth) {
        clearSheetsAccessToken();
        setSheetsNeedsAuth(true);
        setSheetsAppendNeedsReauth(true);
      }
      setSheetsAppendError(
        error instanceof Error ? error.message : 'No se pudo guardar la fila en Google Sheets.',
      );
    } finally {
      setSheetsSubmitting(false);
    }
  };

  const renderNoAgreementPanel = () => (
    <div className="pt-3 border-t border-blue-200/70 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold text-[#0F2942]">
            Gestión sin acuerdo / novedad
          </p>
          <p className="text-[10px] text-slate-500">
            Copia directa en 1 clic sin usar voz ni alterar la calculadora
          </p>
        </div>
        {noAgreementFinalText && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopyNoAgreementValue(noAgreementFinalText)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                copiedNoAgreement
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-[#163A5F] border-[#163A5F] text-white hover:bg-[#0F2942]'
              }`}
            >
              {copiedNoAgreement ? (
                <Check className="w-3 h-3" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copiedNoAgreement ? 'Copiada' : 'Copiar novedad'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenSendToSheets('no_agreement', noAgreementFinalText)}
              className="px-2.5 py-1 rounded-md border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-[11px] font-semibold text-emerald-800 inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Send className="w-3 h-3" aria-hidden="true" />
              <span>Aceptar y pasar a Sheets</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedNoAgreementId(null);
                setSelectedDialSubstatus(null);
                setCopiedNoAgreement(false);
              }}
              className="px-2 py-1 rounded-md border border-slate-300 bg-white text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Limpiar
            </button>
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {NO_AGREEMENT_TEMPLATES.map((tpl) => {
          const active = selectedNoAgreementId === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              aria-pressed={active}
              title={tpl.text}
              onClick={() => handleSelectNoAgreementTemplate(tpl.id)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#163A5F] border-[#163A5F] text-white'
                  : 'bg-white border-blue-200 text-[#163A5F] hover:bg-blue-50'
              }`}
            >
              {tpl.shortLabel}
            </button>
          );
        })}
      </div>
      <div className="space-y-1">
        <p className="text-[10px] font-semibold text-slate-600">
          Subestado de marcación (combina o copia directo)
        </p>
        <div className="flex flex-wrap gap-1.5">
          {DIAL_SUBSTATUS_OPTIONS.map((sub) => {
            const active = selectedDialSubstatus === sub;
            return (
              <button
                key={sub}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectDialSubstatus(sub)}
                className={`px-2 py-0.5 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-800 border-slate-800 text-white'
                    : 'bg-white/90 border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {sub}
              </button>
            );
          })}
        </div>
      </div>
      {noAgreementFinalText && (
        <p className="font-mono text-xs text-slate-800 bg-white/85 border border-blue-200 rounded-lg px-3 py-2 break-words">
          {noAgreementFinalText}
        </p>
      )}
    </div>
  );

  const handleToggleLatestAmountScale = () => {
    const candidateTurn = callTurns.find((t) => {
      const m = t.parsed.inferenceMeta;
      return (
        t.status !== 'ignored' &&
        !m?.isSuspectedBalanceOnly &&
        m?.rawAmountCandidate !== null &&
        m?.rawAmountCandidate !== undefined &&
        m.rawAmountCandidate >= 1 &&
        m.rawAmountCandidate < 1000
      );
    });
    if (!candidateTurn) return;
    const nextMode =
      candidateTurn.parsed.inferenceMeta?.amountScaleMode === 'thousand'
        ? 'literal'
        : 'thousand';
    handleAdjustTurnAmountScale(candidateTurn.id, nextMode);
  };

  shortcutHandlersRef.current = {
    clear: handleClear,
    copyTipi: () => {
      void handleCopyTipificacion();
    },
    toggleScale: handleToggleLatestAmountScale,
  };

  const missingToClose: string[] = [];
  if (!simulation || !(simulation.currentAmount > 0)) missingToClose.push('ANTES');
  if (!simulation || !(simulation.newQuotaUnit > 0)) missingToClose.push('DESPUÉS');
  if (!simulation || !(simulation.grandTotal > 0)) missingToClose.push('Total a pagar');
  if (!paidThroughDateText) missingToClose.push('Fecha de cierre');
  const isReadyToClose = missingToClose.length === 0;

  const quickTestPhrases = [
    {
      label: 'Mora + ×1.000',
      text: 'cuota de 38 y le cubre hasta el 15 de octubre',
    },
    {
      label: '0% por defecto',
      text: 'la cuota es de 36.000 y le cubre hasta el 10 de octubre',
    },
    {
      label: 'Canal de pago',
      text: 'va a pagar por la chancera',
    },
    {
      label: 'Cambio de cliente',
      text: 'el valor de su cuota es de 22.000',
    },
    {
      label: 'Cierre (eco)',
      text: 'quedaría al día hasta el 15 de enero de 2027',
    },
  ];

  const handleDownloadPortable = () => {
    const html = buildPortableHtmlDocument({
      sheetsSpreadsheetId: sheetsPrefs?.spreadsheetId,
      sheetsSpreadsheetTitle: sheetsPrefs?.spreadsheetTitle,
      sheetsSheetName: sheetsPrefs?.sheetName,
      appOnlineUrl: /^https?:\/\//i.test(window.location.origin)
        ? window.location.origin
        : undefined,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'simulador-cobranza.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    showSheetsBanner(
      'HTML actualizado descargado con contrato, datos del cliente, novedades, Chancera y herramienta para Google Sheets.',
    );
  };

  const showPositiveError = parsedQuota.status === 'non_positive';
  const showInvalidError = parsedQuota.status === 'invalid';
  const hasQuotaError = showPositiveError || showInvalidError;

  const isMoraTermination = daysInMora > 90;
  const isMoraNormalization = daysInMora > 10 && daysInMora <= 90;
  const showAdjustmentReminder =
    simulation !== null || discountPercent > 0 || totalMonths !== 1;

  const leftBrackets = MMASIVOS_BRACKETS.slice(0, 3);
  const rightBrackets = MMASIVOS_BRACKETS.slice(3, 6);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Encabezado azul marino sobrio con logotipo de la app */}
      <header className="bg-[#0F2942] text-white border-b border-[#1A3B5C]">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3.5">
            <img
              src="/app-logo.jpg"
              alt="Simulador de Cobranza"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
            />
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              Simulador de Cobranza
            </h1>
            <nav
              aria-label="Vistas del simulador"
              className="inline-flex rounded-lg bg-[#0B1F33] border border-blue-300/20 p-0.5"
            >
              <button
                type="button"
                onClick={() => setActiveTab('simulator')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'simulator'
                    ? 'bg-white text-[#0F2942]'
                    : 'text-blue-100 hover:text-white'
                }`}
              >
                Simulador
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('offer_whatsapp');
                  if (totalMonths === 3) {
                    setDiscountPercent(discount3Cuotas ?? 10);
                  } else if (totalMonths === 6) {
                    setDiscountPercent(discount6Cuotas ?? 10);
                  } else if (totalMonths === 12) {
                    setDiscountPercent(discount12Cuotas ?? 10);
                  } else if (totalMonths === 4 || totalMonths === 5) {
                    setDiscountPercent(10);
                  }
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'offer_whatsapp'
                    ? 'bg-white text-[#0F2942]'
                    : 'text-blue-100 hover:text-white'
                }`}
              >
                Mensaje 3, 6 y 12 cuotas
              </button>
            </nav>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden lg:inline text-xs text-blue-100/80 whitespace-nowrap">
              Hoy: {formatShortDateEs(today)} · Alt+N para limpiar
            </span>
            <button
              type="button"
              onClick={() => {
                setSheetsAuthNotice(null);
                setSheetsMetaError(null);
                setSheetsConfigOpen(true);
              }}
              title="Conectar y configurar tu hoja de Google Sheets"
              className="px-3 py-2 rounded-lg bg-[#0B1F33] hover:bg-[#153554] border border-blue-300/30 text-xs sm:text-sm font-semibold text-blue-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 cursor-pointer"
            >
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-full shrink-0 ${
                  !sheetsNeedsAuth && sheetsPrefs?.spreadsheetId && sheetsPrefs?.sheetName
                    ? 'bg-emerald-400'
                    : !sheetsNeedsAuth
                      ? 'bg-amber-400'
                      : 'bg-slate-400'
                }`}
              />
              <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Google Sheets</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPortable}
              title="Descarga un archivo HTML único para abrir sin internet en cualquier computador (Linux, Windows o Mac)"
              className="px-3.5 py-2 rounded-lg bg-[#0B1F33] hover:bg-[#153554] border border-blue-300/30 text-xs sm:text-sm font-semibold text-blue-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Descargar HTML</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="px-4 py-2 rounded-lg bg-[#1C4670] hover:bg-[#245687] active:bg-[#16385A] border border-blue-300/25 text-xs sm:text-sm font-semibold text-white transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Limpiar / Nuevo cliente</span>
            </button>
          </div>
        </div>
      </header>

      {/* Barra KPI fija superior + Modo Llamada compacto con acordeón de transcripción/JSON */}
      <section
        aria-label="Modo llamada y resumen KPI fijo"
        className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 space-y-2">
          {/* Fila 1: Controles principales + indicador de cierre */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {!callActive ? (
                <button
                  type="button"
                  onClick={handleStartCall}
                  className="h-9 px-3 rounded-lg border border-emerald-700 bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Iniciar llamada</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleHangUpCall}
                    className="h-9 px-3 rounded-lg border border-red-700 bg-red-600 hover:bg-red-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <PhoneOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Colgar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-pressed={callMuted}
                    className={`h-9 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                      callMuted
                        ? 'bg-amber-100 border-amber-400 text-amber-900 hover:bg-amber-200'
                        : 'bg-[#163A5F] border-[#163A5F] text-white hover:bg-[#1E4A75]'
                    }`}
                  >
                    {callMuted ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Activar mic</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Silenciar</span>
                      </>
                    )}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleClear}
                title="Reiniciar datos y transcripción para un nuevo cliente sin colgar el micrófono (Alt+N)"
                className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Nuevo cliente / Limpiar</span>
              </button>

              <button
                type="button"
                onClick={handleCopyTipificacion}
                disabled={!tipificacionText}
                title="Copiar tipificación exacta para el sistema (Alt+C)"
                className="h-9 px-2.5 rounded-lg border border-[#163A5F]/30 bg-[#EFF6FF] hover:bg-blue-100 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-[#163A5F] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copied ? 'Copiada' : 'Copiar tipificación'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyOfferMessage}
                disabled={!activeOfferMessageText}
                title="Copiar mensaje de WhatsApp con los valores calculados"
                className="h-9 px-2.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-emerald-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                {copiedOffer ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedOffer ? 'WA copiado' : 'Copiar WhatsApp'}</span>
              </button>

              {callActive && (
                <div
                  aria-label="Nivel de voz RMS en tiempo real"
                  className="h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 inline-flex items-center gap-2 shrink-0"
                >
                  <span
                    id="call-status-label"
                    className={`text-[11px] font-semibold whitespace-nowrap ${
                      callMuted || speechEngineStatus === 'reconnecting'
                        ? 'text-amber-700'
                        : speechEngineStatus === 'blocked'
                          ? 'text-red-700'
                          : 'text-emerald-700'
                    }`}
                  >
                    {callMuted
                      ? 'Silenciado'
                      : speechEngineStatus === 'blocked'
                        ? 'Mic bloqueado'
                        : speechEngineStatus === 'reconnecting'
                          ? 'Reconectando...'
                          : 'Escuchando'}
                  </span>
                  <div className="w-12 h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-75 ${
                        rmsLevel > 65
                          ? 'bg-emerald-600'
                          : rmsLevel > 20
                            ? 'bg-[#163A5F]'
                            : 'bg-slate-400'
                      }`}
                      style={{ width: `${!callMuted ? Math.max(4, rmsLevel) : 0}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] font-semibold text-slate-500 tabular-nums w-7 text-right">
                    {!callMuted ? `${rmsLevel}%` : '0%'}
                  </span>
                </div>
              )}
            </div>

            <div
              id="kpi-ready-badge"
              title={
                isReadyToClose
                  ? 'Todos los datos de cierre están calculados (Alt+C copia tipificación)'
                  : `Falta: ${missingToClose.join(', ')}`
              }
              className={`h-9 px-2.5 rounded-lg border inline-flex items-center gap-1.5 shrink-0 text-[11px] font-semibold whitespace-nowrap ${
                isReadyToClose
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-amber-200 bg-amber-50/80 text-amber-800'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isReadyToClose ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
                aria-hidden="true"
              />
              <span>{isReadyToClose ? 'Listo para cerrar' : 'Faltan datos'}</span>
            </div>
          </div>

          {/* Fila 2: Barra KPI fija a todo lo ancho */}
          <div
            id="kpi-sticky-bar"
            aria-label="Resumen KPI en vivo"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2"
          >
            <div className="rounded-lg border border-slate-200 bg-slate-50/90 px-3 py-1.5 min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500 truncate">
                Cuota (ANTES → DESPUÉS)
              </span>
              <span
                id="kpi-quota-value"
                className="block font-mono text-xs sm:text-sm font-bold text-[#0F2942] tabular-nums truncate"
              >
                {simulation
                  ? `${formatCompactPesos(simulation.currentAmount)} → ${formatCompactPesos(simulation.newQuotaUnit)}`
                  : '$ —'}
              </span>
            </div>

            <div className="rounded-lg border border-blue-200 bg-[#EFF6FF] px-3 py-1.5 min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#1E3A5F] truncate">
                Total a pagar
              </span>
              <span
                id="kpi-grand-total"
                className="block font-mono text-xs sm:text-sm font-bold text-[#0F2942] tabular-nums truncate"
              >
                {simulation ? formatCompactPesos(simulation.grandTotal) : '$ —'}
                {simulation && (
                  <span className="ml-1 font-sans text-[10px] font-semibold text-[#163A5F]">
                    ({simulation.totalMonths}m
                    {simulation.discountPercent > 0 ? ` -${simulation.discountPercent}%` : ''})
                  </span>
                )}
              </span>
            </div>

            <div className="rounded-lg border border-emerald-200 bg-emerald-50/75 px-3 py-1.5 min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-emerald-800 truncate">
                Queda al día hasta
              </span>
              <span
                id="kpi-paid-through"
                className="block font-mono text-xs sm:text-sm font-bold text-emerald-950 tabular-nums truncate"
              >
                {paidThroughDateText ?? '—'}
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/90 px-3 py-1.5 min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500 truncate">
                Vigencia base
              </span>
              <span
                id="kpi-vigency-base"
                className="block font-mono text-xs sm:text-sm font-bold text-slate-900 tabular-nums truncate"
              >
                {coveredUntilDate || 'Sin fecha'}
              </span>
            </div>
          </div>

          {/* Fila 2: Última línea activa + chips SOLO si hay ambigüedad real + pegado rápido + acordeón */}
          {(() => {
            const visibleTurns = callTurns.filter((t) => t.status !== 'ignored');
            const latestTurn = visibleTurns[0] ?? null;
            const latestHasRealAmbiguity = Boolean(
              latestTurn &&
                latestTurn.parsed.needsConfirmation &&
                latestTurn.status === 'pending',
            );
            return (
              <>
                <div className="flex flex-col lg:flex-row lg:items-center gap-2">
                  <div className="flex-1 min-w-0 flex flex-wrap items-center gap-2">
                    {liveSpeechText ? (
                      <p className="text-xs text-[#163A5F] font-medium bg-[#EFF6FF] border border-blue-200 rounded-lg px-2.5 py-1 truncate max-w-full">
                        Escuchando: “{liveSpeechText}”
                      </p>
                    ) : latestTurn ? (
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full text-xs">
                        <span className="font-mono text-[11px] text-slate-500 shrink-0">
                          {latestTurn.createdAtLabel}
                        </span>
                        <span className="text-slate-700 italic truncate max-w-md">
                          “{latestTurn.parsed.transcript}”
                        </span>
                        {latestTurn.appliedFieldsSummary && (
                          <span className="px-2 py-0.5 rounded border border-blue-200 bg-[#EFF6FF] text-[11px] font-semibold text-[#163A5F] whitespace-nowrap">
                            {latestTurn.appliedFieldsSummary}
                          </span>
                        )}
                      </div>
                    ) : lastRawHeardText ? (
                      <p className="text-xs text-slate-700 bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1 truncate max-w-full">
                        Oído: “{lastRawHeardText}” — di un valor (ej. “38 mil hasta el 10 de octubre”)
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 truncate">
                        Escucha continua en español lista; solo verás alertas si existe ambigüedad real.
                      </p>
                    )}

                    {latestHasRealAmbiguity && latestTurn && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {latestTurn.parsed.inferenceMeta?.isSuspectedBalanceOnly &&
                          latestTurn.parsed.inferenceMeta.suspectedBalanceAmount !== null && (
                            <button
                              type="button"
                              onClick={() =>
                                handleConfirmSuspectedBalanceAsQuota(latestTurn.id)
                              }
                              className="px-2 py-0.5 rounded border border-amber-400 bg-amber-50 hover:bg-amber-100 text-[11px] font-semibold text-amber-950 cursor-pointer"
                            >
                              Usar como cuota (
                              {formatCompactPesos(
                                latestTurn.parsed.inferenceMeta.suspectedBalanceAmount,
                              )}
                              )
                            </button>
                          )}
                        {latestTurn.parsed.ambiguousFields.includes('currentAmount') &&
                          latestTurn.parsed.inferenceMeta?.rawAmountCandidate !== null &&
                          latestTurn.parsed.inferenceMeta?.rawAmountCandidate !== undefined &&
                          latestTurn.parsed.inferenceMeta.rawAmountCandidate >= 1 &&
                          latestTurn.parsed.inferenceMeta.rawAmountCandidate < 1000 &&
                          !latestTurn.parsed.inferenceMeta.isSuspectedBalanceOnly && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleAdjustTurnAmountScale(latestTurn.id, 'thousand')
                                }
                                className={`px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer ${
                                  latestTurn.parsed.inferenceMeta.amountScaleMode === 'thousand'
                                    ? 'bg-[#163A5F] border-[#163A5F] text-white'
                                    : 'bg-white border-amber-400 text-amber-950 hover:bg-amber-50'
                                }`}
                              >
                                ×1.000 (
                                {formatCompactPesos(
                                  latestTurn.parsed.inferenceMeta.rawAmountCandidate * 1000,
                                )}
                                )
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleAdjustTurnAmountScale(latestTurn.id, 'literal')
                                }
                                className={`px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer ${
                                  latestTurn.parsed.inferenceMeta.amountScaleMode === 'literal'
                                    ? 'bg-[#163A5F] border-[#163A5F] text-white'
                                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                Literal (
                                {formatCompactPesos(
                                  latestTurn.parsed.inferenceMeta.rawAmountCandidate,
                                )}
                                )
                              </button>
                            </>
                          )}
                        {latestTurn.parsed.inferenceMeta?.canOfferSwapMonthsOrDiscount &&
                          latestTurn.parsed.inferenceMeta.ambiguousOfferValue !== null && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleConfirmOrSwapOfferTurn(latestTurn.id, 'as_months')
                                }
                                className="px-2 py-0.5 rounded border border-amber-400 bg-amber-50 hover:bg-amber-100 text-[11px] font-semibold text-amber-950 cursor-pointer"
                              >
                                Usar como {latestTurn.parsed.inferenceMeta.ambiguousOfferValue}{' '}
                                {latestTurn.parsed.inferenceMeta.ambiguousOfferValue === 1
                                  ? 'mes'
                                  : 'meses'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleConfirmOrSwapOfferTurn(latestTurn.id, 'as_discount')
                                }
                                className="px-2 py-0.5 rounded border border-amber-400 bg-amber-50 hover:bg-amber-100 text-[11px] font-semibold text-amber-950 cursor-pointer"
                              >
                                Usar como {latestTurn.parsed.inferenceMeta.ambiguousOfferValue}%
                                dto.
                              </button>
                            </>
                          )}
                        {latestTurn.parsed.inferenceMeta?.isNonPresetDiscount &&
                          latestTurn.parsed.extracted.discountPercent !== null && (
                            <button
                              type="button"
                              onClick={() =>
                                handleConfirmOrSwapOfferTurn(latestTurn.id, 'confirm')
                              }
                              className="px-2 py-0.5 rounded border border-emerald-400 bg-emerald-50 hover:bg-emerald-100 text-[11px] font-semibold text-emerald-900 cursor-pointer"
                            >
                              Confirmar {latestTurn.parsed.extracted.discountPercent}% dto.
                            </button>
                          )}
                        {latestTurn.parsed.ambiguousFields.includes('coveredUntilIso') &&
                          latestTurn.parsed.extracted.coveredUntilIso !== null && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleAdjustTurnDateYear(latestTurn.id, 2026)}
                                className="px-2 py-0.5 rounded border border-amber-400 bg-amber-50 hover:bg-amber-100 text-[11px] font-mono font-semibold text-amber-950 cursor-pointer"
                              >
                                Año 2026
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAdjustTurnDateYear(latestTurn.id, 2027)}
                                className="px-2 py-0.5 rounded border border-amber-400 bg-amber-50 hover:bg-amber-100 text-[11px] font-mono font-semibold text-amber-950 cursor-pointer"
                              >
                                Año 2027
                              </button>
                            </>
                          )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      id="voice-fallback-input"
                      type="text"
                      autoComplete="off"
                      placeholder="Pegado rápido: ej. cuota 38 mil hasta el 10 de octubre"
                      value={voiceTranscript}
                      onChange={(e) => setVoiceTranscript(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitPendingSpeechTurn(true);
                        }
                      }}
                      className="w-56 sm:w-72 h-8 px-2.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-900 bg-white placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25 focus:border-[#163A5F]"
                    />
                    <button
                      type="button"
                      onClick={() => commitPendingSpeechTurn(true)}
                      className="h-8 px-2.5 rounded-lg border border-[#163A5F]/30 bg-[#EFF6FF] hover:bg-blue-100 text-xs font-semibold text-[#163A5F] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Capturar
                    </button>
                  </div>
                </div>

                {voiceError && (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-3 py-1.5"
                  >
                    {voiceError}
                  </p>
                )}

                {/* Acordeón cerrado por defecto con transcripción, JSON crudo, buffer y audio local */}
                <details className="border-t border-slate-100 pt-1">
                  <summary className="cursor-pointer text-xs font-semibold text-[#163A5F] hover:text-[#0F2942] select-none inline-flex items-center gap-2 py-0.5">
                    <span>Ver transcripción / JSON ({visibleTurns.length})</span>
                    {(callTranscriptBuffer.length > 0 || archivedTranscriptBuffer.length > 0) && (
                      <span className="font-mono text-[11px] font-normal text-slate-500">
                        · Ventana ({callTranscriptBuffer.length})
                        {archivedTranscriptBuffer.length > 0
                          ? ` + Archivo (${archivedTranscriptBuffer.length})`
                          : ''}
                      </span>
                    )}
                  </summary>

                  <div className="pt-2.5 space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                      <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={autoApplyInCall}
                          onChange={(e) => setAutoApplyInCall(e.target.checked)}
                          className="w-4 h-4 rounded border-slate-300 text-[#163A5F] focus:ring-[#163A5F]"
                        />
                        <span>
                          Auto-aplicar en llamada (solo si la confianza es alta y sin ambigüedad)
                        </span>
                      </label>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowTestPhrases((v) => !v)}
                          className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer"
                        >
                          {showTestPhrases ? 'Ocultar pruebas' : 'Probar frases'}
                        </button>
                        <label className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                          <span>Audio local</span>
                          <input
                            type="file"
                            accept="audio/*"
                            className="sr-only"
                            onChange={(e) => handleAudioFileUpload(e.target.files?.[0] ?? null)}
                          />
                        </label>
                      </div>
                    </div>

                    {showTestPhrases && (
                      <div className="flex flex-wrap items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2">
                        <span className="text-[11px] font-semibold text-slate-500 mr-1">
                          Casos rápidos (Alt+N limpia · Alt+M ×1.000 · Alt+C copia):
                        </span>
                        {quickTestPhrases.map((tp) => (
                          <button
                            key={tp.label}
                            type="button"
                            onClick={() =>
                              enqueueDetectedTurn(tp.text, 0.95, 'manual', false, false)
                            }
                            title={`Probar: "${tp.text}"`}
                            className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-blue-50 hover:border-[#163A5F]/40 text-[11px] font-semibold text-slate-700 cursor-pointer"
                          >
                            {tp.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {voiceAudioUrl && (
                      <div className="flex flex-wrap items-center gap-3 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                        <span className="text-[11px] font-semibold text-slate-700 truncate max-w-xs">
                          Audio cargado: {voiceAudioName}
                        </span>
                        <audio controls src={voiceAudioUrl} className="h-8 flex-1 min-w-[220px]" />
                      </div>
                    )}

                    {(callTranscriptBuffer.length > 0 || archivedTranscriptBuffer.length > 0) && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-700">
                            Buffer activo de la llamada ({callTranscriptBuffer.length} / 60)
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={handleCopyCallBuffer}
                              className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                            >
                              {copiedCallBuffer ? 'Buffer copiado' : 'Copiar buffer'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCallTranscriptBuffer([]);
                                setArchivedTranscriptBuffer([]);
                                setDroppedArchiveCount(0);
                              }}
                              className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-600 cursor-pointer"
                            >
                              Limpiar buffer
                            </button>
                          </div>
                        </div>
                        <pre className="max-h-24 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] text-slate-700 leading-relaxed">
                          {callTranscriptBuffer.join('\n')}
                        </pre>
                        {archivedTranscriptBuffer.length > 0 && (
                          <details className="border-t border-slate-200 pt-2">
                            <summary className="cursor-pointer text-[11px] font-semibold text-slate-600 hover:text-slate-900 select-none">
                              Historial archivado ({archivedTranscriptBuffer.length}
                              {droppedArchiveCount > 0 ? `, +${droppedArchiveCount} rotados` : ''})
                            </summary>
                            <pre className="mt-1.5 max-h-24 overflow-y-auto whitespace-pre-wrap font-mono text-[10px] text-slate-500 leading-relaxed">
                              {archivedTranscriptBuffer.join('\n')}
                            </pre>
                          </details>
                        )}
                      </div>
                    )}

                    {visibleTurns.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#0F2942]">
                            Turnos detectados ({visibleTurns.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => setCallTurns([])}
                            className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer"
                          >
                            Limpiar cola
                          </button>
                        </div>

                        <div className="space-y-2">
                          {visibleTurns.map((turn) => {
                            const p = turn.parsed;
                            const needsConf = p.needsConfirmation && turn.status === 'pending';
                            return (
                              <div
                                key={turn.id}
                                className={`rounded-xl border p-3.5 space-y-2.5 ${
                                  needsConf
                                    ? 'bg-amber-50/75 border-amber-300'
                                    : 'bg-[#EFF6FF]/75 border-blue-200'
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-[11px] font-semibold text-slate-500">
                                      {turn.createdAtLabel}
                                    </span>
                                    <span className="text-xs font-bold text-[#0F2942]">
                                      {Math.round(p.confidence * 100)}% confianza
                                    </span>
                                    {turn.status === 'auto_applied' && (
                                      <span className="px-2 py-0.5 rounded border border-emerald-300 bg-emerald-50 text-[11px] font-semibold text-emerald-800">
                                        Auto-aplicado
                                      </span>
                                    )}
                                    {turn.status === 'applied' && (
                                      <span className="px-2 py-0.5 rounded border border-emerald-300 bg-emerald-50 text-[11px] font-semibold text-emerald-800">
                                        Aplicado a calculadora
                                      </span>
                                    )}
                                    {turn.status === 'pending' && (
                                      <span
                                        className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                                          p.needsConfirmation
                                            ? 'border-amber-400 bg-amber-100 text-amber-900'
                                            : 'border-blue-300 bg-white text-[#163A5F]'
                                        }`}
                                      >
                                        {turn.partialApplied
                                          ? 'Parcial volcado · confirmar campo dudoso'
                                          : p.needsConfirmation
                                            ? 'Requiere confirmación'
                                            : 'Listo para aplicar'}
                                      </span>
                                    )}
                                    {turn.appliedFieldsSummary && (
                                      <span className="px-2 py-0.5 rounded border border-blue-200 bg-white text-[11px] font-semibold text-[#163A5F]">
                                        {turn.appliedFieldsSummary}
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    {p.simulation && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleApplyTurn(turn.id);
                                          setIncrementModalOpen(true);
                                        }}
                                        className="px-2.5 py-1 rounded-lg border border-[#163A5F]/30 bg-white hover:bg-blue-50 text-[11px] font-semibold text-[#163A5F] cursor-pointer"
                                      >
                                        Debate 2027
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleApplyTurn(turn.id)}
                                      className="px-3 py-1 rounded-lg bg-[#163A5F] hover:bg-[#1E4A75] text-xs font-semibold text-white cursor-pointer"
                                    >
                                      Aplicar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleIgnoreTurn(turn.id)}
                                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                                    >
                                      Ignorar
                                    </button>
                                  </div>
                                </div>

                                <p className="text-xs text-slate-800 italic">“{p.transcript}”</p>

                                {(Boolean(p.inferenceMeta?.suggestedInterpretations.length) ||
                                  p.ambiguousFields.length > 0 ||
                                  (p.ambiguousFields.includes('currentAmount') &&
                                    p.inferenceMeta?.rawAmountCandidate !== null &&
                                    p.inferenceMeta?.rawAmountCandidate !== undefined &&
                                    p.inferenceMeta.rawAmountCandidate >= 1 &&
                                    p.inferenceMeta.rawAmountCandidate < 1000) ||
                                  p.inferenceMeta?.canOfferSwapMonthsOrDiscount ||
                                  p.inferenceMeta?.isNonPresetDiscount ||
                                  (p.ambiguousFields.includes('coveredUntilIso') &&
                                    p.extracted.coveredUntilIso !== null)) && (
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                    {p.inferenceMeta?.suggestedInterpretations.map((sug, sIdx) => (
                                      <span
                                        key={sIdx}
                                        className="px-2 py-0.5 rounded bg-white border border-blue-200 font-semibold text-[#163A5F]"
                                      >
                                        {sug}
                                      </span>
                                    ))}
                                    {p.ambiguousFields.length > 0 && (
                                      <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 font-semibold text-amber-950">
                                        Por confirmar: {p.ambiguousFields.join(', ')}
                                      </span>
                                    )}
                                    {p.inferenceMeta?.isSuspectedBalanceOnly &&
                                      p.inferenceMeta.suspectedBalanceAmount !== null && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleConfirmSuspectedBalanceAsQuota(turn.id)
                                          }
                                          className="px-2 py-0.5 rounded border border-amber-400 bg-white hover:bg-amber-100 text-[11px] font-semibold text-amber-950 cursor-pointer"
                                        >
                                          Usar como cuota mensual (
                                          {formatCompactPesos(
                                            p.inferenceMeta.suspectedBalanceAmount,
                                          )}
                                          )
                                        </button>
                                      )}
                                    {p.inferenceMeta?.rawAmountCandidate !== null &&
                                      p.inferenceMeta?.rawAmountCandidate !== undefined &&
                                      p.inferenceMeta.rawAmountCandidate >= 1 &&
                                      p.inferenceMeta.rawAmountCandidate < 1000 &&
                                      !p.inferenceMeta.isSuspectedBalanceOnly && (
                                        <span className="inline-flex items-center gap-1 ml-1">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleAdjustTurnAmountScale(turn.id, 'thousand')
                                            }
                                            className={`px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer ${
                                              p.inferenceMeta.amountScaleMode === 'thousand'
                                                ? 'bg-[#163A5F] border-[#163A5F] text-white'
                                                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                                            }`}
                                          >
                                            ×1.000 (
                                            {formatCompactPesos(
                                              p.inferenceMeta.rawAmountCandidate * 1000,
                                            )}
                                            )
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleAdjustTurnAmountScale(turn.id, 'literal')
                                            }
                                            className={`px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer ${
                                              p.inferenceMeta.amountScaleMode === 'literal'
                                                ? 'bg-[#163A5F] border-[#163A5F] text-white'
                                                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                                            }`}
                                          >
                                            Valor literal (
                                            {formatCompactPesos(
                                              p.inferenceMeta.rawAmountCandidate,
                                            )}
                                            )
                                          </button>
                                        </span>
                                      )}
                                    {p.inferenceMeta?.canOfferSwapMonthsOrDiscount &&
                                      p.inferenceMeta.ambiguousOfferValue !== null && (
                                        <span className="inline-flex items-center gap-1 ml-1">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleConfirmOrSwapOfferTurn(turn.id, 'as_months')
                                            }
                                            className={`px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer ${
                                              p.extracted.totalMonths ===
                                                p.inferenceMeta.ambiguousOfferValue &&
                                              p.extracted.discountPercent !==
                                                p.inferenceMeta.ambiguousOfferValue
                                                ? 'bg-[#163A5F] border-[#163A5F] text-white'
                                                : 'bg-white border-amber-400 text-amber-950 hover:bg-amber-100'
                                            }`}
                                          >
                                            Usar como {p.inferenceMeta.ambiguousOfferValue}{' '}
                                            {p.inferenceMeta.ambiguousOfferValue === 1
                                              ? 'mes'
                                              : 'meses'}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleConfirmOrSwapOfferTurn(turn.id, 'as_discount')
                                            }
                                            className={`px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer ${
                                              p.extracted.discountPercent ===
                                              p.inferenceMeta.ambiguousOfferValue
                                                ? 'bg-[#163A5F] border-[#163A5F] text-white'
                                                : 'bg-white border-amber-400 text-amber-950 hover:bg-amber-100'
                                            }`}
                                          >
                                            Usar como {p.inferenceMeta.ambiguousOfferValue}% dto.
                                          </button>
                                        </span>
                                      )}
                                    {p.inferenceMeta?.isNonPresetDiscount &&
                                      p.extracted.discountPercent !== null && (
                                        <span className="inline-flex items-center gap-1 ml-1">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleConfirmOrSwapOfferTurn(turn.id, 'confirm')
                                            }
                                            className="px-2 py-0.5 rounded border border-emerald-400 bg-emerald-50 hover:bg-emerald-100 text-[11px] font-semibold text-emerald-900 cursor-pointer"
                                          >
                                            Confirmar {p.extracted.discountPercent}% dto.
                                          </button>
                                          {DISCOUNT_PERCENT_OPTIONS.filter((opt) => opt > 0)
                                            .sort(
                                              (a, b) =>
                                                Math.abs(
                                                  a - (p.extracted.discountPercent ?? 0),
                                                ) -
                                                Math.abs(
                                                  b - (p.extracted.discountPercent ?? 0),
                                                ),
                                            )
                                            .slice(0, 2)
                                            .map((nearPct) => (
                                              <button
                                                key={nearPct}
                                                type="button"
                                                onClick={() =>
                                                  handleConfirmOrSwapOfferTurn(
                                                    turn.id,
                                                    'snap_preset',
                                                    nearPct,
                                                  )
                                                }
                                                className="px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-mono font-semibold text-slate-700 cursor-pointer"
                                              >
                                                Ajustar -{nearPct}%
                                              </button>
                                            ))}
                                        </span>
                                      )}
                                    {p.ambiguousFields.includes('coveredUntilIso') &&
                                      p.extracted.coveredUntilIso !== null && (
                                        <span className="inline-flex items-center gap-1 ml-1">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleAdjustTurnDateYear(turn.id, 2026)
                                            }
                                            className={`px-2 py-0.5 rounded border text-[11px] font-mono font-semibold cursor-pointer ${
                                              p.extracted.coveredUntilIso.startsWith('2026-')
                                                ? 'bg-[#163A5F] border-[#163A5F] text-white'
                                                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                                            }`}
                                          >
                                            Año 2026
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleAdjustTurnDateYear(turn.id, 2027)
                                            }
                                            className={`px-2 py-0.5 rounded border text-[11px] font-mono font-semibold cursor-pointer ${
                                              p.extracted.coveredUntilIso.startsWith('2027-')
                                                ? 'bg-[#163A5F] border-[#163A5F] text-white'
                                                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                                            }`}
                                          >
                                            Año 2027
                                          </button>
                                        </span>
                                      )}
                                  </div>
                                )}

                                {p.warnings.length > 0 && (
                                  <ul className="text-[11px] text-amber-950 list-disc pl-4 space-y-0.5">
                                    {p.warnings.map((w, idx) => (
                                      <li key={idx}>{w}</li>
                                    ))}
                                  </ul>
                                )}

                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
                                  <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-2.5 text-xs space-y-1.5">
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                                      <div>
                                        <span className="block font-sans text-[10px] text-slate-500">
                                          ANTES → DESPUÉS
                                        </span>
                                        <span className="font-bold text-[#0F2942]">
                                          {p.simulation
                                            ? `${formatCompactPesos(p.simulation.currentAmount)} → ${formatCompactPesos(p.simulation.newQuotaUnit)}`
                                            : p.extracted.currentAmount !== null
                                              ? formatCompactPesos(p.extracted.currentAmount)
                                              : 'Sin cuota'}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="block font-sans text-[10px] text-slate-500">
                                          Incremento
                                        </span>
                                        <span className="font-bold text-slate-900">
                                          {p.simulation
                                            ? `${formatCompactPesos(p.simulation.rangeIncrementUnit)} (${p.simulation.bracket.percentageLabel})`
                                            : '—'}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="block font-sans text-[10px] text-slate-500">
                                          Vigencia
                                        </span>
                                        <span className="font-bold text-slate-900">
                                          {p.extracted.coveredUntilIso ?? 'Sin fecha'}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="block font-sans text-[10px] text-slate-500">
                                          Meses / Dto.
                                        </span>
                                        <span className="font-bold text-slate-900">
                                          {p.extracted.totalMonths ?? '—'} m ·{' '}
                                          {p.extracted.discountPercent !== null
                                            ? `${p.extracted.discountPercent}%`
                                            : '—'}
                                        </span>
                                      </div>
                                    </div>
                                    {p.incrementDefense && (
                                      <p className="text-[11px] font-semibold text-[#0F2942] pt-1 border-t border-slate-100">
                                        {p.incrementDefense.alertaCarteraText}
                                      </p>
                                    )}
                                  </div>

                                  <pre className="lg:col-span-5 bg-slate-900 text-slate-100 rounded-lg p-2 text-[10px] font-mono overflow-x-auto leading-snug">
                                    {JSON.stringify(
                                      {
                                        extracted: p.extracted,
                                        ambiguousFields: p.ambiguousFields,
                                        confidence: p.confidence,
                                        needsConfirmation: p.needsConfirmation,
                                      },
                                      null,
                                      2,
                                    )}
                                  </pre>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {visibleTurns.length === 0 && callTranscriptBuffer.length === 0 && (
                      <p className="text-xs text-slate-500">
                        Aún no hay turnos ni transcripciones registradas en esta llamada.
                      </p>
                    )}
                  </div>
                </details>
              </>
            );
          })()}
        </div>
      </section>

      {activeTab === 'offer_whatsapp' ? (
        <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-6 py-6 sm:py-7">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Columna izquierda: Datos desde calculadora + descuentos 3, 6 y 12 cuotas */}
            <section
              aria-label="Configuración de oferta 3, 6 y 12 cuotas"
              className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="offer-quota"
                    className="block text-xs font-bold text-slate-900 mb-1.5"
                  >
                    Valor actual de la cuota ($)
                  </label>
                  <div className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-base font-semibold text-slate-400"
                    >
                      $
                    </span>
                    <input
                      id="offer-quota"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="Ej. 47.200"
                      value={rawQuota}
                      onChange={(e) => setRawQuota(e.target.value)}
                      onFocus={(e) => e.currentTarget.select()}
                      onKeyDown={handleKeyDown}
                      className="w-full h-10 pl-7 pr-3 rounded-lg border border-slate-300 font-mono text-sm font-semibold tabular-nums text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25 focus:border-[#163A5F]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="offer-vigency"
                    className="block text-xs font-bold text-slate-900 mb-1.5"
                  >
                    Día de vigencia (opcional)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="offer-vigency"
                      type="date"
                      value={coveredUntilDate}
                      onChange={(e) => handleVigencyDateChange(e.target.value)}
                      className="flex-1 h-10 px-2.5 rounded-lg border border-slate-300 font-mono text-xs font-semibold tabular-nums text-slate-900 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25 focus:border-[#163A5F]"
                    />
                    {coveredUntilDate && (
                      <button
                        type="button"
                        onClick={() => handleVigencyDateChange('')}
                        className="h-10 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
                      >
                        Al día
                      </button>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] tabular-nums">
                    <span className="text-slate-500">
                      {billingStatus
                        ? billingStatus.isCoveredInFuture
                          ? `Vigente hasta ${formatShortDateEs(billingStatus.periodStart)}`
                          : `${billingStatus.overdueMonths} ${
                              billingStatus.overdueMonths === 1
                                ? 'mes adeudado'
                                : 'meses adeudados'
                            }`
                        : 'Ingresa fecha para calcular atraso'}
                    </span>
                    <span
                      className={`font-mono font-bold whitespace-nowrap ${
                        daysInMora > 90
                          ? 'text-red-700'
                          : daysInMora > 10
                            ? 'text-amber-700'
                            : 'text-[#163A5F]'
                      }`}
                    >
                      Días de atraso: {daysInMora}
                    </span>
                  </div>
                </div>
              </div>

              {/* Saldo actual */}
              <div className="pt-4 border-t border-slate-200">
                <div className="flex items-baseline justify-between gap-4 mb-1.5">
                  <label
                    htmlFor="offer-saldo"
                    className="text-sm font-bold text-slate-900"
                  >
                    Saldo actual
                  </label>
                  <span className="font-mono text-xs font-semibold text-[#163A5F] tabular-nums">
                    {resolvedSaldoActual !== null
                      ? `En mensaje: ${formatCompactPesos(resolvedSaldoActual)}`
                      : 'Sin saldo'}
                  </span>
                </div>
                <input
                  id="offer-saldo"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={
                    calcSaldoActual !== null
                      ? `Automático calculadora: ${formatCompactPesos(calcSaldoActual)}`
                      : 'Ej. 47.200'
                  }
                  value={manualSaldoInput}
                  onChange={(e) => setManualSaldoInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm font-semibold tabular-nums text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25 focus:border-[#163A5F]"
                />
              </div>

              {/* 3 cuotas con descuento */}
              <div className="pt-4 border-t border-slate-200 space-y-2">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-sm font-bold text-slate-900">
                    Pago de 3 cuotas con descuento
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#163A5F] tabular-nums">
                    {resolved3Cuotas !== null
                      ? formatCompactPesos(resolved3Cuotas)
                      : 'Omitido'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDiscount3Cuotas(null);
                      setManual3CuotasInput('');
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      discount3Cuotas === null && manual3CuotasInput.trim() === ''
                        ? 'bg-slate-800 border-slate-800 text-white'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Omitir
                  </button>
                  {[10, 15, 20, 30].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        setDiscount3Cuotas(pct);
                        setManual3CuotasInput('');
                        setTotalMonthsInput('3');
                        setDiscountPercent(pct);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold font-mono tabular-nums cursor-pointer ${
                        discount3Cuotas === pct && manual3CuotasInput.trim() === ''
                          ? 'bg-[#163A5F] border-[#163A5F] text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      -{pct}%
                    </button>
                  ))}
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Valor manual 3 cuotas"
                    placeholder="Manual $"
                    value={manual3CuotasInput}
                    onChange={(e) => setManual3CuotasInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="w-28 h-8 px-2.5 rounded-lg border border-slate-300 font-mono text-xs font-semibold tabular-nums text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25"
                  />
                </div>
              </div>

              {/* 6 cuotas con descuento */}
              <div className="pt-4 border-t border-slate-200 space-y-2">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-sm font-bold text-slate-900">
                    Pago de 6 cuotas con descuento
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#163A5F] tabular-nums">
                    {resolved6Cuotas !== null
                      ? formatCompactPesos(resolved6Cuotas)
                      : 'Omitido'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDiscount6Cuotas(null);
                      setManual6CuotasInput('');
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      discount6Cuotas === null && manual6CuotasInput.trim() === ''
                        ? 'bg-slate-800 border-slate-800 text-white'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Omitir
                  </button>
                  {[10, 15, 20, 30].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        setDiscount6Cuotas(pct);
                        setManual6CuotasInput('');
                        setTotalMonthsInput('6');
                        setDiscountPercent(pct);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold font-mono tabular-nums cursor-pointer ${
                        discount6Cuotas === pct && manual6CuotasInput.trim() === ''
                          ? 'bg-[#163A5F] border-[#163A5F] text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      -{pct}%
                    </button>
                  ))}
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Valor manual 6 cuotas"
                    placeholder="Manual $"
                    value={manual6CuotasInput}
                    onChange={(e) => setManual6CuotasInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="w-28 h-8 px-2.5 rounded-lg border border-slate-300 font-mono text-xs font-semibold tabular-nums text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25"
                  />
                </div>
              </div>

              {/* 12 cuotas con descuento */}
              <div className="pt-4 border-t border-slate-200 space-y-2">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-sm font-bold text-slate-900">
                    Pago de 12 cuotas con descuento
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#163A5F] tabular-nums">
                    {resolved12Cuotas !== null
                      ? formatCompactPesos(resolved12Cuotas)
                      : 'Omitido'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDiscount12Cuotas(null);
                      setManual12CuotasInput('');
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      discount12Cuotas === null && manual12CuotasInput.trim() === ''
                        ? 'bg-slate-800 border-slate-800 text-white'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Omitir
                  </button>
                  {[10, 15, 20, 30].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        setDiscount12Cuotas(pct);
                        setManual12CuotasInput('');
                        setTotalMonthsInput('12');
                        setDiscountPercent(pct);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold font-mono tabular-nums cursor-pointer ${
                        discount12Cuotas === pct && manual12CuotasInput.trim() === ''
                          ? 'bg-[#163A5F] border-[#163A5F] text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      -{pct}%
                    </button>
                  ))}
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Valor manual 12 cuotas"
                    placeholder="Manual $"
                    value={manual12CuotasInput}
                    onChange={(e) => setManual12CuotasInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="w-28 h-8 px-2.5 rounded-lg border border-slate-300 font-mono text-xs font-semibold tabular-nums text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25"
                  />
                </div>
              </div>

              {/* Nombre del cliente, asesor, fecha límite y celular */}
              <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="offer-client-name"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Nombre del cliente
                  </label>
                  <input
                    id="offer-client-name"
                    type="text"
                    autoComplete="off"
                    placeholder="Ej. Carlos"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25"
                  />
                </div>
                <div>
                  <label
                    htmlFor="offer-advisor"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Asesor
                  </label>
                  <input
                    id="offer-advisor"
                    type="text"
                    placeholder="Tu nombre (se guarda en este equipo)"
                    value={advisorName}
                    onChange={(e) => {
                      const next = e.target.value;
                      setAdvisorName(next);
                      try {
                        window.localStorage.setItem('jardines_renacer_advisor_name_v1', next);
                      } catch {
                        // Ignore storage restrictions.
                      }
                    }}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25"
                  />
                </div>
                <div>
                  <label
                    htmlFor="offer-deadline"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Vigente hasta
                  </label>
                  <input
                    id="offer-deadline"
                    type="text"
                    value={deadlineText}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDeadlineText(next);
                      setDeadlineEdited(true);
                      try {
                        window.localStorage.setItem('jardines_renacer_deadline_text_v1', next);
                      } catch {
                        // Ignore storage restrictions.
                      }
                    }}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25"
                  />
                </div>
                <div>
                  <label
                    htmlFor="offer-phone"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Celular WhatsApp
                  </label>
                  <input
                    id="offer-phone"
                    type="tel"
                    inputMode="tel"
                    placeholder="Ej. 300 123 4567"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-mono text-xs font-semibold tabular-nums text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25"
                  />
                  {clientPhone.trim() !== '' && !normalizedWaPhone && (
                    <p className="mt-1 text-[11px] font-medium text-amber-700">
                      Ingresa al menos 10 dígitos (ej. 3001234567).
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="offer-contract"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Número de contrato
                  </label>
                  <input
                    id="offer-contract"
                    type="text"
                    autoComplete="off"
                    placeholder="Ej. 01CI-14470 o 687884"
                    value={contractNumber}
                    onChange={(e) => setContractNumber(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-mono text-xs font-semibold text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-sans placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-slate-500">
                    Solo se envía cuando aceptas; calcular no guarda nada en Sheets.
                  </p>
                  <button
                    type="button"
                    disabled={!tipificacionText}
                    onClick={() => handleOpenSendToSheets('agreement', tipificacionText)}
                    className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Aceptar y pasar a Google Sheets</span>
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                <span className="text-xs font-semibold text-slate-700">
                  Argumento de prima y gastos imprevistos
                </span>
                <button
                  type="button"
                  onClick={() => setIncludePrimaOffer((prev) => !prev)}
                  aria-pressed={includePrimaOffer}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    includePrimaOffer
                      ? 'bg-[#163A5F] text-white border-[#163A5F]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {includePrimaOffer ? 'Incluido en el mensaje' : 'Incluir mensaje de prima'}
                </button>
              </div>
            </section>

            {/* Columna derecha: Texto exacto listo para copiar/enviar */}
            <section
              aria-label="Mensaje final para WhatsApp"
              className="lg:col-span-6 bg-[#EFF6FF] border border-blue-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#1E3A5F]">
                      Mensaje WhatsApp listo para copiar
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {offerTemplateMode === 'offer36'
                        ? 'Negrita con *un asterisco*, valores en $00.000 y sin líneas omitidas.'
                        : simulation
                          ? `Incluye el valor calculado (${formatPesos(simulation.grandTotal)}) y todos los canales autorizados.`
                          : `Mensaje de ${offerTemplateMode === 'retention' ? 'retención' : 'recordatorio'} con canales autorizados listos.`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIncrementModalOpen(true)}
                      className="px-3 py-2 rounded-lg border border-[#163A5F]/30 bg-white hover:bg-blue-50 text-xs font-semibold text-[#163A5F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Argumentar incremento 2027
                    </button>
                    <button
                      type="button"
                      disabled={!activeOfferMessageText}
                      onClick={handleCopyOfferMessage}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        activeOfferMessageText
                          ? 'bg-[#163A5F] hover:bg-[#1E4A75] text-white cursor-pointer'
                          : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {copiedOffer ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Mensaje copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copiar mensaje</span>
                        </>
                      )}
                    </button>

                    {offerWhatsappHref && (
                      <a
                        href={offerWhatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <span>Enviar WhatsApp</span>
                      </a>
                    )}
                  </div>
                </div>

                <div
                  className="inline-flex flex-wrap rounded-lg border border-blue-200 bg-white p-0.5 gap-0.5"
                  role="group"
                  aria-label="Tipo de mensaje WhatsApp"
                >
                  <button
                    type="button"
                    onClick={() => setOfferTemplateMode('offer36')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      offerTemplateMode === 'offer36'
                        ? 'bg-[#163A5F] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Oferta 3, 6 y 12 cuotas
                  </button>
                  <button
                    type="button"
                    onClick={() => setOfferTemplateMode('retention')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      offerTemplateMode === 'retention'
                        ? 'bg-[#163A5F] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Retención
                  </button>
                  <button
                    type="button"
                    onClick={() => setOfferTemplateMode('reminder')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      offerTemplateMode === 'reminder'
                        ? 'bg-[#163A5F] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Recordatorio
                  </button>
                </div>

                {activeOfferMessageText ? (
                  <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-slate-800 bg-white border border-blue-200 rounded-lg p-4 leading-relaxed">
                    {activeOfferMessageText}
                  </pre>
                ) : (
                  <div className="bg-white/80 border border-blue-200 rounded-lg p-6 text-center text-xs text-slate-600">
                    Ingresa el valor de la cuota en la calculadora (o escribe el saldo actual) para generar el mensaje de WhatsApp.
                  </div>
                )}

                {tipificacionText && (
                  <div className="pt-3 border-t border-blue-200/70 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-[#163A5F]">
                        Tipificación lista para copiar
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-pressed={isWhatsApp}
                          onClick={() => setIsWhatsApp((prev) => !prev)}
                          title="Activar cuando el acuerdo se gestiona por WhatsApp"
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                            isWhatsApp
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-slate-300 text-slate-700 hover:border-emerald-500 hover:text-emerald-700'
                          }`}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isWhatsApp ? 'text-white' : 'text-emerald-600'
                            }`}
                            fill="currentColor"
                          >
                            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.93-4.37-.14-.19-1.18-1.57-1.18-3s.75-2.13 1.01-2.42c.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.12.59.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.69-.17 1.37z" />
                          </svg>
                          <span>WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyTipificacion}
                          className="px-3 py-1 rounded-lg bg-[#163A5F] hover:bg-[#1E4A75] active:bg-[#0F2942] text-[11px] font-semibold text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer"
                        >
                          {copied ? (
                            <>
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>Tipificación copiada</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Copiar tipificación</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-600 mr-1">
                          Meses:
                        </span>
                        {OFFER_MONTH_PRESETS.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => applyMonthsSelection(m)}
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                              totalMonths === m
                                ? 'bg-[#163A5F] border-[#163A5F] text-white'
                                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {m} {m === 1 ? 'mes' : 'meses'}
                          </button>
                        ))}
                        {!(OFFER_MONTH_PRESETS as readonly number[]).includes(totalMonths) && (
                          <span className="px-2 py-0.5 rounded-md border bg-[#163A5F] border-[#163A5F] text-white text-[11px] font-semibold font-mono tabular-nums">
                            {totalMonths} {totalMonths === 1 ? 'mes' : 'meses'} (voz)
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-600 mr-1">
                          Descuento:
                        </span>
                        {DISCOUNT_PERCENT_OPTIONS.map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => handleDiscountSelection(pct)}
                            className={`px-2 py-0.5 rounded-md border font-mono text-[11px] font-semibold tabular-nums transition-colors cursor-pointer ${
                              discountPercent === pct
                                ? 'bg-[#163A5F] border-[#163A5F] text-white'
                                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {pct === 0 ? '0%' : `-${pct}%`}
                          </button>
                        ))}
                        {discountPercent > 0 &&
                          !(DISCOUNT_PERCENT_OPTIONS as readonly number[]).includes(
                            discountPercent,
                          ) && (
                            <span className="px-2 py-0.5 rounded-md border bg-[#163A5F] border-[#163A5F] text-white font-mono text-[11px] font-semibold tabular-nums">
                              -{discountPercent}% (voz)
                            </span>
                          )}
                      </div>
                    </div>

                    <p className="font-mono text-xs text-slate-800 bg-white/80 border border-blue-200 rounded-lg px-3 py-2 break-words">
                      {tipificacionText}
                    </p>
                  </div>
                )}

                {renderNoAgreementPanel()}

                {simulation && (
                  <div className="pt-3 border-t border-blue-200/70 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-bold text-[#0F2942]">
                        {incrementDefense.alertaCarteraText}
                      </p>
                      <button
                        type="button"
                        onClick={() => setIncrementModalOpen(true)}
                        className="text-[11px] font-semibold text-[#163A5F] underline hover:text-[#0F2942] cursor-pointer"
                      >
                        Editar objeción
                      </button>
                    </div>
                    <details className="bg-white/80 border border-blue-200 rounded-lg px-3 py-2">
                      <summary className="cursor-pointer text-xs font-semibold text-[#163A5F] select-none">
                        Ver guion de debate enero 2027
                      </summary>
                      <p className="mt-2 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                        {incrementDefense.responseText}
                      </p>
                    </details>
                  </div>
                )}
              </div>
            </section>
          </div>
        </main>
      ) : (
        <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-6 py-6 sm:py-7 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Columna izquierda: Entradas rápidas del cliente */}
          <section
            aria-label="Datos de la cuota y oferta"
            className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between"
          >
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {/* 1. Valor actual de la cuota */}
              <div>
                <div className="flex items-baseline justify-between gap-4 mb-2">
                  <label
                    htmlFor="cuota-actual"
                    className="text-sm font-bold text-slate-900"
                  >
                    1. Valor actual de la cuota ($)
                  </label>
                  {simulation && (
                    <span className="text-xs font-mono tabular-nums text-[#163A5F] font-semibold whitespace-nowrap">
                      Rango {simulation.bracket.percentageLabel}
                    </span>
                  )}
                </div>

                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-mono text-xl font-semibold text-slate-400"
                  >
                    $
                  </span>
                  <input
                    ref={quotaInputRef}
                    id="cuota-actual"
                    name="cuota-actual"
                    type="text"
                    inputMode="decimal"
                    autoFocus
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Ej. 38.000"
                    value={rawQuota}
                    onChange={(e) => setRawQuota(e.target.value)}
                    onFocus={(e) => e.currentTarget.select()}
                    onKeyDown={handleKeyDown}
                    aria-invalid={hasQuotaError}
                    aria-describedby={hasQuotaError ? 'cuota-error' : undefined}
                    className={`w-full h-12 pl-9 pr-4 rounded-lg border font-mono text-xl font-semibold tabular-nums tracking-tight bg-white text-slate-900 placeholder:text-slate-400 placeholder:font-normal transition-colors focus:outline-none focus-visible:ring-2 ${
                      hasQuotaError
                        ? 'border-red-500 focus-visible:ring-red-500/25 bg-red-50/40'
                        : 'border-slate-300 focus-visible:ring-[#163A5F]/25 focus:border-[#163A5F]'
                    }`}
                  />
                </div>

                {hasQuotaError && (
                  <p
                    id="cuota-error"
                    role="alert"
                    className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-red-600"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {showPositiveError
                        ? 'Ingresa un valor mayor a 0.'
                        : 'Ingresa solo números válidos mayores a 0.'}
                    </span>
                  </p>
                )}
              </div>

              {/* 2. Día de vigencia (fecha hasta la que le cubrió el pago al cliente) */}
              <div className="pt-4 border-t border-slate-200">
                <div className="flex items-baseline justify-between gap-4 mb-2">
                  <label
                    htmlFor="fecha-vigencia"
                    className="text-sm font-bold text-slate-900"
                  >
                    2. Día de vigencia (fecha que le cubrió el pago)
                  </label>
                  <span className="text-xs text-slate-500 whitespace-nowrap font-mono tabular-nums">
                    Hoy: {formatShortDateEs(today)}
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <input
                    id="fecha-vigencia"
                    type="date"
                    value={coveredUntilDate}
                    onChange={(e) => handleVigencyDateChange(e.target.value)}
                    className="flex-1 h-11 px-3.5 rounded-lg border border-slate-300 font-mono text-sm font-semibold tabular-nums text-slate-900 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25 focus:border-[#163A5F]"
                  />
                  {coveredUntilDate && (
                    <button
                      type="button"
                      onClick={() => handleVigencyDateChange('')}
                      className="h-11 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/30"
                    >
                      Al día
                    </button>
                  )}
                </div>

                {/* Lectura automática de vigencia, meses acumulados y días en mora */}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <div className="text-slate-600 leading-relaxed">
                    {billingStatus ? (
                      billingStatus.isCoveredInFuture ? (
                        <span>
                          Vigente hasta el{' '}
                          <strong className="font-semibold text-slate-800">
                            {formatShortDateEs(billingStatus.periodStart)}
                          </strong>{' '}
                          (día {billingStatus.vigencyDay})
                        </span>
                      ) : (
                        <span>
                          Día {billingStatus.vigencyDay} ·{' '}
                          <strong className="font-semibold text-slate-800">
                            {formatShortDateEs(billingStatus.periodStart)} al{' '}
                            {formatShortDateEs(billingStatus.periodEnd)}
                          </strong>{' '}
                          · {billingStatus.overdueMonths}{' '}
                          {billingStatus.overdueMonths === 1 ? 'mes adeudado' : 'meses adeudados'}
                        </span>
                      )
                    ) : (
                      <span>
                        Ingresa la fecha hasta la que cubrió el pago para calcular meses adeudados y días en mora.
                      </span>
                    )}
                  </div>

                  <span
                    className={`font-mono font-bold whitespace-nowrap ${
                      isMoraTermination
                        ? 'text-red-700'
                        : isMoraNormalization
                        ? 'text-amber-800'
                        : 'text-[#163A5F]'
                    }`}
                  >
                    Días en mora: {daysInMora}
                  </span>
                </div>
              </div>

              {/* 3. Meses ofrecidos en el acuerdo */}
              <div className="pt-4 border-t border-slate-200">
                <div className="flex items-center justify-between gap-4 mb-2">
                  <label
                    htmlFor="total-meses"
                    className="text-sm font-bold text-slate-900"
                  >
                    3. Meses ofrecidos en el acuerdo
                  </label>
                  <input
                    id="total-meses"
                    type="number"
                    min={1}
                    max={120}
                    step={1}
                    value={totalMonthsInput}
                    onChange={(e) => handleTotalMonthsInputChange(e.target.value)}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-20 h-9 px-2.5 rounded-lg border border-slate-300 text-right font-mono text-sm font-semibold tabular-nums text-slate-900 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25 focus:border-[#163A5F]"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {OFFER_MONTH_PRESETS.map((months) => {
                    const active = totalMonths === months;
                    return (
                      <button
                        key={months}
                        type="button"
                        onClick={() => applyMonthsSelection(months)}
                        className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/30 ${
                          active
                            ? 'bg-[#163A5F] border-[#163A5F] text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:border-slate-400'
                        }`}
                      >
                        {months} {months === 1 ? 'mes' : 'meses'}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] text-slate-500 leading-relaxed">
                  Los meses con vigencia anterior al 1 ene. 2027 (ej. 24 dic. al 24 ene.) van sin incremento; desde el 1 ene. 2027 en adelante llevan incremento.
                </p>
              </div>

              {/* 4. Descuento ofrecido sobre el total multiplicado */}
              <div className="pt-4 border-t border-slate-200">
                <div className="flex items-baseline justify-between gap-4 mb-2">
                  <span className="text-sm font-bold text-slate-900">
                    4. Descuento sobre el valor total de los meses
                  </span>
                  <span className="text-xs text-slate-500 whitespace-nowrap">
                    Opcional
                  </span>
                </div>

                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-label="Descuento opcional"
                >
                  {DISCOUNT_PERCENT_OPTIONS.map((pct) => {
                    const active = discountPercent === pct;
                    return (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => handleDiscountSelection(pct)}
                        className={`px-4 py-1.5 rounded-lg border text-xs font-semibold font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/30 ${
                          active
                            ? 'bg-[#163A5F] border-[#163A5F] text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:border-slate-400'
                        }`}
                      >
                        {pct === 0 ? '0%' : `-${pct}%`}
                      </button>
                    );
                  })}
                  {discountPercent > 0 &&
                    !(DISCOUNT_PERCENT_OPTIONS as readonly number[]).includes(
                      discountPercent,
                    ) && (
                      <span className="px-3.5 py-1.5 rounded-lg border bg-[#163A5F] border-[#163A5F] text-white text-xs font-semibold font-mono tabular-nums whitespace-nowrap shrink-0">
                        -{discountPercent}% (voz)
                      </span>
                    )}
                </div>
              </div>

              {/* 5. Datos para Google Sheets / registro */}
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-sm font-bold text-slate-900">
                    5. Datos del cliente (para Google Sheets)
                  </span>
                  <span className="text-xs text-slate-500 whitespace-nowrap">
                    Opcional
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label
                      htmlFor="sim-contract"
                      className="block text-[11px] font-semibold text-slate-700 mb-1"
                    >
                      Número de contrato
                    </label>
                    <input
                      id="sim-contract"
                      type="text"
                      autoComplete="off"
                      placeholder="Ej. 01CI-14470"
                      value={contractNumber}
                      onChange={(e) => setContractNumber(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-mono text-xs font-semibold text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-sans placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25 focus:border-[#163A5F]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sim-client-name"
                      className="block text-[11px] font-semibold text-slate-700 mb-1"
                    >
                      Nombre del cliente
                    </label>
                    <input
                      id="sim-client-name"
                      type="text"
                      autoComplete="off"
                      placeholder="Nombre completo"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25 focus:border-[#163A5F]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sim-phone"
                      className="block text-[11px] font-semibold text-slate-700 mb-1"
                    >
                      Celular WhatsApp
                    </label>
                    <input
                      id="sim-phone"
                      type="tel"
                      inputMode="tel"
                      placeholder="Ej. 300 123 4567"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-mono text-xs font-semibold tabular-nums text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25 focus:border-[#163A5F]"
                    />
                    {clientPhone.trim() !== '' && !normalizedWaPhone && (
                      <p className="mt-1 text-[10px] font-medium text-amber-700">
                        Mín. 10 dígitos.
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-slate-500">
                    Solo se envía cuando aceptas; calcular no guarda nada en Sheets.
                  </p>
                  <button
                    type="button"
                    disabled={!tipificacionText}
                    onClick={() => handleOpenSendToSheets('agreement', tipificacionText)}
                    className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Aceptar y pasar a Google Sheets</span>
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* Columna derecha: Tarjeta de resumen en azul claro/hielo */}
          <section
            aria-label="Resumen de cálculo para la llamada"
            aria-live="polite"
            className="lg:col-span-6 bg-[#EFF6FF] border border-blue-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between"
          >
            <div>
              {/* Total general a pagar / ofrecer */}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#1E3A5F]">
                    Total general a ofrecer en llamada
                  </p>
                  <p className="mt-1.5 font-mono font-bold tabular-nums tracking-tight text-[#0F2942] text-[clamp(2.25rem,4vw,3.15rem)] leading-none">
                    {simulation ? formatPesos(simulation.grandTotal) : '$ —'}
                  </p>
                  <p className="mt-2 text-xs font-medium text-slate-600 tabular-nums">
                    {simulation
                      ? `${simulation.totalMonths} ${
                          simulation.totalMonths === 1 ? 'mes en total' : 'meses en total'
                        } · ${simulation.monthsWithoutIncrement} sin incremento / ${
                          simulation.monthsWithIncrement
                        } con incremento${
                          simulation.discountPercent > 0
                            ? ` (−${simulation.discountPercent}% dto.)`
                            : ''
                        }`
                      : 'Ingresa el valor actual de la cuota para calcular al instante.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIncrementModalOpen(true)}
                    className="px-3 py-2 rounded-lg border border-[#163A5F]/30 bg-white hover:bg-blue-50 text-xs font-semibold text-[#163A5F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Argumentar incremento 2027
                  </button>
                  {simulation && (
                    <button
                      type="button"
                      onClick={handleCopyTipificacion}
                      className="px-3.5 py-2 rounded-lg bg-[#163A5F] hover:bg-[#1E4A75] active:bg-[#0F2942] text-xs font-semibold text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Tipificación copiada</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copiar tipificación</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Valores unitarios */}
              <dl className="mt-5 pt-5 border-t border-blue-200 grid grid-cols-3 gap-4">
                <div>
                  <dt className="text-xs font-medium text-slate-600">
                    Cuota sin inc.
                  </dt>
                  <dd className="mt-1 font-mono text-base sm:text-lg font-semibold tabular-nums text-slate-900">
                    {simulation ? formatPesos(simulation.currentAmount) : '$ —'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-medium text-slate-600">
                    Incremento rango
                  </dt>
                  <dd className="mt-1 font-mono text-base sm:text-lg font-semibold tabular-nums text-[#163A5F]">
                    {simulation ? simulation.bracket.percentageLabel : '—'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-medium text-slate-600">
                    Cuota con inc.
                  </dt>
                  <dd className="mt-1 font-mono text-base sm:text-lg font-bold tabular-nums text-[#0F2942]">
                    {simulation ? formatPesos(simulation.newQuotaUnit) : '$ —'}
                  </dd>
                </div>
              </dl>

              {/* Desglose de subtotales por bloque y descuento */}
              <div className="mt-5 pt-5 border-t border-blue-200 space-y-3.5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Cuotas sin incremento (vigencia antes del 1 ene. 2027)
                    </p>
                    <p className="text-xs text-slate-600 font-mono tabular-nums mt-0.5">
                      {simulation
                        ? `${simulation.monthsWithoutIncrement} ${
                            simulation.monthsWithoutIncrement === 1 ? 'mes' : 'meses'
                          } × ${formatPesos(simulation.currentAmount)}${
                            simulation.noIncrementPeriodLabel
                              ? ` · ${simulation.noIncrementPeriodLabel}`
                              : ''
                          }`
                        : '0 meses × $ —'}
                    </p>
                  </div>
                  <p className="font-mono text-base sm:text-lg font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                    {simulation ? formatPesos(simulation.subtotalWithoutIncrement) : '$ —'}
                  </p>
                </div>

                <div className="flex items-start justify-between gap-4 pt-3 border-t border-blue-200/70">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Cuotas con incremento ({simulation ? simulation.bracket.percentageLabel : 'rango'} · desde 1 ene. 2027)
                    </p>
                    <p className="text-xs text-slate-600 font-mono tabular-nums mt-0.5">
                      {simulation
                        ? `${simulation.monthsWithIncrement} ${
                            simulation.monthsWithIncrement === 1 ? 'mes' : 'meses'
                          } × ${formatPesos(simulation.newQuotaUnit)}${
                            simulation.incrementPeriodLabel
                              ? ` · ${simulation.incrementPeriodLabel}`
                              : ''
                          }`
                        : '0 meses × $ —'}
                    </p>
                  </div>
                  <p className="font-mono text-base sm:text-lg font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                    {simulation ? formatPesos(simulation.subtotalWithIncrement) : '$ —'}
                  </p>
                </div>

                {simulation && simulation.discountPercent > 0 && (
                  <div className="pt-3 border-t border-blue-200/70 space-y-2">
                    <div className="flex items-center justify-between gap-4 text-xs text-slate-600">
                      <span>Subtotal antes de descuento</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-800 whitespace-nowrap">
                        {formatPesos(simulation.subtotalBeforeDiscount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-semibold text-[#163A5F]">
                        Descuento aplicado (-{simulation.discountPercent}%)
                      </span>
                      <span className="font-mono text-base sm:text-lg font-bold tabular-nums text-emerald-700 whitespace-nowrap">
                        −{formatPesos(simulation.discountAmount)}
                      </span>
                    </div>
                  </div>
                )}

                {simulation && (
                  <div className="pt-3 border-t border-blue-200/70 space-y-2">
                    <p className="text-[11px] font-semibold text-[#163A5F]">
                      Referencia rápida: 3, 6 y 12 meses (clic para aplicar)
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { months: 3, dto: discount3Cuotas, value: resolved3Cuotas },
                          { months: 6, dto: discount6Cuotas, value: resolved6Cuotas },
                          { months: 12, dto: discount12Cuotas, value: resolved12Cuotas },
                        ] as const
                      ).map((tier) => {
                        const isActive = totalMonths === tier.months;
                        const fallbackSim =
                          tier.value === null
                            ? calculateOfferSimulation({
                                currentAmount: simulation.currentAmount,
                                coveredUntilIso: coveredUntilDate,
                                totalMonths: tier.months,
                                discountPercent: tier.dto ?? 0,
                              })
                            : null;
                        const displayTotal = tier.value ?? fallbackSim?.grandTotal ?? null;
                        const appliedPct = tier.dto ?? 0;
                        return (
                          <button
                            key={tier.months}
                            type="button"
                            onClick={() => {
                              applyMonthsSelection(tier.months);
                              setDiscountPercent(appliedPct);
                            }}
                            className={`text-left rounded-lg border px-2.5 py-2 transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[#163A5F] border-[#163A5F] text-white'
                                : 'bg-white/85 border-blue-200 text-slate-900 hover:bg-white hover:border-[#163A5F]/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`text-[11px] font-bold ${
                                  isActive ? 'text-blue-100' : 'text-[#163A5F]'
                                }`}
                              >
                                {tier.months} meses
                              </span>
                              <span
                                className={`font-mono text-[10px] font-semibold ${
                                  isActive
                                    ? 'text-emerald-200'
                                    : appliedPct > 0
                                      ? 'text-emerald-700'
                                      : 'text-slate-500'
                                }`}
                              >
                                {appliedPct > 0 ? `-${appliedPct}%` : '0%'}
                              </span>
                            </div>
                            <span
                              className={`block mt-0.5 font-mono text-xs sm:text-sm font-bold tabular-nums truncate ${
                                isActive ? 'text-white' : 'text-[#0F2942]'
                              }`}
                            >
                              {displayTotal !== null ? formatCompactPesos(displayTotal) : '—'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {tipificacionText && (
                  <div className="pt-3 border-t border-blue-200/70">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <p className="text-[11px] font-semibold text-[#163A5F]">
                        Tipificación lista para copiar
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          aria-pressed={isWhatsApp}
                          onClick={() => setIsWhatsApp((prev) => !prev)}
                          title="Activar cuando el acuerdo se gestiona por WhatsApp"
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                            isWhatsApp
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-slate-300 text-slate-700 hover:border-emerald-500 hover:text-emerald-700'
                          }`}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isWhatsApp ? 'text-white' : 'text-emerald-600'
                            }`}
                            fill="currentColor"
                          >
                            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.93-4.37-.14-.19-1.18-1.57-1.18-3s.75-2.13 1.01-2.42c.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.12.59.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.69-.17 1.37z" />
                          </svg>
                          <span>WhatsApp</span>
                        </button>
                      </div>
                    </div>
                    <p className="font-mono text-xs text-slate-800 bg-white/80 border border-blue-200 rounded-lg px-3 py-2 break-words">
                      {tipificacionText}
                    </p>
                  </div>
                )}

                {renderNoAgreementPanel()}

                {simulation && (
                  <div className="pt-3 border-t border-blue-200/70 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-bold text-[#0F2942]">
                        {incrementDefense.alertaCarteraText}
                      </p>
                      <button
                        type="button"
                        onClick={() => setIncrementModalOpen(true)}
                        className="text-[11px] font-semibold text-[#163A5F] underline hover:text-[#0F2942] cursor-pointer"
                      >
                        Abrir panel de debate
                      </button>
                    </div>
                    <details className="bg-white/80 border border-blue-200 rounded-lg px-3 py-2">
                      <summary className="cursor-pointer text-xs font-semibold text-[#163A5F] select-none">
                        Ver guion de debate enero 2027
                      </summary>
                      <p className="mt-2 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                        {incrementDefense.responseText}
                      </p>
                    </details>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-blue-200 flex items-center justify-between gap-4">
              <div className="text-xs text-slate-600">
                {simulation ? (
                  <span>
                    Rango {simulation.bracket.rangeLabel} ({simulation.bracket.percentageLabel} → {formatPesos(simulation.newQuotaUnit)} c/u).
                  </span>
                ) : (
                  <span>Tabla de incrementos por rango vigente</span>
                )}
              </div>
              <div className="font-mono text-sm font-bold tabular-nums text-[#0F2942] whitespace-nowrap">
                {simulation ? `Total: ${formatPesos(simulation.grandTotal)}` : ''}
              </div>
            </div>
          </section>
        </div>

        {/* Alertas contractuales automáticas para el asesor en llamada */}
        {(isMoraTermination || isMoraNormalization || showAdjustmentReminder) && (
          <section
            aria-label="Alertas contractuales para la llamada"
            aria-live="polite"
            className="space-y-3"
          >
            {isMoraTermination && (
              <div
                role="alert"
                className="bg-red-50 border border-red-300 rounded-xl p-4 sm:px-5 flex items-start gap-3.5 text-red-950"
              >
                <OctagonAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-red-900 tracking-tight">
                    TERMINACIÓN POR MORA ({daysInMora} días calendario &gt; 90 días)
                  </p>
                  <p className="text-xs sm:text-sm text-red-900/90 leading-relaxed">
                    <strong>Cláusula Décima Segunda:</strong> contrato terminado, sin devolución de cuotas canceladas; para volver requiere nueva solicitud sujeta a evaluación, tarifas y carencias vigentes.
                  </p>
                </div>
              </div>
            )}

            {isMoraNormalization && (
              <div
                role="status"
                className="bg-amber-50 border border-amber-300 rounded-xl p-4 sm:px-5 flex items-start gap-3.5 text-amber-950"
              >
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-amber-950 tracking-tight">
                    Normalización por mora ({daysInMora} días · &gt; 10 y ≤ 90 días)
                  </p>
                  <p className="text-xs sm:text-sm text-amber-900 leading-relaxed">
                    El cliente puede normalizar pagando todas las sumas vencidas, pero restablece derechos sujeto a periodos de carencia (<strong>Cláusula Novena, Décima Primera, Décima Quinta, Décima Séptima y Vigésima Primera</strong>).
                  </p>
                </div>
              </div>
            )}

            {showAdjustmentReminder && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:px-5 flex items-start gap-3.5 text-slate-800">
                <FileText className="w-5 h-5 text-[#163A5F] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-900 tracking-tight">
                    Recordatorio de ajuste y cambio de condiciones
                  </p>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Si se ofrecen cambios de valor, plan o condiciones que afecten obligaciones principales, requieren aceptación expresa del contratante (<strong>Cláusula Vigésima Sexta</strong>). Los incrementos anuales ordinarios aplican en enero según IPC (<strong>Cláusula Vigésima</strong>).
                  </p>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Tabla de referencia compacta */}
        <section
          aria-label="Tabla de rangos de incremento"
          className="bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="px-5 py-3 bg-[#163A5F] text-white flex items-center justify-between gap-4">
            <h2 className="text-xs sm:text-sm font-bold tracking-tight">
              Tabla de incrementos por rango
            </h2>
            <span className="text-xs text-blue-100/90 whitespace-nowrap">
              {simulation
                ? `Tramo activo: ${simulation.bracket.rangeNotation} (${simulation.bracket.percentageLabel})`
                : '6 rangos vigentes'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
            {[leftBrackets, rightBrackets].map((group, groupIndex) => (
              <table key={groupIndex} className="w-full text-left border-collapse">
                <tbody className="divide-y divide-slate-100">
                  {group.map((bracket) => {
                    const isActive = simulation?.bracket.id === bracket.id;
                    return (
                      <tr
                        key={bracket.id}
                        className={`transition-colors ${
                          isActive ? 'bg-[#EFF6FF]' : 'bg-white'
                        }`}
                      >
                        <td className="px-5 py-2.5 text-xs sm:text-sm">
                          <span
                            className={`font-medium ${
                              isActive ? 'text-[#0F2942] font-bold' : 'text-slate-700'
                            }`}
                          >
                            {bracket.rangeLabel}
                          </span>
                          <span
                            className={`ml-2 font-mono text-xs tabular-nums ${
                              isActive ? 'text-[#163A5F]' : 'text-slate-400'
                            }`}
                          >
                            ({bracket.rangeNotation})
                          </span>
                        </td>
                        <td
                          className={`px-5 py-2.5 text-right font-mono text-xs sm:text-sm tabular-nums whitespace-nowrap ${
                            isActive
                              ? 'font-bold text-[#0F2942]'
                              : 'font-semibold text-slate-900'
                          }`}
                        >
                          {bracket.percentageLabel}
                          {isActive ? ' · Activo' : ''}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ))}
          </div>
        </section>
      </main>
      )}

      {incrementModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inc-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIncrementModalOpen(false);
          }}
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <h2 id="inc-modal-title" className="text-base font-bold text-[#0F2942]">
                  Argumento incremento enero 2027
                </h2>
                <p className="font-mono text-xs font-semibold text-[#163A5F] mt-0.5">
                  {incrementDefense.beforeFormatted && incrementDefense.afterFormatted
                    ? `${incrementDefense.beforeFormatted} → ${incrementDefense.afterFormatted}${
                        incrementDefense.incrementFormatted || incrementDefense.percentLabel
                          ? ` (${incrementDefense.incrementFormatted ?? ''}${
                              incrementDefense.percentLabel
                                ? `${incrementDefense.incrementFormatted ? ' · ' : ''}${incrementDefense.percentLabel}`
                                : ''
                            })`
                          : ''
                      }`
                    : incrementDefense.beforeFormatted
                      ? `Solo ANTES: ${incrementDefense.beforeFormatted}`
                      : incrementDefense.afterFormatted
                        ? `Solo DESPUÉS: ${incrementDefense.afterFormatted}`
                        : 'Sin valor en calculadora'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIncrementModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  { id: 'origin', label: '¿Por qué sube cada año?' },
                  { id: 'budget', label: 'Dice que el alza es alta o inesperada' },
                  { id: 'necessity', label: 'Guion base completo (Enero 2027)' },
                  { id: 'summary', label: 'Pide claridad / Resumen breve' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setIncrementObjection(opt.id)}
                  className={`px-3 py-2 rounded-lg border text-left text-xs font-semibold transition-colors cursor-pointer ${
                    incrementObjection === opt.id
                      ? 'bg-[#163A5F] border-[#163A5F] text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="inc-before-manual"
                  className="block text-[11px] font-semibold text-slate-700 mb-1"
                >
                  ANTES manual (opcional)
                </label>
                <input
                  id="inc-before-manual"
                  type="text"
                  inputMode="decimal"
                  placeholder={
                    simulation ? formatCompactPesos(simulation.currentAmount) : 'Ej. 47.200'
                  }
                  value={manualBeforeInput}
                  onChange={(e) => setManualBeforeInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-mono text-xs font-semibold tabular-nums text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25"
                />
              </div>
              <div>
                <label
                  htmlFor="inc-after-manual"
                  className="block text-[11px] font-semibold text-slate-700 mb-1"
                >
                  DESPUÉS manual (opcional)
                </label>
                <input
                  id="inc-after-manual"
                  type="text"
                  inputMode="decimal"
                  placeholder={
                    simulation ? formatCompactPesos(simulation.newQuotaUnit) : 'Ej. 51.920'
                  }
                  value={manualAfterInput}
                  onChange={(e) => setManualAfterInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-mono text-xs font-semibold tabular-nums text-slate-900 bg-white placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25"
                />
              </div>
              <div>
                <label
                  htmlFor="inc-custom-obj"
                  className="block text-[11px] font-semibold text-slate-700 mb-1"
                >
                  Objeción textual (opcional)
                </label>
                <input
                  id="inc-custom-obj"
                  type="text"
                  autoComplete="off"
                  placeholder="Ej. Subió mucho"
                  value={customObjectionInput}
                  onChange={(e) => setCustomObjectionInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-900 bg-white placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163A5F]/25"
                />
              </div>
            </div>

            <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-slate-800 bg-[#EFF6FF] border border-blue-200 rounded-lg p-4 leading-relaxed">
              {incrementDefense.responseText}
            </pre>

            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${
                incrementDefense.missingFields.length > 0
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <span className="font-bold text-[#0F2942]">{incrementDefense.alertaCarteraText}</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {incrementWhatsappHref && (
                <a
                  href={incrementWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span>Enviar WhatsApp</span>
                </a>
              )}
              <button
                type="button"
                onClick={handleCopyIncrementResponse}
                className="px-3.5 py-2 rounded-lg bg-[#163A5F] hover:bg-[#1E4A75] text-xs font-semibold text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copiedIncrement ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Respuesta copiada</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copiar respuesta</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <GoogleSheetsConfigModal
        open={sheetsConfigOpen}
        onClose={() => setSheetsConfigOpen(false)}
        user={sheetsUser}
        needsAuth={sheetsNeedsAuth}
        isSigningIn={sheetsIsSigningIn}
        authNotice={sheetsAuthNotice}
        onSignIn={() => {
          void handleSheetsSignIn();
        }}
        onLogout={() => {
          void handleSheetsLogout();
        }}
        prefs={sheetsPrefs}
        sheetNames={sheetsTabNames}
        loadingMeta={sheetsLoadingMeta}
        metaError={sheetsMetaError}
        onLoadSpreadsheet={(urlOrId) => {
          void handleLoadSpreadsheetMeta(urlOrId);
        }}
        onSelectSheetName={handleSelectSheetName}
        advisorName={advisorName}
        onChangeAdvisorName={(next) => {
          setAdvisorName(next);
          try {
            window.localStorage.setItem('jardines_renacer_advisor_name_v1', next);
          } catch {
            // Ignore storage restrictions.
          }
        }}
        hasPendingDraft={sheetsContext !== null}
        onContinueToDraft={() => {
          setSheetsConfigOpen(false);
          setSheetsAppendError(null);
          setSheetsAppendNeedsReauth(false);
          setSheetsAppendOpen(true);
          if (sheetsContext) {
            void loadSchemaAndBuildCells(sheetsContext, false);
          }
        }}
      />

      <GoogleSheetsAppendModal
        open={sheetsAppendOpen}
        onClose={() => {
          if (!sheetsSubmitting) {
            setSheetsAppendOpen(false);
            setSheetsAppendError(null);
            setSheetsAppendNeedsReauth(false);
          }
        }}
        spreadsheetTitle={sheetsPrefs?.spreadsheetTitle ?? ''}
        sheetName={sheetsPrefs?.sheetName ?? ''}
        schema={sheetsSchema}
        loadingSchema={sheetsLoadingSchema}
        onRefreshSchema={() => {
          if (sheetsContext) {
            void loadSchemaAndBuildCells(sheetsContext, true);
          }
        }}
        cells={sheetsCells}
        onChangeCellValue={handleChangeSheetCellValue}
        onChangeColumnMapping={handleChangeSheetColumnMapping}
        onConfirm={() => {
          void handleConfirmAppendSheet();
        }}
        submitting={sheetsSubmitting}
        errorMessage={sheetsAppendError}
        needsReauth={sheetsAppendNeedsReauth}
        isSigningIn={sheetsIsSigningIn}
        onReauth={() => {
          void handleSheetsSignIn();
        }}
      />

      {sheetsSavedBanner && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl bg-[#0F2942] text-white shadow-xl border border-slate-700/80 px-3.5 py-2.5 text-xs flex items-center gap-3"
        >
          <span className="leading-snug flex-1">{sheetsSavedBanner.text}</span>
          {sheetsSavedBanner.url && (
            <a
              href={sheetsSavedBanner.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-emerald-300 hover:text-emerald-200 underline whitespace-nowrap shrink-0"
            >
              Ver fila
            </a>
          )}
          <button
            type="button"
            onClick={() => setSheetsSavedBanner(null)}
            aria-label="Cerrar notificación"
            className="text-slate-300 hover:text-white p-0.5 rounded cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
