import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ProductLookupItemDto } from '@interfaces';
import { Subject, of } from 'rxjs';

import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { FiyatGorListComponent } from './fiyat-gor-list.component';

describe('FiyatGorListComponent price searches', () => {
  let fixture: ComponentFixture<FiyatGorListComponent>;
  let service: jasmine.SpyObj<AramaService>;
  let input: HTMLInputElement;
  let button: HTMLButtonElement;
  let first: Subject<ProductLookupItemDto[]>;
  let second: Subject<ProductLookupItemDto[]>;

  beforeEach(() => {
    first = new Subject<ProductLookupItemDto[]>();
    second = new Subject<ProductLookupItemDto[]>();
    service = jasmine.createSpyObj<AramaService>('AramaService', ['searchPrices']);
    service.searchPrices.and.returnValues(first, second, of([]));
    TestBed.configureTestingModule({
      imports: [FiyatGorListComponent],
      providers: [
        { provide: AramaService, useValue: service },
        { provide: AuthService, useValue: { currentUser: () => null } }
      ]
    });
    fixture = TestBed.createComponent(FiyatGorListComponent);
    fixture.detectChanges();
    input = fixture.nativeElement.querySelector('input[type="search"]');
    button = fixture.nativeElement.querySelector('.primary-action');
  });

  function submit(query: string): void {
    input.value = query;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
  }

  it('ignores repeat Enter while pending and allows a retry after an error', () => {
    submit('sut');
    submit(' sut ');
    expect(service.searchPrices).toHaveBeenCalledOnceWith('sut', undefined, 20, undefined);
    first.error({ error: 'failed' });
    submit('sut');
    expect(service.searchPrices).toHaveBeenCalledTimes(2);
  });

  it('keeps filter changes distinct and ignores stale errors and completion', () => {
    submit('sut');
    fixture.nativeElement.querySelector('input[type="checkbox"]').click();
    submit('sut');
    expect(service.searchPrices).toHaveBeenCalledWith('sut', undefined, 20, false);
    first.error({ error: 'stale' });
    fixture.detectChanges();
    expect(button.disabled).toBeTrue();
    expect(fixture.nativeElement.textContent).not.toContain('stale');
    second.complete();
    fixture.detectChanges();
    expect(button.disabled).toBeFalse();
    submit('sut');
    expect(service.searchPrices).toHaveBeenCalledTimes(3);
  });

  it('reuses an earlier pending query and keeps cleared results empty', () => {
    submit('sut');
    submit('su');
    submit('sut');
    expect(service.searchPrices).toHaveBeenCalledTimes(2);
    second.complete();
    fixture.detectChanges();
    expect(button.disabled).toBeTrue();
    fixture.nativeElement.querySelector('.ghost-action').click();
    first.next([{ stockCode: 'old' } as ProductLookupItemDto]);
    first.complete();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.product-card')).toBeNull();
    expect(button.disabled).toBeFalse();
  });
});
