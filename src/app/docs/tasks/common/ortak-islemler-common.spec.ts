import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import type { AnnouncementDto, FeedbackItemDto, WarehouseLookupItemDto } from '@interfaces';

import { AramaService } from '../../../core/api/module-services/arama.service';
import { OrtakIslemlerService } from '../../../core/api/module-services/ortak-islemler.service';
import { AuthService } from '../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { DuyurularListComponent } from './duyurular/list/duyurular-list.component';
import { SikayetOneriListComponent } from './sikayet-oneri/list/sikayet-oneri-list.component';

function createMockAnnouncement(partial: Partial<AnnouncementDto> = {}): AnnouncementDto {
  return {
    id: 'ann-1',
    title: 'Kampanya Duyurusu',
    message: 'Hafta sonu indirimleri başladı.',
    priority: 'Urgent',
    priorityName: 'Acil',
    status: 'Published',
    statusName: 'Yayında',
    targetType: 'AllWarehouses',
    targetTypeName: 'Tüm Depolar',
    targetWarehouseNos: [],
    targetUserIds: [],
    targetUsers: [],
    startsAtUtc: '2026-12-29T06:00:00Z',
    expiresAtUtc: null,
    createdAtUtc: '2026-12-29T06:00:00Z',
    updatedAtUtc: null,
    archivedAtUtc: null,
    createdByUserId: 'u-1',
    createdByUsername: 'merkez',
    createdByFullName: 'Merkez Yönetici',
    readCount: 15,
    readSummary: {
      readCount: 15,
      targetUserCount: 30,
      unreadCount: 15,
      lastReadAtUtc: '2026-12-29T09:00:00Z'
    },
    readReceipts: [],
    isReadByCurrentUser: false,
    readAtUtc: null,
    ...partial
  } as AnnouncementDto;
}

function createMockFeedback(partial: Partial<FeedbackItemDto> = {}): FeedbackItemDto {
  return {
    id: 'fb-1',
    type: 'Complaint',
    typeName: 'Şikayet',
    priority: 'High',
    priorityName: 'Yüksek',
    status: 'New',
    statusName: 'Yeni',
    title: 'Barkod yazıcı sorunu',
    message: 'Kasa 2 barkod yazıcısı kağıt sıkıştırıyor.',
    warehouseNo: 165,
    warehouseName: 'EMEK 2',
    createdByUserId: 'u-2',
    createdByUsername: 'emek2',
    createdByFullName: 'Emek 2 Şube',
    createdAtUtc: '2026-12-29T08:00:00Z',
    readAtUtc: null,
    closedAtUtc: null,
    adminNote: 'Teknik ekip yönlendirildi.',
    ...partial
  } as FeedbackItemDto;
}

describe('Ortak İşlemler (Duyurular & Şikayet/Öneri)', () => {
  describe('DuyurularListComponent', () => {
    let ortakServiceSpy: jasmine.SpyObj<OrtakIslemlerService>;
    let aramaServiceSpy: jasmine.SpyObj<AramaService>;
    let confirmDialogSpy: jasmine.SpyObj<AppConfirmDialogService>;

    beforeEach(async () => {
      ortakServiceSpy = jasmine.createSpyObj<OrtakIslemlerService>('OrtakIslemlerService', [
        'getAnnouncementManagementItems',
        'getAnnouncementManagementDetail',
        'getAnnouncementReadReceipts',
        'createAnnouncement',
        'updateAnnouncement',
        'archiveAnnouncement',
        'searchAnnouncementTargetUsers'
      ]);
      aramaServiceSpy = jasmine.createSpyObj<AramaService>('AramaService', ['listAllWarehouses']);
      confirmDialogSpy = jasmine.createSpyObj<AppConfirmDialogService>('AppConfirmDialogService', [
        'confirm'
      ]);

      ortakServiceSpy.getAnnouncementManagementItems.and.returnValue(
        of([
          createMockAnnouncement({ id: 'ann-1', title: 'Acil Fiyat Güncellemesi', priority: 'Urgent' }),
          createMockAnnouncement({ id: 'ann-2', title: 'Normal Bilgilendirme', priority: 'Normal' })
        ])
      );
      aramaServiceSpy.listAllWarehouses.and.returnValue(
        of([
          { warehouseNo: 110, warehouseName: 'MERKEZ' } as WarehouseLookupItemDto,
          { warehouseNo: 165, warehouseName: 'EMEK 2' } as WarehouseLookupItemDto
        ])
      );

      await TestBed.configureTestingModule({
        imports: [DuyurularListComponent],
        providers: [
          { provide: OrtakIslemlerService, useValue: ortakServiceSpy },
          { provide: AramaService, useValue: aramaServiceSpy },
          { provide: AppConfirmDialogService, useValue: confirmDialogSpy },
          {
            provide: AuthService,
            useValue: {
              currentUser: signal({
                username: 'admin',
                warehouseNo: 1,
                permissions: [
                  'ortak-islemler.duyurular.list',
                  'ortak-islemler.duyurular.create',
                  'ortak-islemler.duyurular.update',
                  'ortak-islemler.duyurular.archive',
                  'ortak-islemler.duyurular.all-warehouses'
                ]
              })
            }
          }
        ]
      }).compileComponents();
    });

    it('duyuruları yükler, yerel arama ve öncelik filtresini uygular', () => {
      const fixture = TestBed.createComponent(DuyurularListComponent);
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      expect(host.querySelectorAll('.announcement-item').length).toBe(2);

      const searchInput = host.querySelector('.search-box input') as HTMLInputElement;
      searchInput.value = 'Fiyat';
      searchInput.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      expect(host.querySelectorAll('.announcement-item').length).toBe(1);
      expect(host.textContent).toContain('Acil Fiyat Güncellemesi');
    });

    it('modal içinde depo çiplerine tıklayınca hedef depo listesini senkronize eder', () => {
      const fixture = TestBed.createComponent(DuyurularListComponent);
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      const newBtn = host.querySelector('.action-primary') as HTMLButtonElement;
      newBtn.click();
      fixture.detectChanges();

      const chips = Array.from(host.querySelectorAll('.wh-chip')) as HTMLButtonElement[];
      expect(chips.length).toBe(2);

      chips[0].click();
      chips[1].click();
      fixture.detectChanges();

      expect(chips[0].classList.contains('is-selected')).toBeTrue();
      expect(chips[1].classList.contains('is-selected')).toBeTrue();
      expect(host.textContent).toContain('2 seçili');
    });
  });

  describe('SikayetOneriListComponent', () => {
    let ortakServiceSpy: jasmine.SpyObj<OrtakIslemlerService>;

    function setupTestBed(permissions: string[]): void {
      ortakServiceSpy = jasmine.createSpyObj<OrtakIslemlerService>('OrtakIslemlerService', [
        'getFeedbackManagementItems',
        'getFeedbackManagementDetail',
        'createFeedbackItem',
        'markFeedbackAsRead',
        'changeFeedbackStatus'
      ]);

      ortakServiceSpy.getFeedbackManagementItems.and.returnValue(
        of([
          createMockFeedback({ id: 'fb-1', title: 'Barkod yazıcı sorunu', status: 'New' }),
          createMockFeedback({
            id: 'fb-2',
            type: 'Suggestion',
            typeName: 'Öneri',
            priority: 'Normal',
            status: 'Resolved',
            title: 'Raf etiketi önerisi',
            adminNote: 'Değerlendirmeye alındı.'
          })
        ])
      );
      ortakServiceSpy.changeFeedbackStatus.and.returnValue(
        of(createMockFeedback({ id: 'fb-1', status: 'Resolved', statusName: 'Çözüldü', adminNote: 'Çözüldü.' }))
      );

      TestBed.configureTestingModule({
        imports: [SikayetOneriListComponent],
        providers: [
          { provide: OrtakIslemlerService, useValue: ortakServiceSpy },
          {
            provide: AuthService,
            useValue: {
              currentUser: signal({
                username: 'sube',
                warehouseNo: 165,
                permissions
              })
            }
          }
        ]
      });
    }

    it('varsayılan olarak son 30 günlük yerel tarih aralığı ile listeyi ister ve yerel arama çalışır', () => {
      setupTestBed([
        'ortak-islemler.sikayet-oneri.list',
        'ortak-islemler.sikayet-oneri.list-all',
        'ortak-islemler.sikayet-oneri.update'
      ]);

      const fixture = TestBed.createComponent(SikayetOneriListComponent);
      fixture.detectChanges();

      expect(ortakServiceSpy.getFeedbackManagementItems).toHaveBeenCalled();
      const firstRequest = ortakServiceSpy.getFeedbackManagementItems.calls.mostRecent().args[0];
      expect(firstRequest.startDate).toBeTruthy();
      expect(firstRequest.endDate).toBeTruthy();
      expect(firstRequest.startDate).not.toBe(firstRequest.endDate);

      const host = fixture.nativeElement as HTMLElement;
      expect(host.querySelectorAll('.ticket-item').length).toBe(2);

      const searchInput = host.querySelector('.search-box input') as HTMLInputElement;
      searchInput.value = 'Raf etiketi';
      searchInput.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      expect(host.querySelectorAll('.ticket-item').length).toBe(1);
      expect(host.textContent).toContain('Raf etiketi önerisi');
    });

    it('salt okunur kullanıcıya yönetim notunu (adminNote) detay panelinde gösterir', () => {
      setupTestBed(['ortak-islemler.sikayet-oneri.list']);

      const fixture = TestBed.createComponent(SikayetOneriListComponent);
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      const replyCard = host.querySelector('.reply-card');
      expect(replyCard).toBeTruthy();
      expect(replyCard?.textContent).toContain('Teknik ekip yönlendirildi.');
    });

    it('yetkili kullanıcı durum seçip kaydettiğinde API çağrısı yapar', () => {
      setupTestBed([
        'ortak-islemler.sikayet-oneri.list',
        'ortak-islemler.sikayet-oneri.list-all',
        'ortak-islemler.sikayet-oneri.update'
      ]);

      const fixture = TestBed.createComponent(SikayetOneriListComponent);
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      const statusButtons = Array.from(host.querySelectorAll('.status-picker button')) as HTMLButtonElement[];
      const resolvedBtn = statusButtons.find((btn) => btn.textContent?.includes('Çözüldü'));
      expect(resolvedBtn).toBeTruthy();
      resolvedBtn!.click();
      fixture.detectChanges();

      const saveBtn = host.querySelector('.manage-actions button[type="submit"]') as HTMLButtonElement;
      saveBtn.click();
      fixture.detectChanges();

      expect(ortakServiceSpy.changeFeedbackStatus).toHaveBeenCalledWith('fb-1', {
        status: 'Resolved',
        adminNote: 'Teknik ekip yönlendirildi.'
      });
    });
  });
});
