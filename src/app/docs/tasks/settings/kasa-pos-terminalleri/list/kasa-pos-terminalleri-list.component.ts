import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { debounceTime, distinctUntilChanged, finalize } from 'rxjs';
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
  | 'rename'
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
  protected readonly renameTerminalForm = new FormGroup({
    newTerminalNo: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(40)],
    }),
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
  private globalSearchRequestId = 0;
  private terminalsRequestId = 0;
  private cashRegistriesRequestId = 0;
  private terminalLocationRequestId = 0;
  private previousBranchNo: number | null = null;

  protected readonly cashRegistries = signal<CashRegistryDto[]>([]);
  protected readonly branchOptions = signal<BranchDetailDto[]>([]);
  protected readonly warehouseOptions = signal<WarehouseLookupItemDto[]>([]);
  protected readonly terminals = signal<CashRegisterTerminalDto[]>([]);
  protected readonly messageStatuses = signal<CashRegisterMessageStatusDto[]>([]);
  protected readonly terminalLocations = signal<CashRegisterTerminalLocationDto[]>([]);
  protected readonly globalSearchResults = signal<CashRegisterTerminalLocationDto[]>([]);
  protected readonly globalSearchLoading = signal(false);
  protected readonly globalSearchQueriedTerm = signal('');
  protected readonly highlightedTerminalNo = signal<string | null>(null);
  protected readonly showDefinitionIssues = signal(false);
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
  protected readonly renamingTerminalNo = signal<string | null>(null);
  protected readonly activeTab = signal<'terminals' | 'messages' | 'locations'>('terminals');
  protected readonly feedback = signal<ActionFeedback | null>(null);
  protected readonly loadingAction = signal<PosAction | null>(null);
  protected readonly lookupsLoading = signal(false);
  protected readonly definitionIssuesLoading = signal(false);
  protected readonly branchesLoading = signal(false);
  protected readonly searchTerm = signal('');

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
  protected readonly renameMergeCandidates = computed(() => {
    const current = this.renamingTerminalNo()?.trim();
    if (!current) {
      return [];
    }

    const seen = new Set<string>();
    const candidates: string[] = [];
    for (const item of this.terminals()) {
      const candidate = item.terminalNo.trim();
      if (
        !candidate ||
        candidate.localeCompare(current, 'tr', { sensitivity: 'accent' }) === 0
      ) {
        continue;
      }
      const key = candidate.toUpperCase();
      if (!seen.has(key)) {
        seen.add(key);
        candidates.push(candidate);
      }
    }
    return candidates;
  });

  constructor() {
    this.scopeForm.controls.branchNo.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((selectedBranchNo: number | null) => {
        if (selectedBranchNo === this.previousBranchNo) {
          return;
        }
        this.previousBranchNo = selectedBranchNo;
        this.cashRegistriesRequestId++;
        this.terminalsRequestId++;
        this.terminalLocationRequestId++;
        this.scopeForm.controls.cashNo.setValue(null, { emitEvent: false });
        this.cashRegistries.set([]);
        this.terminals.set([]);
        this.terminalLocations.set([]);
        this.selectedCashRegistry.set(null);
        this.editingTerminal.set(null);
        this.highlightedTerminalNo.set(null);
        this.resetTerminalForm();
        this.cancelMoveTerminalGroup();
        this.cancelRenameTerminalGroup();
        if (['cash', 'terminals', 'terminal-location'].includes(this.loadingAction() ?? '')) {
          this.loadingAction.set(null);
        }
        if (selectedBranchNo) {
          this.loadCashRegistries();
        }
      });

    this.searchControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value: string) => {
        this.searchTerm.set(value);
        if (value.trim().length < 3) {
          this.globalSearchRequestId++;
          this.globalSearchResults.set([]);
          this.globalSearchQueriedTerm.set('');
          this.globalSearchLoading.set(false);
        }
      });

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value: string) => {
        const trimmed = value.trim();
        if (trimmed.length >= 3) {
          this.runGlobalTerminalSearch(trimmed);
        }
      });

    this.terminalDraftForm.controls.terminalNo.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value: string) => {
        const trimmed = value.trim();
        if (trimmed.length < 3) {
          this.terminalLocationRequestId++;
          this.terminalLocations.set([]);
          return;
        }
        this.checkTerminalLocation(true);
      });

    this.loadLookups();
    this.loadBranchOptions();
    this.loadWarehouseOptions();
    this.loadDefinitionIssues();
  }

  protected loadBranchOptions(): void {
    this.branchesLoading.set(true);
    const userDepoNo = this.authService.currentUser()?.depoNo ?? null;

    this.ayarIslemleriService
      .getBranchSettings()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.branchesLoading.set(false)),
      )
      .subscribe({
        next: (branches: BranchDetailDto[]) => {
          const sortedBranches = [...(branches ?? [])].sort(
            (left, right) => left.branchNo - right.branchNo,
          );
          this.branchOptions.set(sortedBranches);

          if (!toOptionalNumber(this.scopeForm.getRawValue().branchNo) && sortedBranches.length) {
            const matchedUserBranch =
              userDepoNo !== null
                ? sortedBranches.find((item) => item.branchNo === userDepoNo)?.branchNo ?? null
                : null;
            const initialBranchNo = matchedUserBranch ?? sortedBranches[0].branchNo;
            this.previousBranchNo = initialBranchNo;
            this.scopeForm.patchValue({ branchNo: initialBranchNo }, { emitEvent: false });
            this.cashRegisterForm.patchValue({ branchNo: initialBranchNo }, { emitEvent: false });
            this.loadCashRegistries();
          }
        },
        error: () => {
          this.branchOptions.set([]);
          if (
            !toOptionalNumber(this.scopeForm.getRawValue().branchNo) &&
            userDepoNo &&
            userDepoNo > 1
          ) {
            this.previousBranchNo = userDepoNo;
            this.scopeForm.patchValue({ branchNo: userDepoNo }, { emitEvent: false });
            this.cashRegisterForm.patchValue({ branchNo: userDepoNo }, { emitEvent: false });
            this.loadCashRegistries();
          }
        },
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

    const requestId = ++this.cashRegistriesRequestId;
    this.terminalsRequestId++;
    this.cashRegistries.set([]);
    this.terminals.set([]);
    this.selectedCashRegistry.set(null);
    this.editingTerminal.set(null);
    this.resetTerminalForm();
    this.scopeForm.patchValue({ cashNo: null }, { emitEvent: false });
    this.loadingAction.set('cash');
    this.feedback.set(null);

    this.ayarIslemleriService
      .getBranchCashRegistries(branchNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.cashRegistriesRequestId && this.loadingAction() === 'cash') {
            this.loadingAction.set(null);
          }
        }),
      )
      .subscribe({
        next: (cashRegistries: CashRegistryDto[]) => {
          if (requestId !== this.cashRegistriesRequestId) return;
          const sortedCashRegistries = this.sortCashRegistries(cashRegistries ?? []);
          this.cashRegistries.set(sortedCashRegistries);
          this.cashRegisterForm.patchValue({ branchNo }, { emitEvent: false });

          const selectedCash = sortedCashRegistries.find((item) => item.cashNo === preferredCashNo)
            ?? sortedCashRegistries[0];
          if (selectedCash) {
            this.selectCashRegistry(selectedCash);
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
          if (requestId !== this.cashRegistriesRequestId) return;
          this.cashRegistries.set([]);
          this.feedback.set({
            tone: 'error',
            title: 'Kasalar yuklenemedi',
            message: getErrorMessage(error, 'Sube kasa tanimlari alinamadi.'),
          });
        },
      });
  }

  protected loadDefinitionIssues(branchNo?: number | null): void {
    const requestId = ++this.definitionIssuesRequestId;
    this.definitionIssuesLoading.set(true);
    this.ayarIslemleriService
      .getCashRegisterDefinitionIssues(branchNo ?? null)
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

  protected toggleDefinitionIssues(): void {
    this.showDefinitionIssues.update((open) => !open);
  }

  protected openDefinitionIssue(issue: CashRegisterDefinitionIssueDto): void {
    this.clearGlobalSearch();
    this.highlightedTerminalNo.set(issue.terminalNo?.trim() || null);
    this.showDefinitionIssues.set(false);
    this.activeTab.set('terminals');

    const cash = this.cashRegistries().find(
      (item) => item.branchNo === issue.branchNo && item.cashNo === issue.cashNo,
    );
    if (cash) {
      this.scopeForm.patchValue({ cashNo: cash.cashNo }, { emitEvent: false });
      this.selectCashRegistry(cash);
      return;
    }

    this.previousBranchNo = issue.branchNo;
    this.scopeForm.patchValue(
      {
        branchNo: issue.branchNo,
        cashNo: issue.cashNo,
      },
      { emitEvent: false },
    );
    this.loadCashRegistries();
  }

  protected triggerGlobalTerminalSearchNow(): void {
    const trimmed = this.searchControl.value.trim();
    if (!trimmed) {
      this.clearGlobalSearch();
      return;
    }
    this.runGlobalTerminalSearch(trimmed);
  }

  protected clearGlobalSearch(): void {
    this.globalSearchRequestId++;
    this.searchControl.setValue('', { emitEvent: false });
    this.searchTerm.set('');
    this.globalSearchResults.set([]);
    this.globalSearchQueriedTerm.set('');
    this.globalSearchLoading.set(false);
  }

  protected openGlobalSearchInDirectory(): void {
    const query = this.globalSearchQueriedTerm() || this.searchControl.value.trim();
    this.locationSearchControl.setValue(query);
    this.locationOnlySelectedBranchControl.setValue(false);
    this.activeTab.set('locations');
    this.searchTerminalLocationsDirectory();
  }

  protected openGlobalSearchLocation(location: CashRegisterTerminalLocationDto): void {
    this.clearGlobalSearch();
    this.highlightedTerminalNo.set(location.terminalNo);
    this.openTerminalLocation(location);
  }

  protected isCurrentLocation(location: CashRegisterTerminalLocationDto): boolean {
    const selected = this.selectedCashRegistry();
    return (
      selected !== null &&
      selected.branchNo === location.branchNo &&
      selected.cashNo === location.cashNo
    );
  }

  protected isHighlightedTerminal(terminalNo: string): boolean {
    const highlighted = this.highlightedTerminalNo()?.trim();
    return (
      !!highlighted &&
      highlighted.localeCompare(terminalNo.trim(), 'tr', { sensitivity: 'accent' }) === 0
    );
  }

  private runGlobalTerminalSearch(query: string): void {
    const requestId = ++this.globalSearchRequestId;
    this.globalSearchLoading.set(true);
    this.globalSearchQueriedTerm.set(query);

    this.ayarIslemleriService
      .getCashRegisterTerminalLocations(query, null)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.globalSearchRequestId) {
            this.globalSearchLoading.set(false);
          }
        }),
      )
      .subscribe({
        next: (rows: CashRegisterTerminalLocationDto[]) => {
          if (requestId !== this.globalSearchRequestId) {
            return;
          }
          this.globalSearchResults.set(rows ?? []);
        },
        error: () => {
          if (requestId !== this.globalSearchRequestId) {
            return;
          }
          this.globalSearchResults.set([]);
        },
      });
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

    const requestId = ++this.terminalsRequestId;
    this.loadingAction.set('terminals');
    this.feedback.set(null);

    this.ayarIslemleriService
      .getCashRegisterTerminals(cashNo, branchNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.terminalsRequestId && this.loadingAction() === 'terminals') {
            this.loadingAction.set(null);
          }
        }),
      )
      .subscribe({
        next: (terminals: CashRegisterTerminalDto[]) => {
          if (requestId !== this.terminalsRequestId) {
            return;
          }

          const sorted = this.sortTerminals(terminals ?? []);
          this.terminals.set(sorted);
          if (!this.editingTerminal() && !this.terminalDraftForm.controls.terminalNo.dirty) {
            const primaryNo = this.getPrimaryTerminalNoForSelectedCash(sorted);
            this.terminalDraftForm.controls.terminalNo.setValue(primaryNo, { emitEvent: false });
            this.terminalLocationRequestId++;
            this.terminalLocations.set([]);
          }

          if (!terminals?.length) {
            this.feedback.set({
              tone: 'info',
              title: 'Terminal yok',
              message: `${branchNo}/${cashNo} kasasi icin Furpa terminal tanimi bulunmadi.`,
            });
          }
        },
        error: (error: unknown) => {
          if (requestId !== this.terminalsRequestId) {
            return;
          }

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
    this.terminals.set([]);
    this.terminalLocationRequestId++;
    this.terminalLocations.set([]);
    this.selectedCashRegistry.set(cashRegistry);
    this.previousBranchNo = cashRegistry.branchNo;
    this.scopeForm.patchValue(
      {
        branchNo: cashRegistry.branchNo,
        cashNo: cashRegistry.cashNo,
      },
      { emitEvent: false },
    );
    this.cashRegisterForm.patchValue(
      {
        branchNo: cashRegistry.branchNo,
        cashNo: cashRegistry.cashNo,
        cashType: cashRegistry.cashType,
      },
      { emitEvent: false },
    );
    this.cancelTerminalEdit();
    this.cancelMoveTerminalGroup();
    this.cancelRenameTerminalGroup();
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
            message: getErrorMessage(error, 'Terminal/finans numarasi kasa eslesmeleri alinirken hata olustu.'),
          });
        },
      });
  }

  protected openTerminalLocation(location: CashRegisterTerminalLocationDto): void {
    this.activeTab.set('terminals');
    this.highlightedTerminalNo.set(location.terminalNo);

    const existingCash = this.cashRegistries().find(
      (item) => item.branchNo === location.branchNo && item.cashNo === location.cashNo,
    );
    if (existingCash) {
      this.scopeForm.patchValue({ cashNo: existingCash.cashNo }, { emitEvent: false });
      this.selectCashRegistry(existingCash);
      return;
    }

    this.previousBranchNo = location.branchNo;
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

    this.terminalsRequestId++;
    if (this.loadingAction() === 'terminals') this.loadingAction.set(null);
    this.terminals.set([]);
    this.selectedCashRegistry.set(null);
    if (cashRegistry) {
      this.selectCashRegistry(cashRegistry);
    } else {
      this.editingTerminal.set(null);
      this.resetTerminalForm();
      this.cancelMoveTerminalGroup();
      this.cancelRenameTerminalGroup();
    }
  }

  protected newCashRegister(): void {
    this.cashRegistriesRequestId++;
    this.terminalsRequestId++;
    if (['cash', 'terminals'].includes(this.loadingAction() ?? '')) this.loadingAction.set(null);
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
          const updatedList = this.sortTerminals([
            ...this.terminals().filter((row) => row.id !== terminal.id),
            terminal,
          ]);
          this.terminals.set(updatedList);
          this.syncSelectedCashFinanceNumber(updatedList);
          this.cancelTerminalEdit();
          this.loadDefinitionIssues();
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

  protected checkTerminalLocation(silent = false): void {
    const terminalNo = getOptionalText(this.terminalDraftForm.controls.terminalNo.value);
    if (!terminalNo || terminalNo.length < 3) {
      this.terminalLocationRequestId++;
      this.terminalLocations.set([]);
      return;
    }

    const requestId = ++this.terminalLocationRequestId;
    if (!silent) {
      this.loadingAction.set('terminal-location');
    }

    this.ayarIslemleriService
      .getCashRegisterTerminalLocations(terminalNo, null)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (!silent && this.loadingAction() === 'terminal-location') {
            this.loadingAction.set(null);
          }
        }),
      )
      .subscribe({
        next: (locations: CashRegisterTerminalLocationDto[]) => {
          if (requestId !== this.terminalLocationRequestId) {
            return;
          }
          this.terminalLocations.set(locations ?? []);
          if (!locations?.length || silent) {
            return;
          }

          this.feedback.set({
            tone: 'info',
            title: 'POS/PAV zaten tanimli',
            message: `${terminalNo} su anda ${locations
              .map((item) => `${this.getBranchLabel(item.branchNo)} / Kasa #${item.cashNo}`)
              .join(', ')} altinda bulunuyor.`,
          });
        },
        error: (error: unknown) => {
          if (requestId !== this.terminalLocationRequestId) {
            return;
          }
          if (!silent) {
            this.feedback.set({
              tone: 'error',
              title: 'Terminal konumu bulunamadi',
              message: getErrorMessage(error, 'POS/PAV konumu kontrol edilemedi.'),
            });
          }
        },
      });
  }

  protected beginMoveTerminalGroup(terminal: CashRegisterTerminalDto): void {
    const selectedCash = this.selectedCashRegistry();
    if (!this.canUpdate() || !selectedCash) {
      return;
    }

    this.cancelRenameTerminalGroup();
    this.movingTerminalNo.set(terminal.terminalNo);
    this.moveTerminalForm.reset({
      targetBranchNo: selectedCash.branchNo,
      targetCashNo: null,
    });
    this.moveTargetCashRegistries.set(
      this.cashRegistries().filter((item) => item.cashNo !== selectedCash.cashNo),
    );
  }

  protected beginRenameTerminalGroup(terminalNo: string): void {
    const selectedCash = this.selectedCashRegistry();
    if (!this.canUpdate() || !selectedCash) {
      return;
    }

    this.cancelMoveTerminalGroup();
    this.renamingTerminalNo.set(terminalNo);
    const otherCandidates = this.terminals()
      .map((item) => item.terminalNo.trim())
      .filter(
        (item) =>
          item.length > 0 &&
          item.localeCompare(terminalNo.trim(), 'tr', { sensitivity: 'accent' }) !== 0,
      );
    const suggested = otherCandidates.length === 1 ? otherCandidates[0] : terminalNo;
    this.renameTerminalForm.reset({
      newTerminalNo: suggested,
    });
    setTimeout(() =>
      document.getElementById('rename-terminal-panel')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      }),
    );
  }

  protected cancelRenameTerminalGroup(): void {
    this.renamingTerminalNo.set(null);
    this.renameTerminalForm.reset({ newTerminalNo: '' });
  }

  protected applyRenameTargetSuggestion(targetTerminalNo: string): void {
    this.renameTerminalForm.controls.newTerminalNo.setValue(targetTerminalNo);
    this.renameTerminalForm.controls.newTerminalNo.markAsDirty();
  }

  protected async renameTerminalGroup(): Promise<void> {
    if (this.loadingAction()) return;
    const selectedCash = this.selectedCashRegistry();
    const currentTerminalNo = this.renamingTerminalNo();
    if (!selectedCash || !currentTerminalNo || this.renameTerminalForm.invalid || !this.canUpdate()) {
      this.renameTerminalForm.markAllAsTouched();
      return;
    }

    const newTerminalNo = getOptionalText(this.renameTerminalForm.controls.newTerminalNo.value);
    if (!newTerminalNo) {
      this.renameTerminalForm.markAllAsTouched();
      return;
    }

    if (currentTerminalNo.localeCompare(newTerminalNo, 'tr', { sensitivity: 'accent' }) === 0) {
      this.feedback.set({
        tone: 'error',
        title: 'Ayni POS/PAV numarasi',
        message: 'Yeni POS/PAV numarasi mevcut numaradan farkli olmalidir.',
      });
      return;
    }

    const isMerging = this.terminals().some(
      (item) =>
        item.terminalNo.trim().localeCompare(newTerminalNo, 'tr', { sensitivity: 'accent' }) === 0,
    );
    const affectedCount = this.terminals().filter(
      (item) =>
        item.terminalNo.trim().localeCompare(currentTerminalNo, 'tr', { sensitivity: 'accent' }) ===
        0,
    ).length;

    const confirmed = await this.confirmDialog.confirm({
      title: isMerging ? 'POS/PAV grubu birlestirilsin mi?' : 'POS/PAV numarasi guncellensin mi?',
      message: isMerging
        ? `${currentTerminalNo} altindaki ${affectedCount} banka satiri ${newTerminalNo} grubuyla birlestirilecek.`
        : `${currentTerminalNo} altindaki ${affectedCount} banka satirinin tamami ${newTerminalNo} olarak guncellenecek.`,
      confirmText: isMerging ? 'Birlestir' : 'PAV No Guncelle',
      tone: 'warning',
    });
    if (!confirmed || this.loadingAction() || !this.canUpdate() ||
        this.selectedCashRegistry()?.branchNo !== selectedCash.branchNo ||
        this.selectedCashRegistry()?.cashNo !== selectedCash.cashNo ||
        this.renamingTerminalNo() !== currentTerminalNo) {
      return;
    }

    this.loadingAction.set('rename');
    this.feedback.set(null);
    this.ayarIslemleriService
      .renameCashRegisterTerminalGroup(selectedCash.branchNo, selectedCash.cashNo, currentTerminalNo, {
        newTerminalNo,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAction.set(null)),
      )
      .subscribe({
        next: (updatedRows: CashRegisterTerminalDto[]) => {
          if (this.selectedCashRegistry()?.branchNo !== selectedCash.branchNo ||
              this.selectedCashRegistry()?.cashNo !== selectedCash.cashNo) {
            this.loadDefinitionIssues();
            return;
          }
          const updatedIds = new Set(updatedRows.map((row) => row.id));
          const merged = this.sortTerminals([
            ...this.terminals().filter((row) => !updatedIds.has(row.id)),
            ...updatedRows,
          ]);
          this.terminals.set(merged);
          this.syncSelectedCashFinanceNumber(merged);
          this.cancelRenameTerminalGroup();
          this.cancelTerminalEdit();
          this.loadDefinitionIssues();
          this.feedback.set({
            tone: 'success',
            title: isMerging ? 'POS/PAV grubu birlestirildi' : 'POS/PAV numarasi guncellendi',
            message: `${updatedRows.length} banka satiri ${newTerminalNo} olarak guncellendi.`,
          });
        },
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'POS/PAV numarasi guncellenemedi',
            message: getErrorMessage(error, 'POS/PAV numarasi degistirilemedi.'),
          });
        },
      });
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
          this.loadDefinitionIssues();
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
          this.loadDefinitionIssues();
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

          this.loadDefinitionIssues();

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
          this.loadDefinitionIssues();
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
    this.terminalLocationRequestId++;
    this.terminalLocations.set([]);
    this.terminalDraftForm.reset(
      {
        terminalNo: this.selectedCashRegistry() ? this.getPrimaryTerminalNoForSelectedCash() : '',
        bank: this.getDefaultTerminalBankName(),
        terminalId: '',
        merchantNo: '',
      },
      { emitEvent: false },
    );
  }

  private getPrimaryTerminalNoForSelectedCash(
    rows: readonly CashRegisterTerminalDto[] = this.terminals(),
  ): string {
    const distinct = [
      ...new Set(rows.map((item) => item.terminalNo.trim()).filter((item) => item.length > 0)),
    ];
    if (distinct.length === 1) {
      return distinct[0];
    }

    const fromCash = this.selectedCashRegistry()?.cashFinanceNumber?.trim() ?? '';
    return fromCash && !fromCash.includes(',') ? fromCash : '';
  }

  private syncSelectedCashFinanceNumber(rows: readonly CashRegisterTerminalDto[]): void {
    const selectedCash = this.selectedCashRegistry();
    if (!selectedCash) {
      return;
    }

    const distinct = [
      ...new Set(rows.map((item) => item.terminalNo.trim()).filter((item) => item.length > 0)),
    ];
    const nextFinanceNumber = distinct.join(', ');
    const updatedCash: CashRegistryDto = {
      ...selectedCash,
      cashFinanceNumber: nextFinanceNumber,
    };
    this.selectedCashRegistry.set(updatedCash);
    this.cashRegistries.update((items) =>
      this.sortCashRegistries([
        ...items.filter(
          (item) => !(item.branchNo === updatedCash.branchNo && item.cashNo === updatedCash.cashNo),
        ),
        updatedCash,
      ]),
    );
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
