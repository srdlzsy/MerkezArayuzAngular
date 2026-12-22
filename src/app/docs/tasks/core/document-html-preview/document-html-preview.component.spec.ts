import { Dialog, DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { DocumentHtmlPreviewComponent } from './document-html-preview.component';
import { DocumentHtmlPreviewService, canOfferDocumentHtml } from './document-html-preview.service';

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

  it('does not load HTML just because PDF failed', () => {
    const dialog = jasmine.createSpyObj('Dialog', ['open']);
    TestBed.configureTestingModule({ providers: [{ provide: Dialog, useValue: dialog }] });
    const load = jasmine.createSpy('load').and.returnValue(of({ htmlContent: '<p>Belge</p>' }));
    expect(TestBed.inject(DocumentHtmlPreviewService).offer(
      new HttpErrorResponse({ status: 502 }), 'F116/42', load)).toBeTrue();
    expect(dialog.open).toHaveBeenCalled();
    expect(load).not.toHaveBeenCalled();
  });

  it('marks an invoice once only after the isolated document loads, then releases its URL', async () => {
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
    expect(load).not.toHaveBeenCalled();
    expect(onOpened).not.toHaveBeenCalled();
    const buttons = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
    buttons.find(button => button.textContent?.includes('Alternatif'))!.click();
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
    TestBed.configureTestingModule({
      imports: [DocumentHtmlPreviewComponent],
      providers: [
        { provide: DIALOG_DATA, useValue: { title: 'F116/42', load: () =>
          throwError(() => new HttpErrorResponse({ status: 502 })) } },
        { provide: DialogRef, useValue: jasmine.createSpyObj('DialogRef', ['close']) }
      ]
    });
    const fixture = TestBed.createComponent(DocumentHtmlPreviewComponent);
    fixture.detectChanges();
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (item: any) => item.textContent.includes('Alternatif')) as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('belgeyi yeniden gondermeyin');
    expect(button.disabled).toBeFalse();
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
  });
});
