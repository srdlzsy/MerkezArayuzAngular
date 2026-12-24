import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import type {
  IFurpaWarehouseReceiptAcceptanceRequestApiDto,
  IFurpaWarehouseReceiptAcceptanceResponseApiDto,
  IFurpaWarehouseReceiptDetailApiDto,
  IFurpaWarehouseReceiptItemApiDto
} from '@interfaces';
import { Observable, finalize } from 'rxjs';
import { pendingWarehouseAcceptanceMatches, sameWarehouseAcceptanceSource, warehouseAcceptanceNeedsRetry, warehouseAcceptanceQuantityValidators, warehouseAcceptanceReferenceMatches } from './warehouse-acceptance-return.helpers';

import { MalKabulIslemleriService } from '../../../../../core/api/module-services/mal-kabul-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { BrowserCreateDraftBarComponent } from '../../../core/browser-create-draft/browser-create-draft-bar.component';
import { DocsTaskDialogBase } from '../../../core/task-dialog.base';
import { resolveHttpErrorMessage } from '../../../core/api-error.helpers';
import {
  buildAllWarehousesPermissionCode,
  currentUserCanUseAllWarehouses,
  currentUserHasPermission,
  formatCurrentWarehouseLabel,
  getCurrentWarehouseNo,
  toPositiveWarehouseNo
} from '../../../core/admin-warehouse.helpers';
import { CreateWorkflowBarComponent } from '../../../core/create-form/create-workflow-bar.component';
import {
  QuantityInputMode,
  QuantityInputStep,
  resolveQuantityInputMode,
  resolveQuantityInputStep
} from '../../../core/quantity-step.helpers';

interface MalKabulDialogData {
  seri?: string;
  sira?: number;
  warehouseNo?: number;
  autoLoad?: boolean;
}

type FarkTipi = 'none' | 'missing' | 'excess';

type KabulKalemFormGroup = FormGroup<{
  movementGuid: FormControl<string>;
  stockCode: FormControl<string>;
  stockName: FormControl<string>;
  unitName: FormControl<string>;
  shippedQuantity: FormControl<number | null>;
  receivedQuantity: FormControl<number | null>;
  description: FormControl<string>;
  warehouseOrderNo: FormControl<string>;
}>;

type KabulLineDraftValue = ReturnType<KabulKalemFormGroup['getRawValue']>;

interface DepoMalKabulDraftPayload {
  form: {
    seri: string;
    sira: number | null;
    adminWarehouseNo: number | null;
    allowDiscrepancy: boolean;
    lines: KabulLineDraftValue[];
  };
  activeReceipt: IFurpaWarehouseReceiptDetailApiDto | null;
  pendingRequest?: IFurpaWarehouseReceiptAcceptanceRequestApiDto | null;
  pendingMessage?: string;
}

@Component({
  selector: 'app-depolar-arasi-nakliye-mal-kabul-fisleri-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BrowserCreateDraftBarComponent, CreateWorkflowBarComponent],
  templateUrl: './depolar-arasi-nakliye-mal-kabul-fisleri-create.component.html',
  styleUrl: './depolar-arasi-nakliye-mal-kabul-fisleri-create.component.scss'
})
export class DepolarArasiNakliyeMalKabulFisleriCreateComponent extends DocsTaskDialogBase<MalKabulDialogData> {
  protected readonly malKabulIslemleriService = inject(MalKabulIslemleriService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly page: DocsContentPage = DOCS_PAGES['depo-mal-kabulleri'];
  protected readonly isAdminUser = computed(() =>
    currentUserCanUseAllWarehouses(
      this.authService.currentUser(),
      buildAllWarehousesPermissionCode(this.page.id, this.page.baseRouteOrFile)
    )
  );
  protected readonly currentWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.authService.currentUser())
  );
  protected readonly loadingDetail = signal(false);
  protected readonly submitting = signal(false);
  protected readonly loadError = signal('');
  protected readonly submitError = signal('');
  protected readonly pendingRequest = signal<IFurpaWarehouseReceiptAcceptanceRequestApiDto | null>(null);
  protected readonly pendingMessage = signal('');
  protected readonly canAccept = computed(() => currentUserHasPermission(this.authService.currentUser(), 'mal-kabul-islemleri.depo-mal-kabulleri.update'));
  private readonly formRevision = signal(0);
  private restoreSnapshot: DepoMalKabulDraftPayload | null = null;
  protected readonly activeReceipt = signal<IFurpaWarehouseReceiptDetailApiDto | null>(null);
  protected readonly canSubmitReceipt = computed(() => {
    this.formRevision();
    const receipt = this.activeReceipt();

    return this.canAccept() && !!receipt && this.kalemCount() > 0 && this.isLoadedReferenceCurrent(receipt) &&
      !this.receiptAcceptanceBlockedReason() && (!!this.pendingRequest() || this.form.valid);
  });

  protected readonly controls = {
    seri: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    sira: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0)]
    }),
    adminWarehouseNo: new FormControl<number | null>(null),
    allowDiscrepancy: new FormControl(false, { nonNullable: true }),
    lines: new FormArray<KabulKalemFormGroup>([])
  };
  protected readonly form = new FormGroup(this.controls);

  private detailRequestId = 0;
  private submitRequestId = 0;

  constructor() {
    super();
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.formRevision.update(value => value + 1));

    const seri = this.data?.seri;
    const sira = this.data?.sira;
    const warehouseNo = this.data?.warehouseNo;

    if (typeof seri === 'string' && seri.trim()) {
      this.controls.seri.setValue(this.normalizeSerie(seri));
    }

    if (typeof sira === 'number' && Number.isFinite(sira)) {
      this.controls.sira.setValue(sira);
    }

    if (typeof warehouseNo === 'number' && Number.isFinite(warehouseNo) && warehouseNo > 0) {
      this.controls.adminWarehouseNo.setValue(warehouseNo);
    }

    if (this.data?.autoLoad && typeof seri === 'string' && seri.trim() && typeof sira === 'number') {
      this.loadReceiptDetail();
    }

    this.setupBrowserDraft<DepoMalKabulDraftPayload>({
      user: this.authService.currentUser(),
      moduleCode: 'receiving',
      operationCode: 'depolar-arasi-nakliye-mal-kabul.create',
      changes$: this.form.valueChanges,
      capture: () => this.restoreSnapshot ?? ({
        form: this.form.getRawValue(),
        activeReceipt: this.activeReceipt(),
        pendingRequest: this.pendingRequest(),
        pendingMessage: this.pendingMessage()
      }),
      restore: (payload) => this.restoreBrowserDraft(payload),
      reset: () => this.resetBrowserDraftForm(),
      isMeaningful: (payload) =>
        !!payload.form.seri.trim() ||
        payload.form.sira !== null ||
        payload.form.lines.length > 0,
      title: (payload) =>
        payload.form.seri.trim()
          ? `${payload.form.seri.trim()}/${payload.form.sira ?? '-'}`
          : 'Yeni depo mal kabulu',
      lineCount: (payload) => payload.form.lines.length,
      warehouseNo: () => this.resolveRequestWarehouseNo()
    });
  }

  protected get lines(): FormArray<KabulKalemFormGroup> {
    return this.controls.lines;
  }
  protected override openBrowserDraft(id: string): void { if (!this.submitting()) super.openBrowserDraft(id); }
  protected override deleteBrowserDraft(id: string): void { if (!this.submitting()) super.deleteBrowserDraft(id); }
  protected override startNewBrowserDraft(): void { if (!this.submitting()) super.startNewBrowserDraft(); }
  protected override close(result?: unknown): void { if (!this.submitting() || result) super.close(result); }

  protected loadReceiptDetail(): void {
    if (this.loadingDetail() || this.submitting() || this.pendingRequest()) {
      return;
    }
    if (this.restoreSnapshot) { this.restoreBrowserDraft(this.restoreSnapshot); return; }

    this.loadError.set('');
    this.submitError.set('');
    this.activeReceipt.set(null);
    this.lines.clear();

    if (this.controls.seri.invalid || this.controls.sira.invalid) {
      this.controls.seri.markAsTouched();
      this.controls.sira.markAsTouched();
      return;
    }

    const seri = this.normalizeSerie(this.controls.seri.value);
    const sira = Number(this.controls.sira.value ?? Number.NaN);

    if (!seri || !Number.isFinite(sira)) {
      return;
    }

    this.controls.seri.setValue(seri, { emitEvent: false });

    const requestId = ++this.detailRequestId;
    this.loadingDetail.set(true);

    this.loadReceiptDetailRequest(seri, sira)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => requestId === this.detailRequestId && this.loadingDetail.set(false))
      )
      .subscribe({
        next: (receipt: IFurpaWarehouseReceiptDetailApiDto) => {
          if (requestId !== this.detailRequestId) {
            return;
          }

          if (!this.isLoadedReferenceCurrent(receipt)) {
            this.loadError.set('Evrak veya kabul deposu değişti. Evrakı yeniden getirin.');
            return;
          }
          this.activeReceipt.set(receipt);
          this.controls.allowDiscrepancy.setValue(false, { emitEvent: false });
          this.populateLines(receipt.items ?? []);
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.detailRequestId) {
            return;
          }

          this.loadError.set(
            this.resolveErrorMessage(error, 'Evrak detayi getirilemedi. Seri ve sira bilgisini kontrol edin.')
          );
        }
      });
  }

  protected submit(): void {
    if (this.submitting()) {
      return;
    }

    this.submitError.set('');

    const receipt = this.activeReceipt();
    if (!this.canAccept()) {
      this.submitError.set('Mal kabul için update yetkisi gerekiyor.');
      return;
    }

    if (!receipt) {
      this.submitError.set('Once kabul edecegin evraki getir.');
      return;
    }

    const blockedReason = this.receiptAcceptanceBlockedReason();
    if (blockedReason) {
      this.submitError.set(blockedReason);
      return;
    }

    if (!this.isLoadedReferenceCurrent(receipt)) {
      this.submitError.set('Seri veya sira degisti. Evraki yeniden getirip tekrar deneyin.');
      return;
    }

    if (!this.pendingRequest() && this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (!this.lines.length) {
      this.submitError.set('Kabul edilecek en az bir satir bulunmali.');
      return;
    }

    if (!this.pendingRequest() && this.hasDiscrepancy() && !this.controls.allowDiscrepancy.value) {
      this.submitError.set(
        receipt.header.isReturn ? 'Farklı miktarla kabul için onay gerekiyor.' : 'Eksik miktarlar için otomatik fark iadesini onaylayın.'
      );
      return;
    }

    const requestId = ++this.submitRequestId;
    const isPendingRetry = !!this.pendingRequest();
    const request = this.pendingRequest() ? structuredClone(this.pendingRequest()!) : this.buildRequest();
    const hadMissing = request.lines.some(line => line.receivedQuantity < (receipt.items.find(item => item.movementGuid === line.movementGuid)?.quantity ?? 0));
    this.pendingRequest.set(structuredClone(request));
    this.pendingMessage.set('İşlemin sonucu bekleniyor. Miktarlar aynı istek için korunuyor.');
    this.form.disable({ emitEvent: false });
    if (!this.saveBrowserDraftNow()) return;
    this.submitting.set(true);

    this.acceptReceiptRequest(
      receipt.header.documentSerie,
      receipt.header.documentOrderNo,
      request
    )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => requestId === this.submitRequestId && this.submitting.set(false))
      )
      .subscribe({
        next: (result: IFurpaWarehouseReceiptAcceptanceResponseApiDto) => {
          if (requestId !== this.submitRequestId) {
            return;
          }

          if (result.documentSerie !== receipt.header.documentSerie || result.documentOrderNo !== receipt.header.documentOrderNo || result.warehouseNo !== request.warehouseNo || warehouseAcceptanceNeedsRetry(result, request, hadMissing)) {
            this.pendingRequest.set(structuredClone(request));
            this.pendingMessage.set(`${result.differenceReturn?.message || 'Fark iadesi sonucu henüz doğrulanmadı.'} Aynı isteği yeniden deneyin.`);
            this.form.disable({ emitEvent: false });
            this.saveBrowserDraftNow();
            return;
          }
          this.completeBrowserDraft();
          this.close({ created: true, accepted: true, result });
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.submitRequestId) {
            return;
          }

          this.submitError.set(
            this.resolveErrorMessage(error, 'Mal kabul islemi tamamlanirken bir hata olustu.')
          );
          if (!isPendingRetry && (error.status === 400 || error.status === 422)) {
            this.pendingRequest.set(null);
            this.pendingMessage.set('');
            this.form.enable({ emitEvent: false });
          } else {
            this.pendingMessage.set('İşlemin sonucu doğrulanamadı. Miktarlar korunuyor; aynı isteği yeniden deneyin.');
          }
          this.saveBrowserDraftNow();
        }
      });
  }

  protected kalemCount(): number {
    return this.lines.length;
  }

  protected toplamSevkMiktari(): number {
    return this.lines.controls.reduce(
      (total, control) => total + this.normalizeNumber(control.controls.shippedQuantity.value),
      0
    );
  }

  protected toplamKabulMiktari(): number {
    return this.lines.controls.reduce(
      (total, control) => total + this.normalizeNumber(control.controls.receivedQuantity.value),
      0
    );
  }

  protected hasDiscrepancy(): boolean {
    return this.lines.controls.some((control) => this.getDifferenceType(control) !== 'none');
  }

  protected receiptAcceptanceBlockedReason(): string {
    const receipt = this.activeReceipt();

    if (!receipt) {
      return '';
    }

    if (!this.isSourceEDespatchSent(receipt.header)) {
      return 'Kabul icin gonderen taraf e-irsaliyesi zorunludur. Once giden sevk veya iade e-irsaliyeye donusturulmeli.';
    }
    if (!receipt.header.isReturn && receipt.items.some(item => item.unitPointer > 1)) {
      return 'Bu evrak ikincil birimli satır içeriyor. Otomatik fark iadesi için temel birimli evrak gerekir; kabul yapılmadı.';
    }

    return '';
  }

  protected getDifferenceType(control: KabulKalemFormGroup): FarkTipi {
    const difference = this.getDifferenceQuantity(control);

    if (difference === 0) {
      return 'none';
    }

    return difference < 0 ? 'missing' : 'excess';
  }

  protected getDifferenceLabel(control: KabulKalemFormGroup): string {
    const type = this.getDifferenceType(control);

    if (type === 'missing') {
      return 'Eksik';
    }

    if (type === 'excess') {
      return 'Fazla';
    }

    return 'Tam';
  }

  protected getDifferenceQuantity(control: KabulKalemFormGroup): number {
    const shippedQuantity = this.normalizeNumber(control.controls.shippedQuantity.value);
    const receivedQuantity = this.normalizeNumber(control.controls.receivedQuantity.value);

    return this.roundQuantity(receivedQuantity - shippedQuantity);
  }

  protected getQuantityStep(control: KabulKalemFormGroup): QuantityInputStep {
    return resolveQuantityInputStep(
      control.controls.unitName.value,
      control.controls.shippedQuantity.value
    );
  }

  protected getQuantityInputMode(control: KabulKalemFormGroup): QuantityInputMode {
    return resolveQuantityInputMode(
      control.controls.unitName.value,
      control.controls.shippedQuantity.value
    );
  }

  protected readonly trackByLine = (index: number, control: KabulKalemFormGroup): string =>
    control.controls.movementGuid.value.trim() ||
    control.controls.stockCode.value.trim() ||
    `${index}`;

  protected loadReceiptDetailRequest(
    seri: string,
    sira: number
  ): Observable<IFurpaWarehouseReceiptDetailApiDto> {
    return this.malKabulIslemleriService.getDepolarArasiNakliyeMalKabulFisDetayApi(
      seri,
      sira,
      this.resolveRequestWarehouseNo()
    );
  }

  protected acceptReceiptRequest(
    seri: string,
    sira: number,
    dto: IFurpaWarehouseReceiptAcceptanceRequestApiDto
  ): Observable<IFurpaWarehouseReceiptAcceptanceResponseApiDto> {
    return this.malKabulIslemleriService.kabulEtDepolarArasiNakliyeMalKabulFisi(seri, sira, dto);
  }

  private populateLines(kalemler: IFurpaWarehouseReceiptItemApiDto[]): void {
    this.lines.clear();

    for (const kalem of kalemler) {
      this.lines.push(this.createLineFormGroup(kalem));
    }
  }

  private createLineFormGroup(kalem: IFurpaWarehouseReceiptItemApiDto): KabulKalemFormGroup {
    const shippedQuantity = this.normalizeNumber(kalem.quantity);

    return new FormGroup({
      movementGuid: new FormControl(kalem.movementGuid?.trim() ?? '', {
        nonNullable: true,
        validators: [Validators.required]
      }),
      stockCode: new FormControl(kalem.stockCode?.trim() ?? '', { nonNullable: true }),
      stockName: new FormControl(kalem.stockName?.trim() ?? '', { nonNullable: true }),
      unitName: new FormControl(kalem.unitName?.trim() ?? '', { nonNullable: true }),
      shippedQuantity: new FormControl(shippedQuantity),
      receivedQuantity: new FormControl(shippedQuantity, {
        validators: warehouseAcceptanceQuantityValidators(shippedQuantity, !this.activeReceipt()!.header.isReturn)
      }),
      description: new FormControl(kalem.description?.trim() ?? '', { nonNullable: true }),
      warehouseOrderNo: new FormControl(kalem.warehouseOrderNo?.trim() ?? '', { nonNullable: true })
    });
  }

  private createLineFormGroupFromValue(value: KabulLineDraftValue): KabulKalemFormGroup {
    const source = this.activeReceipt()!.items.find(item => item.movementGuid === value.movementGuid)!;
    const line = this.createLineFormGroup(source);
    line.controls.receivedQuantity.setValue(value.receivedQuantity ?? null, { emitEvent: false });
    return line;
  }

  private restoreBrowserDraft(payload: DepoMalKabulDraftPayload): void {
    if (!payload?.form || !Array.isArray(payload.form.lines)) {
      throw new Error('Gecersiz depo mal kabul taslagi.');
    }

    const { lines, ...header } = payload.form;
    const warehouseNo = this.isAdminUser() ? toPositiveWarehouseNo(header.adminWarehouseNo) ?? getCurrentWarehouseNo(this.authService.currentUser()) : getCurrentWarehouseNo(this.authService.currentUser());
    if (payload.activeReceipt && !warehouseAcceptanceReferenceMatches(payload.activeReceipt, header.seri, header.sira, warehouseNo ?? undefined)) throw new Error('Taslak evrak veya depo referansı uyuşmuyor.');
    if (!payload.activeReceipt && (lines.length || payload.pendingRequest)) throw new Error('Taslağın kaynak evrakı eksik.');
    this.restoreSnapshot = structuredClone(payload);
    const requestId = ++this.detailRequestId;
    this.loadingDetail.set(false);
    this.pendingRequest.set(null); this.pendingMessage.set('');
    this.form.enable({ emitEvent: false });
    this.lines.clear({ emitEvent: false });
    this.form.patchValue(header, { emitEvent: false });
    this.activeReceipt.set(null);
    this.formRevision.update(value => value + 1);
    this.loadError.set('');
    this.submitError.set('');
    if (!payload.activeReceipt) { this.restoreSnapshot = null; return; }
    const original = payload.activeReceipt;
    const applyReceipt = (receipt: IFurpaWarehouseReceiptDetailApiDto): void => {
        if (requestId !== this.detailRequestId) return;
        const source = new Map(receipt.items.map(item => [item.movementGuid, item]));
        const savedRowsMatch = lines.length === source.size && new Set(lines.map(line => line.movementGuid)).size === source.size && lines.every(line => {
          const item = source.get(line.movementGuid);
          return item && item.stockCode === line.stockCode && item.quantity === line.shippedQuantity && item.unitName === line.unitName;
        });
        if (!this.isLoadedReferenceCurrent(receipt) || !sameWarehouseAcceptanceSource(original, receipt) || !savedRowsMatch ||
          payload.pendingRequest && !pendingWarehouseAcceptanceMatches(payload.pendingRequest, receipt, lines)) {
          this.loadError.set('Taslak evrakı veya satırları doğrulanamadı. Taslak korunuyor; evrakı ve fark raporunu kontrol edin.'); return;
        }
        this.form.enable({ emitEvent: false });
        this.activeReceipt.set(receipt);
        lines.forEach(line => this.lines.push(this.createLineFormGroupFromValue(line), { emitEvent: false }));
        if (payload.pendingRequest) {
          this.pendingRequest.set(structuredClone(payload.pendingRequest));
          this.pendingMessage.set(payload.pendingMessage || 'Fark iadesi bekliyor. Aynı isteği yeniden deneyin.');
          this.form.disable({ emitEvent: false });
        }
        this.restoreSnapshot = null;
        this.formRevision.update(value => value + 1);
    };
    if (payload.pendingRequest) { applyReceipt(original); return; }
    this.form.disable({ emitEvent: false });
    this.loadingDetail.set(true);
    this.loadReceiptDetailRequest(header.seri, header.sira!).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => { if (requestId === this.detailRequestId) this.loadingDetail.set(false); })
    ).subscribe({
      next: applyReceipt,
      error: (error: HttpErrorResponse) => { if (requestId === this.detailRequestId) this.loadError.set(this.resolveErrorMessage(error, 'Taslak evrakı doğrulanamadı.')); }
    });
  }

  private resetBrowserDraftForm(): void {
    this.restoreSnapshot = null;
    this.detailRequestId++;
    this.loadingDetail.set(false);
    this.pendingRequest.set(null); this.pendingMessage.set('');
    this.form.enable({ emitEvent: false });
    this.lines.clear({ emitEvent: false });
    this.form.reset(
      {
        seri: '',
        sira: null,
        adminWarehouseNo: null,
        allowDiscrepancy: false
      },
      { emitEvent: false }
    );
    this.activeReceipt.set(null);
    this.loadError.set('');
    this.submitError.set('');
    this.formRevision.update(value => value + 1);
  }

  private buildRequest(): IFurpaWarehouseReceiptAcceptanceRequestApiDto {
    const rawValue = this.form.getRawValue();

    return {
      warehouseNo: this.resolveRequestWarehouseNo(),
      allowDiscrepancy: rawValue.allowDiscrepancy,
      createDifferenceReturn: !this.activeReceipt()!.header.isReturn,
      lines: rawValue.lines.map((line) => ({
        movementGuid: line.movementGuid.trim(),
        receivedQuantity: this.normalizeNumber(line.receivedQuantity)
      }))
    };
  }

  private isLoadedReferenceCurrent(receipt: IFurpaWarehouseReceiptDetailApiDto): boolean {
    return warehouseAcceptanceReferenceMatches(receipt, this.controls.seri.value, this.controls.sira.value, this.resolveRequestWarehouseNo());
  }

  private normalizeSerie(value: string): string {
    return value.trim().toLocaleUpperCase('tr-TR');
  }

  private normalizeNumber(value: number | null | undefined): number {
    const normalizedValue = Number(value ?? 0);
    return Number.isFinite(normalizedValue) ? normalizedValue : 0;
  }

  private roundQuantity(value: number): number {
    return Math.round((value + Number.EPSILON) * 1000) / 1000;
  }

  private resolveRequestWarehouseNo(): number | undefined {
    const adminWarehouseNo = this.isAdminUser()
      ? toPositiveWarehouseNo(this.controls.adminWarehouseNo.value)
      : null;

    return adminWarehouseNo
      ?? getCurrentWarehouseNo(this.authService.currentUser())
      ?? undefined;
  }

  private resolveErrorMessage(error: HttpErrorResponse, fallback: string): string {
    return resolveHttpErrorMessage(error, fallback);
  }

  private isSourceEDespatchSent(header: IFurpaWarehouseReceiptDetailApiDto['header']): boolean {
    const documentNo = header.documentNo?.trim() ?? '';
    const ettn = header.descriptionEttn?.trim() ?? '';

    return !!ettn || /^FRM/i.test(documentNo);
  }
}

