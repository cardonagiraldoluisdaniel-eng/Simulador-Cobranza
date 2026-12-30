import { getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SHEETS_SCOPES = ['https://www.googleapis.com/auth/spreadsheets'] as const;

export const AGREEMENT_STATUS_OPTIONS = [
  'Pendiente Comprobante',
  'Acepta Acuerdo (PISCO)',
  'Pago Realizado',
] as const;

export type AgreementStatusOption = (typeof AGREEMENT_STATUS_OPTIONS)[number];
export type ContactChannelOption = 'WhatsApp' | 'Vía Telefónica';

export interface SheetTabMeta {
  sheetId: number;
  title: string;
}

export interface SheetsPreferences {
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetName: string;
  sheetId?: number;
}

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  sheetNames: string[];
  sheets: SheetTabMeta[];
}

export interface SheetsDraftRow {
  kind: 'agreement' | 'no_agreement';
  fechaGestion: string; // Col A (DD/MM/YY)
  contrato: string; // Col B
  nombreCliente: string; // Col C
  telefono: string; // Col D
  canalGestion: ContactChannelOption; // Col E
  estadoAcuerdo: AgreementStatusOption | string; // Col F
  fechaLimitePago: string; // Col G (DD/MM/YY)
  linkComprobante: string; // Col H (skipped on write)
  observaciones: string; // Col I
}

export class SheetsApiError extends Error {
  status: number;
  requiresReauth: boolean;

  constructor(message: string, status: number, requiresReauth = false) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
    this.requiresReauth = requiresReauth;
  }
}

const PREFS_STORAGE_KEY = 'jardines_renacer_sheets_prefs_v1';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SHEETS_SCOPES.forEach((scope) => provider.addScope(scope));

// Access token is cached strictly in memory — never in localStorage or sessionStorage.
const TOKEN_SAFE_TTL_MS = 55 * 60 * 1000;
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedAccessTokenExpiresAt = 0;
let forceConsentOnNextSignIn = false;

export const markSheetsConsentRequired = (): void => {
  forceConsentOnNextSignIn = true;
};

export const initSheetsAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void,
  onTokenExpired?: (user: User) => void,
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      const tokenValid =
        cachedAccessToken !== null && Date.now() < cachedAccessTokenExpiresAt;
      if (tokenValid && cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        cachedAccessTokenExpiresAt = 0;
        if (onTokenExpired) {
          onTokenExpired(user);
        } else {
          onAuthFailure?.();
        }
      }
    } else {
      cachedAccessToken = null;
      cachedAccessTokenExpiresAt = 0;
      onAuthFailure?.();
    }
  });
};

export const googleSheetsSignIn = async (options?: {
  forceConsent?: boolean;
  loginHint?: string;
}): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const shouldConsent = Boolean(options?.forceConsent || forceConsentOnNextSignIn);
    const params: Record<string, string> = {
      prompt: shouldConsent ? 'select_account consent' : 'select_account',
    };
    const hint = options?.loginHint?.trim();
    if (hint && !shouldConsent) {
      params.login_hint = hint;
    }
    provider.setCustomParameters(params);

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      forceConsentOnNextSignIn = true;
      throw new Error(
        'No se pudo obtener el permiso de Google Sheets. Vuelve a intentarlo y marca la casilla de hojas de cálculo.',
      );
    }
    forceConsentOnNextSignIn = false;
    cachedAccessToken = credential.accessToken;
    cachedAccessTokenExpiresAt = Date.now() + TOKEN_SAFE_TTL_MS;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export function formatSheetsAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `Este dominio (${host || 'actual'}) aún no está autorizado en Firebase. Agrégalo en Firebase → Seguridad → Authentication → Configuración → Dominios autorizados (${code}).`;
    case 'auth/popup-blocked':
      return `El navegador bloqueó la ventana de Google. Haz clic en el ícono de ventana bloqueada en la barra de direcciones, elige "Permitir siempre ventanas emergentes" para este sitio e inténtalo de nuevo (${code}).`;
    case 'auth/popup-closed-by-user':
      return `La ventana de inicio de sesión se cerró antes de terminar. Inténtalo de nuevo y acepta el permiso de Google Sheets (${code}).`;
    case 'auth/cancelled-popup-request':
      return `Ya había otra ventana de inicio de sesión abierta. Ciérrala e inténtalo una sola vez (${code}).`;
    case 'auth/operation-not-allowed':
      return `El acceso con Google está desactivado en Firebase. Actívalo en Authentication → Método de acceso → Google (${code}).`;
    case 'auth/network-request-failed':
      return `No hubo conexión con los servidores de Google. Revisa tu internet o red corporativa e inténtalo de nuevo (${code}).`;
    case 'auth/user-disabled':
      return `Esta cuenta de Google fue deshabilitada para la aplicación (${code}).`;
    case 'auth/web-storage-unsupported':
      return `Este navegador tiene bloqueadas las cookies/almacenamiento necesarios para iniciar sesión. Usa Chrome o Edge en modo normal (${code}).`;
    case 'auth/too-many-requests':
      return `Demasiados intentos seguidos. Espera unos segundos e inténtalo de nuevo (${code}).`;
    case 'auth/internal-error':
      return `Google tuvo un fallo momentáneo al abrir el acceso. Inténtalo de nuevo en un momento (${code}).`;
    default: {
      const detail =
        error instanceof Error && error.message ? ` — ${error.message}` : '';
      return code
        ? `No se completó el inicio de sesión (${code})${detail}`
        : `No se completó el inicio de sesión${detail}. Permite ventanas emergentes e inténtalo de nuevo.`;
    }
  }
}

export const getSheetsAccessToken = (): string | null => {
  if (!cachedAccessToken) return null;
  if (Date.now() >= cachedAccessTokenExpiresAt) {
    cachedAccessToken = null;
    cachedAccessTokenExpiresAt = 0;
    return null;
  }
  return cachedAccessToken;
};

export const clearSheetsAccessToken = (): void => {
  cachedAccessToken = null;
  cachedAccessTokenExpiresAt = 0;
};

export const sheetsLogout = async (): Promise<void> => {
  cachedAccessToken = null;
  cachedAccessTokenExpiresAt = 0;
  forceConsentOnNextSignIn = false;
  await auth.signOut();
};

export function loadSavedSheetsPrefs(): SheetsPreferences | null {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SheetsPreferences>;
    if (typeof parsed.spreadsheetId !== 'string' || !parsed.spreadsheetId.trim()) {
      return null;
    }
    return {
      spreadsheetId: parsed.spreadsheetId.trim(),
      spreadsheetTitle: typeof parsed.spreadsheetTitle === 'string' ? parsed.spreadsheetTitle : '',
      sheetName: typeof parsed.sheetName === 'string' ? parsed.sheetName : '',
      sheetId: typeof parsed.sheetId === 'number' ? parsed.sheetId : undefined,
    };
  } catch {
    return null;
  }
}

export function saveSheetsPrefs(prefs: SheetsPreferences | null): void {
  try {
    if (!prefs) {
      window.localStorage.removeItem(PREFS_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function formatSheetShortDate(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

export function prefixDateToSheetDeadline(prefix: string | null | undefined): string {
  if (!prefix) return '';
  const cleaned = prefix.trim();
  const match = cleaned.match(/^(\d{2})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  return `${match[1]}/${match[2]}/${match[3]}`;
}

export function quoteSheetName(sheetName: string): string {
  return `'${sheetName.replace(/'/g, "''")}'`;
}

export function formatA1SheetRangeAtoI(sheetName: string): string {
  return `${quoteSheetName(sheetName)}!A:I`;
}

export type SheetsRowAtoI = [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  null,
  string,
];

export function draftRowToValuesAtoI(draft: SheetsDraftRow): SheetsRowAtoI {
  return [
    draft.fechaGestion.trim(),
    draft.contrato.trim(),
    draft.nombreCliente.trim(),
    draft.telefono.trim(),
    draft.canalGestion,
    draft.estadoAcuerdo.trim(),
    draft.fechaLimitePago.trim(),
    null,
    draft.observaciones.trim(),
  ];
}

export function findNextWritableRowNumber(valuesAtoI: unknown[][] | undefined): number {
  if (!Array.isArray(valuesAtoI) || valuesAtoI.length === 0) {
    return 1;
  }
  let lastOccupiedRow = 0;
  for (let i = 0; i < valuesAtoI.length; i += 1) {
    const row = valuesAtoI[i];
    if (!Array.isArray(row)) continue;
    const hasContent = row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '');
    if (hasContent) {
      lastOccupiedRow = i + 1;
    }
  }
  return lastOccupiedRow + 1;
}

export function buildSpreadsheetRowUrl(
  spreadsheetId: string,
  rowNumber: number,
  sheetId?: number,
): string {
  const hash =
    typeof sheetId === 'number' ? `#gid=${sheetId}&range=A${rowNumber}` : `#range=A${rowNumber}`;
  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit${hash}`;
}

async function parseSheetsError(response: Response, fallback: string): Promise<SheetsApiError> {
  let rawMessage = '';
  let rawReason = '';
  try {
    const body = (await response.json()) as {
      error?: {
        message?: string;
        status?: string;
        details?: Array<{ reason?: string }>;
      };
    };
    rawMessage = body?.error?.message ?? '';
    rawReason = body?.error?.details?.[0]?.reason ?? body?.error?.status ?? '';
  } catch {
    // Keep fallback text.
  }

  const lower = `${rawMessage} ${rawReason}`.toLowerCase();

  if (response.status === 401) {
    return new SheetsApiError(
      'Tu sesión de Google venció. Vuelve a iniciar sesión para continuar.',
      401,
      true,
    );
  }

  if (response.status === 403) {
    if (
      lower.includes('insufficient authentication scopes') ||
      lower.includes('access_token_scope_insufficient') ||
      lower.includes('scope')
    ) {
      markSheetsConsentRequired();
      return new SheetsApiError(
        'Falta marcar la casilla de permiso de Google Sheets al iniciar sesión. Vuelve a conectarte y acepta el permiso de hojas de cálculo.',
        403,
        true,
      );
    }
    if (lower.includes('has not been used in project') || lower.includes('service_disabled')) {
      return new SheetsApiError(
        `La API de Google Sheets está deshabilitada en el proyecto (${rawMessage}).`,
        403,
        false,
      );
    }
    return new SheetsApiError(
      rawMessage
        ? `Google rechazó el acceso a la hoja (403): ${rawMessage}`
        : 'No tienes permiso de edición en esta hoja de cálculo. Verifica que estés usando la misma cuenta dueña o editora de la hoja.',
      403,
      false,
    );
  }

  if (response.status === 404) {
    return new SheetsApiError(
      'No se encontró la hoja de cálculo o la pestaña. Revisa el enlace y vuelve a cargar las pestañas.',
      404,
      false,
    );
  }

  return new SheetsApiError(rawMessage ? `${fallback} (${rawMessage})` : fallback, response.status, false);
}

export async function fetchSpreadsheetMeta(
  accessToken: string,
  spreadsheetId: string,
): Promise<SpreadsheetMeta> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}?fields=properties.title,sheets.properties(sheetId,title)`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw await parseSheetsError(response, 'No se pudo leer la hoja de cálculo.');
  }

  const data = (await response.json()) as {
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  const sheets: SheetTabMeta[] = (data.sheets ?? [])
    .filter(
      (s): s is { properties: { sheetId?: number; title: string } } =>
        typeof s.properties?.title === 'string' && s.properties.title.length > 0,
    )
    .map((s) => ({
      sheetId: typeof s.properties.sheetId === 'number' ? s.properties.sheetId : 0,
      title: s.properties.title,
    }));

  return {
    spreadsheetId,
    title: data.properties?.title ?? 'Hoja de Google Sheets',
    sheetNames: sheets.map((s) => s.title),
    sheets,
  };
}

export function findTemplateRowForStatus(
  valuesAtoI: unknown[][] | undefined,
  estadoAcuerdo: string,
): number | null {
  if (!Array.isArray(valuesAtoI) || valuesAtoI.length < 2) return null;
  const target = estadoAcuerdo.trim().toLowerCase();
  if (!target) return null;

  for (let i = valuesAtoI.length - 1; i >= 1; i -= 1) {
    const row = valuesAtoI[i];
    if (!Array.isArray(row)) continue;
    const cellStatus = String(row[5] ?? '').trim().toLowerCase();
    if (cellStatus === target) {
      return i + 1;
    }
  }
  return null;
}

export function getStatusColorRgb(estadoAcuerdo: string): {
  bg: { red: number; green: number; blue: number };
  fg: { red: number; green: number; blue: number };
} | null {
  const s = estadoAcuerdo.trim().toLowerCase();
  if (s.includes('pago realizado')) {
    return {
      bg: { red: 0.82, green: 0.98, blue: 0.9 }, // #D1FAE5
      fg: { red: 0.02, green: 0.37, blue: 0.27 }, // #065F46
    };
  }
  if (s.includes('pendiente')) {
    return {
      bg: { red: 1.0, green: 0.95, blue: 0.78 }, // #FEF3C7
      fg: { red: 0.57, green: 0.25, blue: 0.05 }, // #92400E
    };
  }
  if (s.includes('acepta')) {
    return {
      bg: { red: 0.86, green: 0.92, blue: 1.0 }, // #DBEAFE
      fg: { red: 0.12, green: 0.25, blue: 0.69 }, // #1E40AF
    };
  }
  return null;
}

async function resolveSheetIdByName(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
): Promise<number | null> {
  try {
    const meta = await fetchSpreadsheetMeta(accessToken, spreadsheetId);
    const match = meta.sheets.find((s) => s.title === sheetName);
    return typeof match?.sheetId === 'number' ? match.sheetId : null;
  } catch {
    return null;
  }
}

async function applyRowFormatByStatus(
  accessToken: string,
  spreadsheetId: string,
  sheetId: number,
  targetRow: number,
  templateRow: number | null,
  estadoAcuerdo: string,
): Promise<boolean> {
  const requests: Record<string, unknown>[] = [];

  if (templateRow !== null && templateRow !== targetRow) {
    requests.push({
      copyPaste: {
        source: {
          sheetId,
          startRowIndex: templateRow - 1,
          endRowIndex: templateRow,
          startColumnIndex: 0,
          endColumnIndex: 9, // A:I (format only — never overwrites values/formulas in H or J:O)
        },
        destination: {
          sheetId,
          startRowIndex: targetRow - 1,
          endRowIndex: targetRow,
          startColumnIndex: 0,
          endColumnIndex: 9,
        },
        pasteType: 'PASTE_FORMAT',
        pasteOrientation: 'NORMAL',
      },
    });
    requests.push({
      copyPaste: {
        source: {
          sheetId,
          startRowIndex: templateRow - 1,
          endRowIndex: templateRow,
          startColumnIndex: 5,
          endColumnIndex: 6, // Col F dropdown validation
        },
        destination: {
          sheetId,
          startRowIndex: targetRow - 1,
          endRowIndex: targetRow,
          startColumnIndex: 5,
          endColumnIndex: 6,
        },
        pasteType: 'PASTE_DATA_VALIDATION',
        pasteOrientation: 'NORMAL',
      },
    });
  } else {
    const colors = getStatusColorRgb(estadoAcuerdo);
    if (!colors) return false;
    requests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: targetRow - 1,
          endRowIndex: targetRow,
          startColumnIndex: 5,
          endColumnIndex: 6, // Col F
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: colors.bg,
            textFormat: {
              foregroundColor: colors.fg,
              bold: true,
            },
          },
        },
        fields: 'userEnteredFormat.backgroundColor,userEnteredFormat.textFormat(foregroundColor,bold)',
      },
    });
  }

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests }),
    },
  );
  return res.ok;
}

/**
 * Reads A:I to locate the exact next empty row (immune to row gaps like row 445
 * and pre-filled J:O formula columns), writes A:G and I via batchUpdate
 * so column H values and columns J:O are NEVER included or modified, and then
 * clones the visual format (PASTE_FORMAT) from the latest row matching the same
 * Estado del Acuerdo (yellow/green/blue) without altering values or formulas.
 */
export async function appendSheetRowAtoI(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  row: SheetsRowAtoI,
  sheetId?: number,
): Promise<{
  updatedRange: string;
  rowNumber: number;
  rowUrl: string;
  formatCopiedFromRow: number | null;
}> {
  const quoted = quoteSheetName(sheetName);
  const readRange = `${quoted}!A:I`;
  const readUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${encodeURIComponent(readRange)}?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE`;

  const readResponse = await fetch(readUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!readResponse.ok) {
    throw await parseSheetsError(
      readResponse,
      'No se pudo revisar la última fila de la hoja de cálculo.',
    );
  }

  const readData = (await readResponse.json()) as {
    values?: unknown[][];
  };

  const targetRow = findNextWritableRowNumber(readData.values);
  const templateRow = findTemplateRowForStatus(readData.values, row[5]);
  const rangeAG = `${quoted}!A${targetRow}:G${targetRow}`;
  const rangeI = `${quoted}!I${targetRow}`;

  const writeUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values:batchUpdate`;

  const writeResponse = await fetch(writeUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: [
        {
          range: rangeAG,
          majorDimension: 'ROWS',
          values: [[row[0], row[1], row[2], row[3], row[4], row[5], row[6]]],
        },
        {
          range: rangeI,
          majorDimension: 'ROWS',
          values: [[row[8]]],
        },
      ],
    }),
  });

  if (!writeResponse.ok) {
    throw await parseSheetsError(writeResponse, 'No se pudo guardar la fila en Google Sheets.');
  }

  const writeData = (await writeResponse.json()) as {
    totalUpdatedCells?: number;
  };

  if (typeof writeData.totalUpdatedCells === 'number' && writeData.totalUpdatedCells === 0) {
    throw new SheetsApiError(
      'Google Sheets respondió sin actualizar celdas. Verifica que la pestaña no esté protegida.',
      500,
      false,
    );
  }

  const resolvedSheetId =
    typeof sheetId === 'number'
      ? sheetId
      : await resolveSheetIdByName(accessToken, spreadsheetId, sheetName);

  let formatCopiedFromRow: number | null = null;
  if (typeof resolvedSheetId === 'number') {
    try {
      const ok = await applyRowFormatByStatus(
        accessToken,
        spreadsheetId,
        resolvedSheetId,
        targetRow,
        templateRow,
        row[5],
      );
      if (ok && templateRow !== null) {
        formatCopiedFromRow = templateRow;
      }
    } catch {
      // Values are already saved safely; ignore non-fatal format errors.
    }
  }

  return {
    updatedRange: `${quoted}!A${targetRow}:I${targetRow}`,
    rowNumber: targetRow,
    rowUrl: buildSpreadsheetRowUrl(spreadsheetId, targetRow, resolvedSheetId ?? sheetId),
    formatCopiedFromRow,
  };
}

// ---------------------------------------------------------------------------
// Motor Adaptativo de Seguimiento por Formato (Schema Auto-Detection)
// ---------------------------------------------------------------------------

export type TrackingFieldKey =
  | 'fechaGestion'
  | 'contrato'
  | 'nombreCliente'
  | 'telefono'
  | 'canalGestion'
  | 'estadoAcuerdo'
  | 'fechaLimitePago'
  | 'observaciones'
  | 'asesor'
  | 'cuotaActual'
  | 'cuotaNueva'
  | 'mesesAcuerdo'
  | 'descuento'
  | 'totalAPagar'
  | 'saldoActual'
  | 'vigenciaBase'
  | 'quedaAlDiaHasta'
  | 'diasMora'
  | 'linkComprobante'
  | 'skip';

export type SheetDatePattern = 'DD/MM/YY' | 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'DD-MM-YY';

export interface TrackingFieldMeta {
  key: TrackingFieldKey;
  label: string;
  multiline?: boolean;
  mono?: boolean;
  defaultProtected?: boolean;
}

export const TRACKING_FIELD_OPTIONS: readonly TrackingFieldMeta[] = [
  { key: 'fechaGestion', label: 'Fecha de gestión', mono: true },
  { key: 'contrato', label: 'Número de contrato', mono: true },
  { key: 'nombreCliente', label: 'Nombre del cliente' },
  { key: 'telefono', label: 'Teléfono / Celular', mono: true },
  { key: 'canalGestion', label: 'Canal de gestión' },
  { key: 'estadoAcuerdo', label: 'Estado del acuerdo / gestión' },
  { key: 'fechaLimitePago', label: 'Fecha límite de pago', mono: true },
  { key: 'observaciones', label: 'Observaciones / Tipificación', multiline: true, mono: true },
  { key: 'asesor', label: 'Asesor / Responsable' },
  { key: 'cuotaActual', label: 'Cuota actual (antes)', mono: true },
  { key: 'cuotaNueva', label: 'Cuota nueva (después)', mono: true },
  { key: 'mesesAcuerdo', label: 'Meses / Cuotas del acuerdo', mono: true },
  { key: 'descuento', label: 'Descuento aplicado', mono: true },
  { key: 'totalAPagar', label: 'Total a pagar / Valor acuerdo', mono: true },
  { key: 'saldoActual', label: 'Saldo actual / Mora', mono: true },
  { key: 'vigenciaBase', label: 'Vigencia base', mono: true },
  { key: 'quedaAlDiaHasta', label: 'Queda al día hasta', mono: true },
  { key: 'diasMora', label: 'Días de mora / atraso', mono: true },
  { key: 'linkComprobante', label: 'Comprobante / Link (protegida)', defaultProtected: true },
  { key: 'skip', label: 'No escribir (omitir)' },
] as const;

export interface DetectedSheetColumn {
  colIndex: number; // 0-based
  colLetter: string; // 'A', 'B', ..., 'AA'
  header: string;
  fieldKey: TrackingFieldKey;
  autoProtected: boolean;
  protectedReason?: 'formula' | 'comprobante' | 'unmapped';
  dropdownOptions: string[];
  sampleValues: string[];
}

export interface SheetSchema {
  spreadsheetId: string;
  sheetName: string;
  sheetId?: number;
  headerRowNumber: number; // 1-based
  columns: DetectedSheetColumn[];
  datePattern: SheetDatePattern;
  channelLabels: {
    whatsapp: string;
    phone: string;
  };
  statusOptions: string[];
  isFallbackDefault: boolean;
  inspectedAt: number;
}

export interface SheetTrackingContext {
  kind: 'agreement' | 'no_agreement';
  today: Date;
  contrato: string;
  nombreCliente: string;
  telefono: string;
  isWhatsApp: boolean;
  fechaLimiteIsoOrPrefix: string; // DD-MM-AA or YYYY-MM-DD or ''
  observaciones: string;
  asesor: string;
  cuotaActual: number | null;
  cuotaNueva: number | null;
  mesesAcuerdo: number | null;
  descuentoPercent: number | null;
  totalAPagar: number | null;
  saldoActual: number | null;
  vigenciaBaseIso: string;
  quedaAlDiaIso: string;
  diasMora: number | null;
}

export interface AdaptiveDraftCell {
  colIndex: number;
  colLetter: string;
  header: string;
  fieldKey: TrackingFieldKey;
  value: string;
  autoProtected: boolean;
  protectedReason?: 'formula' | 'comprobante' | 'unmapped';
  dropdownOptions: string[];
}

const COLUMN_OVERRIDES_KEY = 'jardines_renacer_sheets_col_overrides_v1';

export function colIndexToLetter(index: number): string {
  let num = index + 1;
  let letter = '';
  while (num > 0) {
    const rem = (num - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    num = Math.floor((num - 1) / 26);
  }
  return letter;
}

function normalizeHeaderText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s%°#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyColumnHeader(header: string): TrackingFieldKey {
  const h = normalizeHeaderText(header);
  if (!h) return 'skip';

  // Auto-calculated / reminder / payment-lookup columns must NEVER be overwritten
  if (
    /(recordatorio|alerta|semaforo|mensaje whatsapp|envio whatsapp|link whatsapp|url whatsapp|estado whatsapp|formula|\bfechas\b|valor pagado|cantidad de pago|cantidad pago|cant pago|dias restan|vencido hace)/.test(
      h,
    ) ||
    /^mes$/.test(h)
  ) {
    return 'skip';
  }

  // Link / comprobante (kept protected by default so automatic formulas/links stay intact)
  if (/(comprobante|evidencia|soporte|recibo|link|url|archivo|adjunto)/.test(h)) {
    return 'linkComprobante';
  }

  // Fecha límite / compromiso / promesa de pago
  if (/(limite|compromiso|promesa|plazo|vencimiento|vence|fecha pago|proximo pago|prox pago|fecha de pago)/.test(h)) {
    return 'fechaLimitePago';
  }

  // Fecha de vigencia base vs queda al día hasta
  if (/(al dia hasta|nueva vigencia|queda al dia|proxima vigencia|cubre hasta|cubierto hasta)/.test(h)) {
    return 'quedaAlDiaHasta';
  }
  if (/(vigencia|ultimo pago|fecha corte)/.test(h)) {
    return 'vigenciaBase';
  }

  // Fecha de gestión
  if (/(fecha gestion|fecha contacto|fecha llamada|fecha registro|fecha seguimiento|\bfecha\b|\bdate\b|\bdia\b)/.test(h)) {
    return 'fechaGestion';
  }

  // Contrato / póliza / referencia
  if (/(contrato|poliza|n°|nro|numero cuenta|num cuenta|cuenta|referencia|codigo cliente|id cliente)/.test(h)) {
    return 'contrato';
  }

  // Teléfono / celular (never match reminder/message WhatsApp columns)
  if (
    /(telefono|celular|\bcel\b|\btel\b|movil|numero contacto|contacto tel|phone|numero whatsapp|cel whatsapp|tel whatsapp)/.test(
      h,
    ) ||
    /^whatsapp$/.test(h)
  ) {
    return 'telefono';
  }

  // Nombre del cliente
  if (/(nombre|cliente|titular|afiliado|asociado|razon social|customer)/.test(h)) {
    return 'nombreCliente';
  }

  // Canal de gestión
  if (/(canal|medio|\bvia\b|gestion por|origen|tipo contacto|modalidad)/.test(h)) {
    return 'canalGestion';
  }

  // Observaciones / tipificación / notas
  if (/(observacion|tipificacion|nota|comentario|detalle|descripcion|resumen|argumento|historial|seguimiento texto)/.test(h)) {
    return 'observaciones';
  }

  // Estado del acuerdo / resultado de la gestión
  if (/(estado|estatus|status|resultado|situacion|gestion|respuesta|seguimiento|calificacion)/.test(h)) {
    return 'estadoAcuerdo';
  }

  // Asesor / responsable (note: 'usuario' is double-checked against lookup columns in inspectSheetSchema)
  if (/(asesor|agente|ejecutivo|gestor|responsable|usuario|vendedor|quien gestiona)/.test(h)) {
    return 'asesor';
  }

  // Días de mora / atraso
  if (/(dias mora|dias atraso|dias de mora|dias de atraso|\bmora\b|atraso|vencido)/.test(h)) {
    return 'diasMora';
  }

  // Cuota nueva / después vs cuota actual / antes
  if (/(cuota nueva|cuota despues|cuota 2027|cuota inc|valor despues|nueva cuota|despues)/.test(h)) {
    return 'cuotaNueva';
  }
  if (/(cuota actual|cuota antes|valor cuota|cuota sin inc|cuota base|\bcuota\b|mensualidad)/.test(h)) {
    return 'cuotaActual';
  }

  // Descuento
  if (/(descuento|\bdto\b|dcto|porcentaje|\b%\b)/.test(h)) {
    return 'descuento';
  }

  // Meses / cantidad de cuotas
  if (/(meses|cant cuotas|numero cuotas|n cuotas|cantidad cuotas|plazo meses|num meses)/.test(h)) {
    return 'mesesAcuerdo';
  }

  // Saldo / deuda
  if (/(saldo|deuda|cartera|valor mora|pendiente pagar)/.test(h)) {
    return 'saldoActual';
  }

  // Total / valor acuerdo
  if (/(total|valor acuerdo|monto acuerdo|valor pagar|monto pagar|valor total|\bmonto\b|importe)/.test(h)) {
    return 'totalAPagar';
  }

  return 'skip';
}

export function detectDatePatternFromSamples(samples: string[]): SheetDatePattern {
  let isoCount = 0;
  let fullYearSlashCount = 0;
  let shortYearSlashCount = 0;
  let dashShortCount = 0;

  for (const raw of samples) {
    const s = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) isoCount += 1;
    else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) fullYearSlashCount += 1;
    else if (/^\d{1,2}\/\d{1,2}\/\d{2}$/.test(s)) shortYearSlashCount += 1;
    else if (/^\d{1,2}-\d{1,2}-\d{2}$/.test(s)) dashShortCount += 1;
  }

  if (isoCount >= fullYearSlashCount && isoCount >= shortYearSlashCount && isoCount > 0) {
    return 'YYYY-MM-DD';
  }
  if (fullYearSlashCount > shortYearSlashCount && fullYearSlashCount > 0) {
    return 'DD/MM/YYYY';
  }
  if (dashShortCount > shortYearSlashCount && dashShortCount > 0) {
    return 'DD-MM-YY';
  }
  return 'DD/MM/YY';
}

export function formatDateForSheetPattern(
  date: Date,
  pattern: SheetDatePattern,
): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = String(date.getFullYear());
  const yy = yyyy.slice(-2);

  if (pattern === 'YYYY-MM-DD') return `${yyyy}-${mm}-${dd}`;
  if (pattern === 'DD/MM/YYYY') return `${dd}/${mm}/${yyyy}`;
  if (pattern === 'DD-MM-YY') return `${dd}-${mm}-${yy}`;
  return `${dd}/${mm}/${yy}`;
}

function parseFlexibleDateToDate(raw: string): Date | null {
  const s = raw.trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  m = s.match(/^(\d{2})-(\d{2})-(\d{2})$/);
  if (m) return new Date(2000 + Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  m = s.match(/^(\d{2})\/(\d{2})\/(\d{2})$/);
  if (m) return new Date(2000 + Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return null;
}

function detectChannelLabels(
  dropdownOptions: string[],
  sampleValues: string[],
): { whatsapp: string; phone: string } {
  const pool = [...dropdownOptions, ...sampleValues].map((v) => v.trim()).filter(Boolean);
  let whatsapp = 'WhatsApp';
  let phone = 'Vía Telefónica';

  for (const val of pool) {
    const low = normalizeHeaderText(val);
    if (low === 'whatsapp' || low === 'wpp' || low === 'wa' || low.includes('whatsapp')) {
      whatsapp = val;
      break;
    }
  }
  for (const val of pool) {
    const low = normalizeHeaderText(val);
    if (
      low.includes('telefon') ||
      low.includes('llamada') ||
      low.includes('voz') ||
      low === 'tel'
    ) {
      phone = val;
      break;
    }
  }

  return { whatsapp, phone };
}

export function resolveCoherentStatusOption(
  statusOptions: string[],
  kind: 'agreement' | 'no_agreement',
  observaciones: string,
): string {
  const obsLow = normalizeHeaderText(observaciones);
  const options = statusOptions.filter((o) => o.trim().length > 0);
  if (options.length === 0) {
    if (kind === 'no_agreement' && /ya pag[oó]|pago realizado/.test(obsLow)) {
      return 'Pago Realizado';
    }
    return 'Pendiente Comprobante';
  }

  const findFirstMatching = (regex: RegExp): string | undefined =>
    options.find((opt) => regex.test(normalizeHeaderText(opt)));

  if (kind === 'no_agreement') {
    if (/ya pago|pago realizado|al dia/.test(obsLow)) {
      return (
        findFirstMatching(/pago realizado|pagado|pago|al dia/) ??
        options[0]
      );
    }
    if (/retiro|ya retirado/.test(obsLow)) {
      return findFirstMatching(/retiro|retirado|cancelado|baja/) ?? options[0];
    }
    if (/buzon/.test(obsLow)) {
      return findFirstMatching(/buzon|no contesta|sin contacto|ilocalizado/) ?? options[0];
    }
    if (/no contesta|cuelga/.test(obsLow)) {
      return findFirstMatching(/no contesta|cuelga|sin respuesta|sin contacto|pendiente/) ?? options[0];
    }
    if (/tercero/.test(obsLow)) {
      return findFirstMatching(/tercero|recado|mensaje|seguimiento|pendiente/) ?? options[0];
    }
    return findFirstMatching(/seguimiento|gestion|sin acuerdo|no acepta|pendiente/) ?? options[0];
  }

  // Agreement flow
  if (/pago realizado|comprobante recibido|ya pago/.test(obsLow)) {
    return findFirstMatching(/pago realizado|pagado|confirmado/) ?? options[0];
  }
  return (
    findFirstMatching(/pendiente comprobante|pendiente pago|pendiente/) ??
    findFirstMatching(/acepta|acuerdo|compromiso|promesa/) ??
    options[0]
  );
}

export function loadSheetColumnOverrides(
  spreadsheetId: string,
  sheetName: string,
): Record<number, TrackingFieldKey> {
  try {
    const raw = window.localStorage.getItem(COLUMN_OVERRIDES_KEY);
    if (!raw) return {};
    const all = JSON.parse(raw) as Record<string, Record<string, TrackingFieldKey>>;
    const entry = all[`${spreadsheetId}::${sheetName}`];
    if (!entry) return {};
    const out: Record<number, TrackingFieldKey> = {};
    for (const [k, v] of Object.entries(entry)) {
      const idx = Number(k);
      if (Number.isInteger(idx) && idx >= 0) out[idx] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveSheetColumnOverrides(
  spreadsheetId: string,
  sheetName: string,
  overrides: Record<number, TrackingFieldKey>,
): void {
  try {
    const raw = window.localStorage.getItem(COLUMN_OVERRIDES_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, Record<string, TrackingFieldKey>>) : {};
    const serialized: Record<string, TrackingFieldKey> = {};
    for (const [k, v] of Object.entries(overrides)) {
      serialized[String(k)] = v;
    }
    all[`${spreadsheetId}::${sheetName}`] = serialized;
    window.localStorage.setItem(COLUMN_OVERRIDES_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage restrictions.
  }
}

export function buildFallbackDefaultSchema(
  spreadsheetId: string,
  sheetName: string,
  sheetId?: number,
): SheetSchema {
  const defaults: Array<{ header: string; fieldKey: TrackingFieldKey; protected?: boolean }> = [
    { header: 'Fecha gestión', fieldKey: 'fechaGestion' },
    { header: 'Número de contrato', fieldKey: 'contrato' },
    { header: 'Nombre cliente', fieldKey: 'nombreCliente' },
    { header: 'Teléfono', fieldKey: 'telefono' },
    { header: 'Canal gestión', fieldKey: 'canalGestion' },
    { header: 'Estado del Acuerdo', fieldKey: 'estadoAcuerdo' },
    { header: 'Fecha Límite Pago', fieldKey: 'fechaLimitePago' },
    { header: 'Comprobante (Automática)', fieldKey: 'linkComprobante', protected: true },
    { header: 'Observaciones / Tipificación', fieldKey: 'observaciones' },
  ];
  return {
    spreadsheetId,
    sheetName,
    sheetId,
    headerRowNumber: 1,
    columns: defaults.map((d, i) => ({
      colIndex: i,
      colLetter: colIndexToLetter(i),
      header: d.header,
      fieldKey: d.fieldKey,
      autoProtected: Boolean(d.protected),
      protectedReason: d.protected ? 'comprobante' : undefined,
      dropdownOptions: d.fieldKey === 'estadoAcuerdo' ? [...AGREEMENT_STATUS_OPTIONS] : [],
      sampleValues: [],
    })),
    datePattern: 'DD/MM/YY',
    channelLabels: { whatsapp: 'WhatsApp', phone: 'Vía Telefónica' },
    statusOptions: [...AGREEMENT_STATUS_OPTIONS],
    isFallbackDefault: true,
    inspectedAt: Date.now(),
  };
}

/**
 * Inspects a real Google Sheet tab (headers, formula columns, date pattern,
 * dropdown validations, and recent channel/status conventions) so the app
 * adapts automatically to any advisor's tracking template without breaking
 * formulas or existing formatting.
 */
export async function inspectSheetSchema(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  sheetId?: number,
): Promise<SheetSchema> {
  const quoted = quoteSheetName(sheetName);
  const rangeTop = `${quoted}!A1:Z8`;
  const rangeRecentFormula = `${quoted}!A:Z`;

  const valuesUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values:batchGet?ranges=${encodeURIComponent(rangeTop)}&ranges=${encodeURIComponent(
    rangeRecentFormula,
  )}&valueRenderOption=FORMATTED_VALUE`;

  const formulasUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${encodeURIComponent(rangeRecentFormula)}?valueRenderOption=FORMULA`;

  const [formattedRes, formulaRes] = await Promise.all([
    fetch(valuesUrl, { headers: { Authorization: `Bearer ${accessToken}` } }),
    fetch(formulasUrl, { headers: { Authorization: `Bearer ${accessToken}` } }),
  ]);

  if (!formattedRes.ok) {
    throw await parseSheetsError(
      formattedRes,
      'No se pudo leer el formato de columnas de la hoja.',
    );
  }

  const formattedJson = (await formattedRes.json()) as {
    valueRanges?: Array<{ values?: unknown[][] }>;
  };
  const topRows = formattedJson.valueRanges?.[0]?.values ?? [];
  const allRows = formattedJson.valueRanges?.[1]?.values ?? [];

  let formulaRows: unknown[][] = [];
  if (formulaRes.ok) {
    const formulaJson = (await formulaRes.json()) as { values?: unknown[][] };
    formulaRows = formulaJson.values ?? [];
  }

  // Locate header row within first 6 rows (row with most non-empty text cells)
  let headerRowIdx = 0;
  let bestScore = -1;
  const searchLimit = Math.min(6, topRows.length);
  for (let r = 0; r < searchLimit; r += 1) {
    const row = topRows[r];
    if (!Array.isArray(row)) continue;
    let textCells = 0;
    for (const cell of row) {
      const s = String(cell ?? '').trim();
      if (s && !/^\d+([.,/:-]\d+)*$/.test(s)) textCells += 1;
    }
    if (textCells > bestScore) {
      bestScore = textCells;
      headerRowIdx = r;
    }
  }

  const headerRow = Array.isArray(topRows[headerRowIdx]) ? topRows[headerRowIdx] : [];
  if (headerRow.length === 0 || bestScore < 2) {
    return buildFallbackDefaultSchema(spreadsheetId, sheetName, sheetId);
  }

  // Determine how many columns to consider (up to 26, trailing empty skipped)
  let maxCol = headerRow.length;
  for (let i = maxCol - 1; i >= 0; i -= 1) {
    if (String(headerRow[i] ?? '').trim() !== '') {
      maxCol = i + 1;
      break;
    }
  }
  maxCol = Math.min(26, Math.max(1, maxCol));

  // Take up to the last 25 non-empty data rows for sample/formula inspection
  const dataStartIdx = headerRowIdx + 1;
  const sampleRowIndices: number[] = [];
  for (let i = allRows.length - 1; i >= dataStartIdx && sampleRowIndices.length < 25; i -= 1) {
    const row = allRows[i];
    if (
      Array.isArray(row) &&
      row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '')
    ) {
      sampleRowIndices.push(i);
    }
  }

  // Fetch data validation dropdowns from the latest occupied row (best effort)
  const dropdownMap = new Map<number, string[]>();
  const latestDataRowNum = sampleRowIndices.length > 0 ? sampleRowIndices[0] + 1 : headerRowIdx + 2;
  try {
    const dvRange = `${quoted}!A${latestDataRowNum}:${colIndexToLetter(maxCol - 1)}${latestDataRowNum}`;
    const dvUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}?ranges=${encodeURIComponent(
      dvRange,
    )}&fields=sheets.data.rowData.values.dataValidation(condition)`;
    const dvRes = await fetch(dvUrl, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (dvRes.ok) {
      const dvJson = (await dvRes.json()) as {
        sheets?: Array<{
          data?: Array<{
            rowData?: Array<{
              values?: Array<{
                dataValidation?: {
                  condition?: {
                    type?: string;
                    values?: Array<{ userEnteredValue?: string }>;
                  };
                };
              }>;
            }>;
          }>;
        }>;
      };
      const rowCells = dvJson.sheets?.[0]?.data?.[0]?.rowData?.[0]?.values ?? [];
      rowCells.forEach((cell, idx) => {
        const cond = cell?.dataValidation?.condition;
        if (cond?.type === 'ONE_OF_LIST' && Array.isArray(cond.values)) {
          const opts = cond.values
            .map((v) => String(v.userEnteredValue ?? '').trim())
            .filter(Boolean);
          if (opts.length > 0) dropdownMap.set(idx, opts);
        }
      });
    }
  } catch {
    // Non-fatal; fallback to observed sample values.
  }

  // Detect duplicated headers (e.g., 'Estado del Acuerdo' merged/repeated across A–F)
  const headerCounts = new Map<string, number>();
  for (let c = 0; c < maxCol; c += 1) {
    const norm = normalizeHeaderText(String(headerRow[c] ?? ''));
    if (norm) headerCounts.set(norm, (headerCounts.get(norm) ?? 0) + 1);
  }

  // Detect payment-report lookup block (e.g., USUARIO, VALOR PAGADO, CANTIDAD DE PAGO, MES)
  const hasPaymentLookupBlock = headerRow.some((h) =>
    /(valor pagado|cantidad de pago|cantidad pago|cant pago)/.test(
      normalizeHeaderText(String(h ?? '')),
    ),
  );

  // Detect canonical Jardines A–I layout even when headers A–F are duplicated or blank
  const colGField = maxCol >= 9 ? classifyColumnHeader(String(headerRow[6] ?? '')) : 'skip';
  const colHField = maxCol >= 9 ? classifyColumnHeader(String(headerRow[7] ?? '')) : 'skip';
  const colIField = maxCol >= 9 ? classifyColumnHeader(String(headerRow[8] ?? '')) : 'skip';
  const hasDuplicatedAToF = (() => {
    if (maxCol < 6) return false;
    const norms = new Set<string>();
    for (let i = 0; i < 6; i += 1) {
      norms.add(normalizeHeaderText(String(headerRow[i] ?? '')));
    }
    return norms.size <= 3;
  })();
  const isCanonicalJardinesLayout =
    maxCol >= 9 &&
    colGField === 'fechaLimitePago' &&
    colHField === 'linkComprobante' &&
    colIField === 'observaciones' &&
    hasDuplicatedAToF;

  const canonicalAToFFields: TrackingFieldKey[] = [
    'fechaGestion',
    'contrato',
    'nombreCliente',
    'telefono',
    'canalGestion',
    'estadoAcuerdo',
  ];
  const canonicalAToFLabels = [
    'Fecha Gestión',
    'Número de Contrato',
    'Nombre Cliente',
    'Teléfono',
    'Canal Gestión',
    'Estado del Acuerdo',
  ];

  const classifyColumnBySamples = (samples: string[]): TrackingFieldKey | null => {
    if (samples.length === 0) return null;
    const n = samples.length;
    const ratio = (fn: (s: string) => boolean) =>
      samples.filter((s) => fn(s.trim())).length / n;

    // Formula/reminder/lookup outputs must be protected
    if (
      ratio((s) =>
        /(⚠️|🚨|#n\/a|#ref!|#value!|enviar cobro|acuerdo vencido|acuerdo en \d+|al d[ií]a \(|recordatorio)/i.test(
          s,
        ),
      ) >= 0.4
    ) {
      return 'skip';
    }
    if (
      ratio((s) =>
        /(ver comprobante|downloads\\|descargas\/|\.(jpe?g|png|pdf|webp)$|^https?:\/\/)/i.test(s),
      ) >= 0.4
    ) {
      return 'linkComprobante';
    }
    if (ratio((s) => /^acuerdo de pago|^gesti[oó]n /i.test(s) || s.length >= 45) >= 0.5) {
      return 'observaciones';
    }
    if (
      ratio((s) =>
        /^(pendiente comprobante|pago realizado|acepta acuerdo|sin acuerdo|no contesta|buz[oó]n)/i.test(
          s,
        ),
      ) >= 0.5
    ) {
      return 'estadoAcuerdo';
    }
    if (ratio((s) => /^(whatsapp|v[ií]a telef[oó]nica|llamada|wpp|tel[eé]fono)$/i.test(s)) >= 0.5) {
      return 'canalGestion';
    }
    if (ratio((s) => /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$|^\d{4}-\d{2}-\d{2}$/.test(s)) >= 0.6) {
      return 'fechaGestion';
    }
    if (
      ratio((s) => {
        const digits = s.replace(/\D/g, '');
        return (digits.length === 10 && digits.startsWith('3')) || s.startsWith('@');
      }) >= 0.5
    ) {
      return 'telefono';
    }
    if (
      ratio((s) =>
        /^\d{4,10}$/.test(s) ||
        /^\d{2}CI-\d+$/i.test(s) ||
        /^(VC|JR|RM)\d+$/i.test(s),
      ) >= 0.5
    ) {
      return 'contrato';
    }
    if (
      ratio((s) =>
        /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(\s+[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+){1,5}$/.test(s),
      ) >= 0.5
    ) {
      return 'nombreCliente';
    }
    return null;
  };

  const overrides = loadSheetColumnOverrides(spreadsheetId, sheetName);
  const columns: DetectedSheetColumn[] = [];
  const usedFields = new Set<TrackingFieldKey>();

  for (let c = 0; c < maxCol; c += 1) {
    const rawHeader = String(headerRow[c] ?? '').trim();
    const normHeader = normalizeHeaderText(rawHeader);
    const isDuplicateHeader = normHeader.length > 0 && (headerCounts.get(normHeader) ?? 0) > 1;
    const header =
      isCanonicalJardinesLayout && c < 6 && isDuplicateHeader
        ? canonicalAToFLabels[c]
        : rawHeader;

    const samples = sampleRowIndices
      .map((r) => String(allRows[r]?.[c] ?? '').trim())
      .filter(Boolean);

    // Check if column is formula-driven across recent rows
    let formulaHits = 0;
    for (const r of sampleRowIndices) {
      const rawVal = formulaRows[r]?.[c];
      if (typeof rawVal === 'string' && rawVal.startsWith('=')) {
        formulaHits += 1;
      }
    }
    const isFormulaCol = formulaHits >= 1 && sampleRowIndices.length > 0;
    const isReminderOrLookupHeader =
      /(recordatorio|alerta|semaforo|mensaje whatsapp|envio whatsapp|link whatsapp|url whatsapp|estado whatsapp|formula|\bfechas\b|valor pagado|cantidad de pago|cantidad pago|cant pago)/.test(
        normHeader,
      ) ||
      /^mes$/.test(normHeader) ||
      (normHeader === 'usuario' && hasPaymentLookupBlock);
    const sampleGuess = classifyColumnBySamples(samples);
    const isLookupSampleCol =
      sampleGuess === 'skip' &&
      samples.some((s) =>
        /(⚠️|🚨|#n\/a|#ref!|#value!|enviar cobro|acuerdo vencido|acuerdo en \d+|al d[ií]a \()/i.test(
          s,
        ),
      );

    let fieldKey: TrackingFieldKey;
    if (overrides[c] !== undefined) {
      fieldKey = overrides[c];
    } else if (isFormulaCol || isReminderOrLookupHeader || isLookupSampleCol) {
      fieldKey = 'skip';
    } else if (isCanonicalJardinesLayout && c < 6) {
      fieldKey = canonicalAToFFields[c];
    } else if (isDuplicateHeader || !normHeader) {
      const inferred = sampleGuess ?? 'skip';
      if (inferred !== 'skip' && inferred !== 'linkComprobante' && usedFields.has(inferred)) {
        fieldKey = 'skip';
      } else {
        fieldKey = inferred;
      }
    } else {
      const guessed = classifyColumnHeader(rawHeader);
      // Avoid mapping two columns to the exact same canonical field unless user overrides
      if (guessed !== 'skip' && guessed !== 'linkComprobante' && usedFields.has(guessed)) {
        fieldKey = 'skip';
      } else {
        fieldKey = guessed;
      }
    }

    if (fieldKey !== 'skip' && fieldKey !== 'linkComprobante') {
      usedFields.add(fieldKey);
    }

    const dropdownOptions = dropdownMap.get(c) ?? [];
    const protectedAsFormula =
      isFormulaCol ||
      (overrides[c] === undefined && (isReminderOrLookupHeader || isLookupSampleCol));
    const autoProtected =
      protectedAsFormula ||
      fieldKey === 'linkComprobante' ||
      (fieldKey === 'skip' && overrides[c] === undefined);

    const protectedReason: DetectedSheetColumn['protectedReason'] = protectedAsFormula
      ? 'formula'
      : fieldKey === 'linkComprobante'
        ? 'comprobante'
        : fieldKey === 'skip'
          ? 'unmapped'
          : undefined;

    columns.push({
      colIndex: c,
      colLetter: colIndexToLetter(c),
      header: header || `Columna ${colIndexToLetter(c)}`,
      fieldKey,
      autoProtected,
      protectedReason,
      dropdownOptions,
      sampleValues: samples.slice(0, 8),
    });
  }

  // Detect global date pattern from date-like columns
  const dateSamples = columns
    .filter((col) =>
      col.fieldKey === 'fechaGestion' ||
      col.fieldKey === 'fechaLimitePago' ||
      col.fieldKey === 'vigenciaBase' ||
      col.fieldKey === 'quedaAlDiaHasta',
    )
    .flatMap((col) => col.sampleValues);
  const datePattern = detectDatePatternFromSamples(dateSamples);

  // Detect channel labels from channel column
  const channelCol = columns.find((col) => col.fieldKey === 'canalGestion');
  const channelLabels = detectChannelLabels(
    channelCol?.dropdownOptions ?? [],
    channelCol?.sampleValues ?? [],
  );

  // Collect status options (dropdown takes priority; fallback to distinct recent values)
  const statusCol = columns.find((col) => col.fieldKey === 'estadoAcuerdo');
  let statusOptions: string[] = [];
  if (statusCol) {
    if (statusCol.dropdownOptions.length > 0) {
      statusOptions = statusCol.dropdownOptions;
    } else if (statusCol.sampleValues.length > 0) {
      const seen = new Set<string>();
      for (const s of statusCol.sampleValues) {
        if (!seen.has(s)) {
          seen.add(s);
          statusOptions.push(s);
        }
      }
    }
    // Guarantee the 3 standard options if sheet uses none yet
    if (statusOptions.length === 0) {
      statusOptions = [...AGREEMENT_STATUS_OPTIONS];
    }
  } else {
    statusOptions = [...AGREEMENT_STATUS_OPTIONS];
  }

  return {
    spreadsheetId,
    sheetName,
    sheetId,
    headerRowNumber: headerRowIdx + 1,
    columns,
    datePattern,
    channelLabels,
    statusOptions,
    isFallbackDefault: false,
    inspectedAt: Date.now(),
  };
}

function formatCopInteger(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '';
  return `$${new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(val))}`;
}

export function buildAdaptiveDraftCells(
  schema: SheetSchema,
  ctx: SheetTrackingContext,
): AdaptiveDraftCell[] {
  const isNoAgreement = ctx.kind === 'no_agreement';
  const deadlineDate = parseFlexibleDateToDate(ctx.fechaLimiteIsoOrPrefix);
  const vigenciaDate = parseFlexibleDateToDate(ctx.vigenciaBaseIso);
  const paidThroughDate = parseFlexibleDateToDate(ctx.quedaAlDiaIso);
  const coherentStatus = resolveCoherentStatusOption(
    schema.statusOptions,
    ctx.kind,
    ctx.observaciones,
  );

  const valueForField = (key: TrackingFieldKey): string => {
    switch (key) {
      case 'fechaGestion':
        return formatDateForSheetPattern(ctx.today, schema.datePattern);
      case 'contrato':
        return ctx.contrato.trim();
      case 'nombreCliente':
        return ctx.nombreCliente.trim();
      case 'telefono':
        return ctx.telefono.trim();
      case 'canalGestion':
        return ctx.isWhatsApp ? schema.channelLabels.whatsapp : schema.channelLabels.phone;
      case 'estadoAcuerdo':
        return coherentStatus;
      case 'fechaLimitePago':
        return !isNoAgreement && deadlineDate
          ? formatDateForSheetPattern(deadlineDate, schema.datePattern)
          : '';
      case 'observaciones':
        return ctx.observaciones.trim();
      case 'asesor':
        return ctx.asesor.trim();
      case 'cuotaActual':
        return formatCopInteger(ctx.cuotaActual);
      case 'cuotaNueva':
        return formatCopInteger(ctx.cuotaNueva);
      case 'mesesAcuerdo':
        return !isNoAgreement && ctx.mesesAcuerdo !== null ? String(ctx.mesesAcuerdo) : '';
      case 'descuento':
        return !isNoAgreement && ctx.descuentoPercent !== null && ctx.descuentoPercent > 0
          ? `${ctx.descuentoPercent}%`
          : !isNoAgreement && ctx.mesesAcuerdo !== null
            ? '0%'
            : '';
      case 'totalAPagar':
        return !isNoAgreement ? formatCopInteger(ctx.totalAPagar) : '';
      case 'saldoActual':
        return formatCopInteger(ctx.saldoActual);
      case 'vigenciaBase':
        return vigenciaDate ? formatDateForSheetPattern(vigenciaDate, schema.datePattern) : '';
      case 'quedaAlDiaHasta':
        return !isNoAgreement && paidThroughDate
          ? formatDateForSheetPattern(paidThroughDate, schema.datePattern)
          : '';
      case 'diasMora':
        return ctx.diasMora !== null && Number.isFinite(ctx.diasMora) ? String(ctx.diasMora) : '';
      case 'linkComprobante':
      case 'skip':
      default:
        return '';
    }
  };

  return schema.columns.map((col) => ({
    colIndex: col.colIndex,
    colLetter: col.colLetter,
    header: col.header,
    fieldKey: col.fieldKey,
    value: col.autoProtected ? '' : valueForField(col.fieldKey),
    autoProtected: col.autoProtected,
    protectedReason: col.protectedReason,
    dropdownOptions:
      col.fieldKey === 'estadoAcuerdo'
        ? schema.statusOptions
        : col.dropdownOptions,
  }));
}

export async function appendAdaptiveSheetRow(
  accessToken: string,
  schema: SheetSchema,
  cells: AdaptiveDraftCell[],
): Promise<{
  updatedRange: string;
  rowNumber: number;
  rowUrl: string;
  formatCopiedFromRow: number | null;
  writtenColumnsCount: number;
  statusUsed: string;
}> {
  const quoted = quoteSheetName(schema.sheetName);
  const writableCells = cells
    .filter((c) => !c.autoProtected && c.fieldKey !== 'skip')
    .sort((a, b) => a.colIndex - b.colIndex);

  if (writableCells.length === 0) {
    throw new SheetsApiError(
      'No hay columnas editables mapeadas para guardar. Ajusta el mapeo de columnas primero.',
      400,
      false,
    );
  }

  const maxColIndex = Math.max(...schema.columns.map((c) => c.colIndex), ...writableCells.map((c) => c.colIndex));
  const lastColLetter = colIndexToLetter(maxColIndex);
  const readRange = `${quoted}!A:${lastColLetter}`;

  const readRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      schema.spreadsheetId,
    )}/values/${encodeURIComponent(readRange)}?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );

  if (!readRes.ok) {
    throw await parseSheetsError(
      readRes,
      'No se pudo revisar la última fila de la hoja de cálculo.',
    );
  }

  const readJson = (await readRes.json()) as { values?: unknown[][] };
  const allRows = readJson.values ?? [];

  // Only inspect mapped writable columns when finding the next truly empty row
  // (immune to pre-filled formulas in protected columns).
  let lastOccupiedRow = schema.headerRowNumber;
  for (let r = schema.headerRowNumber; r < allRows.length; r += 1) {
    const row = allRows[r];
    if (!Array.isArray(row)) continue;
    const hasContent = writableCells.some((c) => {
      const cell = row[c.colIndex];
      return cell !== null && cell !== undefined && String(cell).trim() !== '';
    });
    if (hasContent) lastOccupiedRow = r + 1;
  }
  const targetRow = lastOccupiedRow + 1;

  // Find latest row matching the chosen status (for cloning visual format & dropdown)
  const statusCell = writableCells.find((c) => c.fieldKey === 'estadoAcuerdo');
  const statusUsed = statusCell?.value.trim() ?? '';
  let templateRow: number | null = null;
  if (statusCell && statusUsed) {
    const targetLow = normalizeHeaderText(statusUsed);
    for (let r = allRows.length - 1; r >= schema.headerRowNumber; r -= 1) {
      const cellVal = normalizeHeaderText(String(allRows[r]?.[statusCell.colIndex] ?? ''));
      if (cellVal && cellVal === targetLow) {
        templateRow = r + 1;
        break;
      }
    }
  }

  // Group contiguous writable columns into minimal ranges so protected columns are NEVER written
  const writeData: Array<{ range: string; majorDimension: 'ROWS'; values: string[][] }> = [];
  let segStart = 0;
  while (segStart < writableCells.length) {
    let segEnd = segStart;
    while (
      segEnd + 1 < writableCells.length &&
      writableCells[segEnd + 1].colIndex === writableCells[segEnd].colIndex + 1
    ) {
      segEnd += 1;
    }
    const startCol = colIndexToLetter(writableCells[segStart].colIndex);
    const endCol = colIndexToLetter(writableCells[segEnd].colIndex);
    const range =
      startCol === endCol
        ? `${quoted}!${startCol}${targetRow}`
        : `${quoted}!${startCol}${targetRow}:${endCol}${targetRow}`;
    writeData.push({
      range,
      majorDimension: 'ROWS',
      values: [writableCells.slice(segStart, segEnd + 1).map((c) => c.value.trim())],
    });
    segStart = segEnd + 1;
  }

  const writeRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      schema.spreadsheetId,
    )}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: writeData,
      }),
    },
  );

  if (!writeRes.ok) {
    throw await parseSheetsError(writeRes, 'No se pudo guardar la fila en Google Sheets.');
  }

  const resolvedSheetId =
    typeof schema.sheetId === 'number'
      ? schema.sheetId
      : await resolveSheetIdByName(accessToken, schema.spreadsheetId, schema.sheetName);

  // Clone format (and dropdown validation on status/channel columns) cleanly without overwriting values
  let formatCopiedFromRow: number | null = null;
  if (typeof resolvedSheetId === 'number') {
    try {
      const requests: Record<string, unknown>[] = [];
      if (templateRow !== null && templateRow !== targetRow) {
        requests.push({
          copyPaste: {
            source: {
              sheetId: resolvedSheetId,
              startRowIndex: templateRow - 1,
              endRowIndex: templateRow,
              startColumnIndex: 0,
              endColumnIndex: maxColIndex + 1,
            },
            destination: {
              sheetId: resolvedSheetId,
              startRowIndex: targetRow - 1,
              endRowIndex: targetRow,
              startColumnIndex: 0,
              endColumnIndex: maxColIndex + 1,
            },
            pasteType: 'PASTE_FORMAT',
            pasteOrientation: 'NORMAL',
          },
        });
        if (statusCell) {
          requests.push({
            copyPaste: {
              source: {
                sheetId: resolvedSheetId,
                startRowIndex: templateRow - 1,
                endRowIndex: templateRow,
                startColumnIndex: statusCell.colIndex,
                endColumnIndex: statusCell.colIndex + 1,
              },
              destination: {
                sheetId: resolvedSheetId,
                startRowIndex: targetRow - 1,
                endRowIndex: targetRow,
                startColumnIndex: statusCell.colIndex,
                endColumnIndex: statusCell.colIndex + 1,
              },
              pasteType: 'PASTE_DATA_VALIDATION',
              pasteOrientation: 'NORMAL',
            },
          });
        }
      } else if (statusCell && statusUsed) {
        const colors = getStatusColorRgb(statusUsed);
        if (colors) {
          requests.push({
            repeatCell: {
              range: {
                sheetId: resolvedSheetId,
                startRowIndex: targetRow - 1,
                endRowIndex: targetRow,
                startColumnIndex: statusCell.colIndex,
                endColumnIndex: statusCell.colIndex + 1,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: colors.bg,
                  textFormat: { foregroundColor: colors.fg, bold: true },
                },
              },
              fields:
                'userEnteredFormat.backgroundColor,userEnteredFormat.textFormat(foregroundColor,bold)',
            },
          });
        }
      }

      if (requests.length > 0) {
        const fmtRes = await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
            schema.spreadsheetId,
          )}:batchUpdate`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ requests }),
          },
        );
        if (fmtRes.ok && templateRow !== null) {
          formatCopiedFromRow = templateRow;
        }
      }
    } catch {
      // Values already saved safely.
    }
  }

  return {
    updatedRange: `${quoted}!A${targetRow}:${lastColLetter}${targetRow}`,
    rowNumber: targetRow,
    rowUrl: buildSpreadsheetRowUrl(
      schema.spreadsheetId,
      targetRow,
      resolvedSheetId ?? schema.sheetId,
    ),
    formatCopiedFromRow,
    writtenColumnsCount: writableCells.length,
    statusUsed,
  };
}
