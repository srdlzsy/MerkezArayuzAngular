import DOMPurify from 'dompurify';

export function buildIsolatedDocumentHtml(html: string): string {
  if (!DOMPurify.isSupported || !html.trim() || html.length > 10_000_000) {
    throw new Error('Belgenin alternatif gorunumu bos veya cok buyuk.');
  }
  const clean = DOMPurify.sanitize(html, {
    WHOLE_DOCUMENT: true,
    FORBID_TAGS: ['script', 'iframe', 'frame', 'frameset', 'object', 'embed', 'form', 'input',
      'button', 'textarea', 'select', 'meta', 'base', 'link', 'audio', 'video', 'source'],
    FORBID_ATTR: ['href', 'xlink:href', 'action', 'formaction', 'srcset', 'ping', 'target'],
    SANITIZE_NAMED_PROPS: true
  });
  const policy = "default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; " +
    "font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'";
  // The CSP precedes the sanitized document; sandboxing is independently applied to the frame.
  return '<!doctype html><html><head><meta charset="utf-8">' +
    '<meta http-equiv="Content-Security-Policy" content="' + policy + '">' +
    '<style>html{background:white;color:black}body{margin:16px}img{max-width:100%}' +
    '@media print{body{margin:0}}</style></head><body>' + clean + '</body></html>';
}
