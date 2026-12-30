import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { KasaCiroAktarimiListComponent } from './kasa-ciro-aktarimi-list.component';

describe('Kasa ciro aktarımı yetkileri', () => {
  function setup(actions: string[]) {
    const permissions = actions.map(action => 'kasa-islemleri.kasa-ciro-aktarimi.' + action);
    const list = jasmine.createSpy('list').and.returnValue(of([]));
    const send = jasmine.createSpy('send').and.returnValue(of({ errors: [], warnings: [] }));
    TestBed.configureTestingModule({
      imports: [KasaCiroAktarimiListComponent],
      providers: [
        { provide: AuthService, useValue: { currentUser: () => ({ permissions }) } },
        { provide: KasaIslemleriService, useValue: { getKasaCiroAktarimiSubeleri: list, importKasaCiroMetin: send } },
        { provide: AppConfirmDialogService, useValue: {} }
      ]
    });
    const fixture = TestBed.createComponent(KasaCiroAktarimiListComponent);
    fixture.detectChanges();
    return { list, send, component: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
  }

  it('does not request the branch list on init or refresh without list permission', () => {
    const { component, root, list } = setup(['create']);
    component['loadBranches']();
    expect(list).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Şube listesini görüntüleme yetkiniz yok');
    expect(root.querySelector('select')).toBeNull();
  });

  it('lists branches without allowing imports for a read-only user', async () => {
    const { component, root, list, send } = setup(['list']);
    expect(list).toHaveBeenCalledTimes(1);
    expect(root.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled).toBeTrue();
    await component['runImport']();
    expect(send).not.toHaveBeenCalled();
  });

  it('preserves the preview flow for authorized users', async () => {
    const { component, list, send } = setup(['list', 'create']);
    expect(list).toHaveBeenCalledTimes(1);
    await component['runImport']();
    expect(send).toHaveBeenCalledOnceWith(jasmine.objectContaining({ dryRun: true }));
  });
});
