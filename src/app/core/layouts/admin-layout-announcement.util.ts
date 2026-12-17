import type { AnnouncementDto } from '@interfaces';

export interface AnnouncementCurrentUserIdentity {
  userId?: string | null;
  username?: string | null;
}

const PRIORITY_RANK: Readonly<Record<string, number>> = {
  Urgent: 0,
  Important: 1,
  Normal: 2
};

export function isAnnouncementCreatedByUser(
  item: Pick<AnnouncementDto, 'createdByUserId' | 'createdByUsername'>,
  user: AnnouncementCurrentUserIdentity | null | undefined
): boolean {
  if (!user) {
    return false;
  }

  const currentUserId = user.userId?.trim().toLowerCase() ?? '';
  const creatorUserId = item.createdByUserId?.trim().toLowerCase() ?? '';

  if (currentUserId && creatorUserId && currentUserId === creatorUserId) {
    return true;
  }

  const currentUsername = user.username?.trim().toLowerCase() ?? '';
  const creatorUsername = item.createdByUsername?.trim().toLowerCase() ?? '';

  return !!currentUsername && !!creatorUsername && currentUsername === creatorUsername;
}

export function buildMandatoryAnnouncementQueue(
  unreadItems: readonly AnnouncementDto[],
  user: AnnouncementCurrentUserIdentity | null | undefined,
  currentActiveId: string | null = null
): AnnouncementDto[] {
  const seen = new Set<string>();
  const eligible: AnnouncementDto[] = [];

  for (const item of unreadItems) {
    if (!item?.id || seen.has(item.id) || item.readAtUtc) {
      continue;
    }

    if (isAnnouncementCreatedByUser(item, user)) {
      continue;
    }

    seen.add(item.id);
    eligible.push({ ...item, targets: item.targets ?? [] });
  }

  eligible.sort((left, right) => {
    if (currentActiveId) {
      if (left.id === currentActiveId && right.id !== currentActiveId) {
        return -1;
      }

      if (right.id === currentActiveId && left.id !== currentActiveId) {
        return 1;
      }
    }

    const leftRank = PRIORITY_RANK[left.priority] ?? 2;
    const rightRank = PRIORITY_RANK[right.priority] ?? 2;

    if (leftRank !== rightRank) {
      return leftRank - rightRank;
    }

    const leftTime = Date.parse(left.publishedAtUtc || left.createdAtUtc || '') || 0;
    const rightTime = Date.parse(right.publishedAtUtc || right.createdAtUtc || '') || 0;

    return rightTime - leftTime;
  });

  return eligible;
}
