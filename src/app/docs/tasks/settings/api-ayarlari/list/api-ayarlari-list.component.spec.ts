import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AyarIslemleriService } from '../../../../../core/api/module-services/ayar-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { ApiAyarlariListComponent } from './api-ayarlari-list.component';

describe('ApiAyarlariListComponent branch host editor', () => {
  function create() {
    TestBed.configureTestingModule({
      imports: [ApiAyarlariListComponent],
      providers: [
        { provide: AyarIslemleriService, useValue: {} },
        { provide: AuthService, useValue: { currentUser: signal(null) } },
        { provide: AppConfirmDialogService, useValue: {} }
      ]
    });
    const component = TestBed.createComponent(ApiAyarlariListComponent).componentInstance as any;
    component.draft.set({ branchPosPriceSync: { warehouseHosts: { '103': '192.168.3.2', '116': '192.168.16.2' } } });
    return component;
  }

  function change(value: string): Event {
    const input = document.createElement('input');
    input.value = value;
    return { target: input } as unknown as Event;
  }

  it('edits and removes individual hosts without JSON input or affecting the other branch', () => {
    const component = create();
    const path = 'branchPosPriceSync.warehouseHosts';
    component.updateMapEntry(path, '103', 'value', change('192.168.3.9'));
    component.removeMapEntry(path, '116');
    expect(component.getValue(path)).toEqual({ '103': '192.168.3.9' });
    component.addMapEntry(path);
    component.updateMapEntry(path, '', 'key', change('142'));
    component.updateMapEntry(path, '142', 'value', change('192.168.42.2'));
    expect(component.mapEntries(path)).toEqual([{ key: '103', value: '192.168.3.9' }, { key: '142', value: '192.168.42.2' }]);
  });

  it('rejects duplicate or invalid warehouse keys without losing either mapping', () => {
    const component = create();
    const path = 'branchPosPriceSync.warehouseHosts';
    component.updateMapEntry(path, '103', 'key', change('116'));
    component.updateMapEntry(path, '103', 'key', change('__proto__'));
    expect(component.mapEntries(path).length).toBe(2);
    expect(component.getValue(path)['103']).toBe('192.168.3.2');
    expect(component.feedback().tone).toBe('error');
  });
});
