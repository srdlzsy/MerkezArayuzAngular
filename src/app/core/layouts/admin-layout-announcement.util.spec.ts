import type { AnnouncementDto } from '@interfaces';

import {
  buildMandatoryAnnouncementQueue,
  isAnnouncementCreatedByUser
} from './admin-layout-announcement.util';

function createAnnouncement(overrides: Partial<AnnouncementDto> = {}): AnnouncementDto {
  return {
    id: 'ann-1',
    title: 'Test Duyuru',
    message: 'Duyuru icerigi',
    priority: 'Normal',
    priorityName: 'Normal',
    status: 'Published',
    statusName: 'Yayinda',
    createdByUserId: 'admin-1',
    createdByUsername: 'admin',
    createdByFullName: 'Yonetici',
    startsAtUtc: null,
    expiresAtUtc: null,
    publishedAtUtc: '2026-12-17T08:00:00Z',
    archivedAtUtc: null,
    archivedByUserId: null,
    createdAtUtc: '2026-12-17T08:00:00Z',
    updatedAtUtc: null,
    readAtUtc: null,
    targets: [],
    readSummary: null,
    readReceipts: [],
    ...overrides
  };
}

describe('admin-layout-announcement.util', () => {
  it('excludes read items and announcements created by the current user', () => {
    const items = [
      createAnnouncement({ id: 'own-by-id', createdByUserId: 'user-42', createdByUsername: 'other' }),
      createAnnouncement({ id: 'own-by-name', createdByUserId: 'other-id', createdByUsername: 'SUBE101' }),
      createAnnouncement({ id: 'already-read', readAtUtc: '2026-12-17T08:05:00Z' }),
      createAnnouncement({ id: 'valid-1', priority: 'Normal' })
    ];

    const queue = buildMandatoryAnnouncementQueue(items, {
      userId: 'USER-42',
      username: 'sube101'
    });

    expect(queue.map((item) => item.id)).toEqual(['valid-1']);
    expect(isAnnouncementCreatedByUser(items[0], { userId: 'user-42' })).toBeTrue();
  });

  it('orders announcements by priority (Urgent > Important > Normal) and then newest first', () => {
    const items = [
      createAnnouncement({ id: 'normal-new', priority: 'Normal', publishedAtUtc: '2026-12-17T10:00:00Z' }),
      createAnnouncement({ id: 'important-old', priority: 'Important', publishedAtUtc: '2026-12-17T07:00:00Z' }),
      createAnnouncement({ id: 'urgent-1', priority: 'Urgent', publishedAtUtc: '2026-12-17T06:00:00Z' }),
      createAnnouncement({ id: 'important-new', priority: 'Important', publishedAtUtc: '2026-12-17T09:00:00Z' })
    ];

    const queue = buildMandatoryAnnouncementQueue(items, { userId: 'branch-1', username: 'sube101' });

    expect(queue.map((item) => item.id)).toEqual([
      'urgent-1',
      'important-new',
      'important-old',
      'normal-new'
    ]);
  });

  it('keeps the currently viewed announcement first when new announcements arrive', () => {
    const items = [
      createAnnouncement({ id: 'current-normal', priority: 'Normal' }),
      createAnnouncement({ id: 'new-urgent', priority: 'Urgent' })
    ];

    const queue = buildMandatoryAnnouncementQueue(
      items,
      { userId: 'branch-1', username: 'sube101' },
      'current-normal'
    );

    expect(queue.map((item) => item.id)).toEqual(['current-normal', 'new-urgent']);
  });
});
