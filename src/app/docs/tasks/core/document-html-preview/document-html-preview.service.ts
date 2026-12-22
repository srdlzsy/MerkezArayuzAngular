import { Dialog } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type { DocumentHtmlResponse } from '../../../../core/api/document-html-response';
import { DocumentHtmlPreviewComponent, type DocumentHtmlPreviewData } from './document-html-preview.component';

export function canOfferDocumentHtml(error: unknown): boolean {
  return error instanceof HttpErrorResponse &&
    (error.status === 0 || error.status === 408 || error.status >= 500);
}

@Injectable({ providedIn: 'root' })
export class DocumentHtmlPreviewService {
  private readonly dialog = inject(Dialog);

  offer(error: unknown, title: string, load: () => Observable<DocumentHtmlResponse>, onOpened?: () => void): boolean {
    if (!canOfferDocumentHtml(error)) return false;
    this.dialog.open<void, DocumentHtmlPreviewData>(DocumentHtmlPreviewComponent, {
      data: { title, load, onOpened },
      width: 'min(1180px, 96vw)',
      maxWidth: '96vw',
      height: '94dvh',
      backdropClass: 'docs-task-dialog-backdrop',
      ariaLabel: title
    });
    return true;
  }
}
