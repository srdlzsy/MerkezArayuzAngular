import { renderBarcodeSvg } from './etiket-barcode.util';

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvg(): SVGSVGElement {
  return document.createElementNS(SVG_NS, 'svg');
}

describe('renderBarcodeSvg', () => {
  it('renders a valid EAN13 barcode as SVG', () => {
    const svg = createSvg();

    renderBarcodeSvg(svg, '4006381333931');

    expect(svg.querySelectorAll('rect').length).toBeGreaterThan(0);
    expect(svg.textContent).toContain('4006381333931');
    expect(svg.getAttribute('data-barcode-error')).toBeNull();
  });

  it('lets JsBarcode complete the EAN13 checksum for 12 digit values', () => {
    const svg = createSvg();

    renderBarcodeSvg(svg, '400638133393');

    expect(svg.querySelectorAll('rect').length).toBeGreaterThan(0);
    expect(svg.textContent).toContain('4006381333931');
    expect(svg.getAttribute('data-barcode-error')).toBeNull();
  });

  it('renders non-EAN values as valid CODE128 SVG', () => {
    const svg = createSvg();

    renderBarcodeSvg(svg, 'ABC-123');

    expect(svg.querySelectorAll('rect').length).toBeGreaterThan(0);
    expect(svg.textContent).toContain('ABC-123');
    expect(svg.getAttribute('data-barcode-error')).toBeNull();
  });

  it('renders seven digit short barcodes exactly as CODE128', () => {
    const svg = createSvg();

    renderBarcodeSvg(svg, '2700226');

    expect(svg.querySelectorAll('rect').length).toBeGreaterThan(0);
    expect(svg.querySelector('text')?.textContent).toBe('2700226');
    expect(svg.getAttribute('data-barcode-error')).toBeNull();
  });

  it('does not render a fake barcode for an invalid EAN checksum', () => {
    const svg = createSvg();

    renderBarcodeSvg(svg, '4006381333932');

    expect(svg.querySelector('rect')).toBeNull();
    expect(svg.getAttribute('data-barcode-error')).toBe('EAN13:4006381333932');
  });

  it('reserves bottom viewBox clearance below EAN13 text baselines so digits are never clipped', () => {
    const svg = createSvg();

    renderBarcodeSvg(svg, '8690530071513', {
      barWidth: 1.1,
      barHeight: 24,
      fontSize: 10,
      marginX: 0,
      marginTop: 0,
      textMargin: 1
    });

    const viewBoxParts = (svg.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
    const viewBoxHeight = viewBoxParts[3];
    const textYs = Array.from(svg.querySelectorAll('text'))
      .filter((node) => (node.textContent ?? '').trim().length > 0)
      .map((node) => Number(node.getAttribute('y')));

    expect(textYs.length).toBeGreaterThan(0);
    expect(viewBoxHeight - Math.max(...textYs)).toBeGreaterThanOrEqual(3);
  });
});
