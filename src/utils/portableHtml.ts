import { MMASIVOS_BRACKETS } from './calculator';

/**
 * Genera un archivo HTML unico 100% autonomo (sin dependencias externas ni internet)
 * para abrir directamente desde cualquier computador (Linux, Windows o Mac) con doble clic.
 */
export interface PortableHtmlOptions {
  sheetsSpreadsheetId?: string;
  sheetsSpreadsheetTitle?: string;
  sheetsSheetName?: string;
  appOnlineUrl?: string;
}

function safeJsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

export function buildPortableHtmlDocument(options?: PortableHtmlOptions): string {
  const bracketsJson = safeJsonForScript(
    MMASIVOS_BRACKETS.map((b) => ({
      id: b.id,
      rangeLabel: b.rangeLabel,
      rangeNotation: b.rangeNotation,
      percentageLabel: b.percentageLabel,
      rate: b.rate,
    })),
  );
  const initialSheetsConfigJson = safeJsonForScript({
    spreadsheetId: options?.sheetsSpreadsheetId ?? '',
    spreadsheetTitle: options?.sheetsSpreadsheetTitle ?? '',
    sheetName: options?.sheetsSheetName ?? '',
    appOnlineUrl: options?.appOnlineUrl ?? '',
  });

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Simulador de Cobranza (Sin conexión)</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, Ubuntu, Cantarell, "Noto Sans", sans-serif;
      background: #f8fafc;
      color: #0f172a;
      -webkit-font-smoothing: antialiased;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
      font-variant-numeric: tabular-nums;
    }
    .header {
      background: #0f2942;
      color: #ffffff;
      border-bottom: 1px solid #1a3b5c;
    }
    .header-inner {
      max-width: 1152px;
      margin: 0 auto;
      padding: 14px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
    }
    .header h1 {
      margin: 0;
      font-size: 18px;
      font-weight: 700;
      letter-spacing: -0.01em;
      white-space: nowrap;
    }
    .header-actions {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .header-date {
      font-size: 12px;
      color: rgba(219, 234, 254, 0.85);
      white-space: nowrap;
    }
    .btn-header {
      padding: 8px 16px;
      border-radius: 8px;
      background: #1c4670;
      border: 1px solid rgba(147, 197, 253, 0.25);
      color: #ffffff;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .btn-header:hover { background: #245687; }
    .nav-tabs {
      display: inline-flex;
      border-radius: 8px;
      background: #0b1f33;
      border: 1px solid rgba(147, 197, 253, 0.22);
      padding: 2px;
      gap: 2px;
    }
    .nav-tab {
      padding: 6px 12px;
      border-radius: 6px;
      border: none;
      background: transparent;
      color: #dbeafe;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .nav-tab.active { background: #ffffff; color: #0f2942; }
    .container {
      max-width: 1152px;
      margin: 0 auto;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 24px;
      align-items: stretch;
    }
    @media (min-width: 1024px) {
      .grid { grid-template-columns: 1fr 1fr; }
    }
    .card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .card-summary {
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      border-radius: 12px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .section { padding-top: 16px; margin-top: 16px; border-top: 1px solid #e2e8f0; }
    .section-blue { padding-top: 16px; margin-top: 16px; border-top: 1px solid #bfdbfe; }
    .row-between {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 8px;
    }
    .label { font-size: 14px; font-weight: 700; color: #0f172a; }
    .hint { font-size: 12px; color: #64748b; }
    .input-wrap { position: relative; }
    .prefix {
      position: absolute;
      left: 14px;
      top: 50%;
      transform: translateY(-50%);
      font-size: 20px;
      font-weight: 600;
      color: #94a3b8;
      pointer-events: none;
    }
    input[type="text"], input[type="tel"], input[type="date"], input[type="number"] {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      background: #ffffff;
      color: #0f172a;
      font-weight: 600;
      outline: none;
    }
    input:focus {
      border-color: #163a5f;
      box-shadow: 0 0 0 2px rgba(22, 58, 95, 0.2);
    }
    .input-quota {
      width: 100%;
      height: 48px;
      padding: 0 16px 0 36px;
      font-size: 20px;
    }
    .input-quota.error {
      border-color: #ef4444;
      background: rgba(254, 242, 242, 0.5);
    }
    .input-date {
      flex: 1;
      height: 44px;
      padding: 0 12px;
      font-size: 14px;
    }
    .input-months {
      width: 80px;
      height: 36px;
      padding: 0 10px;
      text-align: right;
      font-size: 14px;
    }
    .flex-gap { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .btn-chip {
      padding: 6px 14px;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #334155;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .btn-chip:hover { background: #f8fafc; border-color: #94a3b8; }
    .btn-chip.active {
      background: #163a5f;
      border-color: #163a5f;
      color: #ffffff;
    }
    .btn-secondary {
      height: 44px;
      padding: 0 14px;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #334155;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .btn-copy {
      padding: 8px 14px;
      border-radius: 8px;
      border: none;
      background: #163a5f;
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .btn-copy:hover { background: #1e4a75; }
    .btn-wa {
      padding: 4px 10px;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #334155;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
    }
    .btn-wa:hover { border-color: #10b981; color: #047857; }
    .btn-wa svg { width: 14px; height: 14px; fill: #16a34a; flex-shrink: 0; }
    .btn-wa.active { background: #059669; border-color: #059669; color: #ffffff; }
    .btn-wa.active svg { fill: #ffffff; }
    .wa-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 12px;
      margin-bottom: 14px;
    }
    @media (min-width: 640px) {
      .wa-grid { grid-template-columns: repeat(3, 1fr); }
    }
    .wa-field-label { display: block; font-size: 12px; font-weight: 700; color: #1e293b; margin-bottom: 4px; }
    .wa-input { width: 100%; height: 40px; padding: 0 12px; font-size: 13px; }
    .btn-wa-send {
      padding: 8px 14px;
      border-radius: 8px;
      border: none;
      background: #059669;
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      cursor: pointer;
    }
    .btn-wa-send:hover { background: #047857; }
    .btn-wa-send svg { width: 14px; height: 14px; fill: currentColor; flex-shrink: 0; }
    .btn-wa-disabled {
      padding: 8px 14px;
      border-radius: 8px;
      background: #e2e8f0;
      color: #64748b;
      font-size: 12px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      cursor: not-allowed;
      user-select: none;
    }
    .btn-wa-disabled svg { width: 14px; height: 14px; fill: currentColor; flex-shrink: 0; }
    .error-msg {
      margin-top: 6px;
      font-size: 12px;
      font-weight: 600;
      color: #dc2626;
      display: none;
    }
    .total-figure {
      margin: 6px 0 0;
      font-size: clamp(34px, 4vw, 48px);
      font-weight: 700;
      line-height: 1.05;
      color: #0f2942;
      letter-spacing: -0.02em;
    }
    .unit-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
    }
    .unit-label { font-size: 12px; color: #475569; margin: 0; }
    .unit-val { font-size: 17px; font-weight: 700; color: #0f172a; margin: 4px 0 0; }
    .breakdown-row {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
    }
    .breakdown-title { margin: 0; font-size: 14px; font-weight: 600; color: #0f172a; }
    .breakdown-sub { margin: 2px 0 0; font-size: 12px; color: #475569; }
    .breakdown-val { margin: 0; font-size: 17px; font-weight: 600; color: #0f172a; white-space: nowrap; }
    .alert {
      border-radius: 12px;
      padding: 14px 18px;
      font-size: 13px;
      line-height: 1.5;
    }
    .alert-red { background: #fef2f2; border: 1px solid #fca5a5; color: #7f1d1d; }
    .alert-amber { background: #fffbeb; border: 1px solid #fcd34d; color: #78350f; }
    .alert-info { background: #ffffff; border: 1px solid #e2e8f0; color: #334155; }
    .alert-title { margin: 0 0 4px; font-size: 14px; font-weight: 700; }
    .alert-body { margin: 0; }
    .table-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      overflow: hidden;
    }
    .table-head {
      background: #163a5f;
      color: #ffffff;
      padding: 12px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
      font-weight: 700;
    }
    .table-grid {
      display: grid;
      grid-template-columns: 1fr;
    }
    @media (min-width: 768px) {
      .table-grid { grid-template-columns: 1fr 1fr; }
      .table-col-left { border-right: 1px solid #e2e8f0; }
    }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 10px 20px; font-size: 13px; border-bottom: 1px solid #f1f5f9; }
    tr.active-row { background: #eff6ff; }
    tr.active-row td { color: #0f2942; font-weight: 700; }
    .modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 50;
      background: rgba(15, 23, 42, 0.52);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .modal-box {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      box-shadow: 0 20px 35px rgba(15, 23, 42, 0.25);
      max-width: 680px;
      width: 100%;
      max-height: 90vh;
      overflow-y: auto;
      padding: 20px 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .voice-bar {
      position: sticky;
      top: 0;
      z-index: 30;
      background: rgba(255, 255, 255, 0.96);
      backdrop-filter: blur(6px);
      border-bottom: 1px solid #e2e8f0;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06);
    }
    .voice-bar-inner {
      max-width: 1120px;
      margin: 0 auto;
      padding: 10px 20px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .voice-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .kpi-grid {
      width: 100%;
      min-width: 0;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    @media (min-width: 720px) {
      .kpi-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    }
    .kpi-card {
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      padding: 5px 10px;
      min-width: 0;
    }
    .kpi-card.blue {
      border-color: #bfdbfe;
      background: #eff6ff;
    }
    .kpi-card.green {
      border-color: #a7f3d0;
      background: rgba(236, 253, 245, 0.78);
    }
    .kpi-label {
      display: block;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: #64748b;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .kpi-card.blue .kpi-label { color: #1e3a5f; }
    .kpi-card.green .kpi-label { color: #065f46; }
    .kpi-val {
      display: block;
      font-size: 13px;
      font-weight: 700;
      color: #0f2942;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .kpi-card.green .kpi-val { color: #064e3b; }
    .voice-input {
      flex: 0 1 260px;
      height: 32px;
      padding: 0 10px;
      font-size: 12px;
      font-weight: 500;
    }
    .voice-preview {
      border-radius: 12px;
      border: 1px solid #bfdbfe;
      background: rgba(239, 246, 255, 0.72);
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .voice-preview.warn {
      border-color: #fcd34d;
      background: rgba(255, 251, 235, 0.85);
    }
    .voice-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 10px;
    }
    @media (min-width: 1024px) {
      .voice-grid { grid-template-columns: 1fr 1fr; }
    }
    .voice-json {
      margin: 0;
      background: #0f172a;
      color: #f1f5f9;
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 11px;
      line-height: 1.45;
      overflow-x: auto;
    }
    .badge-status {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 600;
      border: 1px solid #86efac;
      background: #ecfdf5;
      color: #065f46;
    }
    .badge-status.warn {
      border-color: #f59e0b;
      background: #fef3c7;
      color: #78350f;
    }
    .hidden { display: none !important; }
    @media (max-width: 640px) {
      .header-date { display: none; }
      .container { padding: 16px; }
    }
  </style>
</head>
<body>
  <header class="header">
    <div class="header-inner">
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
        <h1>Simulador de Cobranza</h1>
        <nav class="nav-tabs" aria-label="Vistas del simulador">
          <button id="tab-sim" type="button" class="nav-tab active">Simulador</button>
          <button id="tab-offer" type="button" class="nav-tab">Mensaje 3, 6 y 12 cuotas</button>
        </nav>
      </div>
      <div class="header-actions">
        <span id="header-today" class="header-date"></span>
        <button id="btn-header-sheets" type="button" class="btn-header" style="background:#0b1f33;" title="Ver historial, enlace y exportación para Google Sheets">Google Sheets</button>
        <button id="btn-clear" type="button" class="btn-header">Limpiar / Nuevo cliente</button>
      </div>
    </div>
  </header>

  <section class="voice-bar" aria-label="Modo llamada y barra KPI fija">
    <div class="voice-bar-inner">
      <div class="voice-row" style="justify-content:space-between;">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
          <button id="btn-call-start" type="button" class="btn-copy" style="height:34px;padding:0 12px;background:#059669;">Iniciar llamada</button>
          <button id="btn-call-hangup" type="button" class="btn-copy hidden" style="height:34px;padding:0 12px;background:#dc2626;">Colgar</button>
          <button id="btn-call-mute" type="button" class="btn-secondary hidden" style="height:34px;padding:0 10px;background:#163a5f;color:#ffffff;border-color:#163a5f;">Silenciar</button>
          <button id="btn-call-reset" type="button" class="btn-secondary" style="height:34px;padding:0 10px;" title="Reiniciar datos y transcripción para un nuevo cliente sin colgar el micrófono (Alt+N)">Nuevo cliente / Limpiar</button>
          <button id="btn-call-copy-tipi" type="button" class="btn-secondary" style="height:34px;padding:0 10px;background:#eff6ff;color:#163a5f;border-color:rgba(22,58,95,0.3);" title="Copiar tipificación exacta (Alt+C)" disabled>Copiar tipificación</button>
          <button id="btn-call-copy-wa" type="button" class="btn-secondary" style="height:34px;padding:0 10px;background:#ecfdf5;color:#065f46;border-color:#6ee7b7;" title="Copiar mensaje de WhatsApp calculado" disabled>Copiar WhatsApp</button>

          <div id="call-rms-wrap" class="hidden" aria-label="Nivel de voz RMS en tiempo real" style="height:34px;padding:0 8px;border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;display:inline-flex;align-items:center;gap:6px;">
            <span id="call-status-label" style="font-size:11px;font-weight:600;color:#64748b;white-space:nowrap;">En espera</span>
            <div style="width:44px;height:6px;border-radius:999px;background:#e2e8f0;overflow:hidden;">
              <div id="call-rms-bar" style="height:100%;width:0%;background:#94a3b8;transition:width 75ms linear;"></div>
            </div>
            <span id="call-rms-pct" class="mono" style="font-size:10px;font-weight:600;color:#64748b;width:26px;text-align:right;">0%</span>
          </div>
        </div>

        <div id="kpi-ready-badge" style="height:34px;padding:0 10px;border-radius:8px;border:1px solid #fde68a;background:#fffbeb;color:#92400e;display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:600;white-space:nowrap;flex-shrink:0;" title="Falta: ANTES, DESPUÉS, Total a pagar, Fecha de cierre">
          <span id="kpi-ready-dot" style="width:8px;height:8px;border-radius:999px;background:#f59e0b;display:inline-block;"></span>
          <span id="kpi-ready-label">Faltan datos</span>
        </div>
      </div>

      <div id="kpi-sticky-bar" class="kpi-grid" aria-label="Resumen KPI en vivo">
        <div class="kpi-card">
          <span class="kpi-label">Cuota (ANTES → DESPUÉS)</span>
          <span id="kpi-quota-value" class="kpi-val mono">$ —</span>
        </div>
        <div class="kpi-card blue">
          <span class="kpi-label">Total a pagar</span>
          <span id="kpi-grand-total" class="kpi-val mono">$ —</span>
        </div>
        <div class="kpi-card green">
          <span class="kpi-label">Queda al día hasta</span>
          <span id="kpi-paid-through" class="kpi-val mono">—</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Vigencia base</span>
          <span id="kpi-vigency-base" class="kpi-val mono">Sin fecha</span>
        </div>
      </div>

      <div class="voice-row" style="justify-content:space-between;">
        <div style="flex:1 1 280px;min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
          <p id="call-live-caption" class="hidden" style="margin:0;font-size:12px;color:#163a5f;font-weight:500;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:4px 10px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></p>
          <span id="call-latest-summary" style="font-size:12px;color:#64748b;">Escucha continua en español lista; solo verás alertas si existe ambigüedad real.</span>
          <div id="call-active-chips" class="hidden" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;"></div>
        </div>

        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
          <input id="voice-fallback-input" type="text" autocomplete="off" placeholder="Pegado rápido: ej. cuota 38 mil hasta el 10 de octubre" class="voice-input" />
          <button id="btn-voice-analyze" type="button" class="btn-secondary" style="height:32px;padding:0 10px;color:#163a5f;background:#eff6ff;border-color:rgba(22,58,95,0.3);">Capturar</button>
        </div>
      </div>

      <p id="voice-error" role="alert" class="hidden" style="margin:0;font-size:12px;font-weight:600;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:6px 10px;"></p>

      <details id="call-details-accordion" style="border-top:1px solid #f1f5f9;padding-top:4px;">
        <summary id="call-details-summary" style="cursor:pointer;font-size:12px;font-weight:600;color:#163a5f;user-select:none;padding:2px 0;">Ver transcripción / JSON (0)</summary>
        <div style="padding-top:8px;display:flex;flex-direction:column;gap:8px;max-height:55vh;overflow-y:auto;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;font-size:12px;">
            <label style="display:inline-flex;align-items:center;gap:6px;font-weight:600;color:#334155;cursor:pointer;">
              <input id="chk-auto-apply-call" type="checkbox" style="width:15px;height:15px;" />
              <span>Auto-aplicar en llamada (solo si la confianza es alta y sin ambigüedad)</span>
            </label>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
              <button id="btn-call-test-phrases" type="button" class="btn-secondary" style="height:32px;padding:0 10px;">Probar frases</button>
              <label class="btn-secondary" style="height:32px;padding:0 10px;display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                <span>Audio local</span>
                <input id="voice-audio-file" type="file" accept="audio/*" style="display:none;" />
              </label>
            </div>
          </div>

          <div id="call-test-phrases-box" class="hidden" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;">
            <span style="font-size:11px;font-weight:600;color:#64748b;margin-right:4px;">Casos rápidos (Alt+N limpia · Alt+M ×1.000 · Alt+C copia):</span>
            <button type="button" class="btn-secondary btn-quick-test" data-phrase="cuota de 38 y le cubre hasta el 15 de octubre" style="height:26px;padding:0 8px;font-size:11px;">Mora + ×1.000</button>
            <button type="button" class="btn-secondary btn-quick-test" data-phrase="la cuota es de 36.000 y le cubre hasta el 10 de octubre" style="height:26px;padding:0 8px;font-size:11px;">0% por defecto</button>
            <button type="button" class="btn-secondary btn-quick-test" data-phrase="va a pagar por la chancera" style="height:26px;padding:0 8px;font-size:11px;">Canal de pago</button>
            <button type="button" class="btn-secondary btn-quick-test" data-phrase="el valor de su cuota es de 22.000" style="height:26px;padding:0 8px;font-size:11px;">Cambio de cliente</button>
            <button type="button" class="btn-secondary btn-quick-test" data-phrase="quedaría al día hasta el 15 de enero de 2027" style="height:26px;padding:0 8px;font-size:11px;">Cierre (eco)</button>
          </div>

          <div id="voice-audio-wrap" class="hidden" style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;">
            <span id="voice-audio-name" style="font-size:11px;font-weight:600;color:#334155;"></span>
            <audio id="voice-audio-player" controls style="height:32px;flex:1;min-width:220px;"></audio>
          </div>

          <div id="call-buffer-box" class="hidden" style="border:1px solid #e2e8f0;background:#f8fafc;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
              <span id="call-buffer-title" style="font-size:11px;font-weight:700;color:#334155;">Buffer de transcripción de la llamada (0)</span>
              <div style="display:flex;gap:6px;">
                <button id="btn-call-copy-buffer" type="button" class="btn-secondary" style="height:26px;padding:0 10px;font-size:11px;">Copiar buffer</button>
                <button id="btn-call-clear-buffer" type="button" class="btn-secondary" style="height:26px;padding:0 10px;font-size:11px;">Limpiar buffer</button>
              </div>
            </div>
            <pre id="call-buffer-pre" class="mono" style="margin:0;max-height:96px;overflow-y:auto;white-space:pre-wrap;font-size:11px;color:#334155;line-height:1.45;"></pre>
            <details id="call-archive-details" class="hidden" style="border-top:1px solid #e2e8f0;padding-top:6px;">
              <summary id="call-archive-summary" style="cursor:pointer;font-size:11px;font-weight:600;color:#475569;">Historial archivado (0)</summary>
              <pre id="call-archive-pre" class="mono" style="margin:6px 0 0;max-height:96px;overflow-y:auto;white-space:pre-wrap;font-size:10px;color:#64748b;line-height:1.45;"></pre>
            </details>
          </div>

          <div id="call-turns-wrap" class="hidden" style="display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span id="call-turns-title" style="font-size:12px;font-weight:700;color:#0f2942;">Turnos detectados (0)</span>
              <button id="btn-call-clear-turns" type="button" style="border:none;background:none;padding:0;font-size:11px;font-weight:600;color:#475569;text-decoration:underline;cursor:pointer;">Limpiar cola</button>
            </div>
            <div id="call-turns-list" style="display:flex;flex-direction:column;gap:8px;"></div>
          </div>
        </div>
      </details>
    </div>
  </section>

  <main id="view-offer" class="container hidden">
    <div class="grid">
      <section class="card" style="justify-content:flex-start;gap:18px;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
          <div>
            <label for="offer-quota" class="wa-field-label">Valor actual de la cuota ($)</label>
            <div class="input-wrap">
              <span class="prefix mono" style="font-size:15px;left:11px;">$</span>
              <input id="offer-quota" type="text" inputmode="decimal" autocomplete="off" placeholder="Ej. 47.200" class="wa-input mono" style="padding-left:26px;" />
            </div>
          </div>
          <div>
            <label for="offer-vigency" class="wa-field-label">Día de vigencia (opcional)</label>
            <input id="offer-vigency" type="date" class="wa-input mono" />
            <div style="margin-top:5px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;">
              <span id="offer-vigency-sub" class="hint" style="margin:0;">Ingresa fecha para calcular atraso</span>
              <span id="offer-mora-lbl" class="mono" style="font-weight:700;color:#163a5f;white-space:nowrap;">Días de atraso: 0</span>
            </div>
          </div>
        </div>

        <div class="section" style="margin-top:0;">
          <div class="row-between">
            <label for="offer-saldo" class="label">Saldo actual</label>
            <span id="offer-saldo-badge" class="mono hint" style="font-weight:600;color:#163a5f;">Sin saldo</span>
          </div>
          <input id="offer-saldo" type="text" inputmode="decimal" autocomplete="off" placeholder="Ej. 47.200" class="wa-input mono" />
        </div>

        <div class="section" style="margin-top:0;">
          <div class="row-between">
            <span class="label">Pago de 3 cuotas con descuento</span>
            <span id="offer-3-badge" class="mono hint" style="font-weight:600;color:#163a5f;">Omitido</span>
          </div>
          <div id="offer-3-presets" class="flex-gap" style="gap:6px;"></div>
        </div>

        <div class="section" style="margin-top:0;">
          <div class="row-between">
            <span class="label">Pago de 6 cuotas con descuento</span>
            <span id="offer-6-badge" class="mono hint" style="font-weight:600;color:#163a5f;">Omitido</span>
          </div>
          <div id="offer-6-presets" class="flex-gap" style="gap:6px;"></div>
        </div>

        <div class="section" style="margin-top:0;">
          <div class="row-between">
            <span class="label">Pago de 12 cuotas con descuento</span>
            <span id="offer-12-badge" class="mono hint" style="font-weight:600;color:#163a5f;">Omitido</span>
          </div>
          <div id="offer-12-presets" class="flex-gap" style="gap:6px;"></div>
        </div>

        <div class="section" style="margin-top:0;margin-bottom:0;display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div>
            <label for="offer-client-name" class="wa-field-label">Nombre del cliente</label>
            <input id="offer-client-name" type="text" autocomplete="off" placeholder="Ej. Carlos" class="wa-input" />
          </div>
          <div>
            <label for="offer-advisor" class="wa-field-label">Asesor</label>
            <input id="offer-advisor" type="text" placeholder="Tu nombre (se guarda en este equipo)" class="wa-input" />
          </div>
          <div>
            <label for="offer-deadline" class="wa-field-label">Vigente hasta</label>
            <input id="offer-deadline" type="text" value="16 de diciembre" class="wa-input" />
          </div>
          <div>
            <label for="offer-phone" class="wa-field-label">Celular WhatsApp</label>
            <input id="offer-phone" type="tel" inputmode="tel" placeholder="Ej. 300 123 4567" class="wa-input mono" />
            <p id="offer-phone-hint" class="hidden" style="margin:4px 0 0;font-size:11px;font-weight:500;color:#b45309;">Ingresa al menos 10 dígitos (ej. 3001234567).</p>
          </div>
          <div id="offer-contract-wrap" style="grid-column:span 2;">
            <label for="offer-contract" class="wa-field-label">Número de contrato</label>
            <input id="offer-contract" type="text" autocomplete="off" placeholder="Ej. 01CI-14470 o 687884" class="wa-input mono" style="font-weight:600;" />
          </div>
          <div style="grid-column:span 2;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding-top:2px;">
            <span class="hint" style="font-size:11px;">Solo se guarda cuando aceptas; calcular no registra nada en Sheets.</span>
            <button id="btn-offer-open-sheets" type="button" class="btn-copy" style="background:#059669;border-color:#059669;padding:7px 12px;font-size:12px;" disabled>Aceptar y pasar a Google Sheets</button>
          </div>
        </div>

        <div class="section row-between" style="margin-top:0;margin-bottom:0;padding-top:12px;">
          <span class="label" style="font-size:12px;margin-bottom:0;">Argumento de prima y gastos imprevistos</span>
          <button id="offer-prima-toggle" type="button" class="btn-chip active">Incluido en el mensaje</button>
        </div>
      </section>

      <section class="card-summary" style="justify-content:flex-start;gap:14px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div>
            <p style="margin:0;font-size:12px;font-weight:600;color:#1e3a5f;">Mensaje WhatsApp listo para copiar</p>
            <p id="offer-msg-subtitle" class="hint" style="margin:2px 0 0;font-size:11px;">Negrita con *un asterisco*, valores en $00.000 y sin líneas omitidas.</p>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <button id="btn-open-inc-offer" type="button" class="btn-secondary" style="height:auto;padding:8px 12px;color:#163a5f;border-color:rgba(22,58,95,0.3);">Argumentar incremento 2027</button>
            <button id="btn-copy-offer" type="button" class="btn-copy">Copiar mensaje</button>
            <a id="btn-send-offer-wa" href="#" target="_blank" rel="noopener noreferrer" class="btn-wa-send hidden">Enviar WhatsApp</a>
          </div>
        </div>
        <div role="group" aria-label="Tipo de mensaje WhatsApp" style="display:inline-flex;flex-wrap:wrap;align-self:flex-start;border:1px solid #bfdbfe;border-radius:8px;background:#ffffff;padding:2px;gap:2px;">
          <button id="btn-offer-mode-36" type="button" class="btn-chip active" style="border:none;padding:5px 10px;">Oferta 3, 6 y 12 cuotas</button>
          <button id="btn-offer-mode-retention" type="button" class="btn-chip" style="border:none;padding:5px 10px;background:transparent;">Retención</button>
          <button id="btn-offer-mode-reminder" type="button" class="btn-chip" style="border:none;padding:5px 10px;background:transparent;">Recordatorio</button>
        </div>
        <pre id="offer-message-preview" style="margin:0;white-space:pre-wrap;font-family:inherit;font-size:13px;line-height:1.55;color:#1e293b;background:#ffffff;border:1px solid #bfdbfe;border-radius:8px;padding:14px;"></pre>
        <div id="offer-message-empty" style="background:rgba(255,255,255,0.85);border:1px solid #bfdbfe;border-radius:8px;padding:24px;text-align:center;font-size:12px;color:#475569;">
          Ingresa el valor de la cuota en la calculadora (o escribe el saldo actual) para generar el mensaje de WhatsApp.
        </div>
        <div id="offer-tipificacion-box" class="hidden" style="padding-top:12px;border-top:1px solid rgba(191,219,254,0.8);">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <p style="margin:0;font-size:11px;font-weight:600;color:#163a5f;">Tipificación lista para copiar</p>
            <div style="display:flex;align-items:center;gap:8px;">
              <button id="btn-offer-whatsapp" type="button" aria-pressed="false" title="Activar cuando el acuerdo se gestiona por WhatsApp" class="btn-wa">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.93-4.37-.14-.19-1.18-1.57-1.18-3s.75-2.13 1.01-2.42c.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.12.59.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.69-.17 1.37z" /></svg>
                <span>WhatsApp</span>
              </button>
              <button id="btn-offer-copy-tipificacion" type="button" class="btn-copy" style="padding:5px 10px;font-size:11px;">Copiar tipificación</button>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:8px;">
            <div id="offer-tipi-months" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;"></div>
            <div id="offer-tipi-discounts" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;"></div>
          </div>
          <p id="offer-tipificacion-preview" class="mono" style="margin:0;font-size:12px;color:#1e293b;background:rgba(255,255,255,0.85);border:1px solid #bfdbfe;border-radius:8px;padding:8px 12px;word-break:break-word;"></p>
        </div>
        <div id="offer-no-agreement-box" style="padding-top:12px;border-top:1px solid rgba(191,219,254,0.8);"></div>
        <div id="offer-debate-box" class="hidden" style="padding-top:12px;border-top:1px solid rgba(191,219,254,0.8);">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
            <p id="offer-debate-alerta" style="margin:0;font-size:11px;font-weight:700;color:#0f2942;"></p>
            <button id="btn-offer-debate-open" type="button" style="border:none;background:none;padding:0;font-size:11px;font-weight:600;color:#163a5f;text-decoration:underline;cursor:pointer;">Editar objeción</button>
          </div>
          <details style="background:rgba(255,255,255,0.85);border:1px solid #bfdbfe;border-radius:8px;padding:8px 12px;">
            <summary style="cursor:pointer;font-size:12px;font-weight:600;color:#163a5f;user-select:none;">Ver guion de debate enero 2027</summary>
            <p id="offer-debate-text" style="margin:8px 0 0;font-size:12px;color:#334155;line-height:1.45;white-space:pre-wrap;"></p>
          </details>
        </div>
      </section>
    </div>
  </main>

  <div id="inc-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="inc-modal-title">
    <div class="modal-box">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:14px;border-bottom:1px solid #e2e8f0;padding-bottom:12px;">
        <div>
          <h2 id="inc-modal-title" style="margin:0;font-size:16px;font-weight:700;color:#0f2942;">Argumento incremento enero 2027</h2>
          <p id="inc-summary-badge" class="mono" style="margin:4px 0 0;font-size:12px;font-weight:600;color:#163a5f;">Sin valor en calculadora</p>
        </div>
        <button id="btn-close-inc" type="button" class="btn-secondary" style="height:auto;padding:6px 12px;">Cerrar</button>
      </div>

      <div id="inc-objections" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"></div>

      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
        <div>
          <label for="inc-before-manual" class="wa-field-label" style="font-size:11px;">ANTES manual (opcional)</label>
          <input id="inc-before-manual" type="text" inputmode="decimal" autocomplete="off" placeholder="Ej. 47.200" class="wa-input mono" style="height:36px;font-size:12px;" />
        </div>
        <div>
          <label for="inc-after-manual" class="wa-field-label" style="font-size:11px;">DESPUÉS manual (opcional)</label>
          <input id="inc-after-manual" type="text" inputmode="decimal" autocomplete="off" placeholder="Ej. 51.920" class="wa-input mono" style="height:36px;font-size:12px;" />
        </div>
        <div>
          <label for="inc-custom-obj" class="wa-field-label" style="font-size:11px;">Objeción textual (opcional)</label>
          <input id="inc-custom-obj" type="text" autocomplete="off" placeholder="Ej. Subió mucho" class="wa-input" style="height:36px;font-size:12px;font-weight:400;" />
        </div>
      </div>

      <pre id="inc-response-preview" style="margin:0;white-space:pre-wrap;font-family:inherit;font-size:13px;line-height:1.55;color:#1e293b;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:14px;"></pre>
      <div id="inc-alerta-cartera" style="border-radius:8px;padding:10px 14px;font-size:12px;font-weight:700;line-height:1.45;border:1px solid #e2e8f0;background:#f8fafc;color:#0f2942;"></div>

      <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
        <a id="btn-send-inc-wa" href="#" target="_blank" rel="noopener noreferrer" class="btn-wa-send hidden">Enviar WhatsApp</a>
        <button id="btn-copy-inc" type="button" class="btn-copy">Copiar respuesta</button>
      </div>
    </div>
  </div>

  <div id="sheets-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="sheets-modal-title">
    <div class="modal-box" style="max-width:720px;max-height:90vh;overflow-y:auto;">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:14px;border-bottom:1px solid #e2e8f0;padding-bottom:12px;">
        <div>
          <h2 id="sheets-modal-title" style="margin:0;font-size:16px;font-weight:700;color:#0f2942;">Aceptar y pasar a Google Sheets (sin conexión)</h2>
          <p id="sheets-modal-subtitle" class="hint" style="margin:3px 0 0;font-size:11px;">Columnas A–G e I listas para copiar/pegar directo o exportar CSV. La columna H y las columnas J–O no se modifican.</p>
        </div>
        <button id="btn-close-sheets" type="button" class="btn-secondary" style="height:auto;padding:6px 12px;">Cerrar</button>
      </div>

      <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:10px 12px;font-size:12px;color:#78350f;line-height:1.45;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
        <div style="flex:1 1 260px;">
          <strong>¿Por qué no sale el botón de iniciar sesión aquí?</strong> Google bloquea el inicio de sesión dentro de archivos locales (<code>file://</code>). Para guardar con tu cuenta de Google usa la <strong>versión en línea</strong>, o conecta tu <strong>URL de Apps Script</strong> abajo para enviar directo desde este HTML.
        </div>
        <a id="btn-open-online-app" href="#" target="_blank" rel="noopener noreferrer" class="btn-copy hidden" style="text-decoration:none;background:#163a5f;border-color:#163a5f;padding:7px 12px;font-size:12px;white-space:nowrap;">Abrir versión en línea</a>
      </div>

      <div style="display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px;">
        <div style="flex:1 1 280px;">
          <label for="sheets-url-input" class="wa-field-label" style="font-size:11px;">Enlace de tu hoja de Google Sheets</label>
          <input id="sheets-url-input" type="text" placeholder="https://docs.google.com/spreadsheets/d/..." class="wa-input" style="height:36px;font-size:12px;font-weight:400;" />
        </div>
        <a id="btn-open-sheets-url" href="#" target="_blank" rel="noopener noreferrer" class="btn-secondary hidden" style="height:36px;padding:0 12px;text-decoration:none;display:inline-flex;align-items:center;">Abrir mi hoja</a>
      </div>

      <details style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:8px 12px;">
        <summary style="cursor:pointer;font-size:12px;font-weight:700;color:#0f2942;user-select:none;">Conectar envío directo desde este HTML (opcional · Apps Script)</summary>
        <div style="margin-top:8px;display:flex;flex-direction:column;gap:8px;font-size:11px;color:#334155;line-height:1.45;">
          <p style="margin:0;">1. Abre tu Google Sheet → <strong>Extensiones → Apps Script</strong>, borra lo que hay, pega el código y pulsa <strong>Implementar → Nueva implementación → App web</strong> (Ejecutar como: <em>Yo</em>, Quién tiene acceso: <em>Cualquier usuario</em>).</p>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
            <button id="btn-copy-apps-script" type="button" class="btn-secondary" style="height:30px;padding:0 10px;font-size:11px;color:#163a5f;border-color:rgba(22,58,95,0.35);">Copiar código Apps Script</button>
            <span class="hint" style="font-size:10px;">Solo escribe A–G e I; nunca toca H ni J–O.</span>
          </div>
          <div>
            <label for="sheets-webhook-input" class="wa-field-label" style="font-size:11px;">2. Pega aquí la URL de la App web (/exec)</label>
            <input id="sheets-webhook-input" type="text" placeholder="https://script.google.com/macros/s/.../exec" class="wa-input" style="height:34px;font-size:11px;font-weight:400;" />
          </div>
        </div>
      </details>

      <div id="sheets-draft-section" class="hidden" style="display:flex;flex-direction:column;gap:10px;border-top:1px solid #e2e8f0;padding-top:12px;">
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;">
          <div>
            <label for="sh-col-a" class="wa-field-label" style="font-size:11px;">A · Fecha gestión (DD/MM/AA)</label>
            <input id="sh-col-a" type="text" class="wa-input mono" style="height:34px;font-size:12px;" />
          </div>
          <div>
            <label for="sh-col-b" class="wa-field-label" style="font-size:11px;">B · Número de contrato</label>
            <input id="sh-col-b" type="text" placeholder="Ej. 01CI-14470" class="wa-input mono" style="height:34px;font-size:12px;" />
          </div>
          <div>
            <label for="sh-col-c" class="wa-field-label" style="font-size:11px;">C · Nombre del cliente</label>
            <input id="sh-col-c" type="text" placeholder="Nombre completo" class="wa-input" style="height:34px;font-size:12px;" />
          </div>
          <div>
            <label for="sh-col-d" class="wa-field-label" style="font-size:11px;">D · Celular WhatsApp</label>
            <input id="sh-col-d" type="text" placeholder="Ej. 3107406221" class="wa-input mono" style="height:34px;font-size:12px;" />
          </div>
          <div>
            <label for="sh-col-e" class="wa-field-label" style="font-size:11px;">E · Canal gestión</label>
            <select id="sh-col-e" class="wa-input" style="height:34px;font-size:12px;">
              <option value="WhatsApp">WhatsApp</option>
              <option value="Vía Telefónica">Vía Telefónica</option>
            </select>
          </div>
          <div>
            <label for="sh-col-f" class="wa-field-label" style="font-size:11px;">F · Estado del Acuerdo</label>
            <select id="sh-col-f" class="wa-input" style="height:34px;font-size:12px;">
              <option value="Pendiente Comprobante">Pendiente Comprobante</option>
              <option value="Acepta Acuerdo (PISCO)">Acepta Acuerdo (PISCO)</option>
              <option value="Pago Realizado">Pago Realizado</option>
            </select>
          </div>
          <div>
            <label for="sh-col-g" class="wa-field-label" style="font-size:11px;">G · Fecha Límite Pago (DD/MM/AA)</label>
            <input id="sh-col-g" type="text" placeholder="Opcional (ej. 04/01/27)" class="wa-input mono" style="height:34px;font-size:12px;" />
          </div>
          <div>
            <label class="wa-field-label" style="font-size:11px;color:#64748b;">H · Automática (no se escribe)</label>
            <div style="height:34px;border:1px dashed #cbd5e1;border-radius:8px;background:#f8fafc;padding:0 10px;display:flex;align-items:center;font-size:11px;color:#64748b;">Se deja vacía / automática</div>
          </div>
        </div>
        <div>
          <label for="sh-col-i" class="wa-field-label" style="font-size:11px;">I · Observaciones / Tipificación</label>
          <textarea id="sh-col-i" rows="3" class="wa-input mono" style="height:auto;padding:8px 10px;font-size:12px;font-weight:400;"></textarea>
        </div>
        <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
          <button id="btn-sheets-save-history" type="button" class="btn-secondary" style="height:36px;padding:0 12px;color:#163a5f;border-color:rgba(22,58,95,0.35);">Guardar en historial</button>
          <button id="btn-sheets-copy-row" type="button" class="btn-secondary" style="height:36px;padding:0 12px;color:#065f46;border-color:#059669;background:#ecfdf5;">Copiar fila (A–I)</button>
          <button id="btn-sheets-send-webhook" type="button" class="btn-copy hidden" style="background:#059669;border-color:#059669;height:36px;padding:0 14px;">Enviar directo a Google Sheets</button>
        </div>
      </div>

      <div style="border-top:1px solid #e2e8f0;padding-top:12px;display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <p id="sheets-history-title" style="margin:0;font-size:12px;font-weight:700;color:#0f2942;">Historial guardado en este equipo (0)</p>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <button id="btn-sheets-copy-all" type="button" class="btn-secondary" style="height:30px;padding:0 10px;font-size:11px;" disabled>Copiar todas (TSV)</button>
            <button id="btn-sheets-download-csv" type="button" class="btn-secondary" style="height:30px;padding:0 10px;font-size:11px;" disabled>Descargar CSV</button>
            <button id="btn-sheets-clear-history" type="button" class="btn-secondary" style="height:30px;padding:0 10px;font-size:11px;color:#b91c1c;border-color:#fecaca;" disabled>Vaciar</button>
          </div>
        </div>
        <div id="sheets-history-list" style="font-size:11px;color:#475569;max-height:170px;overflow-y:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;">
          Aún no has aceptado registros en esta sesión.
        </div>
      </div>
      <p id="sheets-status-msg" class="hidden" style="margin:0;font-size:12px;font-weight:600;color:#065f46;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:8px 10px;"></p>
    </div>
  </div>

  <main id="view-sim" class="container">
    <div class="grid">
      <section class="card">
        <div>
          <div>
            <div class="row-between">
              <label for="cuota-actual" class="label">1. Valor actual de la cuota ($)</label>
              <span id="badge-rango" class="mono hint" style="font-weight:600;color:#163a5f;"></span>
            </div>
            <div class="input-wrap">
              <span class="prefix mono">$</span>
              <input id="cuota-actual" type="text" inputmode="decimal" autocomplete="off" placeholder="Ej. 38.000" class="input-quota mono" autofocus />
            </div>
            <p id="cuota-error" class="error-msg" role="alert"></p>
          </div>

          <div class="section">
            <div class="row-between">
              <label for="fecha-vigencia" class="label">2. Día de vigencia (fecha que le cubrió el pago)</label>
              <span id="today-label" class="mono hint"></span>
            </div>
            <div class="flex-gap">
              <input id="fecha-vigencia" type="date" class="input-date mono" />
              <button id="btn-al-dia" type="button" class="btn-secondary hidden">Al día</button>
            </div>
            <div class="row-between" style="margin-top:10px;margin-bottom:0;">
              <span id="vigency-summary" class="hint">Ingresa la fecha hasta la que cubrió el pago para calcular meses adeudados y días en mora.</span>
              <span id="dias-mora-label" class="mono" style="font-size:12px;font-weight:700;color:#163a5f;white-space:nowrap;">Días en mora: 0</span>
            </div>
          </div>

          <div class="section">
            <div class="row-between">
              <label for="total-meses" class="label">3. Meses ofrecidos en el acuerdo</label>
              <input id="total-meses" type="number" min="1" max="120" step="1" value="1" class="input-months mono" />
            </div>
            <div id="months-presets" class="flex-gap"></div>
            <p class="hint" style="margin:8px 0 0;font-size:11px;">
              Los meses con vigencia anterior al 1 ene. 2027 (ej. 24 dic. al 24 ene.) van sin incremento; desde el 1 ene. 2027 en adelante llevan incremento.
            </p>
          </div>

          <div class="section">
            <div class="row-between">
              <span class="label">4. Descuento sobre el valor total de los meses</span>
              <span class="hint">Opcional</span>
            </div>
            <div id="discount-presets" class="flex-gap"></div>
          </div>

          <div class="section">
            <div class="row-between">
              <span class="label">5. Datos del cliente (para Google Sheets)</span>
              <span class="hint">Opcional</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;">
              <div>
                <label for="sim-contract" class="wa-field-label" style="font-size:11px;">Número de contrato</label>
                <input id="sim-contract" type="text" autocomplete="off" placeholder="Ej. 01CI-14470" class="wa-input mono" style="height:36px;font-size:12px;" />
              </div>
              <div>
                <label for="sim-client-name" class="wa-field-label" style="font-size:11px;">Nombre del cliente</label>
                <input id="sim-client-name" type="text" autocomplete="off" placeholder="Nombre completo" class="wa-input" style="height:36px;font-size:12px;" />
              </div>
              <div>
                <label for="sim-phone" class="wa-field-label" style="font-size:11px;">Celular WhatsApp</label>
                <input id="sim-phone" type="tel" inputmode="tel" placeholder="Ej. 300 123 4567" class="wa-input mono" style="height:36px;font-size:12px;" />
              </div>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:10px;">
              <span class="hint" style="font-size:11px;">Solo se guarda cuando aceptas; calcular no registra nada en Sheets.</span>
              <button id="btn-sim-open-sheets" type="button" class="btn-copy" style="background:#059669;border-color:#059669;padding:7px 12px;font-size:12px;" disabled>Aceptar y pasar a Google Sheets</button>
            </div>
          </div>
        </div>
      </section>

      <section class="card-summary">
        <div>
          <div class="breakdown-row">
            <div>
              <p style="margin:0;font-size:12px;font-weight:600;color:#1e3a5f;">Total general a ofrecer en llamada</p>
              <p id="grand-total" class="total-figure mono">$ —</p>
              <p id="total-subtitle" class="hint" style="margin:8px 0 0;color:#475569;">Ingresa el valor actual de la cuota para calcular al instante.</p>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
              <button id="btn-open-inc-sim" type="button" class="btn-secondary" style="height:auto;padding:8px 12px;color:#163a5f;border-color:rgba(22,58,95,0.3);">Argumentar incremento 2027</button>
              <button id="btn-copy" type="button" class="btn-copy hidden">Copiar tipificación</button>
            </div>
          </div>

          <div class="section-blue unit-grid">
            <div>
              <p class="unit-label">Cuota sin inc.</p>
              <p id="unit-base" class="unit-val mono">$ —</p>
            </div>
            <div>
              <p class="unit-label">Incremento rango</p>
              <p id="unit-pct" class="unit-val mono" style="color:#163a5f;">—</p>
            </div>
            <div>
              <p class="unit-label">Cuota con inc.</p>
              <p id="unit-new" class="unit-val mono" style="color:#0f2942;">$ —</p>
            </div>
          </div>

          <div class="section-blue" style="display:flex;flex-direction:column;gap:12px;">
            <div class="breakdown-row">
              <div>
                <p class="breakdown-title">Cuotas sin incremento (vigencia antes del 1 ene. 2027)</p>
                <p id="no-inc-sub" class="breakdown-sub mono">0 meses × $ —</p>
              </div>
              <p id="no-inc-total" class="breakdown-val mono">$ —</p>
            </div>

            <div class="breakdown-row" style="padding-top:12px;border-top:1px solid rgba(191,219,254,0.8);">
              <div>
                <p id="inc-title" class="breakdown-title">Cuotas con incremento (rango · desde 1 ene. 2027)</p>
                <p id="inc-sub" class="breakdown-sub mono">0 meses × $ —</p>
              </div>
              <p id="inc-total" class="breakdown-val mono">$ —</p>
            </div>

            <div id="discount-box" class="hidden" style="padding-top:12px;border-top:1px solid rgba(191,219,254,0.8);">
              <div class="breakdown-row" style="font-size:12px;color:#475569;margin-bottom:6px;">
                <span>Subtotal antes de descuento</span>
                <span id="sub-before-dto" class="mono" style="font-weight:600;color:#1e293b;">$ —</span>
              </div>
              <div class="breakdown-row">
                <span id="dto-label" style="font-size:14px;font-weight:600;color:#163a5f;">Descuento aplicado</span>
                <span id="dto-amount" class="mono" style="font-size:17px;font-weight:700;color:#047857;">−$ 0</span>
              </div>
            </div>

            <div id="sim-quick-tiers" class="hidden" style="padding-top:12px;border-top:1px solid rgba(191,219,254,0.8);">
              <p style="margin:0 0 6px;font-size:11px;font-weight:600;color:#163a5f;">Referencia rápida: 3, 6 y 12 meses (clic para aplicar)</p>
              <div id="sim-quick-tiers-grid" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;"></div>
            </div>

            <div id="tipificacion-box" class="hidden" style="padding-top:12px;border-top:1px solid rgba(191,219,254,0.8);">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
                <p style="margin:0;font-size:11px;font-weight:600;color:#163a5f;">Tipificación lista para copiar</p>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <button id="btn-whatsapp" type="button" aria-pressed="false" title="Activar cuando el acuerdo se gestiona por WhatsApp" class="btn-wa">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.93-4.37-.14-.19-1.18-1.57-1.18-3s.75-2.13 1.01-2.42c.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.12.59.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.69-.17 1.37z" /></svg>
                    <span>WhatsApp</span>
                  </button>
                </div>
              </div>
              <p id="tipificacion-preview" class="mono" style="margin:0;font-size:12px;color:#1e293b;background:rgba(255,255,255,0.85);border:1px solid #bfdbfe;border-radius:8px;padding:8px 12px;word-break:break-word;"></p>
            </div>
            <div id="sim-no-agreement-box" style="padding-top:12px;border-top:1px solid rgba(191,219,254,0.8);"></div>
            <div id="sim-debate-box" class="hidden" style="padding-top:12px;border-top:1px solid rgba(191,219,254,0.8);">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <p id="sim-debate-alerta" style="margin:0;font-size:11px;font-weight:700;color:#0f2942;"></p>
                <button id="btn-sim-debate-open" type="button" style="border:none;background:none;padding:0;font-size:11px;font-weight:600;color:#163a5f;text-decoration:underline;cursor:pointer;">Abrir panel de debate</button>
              </div>
              <details style="background:rgba(255,255,255,0.85);border:1px solid #bfdbfe;border-radius:8px;padding:8px 12px;">
                <summary style="cursor:pointer;font-size:12px;font-weight:600;color:#163a5f;user-select:none;">Ver guion de debate enero 2027</summary>
                <p id="sim-debate-text" style="margin:8px 0 0;font-size:12px;color:#334155;line-height:1.45;white-space:pre-wrap;"></p>
              </details>
            </div>
          </div>
        </div>

        <div class="section-blue breakdown-row" style="align-items:center;">
          <span id="footer-range" class="hint">Tabla de incrementos por rango vigente</span>
          <span id="footer-total" class="mono" style="font-size:14px;font-weight:700;color:#0f2942;"></span>
        </div>
      </section>
    </div>

    <section id="alerts-section" style="display:flex;flex-direction:column;gap:12px;">
      <div id="alert-termination" class="alert alert-red hidden" role="alert">
        <p id="alert-termination-title" class="alert-title"></p>
        <p class="alert-body"><strong>Cláusula Décima Segunda:</strong> contrato terminado, sin devolución de cuotas canceladas; para volver requiere nueva solicitud sujeta a evaluación, tarifas y carencias vigentes.</p>
      </div>
      <div id="alert-normalization" class="alert alert-amber hidden" role="status">
        <p id="alert-normalization-title" class="alert-title"></p>
        <p class="alert-body">El cliente puede normalizar pagando todas las sumas vencidas, pero restablece derechos sujeto a periodos de carencia (<strong>Cláusula Novena, Décima Primera, Décima Quinta, Décima Séptima y Vigésima Primera</strong>).</p>
      </div>
      <div id="alert-adjustment" class="alert alert-info hidden">
        <p class="alert-title" style="color:#0f172a;">Recordatorio de ajuste y cambio de condiciones</p>
        <p class="alert-body">Si se ofrecen cambios de valor, plan o condiciones que afecten obligaciones principales, requieren aceptación expresa del contratante (<strong>Cláusula Vigésima Sexta</strong>). Los incrementos anuales ordinarios aplican en enero según IPC (<strong>Cláusula Vigésima</strong>).</p>
      </div>
    </section>

    <section class="table-card">
      <div class="table-head">
        <span>Tabla de incrementos por rango</span>
        <span id="table-active-label" style="font-weight:500;color:#dbeafe;">6 rangos vigentes</span>
      </div>
      <div class="table-grid">
        <table class="table-col-left"><tbody id="table-left"></tbody></table>
        <table><tbody id="table-right"></tbody></table>
      </div>
    </section>
  </main>

  <script>
    (function () {
      var BRACKETS = ${bracketsJson};
      var INITIAL_SHEETS_CFG = ${initialSheetsConfigJson};
      var MONTHS_ES = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.'];
      var OFFER_PRESETS = [1, 2, 3, 6, 9, 12];
      var DISCOUNT_PRESETS = [0, 10, 15, 20, 30];
      var INCREMENT_START = new Date(2027, 0, 1);

      var today = new Date();
      var currentDiscount = 0;
      var isWhatsApp = false;
      var offerMsgMode = 'offer36';
      var activeTab = 'sim';
      var offerDiscount3 = 10;
      var offerDiscount6 = 10;
      var offerDiscount12 = 10;
      var offerIncludePrima = true;

      var elTabSim = document.getElementById('tab-sim');
      var elTabOffer = document.getElementById('tab-offer');
      var elViewSim = document.getElementById('view-sim');
      var elViewOffer = document.getElementById('view-offer');
      var elIncModal = document.getElementById('inc-modal');
      var elBtnOpenIncSim = document.getElementById('btn-open-inc-sim');
      var elBtnOpenIncOffer = document.getElementById('btn-open-inc-offer');
      var elBtnCloseInc = document.getElementById('btn-close-inc');
      var elOfferQuota = document.getElementById('offer-quota');
      var elOfferVigency = document.getElementById('offer-vigency');
      var elOfferVigencySub = document.getElementById('offer-vigency-sub');
      var elOfferMoraLbl = document.getElementById('offer-mora-lbl');
      var elOfferSaldo = document.getElementById('offer-saldo');
      var elOfferSaldoBadge = document.getElementById('offer-saldo-badge');
      var elOffer3Badge = document.getElementById('offer-3-badge');
      var elOffer3Presets = document.getElementById('offer-3-presets');
      var elOffer6Badge = document.getElementById('offer-6-badge');
      var elOffer6Presets = document.getElementById('offer-6-presets');
      var elOffer12Badge = document.getElementById('offer-12-badge');
      var elOffer12Presets = document.getElementById('offer-12-presets');
      var elSimQuickTiers = document.getElementById('sim-quick-tiers');
      var elSimQuickTiersGrid = document.getElementById('sim-quick-tiers-grid');
      var elOfferClientName = document.getElementById('offer-client-name');
      var elOfferAdvisor = document.getElementById('offer-advisor');
      var elOfferDeadline = document.getElementById('offer-deadline');
      var elOfferPhone = document.getElementById('offer-phone');
      var elOfferPhoneHint = document.getElementById('offer-phone-hint');
      var elOfferContractWrap = document.getElementById('offer-contract-wrap');
      var elOfferContract = document.getElementById('offer-contract');
      var elSimContract = document.getElementById('sim-contract');
      var elSimClientName = document.getElementById('sim-client-name');
      var elSimPhone = document.getElementById('sim-phone');
      var elBtnHeaderSheets = document.getElementById('btn-header-sheets');
      var elBtnSimOpenSheets = document.getElementById('btn-sim-open-sheets');
      var elBtnOfferOpenSheets = document.getElementById('btn-offer-open-sheets');
      var elCallRmsWrap = document.getElementById('call-rms-wrap');
      var elSheetsModal = document.getElementById('sheets-modal');
      var elBtnCloseSheets = document.getElementById('btn-close-sheets');
      var elSheetsUrlInput = document.getElementById('sheets-url-input');
      var elBtnOpenSheetsUrl = document.getElementById('btn-open-sheets-url');
      var elSheetsDraftSection = document.getElementById('sheets-draft-section');
      var elShColA = document.getElementById('sh-col-a');
      var elShColB = document.getElementById('sh-col-b');
      var elShColC = document.getElementById('sh-col-c');
      var elShColD = document.getElementById('sh-col-d');
      var elShColE = document.getElementById('sh-col-e');
      var elShColF = document.getElementById('sh-col-f');
      var elShColG = document.getElementById('sh-col-g');
      var elShColI = document.getElementById('sh-col-i');
      var elBtnSheetsSaveHistory = document.getElementById('btn-sheets-save-history');
      var elBtnSheetsCopyRow = document.getElementById('btn-sheets-copy-row');
      var elSheetsHistoryTitle = document.getElementById('sheets-history-title');
      var elSheetsHistoryList = document.getElementById('sheets-history-list');
      var elBtnSheetsCopyAll = document.getElementById('btn-sheets-copy-all');
      var elBtnSheetsDownloadCsv = document.getElementById('btn-sheets-download-csv');
      var elBtnSheetsClearHistory = document.getElementById('btn-sheets-clear-history');
      var elSheetsStatusMsg = document.getElementById('sheets-status-msg');
      var elOfferMsgSubtitle = document.getElementById('offer-msg-subtitle');
      var elBtnOfferMode36 = document.getElementById('btn-offer-mode-36');
      var elBtnOfferModeRetention = document.getElementById('btn-offer-mode-retention');
      var elBtnOfferModeReminder = document.getElementById('btn-offer-mode-reminder');
      var elOfferPrimaToggle = document.getElementById('offer-prima-toggle');
      var elOfferPreview = document.getElementById('offer-message-preview');
      var elOfferEmpty = document.getElementById('offer-message-empty');
      var elBtnCopyOffer = document.getElementById('btn-copy-offer');
      var elBtnSendOfferWa = document.getElementById('btn-send-offer-wa');
      var elOfferTipiBox = document.getElementById('offer-tipificacion-box');
      var elOfferTipiPreview = document.getElementById('offer-tipificacion-preview');
      var elOfferTipiMonths = document.getElementById('offer-tipi-months');
      var elOfferTipiDiscounts = document.getElementById('offer-tipi-discounts');
      var elBtnOfferWa = document.getElementById('btn-offer-whatsapp');
      var elBtnOfferCopyTipi = document.getElementById('btn-offer-copy-tipificacion');
      var lastOfferMessage = '';
      var incObjection = 'origin';
      var incModalOpen = false;
      var lastIncMessage = '';
      var elIncBeforeManual = document.getElementById('inc-before-manual');
      var elIncAfterManual = document.getElementById('inc-after-manual');
      var elIncSummaryBadge = document.getElementById('inc-summary-badge');
      var elIncObjections = document.getElementById('inc-objections');
      var elIncCustomObj = document.getElementById('inc-custom-obj');
      var elBtnCopyInc = document.getElementById('btn-copy-inc');
      var elBtnSendIncWa = document.getElementById('btn-send-inc-wa');
      var elIncResponsePreview = document.getElementById('inc-response-preview');
      var elIncAlertaCartera = document.getElementById('inc-alerta-cartera');
      var elOfferDebateBox = document.getElementById('offer-debate-box');
      var elOfferDebateAlerta = document.getElementById('offer-debate-alerta');
      var elOfferDebateText = document.getElementById('offer-debate-text');
      var elBtnOfferDebateOpen = document.getElementById('btn-offer-debate-open');
      var elSimDebateBox = document.getElementById('sim-debate-box');
      var elSimDebateAlerta = document.getElementById('sim-debate-alerta');
      var elSimDebateText = document.getElementById('sim-debate-text');
      var elBtnSimDebateOpen = document.getElementById('btn-sim-debate-open');
      var elOfferNoAgreementBox = document.getElementById('offer-no-agreement-box');
      var elSimNoAgreementBox = document.getElementById('sim-no-agreement-box');

      var NO_AGREEMENT_TEMPLATES = [
        {
          id: 'cartera_sin_comunicacion',
          shortLabel: 'Gestión cartera',
          text: 'Gestión cartera: Se realiza marcación a los números registrados y no se encuentra comunicación alguna. Se realiza seguimiento mediante mensajería WP'
        },
        {
          id: 'retiro_sin_comunicacion',
          shortLabel: 'Gestión Retiro',
          text: 'Gestión Retiro: Se realiza marcación a los números registrados y no se encuentra comunicación alguna. Se realiza seguimiento mediante mensajería WP'
        },
        {
          id: 'retencion_ya_pago',
          shortLabel: 'Retención (ya pagó)',
          text: 'Gestion retencion. Ciente indica que ya realizó el pago, se realiza comunicacion via Whatsapp para reportar los pagos'
        },
        {
          id: 'retiro_ya_retirado',
          shortLabel: 'Retiro (ya retirado)',
          text: 'Gestión retiro: Cliente con contrato ya retirado'
        }
      ];
      var DIAL_SUBSTATUS_OPTIONS = [
        'Ambos números buzón',
        'Ambos números no contestan',
        'único número no contesta',
        'Único numero buzón',
        'Contesta tercero',
        'Contesta y cuelga'
      ];
      var selectedNoAgreementId = null;
      var selectedDialSubstatus = null;
      var copiedNoAgreementFlag = false;
      var copiedNoAgreementTimer = null;

      var elBtnCallStart = document.getElementById('btn-call-start');
      var elBtnCallHangup = document.getElementById('btn-call-hangup');
      var elBtnCallMute = document.getElementById('btn-call-mute');
      var elBtnCallReset = document.getElementById('btn-call-reset');
      var elBtnCallCopyTipi = document.getElementById('btn-call-copy-tipi');
      var elBtnCallCopyWa = document.getElementById('btn-call-copy-wa');
      var elBtnCallTestPhrases = document.getElementById('btn-call-test-phrases');
      var elCallTestPhrasesBox = document.getElementById('call-test-phrases-box');
      var elKpiReadyBadge = document.getElementById('kpi-ready-badge');
      var elKpiReadyDot = document.getElementById('kpi-ready-dot');
      var elKpiReadyLabel = document.getElementById('kpi-ready-label');
      var elCallStatusLabel = document.getElementById('call-status-label');
      var elCallRmsBar = document.getElementById('call-rms-bar');
      var elCallRmsPct = document.getElementById('call-rms-pct');
      var elKpiQuotaValue = document.getElementById('kpi-quota-value');
      var elKpiGrandTotal = document.getElementById('kpi-grand-total');
      var elKpiPaidThrough = document.getElementById('kpi-paid-through');
      var elKpiVigencyBase = document.getElementById('kpi-vigency-base');
      var elCallLatestSummary = document.getElementById('call-latest-summary');
      var elCallActiveChips = document.getElementById('call-active-chips');
      var elCallDetailsSummary = document.getElementById('call-details-summary');
      var elVoiceAudioFile = document.getElementById('voice-audio-file');
      var elVoiceInput = document.getElementById('voice-fallback-input');
      var elBtnVoiceAnalyze = document.getElementById('btn-voice-analyze');
      var elChkAutoApplyCall = document.getElementById('chk-auto-apply-call');
      var elCallLiveCaption = document.getElementById('call-live-caption');
      var elVoiceError = document.getElementById('voice-error');
      var elVoiceAudioWrap = document.getElementById('voice-audio-wrap');
      var elVoiceAudioName = document.getElementById('voice-audio-name');
      var elVoiceAudioPlayer = document.getElementById('voice-audio-player');
      var elCallBufferBox = document.getElementById('call-buffer-box');
      var elCallBufferTitle = document.getElementById('call-buffer-title');
      var elBtnCallCopyBuffer = document.getElementById('btn-call-copy-buffer');
      var elBtnCallClearBuffer = document.getElementById('btn-call-clear-buffer');
      var elCallBufferPre = document.getElementById('call-buffer-pre');
      var elCallArchiveDetails = document.getElementById('call-archive-details');
      var elCallArchiveSummary = document.getElementById('call-archive-summary');
      var elCallArchivePre = document.getElementById('call-archive-pre');
      var elCallTurnsWrap = document.getElementById('call-turns-wrap');
      var elCallTurnsTitle = document.getElementById('call-turns-title');
      var elBtnCallClearTurns = document.getElementById('btn-call-clear-turns');
      var elCallTurnsList = document.getElementById('call-turns-list');
      var lastPaidThroughStr = '';
      var lastGrandTotalVal = null;
      var lastSubtotalVal = null;
      var lastNewQuotaVal = null;

      var callActive = false;
      var callMuted = false;
      var fatalSpeechErr = false;
      var speechEngineStatus = 'idle';
      var speechEngineRunning = false;
      var lastEngineStartedAt = 0;
      var lastEngineStoppedAt = 0;
      var mediaStream = null;
      var audioCtx = null;
      var rafMeterId = null;
      var reconnectTimer = null;
      var watchdogTimer = null;
      var pauseCommitTimer = null;
      var liveParseTimer = null;
      var pendingFinalTxt = '';
      var pendingInterimTxt = '';
      var lastSpeechConf = null;
      var recentFinalSegments = [];
      var lastAppliedHash = '';
      var lastBufferedFinalNorm = '';
      var processedFinals = {};
      var processedFinalKeys = [];
      var callPaymentChannel = null;
      var callAnchor = {};
      var MAX_ACTIVE_BUFFER_LINES = 60;
      var MAX_ARCHIVED_BUFFER_LINES = 300;
      var LONG_CALL_ROTATE_MS = 9 * 60 * 1000;
      var callTranscriptBuffer = [];
      var callArchivedBuffer = [];
      var droppedArchiveCount = 0;
      var callTurns = [];
      var voiceAudioUrl = null;
      var voiceRecognition = null;
      var SpeechRecCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;

      var elQuota = document.getElementById('cuota-actual');
      var elDate = document.getElementById('fecha-vigencia');
      var elBtnAlDia = document.getElementById('btn-al-dia');
      var elMonths = document.getElementById('total-meses');
      var elMonthsPresets = document.getElementById('months-presets');
      var elDiscountPresets = document.getElementById('discount-presets');
      var elBtnClear = document.getElementById('btn-clear');
      var elBtnCopy = document.getElementById('btn-copy');
      var elBtnWa = document.getElementById('btn-whatsapp');

      function formatShortDate(d) {
        return d.getDate() + ' ' + MONTHS_ES[d.getMonth()] + ' ' + d.getFullYear();
      }

      function makeClampedDate(y, m1, day) {
        var lastDay = new Date(y, m1, 0).getDate();
        return new Date(y, m1 - 1, Math.min(Math.max(1, day), lastDay));
      }

      function formatPesos(n) {
        var rounded = Math.round(n);
        var str = Math.abs(rounded).toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.');
        return '$ ' + (rounded < 0 ? '-' : '') + str;
      }

      function formatCompactPesos(n) {
        var rounded = Math.round(n);
        var str = Math.abs(rounded).toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.');
        return '$' + (rounded < 0 ? '-' : '') + str;
      }

      function calcPeriodTotal(quotaVal, isoDate, monthsCount, dtoPct) {
        var baseQ = Math.round(quotaVal);
        var br = matchBracket(quotaVal);
        var incU = Math.round(baseQ * br.rate);
        var newQ = Math.round(baseQ + incU);
        var pDate = parseIsoDate(isoDate);
        var noIncM = 0, incM = 0;
        if (!pDate) {
          incM = monthsCount;
        } else {
          for (var k = 0; k < monthsCount; k++) {
            var sz = pDate.month - 1 + k;
            var cs = makeClampedDate(pDate.year + Math.floor(sz / 12), (sz % 12) + 1, pDate.day);
            if (cs.getTime() < INCREMENT_START.getTime()) noIncM++;
            else incM++;
          }
        }
        var subB = Math.round(noIncM * baseQ + incM * newQ);
        var dto = Math.round(subB * (dtoPct / 100));
        return Math.round(subB - dto);
      }

      var manual3Val = '';
      var manual6Val = '';
      var manual12Val = '';
      var deadlineWasEdited = false;

      var TIPI_MONTHS = {
        enero: 1, ene: 1, febrero: 2, feb: 2, marzo: 3, mar: 3, abril: 4, abr: 4,
        mayo: 5, may: 5, junio: 6, jun: 6, julio: 7, jul: 7, agosto: 8, ago: 8,
        septiembre: 9, setiembre: 9, sept: 9, sep: 9, set: 9, octubre: 10, oct: 10,
        noviembre: 11, nov: 11, diciembre: 12, dic: 12
      };

      function formatTipiDeadlineDate(rawText, refDate) {
        if (!rawText || typeof rawText !== 'string') return null;
        var norm = rawText.normalize ? rawText.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '') : rawText;
        norm = norm.toLowerCase().replace(/\\s+/g, ' ').trim();
        if (!norm) return null;
        var rDate = refDate || today;
        var rYear = rDate.getFullYear();
        var rMonth = rDate.getMonth() + 1;
        function buildOk(y, m, d) {
          if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
          var maxD = new Date(y, m, 0).getDate();
          if (d > maxD) return null;
          return String(d).padStart(2, '0') + '-' + String(m).padStart(2, '0') + '-' + String(y).slice(-2);
        }
        function resY(m, exY) {
          if (exY) {
            var y = parseInt(exY, 10);
            return exY.length === 2 ? 2000 + y : y;
          }
          return m < rMonth ? rYear + 1 : rYear;
        }
        var isoM = /\\b(20\\d{2})[\\/\\-](\\d{1,2})[\\/\\-](\\d{1,2})\\b/.exec(norm);
        if (isoM) return buildOk(parseInt(isoM[1], 10), parseInt(isoM[2], 10), parseInt(isoM[3], 10));
        var numM = /\\b(\\d{1,2})[\\/\\-](\\d{1,2})(?:[\\/\\-](20\\d{2}|\\d{2}))?\\b/.exec(norm);
        if (numM) {
          var nd = parseInt(numM[1], 10);
          var nm = parseInt(numM[2], 10);
          return buildOk(resY(nm, numM[3]), nm, nd);
        }
        var mAlt = Object.keys(TIPI_MONTHS).join('|');
        var tRe = new RegExp('\\\\b(\\\\d{1,2})\\\\s*(?:de\\\\s+|del\\\\s+)?(' + mAlt + ')\\\\b\\\\.?\\\\s*(?:(?:de|del)\\\\s+)?(20\\\\d{2}|\\\\d{2})?');
        var tM = tRe.exec(norm);
        if (tM) {
          var td = parseInt(tM[1], 10);
          var tm = TIPI_MONTHS[tM[2]];
          return buildOk(resY(tm, tM[3]), tm, td);
        }
        return null;
      }

      function renderOfferControls(container, currentPct, manualValue, onSelectPct, onManualInput) {
        container.innerHTML = '';
        var omitBtn = document.createElement('button');
        omitBtn.type = 'button';
        omitBtn.className = 'btn-chip' + (currentPct === null && !manualValue.trim() ? ' active' : '');
        omitBtn.textContent = 'Omitir';
        omitBtn.onclick = function () { onSelectPct(null); };
        container.appendChild(omitBtn);
        [10, 15, 20, 30].forEach(function (pct) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-chip mono' + (currentPct === pct && !manualValue.trim() ? ' active' : '');
          b.textContent = '-' + pct + '%';
          b.onclick = function () { onSelectPct(pct); };
          container.appendChild(b);
        });
        var inp = document.createElement('input');
        inp.type = 'text';
        inp.inputMode = 'decimal';
        inp.placeholder = 'Manual $';
        inp.value = manualValue;
        inp.className = 'mono';
        inp.style.width = '104px';
        inp.style.height = '32px';
        inp.style.padding = '0 8px';
        inp.style.fontSize = '12px';
        inp.oninput = function () { onManualInput(inp.value); };
        container.appendChild(inp);
      }

      function renderOfferTab(parsedQ, vStatus, totalM, simSummary) {
        elOfferQuota.value = elQuota.value;
        elOfferVigency.value = elDate.value;
        if (elOfferVigencySub && elOfferMoraLbl) {
          var dm = vStatus ? vStatus.daysInMora : 0;
          if (!vStatus) {
            elOfferVigencySub.textContent = 'Ingresa fecha para calcular atraso';
          } else if (vStatus.isFuture) {
            elOfferVigencySub.textContent = 'Vigente hasta ' + formatShortDate(vStatus.periodStart);
          } else {
            elOfferVigencySub.textContent = vStatus.overdueMonths + (vStatus.overdueMonths === 1 ? ' mes adeudado' : ' meses adeudados');
          }
          elOfferMoraLbl.textContent = 'Días de atraso: ' + dm;
          elOfferMoraLbl.style.color = dm > 90 ? '#b91c1c' : (dm > 10 ? '#b45309' : '#163a5f');
        }

        var isOffer36 = offerMsgMode === 'offer36';
        var isRetMode = offerMsgMode === 'retention';
        var isRemMode = offerMsgMode === 'reminder';

        if (elOfferContractWrap) elOfferContractWrap.classList.remove('hidden');
        elBtnOfferMode36.classList.toggle('active', isOffer36);
        elBtnOfferMode36.style.background = isOffer36 ? '#163a5f' : 'transparent';
        elBtnOfferModeRetention.classList.toggle('active', isRetMode);
        elBtnOfferModeRetention.style.background = isRetMode ? '#163a5f' : 'transparent';
        elBtnOfferModeReminder.classList.toggle('active', isRemMode);
        elBtnOfferModeReminder.style.background = isRemMode ? '#163a5f' : 'transparent';

        renderOfferControls(
          elOffer3Presets,
          offerDiscount3,
          manual3Val,
          function (pct) {
            offerDiscount3 = pct;
            manual3Val = '';
            if (pct !== null) {
              elMonths.value = '3';
              currentDiscount = pct;
            }
            render();
          },
          function (val) { manual3Val = val; render(); }
        );
        renderOfferControls(
          elOffer6Presets,
          offerDiscount6,
          manual6Val,
          function (pct) {
            offerDiscount6 = pct;
            manual6Val = '';
            if (pct !== null) {
              elMonths.value = '6';
              currentDiscount = pct;
            }
            render();
          },
          function (val) { manual6Val = val; render(); }
        );
        if (elOffer12Presets) {
          renderOfferControls(
            elOffer12Presets,
            offerDiscount12,
            manual12Val,
            function (pct) {
              offerDiscount12 = pct;
              manual12Val = '';
              if (pct !== null) {
                elMonths.value = '12';
                currentDiscount = pct;
              }
              render();
            },
            function (val) { manual12Val = val; render(); }
          );
        }

        var calcSaldo = null;
        if (parsedQ.status === 'valid') {
          var mCount = (vStatus && vStatus.overdueMonths >= 1) ? vStatus.overdueMonths : 1;
          calcSaldo = calcPeriodTotal(parsedQ.value, elDate.value, mCount, 0);
        }
        elOfferSaldo.placeholder = calcSaldo !== null ? ('Automático calculadora: ' + formatCompactPesos(calcSaldo)) : 'Ej. 47.200';

        var manSaldo = parseQuota(elOfferSaldo.value);
        var resolvedSaldo = manSaldo.status === 'valid' ? manSaldo.value : calcSaldo;

        var man3 = parseQuota(manual3Val);
        var resolved3 = (offerDiscount3 === null && !manual3Val.trim())
          ? null
          : (man3.status === 'valid' ? man3.value : (parsedQ.status === 'valid' && offerDiscount3 !== null ? calcPeriodTotal(parsedQ.value, elDate.value, 3, offerDiscount3) : null));

        var man6 = parseQuota(manual6Val);
        var resolved6 = (offerDiscount6 === null && !manual6Val.trim())
          ? null
          : (man6.status === 'valid' ? man6.value : (parsedQ.status === 'valid' && offerDiscount6 !== null ? calcPeriodTotal(parsedQ.value, elDate.value, 6, offerDiscount6) : null));

        var man12 = parseQuota(manual12Val);
        var resolved12 = (offerDiscount12 === null && !manual12Val.trim())
          ? null
          : (man12.status === 'valid' ? man12.value : (parsedQ.status === 'valid' && offerDiscount12 !== null ? calcPeriodTotal(parsedQ.value, elDate.value, 12, offerDiscount12) : null));

        elOfferSaldoBadge.textContent = resolvedSaldo !== null ? ('En mensaje: ' + formatCompactPesos(resolvedSaldo)) : 'Sin saldo';
        elOffer3Badge.textContent = resolved3 !== null ? formatCompactPesos(resolved3) : 'Omitido';
        elOffer6Badge.textContent = resolved6 !== null ? formatCompactPesos(resolved6) : 'Omitido';
        if (elOffer12Badge) elOffer12Badge.textContent = resolved12 !== null ? formatCompactPesos(resolved12) : 'Omitido';

        if (elSimQuickTiers && elSimQuickTiersGrid) {
          if (parsedQ.status === 'valid') {
            elSimQuickTiers.classList.remove('hidden');
            elSimQuickTiersGrid.innerHTML = '';
            var curMNum = Math.max(1, parseInt(elMonths.value, 10) || 1);
            [
              { months: 3, dto: offerDiscount3, val: resolved3 },
              { months: 6, dto: offerDiscount6, val: resolved6 },
              { months: 12, dto: offerDiscount12, val: resolved12 }
            ].forEach(function (tier) {
              var isAct = curMNum === tier.months;
              var appPct = tier.dto !== null ? tier.dto : 0;
              var dispVal = tier.val !== null ? tier.val : calcPeriodTotal(parsedQ.value, elDate.value, tier.months, appPct);
              var btn = document.createElement('button');
              btn.type = 'button';
              btn.style.cssText = 'text-align:left;border-radius:8px;padding:7px 10px;cursor:pointer;border:1px solid ' + (isAct ? '#163a5f' : '#bfdbfe') + ';background:' + (isAct ? '#163a5f' : 'rgba(255,255,255,0.88)') + ';color:' + (isAct ? '#ffffff' : '#0f2942') + ';';
              btn.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">'
                + '<span style="font-size:11px;font-weight:700;color:' + (isAct ? '#dbeafe' : '#163a5f') + ';">' + tier.months + ' meses</span>'
                + '<span class="mono" style="font-size:10px;font-weight:600;color:' + (isAct ? '#a7f3d0' : (appPct > 0 ? '#047857' : '#64748b')) + ';">' + (appPct > 0 ? '-' + appPct + '%' : '0%') + '</span>'
                + '</div>'
                + '<span class="mono" style="display:block;margin-top:2px;font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + (dispVal !== null ? formatCompactPesos(dispVal) : '—') + '</span>';
              btn.onclick = function () {
                applyMonthsSelection(tier.months);
                currentDiscount = appPct;
                render();
              };
              elSimQuickTiersGrid.appendChild(btn);
            });
          } else {
            elSimQuickTiers.classList.add('hidden');
          }
        }

        elOfferPrimaToggle.classList.toggle('active', offerIncludePrima);
        elOfferPrimaToggle.textContent = offerIncludePrima ? 'Incluido en el mensaje' : 'Incluir mensaje de prima';

        var rawPhone = elOfferPhone.value || '';
        var nPhone = normalizeWaPhone(rawPhone);
        elOfferPhoneHint.classList.toggle('hidden', !(rawPhone.trim() !== '' && !nPhone));

        var offer36Message = '';
        if (resolvedSaldo !== null && resolvedSaldo > 0) {
          var clName = (elOfferClientName.value || '').trim();
          var adv = (elOfferAdvisor.value || '').trim();
          var ddl = (elOfferDeadline.value || '').trim() || '16 de diciembre';
          var greetingPrefix = adv
            ? (clName ? ('Hola ' + clName + ', mi nombre es ' + adv + '.') : ('Hola, mi nombre es ' + adv + '.'))
            : (clName ? ('Hola ' + clName + ', te saludo de Jardines del Renacer.') : 'Hola, te saludo de Jardines del Renacer.');
          var openingLine = offerIncludePrima
            ? (greetingPrefix + ' Te informo que puedes ponerte al día pagando tu saldo actual de *' + formatCompactPesos(resolvedSaldo) + '*, o aprovechar la prima y nuestros descuentos vigentes por pago anticipado hasta el *' + ddl + '* para tener la tranquilidad de estar seguros ante cualquier gasto imprevisto:')
            : (greetingPrefix + ' Te informo que puedes ponerte al día pagando tu saldo actual de *' + formatCompactPesos(resolvedSaldo) + '*, o aprovechar nuestros descuentos vigentes por pago anticipado hasta el *' + ddl + '*:');
          var oLines = [openingLine];
          var opts = [];
          if (resolved3 !== null && resolved3 > 0) opts.push('• *Pago de 3 cuotas con descuento:* ' + formatCompactPesos(resolved3));
          if (resolved6 !== null && resolved6 > 0) opts.push('• *Pago de 6 cuotas con descuento:* ' + formatCompactPesos(resolved6));
          if (resolved12 !== null && resolved12 > 0) opts.push('• *Pago de 12 cuotas con descuento:* ' + formatCompactPesos(resolved12));
          if (opts.length > 0) {
            oLines.push('');
            opts.forEach(function (ol) { oLines.push(ol); });
          }
          oLines.push(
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
            'Quedo atento a tu comprobante por este medio para registrar el pago. ¡Gracias!'
          );
          offer36Message = oLines.join('\\n');
        }

        if (isOffer36) {
          elOfferMsgSubtitle.textContent = 'Negrita con *un asterisco*, valores en $00.000 y sin líneas omitidas.';
        } else {
          elOfferMsgSubtitle.textContent = simSummary
            ? ('Incluye el valor calculado (' + simSummary.total + ') y todos los canales autorizados.')
            : ('Mensaje de ' + (isRetMode ? 'retención' : 'recordatorio') + ' con canales autorizados listos.');
        }

        var activeMessage = isOffer36 ? offer36Message : buildClientMsg(simSummary, isRetMode ? 'retention' : 'reminder');
        lastOfferMessage = activeMessage;

        if (!activeMessage) {
          elOfferPreview.classList.add('hidden');
          elOfferEmpty.classList.remove('hidden');
          elBtnCopyOffer.disabled = true;
          elBtnCopyOffer.style.opacity = '0.5';
          elBtnSendOfferWa.classList.add('hidden');
          return;
        }

        elOfferPreview.textContent = activeMessage;
        elOfferPreview.classList.remove('hidden');
        elOfferEmpty.classList.add('hidden');
        elBtnCopyOffer.disabled = false;
        elBtnCopyOffer.style.opacity = '1';

        if (nPhone) {
          elBtnSendOfferWa.setAttribute('href', 'https://wa.me/' + nPhone + '?text=' + encodeURIComponent(activeMessage));
          elBtnSendOfferWa.classList.remove('hidden');
        } else {
          elBtnSendOfferWa.classList.add('hidden');
        }
      }

      function normalizeWaPhone(raw) {
        var digits = (raw || '').replace(/\\D/g, '');
        if (!digits) return null;
        if (digits.length === 10 && digits.charAt(0) === '3') return '57' + digits;
        if (digits.length >= 10 && digits.length <= 15) return digits;
        return null;
      }

      function buildClientMsg(simSummary, msgMode) {
        var cleanName = (elOfferClientName.value || '').trim() || 'Cliente';
        var cleanContract = (elOfferContract.value || '').trim() || '000000';
        var msgLines = [];
        if (msgMode === 'retention') {
          msgLines.push(
            'Hola ' + cleanName + ', ¿cómo estás? Te saludamos de Jardines del Renacer.',
            '',
            'Queremos acompañarte para que no pierdas la protección, los beneficios ni la antigüedad que ya has construido en tu contrato ' + cleanContract + '. Es una excelente oportunidad para aprovechar la prima y tener la tranquilidad de estar seguros ante cualquier gasto imprevisto; dejar vencer el plan puede hacerte perder lo ya avanzado, quedando sujeto a nuevas tarifas y periodos de carencia.'
          );
          if (simSummary) {
            var retDto = simSummary.dtoSuffix ? simSummary.dtoSuffix + ' especial' : '';
            msgLines.push('', 'Para ayudarte a conservar tu plan activo hoy: ' + simSummary.total + ' (' + simSummary.months + ' ' + simSummary.cuotaWord + retDto + ' · quedas al día hasta el ' + simSummary.dateText + ').');
          }
          msgLines.push(
            '',
            'Queremos que sigas contando con nuestro respaldo. Si presentas alguna dificultad o necesitas revisar otra alternativa para no perder tu cobertura, cuéntanos por este mismo chat y con gusto te ayudamos; si ya puedes realizar el pago, compártenos por aquí el comprobante para dejarlo aplicado de inmediato.'
          );
        } else {
          msgLines.push(
            'Hola ' + cleanName + ', ¿cómo estás? Esperamos que te encuentres muy bien. Te saludamos de Jardines del Renacer.',
            '',
            'Vemos registrado tu compromiso en el contrato ' + cleanContract + ', pero aún no nos aparece el soporte cargado en sistema. Si ya pudiste hacer el abono, nos ayudas por favor con la foto del comprobante; si todavía está pendiente, aquí tienes los canales autorizados para realizarlo con tranquilidad.'
          );
          if (simSummary) {
            msgLines.push('', 'Valor del acuerdo: ' + simSummary.total + ' (' + simSummary.months + ' ' + simSummary.cuotaWord + simSummary.dtoSuffix + ' · al día hasta el ' + simSummary.dateText + ').');
          }
          msgLines.push(
            '',
            'Cuando realices tu pago, por favor compártenos el comprobante por este mismo chat para cargarlo en el sistema.'
          );
        }
        msgLines.push(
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
          'Convenio Jardines del Renacer'
        );
        return msgLines.join('\\n');
      }

      function addClampedMonths(date, months) {
        var zb = date.getMonth() + months;
        var y = date.getFullYear() + Math.floor(zb / 12);
        var m1 = (zb % 12) + 1;
        return makeClampedDate(y, m1, date.getDate());
      }

      function formatSlashDate(d) {
        var dd = String(d.getDate()).padStart(2, '0');
        var mm = String(d.getMonth() + 1).padStart(2, '0');
        return dd + '/' + mm + '/' + d.getFullYear();
      }

      function formatTipificacionAmount(n) {
        var rounded = Math.round(n);
        var str = Math.abs(rounded).toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',');
        return '$' + (rounded < 0 ? '-' : '') + str;
      }

      function parseIsoDate(iso) {
        var m = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec((iso || '').trim());
        if (!m) return null;
        var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
        if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
        var dt = new Date(y, mo - 1, d);
        if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
        return { year: y, month: mo, day: d };
      }

      function calcVigencyStatus(iso) {
        var p = parseIsoDate(iso);
        if (!p) return null;
        var todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        var cov = makeClampedDate(p.year, p.month, p.day);
        if (cov.getTime() > todayMid.getTime()) {
          return { vigencyDay: p.day, overdueMonths: 0, daysInMora: 0, periodStart: cov, periodEnd: cov, isFuture: true, parsed: p };
        }
        var overdue = 0;
        for (var k = 0; k < 120; k++) {
          var zb = p.month - 1 + k;
          var cy = p.year + Math.floor(zb / 12);
          var cm = (zb % 12) + 1;
          var cs = makeClampedDate(cy, cm, p.day);
          if (cs.getTime() <= todayMid.getTime()) overdue++;
          else break;
        }
        var ezb = p.month - 1 + overdue;
        var ey = p.year + Math.floor(ezb / 12);
        var em = (ezb % 12) + 1;
        var pend = makeClampedDate(ey, em, p.day);
        var days = Math.max(0, Math.round((todayMid.getTime() - cov.getTime()) / 86400000));
        return { vigencyDay: p.day, overdueMonths: overdue, daysInMora: days, periodStart: cov, periodEnd: pend, isFuture: false, parsed: p };
      }

      function parseQuota(raw) {
        var trimmed = (raw || '').replace(/[$\\s]/g, '');
        if (!trimmed) return { status: 'empty' };
        if (trimmed === '-') return { status: 'non_positive' };
        if (!/^-?[\\d.,]+$/.test(trimmed)) return { status: 'invalid' };
        var hasDot = trimmed.indexOf('.') !== -1;
        var hasComma = trimmed.indexOf(',') !== -1;
        var norm = trimmed;
        if (hasDot && hasComma) {
          if (trimmed.lastIndexOf(',') > trimmed.lastIndexOf('.')) norm = trimmed.replace(/\\./g, '').replace(',', '.');
          else norm = trimmed.replace(/,/g, '');
        } else if (hasDot) {
          if (/^-?\\d{1,3}(\\.\\d{3})+$/.test(trimmed)) norm = trimmed.replace(/\\./g, '');
          else if (trimmed.split('.').length > 2) return { status: 'invalid' };
        } else if (hasComma) {
          if (/^-?\\d{1,3}(,\\d{3})+$/.test(trimmed)) norm = trimmed.replace(/,/g, '');
          else {
            if (trimmed.split(',').length > 2) return { status: 'invalid' };
            norm = trimmed.replace(',', '.');
          }
        }
        var num = Number(norm);
        if (!isFinite(num)) return { status: 'invalid' };
        if (num <= 0) return { status: 'non_positive' };
        return { status: 'valid', value: num };
      }

      function matchBracket(amount) {
        if (amount < 10000) return BRACKETS[0];
        if (amount < 30000) return BRACKETS[1];
        if (amount < 50000) return BRACKETS[2];
        if (amount < 100000) return BRACKETS[3];
        if (amount < 150000) return BRACKETS[4];
        return BRACKETS[5];
      }

      function applyMonthsSelection(nextMonths) {
        elMonths.value = String(nextMonths);
      }

      function applyDiscountSelection(pct) {
        currentDiscount = pct;
        var mCur = Math.max(1, parseInt(elMonths.value, 10) || 1);
        if (pct > 0 && mCur === 3) {
          offerDiscount3 = pct;
          manual3Val = '';
        } else if (pct > 0 && mCur === 6) {
          offerDiscount6 = pct;
          manual6Val = '';
        } else if (pct > 0 && mCur === 12) {
          offerDiscount12 = pct;
          manual12Val = '';
        }
      }

      function renderPresetButtons() {
        var mVal = Math.max(1, parseInt(elMonths.value, 10) || 1);
        elMonthsPresets.innerHTML = '';
        OFFER_PRESETS.forEach(function (m) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-chip mono' + (mVal === m ? ' active' : '');
          b.textContent = m + (m === 1 ? ' mes' : ' meses');
          b.onclick = function () {
            applyMonthsSelection(m);
            render();
          };
          elMonthsPresets.appendChild(b);
        });

        elDiscountPresets.innerHTML = '';
        DISCOUNT_PRESETS.forEach(function (pct) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-chip mono' + (currentDiscount === pct ? ' active' : '');
          b.textContent = pct === 0 ? '0%' : '-' + pct + '%';
          b.onclick = function () {
            applyDiscountSelection(pct);
            render();
          };
          elDiscountPresets.appendChild(b);
        });
        if (currentDiscount > 0 && DISCOUNT_PRESETS.indexOf(currentDiscount) === -1) {
          var customDtoSp = document.createElement('span');
          customDtoSp.className = 'btn-chip mono active';
          customDtoSp.style.cursor = 'default';
          customDtoSp.textContent = '-' + currentDiscount + '% (voz)';
          elDiscountPresets.appendChild(customDtoSp);
        }

        elOfferTipiMonths.innerHTML = '<span style="font-size:11px;font-weight:600;color:#475569;margin-right:2px;">Meses:</span>';
        OFFER_PRESETS.forEach(function (m) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-chip' + (mVal === m ? ' active' : '');
          b.style.padding = '3px 8px';
          b.style.fontSize = '11px';
          b.textContent = m + (m === 1 ? ' mes' : ' meses');
          b.onclick = function () {
            applyMonthsSelection(m);
            render();
          };
          elOfferTipiMonths.appendChild(b);
        });
        if (OFFER_PRESETS.indexOf(mVal) === -1) {
          var customMSp = document.createElement('span');
          customMSp.className = 'btn-chip mono active';
          customMSp.style.padding = '3px 8px';
          customMSp.style.fontSize = '11px';
          customMSp.style.cursor = 'default';
          customMSp.textContent = mVal + (mVal === 1 ? ' mes' : ' meses') + ' (voz)';
          elOfferTipiMonths.appendChild(customMSp);
        }

        elOfferTipiDiscounts.innerHTML = '<span style="font-size:11px;font-weight:600;color:#475569;margin-right:2px;">Descuento:</span>';
        DISCOUNT_PRESETS.forEach(function (pct) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-chip mono' + (currentDiscount === pct ? ' active' : '');
          b.style.padding = '3px 8px';
          b.style.fontSize = '11px';
          b.textContent = pct === 0 ? '0%' : '-' + pct + '%';
          b.onclick = function () {
            applyDiscountSelection(pct);
            render();
          };
          elOfferTipiDiscounts.appendChild(b);
        });
        if (currentDiscount > 0 && DISCOUNT_PRESETS.indexOf(currentDiscount) === -1) {
          var customTipDto = document.createElement('span');
          customTipDto.className = 'btn-chip mono active';
          customTipDto.style.padding = '3px 8px';
          customTipDto.style.fontSize = '11px';
          customTipDto.style.cursor = 'default';
          customTipDto.textContent = '-' + currentDiscount + '% (voz)';
          elOfferTipiDiscounts.appendChild(customTipDto);
        }
      }

      function renderTable(activeId) {
        var left = document.getElementById('table-left');
        var right = document.getElementById('table-right');
        left.innerHTML = '';
        right.innerHTML = '';
        BRACKETS.forEach(function (b, idx) {
          var tr = document.createElement('tr');
          if (b.id === activeId) tr.className = 'active-row';
          var td1 = document.createElement('td');
          td1.innerHTML = b.rangeLabel + ' <span class="mono" style="color:#64748b;font-size:12px;">(' + b.rangeNotation + ')</span>';
          var td2 = document.createElement('td');
          td2.className = 'mono';
          td2.style.textAlign = 'right';
          td2.style.whiteSpace = 'nowrap';
          td2.textContent = b.percentageLabel + (b.id === activeId ? ' · Activo' : '');
          tr.appendChild(td1);
          tr.appendChild(td2);
          (idx < 3 ? left : right).appendChild(tr);
        });
      }

      var lastTotalText = '';

      function render() {
        var todayText = formatShortDate(today);
        document.getElementById('header-today').textContent = 'Hoy: ' + todayText + ' · Esc para limpiar';
        document.getElementById('today-label').textContent = 'Hoy: ' + todayText;

        var parsed = parseQuota(elQuota.value);
        var elErr = document.getElementById('cuota-error');
        if (parsed.status === 'non_positive') {
          elQuota.classList.add('error');
          elErr.textContent = 'Ingresa un valor mayor a 0.';
          elErr.style.display = 'block';
        } else if (parsed.status === 'invalid') {
          elQuota.classList.add('error');
          elErr.textContent = 'Ingresa solo números válidos mayores a 0.';
          elErr.style.display = 'block';
        } else {
          elQuota.classList.remove('error');
          elErr.style.display = 'none';
        }

        var vStatus = elDate.value ? calcVigencyStatus(elDate.value) : null;
        elBtnAlDia.classList.toggle('hidden', !elDate.value);
        var daysInMora = vStatus ? vStatus.daysInMora : 0;

        var elVigSum = document.getElementById('vigency-summary');
        if (vStatus) {
          if (vStatus.isFuture) {
            elVigSum.innerHTML = 'Vigente hasta el <strong style="color:#1e293b;">' + formatShortDate(vStatus.periodStart) + '</strong> (día ' + vStatus.vigencyDay + ')';
          } else {
            elVigSum.innerHTML = 'Día ' + vStatus.vigencyDay + ' · <strong style="color:#1e293b;">' + formatShortDate(vStatus.periodStart) + ' al ' + formatShortDate(vStatus.periodEnd) + '</strong> · ' + vStatus.overdueMonths + (vStatus.overdueMonths === 1 ? ' mes adeudado' : ' meses adeudados');
          }
        } else {
          elVigSum.textContent = 'Ingresa la fecha hasta la que cubrió el pago para calcular meses adeudados y días en mora.';
        }

        var elMoraLbl = document.getElementById('dias-mora-label');
        elMoraLbl.textContent = 'Días en mora: ' + daysInMora;
        elMoraLbl.style.color = daysInMora > 90 ? '#b91c1c' : (daysInMora > 10 ? '#92400e' : '#163a5f');

        var totalMonths = Math.max(1, Math.min(120, parseInt(elMonths.value, 10) || 1));
        var splitInfo = calcPeriodSplit(elDate.value, totalMonths);
        renderPresetButtons();

        var elTerm = document.getElementById('alert-termination');
        var elNorm = document.getElementById('alert-normalization');
        var elAdj = document.getElementById('alert-adjustment');

        if (daysInMora > 90) {
          document.getElementById('alert-termination-title').textContent = 'TERMINACIÓN POR MORA (' + daysInMora + ' días calendario > 90 días)';
          elTerm.classList.remove('hidden');
          elNorm.classList.add('hidden');
        } else if (daysInMora > 10) {
          document.getElementById('alert-normalization-title').textContent = 'Normalización por mora (' + daysInMora + ' días · > 10 y ≤ 90 días)';
          elNorm.classList.remove('hidden');
          elTerm.classList.add('hidden');
        } else {
          elTerm.classList.add('hidden');
          elNorm.classList.add('hidden');
        }

        elAdj.classList.toggle('hidden', !(parsed.status === 'valid' || currentDiscount > 0 || totalMonths !== 1));

        elTabSim.classList.toggle('active', activeTab === 'sim');
        elTabOffer.classList.toggle('active', activeTab === 'offer');
        elViewSim.classList.toggle('hidden', activeTab !== 'sim');
        elViewOffer.classList.toggle('hidden', activeTab !== 'offer');
        elIncModal.classList.toggle('hidden', !incModalOpen);

        renderIncrementTab(parsed, vStatus, splitInfo.mNoInc, splitInfo.mInc);

        if (parsed.status !== 'valid') {
          lastTotalText = '';
          lastPaidThroughStr = '';
          lastGrandTotalVal = null;
          lastSubtotalVal = null;
          lastNewQuotaVal = null;
          if (elKpiQuotaValue) elKpiQuotaValue.textContent = '$ —';
          if (elKpiGrandTotal) elKpiGrandTotal.textContent = '$ —';
          if (elKpiPaidThrough) elKpiPaidThrough.textContent = '—';
          if (elKpiVigencyBase) elKpiVigencyBase.textContent = elDate.value || 'Sin fecha';
          if (elBtnCallCopyTipi) elBtnCallCopyTipi.disabled = true;
          if (elBtnSimOpenSheets) elBtnSimOpenSheets.disabled = true;
          if (elBtnOfferOpenSheets) elBtnOfferOpenSheets.disabled = true;
          if (elBtnCallCopyWa) elBtnCallCopyWa.disabled = true;
          if (elKpiReadyBadge) {
            elKpiReadyBadge.style.borderColor = '#fde68a';
            elKpiReadyBadge.style.background = '#fffbeb';
            elKpiReadyBadge.style.color = '#92400e';
            elKpiReadyBadge.setAttribute('title', 'Falta: ANTES, DESPUÉS, Total a pagar, Fecha de cierre');
          }
          if (elKpiReadyDot) elKpiReadyDot.style.background = '#f59e0b';
          if (elKpiReadyLabel) elKpiReadyLabel.textContent = 'Faltan datos';
          renderOfferTab(parsed, vStatus, totalMonths, null);
          document.getElementById('badge-rango').textContent = '';
          document.getElementById('grand-total').textContent = '$ —';
          document.getElementById('total-subtitle').textContent = 'Ingresa el valor actual de la cuota para calcular al instante.';
          elBtnCopy.classList.add('hidden');
          document.getElementById('unit-base').textContent = '$ —';
          document.getElementById('unit-pct').textContent = '—';
          document.getElementById('unit-new').textContent = '$ —';
          document.getElementById('no-inc-sub').textContent = '0 meses × $ —';
          document.getElementById('no-inc-total').textContent = '$ —';
          document.getElementById('inc-title').textContent = 'Cuotas con incremento (rango · desde 1 ene. 2027)';
          document.getElementById('inc-sub').textContent = '0 meses × $ —';
          document.getElementById('inc-total').textContent = '$ —';
          document.getElementById('discount-box').classList.add('hidden');
          document.getElementById('tipificacion-box').classList.add('hidden');
          elOfferTipiBox.classList.add('hidden');
          document.getElementById('footer-range').textContent = 'Tabla de incrementos por rango vigente';
          document.getElementById('footer-total').textContent = '';
          document.getElementById('table-active-label').textContent = '6 rangos vigentes';
          renderTable(null);
          return;
        }

        var baseQuota = Math.round(parsed.value);
        var bracket = matchBracket(parsed.value);
        var incUnit = Math.round(baseQuota * bracket.rate);
        var newQuota = Math.round(baseQuota + incUnit);

        var mNoInc = splitInfo.mNoInc, mInc = splitInfo.mInc;
        var noIncStart = splitInfo.noIncStart, noIncEnd = splitInfo.noIncEnd, incStart = splitInfo.incStart, incEnd = splitInfo.incEnd;

        var subNoInc = Math.round(mNoInc * baseQuota);
        var subInc = Math.round(mInc * newQuota);
        var subBefore = Math.round(subNoInc + subInc);
        var dtoAmt = Math.round(subBefore * (currentDiscount / 100));
        var grandTotal = Math.round(subBefore - dtoAmt);

        var noIncPeriod = noIncStart && noIncEnd ? ' · ' + formatShortDate(noIncStart) + ' al ' + formatShortDate(noIncEnd) : '';
        var incPeriod = incStart && incEnd ? ' · ' + formatShortDate(incStart) + ' al ' + formatShortDate(incEnd) : '';

        var baseDate = vStatus ? vStatus.periodStart : today;
        var paidThrough = addClampedMonths(baseDate, totalMonths);
        var cuotaWord = totalMonths === 1 ? 'Cuota' : 'Cuotas';
        var amountText = formatTipificacionAmount(grandTotal);
        var dateText = formatSlashDate(paidThrough);
        lastPaidThroughStr = dateText;
        lastGrandTotalVal = grandTotal;
        lastSubtotalVal = subBefore;
        lastNewQuotaVal = newQuota;
        if (elKpiQuotaValue) elKpiQuotaValue.textContent = formatCompactPesos(baseQuota) + ' → ' + formatCompactPesos(newQuota);
        if (elKpiGrandTotal) elKpiGrandTotal.textContent = formatCompactPesos(grandTotal) + ' (' + totalMonths + 'm' + (currentDiscount > 0 ? (' -' + currentDiscount + '%') : '') + ')';
        if (elKpiPaidThrough) elKpiPaidThrough.textContent = dateText;
        if (elKpiVigencyBase) elKpiVigencyBase.textContent = elDate.value || 'Sin fecha';
        var missingClose = [];
        if (!(baseQuota > 0)) missingClose.push('ANTES');
        if (!(newQuota > 0)) missingClose.push('DESPUÉS');
        if (!(grandTotal > 0)) missingClose.push('Total a pagar');
        if (!dateText) missingClose.push('Fecha de cierre');
        var readyClose = missingClose.length === 0;
        if (elBtnCallCopyTipi) elBtnCallCopyTipi.disabled = false;
        if (elBtnSimOpenSheets) elBtnSimOpenSheets.disabled = false;
        if (elBtnOfferOpenSheets) elBtnOfferOpenSheets.disabled = false;
        if (elBtnCallCopyWa) elBtnCallCopyWa.disabled = false;
        if (elKpiReadyBadge) {
          elKpiReadyBadge.style.borderColor = readyClose ? '#6ee7b7' : '#fde68a';
          elKpiReadyBadge.style.background = readyClose ? '#ecfdf5' : '#fffbeb';
          elKpiReadyBadge.style.color = readyClose ? '#065f46' : '#92400e';
          elKpiReadyBadge.setAttribute('title', readyClose ? 'Todos los datos de cierre listos (Alt+C copia tipificación)' : ('Falta: ' + missingClose.join(', ')));
        }
        if (elKpiReadyDot) elKpiReadyDot.style.background = readyClose ? '#10b981' : '#f59e0b';
        if (elKpiReadyLabel) elKpiReadyLabel.textContent = readyClose ? 'Listo para cerrar' : 'Faltan datos';
        var curMonth = String(today.getMonth() + 1).padStart(2, '0');
        var curYear2 = String(today.getFullYear()).slice(-2);
        var useDeadlinePrefix = activeTab === 'offer' || ((totalMonths === 3 || totalMonths === 6 || totalMonths === 12) && deadlineWasEdited);
        var parsedDeadlinePrefix = useDeadlinePrefix ? formatTipiDeadlineDate(elOfferDeadline.value || '', today) : null;
        var prefixDate = parsedDeadlinePrefix || ('XX-' + curMonth + '-' + curYear2);
        var agreementTitle = isWhatsApp ? 'Acuerdo De Pago Whatsapp' : 'Acuerdo De Pago';
        elBtnWa.classList.toggle('active', isWhatsApp);
        elBtnWa.setAttribute('aria-pressed', isWhatsApp ? 'true' : 'false');
        elBtnOfferWa.classList.toggle('active', isWhatsApp);
        elBtnOfferWa.setAttribute('aria-pressed', isWhatsApp ? 'true' : 'false');
        var rawChLabel = (typeof callPaymentChannel === 'string') ? callPaymentChannel.trim() : '';
        var channelLabel = VALID_PAYMENT_CHANNEL_MAP[rawChLabel] ? rawChLabel : 'Bancolombia';
        if (currentDiscount > 0) {
          lastTotalText = agreementTitle + ': ' + prefixDate + ' ' + channelLabel + ' ' + amountText + ', Paga ' + totalMonths + ' ' + cuotaWord + ' Con El ' + currentDiscount + '% De Descuento Quedando Al Dia Hasta El ' + dateText;
        } else {
          lastTotalText = agreementTitle + ': ' + prefixDate + ' ' + channelLabel + ' ' + amountText + ', Paga ' + totalMonths + ' ' + cuotaWord + ' Quedando Al Dia Hasta El ' + dateText;
        }
        document.getElementById('tipificacion-preview').textContent = lastTotalText;
        document.getElementById('tipificacion-box').classList.remove('hidden');
        elOfferTipiPreview.textContent = lastTotalText;
        elOfferTipiBox.classList.remove('hidden');

        var totalFormatted = formatPesos(grandTotal);
        renderOfferTab(parsed, vStatus, totalMonths, {
          total: totalFormatted,
          months: totalMonths,
          cuotaWord: totalMonths === 1 ? 'cuota' : 'cuotas',
          dtoSuffix: currentDiscount > 0 ? ' · con ' + currentDiscount + '% de descuento' : '',
          dateText: dateText
        });
        document.getElementById('badge-rango').textContent = 'Rango ' + bracket.percentageLabel;
        document.getElementById('grand-total').textContent = totalFormatted;
        document.getElementById('total-subtitle').textContent = totalMonths + (totalMonths === 1 ? ' mes en total' : ' meses en total') + ' · ' + mNoInc + ' sin incremento / ' + mInc + ' con incremento' + (currentDiscount > 0 ? ' (−' + currentDiscount + '% dto.)' : '');
        elBtnCopy.classList.remove('hidden');

        document.getElementById('unit-base').textContent = formatPesos(baseQuota);
        document.getElementById('unit-pct').textContent = bracket.percentageLabel;
        document.getElementById('unit-new').textContent = formatPesos(newQuota);

        document.getElementById('no-inc-sub').textContent = mNoInc + (mNoInc === 1 ? ' mes' : ' meses') + ' × ' + formatPesos(baseQuota) + noIncPeriod;
        document.getElementById('no-inc-total').textContent = formatPesos(subNoInc);
        document.getElementById('inc-title').textContent = 'Cuotas con incremento (' + bracket.percentageLabel + ' · desde 1 ene. 2027)';
        document.getElementById('inc-sub').textContent = mInc + (mInc === 1 ? ' mes' : ' meses') + ' × ' + formatPesos(newQuota) + incPeriod;
        document.getElementById('inc-total').textContent = formatPesos(subInc);

        var elDtoBox = document.getElementById('discount-box');
        if (currentDiscount > 0) {
          elDtoBox.classList.remove('hidden');
          document.getElementById('sub-before-dto').textContent = formatPesos(subBefore);
          document.getElementById('dto-label').textContent = 'Descuento aplicado (-' + currentDiscount + '%)';
          document.getElementById('dto-amount').textContent = '−' + formatPesos(dtoAmt);
        } else {
          elDtoBox.classList.add('hidden');
        }

        document.getElementById('footer-range').textContent = 'Rango ' + bracket.rangeLabel + ' (' + bracket.percentageLabel + ' → ' + formatPesos(newQuota) + ' c/u).';
        document.getElementById('footer-total').textContent = 'Total: ' + totalFormatted;
        document.getElementById('table-active-label').textContent = 'Tramo activo: ' + bracket.rangeNotation + ' (' + bracket.percentageLabel + ')';
        renderTable(bracket.id);
      }

      function clearAll() {
        if (liveParseTimer) { clearTimeout(liveParseTimer); liveParseTimer = null; }
        if (pauseCommitTimer) { clearTimeout(pauseCommitTimer); pauseCommitTimer = null; }
        pendingFinalTxt = '';
        pendingInterimTxt = '';
        lastSpeechConf = null;
        lastEngineStartedAt = 0;
        recentFinalSegments = [];
        lastAppliedHash = '';
        lastBufferedFinalNorm = '';
        processedFinals = {};
        processedFinalKeys = [];
        callPaymentChannel = null;
        callAnchor = {};
        elQuota.value = '';
        elDate.value = '';
        elMonths.value = '1';
        currentDiscount = 0;
        isWhatsApp = false;
        offerMsgMode = 'offer36';
        elOfferPhone.value = '';
        elOfferClientName.value = '';
        elOfferContract.value = '';
        if (elSimPhone) elSimPhone.value = '';
        if (elSimClientName) elSimClientName.value = '';
        if (elSimContract) elSimContract.value = '';
        if (elSheetsModal) elSheetsModal.classList.add('hidden');
        if (elSheetsDraftSection) elSheetsDraftSection.classList.add('hidden');
        elOfferSaldo.value = '';
        elIncBeforeManual.value = '';
        elIncAfterManual.value = '';
        elIncCustomObj.value = '';
        incObjection = 'origin';
        incModalOpen = false;
        manual3Val = '';
        manual6Val = '';
        manual12Val = '';
        offerDiscount3 = 10;
        offerDiscount6 = 10;
        offerDiscount12 = 10;
        lastPaidThroughStr = '';
        lastGrandTotalVal = null;
        lastSubtotalVal = null;
        lastNewQuotaVal = null;
        elVoiceInput.value = '';
        callTranscriptBuffer = [];
        callArchivedBuffer = [];
        droppedArchiveCount = 0;
        callTurns = [];
        elVoiceError.classList.add('hidden');
        elCallLiveCaption.textContent = '';
        elCallLiveCaption.classList.add('hidden');
        renderCallBuffer();
        renderCallTurns();
        selectedNoAgreementId = null;
        selectedDialSubstatus = null;
        copiedNoAgreementFlag = false;
        if (copiedNoAgreementTimer) { clearTimeout(copiedNoAgreementTimer); copiedNoAgreementTimer = null; }
        renderNoAgreementPanels();
        if (voiceAudioUrl) {
          URL.revokeObjectURL(voiceAudioUrl);
          voiceAudioUrl = null;
          elVoiceAudioWrap.classList.add('hidden');
        }
        render();
        if (!callActive) {
          if (activeTab === 'offer') elOfferQuota.focus();
          else elQuota.focus();
        }
      }

      function formatPercentEs(pct) {
        var rounded = Math.round(pct * 100) / 100;
        return rounded.toFixed(2).replace('.', ',') + '%';
      }

      function calcPeriodSplit(vigIso, totM) {
        var mNoInc = 0, mInc = 0;
        var noIncStart = null, noIncEnd = null, incStart = null, incEnd = null;
        var parsedDate = parseIsoDate(vigIso);
        if (!parsedDate) {
          mInc = totM;
        } else {
          for (var k = 0; k < totM; k++) {
            var sz = parsedDate.month - 1 + k;
            var cs = makeClampedDate(parsedDate.year + Math.floor(sz / 12), (sz % 12) + 1, parsedDate.day);
            var ez = parsedDate.month - 1 + k + 1;
            var ce = makeClampedDate(parsedDate.year + Math.floor(ez / 12), (ez % 12) + 1, parsedDate.day);
            if (cs.getTime() < INCREMENT_START.getTime()) {
              mNoInc++;
              if (!noIncStart) noIncStart = cs;
              noIncEnd = ce;
            } else {
              mInc++;
              if (!incStart) incStart = cs;
              incEnd = ce;
            }
          }
        }
        return { mNoInc: mNoInc, mInc: mInc, noIncStart: noIncStart, noIncEnd: noIncEnd, incStart: incStart, incEnd: incEnd, parsedDate: parsedDate };
      }

      function buildArrearsSeparationParagraph(safeOverdue, safeNoIncM, safeIncM, bFmt, aFmt) {
        if (safeOverdue > 0 && bFmt && aFmt) {
          if (safeNoIncM > 0 && safeIncM > 0) {
            return 'Para total claridad en su caso (' + safeOverdue + (safeOverdue === 1 ? ' cuota atrasada' : ' cuotas atrasadas') + '): 1) las ' + safeNoIncM + (safeNoIncM === 1 ? ' cuota' : ' cuotas') + ' con vigencia anterior al 1 de enero de 2027 se cobran a la tarifa sin incremento de ' + bFmt + '; 2) las ' + safeIncM + (safeIncM === 1 ? ' cuota' : ' cuotas') + ' con vigencia desde el 1 de enero de 2027 en adelante aplican el nuevo valor de ' + aFmt + '.';
          }
          return 'Para total claridad sobre sus ' + safeOverdue + (safeOverdue === 1 ? ' cuota atrasada' : ' cuotas atrasadas') + ': 1) todas las cuotas con vigencia anterior al 1 de enero de 2027 se cobran a la tarifa sin incremento de ' + bFmt + '; 2) únicamente las cuotas con vigencia desde el 1 de enero de 2027 en adelante aplican el incremento anual a ' + aFmt + '.';
        }
        if (safeOverdue > 0 && bFmt) {
          return 'Sobre sus ' + safeOverdue + (safeOverdue === 1 ? ' cuota atrasada' : ' cuotas atrasadas') + ': las cuotas con vigencia anterior al 1 de enero de 2027 se mantienen sin incremento en ' + bFmt + ', mientras que el ajuste anual rige desde las cuotas con vigencia a partir del 1 de enero de 2027.';
        }
        return '';
      }

      function renderIncrementTab(parsedQ, vStatus, mNoInc, mInc) {

        var simBefore = null, simAfter = null, simInc = null, simPct = null;
        if (parsedQ.status === 'valid') {
          var bQ = Math.round(parsedQ.value);
          var br = matchBracket(parsedQ.value);
          simInc = Math.round(bQ * br.rate);
          simAfter = Math.round(bQ + simInc);
          simBefore = bQ;
          simPct = br.percentageLabel;
        }
        elIncBeforeManual.placeholder = simBefore !== null ? formatCompactPesos(simBefore) : 'Ej. 47.200';
        elIncAfterManual.placeholder = simAfter !== null ? formatCompactPesos(simAfter) : 'Ej. 51.920';

        var manB = parseQuota(elIncBeforeManual.value);
        var manA = parseQuota(elIncAfterManual.value);
        var usingMan = manB.status === 'valid' || manA.status === 'valid';
        var resBefore = manB.status === 'valid' ? Math.round(manB.value) : simBefore;
        var resAfter = manA.status === 'valid'
          ? Math.round(manA.value)
          : (manB.status === 'valid'
              ? (simBefore !== null && Math.round(manB.value) === simBefore ? simAfter : null)
              : simAfter);
        var resInc = usingMan
          ? (resBefore !== null && resAfter !== null ? Math.round(resAfter - resBefore) : null)
          : simInc;

        var resPctDisplay = null;
        if (!usingMan && simPct) {
          resPctDisplay = simPct.replace(/^\\+/, '');
        } else if (resBefore !== null && resAfter !== null && resBefore > 0) {
          resPctDisplay = formatPercentEs(((resAfter - resBefore) / resBefore) * 100);
        }

        var bFmt = resBefore !== null ? formatCompactPesos(resBefore) : null;
        var aFmt = resAfter !== null ? formatCompactPesos(resAfter) : null;
        var iFmt = resInc !== null ? formatCompactPesos(resInc) : null;

        var missingFields = [];
        if (!bFmt) missingFields.push('valor anterior (ANTES)');
        if (!aFmt) missingFields.push('valor nuevo desde enero de 2027 (DESPUÉS)');
        if (!iFmt) missingFields.push('valor del incremento en pesos');
        if (!resPctDisplay) missingFields.push('porcentaje del incremento');

        if (bFmt && aFmt) {
          var badgeTxt = bFmt + ' → ' + aFmt;
          if (iFmt || resPctDisplay) {
            badgeTxt += ' (' + (iFmt ? iFmt : '') + (resPctDisplay ? (iFmt ? ' · ' + resPctDisplay : resPctDisplay) : '') + ')';
          }
          elIncSummaryBadge.textContent = badgeTxt;
        } else if (bFmt) {
          elIncSummaryBadge.textContent = 'Solo ANTES: ' + bFmt;
        } else if (aFmt) {
          elIncSummaryBadge.textContent = 'Solo DESPUÉS: ' + aFmt;
        } else {
          elIncSummaryBadge.textContent = 'Automático desde calculadora';
        }

        var objOptions = [
          { id: 'origin', label: '¿Por qué sube cada año?' },
          { id: 'budget', label: 'Dice que el alza es alta o inesperada' },
          { id: 'necessity', label: 'Guion base completo (Enero 2027)' },
          { id: 'summary', label: 'Pide claridad / Resumen breve' }
        ];
        elIncObjections.innerHTML = '';
        objOptions.forEach(function (opt) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-chip' + (incObjection === opt.id ? ' active' : '');
          b.style.textAlign = 'left';
          b.style.padding = '8px 10px';
          b.textContent = opt.label;
          b.onclick = function () { incObjection = opt.id; render(); };
          elIncObjections.appendChild(b);
        });

        var clN = (elOfferClientName.value || '').trim();
        var custO = (elIncCustomObj.value || '').trim();
        var greet = clN ? ('Hola ' + clN + ', ') : '';
        var custAck = custO ? ('Entiendo su inquietud sobre "' + custO + '". ') : '';
        var prefix = greet + custAck;
        var drivers = 'como los servicios religiosos, las flores, el transporte de las carrozas, las bóvedas y los procesos de cremación, entre otros';

        var safeOverdue = (vStatus && vStatus.overdueMonths > 0) ? Math.round(vStatus.overdueMonths) : 0;
        var safeDaysMora = (vStatus && vStatus.daysInMora > 0) ? Math.round(vStatus.daysInMora) : 0;
        var safeNoIncM = (typeof mNoInc === 'number' && mNoInc > 0) ? Math.round(mNoInc) : 0;
        var safeIncM = (typeof mInc === 'number' && mInc > 0) ? Math.round(mInc) : 0;
        var arrearsSep = buildArrearsSeparationParagraph(safeOverdue, safeNoIncM, safeIncM, bFmt, aFmt);
        var moraAlertSuffix = safeOverdue > 0
          ? (' · Mora: ' + safeOverdue + (safeOverdue === 1 ? ' cuota atrasada' : ' cuotas atrasadas') + (safeDaysMora > 0 ? (' (' + safeDaysMora + ' días en mora)') : '') + (elDate.value ? (' · cobertura al ' + elDate.value) : ''))
          : '';

        var changeClause = '';
        var missingNote = '';
        if (bFmt && aFmt && iFmt && resPctDisplay) {
          changeClause = 'pasando de ' + bFmt + ' a ' + aFmt + ' (un incremento de ' + iFmt + ', equivalente al ' + resPctDisplay + ')';
        } else if (bFmt && aFmt) {
          var mp = [];
          if (!iFmt) mp.push('valor del incremento');
          if (!resPctDisplay) mp.push('porcentaje');
          changeClause = 'pasando de ' + bFmt + ' a ' + aFmt + (iFmt ? (' (un incremento de ' + iFmt + ')') : (resPctDisplay ? (' (equivalente al ' + resPctDisplay + ')') : ''));
          if (mp.length) missingNote = ' (Nota: no está disponible en los datos el ' + mp.join(' ni el ') + ').';
        } else if (bFmt) {
          changeClause = 'tomando como base su cuota actual de ' + bFmt + (resPctDisplay ? (' (porcentaje registrado: ' + resPctDisplay + ')') : '');
          missingNote = ' (Dato no disponible en este caso: aún no se cuenta con el valor exacto DESPUÉS desde enero de 2027 ni el incremento en pesos).';
        } else if (aFmt) {
          changeClause = 'quedando en ' + aFmt + ' desde enero de 2027';
          missingNote = ' (Dato no disponible en este caso: aún no se cuenta con el valor exacto ANTES, el incremento en pesos ni el porcentaje).';
        } else {
          changeClause = 'con actualización de tarifa según los datos registrados en sistema';
          missingNote = ' (Datos no disponibles en este caso: ingrese ANTES y DESPUÉS o el valor en calculadora para informar las cifras exactas).';
        }

        var alertaText = (bFmt && aFmt)
          ? ('Alerta Cartera: Valor en sistema ' + bFmt + ' → ' + aFmt + ((iFmt || resPctDisplay) ? (' (incremento de ' + (iFmt || 'dato no disponible') + ', equivalente al ' + (resPctDisplay || 'dato no disponible') + ')') : '') + moraAlertSuffix + '.')
          : ('Alerta Cartera: ' + (bFmt ? ('Valor ANTES disponible: ' + bFmt + '. ') : (aFmt ? ('Valor DESPUÉS disponible: ' + aFmt + '. ') : 'Sin valores numéricos cargados en calculadora. ')) + 'Faltan por definir: ' + missingFields.join(', ') + moraAlertSuffix + '.');

        elIncAlertaCartera.textContent = alertaText;
        if (missingFields.length > 0) {
          elIncAlertaCartera.style.background = '#fffbeb';
          elIncAlertaCartera.style.borderColor = '#fde68a';
          elIncAlertaCartera.style.color = '#78350f';
        } else {
          elIncAlertaCartera.style.background = '#f8fafc';
          elIncAlertaCartera.style.borderColor = '#e2e8f0';
          elIncAlertaCartera.style.color = '#0f2942';
        }

        var resp = '';

        if (incObjection === 'origin') {
          var pOrigin = [
            prefix + 'A partir de enero de 2027 su cuota funeraria tendrá una actualización anual, ' + changeClause + '.' + missingNote,
            'Esto se debe a que la actualización se realiza cada año porque los costos necesarios para prestar los servicios funerarios también aumentan anualmente, ' + drivers + '.',
            'Esta actualización nos permite mantener la prestación de nuestros servicios y brindarle el respaldo y acompañamiento que usted y su familia necesitan en esos momentos difíciles.'
          ];
          if (arrearsSep) pOrigin.push(arrearsSep);
          resp = pOrigin.join('\\n\\n');
        } else if (incObjection === 'budget') {
          var impactComparison = (bFmt && aFmt && iFmt && resPctDisplay)
            ? ('pasando de ' + bFmt + ' a ' + aFmt + ', lo que representa un incremento puntual de ' + iFmt + ' (equivalente al ' + resPctDisplay + ')')
            : (changeClause + missingNote);
          var pBudget = [
            prefix + 'Comprendo su inquietud frente al ajuste. En su caso específico, a partir de enero de 2027 su cuota funeraria tendrá una actualización anual, ' + impactComparison + '.',
            'Este incremento responde directamente a que los costos necesarios para prestar los servicios funerarios también aumentan cada año, ' + drivers + '.',
            'Mantener la cuota actualizada nos permite sostener la prestación de nuestros servicios y darle la tranquilidad de contar con el respaldo y acompañamiento que usted y su familia necesitan en esos momentos difíciles, sin enfrentar costos imprevistos al momento del servicio.'
          ];
          if (arrearsSep) pBudget.push(arrearsSep);
          resp = pBudget.join('\\n\\n');
        } else if (incObjection === 'necessity') {
          var baseN = prefix + 'A partir de enero de 2027 su cuota funeraria tendrá una actualización anual, ' + changeClause + '.' + missingNote + ' Esto se debe a que los costos necesarios para prestar los servicios funerarios también aumentan cada año, ' + drivers + '. Esta actualización nos permite mantener la prestación de nuestros servicios y brindarle el respaldo y acompañamiento que usted y su familia necesitan en esos momentos difíciles.';
          resp = arrearsSep ? (baseN + '\\n\\n' + arrearsSep) : baseN;
        } else {
          var sumPhrase = (bFmt && aFmt)
            ? ('de ' + bFmt + ' a ' + aFmt + (iFmt && resPctDisplay ? (' (incremento de ' + iFmt + ', equivalente al ' + resPctDisplay + ')') : ''))
            : changeClause;
          var baseS = prefix + 'En resumen, a partir de enero de 2027 su cuota funeraria pasa ' + sumPhrase + ' debido al aumento anual en costos de servicios religiosos, flores, carrozas, bóvedas y cremación, entre otros, para mantener la prestación del servicio y el respaldo a usted y su familia.' + missingNote;
          resp = arrearsSep ? (baseS + '\\n\\n' + arrearsSep) : baseS;
        }

        lastIncMessage = resp;
        elIncResponsePreview.textContent = resp;

        var showInlineDebate = parsedQ.status === 'valid';
        elOfferDebateBox.classList.toggle('hidden', !showInlineDebate);
        elSimDebateBox.classList.toggle('hidden', !showInlineDebate);
        if (showInlineDebate) {
          elOfferDebateAlerta.textContent = alertaText;
          elOfferDebateText.textContent = resp;
          elSimDebateAlerta.textContent = alertaText;
          elSimDebateText.textContent = resp;
        }

        var nPh = normalizeWaPhone(elOfferPhone.value);
        if (nPh) {
          elBtnSendIncWa.setAttribute('href', 'https://wa.me/' + nPh + '?text=' + encodeURIComponent(resp));
          elBtnSendIncWa.classList.remove('hidden');
        } else {
          elBtnSendIncWa.classList.add('hidden');
        }
      }

      elTabSim.addEventListener('click', function () { activeTab = 'sim'; render(); });
      elTabOffer.addEventListener('click', function () {
        activeTab = 'offer';
        var mCur = Math.max(1, parseInt(elMonths.value, 10) || 1);
        if (mCur === 3) currentDiscount = offerDiscount3 !== null ? offerDiscount3 : 10;
        else if (mCur === 6) currentDiscount = offerDiscount6 !== null ? offerDiscount6 : 10;
        else if (mCur === 12) currentDiscount = offerDiscount12 !== null ? offerDiscount12 : 10;
        render();
      });
      elBtnOpenIncSim.addEventListener('click', function () { incModalOpen = true; render(); });
      elBtnOpenIncOffer.addEventListener('click', function () { incModalOpen = true; render(); });
      elBtnCloseInc.addEventListener('click', function () { incModalOpen = false; render(); });
      elIncModal.addEventListener('click', function (e) {
        if (e.target === elIncModal) { incModalOpen = false; render(); }
      });

      elIncBeforeManual.addEventListener('input', render);
      elIncAfterManual.addEventListener('input', render);
      elIncCustomObj.addEventListener('input', render);

      elOfferQuota.addEventListener('input', function () { elQuota.value = elOfferQuota.value; render(); });
      elOfferVigency.addEventListener('change', function () {
        elDate.value = elOfferVigency.value;
        if (!elDate.value) {
          elMonths.value = '1';
          currentDiscount = 0;
        } else {
          var st = calcVigencyStatus(elDate.value);
          if (st) applyMonthsSelection(Math.max(1, st.overdueMonths));
        }
        render();
      });
      elOfferSaldo.addEventListener('input', render);
      elOfferClientName.addEventListener('input', function () {
        if (elSimClientName && elSimClientName.value !== elOfferClientName.value) elSimClientName.value = elOfferClientName.value;
        render();
      });
      try {
        var savedAdv = localStorage.getItem('jardines_renacer_advisor_name_v1');
        if (savedAdv && elOfferAdvisor) elOfferAdvisor.value = savedAdv;
        var savedDdl = localStorage.getItem('jardines_renacer_deadline_text_v1');
        if (savedDdl && elOfferDeadline) elOfferDeadline.value = savedDdl;
      } catch (e) {}
      elOfferAdvisor.addEventListener('input', function () {
        try { localStorage.setItem('jardines_renacer_advisor_name_v1', elOfferAdvisor.value || ''); } catch (e) {}
        render();
      });
      elOfferDeadline.addEventListener('input', function () {
        deadlineWasEdited = true;
        try { localStorage.setItem('jardines_renacer_deadline_text_v1', elOfferDeadline.value || ''); } catch (e) {}
        render();
      });
      elOfferPhone.addEventListener('input', function () {
        if (elSimPhone && elSimPhone.value !== elOfferPhone.value) elSimPhone.value = elOfferPhone.value;
        render();
      });
      elOfferContract.addEventListener('input', function () {
        if (elSimContract && elSimContract.value !== elOfferContract.value) elSimContract.value = elOfferContract.value;
        render();
      });
      if (elSimClientName) {
        elSimClientName.addEventListener('input', function () {
          if (elOfferClientName.value !== elSimClientName.value) elOfferClientName.value = elSimClientName.value;
          render();
        });
      }
      if (elSimPhone) {
        elSimPhone.addEventListener('input', function () {
          if (elOfferPhone.value !== elSimPhone.value) elOfferPhone.value = elSimPhone.value;
          render();
        });
      }
      if (elSimContract) {
        elSimContract.addEventListener('input', function () {
          if (elOfferContract.value !== elSimContract.value) elOfferContract.value = elSimContract.value;
          render();
        });
      }
      elOfferPrimaToggle.addEventListener('click', function () { offerIncludePrima = !offerIncludePrima; render(); });

      elQuota.addEventListener('input', render);
      elQuota.addEventListener('focus', function () { elQuota.select(); });
      elQuota.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); clearAll(); }
      });

      elDate.addEventListener('change', function () {
        if (!elDate.value) {
          elMonths.value = '1';
          currentDiscount = 0;
        } else {
          var st = calcVigencyStatus(elDate.value);
          if (st) applyMonthsSelection(Math.max(1, st.overdueMonths));
        }
        render();
      });

      elBtnAlDia.addEventListener('click', function () {
        elDate.value = '';
        elMonths.value = '1';
        currentDiscount = 0;
        render();
      });

      elBtnWa.addEventListener('click', function () {
        isWhatsApp = !isWhatsApp;
        render();
      });

      elBtnOfferWa.addEventListener('click', function () {
        isWhatsApp = !isWhatsApp;
        render();
      });

      elBtnOfferMode36.addEventListener('click', function () {
        offerMsgMode = 'offer36';
        render();
      });

      elBtnOfferModeRetention.addEventListener('click', function () {
        offerMsgMode = 'retention';
        render();
      });

      elBtnOfferModeReminder.addEventListener('click', function () {
        offerMsgMode = 'reminder';
        render();
      });

      [elOfferContract, elOfferQuota, elOfferSaldo, elOfferPhone, elOfferClientName, elIncBeforeManual, elIncAfterManual, elIncCustomObj].forEach(function (inp) {
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') {
            e.preventDefault();
            if (incModalOpen) { incModalOpen = false; render(); }
            else clearAll();
          }
        });
      });

      elMonths.addEventListener('input', function () {
        render();
      });
      elMonths.addEventListener('focus', function () { elMonths.select(); });
      elBtnClear.addEventListener('click', clearAll);

      function copyText(text, btn, doneLabel, resetLabel) {
        if (!text) return;
        function done() {
          btn.textContent = doneLabel;
          setTimeout(function () { btn.textContent = resetLabel; }, 1600);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(fallbackCopy);
        } else {
          fallbackCopy();
        }
        function fallbackCopy() {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); done(); } catch (e) {}
          document.body.removeChild(ta);
        }
      }

      elBtnCopy.addEventListener('click', function () {
        copyText(lastTotalText, elBtnCopy, 'Tipificación copiada', 'Copiar tipificación');
      });

      elBtnCopyOffer.addEventListener('click', function () {
        copyText(lastOfferMessage, elBtnCopyOffer, 'Mensaje copiado', 'Copiar mensaje');
      });

      elBtnOfferCopyTipi.addEventListener('click', function () {
        copyText(lastTotalText, elBtnOfferCopyTipi, 'Tipificación copiada', 'Copiar tipificación');
      });

      function buildNoAgreementText(tplId, subVal) {
        var base = '';
        if (tplId) {
          for (var i = 0; i < NO_AGREEMENT_TEMPLATES.length; i++) {
            if (NO_AGREEMENT_TEMPLATES[i].id === tplId) { base = NO_AGREEMENT_TEMPLATES[i].text; break; }
          }
        }
        if (base && subVal) return base.replace(/\\.$/, '') + '. ' + subVal;
        return base || subVal || '';
      }

      function copyNoAgreementText(txt) {
        if (!txt) return;
        function markDone() {
          copiedNoAgreementFlag = true;
          renderNoAgreementPanels();
          if (copiedNoAgreementTimer) clearTimeout(copiedNoAgreementTimer);
          copiedNoAgreementTimer = setTimeout(function () {
            copiedNoAgreementFlag = false;
            copiedNoAgreementTimer = null;
            renderNoAgreementPanels();
          }, 1800);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(markDone).catch(fallbackCopyNoAg);
        } else {
          fallbackCopyNoAg();
        }
        function fallbackCopyNoAg() {
          var ta = document.createElement('textarea');
          ta.value = txt;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); markDone(); } catch (e) {}
          document.body.removeChild(ta);
        }
      }

      function renderSingleNoAgreementBox(container) {
        if (!container) return;
        container.innerHTML = '';
        var finalTxt = buildNoAgreementText(selectedNoAgreementId, selectedDialSubstatus);

        var header = document.createElement('div');
        header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;';
        var titleWrap = document.createElement('div');
        var pTitle = document.createElement('p');
        pTitle.style.cssText = 'margin:0;font-size:11px;font-weight:700;color:#0f2942;';
        pTitle.textContent = 'Gestión sin acuerdo / novedad';
        var pSub = document.createElement('p');
        pSub.style.cssText = 'margin:2px 0 0;font-size:10px;color:#64748b;';
        pSub.textContent = 'Copia directa en 1 clic sin usar voz ni alterar la calculadora';
        titleWrap.appendChild(pTitle);
        titleWrap.appendChild(pSub);
        header.appendChild(titleWrap);

        if (finalTxt) {
          var actions = document.createElement('div');
          actions.style.cssText = 'display:flex;align-items:center;gap:6px;';
          var btnCopy = document.createElement('button');
          btnCopy.type = 'button';
          btnCopy.className = 'btn-copy';
          btnCopy.style.cssText = copiedNoAgreementFlag
            ? 'padding:4px 10px;font-size:11px;background:#059669;border-color:#059669;color:#fff;'
            : 'padding:4px 10px;font-size:11px;background:#163a5f;border-color:#163a5f;color:#fff;';
          btnCopy.textContent = copiedNoAgreementFlag ? 'Copiada' : 'Copiar novedad';
          btnCopy.onclick = function () { copyNoAgreementText(finalTxt); };
          var btnSheetsNoAg = document.createElement('button');
          btnSheetsNoAg.type = 'button';
          btnSheetsNoAg.className = 'btn-secondary';
          btnSheetsNoAg.style.cssText = 'height:auto;padding:4px 10px;font-size:11px;background:#ecfdf5;color:#065f46;border-color:#059669;';
          btnSheetsNoAg.textContent = 'Aceptar y pasar a Sheets';
          btnSheetsNoAg.onclick = function () { openSheetsModal('no_agreement', finalTxt); };
          var btnClr = document.createElement('button');
          btnClr.type = 'button';
          btnClr.className = 'btn-chip';
          btnClr.style.cssText = 'padding:4px 8px;font-size:11px;';
          btnClr.textContent = 'Limpiar';
          btnClr.onclick = function () {
            selectedNoAgreementId = null;
            selectedDialSubstatus = null;
            copiedNoAgreementFlag = false;
            renderNoAgreementPanels();
          };
          actions.appendChild(btnCopy);
          actions.appendChild(btnSheetsNoAg);
          actions.appendChild(btnClr);
          header.appendChild(actions);
        }
        container.appendChild(header);

        var tplRow = document.createElement('div');
        tplRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;';
        NO_AGREEMENT_TEMPLATES.forEach(function (tpl) {
          var active = selectedNoAgreementId === tpl.id;
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-chip' + (active ? ' active' : '');
          b.style.cssText = 'padding:4px 10px;font-size:11px;font-weight:600;' + (active ? 'background:#163a5f;border-color:#163a5f;color:#fff;' : 'border-color:#bfdbfe;color:#163a5f;background:#fff;');
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
          b.title = tpl.text;
          b.textContent = tpl.shortLabel;
          b.onclick = function () {
            selectedNoAgreementId = selectedNoAgreementId === tpl.id ? null : tpl.id;
            var nt = buildNoAgreementText(selectedNoAgreementId, selectedDialSubstatus);
            renderNoAgreementPanels();
            if (nt) copyNoAgreementText(nt);
          };
          tplRow.appendChild(b);
        });
        container.appendChild(tplRow);

        var subLabel = document.createElement('p');
        subLabel.style.cssText = 'margin:0 0 4px;font-size:10px;font-weight:600;color:#475569;';
        subLabel.textContent = 'Subestado de marcación (combina o copia directo)';
        container.appendChild(subLabel);

        var subRow = document.createElement('div');
        subRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
        DIAL_SUBSTATUS_OPTIONS.forEach(function (sub) {
          var active = selectedDialSubstatus === sub;
          var sb = document.createElement('button');
          sb.type = 'button';
          sb.className = 'btn-chip' + (active ? ' active' : '');
          sb.style.cssText = 'padding:3px 8px;font-size:11px;' + (active ? 'background:#1e293b;border-color:#1e293b;color:#fff;' : 'border-color:#cbd5e1;color:#334155;background:rgba(255,255,255,0.9);');
          sb.setAttribute('aria-pressed', active ? 'true' : 'false');
          sb.textContent = sub;
          sb.onclick = function () {
            selectedDialSubstatus = selectedDialSubstatus === sub ? null : sub;
            var nt = buildNoAgreementText(selectedNoAgreementId, selectedDialSubstatus);
            renderNoAgreementPanels();
            if (nt) copyNoAgreementText(nt);
          };
          subRow.appendChild(sb);
        });
        container.appendChild(subRow);

        if (finalTxt) {
          var preview = document.createElement('p');
          preview.className = 'mono';
          preview.style.cssText = 'margin:8px 0 0;font-size:12px;color:#1e293b;background:rgba(255,255,255,0.85);border:1px solid #bfdbfe;border-radius:8px;padding:8px 12px;word-break:break-word;';
          preview.textContent = finalTxt;
          container.appendChild(preview);
        }
      }

      function renderNoAgreementPanels() {
        renderSingleNoAgreementBox(elOfferNoAgreementBox);
        renderSingleNoAgreementBox(elSimNoAgreementBox);
      }

      elBtnCopyInc.addEventListener('click', function () {
        copyText(lastIncMessage, elBtnCopyInc, 'Respuesta copiada', 'Copiar respuesta');
      });

      elBtnOfferDebateOpen.addEventListener('click', function () { incModalOpen = true; render(); });
      elBtnSimDebateOpen.addEventListener('click', function () { incModalOpen = true; render(); });

      var VOICE_MONTHS = {
        enero: 1, ene: 1, febrero: 2, feb: 2, marzo: 3, mar: 3, abril: 4, abr: 4,
        mayo: 5, may: 5, junio: 6, jun: 6, julio: 7, jul: 7, agosto: 8, ago: 8,
        septiembre: 9, setiembre: 9, sep: 9, sept: 9, octubre: 10, oct: 10,
        noviembre: 11, nov: 11, diciembre: 12, dic: 12
      };
      var VOICE_UNITS = {
        cero: 0, un: 1, uno: 1, una: 1, primer: 1, primero: 1, '1ro': 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6,
        siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14,
        quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20,
        veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23,
        veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28,
        veintinueve: 29
      };
      var VOICE_TENS = {
        treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90
      };
      var VOICE_HUNDREDS = {
        cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300,
        cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600,
        seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800,
        novecientos: 900, novecientas: 900
      };

      function stripAccentsLower(s) {
        return (s || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase();
      }

      function maskSpan(src, start, len) {
        var s = Math.max(0, start);
        var e = Math.min(src.length, s + len);
        return src.slice(0, s) + new Array(e - s + 1).join(' ') + src.slice(e);
      }

      function isVoiceNumTok(tok) {
        if (/^\\$?\\d+(?:[.,]\\d{3})*(?:[.,]\\d{1,2})?$/.test(tok)) return true;
        if (Object.prototype.hasOwnProperty.call(VOICE_UNITS, tok)) return true;
        if (Object.prototype.hasOwnProperty.call(VOICE_TENS, tok)) return true;
        if (Object.prototype.hasOwnProperty.call(VOICE_HUNDREDS, tok)) return true;
        return tok === 'mil' || tok === 'millon' || tok === 'millones';
      }

      function parseSpanishNum(raw) {
        var norm = stripAccentsLower(raw).replace(/[$]/g, ' ').replace(/\\b(pesos|peso|cop)\\b/g, ' ').replace(/\\s+/g, ' ').trim();
        if (!norm) return null;
        var direct = parseQuota(norm);
        if (direct.status === 'valid') return Math.round(direct.value);
        var toks = norm.split(' ').filter(Boolean);
        if (!toks.length) return null;
        var tot = 0, cur = 0, consumed = false;
        for (var i = 0; i < toks.length; i++) {
          var t = toks[i];
          if (t === 'y') {
            if (!consumed || i === toks.length - 1) return null;
            continue;
          }
          if (/^\\d+(?:[.,]\\d{3})*(?:[.,]\\d{1,2})?$/.test(t)) {
            var pq = parseQuota(t);
            if (pq.status !== 'valid') return null;
            cur += pq.value;
            consumed = true;
          } else if (Object.prototype.hasOwnProperty.call(VOICE_UNITS, t)) {
            cur += VOICE_UNITS[t];
            consumed = true;
          } else if (Object.prototype.hasOwnProperty.call(VOICE_TENS, t)) {
            cur += VOICE_TENS[t];
            consumed = true;
          } else if (Object.prototype.hasOwnProperty.call(VOICE_HUNDREDS, t)) {
            cur += VOICE_HUNDREDS[t];
            consumed = true;
          } else if (t === 'mil') {
            tot += (cur === 0 ? 1 : cur) * 1000;
            cur = 0;
            consumed = true;
          } else if (t === 'millon' || t === 'millones') {
            tot += (cur === 0 ? 1 : cur) * 1000000;
            cur = 0;
            consumed = true;
          } else {
            return null;
          }
        }
        if (!consumed) return null;
        var res = Math.round(tot + cur);
        return isFinite(res) && res > 0 ? res : null;
      }

      function toIsoIfValid(y, m, d) {
        if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
        var dt = new Date(y, m - 1, d);
        if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
        return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      }

      function toIsoClamped(y, m, d) {
        if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
        var lastD = new Date(y, m, 0).getDate();
        var clamped = d > lastD;
        var safeD = Math.min(d, lastD);
        return {
          iso: y + '-' + String(m).padStart(2, '0') + '-' + String(safeD).padStart(2, '0'),
          clamped: clamped
        };
      }

      function extractNumCandidates(masked, origNorm) {
        var orig = origNorm || masked;
        var tokRe = /\\$?\\d+(?:[.,]\\d{3})*(?:[.,]\\d{1,2})?|[a-z]+/g;
        var list = [];
        var m;
        while ((m = tokRe.exec(masked)) !== null) {
          list.push({ token: m[0], start: m.index, end: m.index + m[0].length });
        }
        var cands = [];
        var i = 0;
        while (i < list.length) {
          if (!isVoiceNumTok(list[i].token)) { i++; continue; }
          var spanToks = [list[i].token];
          var start = list[i].start;
          var end = list[i].end;
          var j = i + 1;
          while (j < list.length) {
            var nxt = list[j];
            if (!/^\\s+$/.test(masked.slice(end, nxt.start))) break;
            if (isVoiceNumTok(nxt.token)) {
              spanToks.push(nxt.token);
              end = nxt.end;
              j++;
            } else if (nxt.token === 'y' && j + 1 < list.length && isVoiceNumTok(list[j + 1].token) && /^\\s+$/.test(masked.slice(nxt.end, list[j + 1].start))) {
              spanToks.push('y', list[j + 1].token);
              end = list[j + 1].end;
              j += 2;
            } else {
              break;
            }
          }
          var expr = spanToks.join(' ');
          var val = parseSpanishNum(expr);
          if (val !== null) {
            var bCtx = masked.slice(Math.max(0, start - 36), start);
            var aCtx = masked.slice(end, Math.min(masked.length, end + 28));
            var obCtx = orig.slice(Math.max(0, start - 40), start);
            var oaCtx = orig.slice(end, Math.min(orig.length, end + 30));

            var hasMonthlyQuotaCtx =
              /\\b(?:cuotas?\\s+(?:actual|mensual|base|normal|fija|es|era|quedo|queda)|la\\s+cuota(?:\\s+(?:es|era|quedo|queda))?|su\\s+cuota(?:\\s+(?:es|era|quedo|queda))?|valor\\s+(?:de\\s+(?:la|su)\\s+)?cuota|mensualidad|pago\\s+mensual|paga\\s+mensual(?:mente)?|mensualmente\\s+paga|cada\\s+cuota|por\\s+cuota)\\b(?:\\s+(?:es|era|son|quedo|queda|de|en|a))?\\s*$/.test(obCtx) ||
              /\\b(?:cuotas?|mes(?:es)?)\\s+(?:de|a|por)\\s*$/.test(obCtx) ||
              /^\\s*(?:mensual(?:es|mente)?|cada\\s+(?:cuota|mes)|por\\s+(?:cuota|mes)|de\\s+cuota(?:\\s+mensual)?|la\\s+cuota|es\\s+la\\s+cuota)\\b/.test(oaCtx);

            var hasPayTotBefore =
              /\\b(?:pagaria|pagarian|total\\s+a\\s+pagar|valor\\s+a\\s+pagar|monto\\s+a\\s+pagar|valor\\s+total|monto\\s+total|le\\s+quedaria|me\\s+quedaria|nos\\s+quedaria|le\\s+queda|quedaria\\s+en|le\\s+saldria|le\\s+sale|saldria\\s+en|toca(?:ria)?\\s+pagar|tendria\\s+que\\s+pagar|debe\\s+cancelar|a\\s+cancelar|debe\\s+pagar|cancelaria)\\b(?:\\s+(?:en|de|por|es|son|un|el|unos|serian|como|aproximadamente))*\\s*$/.test(obCtx);
            var isPayTotCtx = !hasMonthlyQuotaCtx && hasPayTotBefore;

            var hasSaldoBefore =
              /\\b(?:saldo(?:\\s+total|\\s+atrasado|\\s+vencido|\\s+en\\s+mora|\\s+pendiente)?|debe|adeuda|deuda|atrasad[oa]s?|en\\s+mora|mora|acumulado|total(?:\\s+a\\s+pagar|\\s+atrasado|\\s+de\\s+la\\s+deuda)?|ponerse\\s+al\\s+dia(?:\\s+con)?)\\b(?:\\s+(?:actual|total|atrasado|vencido|es|de|por|en|con))*\\s*$/.test(obCtx);
            var hasSaldoAfter =
              /^\\s*(?:de\\s+saldo|de\\s+mora|atrasad[oa]s?|en\\s+mora|vencid[oa]s?|total(?:es)?|de\\s+(?:\\d+|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\\s+(?:cuotas?|mes(?:es)?))\\b/.test(oaCtx);

            var isBalanceOrArrears = !hasMonthlyQuotaCtx && (hasSaldoBefore || hasSaldoAfter || isPayTotCtx);

            var hint = expr.indexOf('$') !== -1 || /\\$\\s*$/.test(bCtx) || /^\\s*(?:pesos|peso|cop)\\b/.test(aCtx) || (!isPayTotCtx && /\\b(?:cuota|valor|mensualidad|saldo|antes|paga(?:ndo)?|pago|abono|cobro)(?:\\s+\\w+){0,2}\\s*$/.test(bCtx));
            var explicitQuotaKw = hasMonthlyQuotaCtx || (!isPayTotCtx && !isBalanceOrArrears && /\\b(?:cuota|mensualidad|pago|paga(?:ndo)?|abono|valor|cobro|tarifa|plan)\\b(?:\\s+\\w+){0,3}\\s*$/.test(bCtx)) || /^\\s*(?:pesos|peso|cop|de\\s+cuota|mensual|mensuales)\\b/.test(aCtx);
            var quotaOrSaldo = !isPayTotCtx && (hint || explicitQuotaKw || isBalanceOrArrears || /\\b(?:es|de|en|son|era|paso\\s+a|pasa\\s+a|la\\s+de)\\s*$/.test(bCtx));
            var objDelta = /\\b(?:incremento|incrementa|sube|subio|aumento|aumenta|alza|ajuste|reajuste|tramo|rango|ipc|interes(?:es)?|diferencia|subida|solo\\s+tengo|me\\s+alcanza(?:\\s+con)?|presupuesto)\\b(?:\\s+\\w+){0,3}\\s*$/.test(bCtx) && !/\\b(?:cuota|mensualidad|saldo|descuento)\\b\\s*(?:es|de|del|en|al)?\\s*$/.test(bCtx);
            var hasExplicitThousandsOrDec = /\\d[.,]\\d{3}\\b/.test(expr) || /\\d[.,]\\d{1,2}$/.test(expr);
            var hasExplicitScaleW = /\\b(?:mil|millon|millones)\\b/.test(expr) || /^\\s*(?:mil|millon|millones)\\b/.test(aCtx);
            var hasExplicitScaleOrDec = hasExplicitThousandsOrDec || hasExplicitScaleW;
            var isMonthOrPctAfter = /^\\s*(?:mes(?:es)?|cuotas?|%|por\\s*ciento|de\\s+descuento|descuento)\\b/.test(aCtx);
            var isDayOfMoAfter = /^\\s*(?:de\\s+|del\\s+)?(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre|ene|feb|mar|abr|may|jun|jul|ago|sep|sept|oct|nov|dic)\\b/.test(oaCtx);
            var dayCtx = (/\\b(?:dia|vigencia|corte|hasta\\s+el|desde\\s+el|para\\s+el)\\s*$/.test(bCtx) && !/^\\s*(?:cuotas?|mes(?:es)?|por\\s*ciento|%|mil)\\b/.test(aCtx)) || isDayOfMoAfter;
            cands.push({
              value: val,
              rawExpr: expr,
              start: start,
              end: end,
              hasCurrencyHint: hint,
              hasQuotaOrSaldoContext: quotaOrSaldo,
              hasExplicitQuotaKeyword: explicitQuotaKw,
              hasMonthlyQuotaContext: hasMonthlyQuotaCtx,
              isBalanceOrArrearsContext: isBalanceOrArrears,
              isPaymentTotalContext: isPayTotCtx,
              isObjectionDeltaContext: objDelta,
              isExplicitDayContext: dayCtx,
              hasExplicitScaleOrDecimal: hasExplicitScaleOrDec,
              isMonthOrPercentAfter: isMonthOrPctAfter
            });
          }
          i = j;
        }
        return cands;
      }

      function detectPaymentChannel(rawText) {
        var norm = stripAccentsLower(rawText || '').replace(/\\s+/g, ' ').trim();
        if (!norm) return null;
        var patterns = [
          { ch: 'Bre-B', re: /@?9003407247|\\b(?:bre[\\s-]*b|breeb|llave\\s+bre[\\s-]*b|por\\s+llave|con\\s+la\\s+llave|llave\\s+de\\s+pago)\\b/g },
          { ch: 'Nequi', re: /\\b(?:nequi|newqui|neki|nequy|necki|nekui)\\b/g },
          { ch: 'SuperGIROS', re: /\\b(?:super\\s*giros?|super\\s*jiros?)\\b/g },
          { ch: 'Chancera', re: /\\b(?:chancer[oa]s?|(?:punto|casa|puesto|kiosko|kiosco)\\s+de\\s+chance|(?:en|por)\\s+(?:la|el)\\s+chance)\\b/g },
          { ch: 'Efecty', re: /\\b(?:efecty|efecti|efectti)\\b/g },
          { ch: 'Davivienda', re: /\\b(?:davivienda|dabivienda|davi[\\s-]*bienda|davi[\\s-]*vienda)\\b/g },
          { ch: 'Wompi', re: /\\b(?:wompi|wonpi|guompi)\\b/g },
          { ch: 'Cobrador', re: /\\b(?:cobrador(?:a)?|recoleccion(?:es)?|domiciliari[oa]s?|domicilio|mensajer[oa]|pasa(?:r|ria)?\\s+a\\s+cobrar|recoger\\s+(?:la\\s+)?(?:cuota|plata|pago))\\b/g },
          { ch: 'Oficina', re: /\\b(?:en\\s+(?:la\\s+)?oficina|oficina|sede\\s+principal|ventanilla|punto\\s+de\\s+atencion|ir\\s+a\\s+(?:la\\s+)?oficina)\\b/g },
          { ch: 'Bancolombia', re: /\\b(?:bancolombia|banco\\s+colombia|corresponsal(?:es)?(?:\\s+bancario(?:s)?)?)\\b/g }
        ];
        var hits = [];
        for (var i = 0; i < patterns.length; i++) {
          var p = patterns[i];
          p.re.lastIndex = 0;
          var m;
          while ((m = p.re.exec(norm)) !== null) {
            var st = m.index;
            var en = m.index + m[0].length;
            var afterS = norm.slice(en, Math.min(norm.length, en + 24));
            if (p.ch === 'Bancolombia' && /^corresponsal/.test(m[0]) && /^\\s*(?:de\\s+|del\\s+|en\\s+)?(?:super\\s*giros?|efecty|efecti|davivienda)\\b/.test(afterS)) {
              continue;
            }
            var beforeS = norm.slice(Math.max(0, st - 22), st);
            var neg = /\\bno\\s+(?:por|en|con|va\\s+a\\s+ser\\s+por|es\\s+por|quiero\\s+por|me\\s+sirve\\s+por)\\s*$/.test(beforeS) || /\\bno\\s+$/.test(beforeS);
            hits.push({ ch: p.ch, st: st, en: en, neg: neg });
          }
        }
        if (!hits.length) return null;
        var aff = hits.filter(function (h) { return !h.neg; });
        if (!aff.length) return null;
        aff.sort(function (a, b) { return (b.en - a.en) || (b.st - a.st); });
        return aff[0].ch;
      }

      function syncCallAnchor() {
        var pq = parseQuota(elQuota.value);
        var curAmt = pq.status === 'valid' ? Math.round(pq.value) : null;
        var curDate = elDate.value || null;
        var curMonths = Math.max(1, parseInt(elMonths.value, 10) || 1);
        callAnchor = {
          currentAmount: curAmt !== null ? curAmt : (callAnchor.currentAmount || null),
          coveredUntilIso: curDate || callAnchor.coveredUntilIso || null,
          totalMonths: (curAmt !== null || curDate) ? curMonths : (callAnchor.totalMonths || curMonths),
          discountPercent: currentDiscount,
          objectionType: incObjection || callAnchor.objectionType || 'origin',
          paymentChannel: callPaymentChannel || callAnchor.paymentChannel || null,
          grandTotal: lastGrandTotalVal !== null ? lastGrandTotalVal : (callAnchor.grandTotal || null),
          subtotalBeforeDiscount: lastSubtotalVal !== null ? lastSubtotalVal : (callAnchor.subtotalBeforeDiscount || null),
          newQuotaUnit: lastNewQuotaVal !== null ? lastNewQuotaVal : (callAnchor.newQuotaUnit || null),
          paidThroughIso: lastPaidThroughStr || callAnchor.paidThroughIso || null
        };
        return callAnchor;
      }

      var DOMAIN_PHONETIC_RULES = [
        [/\\bjardines?\\s+(?:del?\\s+)?rena\\s*ser\\b|\\bjardin(?:es)?\\s+(?:de\\s+)?renacer\\b|\\bjardines\\s+renacer\\b/gi, 'Jardines del Renacer'],
        [/\\b(?:bre[\\s-]*ve[\\s-]*[bv]e?|brief[\\s-]*b|breeb|bre[\\s-]+b|breb)\\b/gi, 'Bre-B'],
        [/\\b(?:wonpi|guompi|wompy|huompi|bompi|wompi)\\b/gi, 'Wompi'],
        [/\\b(?:banco\\s+(?:de\\s+)?colombia|ban\\s+colombia|vanco\\s*colombia|bancolonia|bancolombia)\\b/gi, 'Bancolombia'],
        [/\\b(?:new\\s*qui|neki|nequy|necki|nekui|negui|ne\\s+ki|nequi)\\b/gi, 'Nequi'],
        [/\\b(?:dabivienda|davi[\\s-]*bienda|davi[\\s-]*vienda|davivenda|davivienda)\\b/gi, 'Davivienda'],
        [/\\b(?:efecti|efectti|efeti|efecty)\\b/gi, 'Efecty'],
        [/\\b(?:super\\s*jiros?|super\\s*giros?)\\b/gi, 'SuperGIROS'],
        [/\\b(?:chanzera|chan\\s+cera|chanceras|chancero|chancera)\\b/gi, 'Chancera'],
        [/\\b(?:ofisina|hoficina|o\\s+ficina|oficina)\\b/gi, 'Oficina'],
        [/\\b(?:cobradoor|corbrador|cobradorr|cobrador)\\b/gi, 'Cobrador']
      ];

      function normalizeVoiceDomainTerms(rawText) {
        var out = String(rawText || '').replace(/\\s+/g, ' ').trim();
        if (!out) return '';
        for (var i = 0; i < DOMAIN_PHONETIC_RULES.length; i++) {
          out = out.replace(DOMAIN_PHONETIC_RULES[i][0], DOMAIN_PHONETIC_RULES[i][1]);
        }
        return out;
      }

      function sanitizeContractNumber(raw) {
        if (typeof raw !== 'string' && typeof raw !== 'number') return null;
        var cleaned = String(raw).trim().replace(/\\s*-\\s*/g, '-');
        if (!cleaned || /\\s/.test(cleaned)) return null;
        if (/^[A-Za-z0-9][A-Za-z0-9\\-]{2,23}$/.test(cleaned) && /\\d/.test(cleaned)) {
          return cleaned.toUpperCase();
        }
        return null;
      }

      function sanitizeClientName(raw) {
        if (typeof raw !== 'string') return null;
        var cleaned = raw
          .replace(/[\\u0000-\\u001F\\u007F<>{}[\\]]/g, ' ')
          .replace(/\\s+/g, ' ')
          .trim();
        if (!cleaned || cleaned.length < 2 || cleaned.length > 60) return null;
        if (/\\d/.test(cleaned)) return null;
        if (cleaned.split(' ').length > 5) return null;
        if (/\\b(?:cuota|vigencia|descuento|bancolombia|nequi|wompi|davivienda|efecty|supergiros|chancera|cobrador|oficina|acuerdo|quedaria|meses|mora|saldo|hola|buenos|dias|tardes|noches)\\b/i.test(cleaned)) {
          return null;
        }
        return cleaned;
      }

      var VALID_PAYMENT_CHANNEL_MAP = {
        'Bancolombia': true,
        'Nequi': true,
        'Cobrador': true,
        'Oficina': true,
        'Bre-B': true,
        'Wompi': true,
        'Davivienda': true,
        'Efecty': true,
        'SuperGIROS': true,
        'Chancera': true
      };

      function getPreviousCallState() {
        return syncCallAnchor();
      }

      function buildTurnSimAndDefense(amt, vigIso, monthsVal, dtoVal, objVal) {
        if (amt === null || amt <= 0) {
          return {
            simulation: null,
            alertaCarteraText: 'Alerta Cartera: Sin valores numéricos cargados en calculadora. Faltan por definir: valor anterior (ANTES), valor nuevo desde enero de 2027 (DESPUÉS).',
            debateSnippet: 'Ingresa o confirma el valor de la cuota para calcular ANTES → DESPUÉS, incremento en pesos y porcentaje.'
          };
        }
        var br = matchBracket(amt);
        var incU = Math.round(amt * br.rate);
        var newU = Math.round(amt + incU);
        var simObj = {
          currentAmount: amt,
          newQuotaUnit: newU,
          rangeIncrementUnit: incU,
          pctLabel: br.percentageLabel
        };
        var bF = formatCompactPesos(amt);
        var aF = formatCompactPesos(newU);
        var iF = formatCompactPesos(incU);
        var pctClean = br.percentageLabel.replace(/^\\+/, '');
        var vStV = vigIso ? calcVigencyStatus(vigIso) : null;
        var safeOv = (vStV && vStV.overdueMonths > 0) ? Math.round(vStV.overdueMonths) : 0;
        var safeDM = (vStV && vStV.daysInMora > 0) ? Math.round(vStV.daysInMora) : 0;
        var effM = monthsVal || (safeOv > 0 ? safeOv : 1);
        var splV = calcPeriodSplit(vigIso, effM);
        var moraSuf = safeOv > 0
          ? (' · Mora: ' + safeOv + (safeOv === 1 ? ' cuota atrasada' : ' cuotas atrasadas') + (safeDM > 0 ? (' (' + safeDM + ' días en mora)') : '') + (vigIso ? (' · cobertura al ' + vigIso) : ''))
          : '';
        var arrSep = buildArrearsSeparationParagraph(safeOv, splV.mNoInc, splV.mInc, bF, aF);
        var alertaTxt = 'Alerta Cartera: Valor en sistema ' + bF + ' → ' + aF + ' (incremento de ' + iF + ', equivalente al ' + pctClean + ')' + moraSuf + '.';
        var debateTxt = 'A partir de enero de 2027 su cuota funeraria tendrá una actualización anual, pasando de ' + bF + ' a ' + aF + ' (un incremento de ' + iF + ', equivalente al ' + pctClean + '). Esto se debe a que los costos necesarios para prestar los servicios funerarios también aumentan cada año, como los servicios religiosos, las flores, el transporte de las carrozas, las bóvedas y los procesos de cremación, entre otros.' + (arrSep ? (' ' + arrSep) : '');
        return {
          simulation: simObj,
          alertaCarteraText: alertaTxt,
          debateSnippet: debateTxt
        };
      }

      var OFFER_NUM_RE_PART =
        '(?:\\\\d{1,3}|cero|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veintiun|veintiuno|veintiuna|veintidos|veintitres|veinticuatro|veinticinco|veintiseis|veintisiete|veintiocho|veintinueve|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien)(?:\\\\s+y\\\\s+(?:un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve))?';

      function parseVoiceCommand(transcript, speechConf, prevState) {
        var clean = normalizeVoiceDomainTerms(transcript);
        var norm = stripAccentsLower(clean);
        var refYear = today.getFullYear();
        var todayIso = refYear + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
        var prev = prevState || {};
        var amb = [];
        var warns = [];
        var sugs = [];
        var infPrev = [];
        var work = norm;

        // Enmascarar fragmentos numéricos rotos (ej. ",000", ".000", ",500", "000" aislado)
        var hadBrokenFrag = false;
        work = work.replace(/(?:^|[\\s$])[.,]\\d{1,3}\\b|(?:^|\\s)0{2,}(?=\\s|$)/g, function (hit) {
          hadBrokenFrag = true;
          return new Array(hit.length + 1).join(' ');
        });

        function pushAmb(f) {
          if (amb.indexOf(f) === -1) amb.push(f);
        }

        var hasExplicitCorrVerb = /\\b(?:corrijo|correccion|rectifico|cambi(?:ar|o|emos)|modific(?:ar|o)|actualiz(?:ar|o)|no\\s+era\\s+(?:\\d+|el|hasta)|en\\s+realidad\\s+(?:es|son|paga|cubr|vence)|nueva\\s+cuota|nuevo\\s+valor|cuota\\s+(?:real|correcta))\\b/.test(norm);
        var isIncScriptQuote = /\\b(?:a\\s+partir\\s+de\\s+enero|pasando\\s+de\\s+\\$?\\d|actualizacion\\s+anual|incremento\\s+(?:anual|del?|por\\s+rango|en\\s+enero)|tarifa\\s+(?:de\\s+)?2027|nuevo\\s+valor\\s+en\\s+enero|en\\s+enero\\s+(?:de\\s+)?2027\\s+(?:su\\s+cuota|la\\s+cuota|queda|pasa|sube))\\b/.test(norm);
        var hasExplicitQuotaCorr = hasExplicitCorrVerb || (!isIncScriptQuote && /\\b(?:(?:el\\s+)?valor\\s+de\\s+(?:la|su|las|sus)\\s+cuotas?(?:\\s+(?:actual|mensual|es|era|son|quedo|queda|de))?|(?:la|su|las|sus)\\s+cuotas?\\s+(?:es|era|son|real|correcta|de|(?:quedo|queda)\\s+en)|cuotas?\\s+(?:actual|mensual|base)\\s+(?:de|es|son|(?:quedo|queda)\\s+en)|paga\\s+mensual(?:mente)?|mensualmente\\s+paga|pago\\s+mensual)\\b/.test(norm));
        var hasPayTotalPhrase =
          /\\b(?:pagaria|pagarian|total\\s+a\\s+pagar|valor\\s+a\\s+pagar|monto\\s+a\\s+pagar|valor\\s+total|monto\\s+total|le\\s+quedaria\\s+en|me\\s+quedaria\\s+en|nos\\s+quedaria\\s+en|le\\s+queda\\s+en|le\\s+saldria\\s+en|le\\s+sale\\s+en|toca(?:ria)?\\s+pagar|tendria\\s+que\\s+pagar|cancelaria)\\b/.test(norm) ||
          (!/\\b(?:cuota|mensualidad)\\s+(?:quedo|queda|quedaria)\\s+en\\b/.test(norm) && /\\bquedaria\\s+en\\b/.test(norm));
        var hasExplicitVigCorr = /\\b(?:corrijo|correccion|rectifico|cambi(?:ar|o|emos)|modific(?:ar|o)|actualiz(?:ar|o)|nueva\\s+vigencia|nueva\\s+fecha|no\\s+era\\s+(?:el|hasta)|en\\s+realidad\\s+(?:es\\s+hasta|cubr|vence)|vigencia\\s+(?:real|correcta|nueva|hasta\\s+el))\\b/.test(norm);

        // 1. Enmascarar cierres de acuerdo ("queda al día hasta...") antes de objeciones o vigencias
        var monthAlt = Object.keys(VOICE_MONTHS).join('|');
        var closingFrag = '(?:20\\\\d{2}-\\\\d{1,2}-\\\\d{1,2}|\\\\d{1,2}[\\\\/\\\\-]\\\\d{1,2}(?:[\\\\/\\\\-]20\\\\d{2})?|(?:[a-z0-9]+\\\\s+(?:de\\\\s+|del\\\\s+|en\\\\s+)?(?:' + monthAlt + ')(?:\\\\s+(?:de|del)\\\\s+20\\\\d{2}|\\\\s+20\\\\d{2})?)|(?:' + monthAlt + ')(?:\\\\s+(?:de|del))?\\\\s+20\\\\d{2}|(?:fin|final|cierre|ultimo\\\\s+dia)\\\\s+(?:del?\\\\s+)?(?:mes(?:\\\\s+(?:de|del)\\\\s+(?:' + monthAlt + '))?|(?:' + monthAlt + '))(?:\\\\s+(?:de|del)?\\\\s*20\\\\d{2})?)';
        var closingPaidThroughRe = new RegExp(
          '\\\\b(?:(?:queda(?:ria|ndo|mos|ra|s)?|va\\\\s+a\\\\s+quedar|le\\\\s+queda(?:ria)?)\\\\s+(?:al\\\\s+dia\\\\s+)?(?:hasta(?:\\\\s+(?:el|la|al))?|al|el)|(?:se\\\\s+pone|poniendose|ponerse|ponte)\\\\s+al\\\\s+dia\\\\s+hasta(?:\\\\s+(?:el|la|al))?|(?:el\\\\s+)?(?:acuerdo|plan|convenio)\\\\s+(?:le\\\\s+)?(?:queda(?:ria)?|iria|va|cierra|finaliza|termina)\\\\s+(?:hasta(?:\\\\s+(?:el|la|al))?|al|el)|(?:acuerdo|convenio)\\\\s+hasta(?:\\\\s+(?:el|la|al))?|(?:finaliz(?:a|amos|aria|ar)|cerramos|cierra|termina(?:ria|mos|r)?|completamos|proyecta(?:do)?)\\\\s+(?:hasta(?:\\\\s+(?:el|la|al))?|al|el))\\\\s+' + closingFrag + '\\\\b',
          'g'
        );
        var excludedClosingDateCount = 0;
        var closM;
        while ((closM = closingPaidThroughRe.exec(work)) !== null) {
          var bfCl = work.slice(Math.max(0, closM.index - 24), closM.index);
          var isHistVig = /\\b(?:vigencia|ultimo\\s+pago|cubrio|cubierto)\\s*$/.test(bfCl);
          if (!isHistVig) {
            excludedClosingDateCount++;
            work = maskSpan(work, closM.index, closM[0].length);
          }
        }
        var hasClosingAgreementPhrase = excludedClosingDateCount > 0 || /\\b(?:queda(?:ria|ndo|mos|ra)?\\s+(?:al\\s+dia\\s+)?hasta|(?:acuerdo|convenio)\\s+(?:le\\s+)?(?:queda(?:ria)?|va|cierra|finaliza|termina)\\s+hasta|finaliz(?:a|amos|aria)\\s+hasta)\\b/.test(norm);

        // 1b. Objeción por intención
        var workNoDayJan27 = work.replace(/\\b\\d{1,2}\\s+de\\s+enero\\s+(?:de\\s+|del\\s+)?2027\\b/g, ' ');
        var objType = null;
        if (/(alza\\s+(?:es\\s+)?alta|subio\\s+mucho|muy\\s+car|demasiado\\s+car|costos|presupuesto|inesperad|no\\s+me\\s+alcanza|no\\s+tengo|no\\s+puedo\\s+pagar|no\\s+me\\s+da|muy\\s+pesad|apretad|exagerad|excesiv|esta\\s+car|carisimo)/.test(workNoDayJan27)) objType = 'budget';
        else if (/(por\\s*que\\s+(?:sube|aumenta|incrementa|cambio|llega\\s+mas\\s+car)|cada\\s+ano|todos\\s+los\\s+anos|siempre\\s+lo\\s+mismo|otra\\s+vez\\s+sub|motivo|razon|origen|de\\s+donde\\s+sale)/.test(workNoDayJan27)) objType = 'origin';
        else if (/(resum|claridad|breve|en\\s+pocas\\s+palabras|concret|al\\s+grano|digame\\s+rapido|cuanto\\s+queda\\s+en\\s+total)/.test(workNoDayJan27)) objType = 'summary';
        else if (/(guion|enero\\s+(?:de\\s+)?2027|sube\\s+en\\s+2027|necesidad|respaldo|cremacion|boveda|carroza|flores|religios|cobertura|que\\s+incluye|para\\s+que\\s+sirve|beneficios|vale\\s+la\\s+pena)/.test(workNoDayJan27)) objType = 'necessity';

        var inc2027M = /\\b(?:a\\s+partir\\s+de|desde|en|incremento\\s+(?:de|en)|sube\\s+en|aumento\\s+(?:de|en)|actualizacion\\s+(?:de|en)|guion\\s+(?:de|para)|ipc\\s+(?:de|en))\\s+(?:el\\s+)?enero\\s+(?:de\\s+|del\\s+)?2027\\b|\\bsube\\s+en\\s+2027\\b/.exec(work);
        if (inc2027M && !/\\b(?:vigencia|al\\s+dia|cubierto|pague|pago\\s+hasta|cubre\\s+hasta)\\s+(?:el\\s+|hasta\\s+)?(?:enero\\s+(?:de\\s+|del\\s+)?)?2027\\b/.test(work)) {
          sugs.push('Referencia incremento anual → 2027-01-01');
          work = maskSpan(work, inc2027M.index, inc2027M[0].length);
        }

        // Enmascarar números no financieros de guion/conversación (contrato, póliza, celular, cédula, radicado, etc.)
        var nonFinIdRe = /\\b(?:num(?:ero)?\\s+de\\s+(?:contrato|poliza|radicado|cedula|documento|telefono|celular|cuenta|referencia|codigo|factura|recibo)|contrato|poliza|radicado|referencia|codigo|cedula|documento|nit|celular|telefono|tel|whatsapp|extension|ext|linea|ticket|caso|orden|factura|recibo|comprobante)\\s*(?:es|fue|numero|num|no\\.?|nro\\.?|#|:)?\\s*[\\d\\s\\-]{3,16}\\b/g;
        var idM;
        while ((idM = nonFinIdRe.exec(work)) !== null) {
          work = maskSpan(work, idM.index, idM[0].length);
        }

        // 2. Vigencia (fecha que cubrió el pago, excluyendo promesas futuras)
        var covIso = null;
        var vigAmb = false;
        var dateHadYear = false;
        var inferredYr = null;
        var isBeforeToday = false;
        var isEomOrClamped = false;
        var missingExactDay = false;
        var excludedPromiseDateCount = 0;

        var promiseRe = new RegExp(
          '\\\\b(?:promesa(?:\\\\s+de\\\\s+pago)?|compromis[oa]|me\\\\s+comprometo|se\\\\s+compromete|acuerdo\\\\s+de\\\\s+pago|(?:va\\\\s+a\\\\s+|voy\\\\s+a\\\\s+|puede\\\\s+|pasa\\\\s+a\\\\s+)?(?:pagar|paga|pago|cancelar|cancela|cancelo|consignar|consigna|consigno|abonar|abona|abono|transferir|transfiere))\\\\s+(?:para(?:\\\\s+el)?|el)\\\\s+(?:20\\\\d{2}-\\\\d{1,2}-\\\\d{1,2}|\\\\d{1,2}[\\\\/\\\\-]\\\\d{1,2}(?:[\\\\/\\\\-]20\\\\d{2})?|(?:[a-z0-9]+\\\\s+(?:de\\\\s+|del\\\\s+|en\\\\s+)?(?:' + monthAlt + ')(?:\\\\s+(?:de|del)\\\\s+20\\\\d{2}|\\\\s+20\\\\d{2})?)|(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|manana|quincena|fin\\\\s+de\\\\s+semana)|(?:\\\\d{1,2}|[a-z]+)(?!\\\\s*(?:mil|pesos|cop|cuotas?|mes(?:es)?|%|por\\\\s*ciento)))\\\\b',
          'g'
        );
        var promM;
        while ((promM = promiseRe.exec(work)) !== null) {
          var beforeProm = work.slice(Math.max(0, promM.index - 28), promM.index);
          var isHistCov = /\\b(?:ultimo|anterior|cubrio|cubierto|realizo|hizo|hasta|vigencia)\\s*$/.test(beforeProm);
          if (!isHistCov) {
            excludedPromiseDateCount++;
            work = maskSpan(work, promM.index, promM[0].length);
          }
        }

        var hasUntilCue = /\\b(?:hasta(?:\\s+(?:el|la|al|fin))?|vigencia(?:\\s+(?:hasta|al|del?))?|al\\s+dia(?:\\s+hasta)?|cubr(?:e|io)\\s+hasta|cubierto\\s+hasta)\\b/.test(work);

        var isoM = /\\b(20\\d{2})-(\\d{1,2})-(\\d{1,2})\\b/.exec(work);
        if (isoM) {
          var cIso1 = toIsoClamped(Number(isoM[1]), Number(isoM[2]), Number(isoM[3]));
          if (cIso1) {
            covIso = cIso1.iso; dateHadYear = true; inferredYr = Number(isoM[1]);
            work = maskSpan(work, isoM.index, isoM[0].length);
            if (cIso1.clamped) { vigAmb = true; isEomOrClamped = true; warns.push('El día ' + isoM[3] + ' excede los días del mes; se ajustó tentativamente a ' + cIso1.iso + '.'); }
          }
        }
        if (!covIso) {
          var dmyM = /\\b(\\d{1,2})[\\/\\-](\\d{1,2})[\\/\\-](20\\d{2})\\b/.exec(work);
          if (dmyM) {
            var cIso2 = toIsoClamped(Number(dmyM[3]), Number(dmyM[2]), Number(dmyM[1]));
            if (cIso2) {
              covIso = cIso2.iso; dateHadYear = true; inferredYr = Number(dmyM[3]);
              work = maskSpan(work, dmyM.index, dmyM[0].length);
              if (cIso2.clamped) { vigAmb = true; isEomOrClamped = true; warns.push('El día ' + dmyM[1] + ' excede los días del mes; se ajustó tentativamente a ' + cIso2.iso + '.'); }
            }
          }
        }
        if (!covIso) {
          var eomRe = new RegExp('\\\\b(?:(?:hasta|al|a)\\\\s+)?(?:fin|final|cierre|ultimo\\\\s+dia)\\\\s+(?:del?\\\\s+)?(?:mes(?:\\\\s+(?:de|del)\\\\s+(' + monthAlt + '))?|(' + monthAlt + '))(?:\\\\s+(?:de|del)?\\\\s*(20\\\\d{2}))?\\\\b');
          var eomM = eomRe.exec(work);
          if (eomM) {
            var eomMoN = eomM[1] || eomM[2];
            var eomY = eomM[3] ? Number(eomM[3]) : refYear;
            var eomMo = eomMoN ? VOICE_MONTHS[eomMoN] : (today.getMonth() + 1);
            var lastD = new Date(eomY, eomMo, 0).getDate();
            var isoEom = toIsoIfValid(eomY, eomMo, lastD);
            if (isoEom) {
              covIso = isoEom; vigAmb = true; isEomOrClamped = true; missingExactDay = true; dateHadYear = Boolean(eomM[3]); inferredYr = eomY;
              work = maskSpan(work, eomM.index, eomM[0].length);
              sugs.push('"' + eomM[0].trim() + '" → ' + isoEom);
              warns.push('Cierre de mes ambiguo ("' + eomM[0].trim() + '"); se estimó ' + isoEom + '. Confirma la fecha exacta.');
            }
          }
        }
        if (!covIso) {
          var cuedDmRe = new RegExp('\\\\b(?:hasta|vigencia(?:\\\\s+(?:hasta|al|del?))?|al\\\\s+dia\\\\s+hasta|cubr(?:e|io)\\\\s+hasta|cubierto\\\\s+hasta)\\\\s+(?:el\\\\s+|la\\\\s+|al\\\\s+)?([a-z0-9]+)\\\\s+(?:de\\\\s+|del\\\\s+|en\\\\s+)?(' + monthAlt + ')(?:\\\\s+(?:de|del)\\\\s+(20\\\\d{2})|\\\\s+(20\\\\d{2}))?\\\\b');
          var genDmRe = new RegExp('(?:\\\\b(?:hasta\\\\s+)?(?:el|al)\\\\s+)?\\\\b([a-z0-9]+)\\\\s+(?:de\\\\s+|del\\\\s+|en\\\\s+)?(' + monthAlt + ')(?:\\\\s+(?:de|del)\\\\s+(20\\\\d{2})|\\\\s+(20\\\\d{2}))?\\\\b');
          var dmTextM = cuedDmRe.exec(work) || genDmRe.exec(work);
          if (dmTextM) {
            var dP = parseSpanishNum(dmTextM[1]);
            var moP = VOICE_MONTHS[dmTextM[2]];
            var exY = dmTextM[3] || dmTextM[4];
            var yrP = exY ? Number(exY) : refYear;
            if (dP !== null && dP >= 1 && dP <= 31 && moP) {
              var cIso3 = toIsoClamped(yrP, moP, dP);
              if (cIso3) {
                covIso = cIso3.iso; dateHadYear = Boolean(exY); inferredYr = yrP;
                work = maskSpan(work, dmTextM.index, dmTextM[0].length);
                sugs.push(dmTextM[0].trim() + ' → ' + cIso3.iso);
                if (cIso3.clamped) {
                  vigAmb = true; isEomOrClamped = true;
                  warns.push('El día ' + dP + ' no existe en ' + dmTextM[2] + ' de ' + yrP + '; se ajustó al cierre ' + cIso3.iso + ' para confirmar.');
                }
              }
            }
          }
        }
        if (!covIso) {
          var dmSlash = /\\b(\\d{1,2})[\\/\\-](\\d{1,2})\\b/.exec(work);
          if (dmSlash) {
            var dS = Number(dmSlash[1]), mS = Number(dmSlash[2]);
            if (mS >= 1 && mS <= 12 && dS >= 1 && dS <= 31) {
              var cIsoS = toIsoClamped(refYear, mS, dS);
              if (cIsoS) {
                covIso = cIsoS.iso; dateHadYear = false; inferredYr = refYear;
                work = maskSpan(work, dmSlash.index, dmSlash[0].length);
                sugs.push(dmSlash[0] + ' → ' + cIsoS.iso);
                if (cIsoS.clamped) {
                  vigAmb = true; isEomOrClamped = true;
                  warns.push('El día ' + dS + ' excede los días del mes; se ajustó tentativamente a ' + cIsoS.iso + '.');
                }
              }
            }
          }
        }
        if (!covIso) {
          var myNum = /\\b(\\d{1,2})[\\/\\-](20\\d{2})\\b/.exec(work);
          if (myNum) {
            var iso4 = toIsoIfValid(Number(myNum[2]), Number(myNum[1]), 1);
            if (iso4) {
              covIso = iso4; vigAmb = true; missingExactDay = true; dateHadYear = true; inferredYr = Number(myNum[2]);
              work = maskSpan(work, myNum.index, myNum[0].length);
              warns.push('Vigencia sin día exacto (solo mes/año); confirma el día de corte.');
            }
          }
        }
        if (!covIso) {
          var myTxt = new RegExp('\\\\b(' + monthAlt + ')(?:\\\\s+(?:de|del))?\\\\s+(20\\\\d{2})\\\\b').exec(work);
          if (myTxt) {
            var iso5 = toIsoIfValid(Number(myTxt[2]), VOICE_MONTHS[myTxt[1]], 1);
            if (iso5) {
              covIso = iso5; vigAmb = true; missingExactDay = true; dateHadYear = true; inferredYr = Number(myTxt[2]);
              work = maskSpan(work, myTxt.index, myTxt[0].length);
              warns.push('Vigencia sin día exacto (solo mes/año); confirma el día de corte.');
            }
          }
        }
        if (excludedClosingDateCount > 0) {
          sugs.push('Fecha de cierre de acuerdo excluida de vigencia');
        }
        if (excludedPromiseDateCount > 0) {
          sugs.push('Promesa/pago futuro excluido de vigencia');
          if (!covIso) {
            warns.push('Se detectó una fecha de promesa o pago futuro; no se asignó como día de vigencia (fecha cubierta por el último pago).');
          }
        }
        var hasMoraOrPastCue = /\\b(?:atrasad[oa]s?|en\\s+mora|mora|vencid[oa]s?|ultimo\\s+pago|cubrio|deb[ea]|deuda)\\b/.test(norm);
        if (covIso && covIso < todayIso) {
          isBeforeToday = true;
          var autoMoraSt = calcVigencyStatus(covIso);
          if (autoMoraSt && autoMoraSt.overdueMonths > 0) {
            sugs.push('Mora automática (' + autoMoraSt.overdueMonths + (autoMoraSt.overdueMonths === 1 ? ' cuota vencida' : ' cuotas vencidas') + ')');
          }
        } else if (covIso && covIso > todayIso && dateHadYear && hasMoraOrPastCue) {
          vigAmb = true;
          warns.push('Año contradictorio para mora: la fecha ' + covIso + ' es posterior a hoy (' + todayIso + '); confirma el año correcto.');
        }

        // 3. Ofrecimiento amplio de meses (>= 1) y descuentos (0%–100%), incluyendo giros coloquiales
        var hasFixedBaseState = Boolean(prev.currentAmount && prev.currentAmount > 0 && prev.coveredUntilIso);
        var dtoPct = null;
        var totM = null;
        var dtoAmb = false;
        var mAmb = false;
        var isNonPresetDto = false;
        var ambOfferVal = null;
        var canSwapOffer = false;

        var INC_CLAUSE_BEFORE_RE = /\\b(?:increment[aoe][a-z]*|aument[aoe][a-z]*|sub[eia][a-z]*|alza|ajuste|reajuste|tramo|rango|ipc|interes(?:es)?)\\b(?![^,.]*\\b(?:descuento|rebaja|promocion)\\b)[^,.]*$/;
        var INC_POST_RE = /^\\s*(?:de\\s+)?(?:incremento|aumento|alza|ajuste|reajuste|subida|ipc|interes(?:es)?)\\b/;

        // 3a. Solo descuento por mención EXPLÍCITA (0% por defecto; prohibido inferir desde MMASIVOS_BRACKETS o asumir 10%)
        var noDtoM = /\\b(?:sin\\s+descuento|sin\\s+ningun\\s+descuento|cero\\s+(?:de\\s+)?descuento|(?:al|en)\\s+(?:0|cero)(?:\\s*(?:%|por\\s*ciento|de\\s+descuento))?|0\\s*(?:%|por\\s*ciento)|cero\\s+por\\s*ciento)\\b/.exec(work);
        if (noDtoM) {
          dtoPct = 0;
          work = maskSpan(work, noDtoM.index, noDtoM[0].length);
        } else {
          var pctRe = new RegExp('(?:\\\\bdescuento\\\\s+(?:del?\\\\s+)?(' + OFFER_NUM_RE_PART + ')(?:\\\\s*(?:%|por\\\\s*ciento))?\\\\b(?!\\\\s*(?:mil|pesos|cop)))|(?:\\\\b(' + OFFER_NUM_RE_PART + ')\\\\s*(?:%|por\\\\s*ciento)?\\\\s+de\\\\s+descuento\\\\b)|(?:\\\\b(' + OFFER_NUM_RE_PART + ')\\\\s*(?:%|por\\\\s*ciento)\\\\s+descuento\\\\b)|(?:\\\\b(' + OFFER_NUM_RE_PART + ')\\\\s*(?:%|por\\\\s*ciento)(?!\\\\s*(?:de\\\\s+)?(?:incremento|aumento|alza|ajuste|reajuste|subida|ipc|interes)))', 'g');
          var pctM;
          while ((pctM = pctRe.exec(work)) !== null) {
            var hasExpDtoW = /\\bdescuento\\b/.test(pctM[0]);
            var bfPct = work.slice(Math.max(0, pctM.index - 42), pctM.index);
            var afPct = work.slice(pctM.index + pctM[0].length, Math.min(work.length, pctM.index + pctM[0].length + 32));
            if (!hasExpDtoW && (INC_CLAUSE_BEFORE_RE.test(bfPct) || INC_POST_RE.test(afPct))) {
              work = maskSpan(work, pctM.index, pctM[0].length);
              continue;
            }
            var rawPctEx = pctM[1] || pctM[2] || pctM[3] || pctM[4];
            var pVal = parseSpanishNum(rawPctEx);
            work = maskSpan(work, pctM.index, pctM[0].length);
            if (pVal !== null && pVal >= 0 && pVal <= 100) {
              dtoPct = Math.round(pVal);
              if ([0, 10, 15, 20, 30].indexOf(dtoPct) === -1) {
                dtoAmb = true;
                isNonPresetDto = true;
                ambOfferVal = dtoPct;
                warns.push('Descuento explícito (' + dtoPct + '%) fuera de los presets estándar (0, 10, 15, 20, 30%); confirma antes de aplicar.');
              }
              break;
            }
          }
        }

        // 3b. Pares abreviados: "3 con el 15", "6 al 30" — conservar solo meses si aplica, ignorar descuento por voz
        if (totM === null) {
          var pairedRe = new RegExp('\\\\b(' + OFFER_NUM_RE_PART + ')\\\\s+(?:(?:cuotas?|mes(?:es)?)\\\\s+)?(?:con\\\\s+el|con|al)\\\\s+(' + OFFER_NUM_RE_PART + ')\\\\b(?!\\\\s*(?:mil|millon|pesos|cop|cuotas?|mes(?:es)?))');
          var pairedM = pairedRe.exec(work);
          if (pairedM) {
            var pmVal = parseSpanishNum(pairedM[1]);
            var pdVal = parseSpanishNum(pairedM[2]);
            var hasMW = /\\b(?:cuotas?|mes(?:es)?)\\b/.test(pairedM[0]);
            var bfP = work.slice(Math.max(0, pairedM.index - 28), pairedM.index);
            var precQuota = /\\b(?:cuota|mensualidad|valor|saldo|deuda|paga(?:ndo)?|abono|cobro)\\b(?:\\s+(?:de|es|era|por|en))?\\s*$/.test(bfP) && !/\\bque\\s+pague\\s*$/.test(bfP);
            if (pmVal !== null && pdVal !== null && pmVal >= 1 && (hasMW ? pmVal <= 120 : pmVal <= 24) && !precQuota && pdVal >= 0 && pdVal <= 100) {
              totM = Math.round(pmVal);
              work = maskSpan(work, pairedM.index, pairedM[0].length);
            }
          }
        }

        // 3c. Meses / Cuotas explícitos (cualquier entero >= 1)
        if (totM === null) {
          var mRe = new RegExp('\\\\b(' + OFFER_NUM_RE_PART + ')\\\\s*(?:cuotas?|mes(?:es)?)\\\\b');
          var mM = mRe.exec(work);
          if (mM) {
            var bMoCtx = work.slice(Math.max(0, mM.index - 28), mM.index);
            var aMoCtx = work.slice(mM.index + mM[0].length, Math.min(work.length, mM.index + mM[0].length + 32));
            var isArrearsRefWithDto = hasFixedBaseState && dtoPct !== null && (
              /\\b(?:sobre|en|de|por|a|para)\\s+(?:(?:las?|los?|esas?|esos?|estas?|estos?|sus?|mis?)\\s+)?$/.test(bMoCtx) ||
              /^\\s*(?:atrasad[oa]s?|vencid[oa]s?|en\\s+mora|de\\s+mora|adeudad[oa]s?|pendientes?|que\\s+(?:debe|lleva|tiene|adeuda|estan?)|del\\s+saldo)\\b/.test(aMoCtx) ||
              !/\\b(?:cambi|pas|ofre(?:zc|c)|manej|trabaj|cuadr|paut|acord|pact|ampli|extiend|extend|sub[ea]|baj[ea]|pag(?:ar|ue)\\s+\\d)/.test(norm)
            );
            work = maskSpan(work, mM.index, mM[0].length);
            if (!isArrearsRefWithDto) {
              var mv = parseSpanishNum(mM[1]);
              if (mv !== null && mv >= 1 && mv <= 120) {
                totM = Math.round(mv);
              } else if (mv !== null) {
                mAmb = true;
                warns.push('Cantidad de meses detectada (' + mv + ') fuera del rango permitido (1 a 120).');
              }
            }
          }
        }

        // 3d. Giros coloquiales de meses ("ofrezcámosle 6", "manejémoslo a 3", "que pague 4", "ponte al día con 5")
        var skipColMForDtoOnly = hasFixedBaseState && dtoPct !== null && !hasExplicitQuotaCorr && !hasExplicitVigCorr;
        if (totM === null && !skipColMForDtoOnly) {
          var verbOfferRe = new RegExp('\\\\b(?:ofre(?:zc|c)[a-z]*|manej[a-z]*|trabaj[a-z]*|hag[a-z]*|cuadr[a-z]*|paut[a-z]*|acord[a-z]*|pact[a-z]*|cerremos|cerrar)(?:\\\\s+(?:a|en|por|con))?\\\\s+(' + OFFER_NUM_RE_PART + ')\\\\b(?!\\\\s*(?:mil|millon|pesos|cop|%|por\\\\s*ciento|de\\\\s+descuento))');
          var verbM = verbOfferRe.exec(work);
          if (verbM) {
            var vmv = parseSpanishNum(verbM[1]);
            if (vmv !== null && vmv >= 1 && vmv <= 24) {
              if (vmv === 10 || vmv === 15 || vmv === 20) {
                work = maskSpan(work, verbM.index, verbM[0].length);
              } else {
                totM = Math.round(vmv);
                work = maskSpan(work, verbM.index, verbM[0].length);
              }
            }
          }
        }
        if (totM === null && !skipColMForDtoOnly) {
          var payMRe = new RegExp('\\\\b(?:que\\\\s+(?:nos\\\\s+)?(?:pague|cancele|abone|aplique)|(?:ponte|ponerse|ponernos|se\\\\s+pone|queda(?:r|ndo)?)\\\\s+al\\\\s+dia\\\\s+con)\\\\s+(?:a\\\\s+)?(' + OFFER_NUM_RE_PART + ')\\\\b(?!\\\\s*(?:mil|millon|pesos|cop|%|por\\\\s*ciento|de\\\\s+descuento|hasta))');
          var payMM = payMRe.exec(work);
          if (payMM) {
            var pmv = parseSpanishNum(payMM[1]);
            var maxColM = /al\\s+dia\\s+con/.test(payMM[0]) ? 24 : 12;
            if (pmv !== null && pmv >= 1 && pmv <= maxColM) {
              totM = Math.round(pmv);
              work = maskSpan(work, payMM.index, payMM[0].length);
            }
          }
        }

        // 3e. Giros coloquiales de descuento sin "%": solo enmascarar para no contaminar cuota ni meses (descuento manual)
        var colDtoRe = new RegExp('\\\\b(?:con\\\\s+el|al|dejesel[oa]\\\\s+(?:en|al)|dejem[oa]sl[oa]\\\\s+(?:en|al)|dejel[oa]\\\\s+(?:en|al)|se\\\\s+l[oa]\\\\s+dejo\\\\s+(?:en|al)|ofre(?:zc|c)[a-z]*\\\\s+el|aplique[a-z]*\\\\s+(?:el|un)|darle\\\\s+(?:el|un)|hagale\\\\s+(?:el|un))\\\\s+(' + OFFER_NUM_RE_PART + ')\\\\b(?!\\\\s*(?:mil|millon|pesos|cop|cuotas?|mes(?:es)?))', 'g');
        var colDtoM;
        while ((colDtoM = colDtoRe.exec(work)) !== null) {
          var cdv = parseSpanishNum(colDtoM[1]);
          var bfCol = work.slice(Math.max(0, colDtoM.index - 40), colDtoM.index);
          var afCol = work.slice(colDtoM.index + colDtoM[0].length, Math.min(work.length, colDtoM.index + colDtoM[0].length + 28));
          var isCuotaVigBefore = /\\b(?:cuota|mensualidad|vigencia|hasta)\\s*$/.test(bfCol);
          var isIncColCtx = INC_CLAUSE_BEFORE_RE.test(bfCol) || INC_POST_RE.test(afCol);
          if (cdv !== null && cdv >= 0 && cdv <= 50 && !isCuotaVigBefore && !isIncColCtx) {
            work = maskSpan(work, colDtoM.index, colDtoM[0].length);
          }
        }

        // 4. Valor de la cuota mensual en COP (distinguiendo cuota mensual vs saldo total atrasado y protegiendo cuota fijada)
        var curAmt = null;
        var quotaAmb = false;
        var hasMultConflict = false;
        var rawAmtCand = null;
        var scaleMode = null;
        var suspectedBalAmt = null;
        var isSuspectedBalOnly = false;

        var cands = extractNumCandidates(work, norm);

        var hasFixedVigState = Boolean(prev.coveredUntilIso);
        if (hasFixedVigState && covIso && !hasExplicitVigCorr) {
          covIso = null;
          vigAmb = false;
          missingExactDay = false;
          isEomOrClamped = false;
          sugs.push('Vigencia fija conservada (' + prev.coveredUntilIso + ')');
        }

        if (!covIso && !hasFixedVigState) {
          var dayIdx = -1;
          for (var di = 0; di < cands.length; di++) {
            if (cands[di].isExplicitDayContext && cands[di].value >= 1 && cands[di].value <= 31 && !cands[di].hasExplicitQuotaKeyword && !cands[di].isBalanceOrArrearsContext) {
              dayIdx = di; break;
            }
          }
          if (dayIdx !== -1) {
            var dayC = cands[dayIdx];
            var bYr = refYear, bMo = today.getMonth() + 1;
            if (prev.coveredUntilIso && /^\\d{4}-\\d{2}-\\d{2}$/.test(prev.coveredUntilIso)) {
              bYr = Number(prev.coveredUntilIso.slice(0, 4));
              bMo = Number(prev.coveredUntilIso.slice(5, 7));
              infPrev.push('coveredUntilIso');
            }
            var cIsoD = toIsoClamped(bYr, bMo, Math.round(dayC.value));
            if (cIsoD) {
              covIso = cIsoD.iso; vigAmb = true; inferredYr = bYr;
              if (cIsoD.clamped) isEomOrClamped = true;
              if (covIso < todayIso) isBeforeToday = true;
              sugs.push('día ' + Math.round(dayC.value) + ' → ' + cIsoD.iso);
              warns.push('Día de vigencia (' + Math.round(dayC.value) + ') completado con mes ' + String(bMo).padStart(2, '0') + '/' + bYr + ' → ' + cIsoD.iso + '. Confirma la fecha.');
              cands.splice(dayIdx, 1);
            }
          }
        }

        if (vigAmb) pushAmb('coveredUntilIso');

        var nonObjCands = cands.filter(function (c) {
          if (prev.currentAmount && prev.currentAmount > 0 && c.isObjectionDeltaContext && !c.hasExplicitQuotaKeyword) {
            return false;
          }
          return true;
        });

        var nonBalCands = nonObjCands.filter(function (c) {
          return (!c.isBalanceOrArrearsContext || c.hasMonthlyQuotaContext) &&
            !c.isPaymentTotalContext &&
            String(c.rawExpr || '').trim().toLowerCase() !== 'primero' &&
            Math.round(c.value) !== 9003407247;
        });
        var balOnlyCands = nonObjCands.filter(function (c) {
          return (c.isBalanceOrArrearsContext || c.isPaymentTotalContext) &&
            !c.hasMonthlyQuotaContext &&
            Math.round(c.value) !== 9003407247;
        });

        // Números aislados sobre base fija: no convertir en descuento ni sobrescribir cuota (descuento manual)
        if (
          hasFixedBaseState &&
          !hasExplicitQuotaCorr &&
          totM === null &&
          nonBalCands.length === 1 &&
          !nonBalCands[0].hasMonthlyQuotaContext &&
          !nonBalCands[0].hasExplicitQuotaKeyword &&
          !nonBalCands[0].hasCurrencyHint &&
          nonBalCands[0].value >= 1 &&
          nonBalCands[0].value <= 50
        ) {
          nonBalCands.splice(0, 1);
        }

        var hasExistingQOnly = Boolean(prev.currentAmount && prev.currentAmount > 0);
        var hasExpBaseQCand = nonBalCands.some(function (c) { return c.hasMonthlyQuotaContext; });
        var suppressQuotaRepl =
          (hasExistingQOnly && !hasExplicitQuotaCorr && !hasExpBaseQCand) ||
          (hasPayTotalPhrase && !hasExplicitQuotaCorr && !hasExpBaseQCand) ||
          (hasExistingQOnly && !hasExplicitQuotaCorr && (excludedClosingDateCount > 0 || hasClosingAgreementPhrase));

        var nonNumWords = work.replace(/\\$?\\d+(?:[.,]\\d{3})*(?:[.,]\\d{1,2})?/g, ' ').trim().split(/\\s+/).filter(Boolean).length;
        var isShortStandalone = nonBalCands.length === 1 && nonNumWords <= 4;

        function matchesPrevCalcTot(v) {
          var rv = Math.round(v);
          function chk(t) {
            if (!t || t <= 0) return false;
            var rt = Math.round(t);
            return rv === rt || (rt >= 10000 && rt % 1000 === 0 && rv === Math.round(rt / 1000));
          }
          if (chk(prev.grandTotal) || chk(prev.subtotalBeforeDiscount)) return true;
          if (prev.newQuotaUnit && prev.newQuotaUnit > 0 && rv === Math.round(prev.newQuotaUnit) && rv !== Math.round(prev.currentAmount || 0)) return true;
          return false;
        }

        var litLarge = suppressQuotaRepl ? [] : nonBalCands.filter(function (c) {
          if (c.value < 1000) return false;
          if (matchesPrevCalcTot(c.value)) return false;
          return true;
        });
        var ellipShort = suppressQuotaRepl ? [] : nonBalCands.filter(function (c) {
          return (
            c.value >= 1 &&
            c.value <= 999 &&
            !c.hasExplicitScaleOrDecimal &&
            !c.isMonthOrPercentAfter &&
            !c.isExplicitDayContext &&
            Math.floor(c.value) === c.value &&
            !matchesPrevCalcTot(c.value * 1000) &&
            (c.hasQuotaOrSaldoContext || c.hasMonthlyQuotaContext || isShortStandalone || Boolean(prev.currentAmount))
          );
        });

        if (balOnlyCands.length > 0 && (litLarge.length > 0 || ellipShort.length > 0)) {
          var ignS = balOnlyCands[0];
          var ignV = (ignS.value >= 1 && ignS.value <= 999 && !ignS.hasExplicitScaleOrDecimal && !ignS.isMonthOrPercentAfter && !ignS.isExplicitDayContext) ? Math.round(ignS.value * 1000) : Math.round(ignS.value);
          suspectedBalAmt = ignV;
          sugs.push('Saldo/mora omitido (' + formatCompactPesos(ignV) + ') → se usó cuota mensual');
        }

        if (litLarge.length > 0) {
          var mPrefLit = litLarge.filter(function (c) { return c.hasMonthlyQuotaContext; });
          var hLit = litLarge.filter(function (c) { return c.hasCurrencyHint; });
          var chLit = mPrefLit[0] || hLit[0] || litLarge[0];
          curAmt = Math.round(chLit.value);
          rawAmtCand = curAmt;
          scaleMode = 'literal';
          var seenV = {}, distCnt = 0;
          litLarge.forEach(function (c) {
            var rv = Math.round(c.value);
            if (!seenV[rv]) { seenV[rv] = true; distCnt++; }
          });
          if (distCnt > 1 && mPrefLit.length !== 1) { quotaAmb = true; hasMultConflict = true; warns.push('Se detectaron múltiples valores en COP; confirma el valor exacto de la cuota.'); }
          if (prev.currentAmount && prev.currentAmount > 0 && Math.round(prev.currentAmount) !== curAmt && !chLit.hasExplicitQuotaKeyword && !hasUntilCue && !hasExplicitQuotaCorr) {
            quotaAmb = true;
            infPrev.push('currentAmount');
            warns.push('Se detectó ' + formatCompactPesos(curAmt) + ' sin palabra clave; confirma si reemplaza la cuota previa (' + formatCompactPesos(prev.currentAmount) + ').');
          }
        } else if (ellipShort.length > 0) {
          var mPrefEll = ellipShort.filter(function (c) { return c.hasMonthlyQuotaContext; });
          var hEll = ellipShort.filter(function (c) { return c.hasCurrencyHint; });
          var chEll = mPrefEll[0] || hEll[0] || ellipShort[0];
          var scaled = Math.round(chEll.value * 1000);
          rawAmtCand = Math.round(chEll.value);
          scaleMode = 'thousand';
          curAmt = scaled;
          var isClearAutoShort = chEll.hasMonthlyQuotaContext || chEll.hasExplicitQuotaKeyword || (isShortStandalone && chEll.value >= 10);
          var replNoCue = Boolean(prev.currentAmount && prev.currentAmount > 0) && !chEll.hasExplicitQuotaKeyword && !hasUntilCue && !hasExplicitQuotaCorr;
          sugs.push(chEll.rawExpr + ' → ' + formatCompactPesos(scaled) + ' (×1.000)');
          if (replNoCue) {
            quotaAmb = true;
            infPrev.push('currentAmount');
            warns.push('Valor corto "' + chEll.rawExpr + '" interpretado como ' + formatCompactPesos(scaled) + ' (×1.000); confirma si reemplaza ' + formatCompactPesos(prev.currentAmount) + ' o es literal.');
          } else if (!isClearAutoShort) {
            quotaAmb = true;
            warns.push('Valor corto "' + chEll.rawExpr + '" interpretado como ' + formatCompactPesos(scaled) + ' (×1.000); confirma con el chip antes de aplicar.');
          }
          var seenShortV = {}, distShortCnt = 0;
          ellipShort.forEach(function (c) {
            var rsv = Math.round(c.value);
            if (!seenShortV[rsv]) { seenShortV[rsv] = true; distShortCnt++; }
          });
          if (distShortCnt > 1 && mPrefEll.length !== 1) {
            quotaAmb = true;
            hasMultConflict = true;
            warns.push('Se detectaron múltiples montos cortos; confirma cuál corresponde a la cuota.');
          }
        } else if (!suppressQuotaRepl && balOnlyCands.length > 0) {
          var balC = balOnlyCands[0];
          var balScaleOk = balC.value >= 1 && balC.value <= 999 && !balC.hasExplicitScaleOrDecimal && !balC.isMonthOrPercentAfter && !balC.isExplicitDayContext;
          var balAmt = balScaleOk ? Math.round(balC.value * 1000) : Math.round(balC.value);
          suspectedBalAmt = balAmt;
          isSuspectedBalOnly = true;
          rawAmtCand = Math.round(balC.value);
          scaleMode = balScaleOk ? 'thousand' : 'literal';
          quotaAmb = true;
          sugs.push('Posible saldo atrasado (' + formatCompactPesos(balAmt) + ') — no sobrescrito');
          warns.push('Parece un saldo atrasado (' + formatCompactPesos(balAmt) + '), confirma si es la cuota mensual o el total.');
        } else if (!suppressQuotaRepl && nonBalCands.length > 0 && nonBalCands[0].hasCurrencyHint && !nonBalCands[0].isMonthOrPercentAfter && !nonBalCands[0].isExplicitDayContext && !matchesPrevCalcTot(nonBalCands[0].value) && !(nonBalCands[0].value >= 1 && nonBalCands[0].value <= 999 && matchesPrevCalcTot(nonBalCands[0].value * 1000))) {
          curAmt = Math.round(nonBalCands[0].value);
          rawAmtCand = curAmt;
          scaleMode = 'literal';
          quotaAmb = true;
          warns.push('El valor detectado no está escalado como cuota mensual; confirma antes de aplicar.');
        } else if (hadBrokenFrag) {
          quotaAmb = true;
          warns.push('Se omitió un fragmento numérico incompleto (ej. ",000"); confirma el valor exacto de la cuota.');
        } else if (prev.currentAmount && prev.currentAmount > 0) {
          infPrev.push('currentAmount');
          if (!covIso && totM === null && dtoPct === null && objType === null) {
            quotaAmb = true;
            warns.push('No se identificó un monto o instrucción clara en este segmento.');
          }
        } else {
          quotaAmb = true;
          warns.push('No se detectó un valor explícito de cuota en COP.');
        }

        var mentionsSaldoTotal = /\\bsaldo\\s+total\\b/.test(norm);
        if (curAmt !== null && curAmt > 0 && prev.currentAmount && prev.currentAmount > 0 && !mentionsSaldoTotal) {
          var magRatio = curAmt / prev.currentAmount;
          if (magRatio >= 5 || magRatio <= 0.2) {
            quotaAmb = true;
            hasMultConflict = true;
            sugs.push('Salto brusco: ' + formatCompactPesos(prev.currentAmount) + ' → ' + formatCompactPesos(curAmt));
            warns.push('Salto brusco detectado en la cuota (' + formatCompactPesos(prev.currentAmount) + ' → ' + formatCompactPesos(curAmt) + '); confirma antes de aplicar.');
          }
        }

        if (quotaAmb) pushAmb('currentAmount');
        if (dtoAmb) pushAmb('discountPercent');
        if (mAmb) pushAmb('totalMonths');

        if (totM !== null) sugs.push(totM + (totM === 1 ? ' mes' : ' meses'));
        if (dtoPct !== null) sugs.push(dtoPct + '% descuento');
        if (objType !== null) {
          var objMap = {
            origin: 'por qué sube (origen)',
            budget: 'impacto / presupuesto',
            necessity: 'cobertura / respaldo',
            summary: 'resumen claro'
          };
          sugs.push('Debate: ' + objMap[objType]);
        }

        var hasConf = typeof speechConf === 'number' && isFinite(speechConf) && speechConf > 0;
        var conf = hasConf ? Number(speechConf) : 0.94;
        if (!clean) conf = 0;
        else {
          if (curAmt === null && !(prev.currentAmount && prev.currentAmount > 0)) conf = Math.min(conf, 0.55);
          if (isSuspectedBalOnly) conf = Math.min(conf, 0.62);
          if (vigAmb) conf -= 0.12;
          if (quotaAmb && curAmt !== null) conf -= 0.18;
          if (mAmb) conf -= 0.10;
          if (dtoAmb) conf -= 0.10;
        }
        conf = Math.max(0, Math.min(1, Math.round(conf * 100) / 100));

        // 5. Detección de eco de pantalla, cierres sin oferta y frases retóricas/meta (Regla 4)
        var isStrictMetaQ = /\\bcuant[oa]s\\s+(?:mes(?:es)?|cuotas?)\\s+(?:tiene|son|lleva|serian?|equivale)\\b/.test(norm);
        var hasScreenEchoP = /\\b(?:no\\s+lo\\s+ve[oa]\\s+ahi|no\\s+se\\s+ve\\s+ahi|no\\s+aparece\\s+ahi|ahi\\s+no\\s+se\\s+ve|en\\s+la\\s+pantalla|en\\s+la\\s+calculadora|lo\\s+que\\s+(?:sale|dice|aparece)\\s+ahi)\\b/.test(norm);
        var hasHypMetaP = /(?:^|\\b)(?:y\\s+)?(?:si\\s+yo\\s+(?:le\\s+)?digo|como\\s+si\\s+yo\\s+digo|por\\s+ejemplo\\s+si\\s+(?:yo\\s+)?digo)\\b/.test(norm);
        var hasIncompClosingDay = covIso === null && excludedClosingDateCount === 0 && /\\b(?:quedaria|queda)\\s+(?:el|al)\\s+dia\\b/.test(norm);
        var hasMetaOrRhetCue = isStrictMetaQ || hasScreenEchoP || hasHypMetaP || hasIncompClosingDay;

        var isClosingOnly =
          (excludedClosingDateCount > 0 || hasClosingAgreementPhrase) &&
          curAmt === null &&
          covIso === null &&
          totM === null &&
          dtoPct === null &&
          objType === null;

        var rawCandsAll = extractNumCandidates(norm, norm);
        function matchesOutVal(tVal) {
          if (!tVal || tVal <= 0) return false;
          var rT = Math.round(tVal);
          return rawCandsAll.some(function (c) {
            var rv = Math.round(c.value);
            return rv === rT || (rT >= 10000 && rT % 1000 === 0 && rv === Math.round(rT / 1000));
          });
        }
        var mGrandTot = matchesOutVal(prev.grandTotal);
        var mSubTot = matchesOutVal(prev.subtotalBeforeDiscount);
        var mNewQ = matchesOutVal(prev.newQuotaUnit);
        var hasExpNewTermVerb = /\\b(?:cambi(?:ar|o|emos)|pas(?:ar|o|emos)|ofre(?:zc|c)[a-z]*|manej[a-z]*|trabaj[a-z]*|cuadr[a-z]*|paut[a-z]*|acord[a-z]*|pact[a-z]*|ampli[a-z]*|extiend[a-z]*|extend[a-z]*)\\b/.test(norm);
        if (totM !== null && (hasPayTotalPhrase || mGrandTot || mSubTot) && !hasExpNewTermVerb) {
          totM = null;
          mAmb = false;
        }
        var mPaidTh = Boolean(prev.paidThroughIso) && (norm.indexOf(stripAccentsLower(prev.paidThroughIso || '')) !== -1 || excludedClosingDateCount > 0);
        var hasScreenPhrase = hasPayTotalPhrase || /\\b(?:total\\s+(?:a\\s+pagar|general\\s+a\\s+ofrecer)|alerta\\s+cartera|valor\\s+en\\s+(?:el\\s+)?sistema|acuerdo\\s+de\\s+pago|quedando\\s+al\\s+dia|queda(?:ria)?\\s+al\\s+dia\\s+hasta)\\b/.test(norm);
        var payCh = detectPaymentChannel(clean);
        var hasNewOffChg =
          (totM !== null && totM !== (prev.totalMonths !== undefined ? prev.totalMonths : null)) ||
          (dtoPct !== null && dtoPct !== (prev.discountPercent !== undefined ? prev.discountPercent : null)) ||
          (objType !== null && objType !== (prev.objectionType !== undefined ? prev.objectionType : null)) ||
          (payCh !== null && payCh !== (prev.paymentChannel || null));
        var qUnchanged = curAmt === null || (Boolean(prev.currentAmount && prev.currentAmount > 0) && curAmt === Math.round(prev.currentAmount));

        var isLitScreenEcho =
          Boolean(prev.currentAmount && prev.currentAmount > 0) &&
          !hasExplicitQuotaCorr &&
          !hasExplicitVigCorr &&
          !hasNewOffChg &&
          qUnchanged &&
          covIso === null &&
          (mGrandTot || mSubTot || mNewQ || mPaidTh || hasScreenPhrase);
        var isClosingOnlyWithCh =
          (excludedClosingDateCount > 0 || hasClosingAgreementPhrase) &&
          curAmt === null &&
          covIso === null &&
          totM === null &&
          dtoPct === null &&
          objType === null &&
          payCh === null;
        var hasActionableSig =
          curAmt !== null ||
          covIso !== null ||
          totM !== null ||
          dtoPct !== null ||
          objType !== null ||
          payCh !== null;
        var hasStrongCorrOrPair = hasExplicitQuotaCorr || hasExplicitVigCorr || (hasUntilCue && curAmt !== null && covIso !== null);

        var ignScreenEcho = false;
        var ignReason = null;
        if ((isStrictMetaQ || hasHypMetaP || hasIncompClosingDay) && !hasStrongCorrOrPair) {
          ignScreenEcho = true;
          ignReason = 'Frase retórica o meta omitida';
        } else if (hasMetaOrRhetCue && !hasActionableSig && !hasExplicitQuotaCorr && !hasExplicitVigCorr) {
          ignScreenEcho = true;
          ignReason = 'Frase retórica o meta sobre la pantalla omitida';
        } else if (isClosingOnlyWithCh) {
          ignScreenEcho = true;
          ignReason = 'Cierre de acuerdo / fecha de salida omitida';
        } else if (isLitScreenEcho && payCh === null) {
          ignScreenEcho = true;
          ignReason = 'Eco literal del resumen en pantalla omitido';
        }

        if (ignScreenEcho) {
          return {
            transcript: clean,
            extracted: {
              currentAmount: null,
              coveredUntilIso: null,
              totalMonths: null,
              discountPercent: null,
              objectionType: null,
              paymentChannel: null
            },
            ambiguousFields: [],
            confidence: 0,
            needsConfirmation: false,
            warnings: [],
            simulation: null,
            alertaCarteraText: '',
            debateSnippet: '',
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
              excludedPromiseDateCount: excludedPromiseDateCount,
              excludedClosingDateCount: excludedClosingDateCount,
              hasClosingAgreementPhrase: hasClosingAgreementPhrase,
              ignoredAsScreenEcho: true,
              ignoredReason: ignReason,
              isOfferOnlyTurn: false,
              hasExplicitQuotaCorrection: hasExplicitQuotaCorr,
              hasExplicitVigencyCorrection: hasExplicitVigCorr,
              ambiguousOfferValue: null,
              isNonPresetDiscount: false,
              canOfferSwapMonthsOrDiscount: false,
              suggestedInterpretations: [ignReason || 'Segmento omitido'],
              inferredFromPreviousState: []
            }
          };
        }

        var effAmt = (curAmt !== null && curAmt > 0) ? curAmt : ((prev.currentAmount && prev.currentAmount > 0) ? Math.round(prev.currentAmount) : null);
        var needsConf = amb.length > 0 || effAmt === null || isSuspectedBalOnly || conf < 0.85;
        var effVig = covIso || prev.coveredUntilIso || '';
        var vStEff = effVig ? calcVigencyStatus(effVig) : null;
        var effMonths = totM !== null
          ? totM
          : (covIso !== null && vStEff && vStEff.overdueMonths > 0
              ? vStEff.overdueMonths
              : (prev.totalMonths || ((vStEff && vStEff.overdueMonths > 0) ? vStEff.overdueMonths : 1)));
        var isNewBaseNoDto = dtoPct === null && (curAmt !== null || covIso !== null);
        var effDto = dtoPct !== null ? dtoPct : (isNewBaseNoDto ? 0 : (prev.discountPercent || 0));

        var built = buildTurnSimAndDefense(
          effAmt,
          effVig,
          effMonths,
          effDto,
          objType || prev.objectionType || 'origin'
        );

        var isDiscountOnlyFixed = hasFixedBaseState && dtoPct !== null && totM === null && !hasExplicitQuotaCorr && !hasExplicitVigCorr;
        var isCompleteQuotaUntil = hasUntilCue && curAmt !== null && curAmt > 0 && covIso !== null && !hasMultConflict && !missingExactDay && !isSuspectedBalOnly;
        var isOfferOnly = (totM !== null || dtoPct !== null) && curAmt === null && covIso === null;
        if (isCompleteQuotaUntil) {
          sugs.unshift('Frase completa cuota + hasta fecha → volcado inmediato');
        } else if (isDiscountOnlyFixed) {
          sugs.unshift('Descuento ' + dtoPct + '% solo sobre ' + effMonths + (effMonths === 1 ? ' mes atrasado' : ' meses atrasados') + ' (vigencia conservada)');
        } else if (isOfferOnly) {
          sugs.unshift('Ofrecimiento sobre base fija → recálculo en vivo');
        }

        if (payCh !== null) {
          sugs.push('Medio de pago: ' + payCh);
        }

        return {
          transcript: clean,
          extracted: {
            currentAmount: curAmt,
            coveredUntilIso: covIso,
            totalMonths: totM,
            discountPercent: dtoPct,
            objectionType: objType,
            paymentChannel: payCh
          },
          ambiguousFields: amb,
          confidence: conf,
          needsConfirmation: needsConf,
          warnings: warns,
          simulation: built.simulation,
          alertaCarteraText: built.alertaCarteraText,
          debateSnippet: built.debateSnippet,
          inferenceMeta: {
            rawAmountCandidate: rawAmtCand,
            amountScaleMode: scaleMode,
            dateHadExplicitYear: dateHadYear,
            inferredYear: inferredYr,
            isBeforeToday: isBeforeToday,
            isEndOfMonthOrClamped: isEomOrClamped,
            isCompleteQuotaUntilPhrase: isCompleteQuotaUntil,
            hasUntilClosureCue: hasUntilCue,
            hasMultipleAmountConflict: hasMultConflict,
            missingExactDay: missingExactDay,
            suspectedBalanceAmount: suspectedBalAmt,
            isSuspectedBalanceOnly: isSuspectedBalOnly,
            excludedPromiseDateCount: excludedPromiseDateCount,
            excludedClosingDateCount: excludedClosingDateCount,
            hasClosingAgreementPhrase: hasClosingAgreementPhrase,
            ignoredAsScreenEcho: false,
            ignoredReason: null,
            isOfferOnlyTurn: isOfferOnly,
            hasExplicitQuotaCorrection: hasExplicitQuotaCorr,
            hasExplicitVigencyCorrection: hasExplicitVigCorr,
            ambiguousOfferValue: ambOfferVal,
            isNonPresetDiscount: isNonPresetDto,
            canOfferSwapMonthsOrDiscount: canSwapOffer,
            suggestedInterpretations: sugs,
            inferredFromPreviousState: infPrev
          }
        };
      }

      function normForSpeechDedup(txt) {
        return (txt || '')
          .normalize('NFD')
          .replace(/[\\u0300-\\u036f]/g, '')
          .toLowerCase()
          .replace(/[^\\w\\s]/g, ' ')
          .replace(/\\s+/g, ' ')
          .trim();
      }

      function stripCommittedPrefix(chunk, committedNorm) {
        var cleanChunk = (chunk || '').trim();
        if (!cleanChunk || !committedNorm) return cleanChunk;
        var chunkNorm = normForSpeechDedup(cleanChunk);
        if (!chunkNorm) return '';
        if (committedNorm.indexOf(chunkNorm) !== -1) return '';
        var rawWords = cleanChunk.split(/\\s+/);
        var normWords = rawWords.map(function (w) { return normForSpeechDedup(w); });
        var commWords = committedNorm.split(' ').filter(Boolean);
        if (!commWords.length) return cleanChunk;

        if (chunkNorm.indexOf(committedNorm + ' ') === 0 || chunkNorm === committedNorm) {
          var consumed = 0;
          var built = '';
          for (var idx = 0; idx < normWords.length; idx++) {
            built = built ? (built + ' ' + normWords[idx]) : normWords[idx];
            consumed = idx + 1;
            if (built === committedNorm) break;
          }
          return rawWords.slice(consumed).join(' ').trim();
        }

        var maxOverlap = Math.min(commWords.length, normWords.length);
        for (var k = maxOverlap; k >= 2; k--) {
          var suf = commWords.slice(commWords.length - k).join(' ');
          var pre = normWords.slice(0, k).join(' ');
          if (suf === pre) {
            return rawWords.slice(k).join(' ').trim();
          }
        }
        return cleanChunk;
      }

      function applyVoiceFields(parsed, preserveUncertain) {
        var ex = parsed.extracted;
        var meta = parsed.inferenceMeta || {};
        var keepUncertain = preserveUncertain !== false;
        var prevSt = getPreviousCallState();
        var hasExistingAmt = Boolean(prevSt.currentAmount && prevSt.currentAmount > 0);
        var hasExistingVig = Boolean(prevSt.coveredUntilIso);
        var quotaExplRepl = Boolean(meta.hasExplicitQuotaCorrection || (meta.isCompleteQuotaUntilPhrase && /\\bcuotas?\\b/i.test(parsed.transcript)));
        var vigExplRepl = Boolean(meta.hasExplicitVigencyCorrection || (meta.isCompleteQuotaUntilPhrase && /\\bcuotas?\\b/i.test(parsed.transcript)));

        var amtConflicted = Boolean(meta.hasMultipleAmountConflict);
        var nonUntilAmbReplace = hasExistingAmt && !meta.hasUntilClosureCue && parsed.ambiguousFields.indexOf('currentAmount') !== -1;
        var allowAmt = ex.currentAmount !== null && ex.currentAmount > 0 && !meta.isSuspectedBalanceOnly && (!hasExistingAmt || quotaExplRepl || !keepUncertain) && (!keepUncertain || (!amtConflicted && !nonUntilAmbReplace));
        var allowVig = ex.coveredUntilIso !== null && (!hasExistingVig || vigExplRepl || !keepUncertain) && (!keepUncertain || !meta.missingExactDay);

        var isDtoOnlyFixed = hasExistingAmt && hasExistingVig && ex.discountPercent !== null && ex.totalMonths === null && !quotaExplRepl && !vigExplRepl;

        var appliedAmt = null;
        if (!isDtoOnlyFixed && allowAmt) {
          appliedAmt = Math.round(ex.currentAmount);
          elQuota.value = String(appliedAmt);
          elIncBeforeManual.value = '';
          elIncAfterManual.value = '';
        }
        var appliedVig = null;
        if (!isDtoOnlyFixed && allowVig) {
          appliedVig = ex.coveredUntilIso;
          elDate.value = appliedVig;
        }
        var resMonths = isDtoOnlyFixed ? null : ex.totalMonths;
        if (!isDtoOnlyFixed && resMonths === null && appliedVig !== null) {
          var vSt = calcVigencyStatus(appliedVig);
          if (vSt) resMonths = Math.max(1, vSt.overdueMonths);
        }
        if (resMonths !== null) {
          elMonths.value = String(resMonths);
        }
        var amtChanged = appliedAmt !== null && (!hasExistingAmt || Math.round(prevSt.currentAmount || 0) !== appliedAmt);
        var appliedDto = null;
        if (ex.discountPercent !== null) {
          appliedDto = ex.discountPercent;
          currentDiscount = appliedDto;
        } else if (amtChanged || (!hasExistingVig && appliedVig !== null)) {
          appliedDto = 0;
          currentDiscount = 0;
        }
        if (ex.objectionType !== null) {
          incObjection = ex.objectionType;
        }
        var appliedCh = null;
        if (ex.paymentChannel) {
          appliedCh = ex.paymentChannel;
          callPaymentChannel = appliedCh;
          callAnchor.paymentChannel = appliedCh;
        }
        render();
        syncCallAnchor();
        return {
          appliedAmount: appliedAmt,
          appliedVigencyIso: appliedVig,
          appliedMonths: resMonths,
          appliedDiscount: appliedDto,
          appliedChannel: appliedCh
        };
      }

      function isNoiseSegment(txt, parsed) {
        var compact = (txt || '').trim().replace(/\\s+/g, ' ');
        if (compact.length < 4) return true;
        var ex = parsed.extracted;
        var meta = parsed.inferenceMeta || {};
        var hasUseful =
          ex.currentAmount !== null ||
          ex.coveredUntilIso !== null ||
          ex.totalMonths !== null ||
          ex.discountPercent !== null ||
          ex.objectionType !== null ||
          Boolean(ex.paymentChannel) ||
          Boolean(meta.suspectedBalanceAmount) ||
          Boolean(meta.missingExactDay) ||
          Boolean(meta.hasUntilClosureCue);
        return !hasUseful;
      }

      function renderCallBuffer() {
        var visibleCount = callTurns.filter(function (t) { return t.status !== 'ignored'; }).length;
        if (elCallDetailsSummary) {
          var archTxt = callArchivedBuffer.length > 0 ? (' + Archivo (' + callArchivedBuffer.length + ')') : '';
          elCallDetailsSummary.textContent = 'Ver transcripción / JSON (' + visibleCount + ')' + ((callTranscriptBuffer.length > 0 || callArchivedBuffer.length > 0) ? (' · Ventana (' + callTranscriptBuffer.length + ')' + archTxt) : '');
        }
        if (!callTranscriptBuffer.length && !callArchivedBuffer.length) {
          elCallBufferBox.classList.add('hidden');
          if (elCallArchiveDetails) elCallArchiveDetails.classList.add('hidden');
          return;
        }
        elCallBufferBox.classList.remove('hidden');
        elCallBufferTitle.textContent = 'Buffer activo de la llamada (' + callTranscriptBuffer.length + ' / ' + MAX_ACTIVE_BUFFER_LINES + ')';
        elCallBufferPre.textContent = callTranscriptBuffer.join('\\n');
        if (elCallArchiveDetails && elCallArchiveSummary && elCallArchivePre) {
          if (callArchivedBuffer.length > 0) {
            elCallArchiveDetails.classList.remove('hidden');
            elCallArchiveSummary.textContent = 'Historial archivado (' + callArchivedBuffer.length + (droppedArchiveCount > 0 ? ', +' + droppedArchiveCount + ' rotados' : '') + ')';
            elCallArchivePre.textContent = callArchivedBuffer.join('\\n');
          } else {
            elCallArchiveDetails.classList.add('hidden');
          }
        }
      }

      function adjustTurnAmountScale(turn, mode) {
        var p = turn.parsed;
        var meta = p.inferenceMeta;
        var rawCand = (meta && meta.rawAmountCandidate) || p.extracted.currentAmount;
        if (!rawCand || rawCand <= 0) return;
        var baseVal = (rawCand >= 1000 && meta && meta.amountScaleMode === 'thousand') ? Math.round(rawCand / 1000) : rawCand;
        var nextAmt = mode === 'thousand' ? (baseVal < 1000 ? Math.round(baseVal * 1000) : Math.round(baseVal)) : Math.round(baseVal);
        p.extracted.currentAmount = nextAmt;
        p.ambiguousFields = p.ambiguousFields.filter(function (f) { return f !== 'currentAmount'; });
        var prevSt = getPreviousCallState();
        var built = buildTurnSimAndDefense(
          nextAmt,
          p.extracted.coveredUntilIso || prevSt.coveredUntilIso || '',
          p.extracted.totalMonths !== null ? p.extracted.totalMonths : (prevSt.totalMonths || 1),
          p.extracted.discountPercent !== null ? p.extracted.discountPercent : (prevSt.discountPercent || 0),
          p.extracted.objectionType || prevSt.objectionType || 'origin'
        );
        p.simulation = built.simulation;
        p.alertaCarteraText = built.alertaCarteraText;
        p.debateSnippet = built.debateSnippet;
        p.needsConfirmation = p.ambiguousFields.length > 0 || !p.simulation || p.confidence < 0.85;
        if (meta) {
          meta.rawAmountCandidate = baseVal;
          meta.amountScaleMode = mode;
          meta.hasMultipleAmountConflict = false;
          meta.isSuspectedBalanceOnly = false;
          meta.isCompleteQuotaUntilPhrase = Boolean(meta.hasUntilClosureCue) && nextAmt > 0 && p.extracted.coveredUntilIso !== null && !meta.missingExactDay;
          meta.suggestedInterpretations = [baseVal + ' → ' + formatCompactPesos(nextAmt) + ' (' + (mode === 'thousand' ? '×1.000' : 'valor literal') + ' confirmado)'].concat(
            meta.suggestedInterpretations.filter(function (s) { return s.indexOf('→ $') === -1 && s.indexOf('Posible saldo atrasado') === -1; })
          );
        }
        if (turn.status === 'auto_applied' || turn.status === 'applied' || turn.partialApplied) {
          elQuota.value = String(nextAmt);
          turn.appliedFieldsSummary = 'Volcado confirmado: Cuota ' + formatCompactPesos(nextAmt) + (p.extracted.coveredUntilIso ? (' · Vigencia ' + p.extracted.coveredUntilIso) : '');
          render();
        }
        renderCallTurns();
      }

      function confirmSuspectedBalanceAsQuota(turn) {
        var p = turn.parsed;
        var meta = p.inferenceMeta;
        var balAmt = meta && meta.suspectedBalanceAmount;
        if (!balAmt || balAmt <= 0) return;
        p.extracted.currentAmount = balAmt;
        p.ambiguousFields = p.ambiguousFields.filter(function (f) { return f !== 'currentAmount'; });
        var prevSt = getPreviousCallState();
        var built = buildTurnSimAndDefense(
          balAmt,
          p.extracted.coveredUntilIso || prevSt.coveredUntilIso || '',
          p.extracted.totalMonths !== null ? p.extracted.totalMonths : (prevSt.totalMonths || 1),
          p.extracted.discountPercent !== null ? p.extracted.discountPercent : (prevSt.discountPercent || 0),
          p.extracted.objectionType || prevSt.objectionType || 'origin'
        );
        p.simulation = built.simulation;
        p.alertaCarteraText = built.alertaCarteraText;
        p.debateSnippet = built.debateSnippet;
        p.needsConfirmation = p.ambiguousFields.length > 0 || !p.simulation || p.confidence < 0.85;
        if (meta) {
          meta.isSuspectedBalanceOnly = false;
          meta.hasMultipleAmountConflict = false;
          meta.isCompleteQuotaUntilPhrase = Boolean(meta.hasUntilClosureCue) && p.extracted.coveredUntilIso !== null && !meta.missingExactDay;
          meta.suggestedInterpretations = ['Confirmado como cuota mensual: ' + formatCompactPesos(balAmt)].concat(
            meta.suggestedInterpretations.filter(function (s) { return s.indexOf('Posible saldo atrasado') === -1; })
          );
        }
        elQuota.value = String(balAmt);
        turn.status = 'applied';
        turn.partialApplied = false;
        turn.appliedFieldsSummary = 'Cuota mensual confirmada: ' + formatCompactPesos(balAmt);
        render();
        renderCallTurns();
      }

      function adjustTurnDateYear(turn, nextYr) {
        var p = turn.parsed;
        var curIso = p.extracted.coveredUntilIso;
        if (!curIso || !/^\\d{4}-\\d{2}-\\d{2}$/.test(curIso)) return;
        var mo = Number(curIso.slice(5, 7));
        var da = Number(curIso.slice(8, 10));
        var cRes = toIsoClamped(nextYr, mo, da);
        if (!cRes) return;
        var todayIsoAdj = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
        p.extracted.coveredUntilIso = cRes.iso;
        p.ambiguousFields = p.ambiguousFields.filter(function (f) { return f !== 'coveredUntilIso'; });
        var prevSt = getPreviousCallState();
        var effAmt = (p.extracted.currentAmount && p.extracted.currentAmount > 0) ? p.extracted.currentAmount : prevSt.currentAmount;
        var built = buildTurnSimAndDefense(
          effAmt,
          cRes.iso,
          p.extracted.totalMonths !== null ? p.extracted.totalMonths : (prevSt.totalMonths || 1),
          p.extracted.discountPercent !== null ? p.extracted.discountPercent : (prevSt.discountPercent || 0),
          p.extracted.objectionType || prevSt.objectionType || 'origin'
        );
        p.simulation = built.simulation;
        p.alertaCarteraText = built.alertaCarteraText;
        p.debateSnippet = built.debateSnippet;
        p.needsConfirmation = p.ambiguousFields.length > 0 || !p.simulation || Boolean(p.inferenceMeta && p.inferenceMeta.isSuspectedBalanceOnly) || p.confidence < 0.85;
        if (p.inferenceMeta) {
          p.inferenceMeta.dateHadExplicitYear = true;
          p.inferenceMeta.inferredYear = nextYr;
          p.inferenceMeta.isBeforeToday = cRes.iso < todayIsoAdj;
          p.inferenceMeta.isCompleteQuotaUntilPhrase = Boolean(p.inferenceMeta.hasUntilClosureCue) && Boolean(p.extracted.currentAmount && p.extracted.currentAmount > 0) && !p.inferenceMeta.hasMultipleAmountConflict && !p.inferenceMeta.missingExactDay && !p.inferenceMeta.isSuspectedBalanceOnly;
          p.inferenceMeta.suggestedInterpretations = ['Vigencia → ' + cRes.iso + ' (año ' + nextYr + ' confirmado)'].concat(
            p.inferenceMeta.suggestedInterpretations.filter(function (s) { return s.indexOf('Vigencia →') === -1; })
          );
        }
        if ((turn.status === 'auto_applied' || turn.status === 'applied' || turn.partialApplied) && !(p.inferenceMeta && p.inferenceMeta.missingExactDay)) {
          elDate.value = cRes.iso;
          var stY = calcVigencyStatus(cRes.iso);
          if (stY) applyMonthsSelection(Math.max(1, stY.overdueMonths));
          turn.appliedFieldsSummary = 'Volcado confirmado:' + (p.extracted.currentAmount ? (' Cuota ' + formatCompactPesos(p.extracted.currentAmount) + ' ·') : '') + ' Vigencia ' + cRes.iso;
          render();
        }
        renderCallTurns();
      }

      function confirmOrSwapOfferTurn(turn, action, presetPct) {
        var p = turn.parsed;
        var meta = p.inferenceMeta || {};
        var prevSt = getPreviousCallState();
        var nextMonths = p.extracted.totalMonths;
        var nextDto = p.extracted.discountPercent;
        var swapVal = (meta.ambiguousOfferValue !== null && meta.ambiguousOfferValue !== undefined)
          ? meta.ambiguousOfferValue
          : (nextDto !== null ? nextDto : nextMonths);

        if (action === 'snap_preset' && typeof presetPct === 'number') {
          nextDto = presetPct;
        } else if (action === 'as_months' && swapVal !== null && swapVal >= 1) {
          nextMonths = Math.round(swapVal);
          if (nextDto === swapVal) nextDto = null;
        } else if (action === 'as_discount' && swapVal !== null && swapVal >= 0 && swapVal <= 100) {
          nextDto = Math.round(swapVal);
          if (nextMonths === swapVal) nextMonths = null;
        }

        var resM = nextMonths !== null ? nextMonths : (prevSt.totalMonths || Math.max(1, parseInt(elMonths.value, 10) || 1));
        var resD = nextDto !== null
          ? nextDto
          : (action === 'as_months' ? 0 : (prevSt.discountPercent || 0));

        if (nextMonths !== null) elMonths.value = String(resM);
        currentDiscount = resD;
        if (resM === 3 && resD > 0) { offerDiscount3 = resD; manual3Val = ''; }
        else if (resM === 6 && resD > 0) { offerDiscount6 = resD; manual6Val = ''; }
        else if (resM === 12 && resD > 0) { offerDiscount12 = resD; manual12Val = ''; }

        p.extracted.totalMonths = nextMonths;
        p.extracted.discountPercent = resD;
        p.ambiguousFields = p.ambiguousFields.filter(function (f) { return f !== 'discountPercent' && f !== 'totalMonths'; });
        var effAmt = (p.extracted.currentAmount && p.extracted.currentAmount > 0) ? p.extracted.currentAmount : prevSt.currentAmount;
        var built = buildTurnSimAndDefense(
          effAmt,
          p.extracted.coveredUntilIso || prevSt.coveredUntilIso || '',
          resM,
          resD,
          p.extracted.objectionType || prevSt.objectionType || 'origin'
        );
        p.simulation = built.simulation;
        p.alertaCarteraText = built.alertaCarteraText;
        p.debateSnippet = built.debateSnippet;
        p.needsConfirmation = p.ambiguousFields.length > 0 || !p.simulation || Boolean(meta.isSuspectedBalanceOnly) || p.confidence < 0.85;
        if (p.inferenceMeta) {
          p.inferenceMeta.ambiguousOfferValue = null;
          p.inferenceMeta.isNonPresetDiscount = false;
          p.inferenceMeta.canOfferSwapMonthsOrDiscount = false;
          p.inferenceMeta.suggestedInterpretations = ['Oferta confirmada: ' + resM + (resM === 1 ? ' mes' : ' meses') + ' · ' + resD + '% dto.'].concat(
            (p.inferenceMeta.suggestedInterpretations || []).filter(function (s) { return s.indexOf('mes') === -1 && s.indexOf('descuento') === -1; })
          );
        }
        turn.status = 'applied';
        turn.partialApplied = false;
        turn.appliedFieldsSummary = 'Oferta confirmada: ' + resM + (resM === 1 ? ' mes' : ' meses') + ' · ' + resD + '% dto.';
        render();
        renderCallTurns();
      }

      function renderCallTurns() {
        var visibleTurns = callTurns.filter(function (t) { return t.status !== 'ignored'; });
        if (elCallDetailsSummary) {
          elCallDetailsSummary.textContent = 'Ver transcripción / JSON (' + visibleTurns.length + ')' + (callTranscriptBuffer.length > 0 ? (' · Buffer (' + callTranscriptBuffer.length + ')') : '');
        }
        var latestTurn = visibleTurns[0] || null;
        if (elCallLatestSummary) {
          if (latestTurn) {
            elCallLatestSummary.innerHTML =
              '<span class="mono" style="font-size:11px;color:#64748b;">' + latestTurn.createdAtLabel + '</span> ' +
              '<span style="font-style:italic;color:#334155;">“' + latestTurn.parsed.transcript.replace(/</g, '&lt;') + '”</span>' +
              (latestTurn.appliedFieldsSummary ? (' <span class="badge-status" style="background:#eff6ff;border-color:#bfdbfe;color:#163a5f;">' + latestTurn.appliedFieldsSummary.replace(/</g, '&lt;') + '</span>') : '');
          } else {
            elCallLatestSummary.textContent = 'Escucha continua en español lista; solo verás alertas si existe ambigüedad real.';
          }
        }
        if (elCallActiveChips) {
          elCallActiveChips.innerHTML = '';
          var hasRealAmb = Boolean(latestTurn && latestTurn.parsed.needsConfirmation && latestTurn.status === 'pending');
          if (hasRealAmb && latestTurn) {
            var lp = latestTurn.parsed;
            var lm = lp.inferenceMeta || {};
            if (lm.isSuspectedBalanceOnly && lm.suspectedBalanceAmount !== null) {
              var cbBal = document.createElement('button');
              cbBal.type = 'button';
              cbBal.className = 'btn-chip';
              cbBal.style.padding = '3px 8px';
              cbBal.style.fontSize = '11px';
              cbBal.style.borderColor = '#f59e0b';
              cbBal.style.background = '#fffbeb';
              cbBal.style.color = '#78350f';
              cbBal.textContent = 'Usar como cuota (' + formatCompactPesos(lm.suspectedBalanceAmount) + ')';
              cbBal.onclick = function () { confirmSuspectedBalanceAsQuota(latestTurn); };
              elCallActiveChips.appendChild(cbBal);
            }
            if (lp.ambiguousFields.indexOf('currentAmount') !== -1 && lm.rawAmountCandidate !== null && lm.rawAmountCandidate !== undefined && lm.rawAmountCandidate >= 1 && lm.rawAmountCandidate < 1000 && !lm.isSuspectedBalanceOnly) {
              var cbThou = document.createElement('button');
              cbThou.type = 'button';
              cbThou.className = 'btn-chip' + (lm.amountScaleMode === 'thousand' ? ' active' : '');
              cbThou.style.padding = '3px 8px';
              cbThou.style.fontSize = '11px';
              cbThou.textContent = '×1.000 (' + formatCompactPesos(lm.rawAmountCandidate * 1000) + ')';
              cbThou.onclick = function () { adjustTurnAmountScale(latestTurn, 'thousand'); };
              elCallActiveChips.appendChild(cbThou);

              var cbLit = document.createElement('button');
              cbLit.type = 'button';
              cbLit.className = 'btn-chip' + (lm.amountScaleMode === 'literal' ? ' active' : '');
              cbLit.style.padding = '3px 8px';
              cbLit.style.fontSize = '11px';
              cbLit.textContent = 'Literal (' + formatCompactPesos(lm.rawAmountCandidate) + ')';
              cbLit.onclick = function () { adjustTurnAmountScale(latestTurn, 'literal'); };
              elCallActiveChips.appendChild(cbLit);
            }
            if (lm.canOfferSwapMonthsOrDiscount && lm.ambiguousOfferValue !== null && lm.ambiguousOfferValue !== undefined) {
              var ovC = lm.ambiguousOfferValue;
              var cbM = document.createElement('button');
              cbM.type = 'button';
              cbM.className = 'btn-chip';
              cbM.style.padding = '3px 8px';
              cbM.style.fontSize = '11px';
              cbM.style.borderColor = '#f59e0b';
              cbM.style.background = '#fffbeb';
              cbM.style.color = '#78350f';
              cbM.textContent = 'Usar como ' + ovC + (ovC === 1 ? ' mes' : ' meses');
              cbM.onclick = function () { confirmOrSwapOfferTurn(latestTurn, 'as_months'); };
              elCallActiveChips.appendChild(cbM);

              var cbD = document.createElement('button');
              cbD.type = 'button';
              cbD.className = 'btn-chip';
              cbD.style.padding = '3px 8px';
              cbD.style.fontSize = '11px';
              cbD.style.borderColor = '#f59e0b';
              cbD.style.background = '#fffbeb';
              cbD.style.color = '#78350f';
              cbD.textContent = 'Usar como ' + ovC + '% dto.';
              cbD.onclick = function () { confirmOrSwapOfferTurn(latestTurn, 'as_discount'); };
              elCallActiveChips.appendChild(cbD);
            }
            if (lm.isNonPresetDiscount && lp.extracted.discountPercent !== null) {
              var cbCD = document.createElement('button');
              cbCD.type = 'button';
              cbCD.className = 'btn-chip';
              cbCD.style.padding = '3px 8px';
              cbCD.style.fontSize = '11px';
              cbCD.style.borderColor = '#34d399';
              cbCD.style.background = '#ecfdf5';
              cbCD.style.color = '#065f46';
              cbCD.textContent = 'Confirmar ' + lp.extracted.discountPercent + '% dto.';
              cbCD.onclick = function () { confirmOrSwapOfferTurn(latestTurn, 'confirm'); };
              elCallActiveChips.appendChild(cbCD);
            }
            if (lp.ambiguousFields.indexOf('coveredUntilIso') !== -1 && lp.extracted.coveredUntilIso !== null) {
              var cb26 = document.createElement('button');
              cb26.type = 'button';
              cb26.className = 'btn-chip mono';
              cb26.style.padding = '3px 8px';
              cb26.style.fontSize = '11px';
              cb26.style.borderColor = '#f59e0b';
              cb26.style.background = '#fffbeb';
              cb26.style.color = '#78350f';
              cb26.textContent = 'Año 2026';
              cb26.onclick = function () { adjustTurnDateYear(latestTurn, 2026); };
              elCallActiveChips.appendChild(cb26);

              var cb27 = document.createElement('button');
              cb27.type = 'button';
              cb27.className = 'btn-chip mono';
              cb27.style.padding = '3px 8px';
              cb27.style.fontSize = '11px';
              cb27.style.borderColor = '#f59e0b';
              cb27.style.background = '#fffbeb';
              cb27.style.color = '#78350f';
              cb27.textContent = 'Año 2027';
              cb27.onclick = function () { adjustTurnDateYear(latestTurn, 2027); };
              elCallActiveChips.appendChild(cb27);
            }
            elCallActiveChips.classList.toggle('hidden', elCallActiveChips.children.length === 0);
          } else {
            elCallActiveChips.classList.add('hidden');
          }
        }

        if (!visibleTurns.length) {
          elCallTurnsWrap.classList.add('hidden');
          elCallTurnsList.innerHTML = '';
          return;
        }
        elCallTurnsWrap.classList.remove('hidden');
        elCallTurnsTitle.textContent = 'Turnos detectados (' + visibleTurns.length + ')';
        elCallTurnsList.innerHTML = '';

        visibleTurns.forEach(function (turn) {
          var p = turn.parsed;
          var meta = p.inferenceMeta || { suggestedInterpretations: [], rawAmountCandidate: null, amountScaleMode: null };
          var isWarn = p.needsConfirmation && turn.status === 'pending';
          var card = document.createElement('div');
          card.className = 'voice-preview' + (isWarn ? ' warn' : '');

          var topRow = document.createElement('div');
          topRow.style.display = 'flex';
          topRow.style.flexWrap = 'wrap';
          topRow.style.alignItems = 'center';
          topRow.style.justifyContent = 'space-between';
          topRow.style.gap = '8px';

          var leftMeta = document.createElement('div');
          leftMeta.style.display = 'flex';
          leftMeta.style.flexWrap = 'wrap';
          leftMeta.style.alignItems = 'center';
          leftMeta.style.gap = '8px';

          var spTime = document.createElement('span');
          spTime.className = 'mono';
          spTime.style.fontSize = '11px';
          spTime.style.color = '#64748b';
          spTime.textContent = turn.createdAtLabel;
          leftMeta.appendChild(spTime);

          var spConf = document.createElement('span');
          spConf.style.fontSize = '12px';
          spConf.style.fontWeight = '700';
          spConf.style.color = '#0f2942';
          spConf.textContent = Math.round(p.confidence * 100) + '% confianza';
          leftMeta.appendChild(spConf);

          var spBadge = document.createElement('span');
          spBadge.className = 'badge-status' + (isWarn ? ' warn' : '');
          if (turn.status === 'auto_applied') spBadge.textContent = 'Auto-aplicado';
          else if (turn.status === 'applied') spBadge.textContent = 'Aplicado a calculadora';
          else if (turn.partialApplied) spBadge.textContent = 'Parcial volcado · confirmar campo dudoso';
          else spBadge.textContent = p.needsConfirmation ? 'Requiere confirmación' : 'Listo para aplicar';
          leftMeta.appendChild(spBadge);

          if (turn.appliedFieldsSummary) {
            var spSum = document.createElement('span');
            spSum.className = 'badge-status';
            spSum.style.background = '#ffffff';
            spSum.style.borderColor = '#bfdbfe';
            spSum.style.color = '#163a5f';
            spSum.textContent = turn.appliedFieldsSummary;
            leftMeta.appendChild(spSum);
          }

          var rightBtns = document.createElement('div');
          rightBtns.style.display = 'flex';
          rightBtns.style.flexWrap = 'wrap';
          rightBtns.style.gap = '6px';

          if (p.simulation) {
            var bDeb = document.createElement('button');
            bDeb.type = 'button';
            bDeb.className = 'btn-secondary';
            bDeb.style.height = '28px';
            bDeb.style.padding = '0 10px';
            bDeb.style.fontSize = '11px';
            bDeb.style.color = '#163a5f';
            bDeb.textContent = 'Debate 2027';
            bDeb.onclick = function () {
              turn.status = 'applied';
              turn.partialApplied = false;
              applyVoiceFields(turn.parsed, false);
              incModalOpen = true;
              renderCallTurns();
              render();
            };
            rightBtns.appendChild(bDeb);
          }

          var bApp = document.createElement('button');
          bApp.type = 'button';
          bApp.className = 'btn-copy';
          bApp.style.padding = '5px 12px';
          bApp.style.fontSize = '12px';
          bApp.textContent = 'Aplicar';
          bApp.onclick = function () {
            turn.status = 'applied';
            turn.partialApplied = false;
            applyVoiceFields(turn.parsed, false);
            renderCallTurns();
          };
          rightBtns.appendChild(bApp);

          var bIgn = document.createElement('button');
          bIgn.type = 'button';
          bIgn.className = 'btn-secondary';
          bIgn.style.height = '28px';
          bIgn.style.padding = '0 10px';
          bIgn.style.fontSize = '11px';
          bIgn.textContent = 'Ignorar';
          bIgn.onclick = function () {
            turn.status = 'ignored';
            renderCallTurns();
          };
          rightBtns.appendChild(bIgn);

          topRow.appendChild(leftMeta);
          topRow.appendChild(rightBtns);
          card.appendChild(topRow);

          var pQuote = document.createElement('p');
          pQuote.style.margin = '0';
          pQuote.style.fontSize = '12px';
          pQuote.style.fontStyle = 'italic';
          pQuote.style.color = '#1e293b';
          pQuote.textContent = '“' + p.transcript + '”';
          card.appendChild(pQuote);

          if ((meta.suggestedInterpretations && meta.suggestedInterpretations.length) || p.ambiguousFields.length || (p.ambiguousFields.indexOf('currentAmount') !== -1 && meta.rawAmountCandidate !== null && meta.rawAmountCandidate >= 1 && meta.rawAmountCandidate < 1000) || meta.canOfferSwapMonthsOrDiscount || meta.isNonPresetDiscount || (p.ambiguousFields.indexOf('coveredUntilIso') !== -1 && p.extracted.coveredUntilIso !== null)) {
            var chipsRow = document.createElement('div');
            chipsRow.style.display = 'flex';
            chipsRow.style.flexWrap = 'wrap';
            chipsRow.style.alignItems = 'center';
            chipsRow.style.gap = '6px';
            chipsRow.style.fontSize = '11px';

            (meta.suggestedInterpretations || []).forEach(function (sugTxt) {
              var sBadge = document.createElement('span');
              sBadge.className = 'badge-status';
              sBadge.style.fontSize = '11px';
              sBadge.textContent = sugTxt;
              chipsRow.appendChild(sBadge);
            });

            if (p.ambiguousFields.length > 0) {
              var aBadge = document.createElement('span');
              aBadge.className = 'badge-status warn';
              aBadge.style.fontSize = '11px';
              aBadge.textContent = 'Por confirmar: ' + p.ambiguousFields.join(', ');
              chipsRow.appendChild(aBadge);
            }

            if (meta.isSuspectedBalanceOnly && meta.suspectedBalanceAmount !== null) {
              var bUseBal = document.createElement('button');
              bUseBal.type = 'button';
              bUseBal.className = 'btn-chip';
              bUseBal.style.padding = '3px 8px';
              bUseBal.style.fontSize = '11px';
              bUseBal.style.borderColor = '#f59e0b';
              bUseBal.style.background = '#ffffff';
              bUseBal.style.color = '#78350f';
              bUseBal.textContent = 'Usar como cuota mensual (' + formatCompactPesos(meta.suspectedBalanceAmount) + ')';
              bUseBal.onclick = function () { confirmSuspectedBalanceAsQuota(turn); };
              chipsRow.appendChild(bUseBal);
            }

            if (meta.rawAmountCandidate !== null && meta.rawAmountCandidate >= 1 && meta.rawAmountCandidate < 1000 && !meta.isSuspectedBalanceOnly) {
              var bThou = document.createElement('button');
              bThou.type = 'button';
              bThou.className = 'btn-chip' + (meta.amountScaleMode === 'thousand' ? ' active' : '');
              bThou.style.padding = '3px 8px';
              bThou.style.fontSize = '11px';
              bThou.textContent = '×1.000 (' + formatCompactPesos(meta.rawAmountCandidate * 1000) + ')';
              bThou.onclick = function () { adjustTurnAmountScale(turn, 'thousand'); };
              chipsRow.appendChild(bThou);

              var bLit = document.createElement('button');
              bLit.type = 'button';
              bLit.className = 'btn-chip' + (meta.amountScaleMode === 'literal' ? ' active' : '');
              bLit.style.padding = '3px 8px';
              bLit.style.fontSize = '11px';
              bLit.textContent = 'Valor literal (' + formatCompactPesos(meta.rawAmountCandidate) + ')';
              bLit.onclick = function () { adjustTurnAmountScale(turn, 'literal'); };
              chipsRow.appendChild(bLit);
            }

            if (meta.canOfferSwapMonthsOrDiscount && meta.ambiguousOfferValue !== null && meta.ambiguousOfferValue !== undefined) {
              var ov = meta.ambiguousOfferValue;
              var bAsM = document.createElement('button');
              bAsM.type = 'button';
              bAsM.className = 'btn-chip' + (p.extracted.totalMonths === ov && p.extracted.discountPercent !== ov ? ' active' : '');
              bAsM.style.padding = '3px 8px';
              bAsM.style.fontSize = '11px';
              bAsM.textContent = 'Usar como ' + ov + (ov === 1 ? ' mes' : ' meses');
              bAsM.onclick = function () { confirmOrSwapOfferTurn(turn, 'as_months'); };
              chipsRow.appendChild(bAsM);

              var bAsD = document.createElement('button');
              bAsD.type = 'button';
              bAsD.className = 'btn-chip' + (p.extracted.discountPercent === ov ? ' active' : '');
              bAsD.style.padding = '3px 8px';
              bAsD.style.fontSize = '11px';
              bAsD.textContent = 'Usar como ' + ov + '% dto.';
              bAsD.onclick = function () { confirmOrSwapOfferTurn(turn, 'as_discount'); };
              chipsRow.appendChild(bAsD);
            }

            if (meta.isNonPresetDiscount && p.extracted.discountPercent !== null) {
              var bConfDto = document.createElement('button');
              bConfDto.type = 'button';
              bConfDto.className = 'btn-chip';
              bConfDto.style.padding = '3px 8px';
              bConfDto.style.fontSize = '11px';
              bConfDto.style.borderColor = '#34d399';
              bConfDto.style.background = '#ecfdf5';
              bConfDto.style.color = '#065f46';
              bConfDto.textContent = 'Confirmar ' + p.extracted.discountPercent + '% dto.';
              bConfDto.onclick = function () { confirmOrSwapOfferTurn(turn, 'confirm'); };
              chipsRow.appendChild(bConfDto);

              DISCOUNT_PRESETS.filter(function (o) { return o > 0; })
                .sort(function (a, b) { return Math.abs(a - p.extracted.discountPercent) - Math.abs(b - p.extracted.discountPercent); })
                .slice(0, 2)
                .forEach(function (nearPct) {
                  var bSnap = document.createElement('button');
                  bSnap.type = 'button';
                  bSnap.className = 'btn-chip mono';
                  bSnap.style.padding = '3px 8px';
                  bSnap.style.fontSize = '11px';
                  bSnap.textContent = 'Ajustar -' + nearPct + '%';
                  bSnap.onclick = function () { confirmOrSwapOfferTurn(turn, 'snap_preset', nearPct); };
                  chipsRow.appendChild(bSnap);
                });
            }

            if (p.ambiguousFields.indexOf('coveredUntilIso') !== -1 && p.extracted.coveredUntilIso !== null) {
              var b26 = document.createElement('button');
              b26.type = 'button';
              b26.className = 'btn-chip mono' + (p.extracted.coveredUntilIso.indexOf('2026-') === 0 ? ' active' : '');
              b26.style.padding = '3px 8px';
              b26.style.fontSize = '11px';
              b26.textContent = 'Año 2026';
              b26.onclick = function () { adjustTurnDateYear(turn, 2026); };
              chipsRow.appendChild(b26);

              var b27 = document.createElement('button');
              b27.type = 'button';
              b27.className = 'btn-chip mono' + (p.extracted.coveredUntilIso.indexOf('2027-') === 0 ? ' active' : '');
              b27.style.padding = '3px 8px';
              b27.style.fontSize = '11px';
              b27.textContent = 'Año 2027';
              b27.onclick = function () { adjustTurnDateYear(turn, 2027); };
              chipsRow.appendChild(b27);
            }

            card.appendChild(chipsRow);
          }

          if (p.warnings.length > 0) {
            var ulW = document.createElement('ul');
            ulW.style.margin = '0';
            ulW.style.paddingLeft = '18px';
            ulW.style.fontSize = '11px';
            ulW.style.color = '#78350f';
            p.warnings.forEach(function (w) {
              var li = document.createElement('li');
              li.textContent = w;
              ulW.appendChild(li);
            });
            card.appendChild(ulW);
          }

          var grid = document.createElement('div');
          grid.className = 'voice-grid';

          var leftBox = document.createElement('div');
          leftBox.style.background = '#ffffff';
          leftBox.style.border = '1px solid #e2e8f0';
          leftBox.style.borderRadius = '8px';
          leftBox.style.padding = '10px 12px';
          leftBox.style.fontSize = '12px';
          leftBox.style.display = 'flex';
          leftBox.style.flexDirection = 'column';
          leftBox.style.gap = '6px';

          var valsRow = document.createElement('div');
          valsRow.style.display = 'grid';
          valsRow.style.gridTemplateColumns = 'repeat(4,1fr)';
          valsRow.style.gap = '8px';
          var antesDesp = p.simulation ? (formatCompactPesos(p.simulation.currentAmount) + ' → ' + formatCompactPesos(p.simulation.newQuotaUnit)) : (p.extracted.currentAmount !== null ? formatCompactPesos(p.extracted.currentAmount) : 'Sin cuota');
          var incTxt = p.simulation ? (formatCompactPesos(p.simulation.rangeIncrementUnit) + ' (' + p.simulation.pctLabel + ')') : '—';
          valsRow.innerHTML =
            '<div><span style="display:block;font-size:10px;color:#64748b;">ANTES → DESPUÉS</span><strong class="mono">' + antesDesp + '</strong></div>' +
            '<div><span style="display:block;font-size:10px;color:#64748b;">Incremento</span><strong class="mono">' + incTxt + '</strong></div>' +
            '<div><span style="display:block;font-size:10px;color:#64748b;">Vigencia</span><strong class="mono">' + (p.extracted.coveredUntilIso || 'Sin fecha') + '</strong></div>' +
            '<div><span style="display:block;font-size:10px;color:#64748b;">Meses / Dto.</span><strong class="mono">' + (p.extracted.totalMonths !== null ? p.extracted.totalMonths : '—') + ' m · ' + (p.extracted.discountPercent !== null ? p.extracted.discountPercent + '%' : '—') + '</strong></div>';
          leftBox.appendChild(valsRow);

          var pAlert = document.createElement('p');
          pAlert.style.margin = '4px 0 0';
          pAlert.style.paddingTop = '6px';
          pAlert.style.borderTop = '1px solid #f1f5f9';
          pAlert.style.fontSize = '11px';
          pAlert.style.fontWeight = '700';
          pAlert.style.color = '#0f2942';
          pAlert.textContent = p.alertaCarteraText;
          leftBox.appendChild(pAlert);

          var jsonPre = document.createElement('pre');
          jsonPre.className = 'voice-json mono';
          jsonPre.textContent = JSON.stringify({
            extracted: p.extracted,
            ambiguousFields: p.ambiguousFields,
            confidence: p.confidence,
            needsConfirmation: p.needsConfirmation
          }, null, 2);

          grid.appendChild(leftBox);
          grid.appendChild(jsonPre);
          card.appendChild(grid);
          elCallTurnsList.appendChild(card);
        });
      }

      function enqueueTurn(text, speechConf, source, ignoreNoise, alwaysBuffer, skipBuffer) {
        var trimmed = normalizeVoiceDomainTerms(text);
        if (!trimmed) {
          if (source === 'manual') {
            elVoiceError.textContent = 'Pega o escribe un segmento de la llamada antes de capturar el turno.';
            elVoiceError.classList.remove('hidden');
          }
          return;
        }
        var prevSt = getPreviousCallState();
        var parsed = parseVoiceCommand(trimmed, speechConf, prevSt);
        if (parsed.inferenceMeta && parsed.inferenceMeta.ignoredAsScreenEcho) {
          if (source === 'voz' && alwaysBuffer && !skipBuffer && trimmed.length >= 2) {
            appendUniqueToBuffer(trimmed);
          } else if (source === 'manual') {
            elVoiceError.textContent = parsed.inferenceMeta.ignoredReason || 'Segmento omitido (eco de pantalla o frase retórica).';
            elVoiceError.classList.remove('hidden');
          }
          return;
        }
        if (ignoreNoise && isNoiseSegment(trimmed, parsed)) {
          if (!skipBuffer && (alwaysBuffer || trimmed.split(' ').filter(Boolean).length >= 2)) {
            appendUniqueToBuffer(trimmed);
          }
          return;
        }

        elVoiceError.classList.add('hidden');
        var timeLbl = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        if (!skipBuffer) {
          appendUniqueToBuffer(trimmed);
        }

        var meta = parsed.inferenceMeta || {};
        var hasConfirmedExisting = Boolean(prevSt.currentAmount && prevSt.currentAmount > 0);
        var wouldOverwriteAmbiguous = hasConfirmedExisting && parsed.extracted.currentAmount !== null && !meta.hasUntilClosureCue && !meta.hasExplicitQuotaCorrection && parsed.ambiguousFields.indexOf('currentAmount') !== -1;

        var isCompletePhraseDump = Boolean(meta.isCompleteQuotaUntilPhrase);
        var hasClearAmtUntil = Boolean(meta.hasUntilClosureCue) && parsed.extracted.currentAmount !== null && parsed.extracted.currentAmount > 0 && !meta.hasMultipleAmountConflict;
        var hasClearVigUntil = Boolean(meta.hasUntilClosureCue) && parsed.extracted.coveredUntilIso !== null && !meta.missingExactDay;
        var isPartialSafeDump = !isCompletePhraseDump && (hasClearAmtUntil || hasClearVigUntil);
        var hasClearAmtSig = parsed.extracted.currentAmount !== null && parsed.extracted.currentAmount > 0 && !meta.hasMultipleAmountConflict && !meta.isSuspectedBalanceOnly && parsed.ambiguousFields.indexOf('currentAmount') === -1;
        var hasClearVigSig = parsed.extracted.coveredUntilIso !== null && !meta.missingExactDay && parsed.ambiguousFields.indexOf('coveredUntilIso') === -1;
        var hasSelectiveDump = hasClearAmtSig || hasClearVigSig;
        var isOfferUpdateDump = parsed.extracted.totalMonths !== null || parsed.extracted.discountPercent !== null;
        var isChannelDump = Boolean(parsed.extracted.paymentChannel);
        var standardAuto = Boolean(elChkAutoApplyCall.checked) && !parsed.needsConfirmation && !wouldOverwriteAmbiguous;
        var shouldDump = isCompletePhraseDump || isPartialSafeDump || isOfferUpdateDump || hasSelectiveDump || isChannelDump || standardAuto;

        var partialApplied = false;
        var summaryLbl = '';
        if (shouldDump) {
          var appRes = applyVoiceFields(parsed, true);
          var lbls = [];
          if (appRes.appliedAmount !== null) lbls.push('Cuota ' + formatCompactPesos(appRes.appliedAmount));
          if (appRes.appliedVigencyIso !== null) lbls.push('Vigencia ' + appRes.appliedVigencyIso);
          if (appRes.appliedMonths !== null) lbls.push(appRes.appliedMonths + (appRes.appliedMonths === 1 ? ' mes' : ' meses'));
          if (appRes.appliedDiscount !== null) lbls.push(appRes.appliedDiscount + '% dto.');
          if (appRes.appliedChannel) lbls.push('Canal ' + appRes.appliedChannel);

          var hasOfferAmb = isOfferUpdateDump && (parsed.ambiguousFields.indexOf('discountPercent') !== -1 || parsed.ambiguousFields.indexOf('totalMonths') !== -1);

          var isDtoOnlySum = appRes.appliedAmount === null && appRes.appliedVigencyIso === null && appRes.appliedMonths === null && appRes.appliedDiscount !== null && Boolean(prevSt.currentAmount && prevSt.coveredUntilIso);
          var preservedM = (parsed.simulation && parsed.simulation.totalMonths) ? parsed.simulation.totalMonths : (prevSt.totalMonths || Math.max(1, parseInt(elMonths.value, 10) || 1));

          if ((isPartialSafeDump && (meta.missingExactDay || meta.hasMultipleAmountConflict)) || hasOfferAmb) {
            partialApplied = true;
            if (hasOfferAmb) {
              summaryLbl = isDtoOnlySum
                ? ('Descuento ' + appRes.appliedDiscount + '% para confirmar sobre ' + preservedM + (preservedM === 1 ? ' mes' : ' meses') + ' (vigencia conservada)')
                : ('Oferta aplicada para confirmar: ' + lbls.join(' · '));
            } else {
              var omit = [];
              if (meta.hasMultipleAmountConflict || appRes.appliedAmount === null) omit.push('cuota');
              if (meta.missingExactDay || appRes.appliedVigencyIso === null) omit.push('vigencia exacta');
              summaryLbl = 'Volcado parcial (' + (lbls.join(' · ') || 'campo claro') + ') — se conservó sin sobrescribir: ' + omit.join(' y ');
            }
          } else if (isDtoOnlySum) {
            summaryLbl = 'Descuento ' + appRes.appliedDiscount + '% sobre ' + preservedM + (preservedM === 1 ? ' mes' : ' meses') + ' (vigencia conservada)';
          } else if (lbls.length > 0) {
            summaryLbl = (isOfferUpdateDump && appRes.appliedAmount === null && appRes.appliedVigencyIso === null ? 'Oferta en vivo: ' : 'Volcado automático: ') + lbls.join(' · ');
          }
        }

        callTurns.unshift({
          id: Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          createdAtLabel: timeLbl,
          source: source,
          parsed: parsed,
          status: shouldDump ? (partialApplied ? 'pending' : 'auto_applied') : 'pending',
          partialApplied: partialApplied,
          appliedFieldsSummary: summaryLbl
        });
        if (callTurns.length > 15) callTurns.length = 15;
        renderCallTurns();
      }

      function buildAppliedHash(fields) {
        return (fields.currentAmount !== null && fields.currentAmount !== undefined ? fields.currentAmount : '') + '|' +
          (fields.coveredUntilIso || '') + '|' +
          (fields.totalMonths !== null && fields.totalMonths !== undefined ? fields.totalMonths : '') + '|' +
          (fields.discountPercent !== null && fields.discountPercent !== undefined ? fields.discountPercent : '') + '|' +
          (fields.objectionType || '') + '|' +
          (fields.paymentChannel || '');
      }

      function appendUniqueToBuffer(rawText) {
        var clean = (rawText || '').trim().replace(/\\s+/g, ' ');
        if (!clean) return false;
        var norm = normForSpeechDedup(clean);
        if (!norm || norm === lastBufferedFinalNorm) return false;
        lastBufferedFinalNorm = norm;
        var bufTime = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        callTranscriptBuffer.push('[' + bufTime + '] ' + clean);
        if (callTranscriptBuffer.length > MAX_ACTIVE_BUFFER_LINES) {
          var overflowCount = callTranscriptBuffer.length - MAX_ACTIVE_BUFFER_LINES;
          var overflow = callTranscriptBuffer.splice(0, overflowCount);
          callArchivedBuffer = callArchivedBuffer.concat(overflow);
          if (callArchivedBuffer.length > MAX_ARCHIVED_BUFFER_LINES) {
            var dropped = callArchivedBuffer.length - MAX_ARCHIVED_BUFFER_LINES;
            droppedArchiveCount += dropped;
            callArchivedBuffer = callArchivedBuffer.slice(dropped);
          }
        }
        renderCallBuffer();
        return true;
      }

      function processLiveSpeechChunk(segmentText, speechConf, isFinal) {
        var cleanSeg = normalizeVoiceDomainTerms(segmentText);
        if (!cleanSeg) return;
        var prevSt = getPreviousCallState();
        var contParts = recentFinalSegments.slice(-4).concat([cleanSeg]);
        var contTxt = contParts.join(' ').trim();

        var directP = parseVoiceCommand(cleanSeg, speechConf, prevSt);
        var directHasSig =
          directP.extracted.currentAmount !== null ||
          directP.extracted.coveredUntilIso !== null ||
          directP.extracted.totalMonths !== null ||
          directP.extracted.discountPercent !== null ||
          directP.extracted.objectionType !== null ||
          Boolean(directP.extracted.paymentChannel);

        var hasFixedBase = Boolean(prevSt.currentAmount && prevSt.currentAmount > 0 && prevSt.coveredUntilIso);
        var directClearOfferFixed = hasFixedBase && (directP.extracted.discountPercent !== null || directP.extracted.totalMonths !== null);

        var directIsExplicitQuotaChange = Boolean(
          directP.inferenceMeta &&
          directP.inferenceMeta.hasExplicitQuotaCorrection &&
          directP.extracted.currentAmount !== null &&
          directP.extracted.currentAmount > 0
        );

        var needsMerge =
          recentFinalSegments.length > 0 &&
          !directClearOfferFixed &&
          !directIsExplicitQuotaChange &&
          (!directHasSig ||
            (directP.extracted.currentAmount === null && directP.extracted.coveredUntilIso !== null) ||
            (directP.extracted.currentAmount !== null && directP.extracted.coveredUntilIso === null) ||
            /^(?:y|e|o|pero|hasta|de|del|al|el|la|en|con|por|para|mil|pesos|octubre|noviembre|diciembre|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|cubre|cubierto|descuento)\\b/i.test(cleanSeg));

        var contP = needsMerge ? parseVoiceCommand(contTxt, speechConf, prevSt) : directP;
        var useCont =
          needsMerge &&
          ((directP.extracted.currentAmount === null && contP.extracted.currentAmount !== null) ||
            (directP.extracted.coveredUntilIso === null && contP.extracted.coveredUntilIso !== null) ||
            (directP.extracted.discountPercent === null && contP.extracted.discountPercent !== null) ||
            (!directHasSig && (contP.extracted.currentAmount !== null || contP.extracted.coveredUntilIso !== null || contP.extracted.totalMonths !== null || contP.extracted.discountPercent !== null)));

        var chosenTxt = useCont ? contTxt : cleanSeg;
        var parsed = useCont ? contP : directP;
        var meta = parsed.inferenceMeta || {};

        if (meta.ignoredAsScreenEcho) {
          if (isFinal && cleanSeg.length >= 2) appendUniqueToBuffer(cleanSeg);
          return;
        }

        var hasClearAmt = parsed.extracted.currentAmount !== null && parsed.extracted.currentAmount > 0 && !meta.hasMultipleAmountConflict && !meta.isSuspectedBalanceOnly && parsed.ambiguousFields.indexOf('currentAmount') === -1;
        var hasClearVig = parsed.extracted.coveredUntilIso !== null && !meta.missingExactDay && parsed.ambiguousFields.indexOf('coveredUntilIso') === -1;
        var hasClearMonths = parsed.extracted.totalMonths !== null && parsed.ambiguousFields.indexOf('totalMonths') === -1;
        var hasClearDto = parsed.extracted.discountPercent !== null && parsed.ambiguousFields.indexOf('discountPercent') === -1;
        var hasObj = parsed.extracted.objectionType !== null;
        var hasCh = Boolean(parsed.extracted.paymentChannel);

        var resVigHash = hasClearVig ? parsed.extracted.coveredUntilIso : (prevSt.coveredUntilIso || null);
        var vStHash = resVigHash ? calcVigencyStatus(resVigHash) : null;
        var resMonthsHash = hasClearMonths
          ? parsed.extracted.totalMonths
          : ((hasClearVig && vStHash && vStHash.overdueMonths > 0) ? vStHash.overdueMonths : (prevSt.totalMonths || null));
        var amtChangedHash = hasClearAmt && parsed.extracted.currentAmount !== null && (!prevSt.currentAmount || Math.round(prevSt.currentAmount) !== Math.round(parsed.extracted.currentAmount));
        var resDtoHash = hasClearDto ? parsed.extracted.discountPercent : (amtChangedHash ? 0 : (prevSt.discountPercent || 0));
        var resAmtHash = hasClearAmt ? parsed.extracted.currentAmount : (prevSt.currentAmount || null);

        var fieldsHash = buildAppliedHash({
          currentAmount: resAmtHash,
          coveredUntilIso: resVigHash,
          totalMonths: resMonthsHash,
          discountPercent: resDtoHash,
          objectionType: parsed.extracted.objectionType || prevSt.objectionType || null,
          paymentChannel: parsed.extracted.paymentChannel || prevSt.paymentChannel || null
        });

        if (!isFinal) {
          if (!hasClearAmt && !hasClearVig && !hasClearMonths && !hasClearDto && !hasObj && !hasCh) return;
          if (fieldsHash === lastAppliedHash) return;
          lastAppliedHash = fieldsHash;
          applyVoiceFields(parsed, true);
          return;
        }

        var added = appendUniqueToBuffer(cleanSeg);
        if (!added) return;

        if (directIsExplicitQuotaChange) {
          recentFinalSegments = [cleanSeg];
        } else {
          recentFinalSegments.push(cleanSeg);
          if (recentFinalSegments.length > 4) recentFinalSegments = recentFinalSegments.slice(-4);
        }

        if (isNoiseSegment(cleanSeg, parsed)) return;

        var alreadyApplied = fieldsHash === lastAppliedHash && parsed.ambiguousFields.length === 0;
        if (alreadyApplied) return;

        lastAppliedHash = fieldsHash;
        // Evitar duplicar línea en buffer (ya se anexó arriba con appendUniqueToBuffer)
        enqueueTurn(chosenTxt, speechConf, 'voz', true, false, true);
      }

      function scheduleLiveInterimParse(interimTxt, conf) {
        if (liveParseTimer) clearTimeout(liveParseTimer);
        liveParseTimer = setTimeout(function () {
          liveParseTimer = null;
          processLiveSpeechChunk(interimTxt, conf, false);
        }, 280);
      }

      function commitPendingTurn(force) {
        if (pauseCommitTimer) { clearTimeout(pauseCommitTimer); pauseCommitTimer = null; }
        if (liveParseTimer) { clearTimeout(liveParseTimer); liveParseTimer = null; }
        var combined = [pendingFinalTxt, pendingInterimTxt].filter(function (s) { return s.trim().length > 0; }).join(' ').trim();
        var conf = lastSpeechConf;
        pendingFinalTxt = '';
        pendingInterimTxt = '';
        lastSpeechConf = null;
        elCallLiveCaption.classList.add('hidden');
        elCallLiveCaption.textContent = '';

        if (combined) {
          if (force) {
            lastAppliedHash = '';
            enqueueTurn(combined, conf, 'voz', false, true, false);
          } else {
            processLiveSpeechChunk(combined, conf, true);
          }
        } else if (force && elVoiceInput.value.trim()) {
          lastAppliedHash = '';
          enqueueTurn(elVoiceInput.value, null, 'manual', false, false, false);
          elVoiceInput.value = '';
        } else if (force) {
          elVoiceError.textContent = 'No hay voz en curso ni texto escrito para capturar.';
          elVoiceError.classList.remove('hidden');
        }
      }

      function schedulePauseCommit(delayMs) {
        if (pauseCommitTimer) clearTimeout(pauseCommitTimer);
        pauseCommitTimer = setTimeout(function () {
          pauseCommitTimer = null;
          var pending = [pendingFinalTxt, pendingInterimTxt].filter(function (s) { return s.trim().length > 0; }).join(' ').trim();
          var conf = lastSpeechConf;
          pendingFinalTxt = '';
          pendingInterimTxt = '';
          lastSpeechConf = null;
          elCallLiveCaption.classList.add('hidden');
          elCallLiveCaption.textContent = '';
          if (pending) processLiveSpeechChunk(pending, conf, true);
        }, delayMs || 1800);
      }

      function stopWatchdog() {
        if (watchdogTimer) { clearInterval(watchdogTimer); watchdogTimer = null; }
      }

      function stopRecognitionOnly(clearPendingTimer) {
        if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
        if (clearPendingTimer && pauseCommitTimer) { clearTimeout(pauseCommitTimer); pauseCommitTimer = null; }
        if (clearPendingTimer && liveParseTimer) { clearTimeout(liveParseTimer); liveParseTimer = null; }
        speechEngineRunning = false;
        if (voiceRecognition) {
          try {
            voiceRecognition.onstart = null;
            voiceRecognition.onend = null;
            voiceRecognition.onerror = null;
            voiceRecognition.onresult = null;
            voiceRecognition.stop();
          } catch (e) {}
          voiceRecognition = null;
        }
      }

      function scheduleSpeechReconnect(delayMs) {
        if (!callActive || callMuted || fatalSpeechErr || !SpeechRecCtor) return;
        speechEngineStatus = 'reconnecting';
        updateCallUi();
        if (reconnectTimer) return;
        reconnectTimer = setTimeout(function () {
          reconnectTimer = null;
          if (callActive && !callMuted && !fatalSpeechErr) {
            startContinuousSpeech();
          }
        }, delayMs || 300);
      }

      function startWatchdog() {
        stopWatchdog();
        watchdogTimer = setInterval(function () {
          if (!callActive || callMuted || fatalSpeechErr || !SpeechRecCtor) return;
          var now = Date.now();
          var stoppedNow = !speechEngineRunning || !voiceRecognition;
          var stalledNow = (now - lastEngineStoppedAt) >= 2500;
          var needsRotate =
            speechEngineRunning &&
            voiceRecognition &&
            lastEngineStartedAt > 0 &&
            (now - lastEngineStartedAt) >= LONG_CALL_ROTATE_MS &&
            !pendingInterimTxt;
          if ((stoppedNow && (!reconnectTimer || stalledNow)) || needsRotate) {
            speechEngineStatus = 'reconnecting';
            updateCallUi();
            startContinuousSpeech();
          }
        }, 2500);
      }

      function stopStreamAndMeter() {
        if (rafMeterId) { cancelAnimationFrame(rafMeterId); rafMeterId = null; }
        if (audioCtx) { try { audioCtx.close(); } catch (e) {} audioCtx = null; }
        if (mediaStream) {
          mediaStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
          mediaStream = null;
        }
        elCallRmsBar.style.width = '0%';
        elCallRmsPct.textContent = '0%';
      }

      function updateCallUi() {
        elBtnCallStart.classList.toggle('hidden', callActive);
        elBtnCallHangup.classList.toggle('hidden', !callActive);
        elBtnCallMute.classList.toggle('hidden', !callActive);
        if (elCallRmsWrap) elCallRmsWrap.classList.toggle('hidden', !callActive);
        if (!callActive) {
          elCallStatusLabel.textContent = 'En espera';
          elCallStatusLabel.style.color = '#64748b';
        } else if (callMuted) {
          elCallStatusLabel.textContent = 'Silenciado';
          elCallStatusLabel.style.color = '#b45309';
          elBtnCallMute.textContent = 'Activar mic';
          elBtnCallMute.style.background = '#fef3c7';
          elBtnCallMute.style.color = '#78350f';
          elBtnCallMute.style.borderColor = '#f59e0b';
        } else {
          if (speechEngineStatus === 'blocked') {
            elCallStatusLabel.textContent = 'Mic bloqueado';
            elCallStatusLabel.style.color = '#b91c1c';
          } else if (speechEngineStatus === 'reconnecting') {
            elCallStatusLabel.textContent = 'Reconectando...';
            elCallStatusLabel.style.color = '#b45309';
          } else {
            elCallStatusLabel.textContent = 'Escuchando';
            elCallStatusLabel.style.color = '#047857';
          }
          elBtnCallMute.textContent = 'Silenciar mic';
          elBtnCallMute.style.background = '#163a5f';
          elBtnCallMute.style.color = '#ffffff';
          elBtnCallMute.style.borderColor = '#163a5f';
        }
      }

      function startContinuousSpeech() {
        if (!SpeechRecCtor || !callActive || callMuted || fatalSpeechErr) return;
        stopRecognitionOnly(false);
        processedFinals = {};
        var isMobileVoice = /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        processedFinalKeys = [];
        try {
          var rec = new SpeechRecCtor();
          voiceRecognition = rec;
          rec.lang = 'es-CO';
          rec.continuous = !isMobileVoice;
          rec.interimResults = true;
          rec.maxAlternatives = 1;
          rec.onstart = function () {
            if (voiceRecognition !== rec) return;
            speechEngineRunning = true;
            lastEngineStartedAt = Date.now();
            speechEngineStatus = 'listening';
            updateCallUi();
            elVoiceError.classList.add('hidden');
          };
          rec.onresult = function (ev) {
            if (voiceRecognition !== rec) return;
            speechEngineRunning = true;
            speechEngineStatus = 'listening';
            updateCallUi();
            var sIdx = typeof ev.resultIndex === 'number' ? ev.resultIndex : 0;
            var intBatch = '';
            var sawInterim = false;
            var finalChunks = [];
            for (var i = sIdx; i < ev.results.length; i++) {
              var res = ev.results[i];
              var alt = res && res[0];
              var rawChunk = alt && alt.transcript ? alt.transcript.trim() : '';
              if (!rawChunk) continue;
              var chunkConf = (typeof alt.confidence === 'number' && alt.confidence > 0) ? alt.confidence : null;
              if (chunkConf !== null) lastSpeechConf = chunkConf;
              if (res.isFinal) {
                if (processedFinals[i]) continue;
                processedFinals[i] = true;
                processedFinalKeys.push(i);
                if (processedFinalKeys.length > 200) {
                  var oldK = processedFinalKeys.shift();
                  delete processedFinals[oldK];
                }
                finalChunks.push({ text: rawChunk, conf: chunkConf });
              } else {
                sawInterim = true;
                intBatch = [intBatch, rawChunk].filter(Boolean).join(' ').trim();
              }
            }
            if (finalChunks.length > 0) {
              if (pauseCommitTimer) { clearTimeout(pauseCommitTimer); pauseCommitTimer = null; }
              if (liveParseTimer) { clearTimeout(liveParseTimer); liveParseTimer = null; }
              var combinedFinal = finalChunks.map(function (c) { return c.text; }).join(' ').trim();
              var finalConf = finalChunks[finalChunks.length - 1].conf !== null ? finalChunks[finalChunks.length - 1].conf : lastSpeechConf;
              pendingFinalTxt = '';
              if (combinedFinal) processLiveSpeechChunk(combinedFinal, finalConf, true);
            }
            if (sawInterim) {
              pendingInterimTxt = intBatch;
              elCallLiveCaption.textContent = 'Escuchando: “' + intBatch + '”';
              elCallLiveCaption.classList.remove('hidden');
              scheduleLiveInterimParse(intBatch, lastSpeechConf);
              schedulePauseCommit(1800);
            } else {
              pendingInterimTxt = '';
              elCallLiveCaption.classList.add('hidden');
              elCallLiveCaption.textContent = '';
            }
          };
          rec.onerror = function (ev) {
            if (voiceRecognition !== rec) return;
            var code = (ev && ev.error) || 'desconocido';
            if (code === 'not-allowed' || code === 'service-not-allowed') {
              fatalSpeechErr = true;
              speechEngineRunning = false;
              speechEngineStatus = 'blocked';
              updateCallUi();
              elVoiceError.textContent = isMobileVoice
                ? 'El navegador bloqueó el micrófono (' + code + '). Toca el candado/ajustes del sitio, permite el micrófono (en iPhone activa Dictado) o usa el pegado rápido.'
                : 'El navegador bloqueó el micrófono (' + code + '). Haz clic en el ícono de permisos junto a la URL, permite el micrófono o usa el pegado rápido.';
              elVoiceError.classList.remove('hidden');
              stopRecognitionOnly(false);
              stopStreamAndMeter();
              return;
            }
            if (code === 'no-speech' || code === 'aborted') {
              speechEngineRunning = false;
              lastEngineStoppedAt = Date.now();
              return;
            }
            speechEngineRunning = false;
            lastEngineStoppedAt = Date.now();
            if (code === 'network') {
              elVoiceError.textContent = 'Error temporal de red en reconocimiento de voz; reconectando automáticamente...';
              elVoiceError.classList.remove('hidden');
            } else if (code === 'audio-capture') {
              stopStreamAndMeter();
              elVoiceError.textContent = 'Liberando el micrófono para escucha exclusiva; reconectando...';
              elVoiceError.classList.remove('hidden');
            }
            if (callActive && !callMuted && !fatalSpeechErr) {
              scheduleSpeechReconnect(350);
            }
          };
          rec.onend = function () {
            if (voiceRecognition !== rec) return;
            voiceRecognition = null;
            speechEngineRunning = false;
            lastEngineStoppedAt = Date.now();
            var trailing = [pendingFinalTxt, pendingInterimTxt].filter(function (s) { return s.trim().length > 0; }).join(' ').trim();
            if (trailing) {
              var conf = lastSpeechConf;
              pendingFinalTxt = '';
              pendingInterimTxt = '';
              lastSpeechConf = null;
              elCallLiveCaption.classList.add('hidden');
              elCallLiveCaption.textContent = '';
              if (pauseCommitTimer) { clearTimeout(pauseCommitTimer); pauseCommitTimer = null; }
              if (liveParseTimer) { clearTimeout(liveParseTimer); liveParseTimer = null; }
              processLiveSpeechChunk(trailing, conf, true);
            }
            if (callActive && !callMuted && !fatalSpeechErr) {
              scheduleSpeechReconnect(isMobileVoice ? 150 : 250);
            }
          };
          speechEngineStatus = 'reconnecting';
          updateCallUi();
          rec.start();
        } catch (err) {
          speechEngineRunning = false;
          voiceRecognition = null;
          if (callActive && !callMuted && !fatalSpeechErr) {
            scheduleSpeechReconnect(350);
          } else {
            speechEngineStatus = 'blocked';
            updateCallUi();
            elVoiceError.textContent = 'No se pudo iniciar la escucha continua es-CO. Usa el pegado rápido de transcripción.';
            elVoiceError.classList.remove('hidden');
          }
        }
      }

      function startDesktopMeterOptional() {
        var isMobile = /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        if (isMobile || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
        navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        }).catch(function () {
          return navigator.mediaDevices.getUserMedia({ audio: true });
        }).then(function (stream) {
          if (!callActive || fatalSpeechErr) {
            stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
            return;
          }
          mediaStream = stream;
          var AudioCtor = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtor) return;
          audioCtx = new AudioCtor();
          if (audioCtx.state === 'suspended' && audioCtx.resume) {
            audioCtx.resume().catch(function () {});
          }
          var src = audioCtx.createMediaStreamSource(stream);
          var analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          var buf = new Uint8Array(analyser.fftSize);
          function stepMeter() {
            if (!callActive) return;
            if (callMuted) {
              elCallRmsBar.style.width = '0%';
              elCallRmsPct.textContent = '0%';
            } else {
              analyser.getByteTimeDomainData(buf);
              var sum = 0;
              for (var i = 0; i < buf.length; i++) {
                var n = (buf[i] - 128) / 128;
                sum += n * n;
              }
              var pct = Math.min(100, Math.round(Math.sqrt(sum / buf.length) * 320));
              elCallRmsBar.style.width = Math.max(4, pct) + '%';
              elCallRmsBar.style.background = pct > 65 ? '#059669' : (pct > 20 ? '#163a5f' : '#94a3b8');
              elCallRmsPct.textContent = pct + '%';
            }
            rafMeterId = requestAnimationFrame(stepMeter);
          }
          rafMeterId = requestAnimationFrame(stepMeter);
        }).catch(function () {
          // Medidor visual opcional: no bloquear SpeechRecognition.
        });
      }

      elBtnCallStart.addEventListener('click', function () {
        elVoiceError.classList.add('hidden');
        fatalSpeechErr = false;
        callMuted = false;
        var isMobile = /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

        if (!window.isSecureContext && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
          elVoiceError.textContent = 'El micrófono continuo requiere HTTPS (contexto seguro). Abre la página desde https:// o usa el pegado rápido.';
          elVoiceError.classList.remove('hidden');
          return;
        }
        if (!SpeechRecCtor) {
          elVoiceError.textContent = isMobile
            ? 'Este navegador móvil no soporta escucha directa en español. Ábrela en Chrome (Android) o Safari (iPhone), o usa el pegado rápido.'
            : 'Este navegador no soporta escucha directa (Web Speech API). Ábrela en Chrome o Edge, o usa el pegado rápido.';
          elVoiceError.classList.remove('hidden');
          return;
        }

        elQuota.value = '';
        elDate.value = '';
        elMonths.value = '1';
        currentDiscount = 0;
        callPaymentChannel = null;
        callAnchor = {};
        recentFinalSegments = [];
        lastAppliedHash = '';
        lastBufferedFinalNorm = '';
        pendingFinalTxt = '';
        pendingInterimTxt = '';
        lastSpeechConf = null;
        processedFinals = {};
        processedFinalKeys = [];
        elCallLiveCaption.classList.add('hidden');
        elCallLiveCaption.textContent = '';

        callActive = true;
        speechEngineStatus = 'reconnecting';
        updateCallUi();

        startContinuousSpeech();
        startWatchdog();
        startDesktopMeterOptional();
      });

      elBtnCallHangup.addEventListener('click', function () {
        callActive = false;
        callMuted = false;
        fatalSpeechErr = false;
        speechEngineStatus = 'idle';
        stopWatchdog();
        stopRecognitionOnly(true);
        stopStreamAndMeter();
        clearAll();
        updateCallUi();
      });

      if (elBtnCallReset) {
        elBtnCallReset.addEventListener('click', clearAll);
      }
      if (elBtnCallCopyTipi) {
        elBtnCallCopyTipi.addEventListener('click', function () {
          copyText(lastTotalText, elBtnCallCopyTipi, 'Copiada', 'Copiar tipificación');
        });
      }
      if (elBtnCallCopyWa) {
        elBtnCallCopyWa.addEventListener('click', function () {
          copyText(lastOfferMessage, elBtnCallCopyWa, 'WA copiado', 'Copiar WhatsApp');
        });
      }
      if (elBtnCallTestPhrases && elCallTestPhrasesBox) {
        elBtnCallTestPhrases.addEventListener('click', function () {
          var hiddenNow = elCallTestPhrasesBox.classList.contains('hidden');
          elCallTestPhrasesBox.classList.toggle('hidden', !hiddenNow);
          elBtnCallTestPhrases.textContent = hiddenNow ? 'Ocultar pruebas' : 'Probar frases';
        });
      }
      var quickBtns = document.querySelectorAll('.btn-quick-test');
      if (quickBtns && quickBtns.length) {
        for (var qi = 0; qi < quickBtns.length; qi++) {
          (function (btn) {
            btn.addEventListener('click', function () {
              var ph = btn.getAttribute('data-phrase') || '';
              if (ph) enqueueTurn(ph, 0.95, 'manual', false, false, false);
            });
          })(quickBtns[qi]);
        }
      }

      if (window.addEventListener) {
        window.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && incModalOpen) { incModalOpen = false; render(); return; }
          if (!e.altKey || e.ctrlKey || e.metaKey) return;
          var tgt = e.target;
          if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.tagName === 'SELECT' || tgt.isContentEditable)) return;
          var k = String(e.key || '').toLowerCase();
          if (k === 'n') {
            e.preventDefault();
            clearAll();
          } else if (k === 'c') {
            e.preventDefault();
            if (lastTotalText && elBtnCallCopyTipi) {
              copyText(lastTotalText, elBtnCallCopyTipi, 'Copiada', 'Copiar tipificación');
            }
          } else if (k === 'm') {
            e.preventDefault();
            var candTurn = null;
            for (var ti = 0; ti < callTurns.length; ti++) {
              var tItem = callTurns[ti];
              var tm = tItem.parsed && tItem.parsed.inferenceMeta;
              if (tItem.status !== 'ignored' && tm && !tm.isSuspectedBalanceOnly && tm.rawAmountCandidate !== null && tm.rawAmountCandidate !== undefined && tm.rawAmountCandidate >= 1 && tm.rawAmountCandidate < 1000) {
                candTurn = tItem;
                break;
              }
            }
            if (candTurn) {
              var nextM = candTurn.parsed.inferenceMeta.amountScaleMode === 'thousand' ? 'literal' : 'thousand';
              adjustTurnAmountScale(candTurn, nextM);
            }
          }
        });
      }

      elBtnCallMute.addEventListener('click', function () {
        if (!callActive) return;
        callMuted = !callMuted;
        if (mediaStream) {
          mediaStream.getAudioTracks().forEach(function (t) { t.enabled = !callMuted; });
        }
        if (callMuted) {
          commitPendingTurn(false);
          stopWatchdog();
          stopRecognitionOnly(true);
          speechEngineStatus = 'muted';
          elCallRmsBar.style.width = '0%';
          elCallRmsPct.textContent = '0%';
          updateCallUi();
        } else {
          fatalSpeechErr = false;
          speechEngineStatus = 'reconnecting';
          updateCallUi();
          startContinuousSpeech();
          startWatchdog();
        }
      });

      elBtnVoiceAnalyze.addEventListener('click', function () { commitPendingTurn(true); });
      elVoiceInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); commitPendingTurn(true); }
      });
      elBtnCallCopyBuffer.addEventListener('click', function () {
        var fullBuf = callArchivedBuffer.concat(callTranscriptBuffer);
        copyText(fullBuf.join('\\n'), elBtnCallCopyBuffer, 'Buffer copiado', 'Copiar buffer');
      });
      elBtnCallClearBuffer.addEventListener('click', function () {
        callTranscriptBuffer = [];
        callArchivedBuffer = [];
        droppedArchiveCount = 0;
        renderCallBuffer();
      });
      elBtnCallClearTurns.addEventListener('click', function () {
        callTurns = [];
        renderCallTurns();
      });
      elVoiceAudioFile.addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        if (voiceAudioUrl) URL.revokeObjectURL(voiceAudioUrl);
        voiceAudioUrl = URL.createObjectURL(file);
        elVoiceAudioName.textContent = 'Audio cargado: ' + file.name;
        elVoiceAudioPlayer.src = voiceAudioUrl;
        elVoiceAudioWrap.classList.remove('hidden');
      });

      if (window.addEventListener) {
        window.addEventListener('message', function (ev) {
          var data = ev && ev.data;
          if (!data || typeof data !== 'object' || Array.isArray(data)) return;
          if (!('contractNumber' in data) && !('clientName' in data)) return;
          var changed = false;
          var safeContract = sanitizeContractNumber(data.contractNumber);
          if (safeContract !== null && elOfferContract) {
            elOfferContract.value = safeContract;
            if (elSimContract) elSimContract.value = safeContract;
            changed = true;
          }
          var safeName = sanitizeClientName(data.clientName);
          if (safeName !== null && elOfferClientName) {
            elOfferClientName.value = safeName;
            if (elSimClientName) elSimClientName.value = safeName;
            changed = true;
          }
          if (changed) render();
        });
      }

      var SHEETS_URL_KEY = 'jardines_renacer_portable_sheets_url_v1';
      var SHEETS_HIST_KEY = 'jardines_renacer_portable_sheets_hist_v1';
      var sheetsStatusTimer = null;

      function getSavedSheetsUrl() {
        try {
          var v = localStorage.getItem(SHEETS_URL_KEY);
          if (v && v.trim()) return v.trim();
        } catch (e) {}
        if (INITIAL_SHEETS_CFG && INITIAL_SHEETS_CFG.spreadsheetId) {
          return 'https://docs.google.com/spreadsheets/d/' + INITIAL_SHEETS_CFG.spreadsheetId + '/edit';
        }
        return '';
      }

      function saveSheetsUrl(url) {
        try {
          if (url && url.trim()) localStorage.setItem(SHEETS_URL_KEY, url.trim());
          else localStorage.removeItem(SHEETS_URL_KEY);
        } catch (e) {}
      }

      function loadSheetsHistory() {
        try {
          var raw = localStorage.getItem(SHEETS_HIST_KEY);
          var parsed = raw ? JSON.parse(raw) : [];
          return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
          return [];
        }
      }

      function saveSheetsHistory(list) {
        try { localStorage.setItem(SHEETS_HIST_KEY, JSON.stringify(list)); } catch (e) {}
      }

      function showSheetsStatus(msg) {
        if (!elSheetsStatusMsg) return;
        elSheetsStatusMsg.textContent = msg;
        elSheetsStatusMsg.classList.remove('hidden');
        if (sheetsStatusTimer) clearTimeout(sheetsStatusTimer);
        sheetsStatusTimer = setTimeout(function () {
          elSheetsStatusMsg.classList.add('hidden');
          sheetsStatusTimer = null;
        }, 4200);
      }

      function updateSheetsUrlLink() {
        if (!elSheetsUrlInput || !elBtnOpenSheetsUrl) return;
        var val = (elSheetsUrlInput.value || '').trim();
        saveSheetsUrl(val);
        if (/^https:\\/\\//i.test(val)) {
          elBtnOpenSheetsUrl.href = val;
          elBtnOpenSheetsUrl.classList.remove('hidden');
        } else {
          elBtnOpenSheetsUrl.href = '#';
          elBtnOpenSheetsUrl.classList.add('hidden');
        }
      }

      function getCurrentDraftRowValues() {
        return [
          (elShColA.value || '').trim(),
          (elShColB.value || '').trim(),
          (elShColC.value || '').trim(),
          (elShColD.value || '').trim(),
          elShColE.value || 'Vía Telefónica',
          elShColF.value || 'Pendiente Comprobante',
          (elShColG.value || '').trim(),
          '',
          (elShColI.value || '').trim()
        ];
      }

      function sanitizeTsvCell(v) {
        return String(v || '').replace(/[\\t\\r\\n]+/g, ' ').trim();
      }

      function escapeCsvCell(v) {
        var s = String(v || '');
        if (/[",\\r\\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
        return s;
      }

      function renderSheetsHistory() {
        var hist = loadSheetsHistory();
        if (elSheetsHistoryTitle) {
          elSheetsHistoryTitle.textContent = 'Historial guardado en este equipo (' + hist.length + ')';
        }
        var empty = hist.length === 0;
        if (elBtnSheetsCopyAll) elBtnSheetsCopyAll.disabled = empty;
        if (elBtnSheetsDownloadCsv) elBtnSheetsDownloadCsv.disabled = empty;
        if (elBtnSheetsClearHistory) elBtnSheetsClearHistory.disabled = empty;
        if (!elSheetsHistoryList) return;
        elSheetsHistoryList.innerHTML = '';
        if (empty) {
          elSheetsHistoryList.textContent = 'Aún no has aceptado registros en esta sesión.';
          return;
        }
        hist.slice().reverse().forEach(function (row) {
          var div = document.createElement('div');
          div.style.cssText = 'padding:6px 4px;border-bottom:1px solid #e2e8f0;line-height:1.4;';
          var head = document.createElement('div');
          head.style.cssText = 'font-weight:700;color:#0f2942;';
          head.textContent = (row[0] || '') + ' · ' + (row[1] || 'Sin contrato') + ' · ' + (row[2] || 'Sin nombre') + ' (' + (row[4] || '') + ')';
          var body = document.createElement('div');
          body.className = 'mono';
          body.style.cssText = 'color:#334155;font-size:10px;word-break:break-word;';
          body.textContent = row[8] || '';
          div.appendChild(head);
          div.appendChild(body);
          elSheetsHistoryList.appendChild(div);
        });
      }

      function formatShortTodaySheet() {
        var dd = String(today.getDate()).padStart(2, '0');
        var mm = String(today.getMonth() + 1).padStart(2, '0');
        var yy = String(today.getFullYear()).slice(-2);
        return dd + '/' + mm + '/' + yy;
      }

      function openSheetsModal(kind, obsText) {
        if (!elSheetsModal) return;
        if (elSheetsUrlInput && !elSheetsUrlInput.value) {
          elSheetsUrlInput.value = getSavedSheetsUrl();
        }
        updateSheetsUrlLink();
        renderSheetsHistory();

        if (obsText && obsText.trim()) {
          var dl = '';
          if (kind === 'agreement') {
            var totalM = parseInt(elMonths.value, 10) || 1;
            var useDl = activeTab === 'offer' || ((totalM === 3 || totalM === 6 || totalM === 12) && deadlineWasEdited);
            var pfx = useDl ? formatTipiDeadlineDate(elOfferDeadline.value || '', today) : null;
            if (pfx && /^\\d{2}-\\d{2}-\\d{2}$/.test(pfx)) {
              var parts = pfx.split('-');
              dl = parts[0] + '/' + parts[1] + '/' + parts[2];
            }
          }
          elShColA.value = formatShortTodaySheet();
          elShColB.value = (elOfferContract.value || (elSimContract && elSimContract.value) || '').trim();
          elShColC.value = (elOfferClientName.value || (elSimClientName && elSimClientName.value) || '').trim();
          elShColD.value = (elOfferPhone.value || (elSimPhone && elSimPhone.value) || '').trim();
          elShColE.value = isWhatsApp ? 'WhatsApp' : 'Vía Telefónica';
          elShColF.value = 'Pendiente Comprobante';
          syncStatusSelectColor();
          elShColG.value = dl;
          elShColI.value = obsText.trim();
          elSheetsDraftSection.classList.remove('hidden');
        } else {
          elSheetsDraftSection.classList.add('hidden');
        }
        elSheetsModal.classList.remove('hidden');
      }

      function copyTextSilent(str, okMsg) {
        function done() { showSheetsStatus(okMsg); }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(str).then(done).catch(fallback);
        } else {
          fallback();
        }
        function fallback() {
          var ta = document.createElement('textarea');
          ta.value = str;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); done(); } catch (e) {}
          document.body.removeChild(ta);
        }
      }

      if (elBtnHeaderSheets) elBtnHeaderSheets.addEventListener('click', function () { openSheetsModal('history', ''); });
      if (elBtnSimOpenSheets) elBtnSimOpenSheets.addEventListener('click', function () { openSheetsModal('agreement', lastTotalText); });
      if (elBtnOfferOpenSheets) elBtnOfferOpenSheets.addEventListener('click', function () { openSheetsModal('agreement', lastTotalText); });
      if (elBtnCloseSheets) elBtnCloseSheets.addEventListener('click', function () { elSheetsModal.classList.add('hidden'); });
      if (elSheetsModal) {
        elSheetsModal.addEventListener('click', function (e) {
          if (e.target === elSheetsModal) elSheetsModal.classList.add('hidden');
        });
      }
      if (elSheetsUrlInput) elSheetsUrlInput.addEventListener('input', updateSheetsUrlLink);

      if (elBtnSheetsSaveHistory) {
        elBtnSheetsSaveHistory.addEventListener('click', function () {
          var row = getCurrentDraftRowValues();
          if (!row[8]) return;
          var hist = loadSheetsHistory();
          hist.push(row);
          saveSheetsHistory(hist);
          renderSheetsHistory();
          showSheetsStatus('Registro guardado en el historial local (fila ' + hist.length + ').');
        });
      }

      if (elBtnSheetsCopyRow) {
        elBtnSheetsCopyRow.addEventListener('click', function () {
          var row = getCurrentDraftRowValues();
          if (!row[8]) return;
          var tsv = row.map(sanitizeTsvCell).join('\\t');
          copyTextSilent(tsv, 'Fila copiada (A–I con H vacía). Pégala en la celda A de tu hoja de Google Sheets.');
        });
      }

      if (elBtnSheetsCopyAll) {
        elBtnSheetsCopyAll.addEventListener('click', function () {
          var hist = loadSheetsHistory();
          if (!hist.length) return;
          var tsv = hist.map(function (r) { return r.map(sanitizeTsvCell).join('\\t'); }).join('\\n');
          copyTextSilent(tsv, hist.length + ' filas copiadas. Pégalas en la celda A de la siguiente fila libre.');
        });
      }

      if (elBtnSheetsDownloadCsv) {
        elBtnSheetsDownloadCsv.addEventListener('click', function () {
          var hist = loadSheetsHistory();
          if (!hist.length) return;
          var header = ['Fecha gestión', 'Contrato', 'Nombre Cliente', 'Teléfono / WhatsApp', 'Canal gestión', 'Estado del Acuerdo', 'Fecha Límite Pago', 'Link Comprobante (vacío)', 'Observaciones'];
          var lines = [header.map(escapeCsvCell).join(',')];
          hist.forEach(function (r) { lines.push(r.map(escapeCsvCell).join(',')); });
          var blob = new Blob(['\\uFEFF' + lines.join('\\r\\n')], { type: 'text/csv;charset=utf-8' });
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = 'acuerdos-jardines-' + formatShortTodaySheet().replace(/\\//g, '-') + '.csv';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
          showSheetsStatus('Archivo CSV descargado con ' + hist.length + ' registro(s).');
        });
      }

      if (elBtnSheetsClearHistory) {
        elBtnSheetsClearHistory.addEventListener('click', function () {
          saveSheetsHistory([]);
          renderSheetsHistory();
          showSheetsStatus('Historial local vaciado.');
        });
      }

      var SHEETS_WEBHOOK_KEY = 'jardines_renacer_portable_sheets_webhook_v1';
      var elBtnOpenOnlineApp = document.getElementById('btn-open-online-app');
      var elSheetsWebhookInput = document.getElementById('sheets-webhook-input');
      var elBtnCopyAppsScript = document.getElementById('btn-copy-apps-script');
      var elBtnSheetsSendWebhook = document.getElementById('btn-sheets-send-webhook');

      var APPS_SCRIPT_CODE = [
        'function doPost(e) {',
        '  var data = JSON.parse(e.postData.contents);',
        '  var ss = SpreadsheetApp.getActiveSpreadsheet();',
        '  var sh = (data.sheetName && ss.getSheetByName(data.sheetName)) || ss.getSheets()[0];',
        "  var vals = sh.getRange('A:I').getValues();",
        '  var last = 0;',
        '  var tplRow = 0;',
        "  var targetStatus = String(data.f || '').trim().toLowerCase();",
        '  for (var i = 0; i < vals.length; i++) {',
        '    for (var c = 0; c < vals[i].length; c++) {',
        "      if (String(vals[i][c] || '').trim() !== '') { last = i + 1; break; }",
        '    }',
        "    if (i >= 1 && targetStatus && String(vals[i][5] || '').trim().toLowerCase() === targetStatus) {",
        '      tplRow = i + 1;',
        '    }',
        '  }',
        '  var row = last + 1;',
        "  sh.getRange(row, 1, 1, 7).setValues([[data.a||'', data.b||'', data.c||'', data.d||'', data.e||'', data.f||'', data.g||'']]);",
        "  sh.getRange(row, 9).setValue(data.i||'');",
        '  if (tplRow > 0) {',
        '    sh.getRange(tplRow, 1, 1, 9).copyFormatToRange(sh, 1, 9, row, row);',
        '    var dv = sh.getRange(tplRow, 6).getDataValidation();',
        '    if (dv) sh.getRange(row, 6).setDataValidation(dv);',
        '  } else {',
        '    var stCell = sh.getRange(row, 6);',
        "    if (targetStatus.indexOf('pago realizado') >= 0) stCell.setBackground('#d1fae5').setFontColor('#065f46').setFontWeight('bold');",
        "    else if (targetStatus.indexOf('pendiente') >= 0) stCell.setBackground('#fef3c7').setFontColor('#92400e').setFontWeight('bold');",
        "    else if (targetStatus.indexOf('acepta') >= 0) stCell.setBackground('#dbeafe').setFontColor('#1e40af').setFontWeight('bold');",
        '  }',
        '  return ContentService.createTextOutput(JSON.stringify({ ok: true, row: row })).setMimeType(ContentService.MimeType.JSON);',
        '}'
      ].join('\\n');

      function syncStatusSelectColor() {
        if (!elShColF) return;
        var st = String(elShColF.value || '').toLowerCase();
        if (st.indexOf('pago realizado') >= 0) {
          elShColF.style.background = '#d1fae5';
          elShColF.style.borderColor = '#34d399';
          elShColF.style.color = '#065f46';
        } else if (st.indexOf('pendiente') >= 0) {
          elShColF.style.background = '#fef3c7';
          elShColF.style.borderColor = '#fbbf24';
          elShColF.style.color = '#92400e';
        } else {
          elShColF.style.background = '#dbeafe';
          elShColF.style.borderColor = '#60a5fa';
          elShColF.style.color = '#1e40af';
        }
      }
      if (elShColF) {
        elShColF.addEventListener('change', syncStatusSelectColor);
        syncStatusSelectColor();
      }

      function getSavedWebhookUrl() {
        try {
          var w = localStorage.getItem(SHEETS_WEBHOOK_KEY);
          return w ? w.trim() : '';
        } catch (e) { return ''; }
      }

      function saveWebhookUrl(url) {
        try {
          if (url && url.trim()) localStorage.setItem(SHEETS_WEBHOOK_KEY, url.trim());
          else localStorage.removeItem(SHEETS_WEBHOOK_KEY);
        } catch (e) {}
      }

      function isValidWebhookUrl(url) {
        return /^https:\\/\\/script\\.google\\.com\\/macros\\/s\\/.+\\/exec(\\?.*)?$/i.test((url || '').trim());
      }

      function syncWebhookUi() {
        if (!elSheetsWebhookInput) return;
        var val = (elSheetsWebhookInput.value || '').trim();
        saveWebhookUrl(val);
        if (elBtnSheetsSendWebhook) {
          elBtnSheetsSendWebhook.classList.toggle('hidden', !isValidWebhookUrl(val));
        }
      }

      if (elBtnOpenOnlineApp && INITIAL_SHEETS_CFG && /^https:\\/\\//i.test(INITIAL_SHEETS_CFG.appOnlineUrl || '')) {
        elBtnOpenOnlineApp.href = INITIAL_SHEETS_CFG.appOnlineUrl;
        elBtnOpenOnlineApp.classList.remove('hidden');
      }
      if (elSheetsWebhookInput) {
        elSheetsWebhookInput.value = getSavedWebhookUrl();
        elSheetsWebhookInput.addEventListener('input', syncWebhookUi);
      }
      syncWebhookUi();

      if (elBtnCopyAppsScript) {
        elBtnCopyAppsScript.addEventListener('click', function () {
          copyTextSilent(APPS_SCRIPT_CODE, 'Código Apps Script copiado. Pégalo en Extensiones → Apps Script de tu Google Sheet.');
        });
      }

      if (elBtnSheetsSendWebhook) {
        elBtnSheetsSendWebhook.addEventListener('click', function () {
          var webhookUrl = (elSheetsWebhookInput ? elSheetsWebhookInput.value : '').trim();
          if (!isValidWebhookUrl(webhookUrl)) {
            showSheetsStatus('Pega primero una URL válida de Apps Script (/exec).');
            return;
          }
          var row = getCurrentDraftRowValues();
          if (!row[8]) return;
          elBtnSheetsSendWebhook.disabled = true;
          elBtnSheetsSendWebhook.textContent = 'Enviando...';
          var payload = {
            sheetName: (INITIAL_SHEETS_CFG && INITIAL_SHEETS_CFG.sheetName) || '',
            a: row[0], b: row[1], c: row[2], d: row[3],
            e: row[4], f: row[5], g: row[6], i: row[8]
          };
          fetch(webhookUrl, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
          }).then(function () {
            var hist = loadSheetsHistory();
            hist.push(row);
            saveSheetsHistory(hist);
            renderSheetsHistory();
            showSheetsStatus('Enviado a tu Google Sheet (columnas A–G e I; H y J–O intactas). Abre tu hoja para confirmar.');
          }).catch(function () {
            showSheetsStatus('No se pudo conectar con la URL de Apps Script. Revisa tu conexión o usa Copiar fila (A–I).');
          }).finally(function () {
            elBtnSheetsSendWebhook.disabled = false;
            elBtnSheetsSendWebhook.textContent = 'Enviar directo a Google Sheets';
          });
        });
      }

      renderNoAgreementPanels();
      render();
    })();
  </script>
</body>
</html>`;
}
