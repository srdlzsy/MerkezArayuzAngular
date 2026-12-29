import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import type {
  IFurpaAuthResponseApiDto,
  IFurpaPermissionListItemApiDto,
  IFurpaRegisterRequestApiDto,
  IFurpaRoleApiDto,
  IFurpaSavePermissionRequestApiDto,
  IFurpaSaveRoleRequestApiDto,
  IFurpaUserRoleAssignRequestApiDto,
  WarehouseLookupItemDto
} from '@interfaces';
import { catchError, finalize, forkJoin, map, of, switchMap } from 'rxjs';

import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { KullaniciIslemleriService } from '../../../../../core/api/module-services/kullanici-islemleri.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { resolveHttpErrorMessage } from '../../../core/api-error.helpers';
import { injectDocsTaskContext } from '../../../core/task-permission-context';

type UserAdminPageMode = 'users' | 'roles' | 'permissions';

@Component({
  selector: 'app-kullanicilar-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './kullanicilar-create.component.html',
  styleUrl: './kullanicilar-create.component.scss'
})
export class KullanicilarCreateComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly aramaService = inject(AramaService);
  private readonly kullaniciIslemleriService = inject(KullaniciIslemleriService);
  private readonly docsTaskContext = injectDocsTaskContext();
  private readonly destroyRef = inject(DestroyRef);
  private warehouseSearchRequestId = 0;

  protected readonly pageId = this.docsTaskContext.taskId ?? 'kullanicilar';
  protected readonly page: DocsContentPage =
    DOCS_PAGES[this.pageId] ?? DOCS_PAGES['kullanicilar'];
  protected readonly mode: UserAdminPageMode = this.resolveMode(this.pageId);

  protected readonly availableRoles = signal<IFurpaRoleApiDto[]>([]);
  protected readonly roleQuery = signal('');
  protected readonly showPassword = signal(false);

  protected readonly availableWarehouses = signal<WarehouseLookupItemDto[]>([]);
  protected readonly searchedWarehouses = signal<WarehouseLookupItemDto[] | null>(null);
  protected readonly warehouseQuery = signal('');
  protected readonly warehouseListOpen = signal(false);
  protected readonly warehouseLoading = signal(false);
  protected readonly warehouseError = signal('');

  protected readonly permissions = signal<IFurpaPermissionListItemApiDto[]>([]);
  protected readonly loadingDependencies = signal(false);
  protected readonly dependencyError = signal('');
  protected readonly submitting = signal(false);
  protected readonly submitError = signal('');
  protected readonly submitSuccess = signal('');
  protected readonly createdEntityId = signal<string | null>(null);
  protected readonly pageHeading = computed(() => this.resolvePageHeading());

  protected readonly filteredRoles = computed(() => {
    const query = this.roleQuery().trim().toLocaleLowerCase('tr-TR');
    const roles = this.availableRoles();
    if (!query) return roles;
    return roles.filter(
      (role) =>
        (role.name ?? '').toLocaleLowerCase('tr-TR').includes(query) ||
        (role.description ?? '').toLocaleLowerCase('tr-TR').includes(query)
    );
  });

  protected readonly filteredWarehouses = computed(() => {
    const query = this.warehouseQuery().trim().toLocaleLowerCase('tr-TR');
    const source = this.searchedWarehouses() ?? this.availableWarehouses();

    if (!query) {
      return source;
    }

    return source.filter((warehouse) => {
      const noText = String(warehouse.warehouseNo ?? '').toLocaleLowerCase('tr-TR');
      const nameText = (warehouse.warehouseName ?? '').toLocaleLowerCase('tr-TR');
      const locationText = `${warehouse.district ?? ''} ${warehouse.province ?? ''}`.toLocaleLowerCase('tr-TR');
      return noText.includes(query) || nameText.includes(query) || locationText.includes(query);
    });
  });

  protected readonly userControls = {
    username: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(50)]
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(200)]
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6), Validators.maxLength(200)]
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
    roleIds: new FormControl<string[]>([], { nonNullable: true })
  };
  protected readonly userForm = new FormGroup(this.userControls);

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
    this.loadDependencies();
  }

  protected submit(): void {
    if (this.submitting()) {
      return;
    }

    const activeForm =
      this.mode === 'users'
        ? this.userForm
        : this.mode === 'roles'
          ? this.roleForm
          : this.permissionForm;

    if (activeForm.invalid) {
      activeForm.markAllAsTouched();
      this.submitError.set('Lütfen zorunlu alanları eksiksiz ve geçerli doldurun.');
      return;
    }

    this.submitError.set('');
    this.submitSuccess.set('');
    this.createdEntityId.set(null);
    this.submitting.set(true);

    const request$ =
      this.mode === 'users'
        ? this.createUser()
        : this.mode === 'roles'
          ? this.kullaniciIslemleriService.createRole(this.buildRoleRequest()).pipe(
              map((role: IFurpaRoleApiDto) => role?.id ?? null)
            )
          : this.kullaniciIslemleriService.createPermission(this.buildPermissionRequest()).pipe(
              map((permission: IFurpaPermissionListItemApiDto) => permission?.id ?? null)
            );

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false))
      )
      .subscribe({
        next: (createdId: string | null) => {
          this.createdEntityId.set(createdId);
          this.submitSuccess.set(this.getSuccessMessage());
          this.resetActiveForm();

          if (this.mode !== 'users') {
            this.loadDependencies();
          }
        },
        error: (error: HttpErrorResponse) => {
          this.submitError.set(this.resolveErrorMessage(error, this.getSubmitErrorMessage()));
        }
      });
  }

  protected goBack(): void {
    void this.router.navigateByUrl(`/docs/api/${this.page.id}`);
  }

  protected openCreatedDetail(): void {
    const id = this.createdEntityId();
    if (!id) return;
    void this.router.navigate([`/docs/api/${this.page.id}/detay`], { queryParams: { id } });
  }

  protected getCreatedDetailLabel(): string {
    if (this.mode === 'roles') return 'Yetkilerini Ata';
    if (this.mode === 'users') return 'Kullanıcı Detayını Aç';
    return 'Yetki Detayını Aç';
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  protected setRoleQuery(event: Event): void {
    this.roleQuery.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  protected toggleRole(roleId: string): void {
    const current = this.userControls.roleIds.value;
    const next = current.includes(roleId)
      ? current.filter((id) => id !== roleId)
      : [...current, roleId];

    this.userControls.roleIds.setValue(next);
    this.userControls.roleIds.markAsDirty();
    this.userControls.roleIds.markAsTouched();
  }

  protected clearSelectedRoles(): void {
    this.userControls.roleIds.setValue([]);
    this.userControls.roleIds.markAsDirty();
  }

  protected isRoleSelected(roleId: string): boolean {
    return this.userControls.roleIds.value.includes(roleId);
  }

  protected selectedRoleCount(): number {
    return this.userControls.roleIds.value.length;
  }

  protected onWarehouseQueryInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value ?? '';
    this.warehouseQuery.set(value);
    this.searchedWarehouses.set(null);
    this.warehouseError.set('');

    if (value.trim()) {
      this.warehouseListOpen.set(true);
    }
  }

  protected toggleWarehouseList(): void {
    const nextOpen = !this.warehouseListOpen();
    this.warehouseListOpen.set(nextOpen);

    if (nextOpen && !this.availableWarehouses().length && !this.warehouseLoading()) {
      this.searchWarehouses();
    }
  }

  protected closeWarehouseList(): void {
    this.warehouseListOpen.set(false);
  }

  protected searchWarehouses(): void {
    const query = this.warehouseQuery().trim();
    const numericNo = /^\d+$/.test(query) ? Number(query) : undefined;
    const searchText = numericNo === undefined ? query || undefined : undefined;

    if (searchText && searchText.length < 2) {
      this.warehouseListOpen.set(true);
      this.warehouseError.set('Sunucuda aramak için en az 2 karakter veya depo no girin.');
      return;
    }

    const requestId = ++this.warehouseSearchRequestId;
    this.warehouseLoading.set(true);
    this.warehouseError.set('');
    this.warehouseListOpen.set(true);

    this.aramaService
      .searchWarehouses(searchText, 200, numericNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.warehouseSearchRequestId) {
            this.warehouseLoading.set(false);
          }
        })
      )
      .subscribe({
        next: (items: WarehouseLookupItemDto[]) => {
          if (requestId !== this.warehouseSearchRequestId) {
            return;
          }

          const normalized = this.normalizeWarehouses(items ?? []);

          if (!query) {
            this.availableWarehouses.set(normalized);
            this.searchedWarehouses.set(null);
          } else {
            this.searchedWarehouses.set(normalized);
          }

          if (!normalized.length) {
            this.warehouseError.set('Aramaya uygun depo bulunamadı.');
          }
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.warehouseSearchRequestId) {
            return;
          }

          this.warehouseError.set(this.resolveErrorMessage(error, 'Depo listesi alınamadı.'));
        }
      });
  }

  protected selectWarehouse(warehouse: WarehouseLookupItemDto): void {
    const warehouseNo = String(warehouse.warehouseNo);
    const warehouseName = (warehouse.warehouseName ?? '').trim();

    this.userControls.warehouseNo.setValue(warehouseNo);
    this.userControls.warehouseName.setValue(warehouseName);
    this.userControls.warehouseNo.markAsDirty();
    this.userControls.warehouseName.markAsDirty();
    this.warehouseQuery.set(`${warehouseNo} - ${warehouseName}`);
    this.searchedWarehouses.set(null);
    this.warehouseError.set('');
    this.warehouseListOpen.set(false);
  }

  protected clearSelectedWarehouse(): void {
    this.userControls.warehouseNo.setValue('');
    this.userControls.warehouseName.setValue('');
    this.warehouseQuery.set('');
    this.searchedWarehouses.set(null);
    this.warehouseError.set('');
  }

  protected isWarehouseSelected(warehouse: WarehouseLookupItemDto): boolean {
    return this.userControls.warehouseNo.value.trim() === String(warehouse.warehouseNo);
  }

  protected formatWarehouseLocation(warehouse: WarehouseLookupItemDto): string {
    return [warehouse.district?.trim(), warehouse.province?.trim()].filter(Boolean).join(' / ');
  }

  protected readonly trackByWarehouse = (
    index: number,
    warehouse: WarehouseLookupItemDto
  ): string => `${warehouse.warehouseNo}-${index}`;

  protected readonly trackByRole = (_index: number, role: IFurpaRoleApiDto): string => role.id;

  private loadDependencies(): void {
    if (this.loadingDependencies()) {
      return;
    }

    this.loadingDependencies.set(true);
    this.dependencyError.set('');

    const request$ =
      this.mode === 'users'
        ? forkJoin({
            roles: this.kullaniciIslemleriService.listRoles(),
            warehouses: this.aramaService.listAllWarehouses(200).pipe(
              catchError(() => {
                this.warehouseError.set(
                  'Depolar otomatik yüklenemedi; arama butonuyla tekrar deneyebilirsiniz.'
                );
                return of([] as WarehouseLookupItemDto[]);
              })
            )
          }).pipe(
            map(({ roles, warehouses }: { roles: IFurpaRoleApiDto[]; warehouses: WarehouseLookupItemDto[] }) => ({
              roles,
              warehouses,
              permissions: [] as IFurpaPermissionListItemApiDto[]
            }))
          )
        : this.mode === 'permissions'
          ? this.kullaniciIslemleriService.listPermissions().pipe(
              map((permissions: IFurpaPermissionListItemApiDto[]) => ({
                roles: [] as IFurpaRoleApiDto[],
                warehouses: [] as WarehouseLookupItemDto[],
                permissions
              }))
            )
          : of({
              roles: [] as IFurpaRoleApiDto[],
              warehouses: [] as WarehouseLookupItemDto[],
              permissions: [] as IFurpaPermissionListItemApiDto[]
            });

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingDependencies.set(false))
      )
      .subscribe({
        next: ({
          roles,
          warehouses,
          permissions
        }: {
          roles: IFurpaRoleApiDto[];
          warehouses: WarehouseLookupItemDto[];
          permissions: IFurpaPermissionListItemApiDto[];
        }) => {
          this.availableRoles.set(
            [...roles].sort((left, right) => (left.name ?? '').localeCompare(right.name ?? '', 'tr'))
          );
          this.availableWarehouses.set(this.normalizeWarehouses(warehouses ?? []));
          this.permissions.set(
            [...permissions].sort((left, right) => (left.code ?? '').localeCompare(right.code ?? '', 'tr'))
          );
        },
        error: (error: HttpErrorResponse) => {
          this.availableRoles.set([]);
          this.permissions.set([]);
          this.dependencyError.set(this.resolveErrorMessage(error, this.getDependencyErrorMessage()));
        }
      });
  }

  private createUser() {
    const request = this.buildUserRequest();
    const selectedRoleIds = this.userControls.roleIds.value.filter(Boolean);

    return this.kullaniciIslemleriService.registerUser<IFurpaAuthResponseApiDto>(request).pipe(
      switchMap((response: IFurpaAuthResponseApiDto) => {
        const createdUserId = response?.user?.id ?? null;

        if (!createdUserId || selectedRoleIds.length === 0) {
          return of(createdUserId);
        }

        const assignRequest: IFurpaUserRoleAssignRequestApiDto = {
          roleIds: selectedRoleIds
        };

        return this.kullaniciIslemleriService
          .assignUserRoles(createdUserId, assignRequest)
          .pipe(map(() => createdUserId));
      })
    );
  }

  private buildUserRequest(): IFurpaRegisterRequestApiDto {
    const rawValue = this.userForm.getRawValue();

    return {
      username: rawValue.username.trim(),
      email: rawValue.email.trim(),
      password: rawValue.password,
      firstName: rawValue.firstName.trim(),
      lastName: rawValue.lastName.trim(),
      warehouseNo: rawValue.warehouseNo.trim(),
      warehouseName: rawValue.warehouseName.trim()
    };
  }

  private buildRoleRequest(): IFurpaSaveRoleRequestApiDto {
    const rawValue = this.roleForm.getRawValue();

    return {
      name: rawValue.name.trim(),
      description: this.normalizeOptionalText(rawValue.description),
      isActive: rawValue.isActive
    };
  }

  private buildPermissionRequest(): IFurpaSavePermissionRequestApiDto {
    const rawValue = this.permissionForm.getRawValue();

    return {
      code: rawValue.code.trim(),
      name: rawValue.name.trim(),
      description: this.normalizeOptionalText(rawValue.description)
    };
  }

  private resetActiveForm(): void {
    switch (this.mode) {
      case 'roles':
        this.roleForm.reset({
          name: '',
          description: '',
          isActive: true
        });
        break;
      case 'permissions':
        this.permissionForm.reset({
          code: '',
          name: '',
          description: ''
        });
        break;
      default:
        this.userForm.reset({
          username: '',
          email: '',
          password: '',
          firstName: '',
          lastName: '',
          warehouseNo: '',
          warehouseName: '',
          roleIds: []
        });
        this.showPassword.set(false);
        this.roleQuery.set('');
        this.warehouseQuery.set('');
        this.searchedWarehouses.set(null);
        this.warehouseListOpen.set(false);
        this.warehouseError.set('');
        break;
    }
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

  private resolvePageHeading(): string {
    switch (this.mode) {
      case 'roles':
        return 'Yeni Rol Oluştur';
      case 'permissions':
        return 'Yeni Yetki Oluştur';
      default:
        return 'Yeni Kullanıcı Oluştur';
    }
  }

  private getSuccessMessage(): string {
    switch (this.mode) {
      case 'roles':
        return 'Rol başarıyla oluşturuldu. İsterseniz hemen yetkilerini atayabilirsiniz.';
      case 'permissions':
        return 'Yetki kaydı başarıyla oluşturuldu.';
      default:
        return 'Kullanıcı başarıyla oluşturuldu. İsterseniz detayından web/terminal rollerini ayarlayabilirsiniz.';
    }
  }

  private getSubmitErrorMessage(): string {
    switch (this.mode) {
      case 'roles':
        return 'Rol oluşturulurken beklenmeyen bir hata oluştu.';
      case 'permissions':
        return 'Yetki oluşturulurken beklenmeyen bir hata oluştu.';
      default:
        return 'Kullanıcı oluşturulurken beklenmeyen bir hata oluştu.';
    }
  }

  private getDependencyErrorMessage(): string {
    switch (this.mode) {
      case 'permissions':
        return 'Yetki listesi yüklenemedi.';
      case 'users':
        return 'Rol listesi yüklenemedi.';
      default:
        return 'Gerekli destek verileri yüklenemedi.';
    }
  }

  private normalizeWarehouses(items: WarehouseLookupItemDto[]): WarehouseLookupItemDto[] {
    const unique = new Map<number, WarehouseLookupItemDto>();

    for (const item of items) {
      if (!Number.isFinite(item.warehouseNo) || unique.has(item.warehouseNo)) {
        continue;
      }

      unique.set(item.warehouseNo, item);
    }

    return Array.from(unique.values()).sort((left, right) => left.warehouseNo - right.warehouseNo);
  }

  private normalizeOptionalText(value: string): string | null {
    const trimmedValue = value.trim();
    return trimmedValue ? trimmedValue : null;
  }

  private resolveErrorMessage(error: HttpErrorResponse, fallback: string): string {
    return resolveHttpErrorMessage(error, fallback);
  }
}
