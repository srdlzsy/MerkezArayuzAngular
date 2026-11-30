import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import type {
  IFurpaPermissionListItemApiDto,
  IFurpaAuthResponseApiDto,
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
  protected readonly pageHeading = computed(() => this.resolvePageHeading());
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
    username: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6)]
    }),
    firstName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    lastName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    warehouseNo: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    warehouseName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    roleIds: new FormControl<string[]>([], { nonNullable: true })
  };
  protected readonly userForm = new FormGroup(this.userControls);

  protected readonly roleControls = {
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(50)] }),
    isActive: new FormControl(true, { nonNullable: true })
  };
  protected readonly roleForm = new FormGroup(this.roleControls);

  protected readonly permissionControls = {
    code: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(50)] })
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
      return;
    }

    this.submitError.set('');
    this.submitSuccess.set('');
    this.submitting.set(true);

    const request$ =
      this.mode === 'users'
        ? this.createUser()
        : this.mode === 'roles'
          ? this.kullaniciIslemleriService.createRole(this.buildRoleRequest())
          : this.kullaniciIslemleriService.createPermission(this.buildPermissionRequest());

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false))
      )
      .subscribe({
        next: () => {
          this.submitSuccess.set(this.getSuccessMessage());
          this.resetActiveForm();

          if (this.mode === 'users') {
            return;
          }

          this.loadDependencies();
        },
        error: (error: HttpErrorResponse) => {
          this.submitError.set(this.resolveErrorMessage(error, this.getSubmitErrorMessage()));
        }
      });
  }

  protected goBack(): void {
    void this.router.navigateByUrl(`/docs/api/${this.page.id}`);
  }

  protected onRoleSelectionChange(event: Event): void {
    const selectedRoleIds = Array.from(
      (event.target as HTMLSelectElement).selectedOptions,
      (option) => option.value.trim()
    ).filter(Boolean);

    this.userControls.roleIds.setValue(selectedRoleIds);
    this.userControls.roleIds.markAsDirty();
    this.userControls.roleIds.markAsTouched();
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
    const searchText = numericNo === undefined ? (query || undefined) : undefined;

    if (searchText && searchText.length < 2) {
      this.warehouseListOpen.set(true);
      this.warehouseError.set('Sunucuda aramak icin en az 2 karakter veya depo no girin.');
      return;
    }

    const requestId = ++this.warehouseSearchRequestId;
    this.warehouseLoading.set(true);
    this.warehouseError.set('');
    this.warehouseListOpen.set(true);

    this.aramaService
      .searchWarehouses(searchText, 100, numericNo)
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
            this.warehouseError.set('Aramaya uygun depo bulunamadi.');
          }
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.warehouseSearchRequestId) {
            return;
          }

          this.warehouseError.set(this.resolveErrorMessage(error, 'Depo listesi alinamadi.'));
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

  protected suggestedPermissionCode(): string {
    const code = this.permissionControls.code.value.trim();

    if (!code) {
      return '-';
    }

    return code;
  }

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
            warehouses: this.aramaService.listAllWarehouses(100).pipe(
              catchError(() => {
                this.warehouseError.set('Depolar otomatik yuklenemedi; arama butonuyla tekrar deneyebilirsiniz.');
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

    return this.kullaniciIslemleriService.registerUser(request).pipe(
      switchMap((response: IFurpaAuthResponseApiDto) => {
        if (selectedRoleIds.length === 0) {
          return of(response);
        }

        const assignRequest: IFurpaUserRoleAssignRequestApiDto = {
          roleIds: selectedRoleIds
        };

        return this.kullaniciIslemleriService.assignUserRoles(
          response.user.id,
          assignRequest
        );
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
        return 'Rol Olustur';
      case 'permissions':
        return 'Yetki Olustur';
      default:
        return 'Kullanici Olustur';
    }
  }

  private getSuccessMessage(): string {
    switch (this.mode) {
      case 'roles':
        return 'Rol basariyla olusturuldu.';
      case 'permissions':
        return 'Yetki basariyla olusturuldu.';
      default:
        return 'Kullanici basariyla olusturuldu.';
    }
  }

  private getSubmitErrorMessage(): string {
    switch (this.mode) {
      case 'roles':
        return 'Rol olusturulurken beklenmeyen bir hata olustu.';
      case 'permissions':
        return 'Yetki olusturulurken beklenmeyen bir hata olustu.';
      default:
        return 'Kullanici olusturulurken beklenmeyen bir hata olustu.';
    }
  }

  private getDependencyErrorMessage(): string {
    switch (this.mode) {
      case 'permissions':
        return 'Yetki listesi yuklenemedi.';
      case 'users':
        return 'Rol listesi yuklenemedi.';
      default:
        return 'Gerekli destek verileri yuklenemedi.';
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
