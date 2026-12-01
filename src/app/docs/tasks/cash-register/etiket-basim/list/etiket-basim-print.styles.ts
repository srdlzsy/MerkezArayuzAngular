export type EtiketBasimPrintMode = 'driver' | 'fixed-60x40' | 'rotate-ccw';

const PRINT_MODE_STORAGE_KEY = 'furpa.etiket-basim.print-mode';

export function readEtiketBasimPrintMode(): EtiketBasimPrintMode {
  try {
    const saved = window.localStorage.getItem(PRINT_MODE_STORAGE_KEY);
    if (saved === 'driver' || saved === 'fixed-60x40' || saved === 'rotate-ccw') {
      return saved;
    }
  } catch {
    // Ignore storage access errors.
  }
  return 'driver';
}

export function saveEtiketBasimPrintMode(mode: EtiketBasimPrintMode): void {
  try {
    window.localStorage.setItem(PRINT_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

const SHARED_HIDE_RULES = `
    body.etiket-basim-printing > :not(.etiket-basim-print-root) {
      display: none !important;
    }

    .app-sidebar,
    .topbar,
    .topbar-mobile,
    .sidebar-backdrop,
    .etiket-basim-screen {
      display: none !important;
    }

    .content-wrapper {
      padding: 0 !important;
      margin: 0 !important;
    }

    .etiket-basim-print-root * {
      visibility: visible !important;
    }
`;

export const ETIKET_BASIM_PRINT_STYLES = `
  @page {
    size: 60mm 40mm;
    margin: 0;
  }

  @media print {
    html,
    body {
      width: 60mm !important;
      min-width: 60mm !important;
      max-width: 60mm !important;
      height: auto !important;
      margin: 0 !important;
      padding: 0 !important;
      background: #fff !important;
      overflow: visible !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
${SHARED_HIDE_RULES}
    .etiket-basim-print-root {
      position: static !important;
      inset: auto !important;
      width: 60mm !important;
      min-width: 60mm !important;
      max-width: 60mm !important;
      margin: 0 !important;
      padding: 0 !important;
      display: block !important;
      visibility: visible !important;
      pointer-events: auto !important;
      background: #fff !important;
    }

    .print-label {
      width: 60mm !important;
      height: 40mm !important;
      margin: 0 !important;
      padding: 0 !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      overflow: hidden !important;
      box-sizing: border-box !important;
      break-inside: avoid !important;
      page-break-inside: avoid !important;
      break-after: page !important;
      page-break-after: always !important;
    }

    .print-label:last-child {
      break-after: auto !important;
      page-break-after: auto !important;
    }

    .print-label-content {
      width: 57.9mm !important;
      height: 38.9mm !important;
      box-sizing: border-box !important;
      margin: 0 !important;
      border: 0 !important;
      transform: none !important;
      transform-origin: initial !important;
      writing-mode: horizontal-tb !important;
    }
  }
`;

export function buildEtiketBasimPrintStyles(mode: EtiketBasimPrintMode): string {
  if (mode === 'fixed-60x40') {
    return ETIKET_BASIM_PRINT_STYLES;
  }

  if (mode === 'rotate-ccw') {
    return `
  @page {
    size: 40mm 60mm;
    margin: 0;
  }

  @media print {
    html,
    body {
      width: 40mm !important;
      min-width: 40mm !important;
      max-width: 40mm !important;
      height: auto !important;
      margin: 0 !important;
      padding: 0 !important;
      background: #fff !important;
      overflow: visible !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
${SHARED_HIDE_RULES}
    .etiket-basim-print-root {
      position: static !important;
      inset: auto !important;
      width: 40mm !important;
      min-width: 40mm !important;
      max-width: 40mm !important;
      margin: 0 !important;
      padding: 0 !important;
      display: block !important;
      visibility: visible !important;
      pointer-events: auto !important;
      background: #fff !important;
    }

    .print-label {
      position: relative !important;
      width: 40mm !important;
      height: 60mm !important;
      margin: 0 !important;
      padding: 0 !important;
      display: block !important;
      overflow: hidden !important;
      box-sizing: border-box !important;
      break-inside: avoid !important;
      page-break-inside: avoid !important;
      break-after: page !important;
      page-break-after: always !important;
    }

    .print-label:last-child {
      break-after: auto !important;
      page-break-after: auto !important;
    }

    .print-label-content {
      position: absolute !important;
      top: 50% !important;
      left: 50% !important;
      width: 57.9mm !important;
      height: 38.9mm !important;
      box-sizing: border-box !important;
      margin: 0 !important;
      border: 0 !important;
      transform: translate(-50%, -50%) rotate(-90deg) !important;
      transform-origin: center center !important;
      writing-mode: horizontal-tb !important;
    }
  }
`;
  }

  return `
  @page {
    size: auto;
    margin: 0;
  }

  @media print {
    html,
    body {
      width: 60mm !important;
      min-width: 60mm !important;
      max-width: 60mm !important;
      height: auto !important;
      margin: 0 !important;
      padding: 0 !important;
      background: #fff !important;
      overflow: visible !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
${SHARED_HIDE_RULES}
    .etiket-basim-print-root {
      position: static !important;
      inset: auto !important;
      width: 60mm !important;
      min-width: 60mm !important;
      max-width: 60mm !important;
      margin: 0 !important;
      padding: 0 !important;
      display: block !important;
      visibility: visible !important;
      pointer-events: auto !important;
      background: #fff !important;
    }

    .print-label {
      width: 60mm !important;
      height: 40mm !important;
      margin: 0 !important;
      padding: 0 !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      overflow: hidden !important;
      box-sizing: border-box !important;
      break-inside: avoid !important;
      page-break-inside: avoid !important;
      break-after: page !important;
      page-break-after: always !important;
    }

    .print-label:last-child {
      break-after: auto !important;
      page-break-after: auto !important;
    }

    .print-label-content {
      width: 57.9mm !important;
      height: 38.9mm !important;
      box-sizing: border-box !important;
      margin: 0 !important;
      border: 0 !important;
      transform: none !important;
      transform-origin: initial !important;
      writing-mode: horizontal-tb !important;
    }
  }
`;
}
