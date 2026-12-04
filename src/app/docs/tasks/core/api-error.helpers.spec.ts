import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';

import { formatErrorFieldPath, resolveHttpErrorMessage } from './api-error.helpers';

describe('resolveHttpErrorMessage', () => {
  it('appends the ProblemDetails correlation id to the resolved message', () => {
    const error = new HttpErrorResponse({
      status: 500,
      error: {
        detail: 'Sunucu hatasi.',
        correlationId: 'correlation-42'
      }
    });

    expect(resolveHttpErrorMessage(error, 'Islem basarisiz.')).toBe(
      'Sunucu hatasi. (Takip No: correlation-42)'
    );
  });

  it('uses a correlation response header when the body does not contain one', () => {
    const error = new HttpErrorResponse({
      status: 503,
      error: { title: 'Servis kullanilamiyor.' },
      headers: new HttpHeaders({ 'X-Correlation-Id': 'header-77' })
    });

    expect(resolveHttpErrorMessage(error, 'Islem basarisiz.')).toBe(
      'Servis kullanilamiyor. (Takip No: header-77)'
    );
  });

  it('does not duplicate a correlation id already present in the message', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: {
        message: 'Islem basarisiz. Takip No: same-id',
        correlationId: 'same-id'
      }
    });

    expect(resolveHttpErrorMessage(error, 'Islem basarisiz.')).toBe(
      'Islem basarisiz. Takip No: same-id'
    );
  });

  it('formats indexed line field paths cleanly and avoids duplicate field prefixes', () => {
    expect(formatErrorFieldPath('Lines[1].Quantity')).toBe('Satır 2 - Miktar');
    expect(formatErrorFieldPath('$.lines[0].stockCode')).toBe('Satır 1 - Stok Kodu');

    const error = new HttpErrorResponse({
      status: 400,
      error: {
        errors: {
          'Lines[1].Quantity': ['Satır 2 - Miktar sıfırdan büyük olmalıdır.'],
          'Lines[0].StockCode': ['Zorunlu alan.']
        }
      }
    });

    expect(resolveHttpErrorMessage(error, 'Islem basarisiz.')).toBe(
      'Satır 2 - Miktar sıfırdan büyük olmalıdır. Satır 1 - Stok Kodu: Zorunlu alan.'
    );
  });

  it('caps long validation error lists and shows remaining error count', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: {
        errors: {
          'Lines[0].Quantity': ['Satır 1 - Miktar sıfırdan büyük olmalıdır.'],
          'Lines[1].Quantity': ['Satır 2 - Miktar sıfırdan büyük olmalıdır.'],
          'Lines[2].Quantity': ['Satır 3 - Miktar sıfırdan büyük olmalıdır.'],
          'Lines[3].Quantity': ['Satır 4 - Miktar sıfırdan büyük olmalıdır.'],
          'Lines[4].Quantity': ['Satır 5 - Miktar sıfırdan büyük olmalıdır.']
        }
      }
    });

    const message = resolveHttpErrorMessage(error, 'Islem basarisiz.');
    expect(message).toContain('Satır 1 - Miktar sıfırdan büyük olmalıdır.');
    expect(message).toContain('(+1 hata)');
    expect(message).not.toContain('Satır 5 - Miktar');
  });
});
