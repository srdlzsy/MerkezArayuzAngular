import { CommonModule } from '@angular/common';
import '@angular/common/locales/global/tr';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, DestroyRef, LOCALE_ID, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable, finalize } from 'rxjs';
import {
  Campaign, CampaignRow, Catalog, Group, GroupMember, GroupType, Product, ProductOffer, ShopigoPromotionsService
} from '../../../../../core/api/module-services/shopigo-promotions.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { getErrorMessage, hasSettingsPermission } from '../../settings-task.helpers';

type Page = 'campaign' | GroupType | 'excluded';
const types = [
  ['PUF1', 'Ürüne ürün fiyatı'], ['PTI1', 'Üyelere sepet indirimi'], ['PUI1', 'Ürün grubuna indirim'],
  ['PUI2', 'Grup alımında ürüne indirim'], ['PUI3', 'Grup alımında gruba indirim']
];

export function simulateOffer(row: ProductOffer, price: number) {
  if (row.requiredInventoryCode !== row.discountedInventoryCode || !row.requiredQuantity ||
      !row.discountedQuantity || row.discountedQuantity > row.requiredQuantity || !(price > 0) ||
      row.value == null || row.value < 0 || (row.discountType === 'PERCENTAGE' && row.value > 100)) return null;
  const before = price * row.requiredQuantity;
  const saving = row.discountedQuantity * (row.discountType === 'PERCENTAGE' ? price * row.value / 100 : price - row.value);
  if (saving < 0) return null;
  const after = before - saving;
  return { before, saving, after, unit: after / row.requiredQuantity };
}

export function newCampaign(code = 'PUF1'): Campaign {
  return {
    name: '', allBranches: false, branchIds: [], startDate: '', endDate: '', code,
    rule: {
      productDiscounts: [], groups: [], requiredGroups: [], discountedGroups: [], minPurchasePrice: 1,
      minPurchaseQuantity: 1, minRequiredPrice: 0, requiredGroupQuantity: 1, discountedGroupQuantity: 1,
      maxDiscountedQuantity: 1, discountedProductCode: '', discountType: 'PERCENTAGE', value: 5
    }
  };
}

@Component({
  selector: 'app-promotion-management', standalone: true,
  providers: [{ provide: LOCALE_ID, useValue: 'tr-TR' }],
  imports: [CommonModule, FormsModule],
  templateUrl: './promotion-management.component.html',
  styleUrl: './promotion-management.component.scss'
})
export class PromotionManagementComponent {
  private readonly api = inject(ShopigoPromotionsService);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  private readonly change = inject(ChangeDetectorRef);
  readonly types = types;
  readonly states: Record<string, string> = {
    Active: 'Aktif', Scheduled: 'Planlanan', Inactive: 'Pasif', Expired: 'Süresi dolan', Deleted: 'Arşiv'
  };
  readonly pages: { key: Page; label: string; permission: string }[] = [
    { key: 'campaign', label: 'Kampanyalar', permission: 'promosyon-list' },
    { key: 'product', label: 'Ürün grupları', permission: 'urun-gruplari' },
    { key: 'customer', label: 'Müşteri grupları', permission: 'musteri-gruplari' },
    { key: 'excluded', label: 'İndirime kapalı ürünler', permission: 'promosyon-haric' }
  ];
  catalog: Catalog = { items: [], groups: [], branches: [] };
  page: Page = 'campaign';
  search = '';
  filter = 'Active';
  error = '';
  message = '';
  busy = false;
  editing?: Campaign;
  editingId: number | null = null;
  viewing = false;
  reason = '';
  productQuery = '';
  hits: Product[] = [];
  blocked: Product[] = [];
  bulk = '';
  price = 0;
  simulate = simulateOffer;
  group?: Group;
  groupName = '';
  remove: string[] = [];
  members: GroupMember[] = [];
  memberQuery = '';
  offset = 0;

  constructor() { this.refresh(); }

  allowed(action: string) {
    return hasSettingsPermission(this.auth, 'yeni-kasa-yonetimi', 'ayar-islemleri.yeni-kasa-yonetimi.' + action);
  }

  changeType(p: Campaign, code: string) {
    p.code = code;
    p.rule = newCampaign(code).rule;
    this.bulk = this.productQuery = '';
    this.hits = [];
  }

  toggleRemove(code: string) {
    this.remove = this.remove.includes(code) ? this.remove.filter(x => x !== code) : [...this.remove, code];
  }

  private requestId = 0;
  private run<T>(operation: Observable<T>, onSuccess: (value: T) => void) {
    if (this.busy) return;
    this.error = '';
    this.message = '';
    const current = ++this.requestId;
    this.busy = true;
    operation.pipe(takeUntilDestroyed(this.destroy), finalize(() => {
      if (this.requestId === current) this.busy = false;
      this.change.markForCheck();
    })).subscribe({
      next: (value: T) => {
        this.busy = false;
        onSuccess(value);
        this.change.markForCheck();
      },
      error: (e: HttpErrorResponse) => { this.error = e?.error?.detail || getErrorMessage(e, 'İşlem tamamlanamadı.'); }
    });
  }

  refresh(message = '') {
    if (this.busy) return;
    this.editing = undefined;
    this.clearGroup();
    if (this.page === 'excluded') {
      this.run<Product[]>(this.api.products('',true), rows => { this.blocked = rows; this.message = message; });
    } else {
      this.run<Catalog>(this.api.catalog(), rows => { this.catalog = rows; this.message = message; });
    }
  }

  switchPage(page: Page) {
    if (this.busy || this.page === page) return;
    this.page = page;
    this.search = '';
    this.refresh();
  }

  get filtered() {
    const query = this.search.trim().toLocaleLowerCase('tr');
    return this.catalog.items.filter(i => (!this.filter || i.status === this.filter) &&
      (!query || [i.campaign.name, i.campaign.code, this.title(i.campaign.code), i.id].join(' ').toLocaleLowerCase('tr').includes(query)));
  }

  count(key: string) { return this.catalog.items.filter(i => i.status === key).length; }
  title(code: string) { return types.find(t => t[0] === code)?.[1] || code; }
  scope(p: Campaign) {
    return p.allBranches ? 'Tüm şubeler' : p.branchIds.map(id =>
      this.catalog.branches.find(b => b.id === id)?.name || 'Şube #' + id).join(', ');
  }
  groups(type: string) { return this.catalog.groups.filter(g => g.type === type); }
  toggle(ids: number[], id: number) {
    const index = ids.indexOf(id);
    if (index >= 0) ids.splice(index, 1);
    else ids.push(id);
  }

  open(row?: CampaignRow, mode: 'view' | 'edit' | 'copy' = 'edit') {
    this.error = this.message = this.bulk = this.productQuery = '';
    this.hits = [];
    this.price = 0;
    this.viewing = mode === 'view';
    this.reason = row?.readOnlyReason || '';
    this.editingId = mode === 'copy' ? null : row?.id ?? null;
    this.editing = row ? structuredClone(row.campaign) : newCampaign();
    if (mode === 'copy') {
      this.editing.version = undefined;
      this.editing.name += ' (Kopya)';
      this.editing.startDate = '';
      this.editing.endDate = '';
    }
  }

  find() {
    this.hits = [];
    if (this.productQuery.trim().length < 2) { this.error = 'En az iki karakter girin.'; return; }
    this.run<Product[]>(this.api.products(this.productQuery.trim()), rows => {
      this.hits = rows;
      if (!rows.length) this.message = 'Ürün bulunamadı.';
    });
  }

  useProduct(product: Product) {
    if (this.page === 'excluded') { this.setBlock(product); return; }
    if (this.page === 'product') this.bulk += (this.bulk ? '\n' : '') + product.code;
    if (this.editing?.code === 'PUI2') {
      this.editing.rule.discountedProductCode = product.code;
      this.editing.rule.discountedInventoryName = product.name;
    }
    if (this.editing?.code === 'PUF1') this.offer(product.code, product.name);
    this.hits = [];
    this.productQuery = '';
  }

  offer(code: string, name = '') {
    const rows = this.editing?.rule.productDiscounts;
    if (!rows || !code || rows.some(x => x.requiredInventoryCode === code && x.discountedInventoryCode === code)) return;
    rows.push({ requiredInventoryCode: code, requiredInventoryName: name, requiredQuantity: 2,
      discountedInventoryCode: code, discountedInventoryName: name, discountedQuantity: 1, discountType: 'PERCENTAGE', value: 100 });
  }

  codes() { return [...new Set(this.bulk.split(/[\s,;]+/).filter(Boolean))]; }
  importCodes() {
    const rows = this.codes();
    if (rows.length > 1000) { this.error = 'Tek seferde en çok 1.000 kod eklenebilir.'; return; }
    rows.forEach(code => this.offer(code));
    this.bulk = '';
  }

  save(p: Campaign) {
    if (!p.name.trim() || !p.startDate || !p.endDate || p.endDate <= p.startDate ||
        (!p.allBranches && !p.branchIds.length) || (p.code === 'PUF1' && !p.rule.productDiscounts.length)) {
      this.error = 'Adı, tarihleri, şube kapsamını ve ürünleri kontrol edin.';
      return;
    }
    if (p.code === 'PUF1' && this.bulk.trim()) { this.error = 'Önce kodları listeye ekleyin.'; return; }
    this.run<CampaignRow>(this.api.save(this.editingId,p), item => {
      this.filter = item.status;
      this.search = '';
      this.refresh('Kaydedildi. Başlatmak için kampanyayı kontrol edip yayınlayın.');
    });
  }

  state(row: CampaignRow, action: 'yayinla' | 'durdur' | 'arsivle') {
    const p = row.campaign;
    const verb = { yayinla: 'yayınla', durdur: 'durdur', arsivle: 'arşivle' }[action];
    if (!confirm([p.name, this.scope(p), p.startDate + ' → ' + p.endDate, 'Shopigo üzerinde ' + verb + '?'].join('\n'))) return;
    this.run(this.api.state(row,action), () => {
      this.filter = '';
      this.refresh('Shopigo kaydı güncellendi. Kasaların aldığı henüz doğrulanmadı.');
    });
  }

  setBlock(p: Product) {
    if (!confirm(p.name + (p.listed ? ' hariç listesinden çıkarılsın mı?' : ' tüm şubelerde hariç listesine eklensin mi?'))) return;
    this.run(this.api.block(p.code,!p.listed), () => this.refresh(
      p.inventoryBlocked ? 'Stok kartındaki kısıt devam ediyor.' : 'Hariç listesi güncellendi.'));
  }

  clearGroup(group?: Group) {
    this.group = group;
    this.groupName = group?.name ?? '';
    this.bulk = this.memberQuery = this.productQuery = '';
    this.remove = [];
    this.members = [];
    this.hits = [];
    this.offset = 0;
    if (group) this.listMembers(0);
  }
  listMembers(offset: number) {
    if (!this.group) return;
    this.run<GroupMember[]>(this.api.members(this.page as GroupType,this.group.id,this.memberQuery,offset), list => {
      this.members = list;
      this.offset = offset;
    });
  }
  saveGroup() {
    if (!this.groupName.trim() || !confirm('Grup ve üyelik değişiklikleri kaydedilsin mi?')) return;
    this.run(this.api.group(this.page as GroupType,this.groupName,this.codes(),this.remove,this.group),
      () => this.refresh('Grup kaydedildi.'));
  }
  archiveGroup(g: Group) {
    if (!confirm(g.name + ' arşivlensin mi?')) return;
    this.run(this.api.archive(this.page as GroupType,g), () => this.refresh('Grup arşivlendi.'));
  }
}
