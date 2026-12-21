import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MIKRO_EDITOR_TABS, type EditorTab } from './mikro-evrak-duzenleme.helpers';

@Component({
  selector: 'app-mikro-editor-navigation', standalone: true,
  imports: [CommonModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="editor-navigation" aria-label="Düzeltme bölümleri">
      <div class="navigation-groups" *ngIf="groups().length > 1">
        <button type="button" *ngFor="let group of groups()" [disabled]="disabled()"
          [class.is-active]="group.key === activeGroup()" [attr.aria-pressed]="group.key === activeGroup()"
          (click)="selectGroup(group.key)">
          <i class="fa-solid" [ngClass]="group.icon" aria-hidden="true"></i>{{ group.label }}
        </button>
      </div>
      <div class="navigation-tabs">
        <button type="button" *ngFor="let tab of visibleTabs()" [disabled]="disabled()"
          [class.is-active]="tab.id === activeTab()" [attr.aria-current]="tab.id === activeTab() ? 'page' : null"
          (click)="selectTab(tab.id)">
          <i class="fa-solid" [ngClass]="tab.icon" aria-hidden="true"></i>{{ tab.label }}
        </button>
      </div>
      <label class="mobile-navigation">
        <span>Bölüm</span>
        <select [value]="activeTab()" [disabled]="disabled()" (change)="selectValue($event)">
          <optgroup *ngFor="let group of groups()" [label]="group.label">
            <ng-container *ngFor="let tab of availableTabs()">
              <option *ngIf="tab.group === group.key" [value]="tab.id">{{ tab.label }}</option>
            </ng-container>
          </optgroup>
        </select>
      </label>
    </nav>
  `,
  styleUrl: './mikro-editor-navigation.component.scss'
})
export class MikroEditorNavigationComponent {
  readonly allowedTabs = input.required<readonly EditorTab[]>();
  readonly activeTab = input.required<EditorTab>();
  readonly disabled = input(false);
  readonly tabSelected = output<EditorTab>();
  protected readonly availableTabs = computed(() => MIKRO_EDITOR_TABS.filter(tab => this.allowedTabs().includes(tab.id)));
  protected readonly activeGroup = computed(() => MIKRO_EDITOR_TABS.find(tab => tab.id === this.activeTab())?.group ?? 'documents');
  protected readonly groups = computed(() => [
    { key: 'documents' as const, label: 'Evraklar', icon: 'fa-file-lines' },
    { key: 'cards' as const, label: 'Kartlar', icon: 'fa-address-card' }
  ].filter(group => this.availableTabs().some(tab => tab.group === group.key)));
  protected readonly visibleTabs = computed(() => this.availableTabs().filter(tab => tab.group === this.activeGroup()));
  private readonly lastTab: Partial<Record<'documents' | 'cards', EditorTab>> = {};

  protected selectTab(id: EditorTab): void {
    const tab = this.availableTabs().find(item => item.id === id);
    if (!tab || this.disabled()) return;
    this.lastTab[this.activeGroup()] = this.activeTab();
    this.lastTab[tab.group] = id;
    this.tabSelected.emit(id);
  }

  protected selectGroup(group: 'documents' | 'cards'): void {
    const tabs = this.availableTabs().filter(tab => tab.group === group);
    const target = tabs.find(tab => tab.id === this.lastTab[group]) ?? tabs[0];
    if (target) this.selectTab(target.id);
  }

  protected selectValue(event: Event): void {
    const tab = this.availableTabs().find(item => item.id === (event.target as HTMLSelectElement).value);
    if (tab) this.selectTab(tab.id);
  }
}
