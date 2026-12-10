import type { DocsTaskSource } from './docs-task-source.helpers';
import { singleRouteTask } from './docs-task-source.helpers';

export const MUHASEBE_ISLEMLERI_TASK_SOURCE = {
  'muhasebe-izleme-merkezi': singleRouteTask(
    {
      id: 'muhasebe-izleme-merkezi',
      title: 'Muhasebe Izleme Merkezi',
      subtitle: 'Shopigo satis, acik hesap ve iade kayitlarini Mikro cari/stok kanitlariyla gunluk karsilastirir.',
      baseRouteOrFile: '/api/muhasebe-islemleri/izleme',
      highlights: [
        'Kaynaklar canli sorgulanir; Auth DB snapshot veya worker kullanilmaz',
        'Shopigo UUID once kesin kimlik olarak kullanilir; belge numarasi yalniz yardimci aday kanitidir',
        'PSF satis, ONL acik hesap ve GPS iade evraklari seri ve satir butunlugu ile dogrulanir',
        'Kaynak aktarildi isareti tek basina basari kabul edilmez',
        'Z raporu yeni ve eski Mikro yevmiye kimlikleriyle kontrol edilir',
        'Bir kaynak erisilemezse diger mutabakat sonuclari ekranda kalir'
      ],
      listTitle: 'Muhasebe Izleme Endpointleri',
      items: [
        {
          name: 'MuhasebeIzlemeMerkeziController',
          description: 'Gunluk muhasebe kanitlarini kaynak sistemleri degistirmeden birlestirir.',
          endpoints: [
            { method: 'GET', path: '/api/muhasebe-islemleri/izleme/gunluk-ozet?date=2026-12-01', description: 'Sube bazli gunluk kokpiti getirir' },
            { method: 'GET', path: '/api/muhasebe-islemleri/izleme/pos-mikro-mutabakat?date=2026-12-01&warehouseNo=110&take=0', description: 'Pavo fislerini Mikro cari ve stok kanitlariyla listeler' },
            { method: 'GET', path: '/api/muhasebe-islemleri/izleme/z-rapor-yevmiye-mutabakat?date=2026-12-01&warehouseNo=110', description: 'Z raporu ile Mikro muhasebe fisini karsilastirir' }
          ]
        }
      ],
      codeSample: `{
  "date": "2026-12-01",
  "warehouseNo": 110
}`
    },
    () =>
      import(
        '../tasks/accounting/muhasebe-izleme-merkezi/list/muhasebe-izleme-merkezi-list.component'
      ).then((m) => m.MuhasebeIzlemeMerkeziListComponent),
    {
      accessKeyAliases: [
        'muhasebe-islemleri.muhasebe-izleme-merkezi.list',
        'muhasebe-islemleri.muhasebe-izleme-merkezi.detail',
        'MuhasebeIzlemeMerkezi',
        'Muhasebe Izleme Merkezi'
      ]
    }
  )
} as const satisfies Record<string, DocsTaskSource>;
