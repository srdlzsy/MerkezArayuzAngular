import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import type {
  IFurpaPermissionListItemApiDto,
  IFurpaRoleApiDto,
  IFurpaUserApiDto
} from '@interfaces';
import { finalize } from 'rxjs';

import { KullaniciIslemleriService } from '../../../../../core/api/module-services/kullanici-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { injectDocsTaskContext } from '../../../core/task-permission-context';

type UserAdminPageMode = 'users' | 'roles' | 'permissions';
type StatusFilter = 'all' | 'active' | 'passive' | 'no-role';

interface AdminNavTab {
  taskId: 'kullanicilar' | 'roller' | 'yetkiler';
  mode: UserAdminPageMode;
  label: string;
  icon: string;
}

const ADMIN_NAV_TABS: readonly AdminNavTab[] = [
  { taskId: 'kullanicilar', mode: 'users', label: 'Kullanıcılar', icon: 'fa-users' },
  { taskId: 'roller', mode: 'roles', label: 'Roller', icon: 'fa-user-shield' },
  { taskId: 'yetkiler', mode: 'permissions', label: 'Yetkiler', icon: 'fa-key' }
];

@Component({
  selector: 'app-kullanicilar-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './kullanicilar-list.component.html',
  styleUrl: './kullanicilar-list.component.scss'
})
export class KullanicilarListComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly kullaniciIslemleriService = inject(KullaniciIslemleriService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly taskPermissionContext = injectDocsTaskContext();
  protected readonly pageId = this.taskPermissionContext.taskId ?? 'kullanicilar';
  protected readonly page: DocsContentPage =
    DOCS_PAGES[this.pageId] ?? DOCS_PAGES['kullanicilar'];
  protected readonly mode: UserAdminPageMode = this.resolveMode(this.pageId);

  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly search = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly roleFilter = signal('');
  protected readonly moduleFilter = signal('');

  protected readonly users = signal<IFurpaUserApiDto[]>([]);
  protected readonly roles = signal<IFurpaRoleApiDto[]>([]);
  protected readonly permissions = signal<IFurpaPermissionListItemApiDto[]>([]);

  protected readonly navTabs = computed(() =>
    ADMIN_NAV_TABS.filter(
      (tab) => tab.taskId === this.pageId || this.authService.hasTaskAccess(tab.taskId)
    )
  );

  protected readonly availableUserRoleNames = computed(() => {
    const names = new Set<string>();
    for (const user of this.users()) {
      for (const role of user.roles ?? []) {
        const trimmed = role?.trim();
        if (trimmed) names.add(trimmed);
      }
    }
    return [...names].sort((a, b) => a.localeCompare(b, 'tr'));
  });

  protected readonly availableModuleNames = computed(() => {
    const names = new Set<string>();
    for (const permission of this.permissions()) {
      const trimmed = permission.moduleName?.trim();
      if (trimmed) names.add(trimmed);
    }
    return [...names].sort((a, b) => a.localeCompare(b, 'tr'));
  });

  protected readonly filteredUsers = computed(() => {
    const query = this.normalizeText(this.search());
    const status = this.statusFilter();
    const selectedRole = this.roleFilter().trim();

    return this.users().filter((user: IFurpaUserApiDto) => {
      if (status === 'active' && !user.isActive) return false;
      if (status === 'passive' && user.isActive) return false;
      if (status === 'no-role' && (user.roles?.length ?? 0) > 0) return false;
      if (selectedRole && !(user.roles ?? []).includes(selectedRole)) return false;

      if (!query) return true;
      return [
        user.username,
        user.email,
        user.firstName,
        user.lastName,
        user.warehouseNo,
        user.warehouseName,
        ...(user.roles ?? [])
      ].some((value) => this.normalizeText(value).includes(query));
    });
  });

  protected readonly filteredRoles = computed(() => {
    const query = this.normalizeText(this.search());
    const status = this.statusFilter();

    return this.roles().filter((role: IFurpaRoleApiDto) => {
      if (status === 'active' && !role.isActive) return false;
      if (status === 'passive' && role.isActive) return false;
      if (!query) return true;

      return [role.name, role.description].some((value) =>
        this.normalizeText(value).includes(query)
      );
    });
  });

  protected readonly filteredPermissions = computed(() => {
    const query = this.normalizeText(this.search());
    const selectedModule = this.moduleFilter().trim();

    return this.permissions().filter((permission: IFurpaPermissionListItemApiDto) => {
      if (selectedModule && permission.moduleName?.trim() !== selectedModule) return false;
      if (!query) return true;

      return [
        permission.code,
        permission.name,
        permission.description,
        permission.moduleName,
        permission.menuName,
        permission.actionName
      ].some((value) => this.normalizeText(value).includes(query));
    });
  });

  protected readonly passiveRecordCount = computed(() => {
    if (this.mode === 'roles') return this.roles().filter((r) => !r.isActive).length;
    if (this.mode === 'users') return this.users().filter((u) => !u.isActive).length;
    return new Set(this.permissions().map((p) => p.menuName)).size;
  });

  protected readonly noRoleUserCount = computed(
    () => this.users().filter((u) => (u.roles?.length ?? 0) === 0).length
  );

  protected readonly hasActiveFilters = computed(
    () =>
      this.search().trim().length > 0 ||
      this.statusFilter() !== 'all' ||
      this.roleFilter().trim().length > 0 ||
      this.moduleFilter().trim().length > 0
  );

  ngOnInit(): void {
    this.loadData();
  }

  protected loadData(): void {
    if (this.loading()) return;

    this.loading.set(true);
    this.error.set('');

    const request$ =
      this.mode === 'users'
        ? this.kullaniciIslemleriService.listUsers()
        : this.mode === 'roles'
          ? this.kullaniciIslemleriService.listRoles()
          : this.kullaniciIslemleriService.listPermissions();

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (
          response:
            | IFurpaUserApiDto[]
            | IFurpaRoleApiDto[]
            | IFurpaPermissionListItemApiDto[]
        ) => {
          this.users.set(
            this.mode === 'users'
              ? [...(response as IFurpaUserApiDto[])].sort((a, b) =>
                  this.getUserDisplayName(a).localeCompare(this.getUserDisplayName(b), 'tr')
                )
              : []
          );
          this.roles.set(
            this.mode === 'roles'
              ? [...(response as IFurpaRoleApiDto[])].sort((a, b) =>
                  (a.name ?? '').localeCompare(b.name ?? '', 'tr')
                )
              : []
          );
          this.permissions.set(
            this.mode === 'permissions'
              ? [...(response as IFurpaPermissionListItemApiDto[])].sort((a, b) =>
                  (a.code ?? '').localeCompare(b.code ?? '', 'tr')
                )
              : []
          );
        },
        error: (error: HttpErrorResponse) => {
          this.users.set([]);
          this.roles.set([]);
          this.permissions.set([]);
          this.error.set(this.resolveError(error, this.getLoadErrorMessage()));
        }
      });
  }

  protected navigateSection(taskId: AdminNavTab['taskId']): void {
    if (taskId === this.pageId) return;
    void this.router.navigateByUrl(`/docs/api/${taskId}`);
  }

  protected setSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  protected setStatusFilter(filter: StatusFilter): void {
    this.statusFilter.set(filter);
  }

  protected setRoleFilter(event: Event): void {
    this.roleFilter.set((event.target as HTMLSelectElement | null)?.value ?? '');
  }

  protected setModuleFilter(event: Event): void {
    this.moduleFilter.set((event.target as HTMLSelectElement | null)?.value ?? '');
  }

  protected resetFilters(): void {
    this.search.set('');
    this.statusFilter.set('all');
    this.roleFilter.set('');
    this.moduleFilter.set('');
  }

  protected getPageTitle(): string {
    switch (this.mode) {
      case 'roles':
        return 'Roller';
      case 'permissions':
        return 'Yetkiler';
      default:
        return 'Kullanıcılar';
    }
  }

  protected getPageDescription(): string {
    switch (this.mode) {
      case 'roles':
        return 'Rolleri, aktiflik durumlarını ve yetki kapsamlarını tek listeden yönetin.';
      case 'permissions':
        return 'Yetki kayıtlarını modül, menü ve aksiyon kırılımında inceleyin ve düzenleyin.';
      default:
        return 'Kullanıcı hesaplarını, şube atamalarını, web/terminal rollerini ve durumlarını yönetin.';
    }
  }

  protected getCreateLabel(): string {
    switch (this.mode) {
      case 'roles':
        return 'Yeni Rol';
      case 'permissions':
        return 'Yeni Yetki';
      default:
        return 'Yeni Kullanıcı';
    }
  }

  protected getSearchPlaceholder(): string {
    switch (this.mode) {
      case 'roles':
        return 'Rol adı veya açıklama ara...';
      case 'permissions':
        return 'Yetki kodu, ad, modül, menü veya aksiyon ara...';
      default:
        return 'Ad, kullanıcı adı, e-posta, şube veya rol ara...';
    }
  }

  protected totalRecordCount(): number {
    if (this.mode === 'roles') return this.roles().length;
    if (this.mode === 'permissions') return this.permissions().length;
    return this.users().length;
  }

  protected visibleRecordCount(): number {
    if (this.mode === 'roles') return this.filteredRoles().length;
    if (this.mode === 'permissions') return this.filteredPermissions().length;
    return this.filteredUsers().length;
  }

  protected activeRecordCount(): number {
    if (this.mode === 'roles') return this.roles().filter((role) => role.isActive).length;
    if (this.mode === 'permissions') {
      return new Set(this.permissions().map((permission) => permission.moduleName)).size;
    }
    return this.users().filter((user) => user.isActive).length;
  }

  protected openCreate(): void {
    void this.router.navigateByUrl(`/docs/api/${this.page.id}/ekle`);
  }

  protected openDetail(id?: string): void {
    void this.router.navigate([`/docs/api/${this.page.id}/detay`], {
      queryParams: id ? { id } : undefined
    });
  }

  protected getUserDisplayName(user: IFurpaUserApiDto): string {
    const fullName = [user.firstName, user.lastName]
      .filter((value): value is string => !!value?.trim())
      .join(' ')
      .trim();

    return fullName || user.username || '-';
  }

  protected getUserInitials(user: IFurpaUserApiDto): string {
    const name = this.getUserDisplayName(user);
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase('tr-TR');
    }
    return name.slice(0, 2).toLocaleUpperCase('tr-TR');
  }

  protected getUserWarehouseLabel(user: IFurpaUserApiDto): string {
    const warehouseNo = user.warehouseNo?.trim();
    const warehouseName = user.warehouseName?.trim();

    if (warehouseNo && warehouseName) {
      return `${warehouseNo} - ${warehouseName}`;
    }

    return warehouseName || warehouseNo || '-';
  }

  protected readonly trackByUser = (_index: number, user: IFurpaUserApiDto): string => user.id;
  protected readonly trackByRole = (_index: number, role: IFurpaRoleApiDto): string => role.id;
  protected readonly trackByPermission = (
    _index: number,
    permission: IFurpaPermissionListItemApiDto
  ): string => permission.id;

  private resolveMode(pageId: string): UserAdminPageMode {
    switch (pageId) {
      case 'roller':
        return 'roles';
      case 'yetkiler':
        return 'permissions';
      default:
        return 'users';
    }
  }

  private getLoadErrorMessage(): string {
    switch (this.mode) {
      case 'roles':
        return 'Rol listesi yüklenemedi.';
      case 'permissions':
        return 'Yetki listesi yüklenemedi.';
      default:
        return 'Kullanıcı listesi yüklenemedi.';
    }
  }

  private normalizeText(value: string | null | undefined): string {
    return value?.trim().toLocaleLowerCase('tr-TR') ?? '';
  }

  private resolveError(error: HttpErrorResponse, fallback: string): string {
    if (typeof error.error === 'string' && error.error.trim()) {
      return error.error;
    }

    if (
      typeof error.error === 'object' &&
      error.error !== null &&
      'message' in error.error &&
      typeof error.error.message === 'string' &&
      error.error.message.trim()
    ) {
      return error.error.message;
    }

    return fallback;
  }
}
