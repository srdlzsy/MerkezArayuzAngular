import { Dialog, DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { DocumentHtmlPreviewComponent } from './document-html-preview.component';
import { DocumentHtmlPreviewService, canOfferDocumentHtml } from './document-html-preview.service';
import { DocumentPrintService } from '../document-print/document-print.service';

describe('document HTML fallback', () => {
  it('offers an alternative only for transport/server failures, not authorization or missing documents', () => {
    for (const status of [0, 408, 500, 502, 503, 504]) {
      expect(canOfferDocumentHtml(new HttpErrorResponse({ status }))).toBeTrue();
    }
    for (const status of [400, 401, 403, 404, 409]) {
      expect(canOfferDocumentHtml(new HttpErrorResponse({ status }))).toBeFalse();
    }
    expect(canOfferDocumentHtml(new Error('print failed'))).toBeFalse();
  });

  it('opens the preview dialog when PDF fails', () => {
    const dialog = jasmine.createSpyObj('Dialog', ['open']);
    TestBed.configureTestingModule({ providers: [{ provide: Dialog, useValue: dialog }] });
    const load = jasmine.createSpy('load').and.returnValue(of({ htmlContent: '<p>Belge</p>' }));
    expect(TestBed.inject(DocumentHtmlPreviewService).offer(
      new HttpErrorResponse({ status: 502 }), 'F116/42', load)).toBeTrue();
    expect(dialog.open).toHaveBeenCalled();
    expect(load).not.toHaveBeenCalled();
  });

  it('auto-loads the alternative view on open, notifies once after load, and releases its URL', async () => {
    const load = jasmine.createSpy('load').and.returnValue(of({ htmlContent: '<p>Belge</p>' }));
    const onOpened = jasmine.createSpy('onOpened');
    const revoke = spyOn(URL, 'revokeObjectURL').and.callThrough();
    TestBed.configureTestingModule({
      imports: [DocumentHtmlPreviewComponent],
      providers: [
        { provide: DIALOG_DATA, useValue: { title: 'F116/42', load, onOpened } },
        { provide: DialogRef, useValue: jasmine.createSpyObj('DialogRef', ['close']) }
      ]
    });
    const fixture = TestBed.createComponent(DocumentHtmlPreviewComponent);
    fixture.detectChanges();
    expect(load).toHaveBeenCalledTimes(1);
    const frame: HTMLIFrameElement = fixture.nativeElement.querySelector('iframe');
    expect(frame.getAttribute('sandbox')).toBe('allow-same-origin allow-modals');
    expect(frame.getAttribute('sandbox')).not.toContain('allow-scripts');
    expect(frame.getAttribute('src')).toMatch(/^blob:/);
    expect(onOpened).not.toHaveBeenCalled();
    await new Promise<void>(resolve => frame.addEventListener('load', () => resolve(), { once: true }));
    fixture.detectChanges();
    expect(frame.contentDocument?.body.textContent).toContain('Belge');
    expect(onOpened).toHaveBeenCalledTimes(1);
    frame.dispatchEvent(new Event('load'));
    expect(onOpened).toHaveBeenCalledTimes(1);
    fixture.destroy();
    expect(revoke).toHaveBeenCalled();
  });

  it('keeps the dialog retryable when the alternative service also fails', () => {
    const load = jasmine.createSpy('load').and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 502 }))
    );
    TestBed.configureTestingModule({
      imports: [DocumentHtmlPreviewComponent],
      providers: [
        { provide: DIALOG_DATA, useValue: { title: 'F116/42', load } },
        { provide: DialogRef, useValue: jasmine.createSpyObj('DialogRef', ['close']) }
      ]
    });
    const fixture = TestBed.createComponent(DocumentHtmlPreviewComponent);
    fixture.detectChanges();
    expect(load).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('belgeyi yeniden göndermeyin');
    const retryButton = [...fixture.nativeElement.querySelectorAll('button')].find(
      (item: any) => item.textContent.includes('Tekrar Dene')) as HTMLButtonElement;
    expect(retryButton.disabled).toBeFalse();
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    retryButton.click();
    expect(load).toHaveBeenCalledTimes(2);
  });
});

describe('document HTML preview printing', () => {
  function createPreview() {
    const printer = jasmine.createSpyObj<DocumentPrintService>('printer', ['printExistingWindow']);
    printer.printExistingWindow.and.returnValue(true);
    TestBed.configureTestingModule({
      imports: [DocumentHtmlPreviewComponent],
      providers: [
        { provide: DIALOG_DATA, useValue: { title: 'F116/42', load: () => of({ htmlContent: '<p>Belge</p>' }) } },
        { provide: DialogRef, useValue: jasmine.createSpyObj('DialogRef', ['close']) },
        { provide: DocumentPrintService, useValue: printer }
      ]
    });
    const fixture = TestBed.createComponent(DocumentHtmlPreviewComponent);
    fixture.detectChanges();
    const frame = fixture.nativeElement.querySelector('iframe') as HTMLIFrameElement;
    const button = fixture.nativeElement.querySelector('.btn-primary') as HTMLButtonElement;
    return { fixture, frame, button, printer };
  }

  async function waitUntilReady(preview: ReturnType<typeof createPreview>): Promise<void> {
    await new Promise<void>(resolve => preview.frame.addEventListener('load', () => resolve(), { once: true }));
    preview.fixture.detectChanges();
  }

  it('keeps printing disabled before the isolated document is ready', () => {
    const { fixture, button, printer } = createPreview();
    expect(button.disabled).toBeTrue();
    button.click();
    expect(printer.printExistingWindow).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('delegates the loaded frame to the print service while preserving its isolation', async () => {
    const preview = createPreview();
    await waitUntilReady(preview);
    const originalUrl = preview.frame.getAttribute('src');
    preview.button.click();
    expect(preview.printer.printExistingWindow).toHaveBeenCalledOnceWith(preview.frame.contentWindow);
    expect(preview.frame.getAttribute('src')).toBe(originalUrl);
    expect(preview.frame.getAttribute('sandbox')).toBe('allow-same-origin allow-modals');
    expect(preview.frame.contentDocument?.body.textContent).toContain('Belge');
    preview.fixture.destroy();
  });

  it('shows a blocked-print error and clears it after a successful retry', async () => {
    const preview = createPreview();
    await waitUntilReady(preview);
    preview.printer.printExistingWindow.and.returnValue(false);
    preview.button.click();
    preview.fixture.detectChanges();
    expect(preview.fixture.nativeElement.querySelector('[role=alert]')).not.toBeNull();
    preview.printer.printExistingWindow.and.returnValue(true);
    preview.button.click();
    preview.fixture.detectChanges();
    expect(preview.fixture.nativeElement.querySelector('[role=alert]')).toBeNull();
    expect(preview.printer.printExistingWindow).toHaveBeenCalledTimes(2);
    preview.fixture.destroy();
  });
});
