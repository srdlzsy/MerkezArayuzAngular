import { HttpClient } from '@angular/common/http';
import { inject, Injectable, computed, signal } from '@angular/core';
import { Observable, catchError, finalize, map, of, shareReplay, switchMap, throwError } from 'rxjs';

import { KullaniciIslemleriService } from '../../api/module-services/kullanici-islemleri.service';
import { API_BASE_URL } from '../../api/api-base-url.token';
import {
  getDocsTask,
  getDocsTaskContext,
  getDocsTaskPermissions,
  hasDocsTaskAccess
} from '../../../docs/config/docs-menu.config';
import type { DocsTaskContext } from '../../../docs/config/docs-menu.config';
import {
  CurrentUser,
  Gorev,
  KullaniciResponse,
  LoginRequest,
  LoginResponse,
  MeActionResponse,
  MeMenuResponse,
  MeModuleResponse,
  MeResponse,
  RefreshTokenRequest,
  Sorumluluk,
  WarehouseContextResponse,
  Yetki
} from '../models/auth.models';

interface AuthSession {
  tokenType: string;
  accessToken: string;
  expiresAtUtc: string | null;
  refreshToken: string | null;
  refreshTokenExpiresAtUtc: string | null;
  expiresIn: number | null;
  currentUser: CurrentUser | null;
}

const AUTH_STORAGE_KEY = 'angularv20.auth.session';
const WEB_DEVICE_ID_STORAGE_KEY = 'angularv20.auth.web-device-id';
const MAX_AUTH_TOKEN_LENGTH = 32768;

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly kullaniciIslemleriService = inject(KullaniciIslemleriService);
  private readonly storage = localStorage;
  private readonly storedSession = this.readStoredSession();
  private readonly sessionSignal = signal<AuthSession | null>(this.storedSession);
  private hydrationRequest$: Observable<CurrentUser | null> | null = null;
  private refreshAccessTokenRequest$: Observable<string> | null = null;
  private hasRefreshedHydratedSession = !this.storedSession?.accessToken;

  readonly isAuthenticated = computed(() => !!this.sessionSignal()?.accessToken);
  readonly currentUser = computed(() => this.sessionSignal()?.currentUser ?? null);
  readonly isHydratingSession = signal(!!this.storedSession?.accessToken);

  hasTaskAccess(taskId: string): boolean {
    const currentUser = this.currentUser();

    if (!currentUser) {
      return false;
    }

    return hasDocsTaskAccess(
      taskId,
      currentUser.sorumluluklar ?? [],
      currentUser.permissions ?? []
    );
  }

  getTaskPermissions(taskId: string): Yetki[] {
    const currentUser = this.currentUser();

    if (!currentUser) {
      return [];
    }

    return getDocsTaskPermissions(taskId, currentUser.sorumluluklar ?? []);
  }

  getTask(taskId: string): Gorev | null {
    const currentUser = this.currentUser();

    if (!currentUser) {
      return null;
    }

    return getDocsTask(taskId, currentUser.sorumluluklar ?? []);
  }

  getTaskContext(taskId: string): DocsTaskContext | null {
    const currentUser = this.currentUser();

    if (!currentUser) {
      return null;
    }

    return getDocsTaskContext(taskId, currentUser.sorumluluklar ?? []);
  }

  getTaskPermissionCodes(taskId: string): string[] {
    return this.getTaskPermissions(taskId)
      .map((permission) => permission.sebike?.trim())
      .filter((value, index, items): value is string => !!value && items.indexOf(value) === index);
  }

  getTaskPermissionKeys(taskId: string): string[] {
    return this.getTaskPermissions(taskId)
      .flatMap((permission) => [permission.sebike, permission.isim])
      .map((value) => value?.trim())
      .filter((value, index, items): value is string => !!value && items.indexOf(value) === index);
  }

  refreshCurrentUser(): Observable<CurrentUser | null> {
    if (!this.sessionSignal()) {
      return of(null);
    }

    return this.fetchCurrentUser().pipe(
      map((currentUser: CurrentUser) => {
        this.storeCurrentUser(currentUser);
        return currentUser;
      })
    );
  }

  checkWarehouseContext(): Observable<WarehouseContextResponse | null> {
    if (!this.sessionSignal()?.accessToken) {
      return of(null);
    }

    return this.http.get<WarehouseContextResponse>(this.buildUrl('auth/warehouse-context'));
  }

  ensureHydratedCurrentUser(): Observable<CurrentUser | null> {
    const session = this.sessionSignal();

    if (!session?.accessToken) {
      this.isHydratingSession.set(false);
      return of(null);
    }

    if (this.hasRefreshedHydratedSession) {
      this.isHydratingSession.set(false);
      return of(session.currentUser);
    }

    if (!this.hydrationRequest$) {
      this.isHydratingSession.set(true);
      this.hydrationRequest$ = this.refreshCurrentUser().pipe(
        catchError((error: unknown) => {
          this.logout();
          return throwError(() => error);
        }),
        finalize(() => {
          this.hasRefreshedHydratedSession = true;
          this.hydrationRequest$ = null;
          this.isHydratingSession.set(false);
        }),
        shareReplay(1)
      );
    }

    return this.hydrationRequest$;
  }

  login(usernameOrEmail: string, password: string): Observable<boolean> {
    const normalizedIdentifier = usernameOrEmail.trim();
    const normalizedPassword = password.trim();

    if (!normalizedIdentifier || !normalizedPassword) {
      return of(false);
    }

    const data: LoginRequest = {
      usernameOrEmail: normalizedIdentifier,
      password,
      clientType: 'web',
      deviceId: this.getWebDeviceId()
    };

    return this.http.post<LoginResponse>(this.buildUrl('auth/login'), data).pipe(
      switchMap((loginResponse: LoginResponse) => {
        const accessToken = this.normalizeAccessToken(loginResponse.accessToken);
        const tokenType = this.normalizeTokenType(loginResponse.tokenType);

        if (!accessToken) {
          return throwError(() => new Error('Gecersiz access token.'));
        }

        const embeddedCurrentUser = this.resolveCurrentUserFromLoginResponse(loginResponse);

        if (embeddedCurrentUser) {
          this.storeSession(loginResponse, embeddedCurrentUser);
          return of(true);
        }

        return this.fetchCurrentUser(accessToken, tokenType).pipe(
          map((currentUser: CurrentUser) => {
            this.storeSession(loginResponse, currentUser);
            return true;
          })
        );
      })
    );
  }

  logout(): void {
    const refreshToken = this.sessionSignal()?.refreshToken?.trim();

    if (refreshToken) {
      this.http.post<void>(this.buildUrl('auth/logout'), { refreshToken }).subscribe({
        error: () => undefined
      });
    }

    this.hasRefreshedHydratedSession = true;
    this.hydrationRequest$ = null;
    this.refreshAccessTokenRequest$ = null;
    this.isHydratingSession.set(false);
    this.sessionSignal.set(null);
    this.clearStoredSession();
  }

  getAccessToken(): string {
    return this.normalizeAccessToken(this.sessionSignal()?.accessToken) ?? '';
  }

  getAccessTokenExpiresAtUtc(): string | null {
    return this.sessionSignal()?.expiresAtUtc ?? null;
  }

  getRefreshTokenExpiresAtUtc(): string | null {
    return this.sessionSignal()?.refreshTokenExpiresAtUtc ?? null;
  }

  getTokenType(): string {
    return this.sessionSignal()?.tokenType ?? 'Bearer';
  }

  refreshAccessToken(): Observable<string> {
    const activeRequest = this.refreshAccessTokenRequest$;

    if (activeRequest) {
      return activeRequest;
    }

    const session = this.sessionSignal();

    if (!session?.refreshToken) {
      return throwError(() => new Error('Refresh token bulunamadi.'));
    }

    const request: RefreshTokenRequest = {
      refreshToken: session.refreshToken
    };

    const refreshRequest$ = this.http.post<LoginResponse>(this.buildUrl('auth/refresh'), request).pipe(
      switchMap((response: LoginResponse) => {
        const accessToken = this.normalizeAccessToken(response.accessToken);

        if (!accessToken) {
          return throwError(() => new Error('Gecersiz access token.'));
        }

        const embeddedCurrentUser = this.resolveCurrentUserFromLoginResponse(response);
        const nextSession: AuthSession = {
          ...session,
          tokenType: this.normalizeTokenType(response.tokenType),
          accessToken,
          expiresAtUtc: response.expiresAtUtc ?? session.expiresAtUtc,
          refreshToken: response.refreshToken ?? session.refreshToken,
          refreshTokenExpiresAtUtc:
            response.refreshTokenExpiresAtUtc ?? session.refreshTokenExpiresAtUtc,
          expiresIn: response.expiresIn ?? session.expiresIn,
          currentUser: embeddedCurrentUser ?? session.currentUser
        };

        this.sessionSignal.set(nextSession);
        this.storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));

        return of(nextSession.accessToken);
      }),
      finalize(() => {
        this.refreshAccessTokenRequest$ = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false })
    );

    this.refreshAccessTokenRequest$ = refreshRequest$;
    return refreshRequest$;
  }

  private storeSession(
    response: LoginResponse,
    currentUser: CurrentUser | null = this.sessionSignal()?.currentUser ?? null
  ): void {
    const accessToken = this.normalizeAccessToken(response.accessToken);

    if (!accessToken) {
      this.clearStoredSession();
      throw new Error('Gecersiz access token.');
    }

    const session: AuthSession = {
      tokenType: this.normalizeTokenType(response.tokenType),
      accessToken,
      expiresAtUtc: response.expiresAtUtc ?? null,
      refreshToken: response.refreshToken ?? null,
      refreshTokenExpiresAtUtc: response.refreshTokenExpiresAtUtc ?? null,
      expiresIn: response.expiresIn ?? null,
      currentUser
    };

    this.hasRefreshedHydratedSession = true;
    this.hydrationRequest$ = null;
    this.isHydratingSession.set(false);
    this.sessionSignal.set(session);
    this.storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  }

  private storeCurrentUser(currentUser: CurrentUser): void {
    const session = this.sessionSignal();

    if (!session) {
      return;
    }

    const nextSession: AuthSession = {
      ...session,
      currentUser
    };

    this.sessionSignal.set(nextSession);
    this.storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));
  }

  private fetchCurrentUser(accessToken?: string, tokenType = 'Bearer'): Observable<CurrentUser> {
    const normalizedAccessToken = this.normalizeAccessToken(accessToken);
    const normalizedTokenType = this.normalizeTokenType(tokenType);
    const currentUserRequest$ =
      normalizedAccessToken
        ? this.http.get<MeResponse | KullaniciResponse>(this.buildUrl('auth/me'), {
            headers: {
              Authorization: `${normalizedTokenType} ${normalizedAccessToken}`
            }
          })
        : this.kullaniciIslemleriService.getBenim<MeResponse | KullaniciResponse>();

    return currentUserRequest$.pipe(
      map((response: MeResponse | KullaniciResponse) => this.mapCurrentUser(response))
    );
  }

  private resolveCurrentUserFromLoginResponse(response: LoginResponse): CurrentUser | null {
    if (response.currentUser) {
      return this.mapCurrentUser(response.currentUser);
    }

    if (response.user) {
      return this.mapCurrentUser(response.user);
    }

    return null;
  }

  private mapCurrentUser(response: MeResponse | KullaniciResponse): CurrentUser {
    if (this.isMeResponse(response)) {
      const warehouseNo = this.toNullableNumber(response.warehouseNo);
      const roles = response.roles ?? [];
      const permissions = response.permissions ?? [];
      const sorumluluklar = this.mapModulesToResponsibilities(response.modules ?? []);

      return {
        userId: response.id,
        username: response.username,
        ad: response.firstName ?? null,
        soyad: response.lastName ?? null,
        depoNo: warehouseNo,
        depoIsmi: response.warehouseName ?? null,
        roller: roles,
        sorumluluklar,
        permissions,
        displayName:
          [response.firstName, response.lastName]
            .filter((value): value is string => !!value?.trim())
            .join(' ')
            .trim() || response.username?.trim() || 'Kullanici'
      };
    }

    return {
      ad: response.ad,
      soyad: response.soyad,
      depoNo: response.depoNo,
      depoIsmi: response.depoIsmi,
      roller: response.roller ?? [],
      sorumluluklar: response.sorumluluklar ?? [],
      permissions: response.permissions ?? [],
      displayName:
        [response.ad, response.soyad]
          .filter((value): value is string => !!value?.trim())
          .join(' ')
          .trim() || 'Kullanici'
    };
  }

  private isMeResponse(response: MeResponse | KullaniciResponse): response is MeResponse {
    return 'modules' in response;
  }

  private mapModulesToResponsibilities(modules: MeModuleResponse[]): Sorumluluk[] {
    return modules.map((module: MeModuleResponse, moduleIndex: number) => ({
      id: moduleIndex + 1,
      isim: this.normalizeMenuLabel(module.name || module.code),
      sebike: module.code,
      gorevler: (module.menus ?? [])
        .map((menu: MeMenuResponse, menuIndex: number) => this.mapMenuToTask(menu, menuIndex))
        .filter((task: Gorev | null): task is Gorev => task !== null)
    }));
  }

  private mapMenuToTask(menu: MeMenuResponse, menuIndex: number): Gorev | null {
    const taskId = menu.code?.trim() || '';

    if (!taskId) {
      return null;
    }

    return {
      id: menuIndex + 1,
      isim: this.normalizeMenuLabel(menu.name || menu.code),
      sebike: taskId,
      yetkiler: (menu.actions ?? []).map((action: MeActionResponse, actionIndex: number) => ({
        id: actionIndex + 1,
        isim: action.name || action.code,
        sebike: action.permissionCode || action.code
      }))
    };
  }

  private normalizeMenuLabel(value: string): string {
    return value
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/-/g, ' ')
      .trim();
  }

  private toNullableNumber(value: string | number | null | undefined): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === 'string' && value.trim()) {
      const parsedValue = Number(value);

      if (Number.isFinite(parsedValue)) {
        return parsedValue;
      }
    }

    return null;
  }

  private readStoredSession(): AuthSession | null {
    const raw = this.storage.getItem(AUTH_STORAGE_KEY) ?? sessionStorage.getItem(AUTH_STORAGE_KEY);
    const shouldMigrateSessionStorage =
      !this.storage.getItem(AUTH_STORAGE_KEY) && !!sessionStorage.getItem(AUTH_STORAGE_KEY);

    if (!raw) {
      return null;
    }

    try {
      const session = JSON.parse(raw) as AuthSession;
      const accessToken = this.normalizeAccessToken(session?.accessToken);

      if (!accessToken) {
        this.clearStoredSession();
        return null;
      }

      const nextSession = {
        tokenType: this.normalizeTokenType(session.tokenType),
        accessToken,
        expiresAtUtc: session.expiresAtUtc ?? null,
        refreshToken: session.refreshToken ?? null,
        refreshTokenExpiresAtUtc: session.refreshTokenExpiresAtUtc ?? null,
        expiresIn: session.expiresIn ?? null,
        currentUser: session.currentUser ?? null
      };

      if (shouldMigrateSessionStorage) {
        this.storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));
        sessionStorage.removeItem(AUTH_STORAGE_KEY);
      }

      return nextSession;
    } catch {
      this.clearStoredSession();
      return null;
    }
  }

  private buildUrl(path: string): string {
    const trimmedBaseUrl = this.apiBaseUrl.replace(/\/+$/, '');
    const trimmedPath = path.replace(/^\/+/, '');
    return `${trimmedBaseUrl}/${trimmedPath}`;
  }

  private getWebDeviceId(): string {
    const storedDeviceId = this.storage.getItem(WEB_DEVICE_ID_STORAGE_KEY)?.trim();

    if (storedDeviceId) {
      return storedDeviceId.slice(0, 100);
    }

    const generatedDeviceId = `web-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
    this.storage.setItem(WEB_DEVICE_ID_STORAGE_KEY, generatedDeviceId);
    return generatedDeviceId;
  }

  private normalizeAccessToken(value: unknown): string | null {
    if (typeof value !== 'string') {
      return null;
    }

    const token = value.trim();

    if (
      !token ||
      token.length > MAX_AUTH_TOKEN_LENGTH ||
      /^\s*[\[{]/.test(token) ||
      /\s/.test(token)
    ) {
      return null;
    }

    return token;
  }

  private normalizeTokenType(value: unknown): string {
    const tokenType = typeof value === 'string' ? value.trim() : '';
    return /^[A-Za-z]+$/.test(tokenType) ? tokenType : 'Bearer';
  }

  private clearStoredSession(): void {
    this.storage.removeItem(AUTH_STORAGE_KEY);
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    this.clearListFilterStorage();
  }

  private clearListFilterStorage(): void {
    if (typeof sessionStorage === 'undefined') {
      return;
    }

    try {
      const keysToRemove: string[] = [];
      for (let index = 0; index < sessionStorage.length; index += 1) {
        const key = sessionStorage.key(index);
        if (key?.startsWith('furpa.list-filter.')) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => sessionStorage.removeItem(key));
    } catch {
      // Ignore storage cleanup errors.
    }
  }
}
