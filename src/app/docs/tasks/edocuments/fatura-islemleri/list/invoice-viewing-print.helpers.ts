import { firstValueFrom } from 'rxjs';
import type { FaturaIslemleriService, InvoiceViewingListItemDto } from '../../../../../core/api/module-services/fatura-islemleri.service';
import type { PdfPrintService } from '../../../core/document-print/pdf-print.service';

export async function printViewingInvoice(
  service: FaturaIslemleriService,
  printer: PdfPrintService,
  item: InvoiceViewingListItemDto,
  source: string,
  onPdfFailure: (error: unknown) => void
) {
  const uuid = item.documentId?.trim();
  if (!uuid) throw new Error('Satirin teknik Uyumsoft UUID bilgisi bulunamadi.');
  let blob: Blob;
  try {
    blob = await firstValueFrom(service.getInvoiceViewingPrintPdf(uuid));
  } catch (error) {
    if (source === 'direct-print-single') onPdfFailure(error);
    throw error;
  }
  await printer.print({ blob, title: item.invoiceId });
  // Neither a print failure nor a printed-state failure is an upstream PDF failure.
  return firstValueFrom(service.updateInvoiceViewingPrintedState(item.documentId, { isPrinted: true, source }));
}
