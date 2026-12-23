import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, DestroyRef, ElementRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import { Observable, finalize } from 'rxjs';
import type { DocumentHtmlResponse } from '../../../../core/api/document-html-response';
import { buildIsolatedDocumentHtml } from './document-html-security';
import { DocumentPrintService } from '../document-print/document-print.service';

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
export class DocumentHtmlPreviewComponent implements OnInit {
  protected readonly data = inject<DocumentHtmlPreviewData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);
  private readonly documentPrintService = inject(DocumentPrintService);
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

  ngOnInit(): void {
    this.load();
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
      this.error.set('Alternatif görünüm isteği başlatılamadı. Tekrar deneyin.');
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
          this.error.set('Belgenin alternatif görünümü hazırlanamadı.');
        }
      },
      error: () => this.error.set('Alternatif görünüm de alınamadı. Bir süre sonra tekrar deneyin; belgeyi yeniden göndermeyin.')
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
    this.error.set('');
    if (!this.documentPrintService.printExistingWindow(this.frame?.nativeElement.contentWindow)) {
      this.error.set('Yazdırma penceresi açılamadı. Tarayıcı izinlerini kontrol edin.');
    }
  }

  protected close(): void {
    this.dialogRef.close();
  }
}
