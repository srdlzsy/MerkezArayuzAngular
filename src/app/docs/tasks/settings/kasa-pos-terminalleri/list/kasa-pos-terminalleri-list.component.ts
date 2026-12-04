import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import type {
  BranchDetailDto,
  CashRegisterDefinitionIssueDto,
  CashRegisterMessageStatusDto,
  CashRegisterResponse,
  CashRegisterSettingsLookupsDto,
  CashRegisterTerminalDto,
  CashRegisterTerminalLocationDto,
  CashRegistryDto,
  CreateCashRegisterHttpRequest,
  CreateCashRegisterTerminalHttpRequest,
  SettingsTypeOptionDto,
  TerminalBankOptionDto,
  WarehouseLookupItemDto,
} from '@interfaces';

import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { AyarIslemleriService } from '../../../../../core/api/module-services/ayar-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import {
  ActionFeedback,
  FALLBACK_CASH_TYPE_OPTIONS,
  getErrorMessage,
  getOptionalText,
  hasSettingsPermission,
  toOptionalNumber,
} from '../../settings-task.helpers';

interface TerminalDraft {
  id: string;
  terminalNo: string;
  bank: string;
  terminalId: string;
  merchantNo: string;
}

const DEFAULT_CASH_REGISTER_LOOKUPS: CashRegisterSettingsLookupsDto = {
  cashTypes: [...FALLBACK_CASH_TYPE_OPTIONS],
  terminalBanks: [],
};

type PosAction =
  | 'cash'
  | 'terminals'
  | 'messages'
  | 'create'
  | 'cash-type'
  | 'terminal-save'
  | 'terminal-location'
  | 'location-directory'
  | 'target-cash'
  | 'move'
  | 'delete';

@Component({
  selector: 'app-kasa-pos-terminalleri-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './kasa-pos-terminalleri-list.component.html',
  styleUrl: './kasa-pos-terminalleri-list.component.scss',
})
export class KasaPosTerminalleriListComponent {
  protected readonly page: DocsContentPage = DOCS_PAGES['kasa-pos-terminalleri'];
  protected readonly scopeForm = new FormGroup({
    branchNo: new FormControl<number | null>(null),
    cashNo: new FormControl<number | null>(null),
  });
  protected readonly cashRegisterForm = new FormGroup({
    branchNo: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
    cashNo: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
    cashType: new FormControl<number | null>(1, [
      Validators.required,
      Validators.min(0),
      Validators.max(255),
    ]),
  });
  protected readonly terminalDraftForm = new FormGroup({
    terminalNo: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(40)],
    }),
    bank: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    terminalId: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(40)],
    }),
    merchantNo: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(40)],
    }),
  });
  protected readonly moveTerminalForm = new FormGroup({
    targetBranchNo: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
    targetCashNo: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
  });
  protected readonly searchControl = new FormControl<string>('', { nonNullable: true });
  protected readonly locationSearchControl = new FormControl<string>('', { nonNullable: true });
  protected readonly locationOnlySelectedBranchControl = new FormControl<boolean>(false, {
    nonNullable: true,
  });

  private readonly authService = inject(AuthService);
  private readonly aramaService = inject(AramaService);
  private readonly ayarIslemleriService = inject(AyarIslemleriService);
  private readonly confirmDialog = inject(AppConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);
  private definitionIssuesRequestId = 0;

  protected readonly cashRegistries = signal<CashRegistryDto[]>([]);
  protected readonly branchOptions = signal<BranchDetailDto[]>([]);
  protected readonly warehouseOptions = signal<WarehouseLookupItemDto[]>([]);
  protected readonly terminals = signal<CashRegisterTerminalDto[]>([]);
  protected readonly messageStatuses = signal<CashRegisterMessageStatusDto[]>([]);
  protected readonly terminalLocations = signal<CashRegisterTerminalLocationDto[]>([]);
  protected readonly locationDirectory = signal<CashRegisterTerminalLocationDto[]>([]);
  protected readonly locationDirectoryLoaded = signal(false);
  protected readonly definitionIssues = signal<CashRegisterDefinitionIssueDto[]>([]);
  protected readonly moveTargetCashRegistries = signal<CashRegistryDto[]>([]);
  protected readonly terminalDrafts = signal<TerminalDraft[]>([]);
  protected readonly cashRegisterLookups = signal<CashRegisterSettingsLookupsDto>(
    DEFAULT_CASH_REGISTER_LOOKUPS,
  );
  protected readonly selectedCashRegistry = signal<CashRegistryDto | null>(null);
  protected readonly editingTerminal = signal<CashRegisterTerminalDto | null>(null);
  protected readonly movingTerminalNo = signal<string | null>(null);
  protected readonly activeTab = signal<'terminals' | 'messages' | 'locations'>('terminals');
  protected readonly feedback = signal<ActionFeedback | null>(null);
  protected readonly loadingAction = signal<PosAction | null>(null);
  protected readonly lookupsLoading = signal(false);
  protected readonly definitionIssuesLoading = signal(false);
  protected readonly branchesLoading = signal(false);
  private readonly searchTerm = signal('');

  protected readonly canCreate = computed(() =>
    hasSettingsPermission(
      this.authService,
      'kasa-pos-terminalleri',
      'ayar-islemleri.kasa-pos-terminalleri.create',
    ),
  );
  protected readonly canUpdate = computed(() =>
    hasSettingsPermission(
      this.authService,
      'kasa-pos-terminalleri',
      'ayar-islemleri.kasa-pos-terminalleri.update',
    ),
  );
  protected readonly messageErrorCount = computed(
    () => this.messageStatuses().filter((status) => status.error || status.state === null).length,
  );
  protected readonly readyMessageCount = computed(
    () => this.messageStatuses().filter((status) => status.state === 0 && !status.error).length,
  );
  protected readonly definitionErrorCount = computed(
    () => this.definitionIssues().filter((issue) => issue.severity === 'error').length,
  );
  protected readonly cashTypeOptions = computed(() =>
    this.mergeLookupOptions(this.cashRegisterLookups().cashTypes, FALLBACK_CASH_TYPE_OPTIONS),
  );
  protected readonly terminalBankOptions = computed(
    () => this.cashRegisterLookups().terminalBanks ?? [],
  );
  protected readonly filteredCashRegistries = computed(() => {
    const search = this.normalizeSearch(this.searchTerm());
    if (!search) {
      return this.cashRegistries();
    }

    return this.cashRegistries().filter((item) =>
      this.normalizeSearch(
        `${this.getBranchLabel(item.branchNo)} ${item.cashNo} ${item.cashFinanceNumber ?? ''} ${item.cashTypeName ?? ''}`,
      ).includes(search),
    );
  });
  protected readonly filteredTerminals = computed(() => {
    const search = this.normalizeSearch(this.searchTerm());
    if (!search) {
      return this.terminals();
    }

    return this.terminals().filter((item) =>
      this.normalizeSearch(
        `${item.terminalNo} ${item.bank} ${item.terminalId} ${item.merchantNo} ${item.paymentTypeNo ?? ''}`,
      ).includes(search),
    );
  });

  constructor() {
    const branchNo = this.authService.currentUser()?.depoNo ?? null;
    this.scopeForm.patchValue({ branchNo });
    this.cashRegisterForm.patchValue({ branchNo });
    let previousBranchNo = branchNo;
    this.scopeForm.controls.branchNo.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((selectedBranchNo: number | null) => {
        if (selectedBranchNo === previousBranchNo) {
          return;
        }
        previousBranchNo = selectedBranchNo;
        this.scopeForm.controls.cashNo.setValue(null, { emitEvent: false });
        this.cashRegistries.set([]);
        this.terminals.set([]);
        this.selectedCashRegistry.set(null);
        if (selectedBranchNo) {
          this.loadCashRegistries();
        }
      });
    this.searchControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value: string) => this.searchTerm.set(value));

    this.loadLookups();
    this.loadBranchOptions();
    this.loadWarehouseOptions();

    if (branchNo) {
      this.loadCashRegistries();
      this.loadMessageStatuses();
    }
  }

  protected loadBranchOptions(): void {
    this.branchesLoading.set(true);
    this.ayarIslemleriService
      .getBranchSettings()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.branchesLoading.set(false)),
      )
      .subscribe({
        next: (branches: BranchDetailDto[]) =>
          this.branchOptions.set(
            [...(branches ?? [])].sort((left, right) => left.branchNo - right.branchNo),
          ),
        error: () => this.branchOptions.set([]),
      });
  }

  protected loadLookups(): void {
    this.lookupsLoading.set(true);

    this.ayarIslemleriService
      .getCashRegisterSettingsLookups()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.lookupsLoading.set(false)),
      )
      .subscribe({
        next: (lookups: CashRegisterSettingsLookupsDto) => {
          this.cashRegisterLookups.set({
            cashTypes: this.mergeLookupOptions(
              lookups?.cashTypes ?? [],
              FALLBACK_CASH_TYPE_OPTIONS,
            ),
            terminalBanks: lookups?.terminalBanks ?? [],
          });
          this.patchDefaultTerminalBank();
        },
        error: () => {
          this.cashRegisterLookups.set(DEFAULT_CASH_REGISTER_LOOKUPS);
        },
      });
  }

  protected loadCashRegistries(): void {
    const branchNo = toOptionalNumber(this.scopeForm.getRawValue().branchNo);
    const preferredCashNo = toOptionalNumber(this.scopeForm.getRawValue().cashNo);

    if (!branchNo) {
      this.feedback.set({
        tone: 'error',
        title: 'Sube gerekli',
        message: 'Kasa listesini almak icin sube no girin.',
      });
      return;
    }

    this.cashRegistries.set([]);
    this.definitionIssues.set([]);
    this.terminals.set([]);
    this.selectedCashRegistry.set(null);
    this.scopeForm.patchValue({ cashNo: null });
    this.loadingAction.set('cash');
    this.feedback.set(null);

    this.ayarIslemleriService
      .getBranchCashRegistries(branchNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAction.set(null)),
      )
      .subscribe({
        next: (cashRegistries: CashRegistryDto[]) => {
          const sortedCashRegistries = this.sortCashRegistries(cashRegistries ?? []);
          this.cashRegistries.set(sortedCashRegistries);
          this.cashRegisterForm.patchValue({ branchNo });
          this.loadDefinitionIssues(branchNo);

          const selectedCash = sortedCashRegistries.find((item) => item.cashNo === preferredCashNo)
            ?? sortedCashRegistries[0];
          if (selectedCash) {
            setTimeout(() => this.selectCashRegistry(selectedCash));
          }

          if (!cashRegistries?.length) {
            this.feedback.set({
              tone: 'info',
              title: 'Kasa yok',
              message: `${branchNo} subesi icin kasa tanimi donmedi.`,
            });
          }
        },
        error: (error: unknown) => {
          this.cashRegistries.set([]);
          this.feedback.set({
            tone: 'error',
            title: 'Kasalar yuklenemedi',
            message: getErrorMessage(error, 'Sube kasa tanimlari alinamadi.'),
          });
        },
      });
  }

  protected loadDefinitionIssues(branchNo?: number): void {
    const resolvedBranchNo = branchNo ?? toOptionalNumber(this.scopeForm.getRawValue().branchNo);
    if (!resolvedBranchNo) {
      this.definitionIssuesRequestId += 1;
      this.definitionIssues.set([]);
      return;
    }

    const requestId = ++this.definitionIssuesRequestId;
    this.definitionIssuesLoading.set(true);
    this.ayarIslemleriService
      .getCashRegisterDefinitionIssues(resolvedBranchNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.definitionIssuesRequestId) {
            this.definitionIssuesLoading.set(false);
          }
        }),
      )
      .subscribe({
        next: (issues: CashRegisterDefinitionIssueDto[]) => {
          if (requestId !== this.definitionIssuesRequestId) {
            return;
          }
          this.definitionIssues.set(issues ?? []);
        },
        error: () => {
          if (requestId !== this.definitionIssuesRequestId) {
            return;
          }
          this.definitionIssues.set([]);
        },
      });
  }

  protected openDefinitionIssue(issue: CashRegisterDefinitionIssueDto): void {
    const cash = this.cashRegistries().find((item) => item.cashNo === issue.cashNo);
    if (!cash) {
      return;
    }

    this.scopeForm.patchValue({ cashNo: cash.cashNo });
    this.selectCashRegistry(cash);
  }

  protected loadTerminals(): void {
    const branchNo = toOptionalNumber(this.scopeForm.getRawValue().branchNo);
    const cashNo = toOptionalNumber(this.scopeForm.getRawValue().cashNo);

    if (!branchNo || !cashNo) {
      this.feedback.set({
        tone: 'error',
        title: 'Sube ve kasa secin',
        message: 'Terminal listesi yalniz yuklenen subenin secili kasasi icin getirilir.',
      });
      return;
    }

    this.loadingAction.set('terminals');
    this.feedback.set(null);

    this.ayarIslemleriService
      .getCashRegisterTerminals(cashNo, branchNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAction.set(null)),
      )
      .subscribe({
        next: (terminals: CashRegisterTerminalDto[]) => {
          this.terminals.set(this.sortTerminals(terminals ?? []));

          if (!terminals?.length) {
            this.feedback.set({
              tone: 'info',
              title: 'Terminal yok',
              message: `${branchNo}/${cashNo} kasasi icin Furpa terminal tanimi bulunmadi.`,
            });
          }
        },
        error: (error: unknown) => {
          this.terminals.set([]);
          this.feedback.set({
            tone: 'error',
            title: 'Terminaller yuklenemedi',
            message: getErrorMessage(error, 'Terminal listesi alinirken hata olustu.'),
          });
        },
      });
  }

  protected loadMessageStatuses(): void {
    const branchNo = toOptionalNumber(this.scopeForm.getRawValue().branchNo);
    const request$ = branchNo
      ? this.ayarIslemleriService.getBranchMessageStatuses(branchNo)
      : this.ayarIslemleriService.getCurrentBranchMessageStatuses();

    this.loadingAction.set('messages');
    this.activeTab.set('messages');
    this.feedback.set(null);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAction.set(null)),
      )
      .subscribe({
        next: (statuses: CashRegisterMessageStatusDto[]) => {
          this.messageStatuses.set(this.sortMessageStatuses(statuses ?? []));

          if (!statuses?.length) {
            this.feedback.set({
              tone: 'info',
              title: 'Mesaj yok',
              message: 'POSKON mesaj durumu donmedi.',
            });
          }
        },
        error: (error: unknown) => {
          this.messageStatuses.set([]);
          this.feedback.set({
            tone: 'error',
            title: 'Mesaj durumu alinamadi',
            message: getErrorMessage(error, 'POSKON mesaj durumlari alinamadi.'),
          });
        },
      });
  }

  protected selectCashRegistry(cashRegistry: CashRegistryDto): void {
    this.activeTab.set('terminals');
    this.selectedCashRegistry.set(cashRegistry);
    this.scopeForm.patchValue({
      branchNo: cashRegistry.branchNo,
      cashNo: cashRegistry.cashNo,
    });
    this.cashRegisterForm.patchValue({
      branchNo: cashRegistry.branchNo,
      cashNo: cashRegistry.cashNo,
      cashType: cashRegistry.cashType,
    });
    this.cancelTerminalEdit();
    this.loadTerminals();
  }

  protected setActiveTab(tab: 'terminals' | 'messages' | 'locations'): void {
    this.activeTab.set(tab);
    if (tab === 'locations' && !this.locationDirectoryLoaded()) {
      this.searchTerminalLocationsDirectory();
    }
  }

  protected applyLocationQuickPrefix(prefix: string): void {
    this.locationSearchControl.setValue(prefix);
    this.searchTerminalLocationsDirectory();
  }

  protected searchTerminalLocationsDirectory(): void {
    const query = getOptionalText(this.locationSearchControl.value);
    const branchNo = this.locationOnlySelectedBranchControl.value
      ? toOptionalNumber(this.scopeForm.getRawValue().branchNo)
      : null;

    this.loadingAction.set('location-directory');
    this.feedback.set(null);

    this.ayarIslemleriService
      .getCashRegisterTerminalLocations(query || null, branchNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAction.set(null)),
      )
      .subscribe({
        next: (rows: CashRegisterTerminalLocationDto[]) => {
          this.locationDirectory.set(rows ?? []);
          this.locationDirectoryLoaded.set(true);
        },
        error: (error: unknown) => {
          this.locationDirectory.set([]);
          this.feedback.set({
            tone: 'error',
            title: 'Terminal konumlari sorgulanamadi',
            message: getErrorMessage(error, 'PAV/IBL kasa eslesmeleri alinirken hata olustu.'),
          });
        },
      });
  }

  protected openTerminalLocation(location: CashRegisterTerminalLocationDto): void {
    this.activeTab.set('terminals');
    this.scopeForm.patchValue(
      {
        branchNo: location.branchNo,
        cashNo: location.cashNo,
      },
      { emitEvent: false },
    );
    this.loadCashRegistries();
  }

  protected readonly trackByTerminalLocation = (
    _index: number,
    item: CashRegisterTerminalLocationDto,
  ): string => `${item.terminalNo}-${item.branchNo}-${item.cashNo}`;

  protected onScopeCashNoChanged(): void {
    const branchNo = toOptionalNumber(this.scopeForm.getRawValue().branchNo);
    const cashNo = toOptionalNumber(this.scopeForm.getRawValue().cashNo);
    const cashRegistry = this.cashRegistries().find(
      (item) => item.branchNo === branchNo && item.cashNo === cashNo,
    );

    this.terminals.set([]);
    this.selectedCashRegistry.set(null);
    if (cashRegistry) {
      this.selectCashRegistry(cashRegistry);
    }
  }

  protected newCashRegister(): void {
    const branchNo = toOptionalNumber(this.scopeForm.getRawValue().branchNo);
    this.activeTab.set('terminals');
    this.selectedCashRegistry.set(null);
    this.editingTerminal.set(null);
    this.terminals.set([]);
    this.terminalDrafts.set([]);
    this.scopeForm.patchValue({ cashNo: null });
    this.cashRegisterForm.reset({
      branchNo,
      cashNo: null,
      cashType: this.cashTypeOptions()[0]?.value ?? 0,
    });
    this.resetTerminalForm();
  }

  protected newTerminal(): void {
    if (!this.selectedCashRegistry() || !this.canCreate()) {
      return;
    }

    this.cancelTerminalEdit();
    this.terminalLocations.set([]);
    setTimeout(() => document.getElementById('terminal-editor')?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    }));
  }

  protected saveSelectedCashType(): void {
    const selectedCash = this.selectedCashRegistry();
    const cashType = toOptionalNumber(this.cashRegisterForm.controls.cashType.value);
    if (!selectedCash || cashType === null || !this.canUpdate()) {
      return;
    }

    this.loadingAction.set('cash-type');
    this.feedback.set(null);
    this.ayarIslemleriService
      .updateCashRegisterType(selectedCash.branchNo, selectedCash.cashNo, { cashType })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAction.set(null)),
      )
      .subscribe({
        next: (updated: CashRegistryDto) => {
          this.cashRegistries.update((rows) =>
            this.sortCashRegistries([
              ...rows.filter(
                (item) => !(item.branchNo === updated.branchNo && item.cashNo === updated.cashNo),
              ),
              updated,
            ]),
          );
          this.selectedCashRegistry.set(updated);
          this.feedback.set({
            tone: 'success',
            title: 'Kasa tipi guncellendi',
            message: `${updated.branchNo}/${updated.cashNo} fiziksel kasasi ${this.getCashTypeLabel(updated)} olarak kaydedildi.`,
          });
        },
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Kasa tipi guncellenemedi',
            message: getErrorMessage(error, 'Fiziksel kasa tipi kaydedilemedi.'),
          });
        },
      });
  }

  protected addTerminalDraft(): void {
    if (this.terminalDraftForm.invalid) {
      this.terminalDraftForm.markAllAsTouched();
      return;
    }

    const formValue = this.terminalDraftForm.getRawValue();
    const terminalNo = getOptionalText(formValue.terminalNo);

    const bank = getOptionalText(formValue.bank);
    const terminalId = getOptionalText(formValue.terminalId);
    const merchantNo = getOptionalText(formValue.merchantNo);

    if (
      this.terminalDrafts().some(
        (draft) =>
          draft.terminalNo === terminalNo &&
          draft.bank === bank &&
          draft.terminalId === terminalId &&
          draft.merchantNo === merchantNo,
      )
    ) {
      this.feedback.set({
        tone: 'error',
        title: 'Terminal tekrari',
        message: `${terminalNo} icin ayni banka terminal satiri zaten eklendi.`,
      });
      return;
    }

    this.terminalDrafts.update((drafts) => [
      ...drafts,
      {
        id: `${terminalNo}-${Date.now()}`,
        terminalNo,
        bank,
        terminalId,
        merchantNo,
      },
    ]);
    this.resetTerminalForm();
  }

  protected saveTerminal(): void {
    const selectedCash = this.selectedCashRegistry();

    if (!selectedCash) {
      this.addTerminalDraft();
      return;
    }

    const editing = this.editingTerminal();
    if ((editing && !this.canUpdate()) || (!editing && !this.canCreate())) {
      return;
    }

    if (this.terminalDraftForm.invalid) {
      this.terminalDraftForm.markAllAsTouched();
      return;
    }

    const request = this.buildTerminalRequest();
    const request$ = editing
      ? this.ayarIslemleriService.updateCashRegisterTerminal(
          selectedCash.branchNo,
          selectedCash.cashNo,
          editing.id,
          request,
        )
      : this.ayarIslemleriService.createCashRegisterTerminal(
          selectedCash.branchNo,
          selectedCash.cashNo,
          request,
        );

    this.loadingAction.set('terminal-save');
    this.feedback.set(null);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAction.set(null)),
      )
      .subscribe({
        next: (terminal: CashRegisterTerminalDto) => {
          this.terminals.update((rows) =>
            this.sortTerminals([...rows.filter((row) => row.id !== terminal.id), terminal]),
          );
          this.cancelTerminalEdit();
          this.loadDefinitionIssues(selectedCash.branchNo);
          this.feedback.set({
            tone: 'success',
            title: editing ? 'Terminal guncellendi' : 'Terminal eklendi',
            message: `${terminal.terminalNo} / ${this.getTerminalBankLabel(terminal.bank)} kaydedildi.`,
          });
        },
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: editing ? 'Terminal guncellenemedi' : 'Terminal eklenemedi',
            message: getErrorMessage(error, 'Terminal kaydi tamamlanamadi.'),
          });
        },
      });
  }

  protected editTerminal(terminal: CashRegisterTerminalDto): void {
    if (!this.canUpdate()) {
      return;
    }

    this.editingTerminal.set(terminal);
    this.terminalDraftForm.reset({
      terminalNo: terminal.terminalNo,
      bank: terminal.bank,
      terminalId: terminal.terminalId,
      merchantNo: terminal.merchantNo,
    });
    this.terminalLocations.set([]);
  }

  protected isEditingMultiBankGroup(): boolean {
    const terminalNo = this.editingTerminal()?.terminalNo;
    return (
      !!terminalNo && this.terminals().filter((item) => item.terminalNo === terminalNo).length > 1
    );
  }

  protected cancelTerminalEdit(): void {
    this.editingTerminal.set(null);
    this.resetTerminalForm();
  }

  protected checkTerminalLocation(): void {
    const terminalNo = getOptionalText(this.terminalDraftForm.controls.terminalNo.value);
    if (!terminalNo) {
      this.terminalLocations.set([]);
      return;
    }

    this.loadingAction.set('terminal-location');
    this.terminalLocations.set([]);

    this.ayarIslemleriService
      .getCashRegisterTerminalLocations(terminalNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAction.set(null)),
      )
      .subscribe({
        next: (locations: CashRegisterTerminalLocationDto[]) => {
          this.terminalLocations.set(locations ?? []);
          if (!locations?.length) {
            return;
          }

          this.feedback.set({
            tone: 'info',
            title: 'POS/PAV zaten tanimli',
            message: `${terminalNo} su anda ${locations
              .map((item) => `${item.branchNo} sube / ${item.cashNo} kasa`)
              .join(', ')} altinda bulunuyor.`,
          });
        },
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Terminal konumu bulunamadi',
            message: getErrorMessage(error, 'POS/PAV konumu kontrol edilemedi.'),
          });
        },
      });
  }

  protected beginMoveTerminalGroup(terminal: CashRegisterTerminalDto): void {
    const selectedCash = this.selectedCashRegistry();
    if (!this.canUpdate() || !selectedCash) {
      return;
    }

    this.movingTerminalNo.set(terminal.terminalNo);
    this.moveTerminalForm.reset({
      targetBranchNo: selectedCash.branchNo,
      targetCashNo: null,
    });
    this.moveTargetCashRegistries.set(
      this.cashRegistries().filter((item) => item.cashNo !== selectedCash.cashNo),
    );
  }

  protected cancelMoveTerminalGroup(): void {
    this.movingTerminalNo.set(null);
    this.moveTargetCashRegistries.set([]);
    this.moveTerminalForm.reset({ targetBranchNo: null, targetCashNo: null });
  }

  protected loadMoveTargetCashRegistries(): void {
    const targetBranchNo = toOptionalNumber(this.moveTerminalForm.controls.targetBranchNo.value);
    const selectedCash = this.selectedCashRegistry();
    this.moveTerminalForm.controls.targetCashNo.setValue(null);

    if (!targetBranchNo || !selectedCash) {
      this.moveTargetCashRegistries.set([]);
      return;
    }

    if (targetBranchNo === selectedCash.branchNo) {
      this.moveTargetCashRegistries.set(
        this.cashRegistries().filter((item) => item.cashNo !== selectedCash.cashNo),
      );
      return;
    }

    this.loadingAction.set('target-cash');
    this.moveTargetCashRegistries.set([]);
    this.ayarIslemleriService
      .getBranchCashRegistries(targetBranchNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAction.set(null)),
      )
      .subscribe({
        next: (rows: CashRegistryDto[]) =>
          this.moveTargetCashRegistries.set(this.sortCashRegistries(rows ?? [])),
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Hedef kasalar yuklenemedi',
            message: getErrorMessage(error, 'Hedef subenin kasa listesi alinamadi.'),
          });
        },
      });
  }

  protected async moveTerminalGroup(): Promise<void> {
    const selectedCash = this.selectedCashRegistry();
    const terminalNo = this.movingTerminalNo();
    if (!selectedCash || !terminalNo || this.moveTerminalForm.invalid || !this.canUpdate()) {
      this.moveTerminalForm.markAllAsTouched();
      return;
    }

    const targetBranchNo = toOptionalNumber(this.moveTerminalForm.controls.targetBranchNo.value);
    const targetCashNo = toOptionalNumber(this.moveTerminalForm.controls.targetCashNo.value);
    if (!targetBranchNo || !targetCashNo) {
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'POS/PAV grubu tasinsin mi?',
      message: `${terminalNo} grubundaki tum banka satirlari ${selectedCash.branchNo}/${selectedCash.cashNo} kasasindan ${targetBranchNo}/${targetCashNo} kasasina tasinacak.`,
      confirmText: 'Dogru Kasaya Tasi',
      tone: 'warning',
    });
    if (!confirmed) {
      return;
    }

    this.loadingAction.set('move');
    this.feedback.set(null);
    this.ayarIslemleriService
      .moveCashRegisterTerminalGroup(selectedCash.branchNo, selectedCash.cashNo, terminalNo, {
        targetBranchNo,
        targetCashNo,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAction.set(null)),
      )
      .subscribe({
        next: (movedRows: CashRegisterTerminalDto[]) => {
          this.terminals.update((rows) => rows.filter((item) => item.terminalNo !== terminalNo));
          this.cancelMoveTerminalGroup();
          this.loadDefinitionIssues(selectedCash.branchNo);
          this.feedback.set({
            tone: 'success',
            title: 'POS/PAV grubu tasindi',
            message: `${terminalNo} ve ${movedRows.length} banka satiri ${targetBranchNo}/${targetCashNo} kasasina tasindi.`,
          });
        },
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'POS/PAV grubu tasinamadi',
            message: getErrorMessage(error, 'Terminal grubu tasima islemi tamamlanamadi.'),
          });
        },
      });
  }

  protected removeTerminalDraft(draft: TerminalDraft): void {
    this.terminalDrafts.update((drafts) => drafts.filter((item) => item.id !== draft.id));
  }

  protected createCashRegister(): void {
    if (!this.canCreate()) {
      return;
    }

    if (this.cashRegisterForm.invalid) {
      this.cashRegisterForm.markAllAsTouched();
      this.feedback.set({
        tone: 'error',
        title: 'Form eksik',
        message: 'Sube, kasa no ve kasa tipi zorunludur.',
      });
      return;
    }

    if (!this.terminalDrafts().length) {
      this.feedback.set({
        tone: 'error',
        title: 'Terminal eksik',
        message: 'Kasa olusturmak icin en az bir terminal satiri ekleyin.',
      });
      return;
    }

    const request = this.buildCreateRequest();

    this.loadingAction.set('create');
    this.feedback.set(null);

    this.ayarIslemleriService
      .createCashRegister(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAction.set(null)),
      )
      .subscribe({
        next: (response: CashRegisterResponse) => {
          this.terminalDrafts.set([]);
          this.scopeForm.patchValue({
            branchNo: response.branchNo,
            cashNo: response.cashNo,
          });
          this.cashRegistries.update((rows) =>
            this.sortCashRegistries([
              ...rows.filter(
                (row) => !(row.branchNo === response.branchNo && row.cashNo === response.cashNo),
              ),
              {
                detailId: response.cashNo,
                branchNo: response.branchNo,
                cashNo: response.cashNo,
                cashType: response.cashType,
                cashTypeName:
                  response.cashTypeName?.trim() ||
                  this.getSettingsOptionLabel(
                    this.cashTypeOptions(),
                    response.cashType,
                    'Kasa Tipi',
                  ),
                cashTypeDescription:
                  response.cashTypeDescription?.trim() ||
                  this.getSettingsOptionDescription(this.cashTypeOptions(), response.cashType) ||
                  '',
              },
            ]),
          );
          this.terminals.set(this.sortTerminals(response.terminals ?? []));
          const selectedCash: CashRegistryDto = {
            detailId: response.cashNo,
            branchNo: response.branchNo,
            cashNo: response.cashNo,
            cashType: response.cashType,
            cashTypeName: response.cashTypeName,
            cashTypeDescription: response.cashTypeDescription,
            cashFinanceNumber: response.terminals?.[0]?.terminalNo ?? '',
          };
          this.selectedCashRegistry.set(selectedCash);
          this.loadDefinitionIssues(response.branchNo);
          this.feedback.set({
            tone: 'success',
            title: 'Kasa olusturuldu',
            message: `${response.branchNo}/${response.cashNo} kasa kaydi ve terminalleri olusturuldu.`,
          });
        },
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Kasa olusturulamadi',
            message: getErrorMessage(error, 'Kasa/POS terminal olusturma istegi basarisiz oldu.'),
          });
        },
      });
  }

  protected async deleteCashRegister(cashRegistry: CashRegistryDto): Promise<void> {
    if (!this.canUpdate()) {
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Kasa kaydi silinsin mi?',
      message: `${cashRegistry.branchNo}/${cashRegistry.cashNo} kasa kaydi silinecek.`,
      confirmText: 'Sil',
      tone: 'danger',
    });

    if (!confirmed) {
      return;
    }

    this.loadingAction.set('delete');
    this.feedback.set(null);

    this.ayarIslemleriService
      .deleteBranchCashRegister(cashRegistry.branchNo, cashRegistry.cashNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAction.set(null)),
      )
      .subscribe({
        next: () => {
          this.cashRegistries.update((rows) =>
            rows.filter(
              (row) =>
                !(row.branchNo === cashRegistry.branchNo && row.cashNo === cashRegistry.cashNo),
            ),
          );

          if (this.scopeForm.getRawValue().cashNo === cashRegistry.cashNo) {
            this.terminals.set([]);
            this.selectedCashRegistry.set(null);
          }

          this.loadDefinitionIssues(cashRegistry.branchNo);

          this.feedback.set({
            tone: 'success',
            title: 'Kasa silindi',
            message: `${cashRegistry.cashNo} no'lu kasa kaldirildi.`,
          });
        },
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Kasa silinemedi',
            message: getErrorMessage(error, 'Kasa silme istegi basarisiz oldu.'),
          });
        },
      });
  }

  protected async deleteTerminal(terminal: CashRegisterTerminalDto): Promise<void> {
    const branchNo = toOptionalNumber(this.scopeForm.getRawValue().branchNo);

    if (!this.canUpdate() || !branchNo) {
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Terminal kaydi silinsin mi?',
      message: `${terminal.terminalNo} / ${this.getTerminalBankLabel(terminal.bank)} / ${terminal.terminalId} satiri silinecek.`,
      confirmText: 'Sil',
      tone: 'danger',
    });

    if (!confirmed) {
      return;
    }

    this.loadingAction.set('delete');
    this.feedback.set(null);

    this.ayarIslemleriService
      .deleteBranchTerminal(
        branchNo,
        terminal.cashNo ?? toOptionalNumber(this.scopeForm.getRawValue().cashNo) ?? 0,
        terminal.id,
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAction.set(null)),
      )
      .subscribe({
        next: () => {
          this.terminals.update((rows) => rows.filter((row) => row.id !== terminal.id));
          if (this.editingTerminal()?.id === terminal.id) {
            this.cancelTerminalEdit();
          }
          this.loadDefinitionIssues(branchNo);
          this.feedback.set({
            tone: 'success',
            title: 'Terminal silindi',
            message: `${terminal.terminalNo} / ${this.getTerminalBankLabel(terminal.bank)} satiri kaldirildi.`,
          });
        },
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Terminal silinemedi',
            message: getErrorMessage(error, 'Terminal silme istegi basarisiz oldu.'),
          });
        },
      });
  }

  protected getMessageStatusLabel(status: CashRegisterMessageStatusDto): string {
    if (status.stateName?.trim()) {
      return status.stateName;
    }

    if (status.error || status.state === null) {
      return 'Hata';
    }

    return status.state === 0 ? 'Hazir' : 'Bekliyor';
  }

  protected getCashTypeLabel(cash: CashRegistryDto | CashRegisterMessageStatusDto): string {
    return (
      cash.cashTypeName?.trim() ||
      this.getSettingsOptionLabel(this.cashTypeOptions(), cash.cashType, 'Kasa Tipi')
    );
  }

  protected getCashTypeDescription(cash: CashRegistryDto | CashRegisterMessageStatusDto): string {
    return (
      cash.cashTypeDescription?.trim() ||
      this.getSettingsOptionDescription(this.cashTypeOptions(), cash.cashType) ||
      `Tip ${cash.cashType}`
    );
  }

  protected getCashRegistryOptionLabel(cash: CashRegistryDto): string {
    const financeNo = cash.cashFinanceNumber?.trim();
    const typeName = this.getCashTypeLabel(cash);
    return financeNo
      ? `Kasa ${cash.cashNo} - ${financeNo} (${typeName})`
      : `Kasa ${cash.cashNo} - ${typeName}`;
  }

  protected getBranchLabel(branchNo: number): string {
    const warehouseName = this.warehouseOptions()
      .find((warehouse) => warehouse.warehouseNo === branchNo)
      ?.warehouseName?.trim();

    return warehouseName ? `${branchNo} - ${warehouseName}` : `Sube ${branchNo}`;
  }

  protected getSettingsOptionSelectLabel(option: SettingsTypeOptionDto): string {
    return option.isKnown ? option.name : `${option.name} (tanimsiz)`;
  }

  protected getTerminalBankLabel(paymentName: string | null | undefined): string {
    const bank = paymentName?.trim() ?? '';

    if (!bank) {
      return '-';
    }

    const option = this.terminalBankOptions().find((item) => item.paymentName === bank);

    return option?.displayName?.trim() || bank;
  }

  protected getMessageStatusClass(status: CashRegisterMessageStatusDto): string {
    if (status.error || status.state === null) {
      return 'status-danger';
    }

    return status.state === 0 ? 'status-success' : 'status-warn';
  }

  protected isLoading(action: PosAction): boolean {
    return this.loadingAction() === action;
  }

  protected readonly trackByCashRegistry = (_index: number, cash: CashRegistryDto): string =>
    `${cash.branchNo}-${cash.cashNo}`;
  protected readonly trackByTerminal = (
    _index: number,
    terminal: CashRegisterTerminalDto,
  ): number => terminal.id;
  protected readonly trackByTerminalDraft = (_index: number, draft: TerminalDraft): string =>
    draft.id;
  protected readonly trackByMessageStatus = (
    _index: number,
    status: CashRegisterMessageStatusDto,
  ): string => `${status.branchNo}-${status.cashNo}-${status.filePath}`;
  protected readonly trackBySettingsOption = (
    _index: number,
    option: SettingsTypeOptionDto,
  ): number => option.value;
  protected readonly trackByTerminalBankOption = (
    _index: number,
    option: TerminalBankOptionDto,
  ): string => `${option.paymentName}-${option.paymentTypeNo}`;
  protected readonly trackByDefinitionIssue = (
    _index: number,
    issue: CashRegisterDefinitionIssueDto,
  ): string =>
    `${issue.code}-${issue.branchNo}-${issue.cashNo}-${issue.terminalNo ?? ''}-${issue.bank ?? ''}`;

  private loadWarehouseOptions(): void {
    this.aramaService
      .listAllWarehouses(500)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (warehouses: WarehouseLookupItemDto[]) => this.warehouseOptions.set(warehouses ?? []),
        error: () => this.warehouseOptions.set([]),
      });
  }

  private buildCreateRequest(): CreateCashRegisterHttpRequest {
    const formValue = this.cashRegisterForm.getRawValue();
    const cashType = Number(formValue.cashType);

    return {
      branchNo: toOptionalNumber(formValue.branchNo) ?? 0,
      cashNo: toOptionalNumber(formValue.cashNo) ?? 0,
      cashType: Number.isFinite(cashType) ? cashType : 0,
      terminals: this.terminalDrafts().map((draft) => ({
        terminalNo: draft.terminalNo,
        bank: draft.bank,
        terminalId: draft.terminalId,
        merchantNo: draft.merchantNo,
      })),
    };
  }

  private buildTerminalRequest(): CreateCashRegisterTerminalHttpRequest {
    const value = this.terminalDraftForm.getRawValue();
    return {
      terminalNo: getOptionalText(value.terminalNo),
      bank: getOptionalText(value.bank),
      terminalId: getOptionalText(value.terminalId),
      merchantNo: getOptionalText(value.merchantNo),
    };
  }

  private resetTerminalForm(): void {
    this.terminalDraftForm.reset({
      terminalNo: '',
      bank: this.getDefaultTerminalBankName(),
      terminalId: '',
      merchantNo: '',
    });
  }

  private sortCashRegistries(rows: CashRegistryDto[]): CashRegistryDto[] {
    return [...rows].sort((left, right) => left.cashNo - right.cashNo);
  }

  private sortTerminals(rows: CashRegisterTerminalDto[]): CashRegisterTerminalDto[] {
    return [...rows].sort(
      (left, right) =>
        left.terminalNo.localeCompare(right.terminalNo, 'tr') ||
        left.bank.localeCompare(right.bank, 'tr') ||
        left.terminalId.localeCompare(right.terminalId, 'tr'),
    );
  }

  private sortMessageStatuses(
    rows: CashRegisterMessageStatusDto[],
  ): CashRegisterMessageStatusDto[] {
    return [...rows].sort(
      (left, right) =>
        left.branchNo - right.branchNo ||
        left.cashNo - right.cashNo ||
        left.filePath.localeCompare(right.filePath, 'tr'),
    );
  }

  private normalizeSearch(value: unknown): string {
    return String(value ?? '').trim().toLocaleLowerCase('tr-TR');
  }

  private mergeLookupOptions(
    values: readonly SettingsTypeOptionDto[],
    fallbackValues: readonly SettingsTypeOptionDto[],
  ): SettingsTypeOptionDto[] {
    const optionsByValue = new Map<number, SettingsTypeOptionDto>();

    for (const option of fallbackValues) {
      optionsByValue.set(option.value, option);
    }

    for (const option of values) {
      optionsByValue.set(option.value, option);
    }

    return [...optionsByValue.values()].sort((left, right) => left.value - right.value);
  }

  private getSettingsOptionLabel(
    options: readonly SettingsTypeOptionDto[],
    value: number,
    fallbackPrefix: string,
  ): string {
    const option = options.find((item) => item.value === value);

    return option?.name?.trim() || `${fallbackPrefix} ${value}`;
  }

  private getSettingsOptionDescription(
    options: readonly SettingsTypeOptionDto[],
    value: number,
  ): string | null {
    return options.find((item) => item.value === value)?.description?.trim() || null;
  }

  private patchDefaultTerminalBank(): void {
    if (this.terminalDraftForm.controls.bank.value.trim()) {
      return;
    }

    this.terminalDraftForm.controls.bank.setValue(this.getDefaultTerminalBankName());
  }

  private getDefaultTerminalBankName(): string {
    return this.terminalBankOptions()[0]?.paymentName ?? '';
  }
}
