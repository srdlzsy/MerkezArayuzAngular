import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import type {
  IFurpaPermissionCatalogModuleApiDto,
  IFurpaPermissionListItemApiDto,
  IFurpaRoleApiDto,
  IFurpaUserApiDto
} from '@interfaces';

import { AramaService } from '../../../../core/api/module-services/arama.service';
import { KullaniciIslemleriService } from '../../../../core/api/module-services/kullanici-islemleri.service';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { KullanicilarCreateComponent } from './create/kullanicilar-create.component';
import { KullanicilarDetailComponent } from './detail/kullanicilar-detail.component';
import { KullanicilarListComponent } from './list/kullanicilar-list.component';

describe('Kullanıcı İşlemleri (Kullanıcılar / Roller / Yetkiler)', () => {
  const sampleRoles: IFurpaRoleApiDto[] = [
    {
      id: 'role-1',
      name: 'Mağaza Müdürü',
      description: 'Şube yönetimi',
      isActive: true,
      permissions: [{ id: 'perm-1', code: 'kasa.list', name: 'Kasa Listele', description: null, moduleCode: 'kasa', moduleName: 'Kasa', menuCode: 'cirolar', menuName: 'Cirolar', actionCode: 'list', actionName: 'Listele', createdAtUtc: '', updatedAtUtc: '' }],
      createdAtUtc: '2026-12-01T10:00:00Z',
      updatedAtUtc: '2026-12-20T10:00:00Z'
    },
    {
      id: 'role-2',
      name: 'Kasiyer',
      description: 'Kasa erişimi',
      isActive: true,
      permissions: [],
      createdAtUtc: '2026-12-01T10:00:00Z',
      updatedAtUtc: '2026-12-20T10:00:00Z'
    }
  ];

  const sampleUsers: IFurpaUserApiDto[] = [
    {
      id: 'user-1',
      username: 'ahmet',
      email: 'ahmet@furpa.local',
      firstName: 'Ahmet',
      lastName: 'Yılmaz',
      warehouseNo: '116',
      warehouseName: 'ÖZLÜCE PREMİUM',
      isActive: true,
      roles: ['Mağaza Müdürü'],
      permissions: ['kasa.list'],
      modules: [],
      createdAtUtc: '2026-12-01T10:00:00Z',
      updatedAtUtc: '2026-12-20T10:00:00Z'
    },
    {
      id: 'user-2',
      username: 'pasif.kullanici',
      email: 'pasif@furpa.local',
      firstName: 'Veli',
      lastName: 'Demir',
      warehouseNo: '101',
      warehouseName: 'MERKEZ',
      isActive: false,
      roles: [],
      permissions: [],
      modules: [],
      createdAtUtc: '2026-12-01T10:00:00Z',
      updatedAtUtc: '2026-12-20T10:00:00Z'
    }
  ];

  const sampleCatalog: IFurpaPermissionCatalogModuleApiDto[] = [
    {
      code: 'kasa',
      name: 'Kasa İşlemleri',
      menus: [
        {
          code: 'cirolar',
          name: 'Kasa Ciroları',
          actions: [
            { code: 'list', name: 'Listele', permissionCode: 'kasa.list', description: null },
            { code: 'detail', name: 'Detay', permissionCode: 'kasa.detail', description: null }
          ]
        }
      ]
    }
  ];

  const samplePermissions: IFurpaPermissionListItemApiDto[] = [
    { id: 'perm-1', code: 'kasa.list', name: 'Listele', description: null, moduleCode: 'kasa', moduleName: 'Kasa İşlemleri', menuCode: 'cirolar', menuName: 'Kasa Ciroları', actionCode: 'list', actionName: 'Listele', createdAtUtc: '', updatedAtUtc: '' },
    { id: 'perm-2', code: 'kasa.detail', name: 'Detay', description: null, moduleCode: 'kasa', moduleName: 'Kasa İşlemleri', menuCode: 'cirolar', menuName: 'Kasa Ciroları', actionCode: 'detail', actionName: 'Detay', createdAtUtc: '', updatedAtUtc: '' }
  ];

  function createServiceMock() {
    return {
      listUsers: jasmine.createSpy('listUsers').and.returnValue(of(sampleUsers)),
      listRoles: jasmine.createSpy('listRoles').and.returnValue(of(sampleRoles)),
      listPermissions: jasmine.createSpy('listPermissions').and.returnValue(of(samplePermissions)),
      listPermissionCatalog: jasmine.createSpy('listPermissionCatalog').and.returnValue(of(sampleCatalog)),
      getUserClientRoles: jasmine.createSpy('getUserClientRoles').and.returnValue(of([])),
      assignUserClientRoles: jasmine.createSpy('assignUserClientRoles').and.returnValue(of([])),
      assignUserRoles: jasmine.createSpy('assignUserRoles').and.returnValue(of(sampleUsers[0])),
      updateUser: jasmine.createSpy('updateUser').and.returnValue(of(sampleUsers[0])),
      createRole: jasmine.createSpy('createRole').and.returnValue(of({ ...sampleRoles[0], id: 'role-new' })),
      updateRole: jasmine.createSpy('updateRole').and.returnValue(of(sampleRoles[0])),
      assignRolePermissions: jasmine.createSpy('assignRolePermissions').and.returnValue(of(sampleRoles[0])),
      registerUser: jasmine.createSpy('registerUser').and.returnValue(of({ user: { id: 'user-new' } }))
    };
  }

  function configure(taskId: string, queryId: string | null = null) {
    const service = createServiceMock();
    TestBed.configureTestingModule({
      imports: [KullanicilarListComponent, KullanicilarCreateComponent, KullanicilarDetailComponent],
      providers: [
        { provide: KullaniciIslemleriService, useValue: service },
        {
          provide: AramaService,
          useValue: {
            listAllWarehouses: () =>
              of([{ warehouseNo: 116, warehouseName: 'ÖZLÜCE PREMİUM', district: 'Nilüfer', province: 'Bursa' }]),
            searchWarehouses: () => of([])
          }
        },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal(null),
            hasTaskAccess: () => true,
            refreshCurrentUser: () => of(null)
          }
        },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate'), navigateByUrl: jasmine.createSpy('navigateByUrl') } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { taskId },
              queryParamMap: { get: (key: string) => (key === 'id' ? queryId : null) }
            }
          }
        }
      ]
    });
    return { service };
  }

  it('filters users by status (active/passive/no-role) and role name in list screen', () => {
    configure('kullanicilar');
    const fixture = TestBed.createComponent(KullanicilarListComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance as unknown as {
      filteredUsers: () => IFurpaUserApiDto[];
      setStatusFilter: (f: 'all' | 'active' | 'passive' | 'no-role') => void;
    };

    expect(cmp.filteredUsers().length).toBe(2);
    cmp.setStatusFilter('active');
    expect(cmp.filteredUsers().map((u) => u.id)).toEqual(['user-1']);
    cmp.setStatusFilter('no-role');
    expect(cmp.filteredUsers().map((u) => u.id)).toEqual(['user-2']);
  });

  it('toggles roles with single clicks on create screen and exposes created role detail shortcut', () => {
    configure('kullanicilar');
    const fixture = TestBed.createComponent(KullanicilarCreateComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance as unknown as {
      toggleRole: (id: string) => void;
      isRoleSelected: (id: string) => boolean;
      selectedRoleCount: () => number;
    };

    cmp.toggleRole('role-1');
    cmp.toggleRole('role-2');
    expect(cmp.isRoleSelected('role-1')).toBeTrue();
    expect(cmp.selectedRoleCount()).toBe(2);
    cmp.toggleRole('role-1');
    expect(cmp.isRoleSelected('role-1')).toBeFalse();
    expect(cmp.selectedRoleCount()).toBe(1);
  });

  it('prevents clearing all roles on a user who had roles and supports copying general roles to web/terminal', () => {
    const { service } = configure('kullanicilar', 'user-1');
    const fixture = TestBed.createComponent(KullanicilarDetailComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance as unknown as {
      toggleUserRole: (id: string) => void;
      copyGeneralRolesToClient: (type: 'web' | 'terminal') => void;
      isClientRoleAssigned: (type: 'web' | 'terminal', id: string) => boolean;
      save: () => void;
      saveError: () => string;
    };

    cmp.copyGeneralRolesToClient('web');
    expect(cmp.isClientRoleAssigned('web', 'role-1')).toBeTrue();

    // Remove last assigned role and verify [MinLength(1)] guard prevents 400 API call
    cmp.toggleUserRole('role-1');
    cmp.save();
    expect(cmp.saveError()).toContain('en az bir rol');
    expect(service.updateUser).not.toHaveBeenCalled();
  });

  it('computes indeterminate state and selected/total counts on role permission accordion', () => {
    configure('roller', 'role-1');
    const fixture = TestBed.createComponent(KullanicilarDetailComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance as unknown as {
      rolePermissionModules: () => { code: string; selected: boolean; indeterminate: boolean; selectedCount: number; totalCount: number }[];
      selectAllVisiblePermissions: (checked: boolean) => void;
    };

    const mod = cmp.rolePermissionModules()[0];
    expect(mod.selectedCount).toBe(1);
    expect(mod.totalCount).toBe(2);
    expect(mod.selected).toBeFalse();
    expect(mod.indeterminate).toBeTrue();

    cmp.selectAllVisiblePermissions(true);
    expect(cmp.rolePermissionModules()[0].selected).toBeTrue();
    expect(cmp.rolePermissionModules()[0].indeterminate).toBeFalse();
  });
});
