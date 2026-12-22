import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, DestroyRef, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import { Observable, finalize } from 'rxjs';
import type { DocumentHtmlResponse } from '../../../../core/api/document-html-response';
import { buildIsolatedDocumentHtml } from './document-html-security';

export interface DocumentHtmlPreviewData {
  title: string;
  load: () => Observable<DocumentHtmlResponse>;
  onOpened?: () => void;
}

@Component({
  selector: 'app-document-html-preview',
  standalone: true,
  templateUrl: './document-html-preview.component.html',
  styleUrl: './document-html-preview.component.scss'
})
export class DocumentHtmlPreviewComponent {
  protected readonly data = inject<DocumentHtmlPreviewData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);
  @ViewChild('documentFrame') private frame?: ElementRef<HTMLIFrameElement>;
  protected readonly loading = signal(false);
  protected readonly ready = signal(false);
  protected readonly error = signal('');
  protected readonly url = signal<SafeResourceUrl | null>(null);
  private objectUrl: string | null = null;
  private openedNotified = false;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    });
  }

  protected load(): void {
    if (this.loading() || this.url()) return;
    this.loading.set(true);
    this.error.set('');
    let source: Observable<DocumentHtmlResponse>;
    try {
      source = this.data.load();
    } catch {
      this.loading.set(false);
      this.error.set('Alternatif gorunum istegi baslatilamadi. Tekrar deneyin.');
      return;
    }
    source.pipe(takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false))).subscribe({
      next: (response: DocumentHtmlResponse) => {
        try {
          const html = buildIsolatedDocumentHtml(response.htmlContent);
          this.objectUrl = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
          this.url.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl));
        } catch {
          this.error.set('Belgenin alternatif gorunumu hazirlanamadi.');
        }
      },
      error: () => this.error.set('Alternatif gorunum de alinamadi. Bir sure sonra tekrar deneyin; belgeyi yeniden gondermeyin.')
    });
  }

  protected onFrameLoaded(): void {
    if (!this.objectUrl || this.frame?.nativeElement.contentWindow?.location.href !== this.objectUrl) return;
    this.ready.set(true);
    if (this.openedNotified) return;
    this.openedNotified = true;
    this.data.onOpened?.();
  }

  protected print(): void {
    if (!this.ready()) return;
    try {
      this.frame?.nativeElement.contentWindow?.focus();
      this.frame?.nativeElement.contentWindow?.print();
    } catch {
      this.error.set('Yazdirma penceresi acilamadi. Tarayici izinlerini kontrol edin.');
    }
  }

  protected close(): void {
    this.dialogRef.close();
  }
}
