import { TestBed } from '@angular/core/testing';
import { TrendyolGoNavigationComponent } from './trendyol-go-navigation.component';
import type { TrendyolGoView } from './trendyol-go-navigation.config';

describe('TrendyolGoNavigationComponent', () => {
  function create(views: TrendyolGoView[] = ['orders', 'claims', 'store-products', 'management', 'advanced']) {
    const fixture = TestBed.createComponent(TrendyolGoNavigationComponent);
    fixture.componentRef.setInput('availableViews', views);
    fixture.componentRef.setInput('activeView', 'orders');
    fixture.componentInstance.viewSelected.subscribe(view => {
      fixture.componentRef.setInput('activeView', view);
      fixture.detectChanges();
    });
    fixture.detectChanges();
    return fixture;
  }

  it('separates daily operations from management and remembers the last tab in each group', () => {
    const fixture = create();
    const groups = fixture.nativeElement.querySelectorAll('.navigation-groups button') as NodeListOf<HTMLButtonElement>;
    let tabs = fixture.nativeElement.querySelectorAll('.navigation-tabs button') as NodeListOf<HTMLButtonElement>;
    expect(tabs.length).toBe(3);
    tabs[1].click();
    groups[1].click();
    tabs = fixture.nativeElement.querySelectorAll('.navigation-tabs button');
    expect(tabs[0].textContent).toContain('Ayarlar');
    groups[0].click();
    expect(fixture.componentInstance.activeView()).toBe('claims');
  });

  it('does not expose forbidden desktop or mobile tabs', () => {
    const fixture = create(['orders', 'claims']);
    expect(fixture.nativeElement.querySelector('.navigation-groups')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('option').length).toBe(2);
    expect(fixture.nativeElement.textContent).not.toContain('Teknik İşlemler');
  });

  it('keeps the mobile selection in sync when a shortcut opens workflow history', () => {
    const fixture = create(['orders', 'workflows', 'management']);
    fixture.componentRef.setInput('activeView', 'workflows');
    fixture.detectChanges();
    fixture.componentRef.setInput('availableViews', ['orders', 'claims', 'workflows', 'management']);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('select').value).toBe('workflows');
  });

  it('supports the compact mobile selector', () => {
    const fixture = create();
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    select.value = 'store-products';
    select.dispatchEvent(new Event('change'));
    expect(fixture.componentInstance.activeView()).toBe('store-products');
  });
});
