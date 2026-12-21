import { TestBed } from '@angular/core/testing';
import { MikroEditorNavigationComponent } from './mikro-editor-navigation.component';
import type { EditorTab } from './mikro-evrak-duzenleme.helpers';

describe('MikroEditorNavigationComponent', () => {
  function create(allowed: EditorTab[] = ['stock-card', 'stock-movement', 'company-order']) {
    TestBed.configureTestingModule({imports: [MikroEditorNavigationComponent]});
    const fixture = TestBed.createComponent(MikroEditorNavigationComponent);
    fixture.componentRef.setInput('allowedTabs', allowed);
    fixture.componentRef.setInput('activeTab', 'stock-movement');
    fixture.componentInstance.tabSelected.subscribe(tab => fixture.componentRef.setInput('activeTab', tab));
    fixture.detectChanges();
    return fixture;
  }

  it('only renders permitted sections and separates cards from document tabs', () => {
    const fixture = create(['stock-movement']);
    expect(fixture.nativeElement.querySelectorAll('.navigation-tabs button').length).toBe(1);
    expect(fixture.nativeElement.querySelector('.navigation-groups')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('option').length).toBe(1);
  });

  it('remembers the document tab when returning from cards and disables switching during writes', () => {
    const fixture = create();
    const tabs = fixture.nativeElement.querySelectorAll('.navigation-tabs button') as NodeListOf<HTMLButtonElement>;
    tabs[1].click();
    fixture.detectChanges();
    const groups = fixture.nativeElement.querySelectorAll('.navigation-groups button') as NodeListOf<HTMLButtonElement>;
    groups[1].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.activeTab()).toBe('stock-card');
    groups[0].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.activeTab()).toBe('company-order');
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    expect(Array.from(fixture.nativeElement.querySelectorAll('button')).every(button => (button as HTMLButtonElement).disabled)).toBeTrue();
  });
});
