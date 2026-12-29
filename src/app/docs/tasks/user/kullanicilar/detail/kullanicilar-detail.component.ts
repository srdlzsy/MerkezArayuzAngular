import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import type {
  IFurpaPermissionCatalogModuleApiDto,
  IFurpaPermissionListItemApiDto,
  IFurpaRoleApiDto,
  IFurpaSavePermissionRequestApiDto,
  IFurpaSaveRoleRequestApiDto,
  IFurpaUpdateUserRequestApiDto,
  IFurpaUserApiDto,
  IFurpaUserClientRoleApiDto,
  IFurpaUserClientTypeApiDto,
  IFurpaUserRoleAssignRequestApiDto,
  WarehouseLookupItemDto
} from '@interfaces';
import { catchError, finalize, map, of, switchMap } from 'rxjs';

import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { KullaniciIslemleriService } from '../../../../../core/api/module-services/kullanici-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { injectDocsTaskContext } from '../../../core/task-permission-context';

type UserAdminPageMode = 'users' | 'roles' | 'permissions';
type SidebarStatusFilter = 'all' | 'active' | 'passive';

interface RolePermissionActionEditor {
  permissionId: string | null;
  code: string;
  label: string;
  description: string | null;
  selected: boolean;
  disabled: boolean;
}

interface RolePermissionMenuEditor {
  code: string;
  label: string;
  selected: boolean;
  indeterminate: boolean;
  selectedCount: number;
  actions: RolePermissionActionEditor[];
}

interface RolePermissionModuleEditor {
  code: string;
  label: string;
  selected: boolean;
  indeterminate: boolean;
  selectedCount: number;
  totalCount: number;
  menus: RolePermissionMenuEditor[];
}

interface RolePermissionMenuView {
  menu: RolePermissionMenuEditor;
  actions: RolePermissionActionEditor[];
}

interface RolePermissionModuleView {
  module: RolePermissionModuleEditor;
  menus: RolePermissionMenuView[];
}

@Component({
  selector: 'app-kullanicilar-detail',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './kullanicilar-detail.component.html',
  styleUrl: './kullanicilar-detail.component.scss'
})
export class KullanicilarDetailComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly aramaService = inject(AramaService);
  private readonly kullaniciIslemleriService = inject(KullaniciIslemleriService);
  private readonly authService = inject(AuthService);
  private readonly docsTaskContext = injectDocsTaskContext();
  private readonly destroyRef = inject(DestroyRef);

  protected readonly pageId = this.docsTaskContext.taskId ?? 'kullanicilar';
  protected readonly page: DocsContentPage =
    DOCS_PAGES[this.pageId] ?? DOCS_PAGES['kullanicilar'];
  protected readonly mode: UserAdminPageMode = this.resolveMode(this.pageId);

  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly saveError = signal('');
  protected readonly saveSuccess = signal('');

  protected readonly clientRolesLoading = signal(false);
  protected readonly clientRoleSaving = signal<IFurpaUserClientTypeApiDto | null>(null);
  protected readonly clientRoleError = signal('');
  protected readonly clientRoleSuccess = signal('');

  protected readonly entitySearch = signal('');
  protected readonly entityStatusFilter = signal<SidebarStatusFilter>('all');
  protected readonly detailSearch = signal('');
  protected readonly showSelectedOnly = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly userAccessTreeOpen = signal(false);
  protected readonly collapsedModules = signal<ReadonlySet<string>>(new Set());

  // Kullanıcı detay şube seçici
  protected readonly availableWarehouses = signal<WarehouseLookupItemDto[]>([]);
  protected readonly warehouseQuery = signal('');
  protected readonly warehousePickerOpen = signal(false);

  protected readonly users = signal<IFurpaUserApiDto[]>([]);
  protected readonly roles = signal<IFurpaRoleApiDto[]>([]);
  protected readonly activeClientRoles = computed(() =>
    this.roles().filter((role: IFurpaRoleApiDto) => role.isActive)
  );
  protected readonly permissions = signal<IFurpaPermissionListItemApiDto[]>([]);
  protected readonly permissionCatalog = signal<IFurpaPermissionCatalogModuleApiDto[]>([]);

  protected readonly activeUserId = signal<string | null>(null);
  protected readonly activeRoleId = signal<string | null>(null);
  protected readonly activePermissionId = signal<string | null>(null);
  protected readonly rolePermissionModules = signal<RolePermissionModuleEditor[]>([]);

  protected readonly selectedUser = computed(
    () => this.users().find((user: IFurpaUserApiDto) => user.id === this.activeUserId()) ?? null
  );
  protected readonly selectedRole = computed(
    () => this.roles().find((role: IFurpaRoleApiDto) => role.id === this.activeRoleId()) ?? null
  );
  protected readonly selectedPermission = computed(
    () =>
      this.permissions().find(
        (permission: IFurpaPermissionListItemApiDto) => permission.id === this.activePermissionId()
      ) ?? null
  );

  protected readonly filteredWarehouses = computed(() => {
    const query = this.normalizeText(this.warehouseQuery());
    const source = this.availableWarehouses();
    if (!query) return source;
    return source.filter((warehouse) => {
      const noText = this.normalizeText(String(warehouse.warehouseNo ?? ''));
      const nameText = this.normalizeText(warehouse.warehouseName);
      return noText.includes(query) || nameText.includes(query);
    });
  });

  protected readonly filteredUsers = computed(() => {
    const query = this.normalizeText(this.entitySearch());
    const status = this.entityStatusFilter();

    return this.users().filter((user: IFurpaUserApiDto) => {
      if (status === 'active' && !user.isActive) return false;
      if (status === 'passive' && user.isActive) return false;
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
    const query = this.normalizeText(this.entitySearch());
    const status = this.entityStatusFilter();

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
    const query = this.normalizeText(this.entitySearch());

    if (!query) {
      return this.permissions();
    }

    return this.permissions().filter((permission: IFurpaPermissionListItemApiDto) =>
      [
        permission.code,
        permission.name,
        permission.description,
        permission.moduleName,
        permission.menuName,
        permission.actionName
      ].some((value) => this.normalizeText(value).includes(query))
    );
  });

  protected readonly visibleRolePermissionModules = computed(() => {
    const query = this.normalizeText(this.detailSearch());
    const selectedOnly = this.showSelectedOnly();

    return this.rolePermissionModules().flatMap((module: RolePermissionModuleEditor) => {
      const moduleMatches =
        !query || this.matchesQuery(module.label, query) || this.matchesQuery(module.code, query);
      const menus = module.menus.flatMap((menu: RolePermissionMenuEditor) => {
        const menuMatches =
          moduleMatches ||
          !query ||
          this.matchesQuery(menu.label, query) ||
          this.matchesQuery(menu.code, query);
        const actions = menu.actions.filter((action: RolePermissionActionEditor) => {
          const queryMatches =
            menuMatches ||
            !query ||
            this.matchesQuery(action.label, query) ||
            this.matchesQuery(action.code, query) ||
            this.matchesQuery(action.description, query);
          const selectionMatches = !selectedOnly || action.selected;

          return queryMatches && selectionMatches;
        });

        if ((query && !menuMatches && actions.length === 0) || (selectedOnly && actions.length === 0)) {
          return [];
        }

        return [{ menu, actions }];
      });

      if ((query && !moduleMatches && menus.length === 0) || (selectedOnly && menus.length === 0)) {
        return [];
      }

      return [{ module, menus }];
    });
  });

  protected readonly allModulesCollapsed = computed(() => {
    const visible = this.visibleRolePermissionModules();
    if (!visible.length) return false;
    const collapsed = this.collapsedModules();
    return visible.every((view) => collapsed.has(view.module.code));
  });

  protected readonly highlightedPermissionCode = computed(
    () => this.selectedPermission()?.code?.trim() ?? ''
  );

  protected readonly userControls = {
    username: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(50)]
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(200)]
    }),
    firstName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)]
    }),
    lastName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)]
    }),
    warehouseNo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(50)]
    }),
    warehouseName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(150)]
    }),
    isActive: new FormControl(true, { nonNullable: true }),
    newPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.minLength(6), Validators.maxLength(200)]
    }),
    roleIds: new FormControl<string[]>([], { nonNullable: true })
  };
  protected readonly userForm = new FormGroup(this.userControls);

  protected readonly clientRoleControls = {
    web: new FormControl<string[]>([], { nonNullable: true, validators: [Validators.required] }),
    terminal: new FormControl<string[]>([], { nonNullable: true, validators: [Validators.required] })
  };
  protected readonly clientRoleForm = new FormGroup(this.clientRoleControls);
  private loadedClientRoleIds: Record<IFurpaUserClientTypeApiDto, string[]> = {
    web: [],
    terminal: []
  };

  protected readonly roleControls = {
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)]
    }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(250)] }),
    isActive: new FormControl(true, { nonNullable: true })
  };
  protected readonly roleForm = new FormGroup(this.roleControls);

  protected readonly permissionControls = {
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)]
    }),
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)]
    }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(250)] })
  };
  protected readonly permissionForm = new FormGroup(this.permissionControls);

  ngOnInit(): void {
    if (this.mode === 'users') {
      this.loadWarehouseLookup();
    }
    this.loadWorkspace(this.getRequestedId() ?? undefined);
  }

  protected loadWorkspace(preferredId?: string): void {
    if (this.loading()) return;

    this.loading.set(true);
    this.error.set('');
    this.clearSaveMessages();

    const request$ =
      this.mode === 'users'
        ? this.hydrateUsers(preferredId)
        : this.mode === 'roles'
          ? this.hydrateRoles(preferredId)
          : this.hydratePermissions(preferredId);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: () => undefined,
        error: (error: HttpErrorResponse) => {
          this.error.set(this.resolveError(error, this.getLoadErrorMessage()));
        }
      });
  }

  protected selectUser(userId: string): void {
    this.activeUserId.set(userId);
    this.showPassword.set(false);
    this.warehousePickerOpen.set(false);
    this.warehouseQuery.set('');
    this.patchUserForm(this.selectedUser());
    this.navigateToSelection(userId);
    this.clearSaveMessages();
    this.loadUserClientRoles(userId);
  }

  protected selectRole(roleId: string): void {
    this.activeRoleId.set(roleId);
    this.applySelectedRole(roleId);
    this.navigateToSelection(roleId);
    this.clearSaveMessages();
  }

  protected selectPermission(permissionId: string): void {
    this.activePermissionId.set(permissionId);
    this.patchPermissionForm(this.selectedPermission());
    this.navigateToSelection(permissionId);
    this.clearSaveMessages();
  }

  protected save(): void {
    if (this.saving()) return;

    const activeForm =
      this.mode === 'users'
        ? this.userForm
        : this.mode === 'roles'
          ? this.roleForm
          : this.permissionForm;

    if (activeForm.invalid) {
      activeForm.markAllAsTouched();
      this.saveError.set('Lütfen zorunlu alanları eksiksiz ve geçerli doldurun.');
      return;
    }

    if (this.mode === 'users') {
      const user = this.selectedUser();
      const nextRoleIds = this.userControls.roleIds.value.filter(Boolean);
      if (user && (user.roles?.length ?? 0) > 0 && nextRoleIds.length === 0) {
        this.saveError.set('Kullanıcıda en az bir rol seçili olmalıdır.');
        return;
      }
    }

    if (this.mode === 'roles') {
      const role = this.selectedRole();
      const selectedCount = this.countSelectedRolePermissions();
      if (role && (role.permissions?.length ?? 0) > 0 && selectedCount === 0) {
        this.saveError.set('Rolde en az bir yetki seçili olmalıdır.');
        return;
      }
    }

    this.saving.set(true);
    this.clearSaveMessages();

    const request$ =
      this.mode === 'users'
        ? this.saveUser()
        : this.mode === 'roles'
          ? this.saveRole()
          : this.savePermission();

    request$
      .pipe(
        switchMap(() =>
          this.authService.refreshCurrentUser().pipe(
            map(() => null),
            catchError((error: HttpErrorResponse) => of(error))
          )
        ),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false))
      )
      .subscribe({
        next: (refreshError: HttpErrorResponse | null) => {
          this.saveSuccess.set(this.getSaveSuccessMessage());

          if (refreshError) {
            this.saveError.set(
              this.resolveError(
                refreshError,
                'Kayıt güncellendi ancak aktif kullanıcı yetkileri yenilenemedi.'
              )
            );
            return;
          }

          if (!this.authService.hasTaskAccess(this.page.id)) {
            void this.router.navigateByUrl('/dashboard');
          }
        },
        error: (error: HttpErrorResponse) => {
          this.saveError.set(this.resolveError(error, this.getSaveErrorMessage()));
        }
      });
  }

  protected goBack(): void {
    void this.router.navigateByUrl(`/docs/api/${this.page.id}`);
  }

  protected openCreate(): void {
    void this.router.navigateByUrl(`/docs/api/${this.page.id}/ekle`);
  }

  protected setEntitySearch(event: Event): void {
    this.entitySearch.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  protected setEntityStatusFilter(filter: SidebarStatusFilter): void {
    this.entityStatusFilter.set(filter);
  }

  protected setDetailSearch(event: Event): void {
    this.detailSearch.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  protected toggleSelectedOnly(): void {
    this.showSelectedOnly.update((value) => !value);
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  protected toggleUserAccessTree(): void {
    this.userAccessTreeOpen.update((v) => !v);
  }

  protected toggleWarehousePicker(): void {
    this.warehousePickerOpen.update((v) => !v);
  }

  protected setWarehouseQuery(event: Event): void {
    this.warehouseQuery.set((event.target as HTMLInputElement | null)?.value ?? '');
    this.warehousePickerOpen.set(true);
  }

  protected selectWarehouse(warehouse: WarehouseLookupItemDto): void {
    this.userControls.warehouseNo.setValue(String(warehouse.warehouseNo));
    this.userControls.warehouseName.setValue((warehouse.warehouseName ?? '').trim());
    this.userControls.warehouseNo.markAsDirty();
    this.userControls.warehouseName.markAsDirty();
    this.warehousePickerOpen.set(false);
    this.warehouseQuery.set('');
  }

  // Tek tıkla Genel Rol toggle
  protected toggleUserRole(roleId: string): void {
    const current = this.userControls.roleIds.value;
    const next = current.includes(roleId)
      ? current.filter((id) => id !== roleId)
      : [...current, roleId];

    this.userControls.roleIds.setValue(next);
    this.userControls.roleIds.markAsDirty();
    this.userControls.roleIds.markAsTouched();
  }

  protected isRoleAssigned(roleId: string): boolean {
    return this.userControls.roleIds.value.includes(roleId);
  }

  // Tek tıkla Web / Terminal Rol toggle
  protected toggleClientRole(clientType: IFurpaUserClientTypeApiDto, roleId: string): void {
    const control = this.clientRoleControls[clientType];
    const current = control.value;
    const next = current.includes(roleId)
      ? current.filter((id) => id !== roleId)
      : [...current, roleId];

    control.setValue(next);
    control.markAsDirty();
    control.markAsTouched();
    this.clientRoleError.set('');
    this.clientRoleSuccess.set('');
  }

  protected isClientRoleAssigned(clientType: IFurpaUserClientTypeApiDto, roleId: string): boolean {
    return this.clientRoleControls[clientType].value.includes(roleId);
  }

  protected hasUnsavedClientRoles(clientType: IFurpaUserClientTypeApiDto): boolean {
    return !this.areRoleSetsEqual(
      this.clientRoleControls[clientType].value,
      this.loadedClientRoleIds[clientType]
    );
  }

  protected copyGeneralRolesToClient(clientType: IFurpaUserClientTypeApiDto): void {
    const activeRoleIds = new Set(this.activeClientRoles().map((r) => r.id));
    const generalActive = this.userControls.roleIds.value.filter((id) => activeRoleIds.has(id));
    if (!generalActive.length) {
      this.clientRoleError.set('Önce yukarıdan en az bir aktif genel rol seçin.');
      return;
    }

    this.clientRoleControls[clientType].setValue([...generalActive]);
    this.clientRoleControls[clientType].markAsDirty();
    this.clientRoleError.set('');
    this.clientRoleSuccess.set('');
  }

  protected saveClientRoles(clientType: IFurpaUserClientTypeApiDto): void {
    const userId = this.activeUserId();
    const control = this.clientRoleControls[clientType];
    const roleIds = this.normalizeRoleIds(control.value);

    this.clientRoleError.set('');
    this.clientRoleSuccess.set('');

    if (!userId || this.clientRoleSaving()) return;

    if (!roleIds.length) {
      control.markAsTouched();
      this.clientRoleError.set(
        `${this.getClientTypeLabel(clientType)} için en az bir aktif rol seçin.`
      );
      return;
    }

    if (this.areRoleSetsEqual(roleIds, this.loadedClientRoleIds[clientType])) {
      this.clientRoleSuccess.set(
        `${this.getClientTypeLabel(clientType)} rollerinde değişiklik yok.`
      );
      return;
    }

    this.clientRoleSaving.set(clientType);
    this.kullaniciIslemleriService
      .assignUserClientRoles(userId, clientType, roleIds)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.clientRoleSaving.set(null))
      )
      .subscribe({
        next: (mappings: IFurpaUserClientRoleApiDto[]) => {
          this.applyClientRoleMappings(mappings ?? []);
          this.clientRoleSuccess.set(
            `${this.getClientTypeLabel(clientType)} rolleri güncellendi. Açık oturumlar yeniden giriş yapmalıdır.`
          );
        },
        error: (error: HttpErrorResponse) => {
          this.clientRoleError.set(
            this.resolveError(error, `${this.getClientTypeLabel(clientType)} rolleri kaydedilemedi.`)
          );
        }
      });
  }

  protected getClientTypeLabel(clientType: IFurpaUserClientTypeApiDto): string {
    return clientType === 'web' ? 'Web' : 'Terminal';
  }

  protected getPageTitle(): string {
    if (this.mode === 'roles') return 'Rol ve Yetki Yönetimi';
    if (this.mode === 'permissions') return 'Yetki Detayı';
    return 'Kullanıcı Detayı ve Rol Atama';
  }

  protected getUserDisplayName(user: IFurpaUserApiDto | null): string {
    if (!user) return '-';

    const fullName = [user.firstName, user.lastName]
      .filter((value): value is string => !!value?.trim())
      .join(' ')
      .trim();

    return fullName || user.username || '-';
  }

  protected getUserInitials(user: IFurpaUserApiDto | null): string {
    const name = this.getUserDisplayName(user);
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase('tr-TR');
    }
    return name.slice(0, 2).toLocaleUpperCase('tr-TR');
  }

  // Yetki ağacı accordion & toplu seçim
  protected isModuleCollapsed(moduleCode: string): boolean {
    if (this.detailSearch().trim()) return false;
    return this.collapsedModules().has(moduleCode);
  }

  protected toggleModuleCollapse(moduleCode: string): void {
    const next = new Set(this.collapsedModules());
    if (next.has(moduleCode)) {
      next.delete(moduleCode);
    } else {
      next.add(moduleCode);
    }
    this.collapsedModules.set(next);
  }

  protected toggleAllModulesCollapse(): void {
    const visible = this.visibleRolePermissionModules();
    if (this.allModulesCollapsed()) {
      this.collapsedModules.set(new Set());
      return;
    }
    this.collapsedModules.set(new Set(visible.map((v) => v.module.code)));
  }

  protected selectAllVisiblePermissions(checked: boolean): void {
    for (const moduleView of this.visibleRolePermissionModules()) {
      for (const menuView of moduleView.menus) {
        for (const action of menuView.actions) {
          if (!action.disabled) {
            action.selected = checked;
          }
        }
        this.refreshMenuSelection(menuView.menu);
      }
      this.refreshModuleSelection(moduleView.module);
    }
    this.commitRolePermissionModules();
  }

  protected toggleModule(module: RolePermissionModuleEditor, checked: boolean): void {
    for (const menu of module.menus) {
      for (const action of menu.actions) {
        if (!action.disabled) {
          action.selected = checked;
        }
      }
      this.refreshMenuSelection(menu);
    }

    this.refreshModuleSelection(module);
    this.commitRolePermissionModules();
  }

  protected toggleMenu(
    module: RolePermissionModuleEditor,
    menu: RolePermissionMenuEditor,
    checked: boolean
  ): void {
    for (const action of menu.actions) {
      if (!action.disabled) {
        action.selected = checked;
      }
    }

    this.refreshMenuSelection(menu);
    this.refreshModuleSelection(module);
    this.commitRolePermissionModules();
  }

  protected toggleAction(
    module: RolePermissionModuleEditor,
    menu: RolePermissionMenuEditor,
    action: RolePermissionActionEditor,
    checked: boolean
  ): void {
    if (!action.disabled) {
      action.selected = checked;
    }

    this.refreshMenuSelection(menu);
    this.refreshModuleSelection(module);
    this.commitRolePermissionModules();
  }

  protected countSelectedRolePermissions(): number {
    return this.rolePermissionModules().reduce((count, module) => count + module.selectedCount, 0);
  }

  protected countCatalogMenus(modules: IFurpaPermissionCatalogModuleApiDto[]): number {
    return modules.reduce((count, module) => count + (module.menus?.length ?? 0), 0);
  }

  protected countCatalogActions(modules: IFurpaPermissionCatalogModuleApiDto[]): number {
    return modules.reduce(
      (count, module) =>
        count +
        (module.menus ?? []).reduce(
          (menuCount, menu) => menuCount + (menu.actions?.length ?? 0),
          0
        ),
      0
    );
  }

  protected getVisibleCatalogModules(): IFurpaPermissionCatalogModuleApiDto[] {
    if (this.mode === 'users') {
      return this.selectedUser()?.modules ?? [];
    }

    if (this.mode === 'permissions') {
      const selectedPermissionCode = this.highlightedPermissionCode();

      if (!selectedPermissionCode) {
        return this.permissionCatalog();
      }

      return this.permissionCatalog().filter((module: IFurpaPermissionCatalogModuleApiDto) =>
        (module.menus ?? []).some((menu) =>
          (menu.actions ?? []).some((action) => action.permissionCode === selectedPermissionCode)
        )
      );
    }

    return [];
  }

  protected isCatalogActionHighlighted(permissionCode: string): boolean {
    return permissionCode === this.highlightedPermissionCode();
  }

  protected readonly trackByUser = (_index: number, user: IFurpaUserApiDto): string => user.id;
  protected readonly trackByRole = (_index: number, role: IFurpaRoleApiDto): string => role.id;
  protected readonly trackByPermission = (
    _index: number,
    permission: IFurpaPermissionListItemApiDto
  ): string => permission.id;
  protected readonly trackByModule = (_index: number, module: RolePermissionModuleView): string =>
    module.module.code;
  protected readonly trackByMenu = (_index: number, menu: RolePermissionMenuView): string =>
    menu.menu.code;
  protected readonly trackByAction = (_index: number, action: RolePermissionActionEditor): string =>
    action.permissionId ?? action.code;
  protected readonly trackByWarehouse = (
    index: number,
    warehouse: WarehouseLookupItemDto
  ): string => `${warehouse.warehouseNo}-${index}`;

  private loadWarehouseLookup(): void {
    this.aramaService
      .listAllWarehouses(200)
      .pipe(
        catchError(() => of([] as WarehouseLookupItemDto[])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((items: WarehouseLookupItemDto[]) => {
        const unique = new Map<number, WarehouseLookupItemDto>();
        for (const item of items ?? []) {
          if (Number.isFinite(item.warehouseNo) && !unique.has(item.warehouseNo)) {
            unique.set(item.warehouseNo, item);
          }
        }
        this.availableWarehouses.set(
          Array.from(unique.values()).sort((a, b) => a.warehouseNo - b.warehouseNo)
        );
      });
  }

  private hydrateUsers(preferredId?: string) {
    return this.kullaniciIslemleriService.listUsers().pipe(
      switchMap((users: IFurpaUserApiDto[]) =>
        this.kullaniciIslemleriService.listRoles().pipe(
          map((roles: IFurpaRoleApiDto[]) => {
            const sortedUsers = [...users].sort((left, right) =>
              this.getUserDisplayName(left).localeCompare(this.getUserDisplayName(right), 'tr')
            );
            const sortedRoles = [...roles].sort((left, right) =>
              (left.name ?? '').localeCompare(right.name ?? '', 'tr')
            );
            const nextId = this.resolveNextId(
              preferredId,
              this.activeUserId(),
              sortedUsers.map((user) => user.id)
            );

            this.users.set(sortedUsers);
            this.roles.set(sortedRoles);
            this.permissions.set([]);
            this.permissionCatalog.set([]);
            this.rolePermissionModules.set([]);
            this.activeUserId.set(nextId);
            this.patchUserForm(
              sortedUsers.find((user: IFurpaUserApiDto) => user.id === nextId) ?? null
            );
            if (nextId) {
              this.loadUserClientRoles(nextId);
            }
          })
        )
      )
    );
  }

  private hydrateRoles(preferredId?: string) {
    return this.kullaniciIslemleriService.listRoles().pipe(
      switchMap((roles: IFurpaRoleApiDto[]) =>
        this.kullaniciIslemleriService.listPermissionCatalog().pipe(
          switchMap((catalog: IFurpaPermissionCatalogModuleApiDto[]) =>
            this.kullaniciIslemleriService.listPermissions().pipe(
              map((permissions: IFurpaPermissionListItemApiDto[]) => {
                const sortedRoles = [...roles].sort((left, right) =>
                  (left.name ?? '').localeCompare(right.name ?? '', 'tr')
                );
                const sortedPermissions = [...permissions].sort((left, right) =>
                  (left.code ?? '').localeCompare(right.code ?? '', 'tr')
                );
                const nextId = this.resolveNextId(
                  preferredId,
                  this.activeRoleId(),
                  sortedRoles.map((role) => role.id)
                );

                this.users.set([]);
                this.roles.set(sortedRoles);
                this.permissions.set(sortedPermissions);
                this.permissionCatalog.set(catalog);
                this.activeRoleId.set(nextId);
                this.applySelectedRole(nextId);
              })
            )
          )
        )
      )
    );
  }

  private hydratePermissions(preferredId?: string) {
    return this.kullaniciIslemleriService.listPermissions().pipe(
      switchMap((permissions: IFurpaPermissionListItemApiDto[]) =>
        this.kullaniciIslemleriService.listPermissionCatalog().pipe(
          map((catalog: IFurpaPermissionCatalogModuleApiDto[]) => {
            const sortedPermissions = [...permissions].sort((left, right) =>
              (left.code ?? '').localeCompare(right.code ?? '', 'tr')
            );
            const nextId = this.resolveNextId(
              preferredId,
              this.activePermissionId(),
              sortedPermissions.map((permission) => permission.id)
            );

            this.users.set([]);
            this.roles.set([]);
            this.permissions.set(sortedPermissions);
            this.permissionCatalog.set(catalog);
            this.rolePermissionModules.set([]);
            this.activePermissionId.set(nextId);
            this.patchPermissionForm(
              sortedPermissions.find(
                (permission: IFurpaPermissionListItemApiDto) => permission.id === nextId
              ) ?? null
            );
          })
        )
      )
    );
  }

  private saveUser() {
    const user = this.selectedUser();
    if (!user) return of(null);

    const updateRequest: IFurpaUpdateUserRequestApiDto = {
      username: this.userControls.username.value.trim(),
      email: this.userControls.email.value.trim(),
      firstName: this.userControls.firstName.value.trim(),
      lastName: this.userControls.lastName.value.trim(),
      warehouseNo: this.userControls.warehouseNo.value.trim(),
      warehouseName: this.userControls.warehouseName.value.trim(),
      isActive: this.userControls.isActive.value,
      newPassword: this.normalizeOptionalText(this.userControls.newPassword.value)
    };
    const nextRoleIds = this.userControls.roleIds.value.filter(Boolean);
    const roleAssignRequest: IFurpaUserRoleAssignRequestApiDto = {
      roleIds: nextRoleIds
    };

    return this.kullaniciIslemleriService.updateUser(user.id, updateRequest).pipe(
      switchMap(() =>
        nextRoleIds.length > 0
          ? this.kullaniciIslemleriService.assignUserRoles(user.id, roleAssignRequest)
          : of(null)
      ),
      switchMap(() => this.hydrateUsers(user.id))
    );
  }

  private saveRole() {
    const role = this.selectedRole();
    if (!role) return of(null);

    const updateRequest: IFurpaSaveRoleRequestApiDto = {
      name: this.roleControls.name.value.trim(),
      description: this.normalizeOptionalText(this.roleControls.description.value),
      isActive: this.roleControls.isActive.value
    };
    const permissionIds = this.rolePermissionModules()
      .flatMap((module) => module.menus)
      .flatMap((menu) => menu.actions)
      .filter((action) => action.selected && !!action.permissionId)
      .map((action) => action.permissionId as string);

    return this.kullaniciIslemleriService.updateRole(role.id, updateRequest).pipe(
      switchMap(() =>
        permissionIds.length > 0
          ? this.kullaniciIslemleriService.assignRolePermissions(role.id, { permissionIds })
          : of(null)
      ),
      switchMap(() => this.hydrateRoles(role.id))
    );
  }

  private savePermission() {
    const permission = this.selectedPermission();
    if (!permission) return of(null);

    const updateRequest: IFurpaSavePermissionRequestApiDto = {
      code: this.permissionControls.code.value.trim(),
      name: this.permissionControls.name.value.trim(),
      description: this.normalizeOptionalText(this.permissionControls.description.value)
    };

    return this.kullaniciIslemleriService
      .updatePermission(permission.id, updateRequest)
      .pipe(switchMap(() => this.hydratePermissions(permission.id)));
  }

  private applySelectedRole(roleId: string | null): void {
    const role = this.roles().find((item: IFurpaRoleApiDto) => item.id === roleId) ?? null;
    this.patchRoleForm(role);
    const modules = role
      ? this.buildRolePermissionModules(
          this.permissionCatalog(),
          this.permissions(),
          role.permissions ?? []
        )
      : [];
    this.rolePermissionModules.set(modules);
    // İlk açılışta seçili yetkisi olmayan modülleri kapalı tutarak sayfayı kompakt bırak
    this.collapsedModules.set(
      new Set(modules.filter((m) => m.selectedCount === 0).map((m) => m.code))
    );
  }

  private buildRolePermissionModules(
    catalog: IFurpaPermissionCatalogModuleApiDto[],
    permissions: IFurpaPermissionListItemApiDto[],
    selectedPermissions: IFurpaPermissionListItemApiDto[]
  ): RolePermissionModuleEditor[] {
    const selectedPermissionCodes = new Set(
      (selectedPermissions ?? []).map((permission) => permission.code?.trim()).filter(Boolean)
    );

    return (catalog ?? []).map((module: IFurpaPermissionCatalogModuleApiDto) => {
      const menus = (module.menus ?? []).map((menu) => {
        const actions = (menu.actions ?? []).map((action) => {
          const permission = permissions.find(
            (item: IFurpaPermissionListItemApiDto) => item.code === action.permissionCode
          );

          return {
            permissionId: permission?.id ?? null,
            code: action.permissionCode || action.code,
            label: action.name || permission?.name || action.code,
            description: action.description ?? permission?.description ?? null,
            selected: selectedPermissionCodes.has(action.permissionCode),
            disabled: !permission?.id
          };
        });
        const editor: RolePermissionMenuEditor = {
          code: menu.code,
          label: menu.name || menu.code,
          selected: false,
          indeterminate: false,
          selectedCount: 0,
          actions
        };
        this.refreshMenuSelection(editor);
        return editor;
      });

      const moduleEditor: RolePermissionModuleEditor = {
        code: module.code,
        label: module.name || module.code,
        selected: false,
        indeterminate: false,
        selectedCount: 0,
        totalCount: 0,
        menus
      };
      this.refreshModuleSelection(moduleEditor);
      return moduleEditor;
    });
  }

  private patchUserForm(user: IFurpaUserApiDto | null): void {
    this.userForm.reset({
      username: user?.username ?? '',
      email: user?.email ?? '',
      firstName: user?.firstName ?? '',
      lastName: user?.lastName ?? '',
      warehouseNo: user?.warehouseNo ?? '',
      warehouseName: user?.warehouseName ?? '',
      isActive: user?.isActive ?? true,
      newPassword: '',
      roleIds: [...(user?.roles ?? [])]
        .map(
          (roleName) =>
            this.roles().find((role: IFurpaRoleApiDto) => role.name === roleName)?.id ?? ''
        )
        .filter(Boolean)
    });
  }

  private loadUserClientRoles(userId: string): void {
    this.clientRolesLoading.set(true);
    this.clientRoleError.set('');
    this.clientRoleSuccess.set('');
    this.resetClientRoleControls();

    this.kullaniciIslemleriService
      .getUserClientRoles(userId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (this.activeUserId() === userId) {
            this.clientRolesLoading.set(false);
          }
        })
      )
      .subscribe({
        next: (mappings: IFurpaUserClientRoleApiDto[]) => {
          if (this.activeUserId() === userId) {
            this.applyClientRoleMappings(mappings ?? []);
          }
        },
        error: (error: HttpErrorResponse) => {
          if (this.activeUserId() === userId) {
            this.clientRoleError.set(
              this.resolveError(error, 'Web ve terminal rol eşleşmeleri yüklenemedi.')
            );
          }
        }
      });
  }

  private applyClientRoleMappings(mappings: IFurpaUserClientRoleApiDto[]): void {
    const nextRoleIds: Record<IFurpaUserClientTypeApiDto, string[]> = {
      web: this.normalizeRoleIds(
        mappings.filter((item) => item.clientType === 'web').map((item) => item.roleId)
      ),
      terminal: this.normalizeRoleIds(
        mappings.filter((item) => item.clientType === 'terminal').map((item) => item.roleId)
      )
    };

    this.loadedClientRoleIds = nextRoleIds;
    this.clientRoleForm.reset({ web: [...nextRoleIds.web], terminal: [...nextRoleIds.terminal] });
  }

  private resetClientRoleControls(): void {
    this.loadedClientRoleIds = { web: [], terminal: [] };
    this.clientRoleForm.reset({ web: [], terminal: [] });
  }

  private normalizeRoleIds(roleIds: string[]): string[] {
    return [...new Set(roleIds.map((roleId) => roleId.trim()).filter(Boolean))].sort();
  }

  private areRoleSetsEqual(left: string[], right: string[]): boolean {
    const normalizedLeft = this.normalizeRoleIds(left);
    const normalizedRight = this.normalizeRoleIds(right);
    return (
      normalizedLeft.length === normalizedRight.length &&
      normalizedLeft.every((roleId, index) => roleId === normalizedRight[index])
    );
  }

  private patchRoleForm(role: IFurpaRoleApiDto | null): void {
    this.roleForm.reset({
      name: role?.name ?? '',
      description: role?.description ?? '',
      isActive: role?.isActive ?? true
    });
  }

  private patchPermissionForm(permission: IFurpaPermissionListItemApiDto | null): void {
    this.permissionForm.reset({
      code: permission?.code ?? '',
      name: permission?.name ?? '',
      description: permission?.description ?? ''
    });
  }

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

  private resolveNextId(
    preferredId: string | undefined | null,
    currentId: string | null,
    availableIds: string[]
  ): string | null {
    return (
      availableIds.find((id) => id === preferredId) ??
      availableIds.find((id) => id === currentId) ??
      availableIds[0] ??
      null
    );
  }

  private refreshMenuSelection(menu: RolePermissionMenuEditor): void {
    const enabled = menu.actions.filter((a) => !a.disabled);
    const selectedCount = menu.actions.filter((a) => a.selected).length;
    menu.selectedCount = selectedCount;
    menu.selected = enabled.length > 0 && enabled.every((a) => a.selected);
    menu.indeterminate = selectedCount > 0 && !menu.selected;
  }

  private refreshModuleSelection(module: RolePermissionModuleEditor): void {
    const totalCount = module.menus.reduce((sum, menu) => sum + menu.actions.length, 0);
    const selectedCount = module.menus.reduce((sum, menu) => sum + menu.selectedCount, 0);
    module.totalCount = totalCount;
    module.selectedCount = selectedCount;
    module.selected = module.menus.length > 0 && module.menus.every((menu) => menu.selected);
    module.indeterminate = selectedCount > 0 && !module.selected;
  }

  private commitRolePermissionModules(): void {
    this.rolePermissionModules.update((modules) => [...modules]);
  }

  private navigateToSelection(id: string): void {
    void this.router.navigate([], {
      relativeTo: this.activatedRoute,
      queryParams: { id },
      queryParamsHandling: 'merge'
    });
  }

  private getRequestedId(): string | null {
    return this.activatedRoute.snapshot.queryParamMap.get('id');
  }

  private clearSaveMessages(): void {
    this.saveError.set('');
    this.saveSuccess.set('');
  }

  private normalizeText(value: string | null | undefined): string {
    return value?.trim().toLocaleLowerCase('tr-TR') ?? '';
  }

  private normalizeOptionalText(value: string): string | null {
    const trimmedValue = value.trim();
    return trimmedValue ? trimmedValue : null;
  }

  private matchesQuery(value: string | null | undefined, query: string): boolean {
    return this.normalizeText(value).includes(query);
  }

  private getLoadErrorMessage(): string {
    switch (this.mode) {
      case 'roles':
        return 'Rol ve yetki kataloğu yüklenemedi.';
      case 'permissions':
        return 'Yetki detayları yüklenemedi.';
      default:
        return 'Kullanıcı detayları yüklenemedi.';
    }
  }

  private getSaveSuccessMessage(): string {
    switch (this.mode) {
      case 'roles':
        return 'Rol bilgileri ve yetki atamaları kaydedildi.';
      case 'permissions':
        return 'Yetki kaydı güncellendi.';
      default:
        return 'Kullanıcı bilgileri ve rolleri güncellendi.';
    }
  }

  private getSaveErrorMessage(): string {
    switch (this.mode) {
      case 'roles':
        return 'Rol kaydı güncellenemedi.';
      case 'permissions':
        return 'Yetki kaydı güncellenemedi.';
      default:
        return 'Kullanıcı kaydı güncellenemedi.';
    }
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
