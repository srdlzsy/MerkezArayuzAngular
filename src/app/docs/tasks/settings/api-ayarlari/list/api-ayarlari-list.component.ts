import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import type {
  ApiRuntimeSettingAuditDto,
  ApiRuntimeSettingFieldDto,
  ApiRuntimeSettingSectionDto,
  ApiRuntimeSettingValue,
} from '@interfaces';

import { AyarIslemleriService } from '../../../../../core/api/module-services/ayar-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import {
  ActionFeedback,
  getErrorMessage,
  hasSettingsPermission,
} from '../../settings-task.helpers';

const TASK_ID = 'api-ayarlari';
const PERMISSION_PREFIX = 'ayar-islemleri.api-ayarlari';

@Component({
  selector: 'app-api-ayarlari-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './api-ayarlari-list.component.html',
  styleUrl: './api-ayarlari-list.component.scss',
})
export class ApiAyarlariListComponent implements OnInit {
  protected readonly page: DocsContentPage = DOCS_PAGES[TASK_ID];
  protected readonly sections = signal<ApiRuntimeSettingSectionDto[]>([]);
  protected readonly selected = signal<ApiRuntimeSettingSectionDto | null>(null);
  protected readonly history = signal<ApiRuntimeSettingAuditDto[]>([]);
  protected readonly draft = signal<ApiRuntimeSettingValue>({});
  protected readonly reason = signal('');
  protected readonly feedback = signal<ActionFeedback | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly isHistoryLoading = signal(false);

  protected readonly canList = computed(() => this.hasPermission(`${PERMISSION_PREFIX}.list`));
  protected readonly canViewDetail = computed(() =>
    this.hasPermission(`${PERMISSION_PREFIX}.detail`),
  );
  protected readonly canUpdate = computed(() => this.hasPermission(`${PERMISSION_PREFIX}.update`));
  protected readonly canUpdateCritical = computed(() =>
    this.hasPermission(`${PERMISSION_PREFIX}.critical-settings`),
  );
  protected readonly canSave = computed(() => {
    const selected = this.selected();
    return (
      !!selected &&
      this.canUpdate() &&
      (!selected.isCritical || this.canUpdateCritical()) &&
      this.reason().trim().length >= 5 &&
      !this.isSaving()
    );
  });

  private readonly api = inject(AyarIslemleriService);
  private readonly authService = inject(AuthService);
  private readonly confirmDialog = inject(AppConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);
  private selectionRevision = 0;

  ngOnInit(): void {
    if (!this.canList()) {
      this.setFeedback('error', 'Yetki gerekli', 'API ayarlarini goruntuleme yetkiniz bulunmuyor.');
      return;
    }

    this.loadSections();
  }

  protected selectSection(section: ApiRuntimeSettingSectionDto): void {
    this.selected.set(section);
    this.draft.set(this.cloneValue(section.effectiveValue));
    this.reason.set('');
    this.feedback.set(null);
    this.history.set([]);
    this.loadHistory(section.sectionName);
  }

  protected getValue(path: string): unknown {
    let value: unknown = this.draft();
    for (const segment of path.split('.')) {
      if (!this.isRecord(value)) {
        return null;
      }
      value = value[segment];
    }
    return value;
  }

  protected getInputValue(field: ApiRuntimeSettingFieldDto): string | number {
    const value = this.getValue(field.path);
    if (Array.isArray(value)) {
      return value.join(', ');
    }
    return typeof value === 'string' || typeof value === 'number' ? value : '';
  }

  protected getBooleanValue(path: string): boolean {
    return this.getValue(path) === true;
  }

  protected mapEntries(path: string): { key: string; value: string }[] {
    const value = this.getValue(path);
    return this.isRecord(value) ? Object.entries(value).map(([key, item]) => ({ key, value: String(item ?? '') })) : [];
  }

  protected addMapEntry(path: string): void {
    const entries = this.mapEntries(path);
    if (!entries.some(entry => entry.key === '')) this.setValue(path, Object.fromEntries([...entries.map(entry => [entry.key, entry.value]), ['', '']]));
  }

  protected removeMapEntry(path: string, key: string): void {
    this.setValue(path, Object.fromEntries(this.mapEntries(path).filter(entry => entry.key !== key).map(entry => [entry.key, entry.value])));
  }

  protected updateMapEntry(path: string, key: string, part: 'key' | 'value', event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    const raw = event.target.value.trim();
    const entries = this.mapEntries(path);
    if (part === 'key' && (entries.some(entry => entry.key !== key && entry.key === raw) || !/^[1-9]\d{0,3}$/.test(raw))) {
      event.target.value = key;
      this.setFeedback('error', 'Depo numarasi gecersiz', '1-9999 arasinda, listede bulunmayan bir depo numarasi girin.');
      return;
    }
    this.setValue(path, Object.fromEntries(entries.map(entry => entry.key !== key ? [entry.key, entry.value]
      : [part === 'key' ? raw : key, part === 'value' ? raw : entry.value])));
  }

  protected isOptionSelected(field: ApiRuntimeSettingFieldDto, optionValue: string): boolean {
    return this.getInputValue(field) === optionValue;
  }

  protected updateBoolean(path: string, event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.setValue(path, input.checked);
    }
  }

  protected updateField(field: ApiRuntimeSettingFieldDto, event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement)) {
      return;
    }

    const raw = input.value;
    if (field.type === 'number') {
      this.setValue(field.path, raw === '' ? 0 : Number(raw));
      return;
    }

    if (field.type === 'number-list') {
      const values = raw
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
        .map((item) => Number(item))
        .filter((item) => Number.isFinite(item));
      this.setValue(field.path, values);
      return;
    }

    if (field.type === 'string-list') {
      this.setValue(
        field.path,
        raw
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      );
      return;
    }

    this.setValue(field.path, raw);
  }

  protected updateReason(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLTextAreaElement) {
      this.reason.set(input.value);
    }
  }

  protected revertDraft(): void {
    const selected = this.selected();
    if (!selected) return;
    this.draft.set(this.cloneValue(selected.effectiveValue));
    this.reason.set('');
    this.feedback.set(null);
  }

  protected async save(): Promise<void> {
    const selected = this.selected();
    if (!selected || !this.canSave()) return;

    const confirmed = await this.confirmDialog.confirm({
      title: selected.isCritical ? 'Kritik ayar degistirilsin mi?' : 'Ayar kaydedilsin mi?',
      message: `${selected.displayName} ayarlari Auth DB uzerinden etkinlestirilecek.`,
      details: selected.sectionName === 'Hks' && this.getBooleanValue('enableNotifications')
        ? 'HKS bildirim kaydi acilacak. KUNYENET yazicisini durdurup bekleyen ve sonucu belirsiz kayitlari kontrol etmeden devam etmeyin. Degisiklik tum API instance larinda en gec 10 saniye icinde uygulanir.'
        : 'Degisiklik tum API instance larinda en gec 10 saniye icinde uygulanir.',
      confirmText: 'Kaydet',
      tone: selected.isCritical ? 'danger' : 'warning',
    });
    if (!confirmed) return;

    this.isSaving.set(true);
    this.api
      .updateApiRuntimeSetting(selected.sectionName, {
        value: this.cloneValue(this.draft()),
        expectedVersion: selected.version,
        changeReason: this.reason().trim(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSaving.set(false)),
      )
      .subscribe({
        next: (updated: ApiRuntimeSettingSectionDto) => {
          this.replaceSection(updated);
          this.selectSection(updated);
          this.setFeedback('success', 'Ayar uygulandi', 'DB override etkin ve degisiklik kaydedildi.');
        },
        error: (error: unknown) =>
          this.setFeedback(
            'error',
            'Ayar kaydedilemedi',
            getErrorMessage(error, 'Ayar dogrulamasi veya kayit islemi basarisiz.'),
          ),
      });
  }

  protected async resetToDefault(): Promise<void> {
    const selected = this.selected();
    if (!selected || selected.source !== 'Database' || !this.canSave()) return;

    const confirmed = await this.confirmDialog.confirm({
      title: 'Dosya ayarina donulsun mu?',
      message: `${selected.displayName} icin DB override kaldirilacak.`,
      details: 'IIS tarafindaki appsettings degeri yeniden etkin olur; audit gecmisi silinmez.',
      confirmText: 'Varsayilana Don',
      tone: selected.isCritical ? 'danger' : 'warning',
    });
    if (!confirmed) return;

    this.isSaving.set(true);
    this.api
      .resetApiRuntimeSetting(selected.sectionName, {
        expectedVersion: selected.version,
        changeReason: this.reason().trim(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSaving.set(false)),
      )
      .subscribe({
        next: (updated: ApiRuntimeSettingSectionDto) => {
          this.replaceSection(updated);
          this.selectSection(updated);
          this.setFeedback('success', 'DB override kaldirildi', 'Dosya ayari yeniden etkinlestirildi.');
        },
        error: (error: unknown) =>
          this.setFeedback(
            'error',
            'Varsayilana donulemedi',
            getErrorMessage(error, 'DB override kaldirilamadi.'),
          ),
      });
  }

  protected trackSection(_index: number, section: ApiRuntimeSettingSectionDto): string {
    return section.sectionName;
  }

  protected trackField(_index: number, field: ApiRuntimeSettingFieldDto): string {
    return field.path;
  }

  private loadSections(): void {
    this.isLoading.set(true);
    this.api
      .getApiRuntimeSettings()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (sections: ApiRuntimeSettingSectionDto[]) => {
          this.sections.set(sections);
          const currentName = this.selected()?.sectionName;
          const selection =
            sections.find((item: ApiRuntimeSettingSectionDto) => item.sectionName === currentName) ??
            sections[0];
          if (selection) this.selectSection(selection);
        },
        error: (error: unknown) =>
          this.setFeedback(
            'error',
            'API ayarlari alinamadi',
            getErrorMessage(error, 'Ayar listesi yuklenemedi.'),
          ),
      });
  }

  private loadHistory(sectionName: string): void {
    if (!this.canViewDetail()) return;
    const revision = ++this.selectionRevision;
    this.isHistoryLoading.set(true);
    this.api
      .getApiRuntimeSettingHistory(sectionName)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (revision === this.selectionRevision) this.isHistoryLoading.set(false);
        }),
      )
      .subscribe({
        next: (history: ApiRuntimeSettingAuditDto[]) => {
          if (revision === this.selectionRevision) this.history.set(history);
        },
        error: () => {
          if (revision === this.selectionRevision) this.history.set([]);
        },
      });
  }

  private replaceSection(updated: ApiRuntimeSettingSectionDto): void {
    this.sections.update((items) =>
      items.map((item) => (item.sectionName === updated.sectionName ? updated : item)),
    );
  }

  private setValue(path: string, value: unknown): void {
    const next = this.cloneValue(this.draft());
    const segments = path.split('.');
    let current: ApiRuntimeSettingValue = next;
    for (const segment of segments.slice(0, -1)) {
      const child = current[segment];
      if (!this.isRecord(child)) current[segment] = {};
      current = current[segment] as ApiRuntimeSettingValue;
    }
    current[segments.at(-1)!] = value;
    this.draft.set(next);
  }

  private cloneValue(value: ApiRuntimeSettingValue): ApiRuntimeSettingValue {
    return JSON.parse(JSON.stringify(value)) as ApiRuntimeSettingValue;
  }

  private isRecord(value: unknown): value is ApiRuntimeSettingValue {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  private hasPermission(permissionCode: string): boolean {
    return hasSettingsPermission(this.authService, TASK_ID, permissionCode);
  }

  private setFeedback(tone: ActionFeedback['tone'], title: string, message: string): void {
    this.feedback.set({ tone, title, message });
  }
}
