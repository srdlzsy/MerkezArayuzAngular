import type { IInvoiceViewingListQueryApiDto, IInvoiceViewingSearchFieldApiDto } from '@interfaces';

type ViewingBackendSearch = Pick<IInvoiceViewingListQueryApiDto,
  | 'invoiceId' | 'despatchId' | 'customerTitle' | 'customerTcknVkn'
  | 'documentId' | 'orderDocumentId' | 'status' | 'invoiceType' | 'searchField' | 'searchText'
>;

export function buildViewingBackendSearch(
  searchField: IInvoiceViewingSearchFieldApiDto | null,
  searchText: string
): ViewingBackendSearch {
  switch (searchField) {
    case 'InvoiceId':
      return { invoiceId: searchText };
    case 'DespatchId':
      return { despatchId: searchText };
    case 'CustomerTitle':
      return { customerTitle: searchText };
    case 'CustomerTcknVkn':
      return { customerTcknVkn: searchText };
    case 'DocumentId':
      return { documentId: searchText };
    case 'OrderDocumentId':
      return { orderDocumentId: searchText };
    case 'Status':
      return { status: searchText };
    case 'InvoiceType':
      return { invoiceType: searchText };
    default:
      return { searchField, searchText };
  }
}
