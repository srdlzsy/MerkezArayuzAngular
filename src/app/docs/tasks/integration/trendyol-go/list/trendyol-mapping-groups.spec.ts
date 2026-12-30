import { categoryGroups, exactBrand, scanBrands } from './trendyol-mapping-groups';
import type { ITrendyolGoCatalogPreviewItemApiDto } from '@interfaces';

describe('Trendyol toplu eşleştirme', () => {
  it('separates main groups and leaves existing rules intact', () => {
    const rows = ['A','B','B'].map((mikroMainGroupCode, i) => ({
      mikroMainGroupCode, mikroCategoryCode:'01',stockCode:'S'+i, trendyolCategoryId:i===2?7:null
    } as ITrendyolGoCatalogPreviewItemApiDto));
    expect(categoryGroups(rows,{}).map(x=>x.productCount)).toEqual([1,1]);
  });
  it('excludes ties and scans beyond the first 25 groups', async () => {
    expect(exactBrand('Tat', [{name:'Tat',id:1},{name:'Tat',id:2}])).toBeNull();
    const groups = Array.from({length:31},(_,i)=>({name:'Marka'+i,code:'C'+i,key:String(i),productCount:1}));
    let count = 0;
    const errors=await scanBrands(groups, async name=>[{name,id:1}],()=>true,items=>count=items.length);
    expect(errors).toBe(0);
    expect(count).toBe(31);
  });
});
