import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const failures = [];
const labelConfig = read(
  'src/app/docs/tasks/cash-register/etiket-belgeleri/etiket-belgeleri.config.ts',
);
const configuredStylesheets = [...labelConfig.matchAll(/ozelCss:\s*['"]([^'"]+)['"]/g)].map(
  (match) => match[1],
);

for (const stylesheet of new Set(configuredStylesheets)) {
  const relativePath = stylesheet.replace(/^\//, 'src/');

  if (!existsSync(join(root, relativePath))) {
    failures.push(`${stylesheet}: configured print stylesheet does not exist.`);
    continue;
  }

  const css = read(relativePath);
  if (!/@page\s*\{[\s\S]*?size\s*:/i.test(css)) {
    failures.push(`${stylesheet}: print stylesheet has no @page size contract.`);
  }
}

const contracts = [
  {
    file: 'src/assets/price-change-list-print.css',
    checks: [
      ['A4 portrait page', /size:\s*A4 portrait/i],
      ['7mm page margin', /@page\s*\{[\s\S]*?margin:\s*7mm/i],
      ['compact table header', /\.price-change-table th\s*\{[\s\S]*?padding:\s*0\.7mm 0\.9mm/i],
      ['compact table rows', /\.price-change-table td\s*\{[\s\S]*?padding:\s*0\.55mm 0\.9mm/i],
      ['repeating table header', /\.price-change-table thead\s*\{[\s\S]*?display:\s*table-header-group/i],
      ['row fragmentation guard', /\.price-change-table tbody tr\s*\{[\s\S]*?break-inside:\s*avoid/i],
    ],
  },
  {
    file: 'src/assets/rack-label-a4-print.css',
    checks: [
      ['A4 page contract', /size:\s*A4/i],
      ['210mm A5 sheet width', /\.print-half-page\s*\{[\s\S]*?width:\s*210mm/i],
      ['148mm A5 sheet height', /\.print-half-page\s*\{[\s\S]*?height:\s*148mm/i],
      ['three 70mm cut columns', /grid-template-columns:\s*repeat\(3,\s*70mm\)/i],
      ['four 37mm cut rows', /grid-template-rows:\s*repeat\(4,\s*37mm\)/i],
      ['zero grid gaps', /column-gap:\s*0\s*!important;[\s\S]*?row-gap:\s*0\s*!important/i],
      ['70x37mm label cells', /\.rack-label\s*\{[\s\S]*?width:\s*70mm;[\s\S]*?height:\s*37mm/i],
      ['warehouse calibration scope', /\.etiket-print-root\.has-rack-label-page-calibration\s+\.print-half-page/i],
      ['warehouse calibration variables', /transform:\s*translate\([\s\S]*?--rack-label-page-offset-x[\s\S]*?--rack-label-page-offset-y/i],
      ['page fragmentation guard', /break-inside:\s*avoid-page/i],
    ],
  },
  {
    file: 'src/assets/rack-label-a5-landscape-print.css',
    checks: [
      ['named A5 portrait feed page', /size:\s*A5\s+portrait/i],
      ['zero page margin', /margin:\s*0/i],
      ['148mm portrait feed width', /html,[\s\S]*?body\s*\{[\s\S]*?width:\s*148mm/i],
      ['210mm A5 sheet width', /\.print-half-page\s*\{[\s\S]*?width:\s*210mm/i],
      ['148mm A5 sheet height', /\.print-half-page\s*\{[\s\S]*?height:\s*148mm/i],
      ['portrait feed rotation', /transform:\s*translateX\(148mm\)\s+rotate\(90deg\)/i],
      ['portrait page flow reserve', /margin:\s*0\s+0\s+62mm/i],
      ['three 70mm cut columns', /grid-template-columns:\s*repeat\(3,\s*70mm\)/i],
      ['four 37mm cut rows', /grid-template-rows:\s*repeat\(4,\s*37mm\)/i],
      ['zero grid gaps', /column-gap:\s*0\s*!important;[\s\S]*?row-gap:\s*0\s*!important/i],
      ['70x37mm label cells', /\.rack-label\s*\{[\s\S]*?width:\s*70mm;[\s\S]*?height:\s*37mm/i],
      ['page fragmentation guard', /break-inside:\s*avoid-page/i],
    ],
  },
  {
    file: 'src/assets/a5-quad-price-print.css',
    checks: [
      ['A5 landscape page', /size:\s*A5 landscape/i],
      ['209mm page width', /\.a5-quad-page\s*\{[\s\S]*?width:\s*209mm/i],
      ['146mm page height', /\.a5-quad-page\s*\{[\s\S]*?height:\s*146mm/i],
      ['97mm card width', /\.quad-label-card\s*\{[\s\S]*?width:\s*97mm/i],
      ['66.5mm card height', /\.quad-label-card\s*\{[\s\S]*?height:\s*66\.5mm/i],
    ],
  },
  {
    file: 'src/assets/a5-six-price-print.css',
    checks: [
      ['A5 landscape page', /size:\s*A5 landscape/i],
      ['210mm page width', /\.compact-price-page\.layout-a5-six\s*\{[\s\S]*?width:\s*210mm/i],
      ['148mm page height', /\.compact-price-page\.layout-a5-six\s*\{[\s\S]*?height:\s*148mm/i],
      ['three label columns', /grid-template-columns:\s*repeat\(3,\s*1fr\)/i],
      ['two label rows', /grid-template-rows:\s*repeat\(2,\s*1fr\)/i],
      ['page fragmentation guard', /break-inside:\s*avoid-page/i],
    ],
  },
  {
    file: 'src/assets/a4-eight-price-print.css',
    checks: [
      ['A4 portrait page', /size:\s*A4 portrait/i],
      ['210mm page width', /\.compact-price-page\.layout-a4-eight\s*\{[\s\S]*?width:\s*210mm/i],
      ['297mm page height', /\.compact-price-page\.layout-a4-eight\s*\{[\s\S]*?height:\s*297mm/i],
      ['two label columns', /grid-template-columns:\s*repeat\(2,\s*1fr\)/i],
      ['four label rows', /grid-template-rows:\s*repeat\(4,\s*1fr\)/i],
      ['page fragmentation guard', /break-inside:\s*avoid-page/i],
    ],
  },
  {
    file: 'src/assets/a5-promo-label-print.css',
    checks: [
      ['A5 landscape page', /size:\s*A5 landscape/i],
      ['zero page margin', /@page\s*\{[\s\S]*?margin:\s*0mm/i],
      ['210mm page width', /\.a5-promo-page\s*\{[\s\S]*?width:\s*210mm/i],
      ['148mm page height', /\.a5-promo-page\s*\{[\s\S]*?height:\s*148mm/i],
      ['page fragmentation guard', /\.a5-promo-page\s*\{[\s\S]*?break-inside:\s*avoid-page/i],
    ],
  },
  {
    file: 'src/assets/a4-promo-banner-print.css',
    checks: [
      ['A4 landscape page', /size:\s*A4 landscape/i],
      ['zero page margin', /@page\s*\{[\s\S]*?margin:\s*0mm/i],
      ['297mm page width', /\.a5-promo-page\.is-a4\s*\{[\s\S]*?width:\s*297mm/i],
      ['210mm page height', /\.a5-promo-page\.is-a4\s*\{[\s\S]*?height:\s*210mm/i],
      ['page fragmentation guard', /\.a5-promo-page\.is-a4\s*\{[\s\S]*?break-inside:\s*avoid-page/i],
    ],
  },
  {
    file: 'src/assets/a4-poster-vertical-print.css',
    checks: [
      ['A4 portrait page', /size:\s*A4 portrait/i],
      ['zero page margin', /@page\s*\{[\s\S]*?margin:\s*0mm/i],
      ['210mm poster width', /\.poster-page\.is-a4-portrait\s*\{[\s\S]*?width:\s*210mm/i],
      ['297mm poster height', /\.poster-page\.is-a4-portrait\s*\{[\s\S]*?height:\s*297mm/i],
      ['page fragmentation guard', /\.poster-page\.is-a4-portrait\s*\{[\s\S]*?break-inside:\s*avoid-page/i],
    ],
  },
  {
    file: 'src/assets/manav-kunye-a5.css',
    checks: [
      ['A4 portrait page', /size:\s*A4 portrait/i],
      ['198mm sheet width', /\.manav-a4-sheet\s*\{[\s\S]*?width:\s*198mm/i],
      ['285mm sheet height', /\.manav-a4-sheet\s*\{[\s\S]*?height:\s*285mm/i],
      ['190mm label width', /\.manav-a5-page\s*\{[\s\S]*?width:\s*190mm/i],
      ['133mm label height', /\.manav-a5-page\s*\{[\s\S]*?height:\s*133mm/i],
    ],
  },
  {
    file: 'src/app/docs/tasks/green-grocer/manav-raporlari/list/manav-raporlari-list.component.ts',
    checks: [
      ['A4 portrait report page', /@page\s*\{[\s\S]*?size:\s*A4 portrait/i],
      ['compact portrait margins', /@page\s*\{[\s\S]*?margin:\s*6mm 7mm 7mm/i],
      ['repeating report table header', /thead\s*\{\s*display:\s*table-header-group/i],
      ['report row fragmentation guard', /tr\s*\{[\s\S]*?break-inside:\s*avoid/i],
    ],
  },
  {
    file: 'src/assets/tagLabel.css',
    checks: [
      ['A4 portrait page', /size:\s*A4 portrait/i],
      ['198mm sheet width', /\.print-sheet\s*\{[\s\S]*?width:\s*198mm/i],
      ['285mm sheet height', /\.print-sheet\s*\{[\s\S]*?height:\s*285mm/i],
      ['90mm label width', /\.label-wrapper\s*\{[\s\S]*?width:\s*90mm/i],
      ['106mm label height', /\.label-wrapper\s*\{[\s\S]*?height:\s*106mm/i],
    ],
  },
  {
    file: 'src/app/docs/tasks/cash-register/etiket-basim/list/etiket-basim-print.styles.ts',
    checks: [
      ['60mm x 40mm roll page', /size:\s*60mm 40mm/i],
      ['60mm outer label width', /\.print-label\s*\{[\s\S]*?width:\s*60mm/i],
      ['40mm outer label height', /\.print-label\s*\{[\s\S]*?height:\s*40mm/i],
      ['57.9mm safe content width', /\.print-label-content\s*\{[\s\S]*?width:\s*57\.9mm/i],
      ['38.9mm safe content height', /\.print-label-content\s*\{[\s\S]*?height:\s*38\.9mm/i],
      ['unrotated roll flow', /transform:\s*none/i]
    ]
  },
  {
    file: 'src/app/docs/tasks/cash-register/etiket-belgeleri/a5-ikili-ayin-urunu-fiyat-etiketi/a5-ikili-ayin-urunu-fiyat-etiketi.scss',
    checks: [
      ['210mm page width', /\.a5-page\s*\{[\s\S]*?width:\s*210mm/i],
      ['148mm page height', /\.a5-page\s*\{[\s\S]*?height:\s*148mm/i],
      ['two 49.5% labels', /\.etiket\s*\{[\s\S]*?width:\s*49\.5%/i],
    ],
  },
];

for (const contract of contracts) {
  const content = read(contract.file);
  for (const [label, pattern] of contract.checks) {
    if (!pattern.test(content)) {
      failures.push(`${contract.file}: missing ${label} contract.`);
    }
  }
}

const taskFiles = walkTaskTypeScript();
const directPrintFiles = taskFiles.filter(
  (file) =>
    !file.includes('/core/document-print/') &&
    /\bwindow\.print\s*\(|\bprintWindow\.print\s*\(|\.contentWindow\?*\.print\s*\(/.test(
      read(file),
    ),
);

if (directPrintFiles.length) {
  failures.push(
    `Direct print calls must stay in document-print services: ${directPrintFiles.join(', ')}.`,
  );
}

if (failures.length) {
  console.error('Print layout checks failed:\n');
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exitCode = 1;
} else {
  console.log(
    `Print layout checks passed (${configuredStylesheets.length} label mappings, ${contracts.length} physical contracts).`,
  );
}

function read(file) {
  return readFileSync(join(root, file), 'utf8');
}

function walkTaskTypeScript() {
  const start = join(root, 'src/app/docs/tasks');

  function walk(directory) {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory()
        ? walk(path)
        : path.endsWith('.ts')
          ? [path.slice(root.length + 1).replaceAll('\\', '/')]
          : [];
    });
  }

  return walk(start);
}
