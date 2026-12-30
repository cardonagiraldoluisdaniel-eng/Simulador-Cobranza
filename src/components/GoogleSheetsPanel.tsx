import { useEffect, useState } from 'react';
import {
  Check,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Table2,
  X,
  AlertCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  TRACKING_FIELD_OPTIONS,
  type AdaptiveDraftCell,
  type SheetSchema,
  type SheetsPreferences,
  type TrackingFieldKey,
} from '../utils/googleSheets';

function GoogleSignInButton({
  onClick,
  disabled,
  loading,
}: {
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className="gsi-material-button inline-flex items-center justify-center gap-3 h-10 px-4 rounded-md border border-[#747775] bg-white hover:bg-[#f8fafd] active:bg-[#e9eef6] disabled:opacity-60 disabled:cursor-not-allowed text-[#1f1f1f] text-sm font-medium shadow-sm transition-colors cursor-pointer"
    >
      <span className="w-5 h-5 shrink-0 flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" aria-hidden="true" />
        ) : (
          <svg
            version="1.1"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 48 48"
            style={{ display: 'block', width: 18, height: 18 }}
            aria-hidden="true"
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
            <path fill="none" d="M0 0h48v48H0z" />
          </svg>
        )}
      </span>
      <span className="whitespace-nowrap">
        {loading ? 'Conectando...' : 'Sign in with Google'}
      </span>
    </button>
  );
}

interface GoogleSheetsConfigModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  needsAuth: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  onSignIn: () => void;
  onLogout: () => void;
  prefs: SheetsPreferences | null;
  sheetNames: string[];
  loadingMeta: boolean;
  metaError: string | null;
  onLoadSpreadsheet: (urlOrId: string) => void;
  onSelectSheetName: (sheetName: string) => void;
  advisorName?: string;
  onChangeAdvisorName?: (next: string) => void;
  hasPendingDraft: boolean;
  onContinueToDraft: () => void;
}

export function GoogleSheetsConfigModal({
  open,
  onClose,
  user,
  needsAuth,
  isSigningIn,
  authNotice,
  onSignIn,
  onLogout,
  prefs,
  sheetNames,
  loadingMeta,
  metaError,
  onLoadSpreadsheet,
  onSelectSheetName,
  advisorName = '',
  onChangeAdvisorName,
  hasPendingDraft,
  onContinueToDraft,
}: GoogleSheetsConfigModalProps) {
  const [urlInput, setUrlInput] = useState(prefs?.spreadsheetId ?? '');

  useEffect(() => {
    if (open && prefs?.spreadsheetId && !urlInput) {
      setUrlInput(prefs.spreadsheetId);
    }
  }, [open, prefs?.spreadsheetId, urlInput]);

  if (!open) return null;

  const isConnected = !needsAuth && user !== null;
  const isReady = isConnected && Boolean(prefs?.spreadsheetId && prefs?.sheetName);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheets-config-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#0F2942] text-white">
          <div className="flex items-center gap-2 min-w-0">
            <Table2 className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
            <h2 id="sheets-config-title" className="text-sm font-bold truncate">
              Conectar con Google Sheets
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-1 rounded-md text-blue-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!isConnected ? (
            <div className="space-y-4">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 space-y-2">
                <p className="text-sm font-semibold text-[#0F2942]">
                  Guarda tus acuerdos directo en tu hoja de seguimiento
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Al iniciar sesión con tu cuenta de Google, la app detecta automáticamente las{' '}
                  <strong>columnas, fechas, listas desplegables y fórmulas</strong> de tu hoja de
                  seguimiento para llenar cada campo de forma coherente (siempre con tu confirmación
                  previa). Las columnas automáticas o con fórmulas nunca se modifican.
                </p>
              </div>

              {user !== null && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-[#0F2942]">
                  <span className="truncate">
                    Cuenta recordada: <strong>{user.email ?? user.displayName}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 underline cursor-pointer shrink-0"
                  >
                    Usar otra cuenta
                  </button>
                </div>
              )}

              {authNotice && (
                <div
                  role="alert"
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{authNotice}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <GoogleSignInButton onClick={onSignIn} loading={isSigningIn} />
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-emerald-900">
                    Cuenta conectada
                  </p>
                  <p className="text-xs text-emerald-800 truncate">
                    {user.email ?? user.displayName ?? 'Usuario de Google'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-2.5 py-1.5 rounded-md border border-emerald-300 bg-white hover:bg-emerald-100 text-[11px] font-semibold text-emerald-900 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <LogOut className="w-3 h-3" aria-hidden="true" />
                  <span>Desconectar</span>
                </button>
              </div>

              {onChangeAdvisorName && (
                <div className="space-y-1">
                  <label
                    htmlFor="sheets-advisor-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Tu nombre de asesor (se guarda solo en este equipo)
                  </label>
                  <input
                    id="sheets-advisor-name"
                    type="text"
                    value={advisorName}
                    onChange={(e) => onChangeAdvisorName(e.target.value)}
                    placeholder="Ej. María López"
                    className="w-full h-9 rounded-lg border border-slate-300 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-[#163A5F]"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="sheets-url-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Enlace o ID de tu hoja de Google Sheets
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="sheets-url-input"
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="flex-1 min-w-0 h-9 rounded-lg border border-slate-300 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-[#163A5F]"
                  />
                  <button
                    type="button"
                    disabled={loadingMeta || !urlInput.trim()}
                    onClick={() => onLoadSpreadsheet(urlInput)}
                    className="h-9 px-3.5 rounded-lg bg-[#163A5F] hover:bg-[#1E4A75] disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                  >
                    {loadingMeta ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>Cargar pestañas</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Se guarda únicamente la referencia de tu hoja en este navegador; tu sesión de
                  acceso solo vive en memoria mientras tienes la pestaña abierta.
                </p>
              </div>

              {metaError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{metaError}</span>
                </div>
              )}

              {prefs?.spreadsheetTitle && (
                <div className="space-y-2 rounded-lg bg-slate-50 border border-slate-200 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-600">Hoja detectada</span>
                    <span className="text-xs font-bold text-[#0F2942] truncate">
                      {prefs.spreadsheetTitle}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="sheets-tab-select"
                      className="block text-[11px] font-semibold text-slate-700"
                    >
                      Pestaña destino
                    </label>
                    <select
                      id="sheets-tab-select"
                      value={prefs.sheetName}
                      onChange={(e) => onSelectSheetName(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-[#163A5F]"
                    >
                      <option value="">Selecciona una pestaña...</option>
                      {sheetNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    La app lee automáticamente los encabezados, listas desplegables y fórmulas de
                    esta pestaña para ubicar cada dato en su columna correspondiente sin dañar
                    fórmulas.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cerrar
                </button>
                {hasPendingDraft && isReady && (
                  <button
                    type="button"
                    onClick={onContinueToDraft}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Continuar al registro</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function getStatusToneClass(val: string): string {
  const s = val.toLowerCase();
  if (/(pago realizado|pagado|pagó|al día|al dia|confirmado)/.test(s)) {
    return 'bg-emerald-100 border-emerald-400 text-emerald-900';
  }
  if (/(pendiente|espera|seguimiento|buzón|buzon|no contesta)/.test(s)) {
    return 'bg-amber-100 border-amber-400 text-amber-900';
  }
  if (/(retiro|retirado|cancelado|baja|rechaza)/.test(s)) {
    return 'bg-rose-100 border-rose-300 text-rose-900';
  }
  return 'bg-blue-100 border-blue-400 text-blue-900';
}

interface GoogleSheetsAppendModalProps {
  open: boolean;
  onClose: () => void;
  spreadsheetTitle: string;
  sheetName: string;
  schema: SheetSchema | null;
  loadingSchema: boolean;
  onRefreshSchema: () => void;
  cells: AdaptiveDraftCell[];
  onChangeCellValue: (colIndex: number, nextValue: string) => void;
  onChangeColumnMapping: (colIndex: number, nextKey: TrackingFieldKey) => void;
  onConfirm: () => void;
  submitting: boolean;
  errorMessage: string | null;
  needsReauth: boolean;
  isSigningIn: boolean;
  onReauth: () => void;
}

export function GoogleSheetsAppendModal({
  open,
  onClose,
  spreadsheetTitle,
  sheetName,
  schema,
  loadingSchema,
  onRefreshSchema,
  cells,
  onChangeCellValue,
  onChangeColumnMapping,
  onConfirm,
  submitting,
  errorMessage,
  needsReauth,
  isSigningIn,
  onReauth,
}: GoogleSheetsAppendModalProps) {
  const [showMapper, setShowMapper] = useState(false);

  useEffect(() => {
    if (!open) setShowMapper(false);
  }, [open]);

  if (!open) return null;

  const writableCells = cells.filter((c) => !c.autoProtected && c.fieldKey !== 'skip');
  const protectedCells = cells.filter((c) => c.autoProtected || c.fieldKey === 'skip');
  const hasAnyValue = writableCells.some((c) => c.value.trim().length > 0);
  const regularCells = writableCells.filter((c) => c.fieldKey !== 'observaciones');
  const obsCells = writableCells.filter((c) => c.fieldKey === 'observaciones');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheets-append-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#0F2942] text-white shrink-0">
          <div className="min-w-0">
            <h2 id="sheets-append-title" className="text-sm font-bold flex items-center gap-2">
              <Send className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
              <span>Confirmar y guardar en Google Sheets</span>
            </h2>
            <p className="text-[11px] text-blue-100 truncate mt-0.5">
              Destino: <strong>{spreadsheetTitle || 'Tu hoja'}</strong> · Pestaña:{' '}
              <strong>{sheetName}</strong>
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Cerrar confirmación"
            className="p-1 rounded-md text-blue-100 hover:text-white hover:bg-white/10 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {loadingSchema ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-slate-600">
              <Loader2 className="w-6 h-6 animate-spin text-[#163A5F]" aria-hidden="true" />
              <p className="text-xs font-medium">
                Detectando el formato, columnas y fórmulas de tu hoja...
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-lg bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-xs text-[#0F2942] flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-semibold">
                    {schema?.isFallbackDefault
                      ? 'Formato estándar A–I aplicado'
                      : `Formato detectado: ${writableCells.length} columnas`}
                  </span>
                  {protectedCells.length > 0 && (
                    <span className="text-slate-600">
                      {' '}
                      · {protectedCells.length} protegidas
                    </span>
                  )}
                  {schema && !schema.isFallbackDefault && (
                    <span className="text-slate-500"> · Fecha {schema.datePattern}</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setShowMapper((prev) => !prev)}
                    className={`h-7 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      showMapper
                        ? 'bg-[#163A5F] border-[#163A5F] text-white'
                        : 'bg-white border-blue-200 text-[#163A5F] hover:bg-blue-100'
                    }`}
                  >
                    <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
                    <span>Ajustar columnas</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={onRefreshSchema}
                    title="Volver a leer los encabezados y listas de la hoja"
                    className="h-7 w-7 rounded-md border border-blue-200 bg-white hover:bg-blue-100 text-[#163A5F] inline-flex items-center justify-center cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {showMapper && schema && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-700">
                    Mapeo de columnas (se guarda automáticamente para esta pestaña)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                    {schema.columns.map((col) => (
                      <div
                        key={col.colIndex}
                        className="flex items-center gap-2 bg-white border border-slate-200 rounded-md px-2 py-1.5"
                      >
                        <span className="font-mono text-[10px] font-bold text-slate-500 w-5 shrink-0">
                          {col.colLetter}
                        </span>
                        <span
                          className="text-[11px] text-slate-700 truncate flex-1 min-w-0"
                          title={col.header}
                        >
                          {col.header}
                        </span>
                        {col.protectedReason === 'formula' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 shrink-0">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Fórmula
                          </span>
                        ) : (
                          <select
                            aria-label={`Asignar columna ${col.colLetter}`}
                            value={col.fieldKey}
                            onChange={(e) =>
                              onChangeColumnMapping(col.colIndex, e.target.value as TrackingFieldKey)
                            }
                            className="h-7 max-w-[145px] rounded border border-slate-300 bg-white px-1.5 text-[10px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          >
                            {TRACKING_FIELD_OPTIONS.map((opt) => (
                              <option key={opt.key} value={opt.key}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {writableCells.length === 0 ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900">
                  No se identificaron columnas de seguimiento automáticamente. Haz clic en{' '}
                  <strong>Ajustar columnas</strong> para indicar qué dato va en cada columna de tu
                  hoja.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {regularCells.map((cell) => {
                      const isStatus = cell.fieldKey === 'estadoAcuerdo';
                      const hasDropdown =
                        cell.dropdownOptions.length > 0 || isStatus || cell.fieldKey === 'canalGestion';
                      const options =
                        cell.dropdownOptions.length > 0
                          ? cell.dropdownOptions
                          : cell.fieldKey === 'canalGestion'
                            ? [
                                schema?.channelLabels.whatsapp ?? 'WhatsApp',
                                schema?.channelLabels.phone ?? 'Vía Telefónica',
                              ]
                            : [];
                      const isMono =
                        cell.fieldKey === 'fechaGestion' ||
                        cell.fieldKey === 'fechaLimitePago' ||
                        cell.fieldKey === 'contrato' ||
                        cell.fieldKey === 'telefono' ||
                        cell.fieldKey === 'cuotaActual' ||
                        cell.fieldKey === 'cuotaNueva' ||
                        cell.fieldKey === 'totalAPagar' ||
                        cell.fieldKey === 'saldoActual' ||
                        cell.fieldKey === 'vigenciaBase' ||
                        cell.fieldKey === 'quedaAlDiaHasta' ||
                        cell.fieldKey === 'diasMora';

                      return (
                        <div key={cell.colIndex} className="space-y-1">
                          <label className="block text-[11px] font-semibold text-slate-700 truncate">
                            {cell.colLetter} · {cell.header}
                          </label>
                          {hasDropdown && options.length > 0 ? (
                            <select
                              value={cell.value}
                              onChange={(e) => onChangeCellValue(cell.colIndex, e.target.value)}
                              className={`w-full h-9 rounded-lg border px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                                isStatus
                                  ? `font-semibold ${getStatusToneClass(cell.value)}`
                                  : 'bg-white border-slate-300 text-slate-900'
                              }`}
                            >
                              {!options.includes(cell.value) && cell.value && (
                                <option value={cell.value} className="bg-white text-slate-900">
                                  {cell.value}
                                </option>
                              )}
                              {options.map((opt) => (
                                <option
                                  key={opt}
                                  value={opt}
                                  className="bg-white text-slate-900 font-medium"
                                >
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              value={cell.value}
                              onChange={(e) => onChangeCellValue(cell.colIndex, e.target.value)}
                              className={`w-full h-9 rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-[#163A5F] ${
                                isMono ? 'font-mono' : ''
                              }`}
                            />
                          )}
                          {isStatus && (
                            <p className="text-[10px] text-slate-500">
                              Clona el color y formato de la última fila con este estado.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {obsCells.map((cell) => (
                    <div key={cell.colIndex} className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-700">
                        {cell.colLetter} · {cell.header}
                      </label>
                      <textarea
                        rows={3}
                        value={cell.value}
                        onChange={(e) => onChangeCellValue(cell.colIndex, e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-[#163A5F]"
                      />
                    </div>
                  ))}
                </>
              )}

              {protectedCells.length > 0 && (
                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-snug">
                    <strong>No se modifican:</strong>{' '}
                    {protectedCells
                      .map((c) => `${c.colLetter}${c.header ? ` (${c.header})` : ''}`)
                      .join(', ')}
                  </span>
                </div>
              )}
            </>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-900 space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
              {needsReauth && (
                <div>
                  <GoogleSignInButton onClick={onReauth} loading={isSigningIn} />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-200 bg-slate-50 shrink-0">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={submitting || loadingSchema || !hasAnyValue || needsReauth}
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {submitting ? 'Guardando...' : 'Confirmar y guardar en Sheets'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
