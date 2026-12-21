import type { MikroDocumentFieldCatalogDto, MikroDocumentFieldCatalogFieldDto } from '@interfaces';
import { type EditableRecord, type FieldDefinition, MIKRO_EDITOR_FIELD_CONTEXTS } from './mikro-evrak-duzenleme.helpers';

const LINE_FILTER_KEYS = [
  'stockCode', 'stockName', 'customerCode', 'customerTitle', 'barcode', 'description', 'description1'
] as const;

export interface FilteredLineItem<T> {
  readonly line: T;
  readonly index: number;
}

export interface CachedFieldMetadata {
  readonly editable: boolean;
  readonly hint: string | null;
}

export function lineMatchesQuery(line: object, query: string): boolean {
  if (!query) return true;
  const record = line as EditableRecord;
  return LINE_FILTER_KEYS.some((key) => {
    const value = record[key];
    return value != null && String(value).toLocaleLowerCase('tr-TR').includes(query);
  });
}

export function filterDocumentLines<T extends object>(
  lines: readonly T[] | undefined,
  query: string
): readonly FilteredLineItem<T>[] {
  if (!lines?.length) return [];
  const filtered: FilteredLineItem<T>[] = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (lineMatchesQuery(line, query)) filtered.push({ line, index });
  }
  return filtered;
}

type FieldContext = (typeof MIKRO_EDITOR_FIELD_CONTEXTS)[number];
const FIELD_CONTEXT_BY_DEFINITION = new Map<FieldDefinition, FieldContext>();
for (const context of MIKRO_EDITOR_FIELD_CONTEXTS) {
  for (const field of context.fields) FIELD_CONTEXT_BY_DEFINITION.set(field, context);
}

function getFieldApiCandidates(context: FieldContext, key: string): string[] {
  if (context.scope === 'line') return [`lines[].${key}`, key];
  if (context.scope === 'header') return [`header.${key}`, key];
  return [key];
}

export function buildFieldCatalogMap(catalog: MikroDocumentFieldCatalogDto | null): Map<string, MikroDocumentFieldCatalogFieldDto> {
  const map = new Map<string, MikroDocumentFieldCatalogFieldDto>();
  for (const section of catalog?.sections ?? []) {
    for (const field of section.fields ?? []) map.set(`${section.code}|${field.apiField}`, field);
  }
  return map;
}

export function getFieldMetadata(
  field: FieldDefinition,
  fieldMap: ReadonlyMap<string, MikroDocumentFieldCatalogFieldDto>
): MikroDocumentFieldCatalogFieldDto | null {
  const context = FIELD_CONTEXT_BY_DEFINITION.get(field);
  if (!context) return null;
  for (const apiField of getFieldApiCandidates(context, field.key)) {
    const metadata = fieldMap.get(`${context.sectionCode}|${apiField}`);
    if (metadata) return metadata;
  }
  return null;
}

export function buildFieldMetadataCache(
  fieldMap: ReadonlyMap<string, MikroDocumentFieldCatalogFieldDto>
): Map<FieldDefinition, CachedFieldMetadata> {
  const cache = new Map<FieldDefinition, CachedFieldMetadata>();
  for (const context of MIKRO_EDITOR_FIELD_CONTEXTS) {
    for (const field of context.fields) {
      const metadata = getFieldMetadata(field, fieldMap);
      if (!metadata) continue;
      const mikroColumn = metadata.mikroTable && metadata.mikroColumn && metadata.mikroColumn !== '-'
        ? `${metadata.mikroTable}.${metadata.mikroColumn}` : '';
      const description = metadata.description?.trim() ?? '';
      const hint = mikroColumn && description
        ? `${mikroColumn} - ${description}` : mikroColumn || description || null;
      cache.set(field, { editable: metadata.editable ?? true, hint });
    }
  }
  return cache;
}

export function applyFieldCatalogLabels(
  fieldMap: ReadonlyMap<string, MikroDocumentFieldCatalogFieldDto>
): void {
  for (const context of MIKRO_EDITOR_FIELD_CONTEXTS) {
    for (const field of context.fields) {
      const displayName = getFieldMetadata(field, fieldMap)?.displayName?.trim();
      if (displayName) field.label = displayName;
    }
  }
}
