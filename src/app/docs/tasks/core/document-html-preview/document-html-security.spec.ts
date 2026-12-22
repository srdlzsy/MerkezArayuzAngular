import { buildIsolatedDocumentHtml } from './document-html-security';

describe('isolated document HTML', () => {
  it('keeps document tables, embedded images and styling but removes executable markup', () => {
    const result = buildIsolatedDocumentHtml('<html><head><style>td{color:red}</style></head><body>' +
      '<table><tr><td>FRM2026</td></tr></table><img src="data:image/png;base64,AA==">' +
      '<script>parent.alert(1)</script><img onerror="alert(1)" src="x">' +
      '<iframe srcdoc="<script>alert(1)</script>"></iframe><object data="x"></object>' +
      '<form action="https://evil.test"><input name="token"></form>' +
      '<a href="javascript:alert(1)">link</a><meta http-equiv="refresh" content="0;url=https://evil.test">' +
      '<base href="https://evil.test"></body></html>');
    const doc = new DOMParser().parseFromString(result, 'text/html');
    expect(doc.querySelector('td')?.textContent).toBe('FRM2026');
    expect(doc.querySelector('img')?.getAttribute('src')).toContain('data:image/png');
    expect(result).toContain('td{color:red}');
    expect(doc.querySelector('script,iframe,object,form,input,base,[onerror],[href]')).toBeNull();
    const metas = doc.querySelectorAll('meta[http-equiv]');
    expect(metas.length).toBe(1);
    expect(metas[0].getAttribute('content')).toContain("default-src 'none'");
    expect(metas[0].getAttribute('content')).toContain("script-src 'none'");
    expect(metas[0].getAttribute('content')).toContain('img-src data:');
  });

  it('rejects empty or oversized documents', () => {
    expect(() => buildIsolatedDocumentHtml(' ')).toThrow();
    expect(() => buildIsolatedDocumentHtml('x'.repeat(10_000_001))).toThrow();
  });
});
