import { Injectable } from '@angular/core';
import { BaseApiService } from '../base-api.service';

export interface ProductOffer {
  requiredInventoryCode: string;
  requiredInventoryName?: string;
  requiredQuantity: number;
  discountedInventoryCode: string;
  discountedInventoryName?: string;
  discountedQuantity: number;
  discountType: string;
  value: number;
}

export interface CampaignRule {
  productDiscounts: ProductOffer[];
  groups: number[];
  requiredGroups: number[];
  discountedGroups: number[];
  requiredGroupQuantity: number;
  discountedGroupQuantity: number;
  minPurchasePrice: number;
  minPurchaseQuantity: number;
  minRequiredPrice: number;
  maxDiscountedQuantity: number;
  discountedProductCode: string;
  discountedInventoryName?: string;
  discountType: string;
  value: number;
}

export interface Campaign {
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  allBranches: boolean;
  branchIds: number[];
  rule: CampaignRule;
  version?: string;
}

export interface CampaignRow {
  id: number;
  status: string;
  enabled: boolean;
  campaign: Campaign;
  readOnlyReason?: string;
}

export interface Group {
  id: number;
  name: string;
  type: string;
  memberCount: number;
  version: string;
}

export interface Catalog {
  branches: { id: number; name: string; warehouseNo: number }[];
  items: CampaignRow[];
  groups: Group[];
}

export interface Product {
  code: string;
  name: string;
  blocked: boolean;
  listed: boolean;
  inventoryBlocked: boolean;
}
export interface GroupMember { id: number; code: string; name: string; }
export type GroupType = 'product' | 'customer';
const root = 'ayar-islemleri/yeni-kasa-yonetimi/promosyonlar';
const groupPath = (type: GroupType) => root + (type === 'customer' ? '/musteri-gruplari' : '/urun-gruplari');

@Injectable({ providedIn: 'root' })
export class ShopigoPromotionsService extends BaseApiService {
  catalog() { return this.get<Catalog>(root); }
  products(q: string, blocked = false) {
    return this.getWithQuery<Product[]>(root + '/urunler', { q, blocked });
  }
  save(id: number | null, body: Campaign) {
    return id ? this.put<CampaignRow, Campaign>(root + '/' + id, body) : this.post<CampaignRow, Campaign>(root, body);
  }
  state(row: CampaignRow, action: 'yayinla' | 'durdur' | 'arsivle') {
    return this.post<void, object>(root + '/' + row.id + '/' + action, { version: row.campaign.version });
  }
  block(code: string, listed: boolean) {
    return this.put<void, object>(root + '/haric', { code, listed });
  }
  members(type: GroupType, id: number, q: string, offset: number) {
    return this.getWithQuery<GroupMember[]>(groupPath(type) + '/' + id, { q, offset });
  }
  group(type: GroupType, name: string, add: string[], remove: string[], group?: Group) {
    return this.post<number, object>(groupPath(type) + (group ? '?id=' + group.id : ''),
      { type, name, add, remove, version: group?.version });
  }
  archive(type: GroupType, group: Group) {
    return this.post<void, object>(groupPath(type) + '/' + group.id + '/arsivle', { version: group.version });
  }
}
