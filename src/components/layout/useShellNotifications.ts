import {useMemo} from 'react';
import {useSurgi} from '../../store/SurgiStore';
import {expiryAlerts, sterileExpiryList} from '../../core/sterileExpiry';

/**
 * What the bell and the department's notices count (split out of AppShell); the corner popups are useLivePopups.
 */
export function useShellNotifications({
  hospitalId,
  pendingAccess,
}: {
  /** The hospital whose access requests the signed-in admin manages, if any. */
  hospitalId: string | undefined;
  pendingAccess: number;
}) {
  const {issues, lifecycleAlerts, sets, tools, retiredTools, currentUser, role} = useSurgi();
  const departmentAssets = [
    ...sets.filter(s => s.department === currentUser.department),
    ...tools.filter(t => t.department === currentUser.department && t.mode === 'STANDALONE'),
  ];
  const departmentReady = departmentAssets.filter(a => a.state === 'READY_FOR_PICKUP');
  const departmentIssues = issues.filter(i => i.status === 'OPEN' && i.department === currentUser.department);
  const departmentAssetIds = new Set(departmentAssets.map(asset => asset.id));
  const departmentUsage = lifecycleAlerts.filter(a => departmentAssetIds.has(a.assetId));
  // Sterile Sets and instruments in their last month (10 days for 2 months) or expired: worked out again only
  // when the Sets or instruments change (or the day does), not on every update of the screen.
  const day = new Date().toDateString();
  const expiryNotices = useMemo(() => expiryAlerts(sterileExpiryList(sets, tools, new Date(day))), [sets, tools, day]);
  const departmentExpiry = expiryNotices.filter(e => departmentAssetIds.has(e.id));
  const accessRequests = hospitalId ? pendingAccess : 0;
  const openIssues = issues.filter(i => i.status === 'OPEN');
  // Instruments that just ran out of lives: Sterilization must set them aside and confirm.
  const outOfUseNotices = role === 'DEPARTMENT' ? [] : retiredTools.filter(t => !t.retiredNoticeSeenAt);
  const openNotifications =
    role === 'DEPARTMENT'
      ? departmentReady.length + departmentIssues.length + departmentUsage.length + departmentExpiry.length
      : openIssues.length + lifecycleAlerts.length + accessRequests + outOfUseNotices.length + expiryNotices.length;
  return {
    departmentReady,
    departmentIssues,
    departmentUsage,
    departmentExpiry,
    expiryNotices,
    accessRequests,
    openIssues,
    outOfUseNotices,
    openNotifications,
  };
}
