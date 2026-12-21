import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import {
  EntegrasyonIslemleriService,
  HksOperationDto
} from '../../../../core/api/module-services/entegrasyon-islemleri.service';
import { getErrorMessage } from '../../settings/settings-task.helpers';

type HksServiceGroup = 'genel' | 'urun' | 'bildirim';

@Component({
  selector: 'app-hks',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './hks.component.html',
  styleUrl: './hks.component.scss'
})
export class HksComponent {
  private readonly api = inject(EntegrasyonIslemleriService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly groups: readonly { id: HksServiceGroup; label: string }[] = [
    { id: 'genel', label: 'Genel' },
    { id: 'urun', label: 'Urun' },
    { id: 'bildirim', label: 'Bildirim' }
  ];
  protected readonly operations = signal<HksOperationDto[]>([]);
  protected readonly group = signal<HksServiceGroup>('genel');
  protected readonly selected = signal<HksOperationDto | null>(null);
  protected readonly loading = signal(false);
  protected readonly running = signal(false);
  protected readonly error = signal('');
  protected readonly result = signal('');
  protected readonly responseCode = signal('');
  protected readonly responseMessages = signal<string[]>([]);
  protected readonly visibleOperations = computed(() =>
    this.operations().filter((item) => item.service === this.group())
  );
  protected requestText = '{}';

  constructor() {
    this.refresh();
  }

  protected refresh(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.getHksOperations().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: (operations: HksOperationDto[]) => {
        this.operations.set(operations);
        const current = operations.find((item: HksOperationDto) => item.code === this.selected()?.code);
        const next = current ?? this.visibleOperations()[0] ?? operations[0] ?? null;
        if (next) this.group.set(next.service);
        this.select(next);
      },
      error: (error: unknown) => this.error.set(getErrorMessage(error, 'HKS islemleri yuklenemedi.'))
    });
  }

  protected chooseGroup(group: HksServiceGroup): void {
    this.group.set(group);
    this.select(this.visibleOperations()[0] ?? null);
  }

  protected select(operation: HksOperationDto | null): void {
    this.selected.set(operation);
    this.result.set('');
    this.responseCode.set('');
    this.responseMessages.set([]);
    this.error.set('');
    this.requestText = JSON.stringify(operation?.requestTemplate ?? {}, null, 2);
  }

  protected execute(): void {
    const operation = this.selected();
    if (!operation || !operation.isEnabled || this.running()) return;

    let request: unknown;
    try {
      request = JSON.parse(this.requestText);
    } catch {
      this.error.set('Istek gecerli JSON olmali.');
      return;
    }

    if (operation.isWrite && !window.confirm(
      'Bu islem HKS kaydi olusturur. KUNYENET gonderimi kapatildi ve kayit HKS\'de kontrol edildi mi?'
    )) return;

    this.running.set(true);
    this.error.set('');
    this.result.set('');
    this.responseCode.set('');
    this.responseMessages.set([]);
    this.api.executeHksOperation(operation.code, request).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.running.set(false))
    ).subscribe({
      next: (response: unknown) => {
        this.result.set(JSON.stringify(response, null, 2));
        if (response && typeof response === 'object') {
          const body = response as Record<string, unknown>;
          this.responseCode.set(String(body['IslemKodu'] ?? ''));
          const errors = body['HataKodlari'];
          this.responseMessages.set(Array.isArray(errors)
            ? errors.map((item: unknown) => String((item as Record<string, unknown>)?.['Mesaj'] ?? ''))
                .filter(Boolean)
            : []);
        }
      },
      error: (error: unknown) => this.error.set(getErrorMessage(error, 'HKS islemi tamamlanamadi.'))
    });
  }

  protected label(operation: HksOperationDto): string {
    return operation.name.replace(/^(GenelServis|UrunService|BildirimServis)/, '')
      .replace(/([a-z])([A-Z])/g, '$1 $2');
  }
}
