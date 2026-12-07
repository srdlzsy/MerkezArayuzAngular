import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, input, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import type {
  KasaHareketBranchDto,
  KasaHareketGunlukSatisIadeRaporuRowDto
} from '@interfaces';

import { KasaIslemleriService } from '../../../../core/api/module-services/kasa-islemleri.service';
import { resolveHttpErrorMessage } from '../../core/api-error.helpers';

@Component({
  selector: 'app-kasa-hareket-gunluk-satis-iade-raporu',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './gunluk-satis-iade-raporu.component.html',
  styleUrl: './gunluk-satis-iade-raporu.component.scss'
})
export class KasaHareketGunlukSatisIadeRaporuComponent {
  readonly branches = input.required<KasaHareketBranchDto[]>();
  protected readonly rows = signal<KasaHareketGunlukSatisIadeRaporuRowDto[]>([]);
  protected readonly loading = signal(false);
  protected readonly queried = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  private readonly today = this.getToday();
  protected readonly filterForm = new FormGroup({
    startDate: new FormControl<string>(this.today, { nonNullable: true }),
    endDate: new FormControl<string>(this.getNextDate(this.today), { nonNullable: true }),
    branchNo: new FormControl<number | null>(null)
  });
  private readonly destroyRef = inject(DestroyRef);
  private readonly kasaIslemleriService = inject(KasaIslemleriService);

  protected fetchReport(): void {
    const { startDate, endDate, branchNo } = this.filterForm.getRawValue();

    if (!startDate || !endDate || startDate >= endDate) {
      this.rows.set([]);
      this.queried.set(true);
      this.errorMessage.set(
        'Baslangic tarihi bitis tarihinden once olmalidir. Bitis tarihi araliga dahil degildir.'
      );
      return;
    }

    this.errorMessage.set(null);
    this.rows.set([]);
    this.queried.set(false);
    this.loading.set(true);
    this.kasaIslemleriService
      .getKasaHareketGunlukSatisIadeRaporu({
        startDate,
        endDate,
        branchNo: branchNo ?? undefined
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (rows: KasaHareketGunlukSatisIadeRaporuRowDto[]) => {
          this.rows.set(rows ?? []);
          this.queried.set(true);
        },
        error: (error: unknown) => {
          this.queried.set(true);
          this.errorMessage.set(
            error instanceof HttpErrorResponse
              ? resolveHttpErrorMessage(error, 'Rapor sorgulanirken bir hata olustu.')
              : 'Rapor sorgulanirken beklenmeyen bir hata olustu.'
          );
        }
      });
  }

  private getToday(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private getNextDate(dateValue: string): string {
    const [year, month, day] = dateValue.split('-').map(Number);
    return this.formatDate(new Date(Date.UTC(year, month - 1, day + 1)));
  }

  private formatDate(date: Date): string {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
