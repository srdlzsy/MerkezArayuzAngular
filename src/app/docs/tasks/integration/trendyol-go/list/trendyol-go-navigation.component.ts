import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TRENDYOL_GO_TABS, type TrendyolGoView } from './trendyol-go-navigation.config';

@Component({
  selector: 'app-trendyol-go-navigation',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="navigation-desktop" aria-label="Trendyol Go bölümleri">
      <div class="navigation-groups" *ngIf="groups().length > 1">
        <button type="button" *ngFor="let group of groups()"
          [class.is-active]="activeGroup() === group.key" [attr.aria-pressed]="activeGroup() === group.key"
          (click)="selectGroup(group.key)">{{ group.label }}</button>
      </div>
      <div class="navigation-tabs">
        <button type="button" *ngFor="let tab of visibleTabs()"
          [class.is-active]="activeView() === tab.view" [attr.aria-current]="activeView() === tab.view ? 'page' : null"
          (click)="selectView(tab.view)">
          <i class="fa-solid" [ngClass]="tab.icon" aria-hidden="true"></i>{{ tab.label }}
        </button>
      </div>
    </nav>
    <label class="navigation-mobile">
      <span class="sr-only">Trendyol Go bölümü</span>
      <select (change)="selectValue($event)">
        <optgroup *ngFor="let group of groups()" [label]="group.label">
          <ng-container *ngFor="let tab of allowedTabs()">
            <option *ngIf="tab.group === group.key" [value]="tab.view" [selected]="tab.view === activeView()">{{ tab.label }}</option>
          </ng-container>
        </optgroup>
      </select>
    </label>
  `,
  styleUrl: './trendyol-go-navigation.component.scss'
})
export class TrendyolGoNavigationComponent {
  readonly availableViews = input.required<readonly TrendyolGoView[]>();
  readonly activeView = input.required<TrendyolGoView>();
  readonly viewSelected = output<TrendyolGoView>();
  protected readonly allowedTabs = computed(() => TRENDYOL_GO_TABS.filter(tab => this.availableViews().includes(tab.view)));
  protected readonly groups = computed(() => [
    { key: 'operations' as const, label: 'Operasyon' },
    { key: 'management' as const, label: 'Yönetim' }
  ].filter(group => this.allowedTabs().some(tab => tab.group === group.key)));
  protected readonly activeGroup = computed(() => TRENDYOL_GO_TABS.find(tab => tab.view === this.activeView())?.group ?? 'operations');
  protected readonly visibleTabs = computed(() => this.allowedTabs().filter(tab => tab.group === this.activeGroup()));
  private readonly lastView: Partial<Record<'operations' | 'management', TrendyolGoView>> = {};

  protected selectView(view: TrendyolGoView): void {
    const tab = this.allowedTabs().find(tab => tab.view === view);
    if (!tab) return;
    this.lastView[this.activeGroup()] = this.activeView();
    this.lastView[tab.group] = view;
    this.viewSelected.emit(view);
  }

  protected selectValue(event: Event): void {
    const value = (event.target as HTMLSelectElement | null)?.value;
    const tab = this.allowedTabs().find(tab => tab.view === value);
    if (tab) this.selectView(tab.view);
  }

  protected selectGroup(group: 'operations' | 'management'): void {
    const tabs = this.allowedTabs().filter(tab => tab.group === group);
    const target = tabs.find(tab => tab.view === this.lastView[group]) ?? tabs[0];
    if (target) this.selectView(target.view);
  }
}
