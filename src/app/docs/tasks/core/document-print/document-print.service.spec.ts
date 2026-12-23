import { TestBed } from '@angular/core/testing';

import { DocumentPrintRequest, DocumentPrintService } from './document-print.service';

describe('DocumentPrintService', () => {
  let service: DocumentPrintService;

  const request: DocumentPrintRequest = {
    title: 'Firma <Evrak>',
    sections: [
      {
        fields: [{ label: 'Belge', value: 'A&B' }]
      }
    ],
    lineTitle: 'Kalemler',
    columns: [{ label: 'Urun' }],
    rows: [['<script>alert(1)</script>']],
    generatedAt: new Date(2026, 8, 10, 12, 0, 0)
  };

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(DocumentPrintService);
  });

  it('prints an existing frame window without replacing its content or opening a popup', () => {
    const target = { focus: jasmine.createSpy('focus'), print: jasmine.createSpy('print') };
    const open = spyOn(window, 'open');
    expect(service.printExistingWindow(target as unknown as Window)).toBeTrue();
    expect(target.focus).toHaveBeenCalledTimes(1);
    expect(target.print).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
  });

  it('reports an unavailable frame window instead of silently succeeding', () => {
    expect(service.printExistingWindow(null)).toBeFalse();
    expect(service.printExistingWindow(undefined)).toBeFalse();
  });

  it('reports blocked frame printing without throwing to the caller', () => {
    const target = { focus: jasmine.createSpy('focus'), print: jasmine.createSpy('print').and.throwError('blocked') };
    expect(service.printExistingWindow(target as unknown as Window)).toBeFalse();
  });

  it('does not print when the frame cannot receive focus', () => {
    const target = { focus: jasmine.createSpy('focus').and.throwError('unavailable'), print: jasmine.createSpy('print') };
    expect(service.printExistingWindow(target as unknown as Window)).toBeFalse();
    expect(target.print).not.toHaveBeenCalled();
  });

  it('returns false when the browser blocks the print window', () => {
    spyOn(window, 'open').and.returnValue(null);

    expect(service.print(request)).toBeFalse();
  });

  it('writes escaped document content and starts printing', () => {
    const popup = {
      document: {
        open: jasmine.createSpy('open'),
        write: jasmine.createSpy('write'),
        close: jasmine.createSpy('close')
      },
      focus: jasmine.createSpy('focus'),
      print: jasmine.createSpy('print'),
      setTimeout: (callback: () => void) => {
        callback();
        return 1;
      }
    };
    spyOn(window, 'open').and.returnValue(popup as unknown as Window);

    expect(service.print(request)).toBeTrue();
    expect(popup.document.write).toHaveBeenCalled();

    const markup = popup.document.write.calls.mostRecent().args[0] as string;
    expect(markup).toContain('Firma &lt;Evrak&gt;');
    expect(markup).toContain('A&amp;B');
    expect(markup).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(markup).not.toContain('<script>alert(1)</script>');
    expect(popup.print).toHaveBeenCalledTimes(1);
  });

  it('uses an A4 landscape sheet when requested', () => {
    const popup = {
      document: {
        open: jasmine.createSpy('open'),
        write: jasmine.createSpy('write'),
        close: jasmine.createSpy('close')
      },
      focus: jasmine.createSpy('focus'),
      print: jasmine.createSpy('print'),
      setTimeout: (callback: () => void) => {
        callback();
        return 1;
      }
    };
    spyOn(window, 'open').and.returnValue(popup as unknown as Window);

    service.print({ ...request, orientation: 'landscape' });

    const markup = popup.document.write.calls.mostRecent().args[0] as string;
    expect(markup).toContain('size: A4 landscape');
    expect(markup).toContain('width: 277mm');
  });

  it('uses compact spacing for dense A4 documents', () => {
    const popup = {
      document: {
        open: jasmine.createSpy('open'),
        write: jasmine.createSpy('write'),
        close: jasmine.createSpy('close')
      },
      focus: jasmine.createSpy('focus'),
      print: jasmine.createSpy('print'),
      setTimeout: (callback: () => void) => {
        callback();
        return 1;
      }
    };
    spyOn(window, 'open').and.returnValue(popup as unknown as Window);

    service.print({ ...request, density: 'dense' });

    const markup = popup.document.write.calls.mostRecent().args[0] as string;
    expect(markup).toContain('margin: 5.5mm');
    expect(markup).toContain('padding: 1.5px 2.5px');
    expect(markup).toContain('min-height: 12mm');
  });

  it('uses readable compact A4 spacing by default', () => {
    const popup = {
      document: {
        open: jasmine.createSpy('open'),
        write: jasmine.createSpy('write'),
        close: jasmine.createSpy('close')
      },
      focus: jasmine.createSpy('focus'),
      print: jasmine.createSpy('print'),
      setTimeout: (callback: () => void) => {
        callback();
        return 1;
      }
    };
    spyOn(window, 'open').and.returnValue(popup as unknown as Window);

    service.print(request);

    const markup = popup.document.write.calls.mostRecent().args[0] as string;
    expect(markup).toContain('margin: 7mm');
    expect(markup).toContain('font-size: 9.5px');
    expect(markup).toContain('padding: 2px 3px');
    expect(markup).toContain('min-height: 15mm');
  });

  it('prints custom markup and closes disposable report windows', () => {
    const popup = {
      document: {
        open: jasmine.createSpy('open'),
        write: jasmine.createSpy('write'),
        close: jasmine.createSpy('documentClose')
      },
      focus: jasmine.createSpy('focus'),
      print: jasmine.createSpy('print'),
      close: jasmine.createSpy('windowClose'),
      setTimeout: (callback: () => void) => {
        callback();
        return 1;
      }
    };
    spyOn(window, 'open').and.returnValue(popup as unknown as Window);

    const result = service.printHtml({
      markup: '<!doctype html><title>Rapor</title>',
      closeAfterPrint: true
    });

    expect(result).toBeTrue();
    expect(popup.document.write).toHaveBeenCalledWith('<!doctype html><title>Rapor</title>');
    expect(popup.print).toHaveBeenCalledTimes(1);
    expect(popup.close).toHaveBeenCalledTimes(1);
  });

  it('prints custom markup in a caller-provided window', () => {
    const popup = {
      document: {
        open: jasmine.createSpy('open'),
        write: jasmine.createSpy('write'),
        close: jasmine.createSpy('documentClose')
      },
      focus: jasmine.createSpy('focus'),
      print: jasmine.createSpy('print'),
      close: jasmine.createSpy('windowClose'),
      setTimeout: (callback: () => void) => {
        callback();
        return 1;
      }
    };
    const openSpy = spyOn(window, 'open');

    const result = service.printHtml({
      markup: '<!doctype html><title>Unlu Uretim</title>',
      targetWindow: popup as unknown as Window
    });

    expect(result).toBeTrue();
    expect(openSpy).not.toHaveBeenCalled();
    expect(popup.document.write).toHaveBeenCalledWith('<!doctype html><title>Unlu Uretim</title>');
    expect(popup.print).toHaveBeenCalledTimes(1);
  });
});
