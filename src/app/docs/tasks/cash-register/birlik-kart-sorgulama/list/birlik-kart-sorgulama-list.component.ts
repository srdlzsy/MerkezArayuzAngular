import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import type {
  BirlikKartDetayResponse,
  BirlikKartGuncelleResponse,
  BirlikKartSorgulamaGuncelleRequest,
  BirlikKartSorgulamaResponse
} from '@interfaces';

import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import {
  currentUserHasPermission,
  normalizePermissionCode
} from '../../../core/admin-warehouse.helpers';

type BirlikKartAction = 'list' | 'detail' | 'update';

interface PageFeedback {
  tone: 'error' | 'info' | 'success';
  title: string;
  message: string;
}

interface CardUsabilityStatus {
  tone: 'ok' | 'warn' | 'danger' | 'muted';
  label: string;
  description: string;
  isFutureStart: boolean;
  isExpired: boolean;
}

interface CardTypeOption {
  value: string;
  label: string;
  shortLabel: string;
  hint: string;
}

const KNOWN_CARD_TYPES: readonly CardTypeOption[] = [
  {
    value: '0',
    label: '0 — Standart Birlik Kart (Tek Kullanımlık)',
    shortLabel: 'Standart Birlik Kart',
    hint: 'Tek kullanımlık (kullanılınca pasife düşer)'
  },
  {
    value: '1',
    label: '1 — İndirim Çeki (Tek Kullanımlık)',
    shortLabel: 'İndirim Çeki',
    hint: 'Tek kullanımlık çek (kullanılınca pasife düşer)'
  },
  {
    value: '2',
    label: '2 — Birlik Premium Kart (Çok Kullanımlık)',
    shortLabel: 'Birlik Premium Kart',
    hint: 'Bakiyeli kart (kullanım sonrası aktif kalır)'
  }
];

const TASK_ID = 'birlik-kart-sorgulama';
const PERMISSION_PREFIX = 'kasa-islemleri.birlik-kart-sorgulama';

function trimValue(value: string | null | undefined): string {
  return value?.trim() ?? '';
}

function toDateTimeInputValue(value: string | null | undefined): string {
  const normalizedValue = trimValue(value);

  if (!normalizedValue) {
    return '';
  }

  const sliced = normalizedValue.length >= 16 ? normalizedValue.slice(0, 16) : normalizedValue;
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(sliced) ? sliced.replace(' ', 'T') : sliced;
}

function toNullableNumber(value: string | number | null | undefined): number | null {
  const normalizedValue =
    typeof value === 'string' ? value.trim().replace(',', '.') : value;

  if (normalizedValue === '' || normalizedValue === null || normalizedValue === undefined) {
    return null;
  }

  const numericValue = Number(normalizedValue);
  return Number.isFinite(numericValue) ? numericValue : null;
}

function toNullableInteger(value: string | number | null | undefined): number | null {
  const numericValue = toNullableNumber(value);
  return numericValue === null ? null : Math.trunc(numericValue);
}

function formatDecimal(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
}

@Component({
  selector: 'app-birlik-kart-sorgulama-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './birlik-kart-sorgulama-list.component.html',
  styleUrl: './birlik-kart-sorgulama-list.component.scss'
})
export class BirlikKartSorgulamaListComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly kasaIslemleriService = inject(KasaIslemleriService);
  private readonly authService = inject(AuthService);

  protected readonly page: DocsContentPage | undefined = DOCS_PAGES[TASK_ID];
  protected readonly result = signal<BirlikKartSorgulamaResponse | BirlikKartDetayResponse | null>(null);
  protected readonly feedback = signal<PageFeedback | null>(null);
  protected readonly isSearching = signal(false);
  protected readonly isDetailLoading = signal(false);
  protected readonly isUpdating = signal(false);
  protected readonly searched = signal(false);

  protected readonly canList = computed(() => this.hasPermission('list'));
  protected readonly canDetail = computed(() => this.hasPermission('detail'));
  protected readonly canUpdate = computed(() => this.hasPermission('update'));
  protected readonly hasEditableResult = computed(() => {
    const currentResult = this.result();
    return !!currentResult?.isFound && !!trimValue(currentResult.cekNo);
  });
  protected readonly cardTypeOptions = computed<readonly CardTypeOption[]>(() => {
    const currentType = this.result()?.kartTipi;
    if (currentType === null || currentType === undefined) {
      return KNOWN_CARD_TYPES;
    }
    const asText = String(currentType);
    if (KNOWN_CARD_TYPES.some((item) => item.value === asText)) {
      return KNOWN_CARD_TYPES;
    }
    return [
      ...KNOWN_CARD_TYPES,
      {
        value: asText,
        label: `${asText} — Diğer Kart Tipi`,
        shortLabel: `Diğer (${asText})`,
        hint: `Kod: ${asText}`
      }
    ];
  });
  protected readonly cardUsability = computed<CardUsabilityStatus | null>(() => {
    const card = this.result();
    if (!card || !card.isFound) {
      return null;
    }

    const now = Date.now();
    const startMs = card.baslangic ? Date.parse(card.baslangic) : NaN;
    const endMs = card.bitis ? Date.parse(card.bitis) : NaN;
    const isFutureStart = Number.isFinite(startMs) && startMs > now;
    const isExpired = Number.isFinite(endMs) && endMs < now;

    if (card.flag === true) {
      return {
        tone: 'danger',
        label: 'Kullanılmış / Pasif',
        description: 'Bu kart veya çek daha önce kullanılmış ya da pasife alınmış; kasada geçmez.',
        isFutureStart,
        isExpired
      };
    }

    if (isExpired) {
      return {
        tone: 'danger',
        label: 'Süresi Dolmuş',
        description: `Geçerlilik bitiş tarihi (${this.formatDateTime(card.bitis)}) geçmiş; kasada geçebilmesi için tarih uzatılmalıdır.`,
        isFutureStart,
        isExpired
      };
    }

    if (isFutureStart) {
      return {
        tone: 'warn',
        label: 'Başlangıç Tarihi Gelmemiş',
        description: `Kart aktif görünüyor ancak geçerlilik başlangıcı (${this.formatDateTime(card.baslangic)}) ileri tarihli olduğu için kasada şimdilik geçmez.`,
        isFutureStart,
        isExpired
      };
    }

    if (typeof card.tutar === 'number' && card.tutar <= 0) {
      return {
        tone: 'warn',
        label: 'Bakiye Yok (0,00 TL)',
        description: 'Kart aktif durumda ancak kullanılabilir tutar 0 TL görünüyor.',
        isFutureStart,
        isExpired
      };
    }

    if (card.flag === false) {
      return {
        tone: 'ok',
        label: 'Kullanılabilir (Aktif)',
        description: 'Kart aktif, geçerlilik tarihleri uygun ve kasada kullanılabilir durumda.',
        isFutureStart,
        isExpired
      };
    }

    return {
      tone: 'muted',
      label: 'Durum Belirsiz',
      description: 'Kullanım durumu (Flag) boş görünüyor; kontrol ederek güncelleyebilirsiniz.',
      isFutureStart,
      isExpired
    };
  });

  protected readonly searchForm = new FormGroup({
    kartNo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(80)]
    })
  });

  protected readonly updateForm = new FormGroup({
    cariKod: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(80)]
    }),
    tutar: new FormControl('', { nonNullable: true }),
    puan: new FormControl('', { nonNullable: true }),
    baslangic: new FormControl('', { nonNullable: true }),
    bitis: new FormControl('', { nonNullable: true }),
    flag: new FormControl('', { nonNullable: true }),
    subeKodu: new FormControl('', { nonNullable: true }),
    kasaNo: new FormControl('', { nonNullable: true }),
    kartTipi: new FormControl('', { nonNullable: true })
  });

  protected sorgula(): void {
    if (!this.canList()) {
      this.setFeedback('error', 'Yetki Yok', 'Kart sorgulamak için sorgulama (list) yetkisi gerekiyor.');
      return;
    }

    if (this.searchForm.invalid) {
      this.searchForm.markAllAsTouched();
      this.setFeedback('error', 'Kart / Çek No Gerekli', 'Kart veya çek numarasını okutup tekrar deneyin.');
      return;
    }

    const kartNo = trimValue(this.searchForm.controls.kartNo.value);

    if (!kartNo) {
      this.searchForm.controls.kartNo.setValue('');
      this.searchForm.markAllAsTouched();
      this.setFeedback('error', 'Kart / Çek No Gerekli', 'Kart veya çek numarasını okutup tekrar deneyin.');
      return;
    }

    this.searched.set(true);
    this.result.set(null);
    this.feedback.set(null);
    this.isSearching.set(true);
    this.updateForm.disable({ emitEvent: false });

    this.kasaIslemleriService
      .sorgulaBirlikKart({ kartNo })
      .pipe(
        finalize(() => this.isSearching.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (response: BirlikKartSorgulamaResponse) => this.handleSorguResult(response),
        error: (error: unknown) => {
          this.patchUpdateForm(null);
          this.setFeedback('error', 'Sorgu Yapılamadı', this.resolveErrorMessage(error));
        }
      });
  }

  protected detayYenile(): void {
    const cekNo = trimValue(this.result()?.cekNo);

    if (!cekNo) {
      this.setFeedback('error', 'Çek No Yok', 'Detay yenilemek için önce kayıtlı kart/çek okutulmalıdır.');
      return;
    }

    this.loadDetail(cekNo, true);
  }

  protected guncelle(): void {
    const currentResult = this.result();
    const cekNo = trimValue(currentResult?.cekNo);

    if (!this.canUpdate()) {
      this.setFeedback('error', 'Yetki Yok', 'Bu kart veya çeki güncelleme yetkiniz yok.');
      return;
    }

    if (!currentResult?.isFound || !cekNo) {
      this.setFeedback('error', 'Kayıt Seçili Değil', 'Güncellemek için önce kart veya çek kaydını sorgulayın.');
      return;
    }

    if (this.updateForm.invalid) {
      this.updateForm.markAllAsTouched();
      this.setFeedback('error', 'Cari Kodu Gerekli', 'Cari kodu mevcut kayıtla eşleşmek zorundadır.');
      return;
    }

    const startVal = trimValue(this.updateForm.controls.baslangic.value);
    const endVal = trimValue(this.updateForm.controls.bitis.value);
    if (startVal && endVal && Date.parse(endVal) < Date.parse(startVal)) {
      this.setFeedback('error', 'Geçersiz Tarih Aralığı', 'Geçerlilik bitiş tarihi başlangıç tarihinden önce olamaz.');
      return;
    }

    const request = this.buildUpdateRequest(cekNo);

    this.updateForm.disable({ emitEvent: false });
    this.isUpdating.set(true);
    this.feedback.set(null);

    this.kasaIslemleriService
      .updateBirlikKart(request)
      .pipe(
        finalize(() => {
          this.isUpdating.set(false);
          this.syncFormState();
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (response: BirlikKartGuncelleResponse) => this.handleUpdateResult(response, cekNo),
        error: (error: unknown) =>
          this.setFeedback('error', 'Güncelleme Yapılamadı', this.resolveErrorMessage(error))
      });
  }

  protected formatAmount(value: number | null | undefined, withCurrency = false): string {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return '-';
    }

    const formatted = new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
    return withCurrency ? `${formatted} TL` : formatted;
  }

  protected formatDateTime(value: string | null | undefined): string {
    const normalizedValue = trimValue(value);

    if (!normalizedValue) {
      return '-';
    }

    const date = new Date(normalizedValue);

    if (Number.isNaN(date.getTime())) {
      return normalizedValue;
    }

    return new Intl.DateTimeFormat('tr-TR', {
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(date);
  }

  protected formatFlag(value: boolean | null | undefined): string {
    if (value === false) {
      return 'Aktif (Kullanılmamış)';
    }

    if (value === true) {
      return 'Pasif (Kullanılmış)';
    }

    return 'Belirtilmemiş';
  }

  protected formatCardType(value: number | null | undefined): string {
    if (value === null || value === undefined) {
      return '-';
    }
    const found = KNOWN_CARD_TYPES.find((item) => item.value === String(value));
    return found ? found.shortLabel : `Diğer (Kod: ${value})`;
  }

  protected formatCardTypeHint(value: number | null | undefined): string {
    if (value === null || value === undefined) {
      return '';
    }
    const found = KNOWN_CARD_TYPES.find((item) => item.value === String(value));
    return found ? found.hint : `Kart Tipi Kodu: ${value}`;
  }

  protected get formDateWarning(): string | null {
    const startVal = trimValue(this.updateForm.controls.baslangic.value);
    const endVal = trimValue(this.updateForm.controls.bitis.value);
    const startMs = startVal ? Date.parse(startVal) : NaN;
    const endMs = endVal ? Date.parse(endVal) : NaN;

    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs < startMs) {
      return 'Bitiş tarihi başlangıç tarihinden önce olamaz.';
    }
    if (Number.isFinite(startMs) && startMs > Date.now()) {
      return 'Dikkat: Seçtiğiniz başlangıç tarihi ileri bir tarihtir; o tarihe kadar kart kasada geçmez.';
    }
    if (Number.isFinite(endMs) && endMs < Date.now()) {
      return 'Dikkat: Seçtiğiniz bitiş tarihi geçmiş bir tarihtir; kart süresi dolmuş görünür.';
    }
    return null;
  }

  private handleSorguResult(response: BirlikKartSorgulamaResponse): void {
    this.result.set(response);
    this.patchUpdateForm(response);

    if (!response.isFound) {
      this.setFeedback(
        'info',
        'Kayıt Bulunamadı',
        response.message || 'Kart veya çek kaydı bulunamadı.'
      );
      return;
    }

    const cekNo = trimValue(response.cekNo);

    if (cekNo && this.canDetail()) {
      this.loadDetail(cekNo, false);
      return;
    }

    this.setFeedback('success', 'Kayıt Bulundu', 'Kart bilgileri ekrana getirildi.');
  }

  private loadDetail(cekNo: string, showSuccess: boolean): void {
    if (!this.canDetail()) {
      this.setFeedback('error', 'Yetki Yok', 'Detay görüntülemek için detail yetkisi gerekiyor.');
      return;
    }

    this.isDetailLoading.set(true);

    this.kasaIslemleriService
      .getBirlikKartDetay({ cekNo })
      .pipe(
        finalize(() => this.isDetailLoading.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (response: BirlikKartDetayResponse) => {
          this.result.set(response);
          this.patchUpdateForm(response);
          this.setFeedback(
            response.isFound ? 'success' : 'info',
            response.isFound ? (showSuccess ? 'Bilgiler Yenilendi' : 'Kayıt Bulundu') : 'Kayıt Bulunamadı',
            response.message || (response.isFound ? 'Kart bilgileri güncel.' : 'Kart veya çek kaydı bulunamadı.')
          );
        },
        error: (error: unknown) =>
          this.setFeedback('error', 'Detay Alınamadı', this.resolveErrorMessage(error))
      });
  }

  private handleUpdateResult(response: BirlikKartGuncelleResponse, cekNo: string): void {
    this.setFeedback(
      response.isUpdated ? 'success' : 'error',
      response.isUpdated ? 'Kayıt Güncellendi' : 'Kayıt Güncellenemedi',
      response.message || (response.isUpdated ? 'Birlik Kart kaydı güncellendi.' : 'Sunucu kaydı güncellemedi.')
    );

    if (response.isUpdated && this.canDetail()) {
      this.loadDetail(cekNo, false);
    }
  }

  private patchUpdateForm(response: BirlikKartSorgulamaResponse | BirlikKartDetayResponse | null): void {
    this.updateForm.reset(
      {
        cariKod: trimValue(response?.cariKod),
        tutar: formatDecimal(response?.tutar),
        puan: formatDecimal(response?.puan),
        baslangic: toDateTimeInputValue(response?.baslangic),
        bitis: toDateTimeInputValue(response?.bitis),
        flag: response?.flag === null || response?.flag === undefined ? '' : String(response.flag),
        subeKodu: trimValue(response?.subeKodu),
        kasaNo: response?.kasaNo === null || response?.kasaNo === undefined ? '' : String(response.kasaNo),
        kartTipi:
          response?.kartTipi === null || response?.kartTipi === undefined ? '' : String(response.kartTipi)
      },
      { emitEvent: false }
    );

    this.syncFormState();
  }

  private syncFormState(): void {
    if (this.canUpdate() && this.hasEditableResult() && !this.isUpdating()) {
      this.updateForm.enable({ emitEvent: false });
      return;
    }

    this.updateForm.disable({ emitEvent: false });
  }

  private buildUpdateRequest(cekNo: string): BirlikKartSorgulamaGuncelleRequest {
    const rawValue = this.updateForm.getRawValue();
    const flagValue = rawValue.flag;

    return {
      cekNo,
      cariKod: trimValue(rawValue.cariKod),
      tutar: toNullableNumber(rawValue.tutar),
      puan: toNullableNumber(rawValue.puan),
      baslangic: trimValue(rawValue.baslangic) || null,
      bitis: trimValue(rawValue.bitis) || null,
      flag: flagValue === '' ? null : flagValue === 'true',
      subeKodu: trimValue(rawValue.subeKodu) || null,
      kasaNo: toNullableInteger(rawValue.kasaNo),
      kartTipi: toNullableInteger(rawValue.kartTipi)
    };
  }

  private hasPermission(action: BirlikKartAction): boolean {
    const user = this.authService.currentUser();

    if (!user) {
      return false;
    }

    const permissionCode = `${PERMISSION_PREFIX}.${action}`;
    const permissionKeys = [
      ...this.authService.getTaskPermissionCodes(TASK_ID),
      ...this.authService.getTaskPermissionKeys(TASK_ID)
    ].map((permission) => normalizePermissionCode(permission));
    const normalizedPermissionCode = normalizePermissionCode(permissionCode);
    const normalizedAction = normalizePermissionCode(action);

    return (
      currentUserHasPermission(user, permissionCode) ||
      permissionKeys.includes(normalizedPermissionCode) ||
      permissionKeys.includes(normalizedAction)
    );
  }

  private setFeedback(tone: PageFeedback['tone'], title: string, message: string): void {
    this.feedback.set({ tone, title, message });
  }

  private resolveErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const backendMessage =
        typeof error.error === 'string'
          ? error.error
          : error.error?.message || error.error?.title || error.message;

      return backendMessage || 'Beklenmeyen API hatası oluştu.';
    }

    return error instanceof Error ? error.message : 'Beklenmeyen hata oluştu.';
  }
}
