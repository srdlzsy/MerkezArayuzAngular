import { HttpErrorResponse, HttpEvent, HttpHandlerFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let auth: jasmine.SpyObj<AuthService>;
  let router: jasmine.SpyObj<Router>;
  const request = new HttpRequest('POST', 'https://api.test/api/stok-islemleri/virmanlar', {});

  beforeEach(() => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', [
      'getAccessToken', 'getTokenType', 'refreshAccessToken', 'logout'
    ]);
    router = jasmine.createSpyObj<Router>('Router', ['navigateByUrl']);
    auth.getAccessToken.and.returnValues('expired-token', 'fresh-token');
    auth.getTokenType.and.returnValue('Bearer');
    auth.refreshAccessToken.and.returnValue(of('fresh-token'));
    router.navigateByUrl.and.returnValue(Promise.resolve(true));
    TestBed.configureTestingModule({ providers: [
      { provide: AuthService, useValue: auth },
      { provide: Router, useValue: router }
    ] });
  });

  for (const status of [0, 400, 403, 409, 500]) {
    it(`preserves the session and the retried operation's ${status} error`, () => {
      const expected = new HttpErrorResponse({ status, error: { detail: 'Islem hatasi' } });
      let calls = 0;
      const next: HttpHandlerFn = current => {
        calls++;
        if (calls === 1) return throwError(() => new HttpErrorResponse({ status: 401 }));
        expect(current.headers.get('Authorization')).toBe('Bearer fresh-token');
        return throwError(() => expected);
      };
      let received: unknown;
      TestBed.runInInjectionContext(() => authInterceptor(request, next))
        .subscribe({ error: (error: unknown) => { received = error; } });

      expect(received).toBe(expected);
      expect(calls).toBe(2);
      expect(auth.refreshAccessToken).toHaveBeenCalledTimes(1);
      expect(auth.logout).not.toHaveBeenCalled();
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    });
  }

  for (const status of [0, 500, 503]) {
    it(`does not discard the session when refresh temporarily fails with ${status}`, () => {
      const failure = new HttpErrorResponse({ status });
      auth.refreshAccessToken.and.returnValue(throwError(() => failure));
      const next: HttpHandlerFn = () => throwError(() => new HttpErrorResponse({ status: 401 }));
      let received: unknown;
      TestBed.runInInjectionContext(() => authInterceptor(request, next))
        .subscribe({ error: (error: unknown) => { received = error; } });

      expect(received).toBe(failure);
      expect(auth.logout).not.toHaveBeenCalled();
    });
  }

  for (const status of [401, 403]) {
    it(`ends the session when refresh is rejected with ${status}`, () => {
      auth.refreshAccessToken.and.returnValue(throwError(() => new HttpErrorResponse({ status })));
      const next: HttpHandlerFn = () => throwError(() => new HttpErrorResponse({ status: 401 }));
      TestBed.runInInjectionContext(() => authInterceptor(request, next)).subscribe({ error: () => undefined });

      expect(auth.logout).toHaveBeenCalledTimes(1);
      expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/login');
    });
  }

  it('ends an unusable local session when no refresh token is available', () => {
    auth.refreshAccessToken.and.returnValue(throwError(() => new Error('Refresh token bulunamadi.')));
    const next: HttpHandlerFn = () => throwError(() => new HttpErrorResponse({ status: 401 }));
    TestBed.runInInjectionContext(() => authInterceptor(request, next)).subscribe({ error: () => undefined });
    expect(auth.logout).toHaveBeenCalledTimes(1);
  });

  it('ends the session if the refreshed token is also rejected', () => {
    const next: HttpHandlerFn = () => throwError(() => new HttpErrorResponse({ status: 401 }));
    TestBed.runInInjectionContext(() => authInterceptor(request, next)).subscribe({ error: () => undefined });
    expect(auth.refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(auth.logout).toHaveBeenCalledTimes(1);
  });

  it('retries a successful operation once using the refreshed token', () => {
    let calls = 0;
    const next: HttpHandlerFn = () => ++calls === 1
      ? throwError(() => new HttpErrorResponse({ status: 401 }))
      : of(new HttpResponse({ body: { documentOrderNo: 1 } }));
    let result: unknown;
    TestBed.runInInjectionContext(() => authInterceptor(request, next))
      .subscribe((event: HttpEvent<unknown>) => { if (event instanceof HttpResponse) result = event.body; });
    expect(result).toEqual({ documentOrderNo: 1 });
    expect(calls).toBe(2);
    expect(auth.logout).not.toHaveBeenCalled();
  });
});
