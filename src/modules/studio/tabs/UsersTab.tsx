import {useEffect} from 'react';
import HospitalPeople from '../../hospital/HospitalPeople';
import type {StudioPageState} from '../useStudioPage';

export default function UsersTab({s}: {s: StudioPageState}) {
  const {
    displayedOrganizations,
    loadCloudDepartments,
    loadCloudUsers,
    platformAdmin,
    selectedOrganization,
    selectedOrganizationId,
    setSelectedOrganizationId,
    tab,
  } = s;
  // Opens on the first hospital: an empty page with a single list to choose from says nothing.
  const firstId = displayedOrganizations[0]?.id;
  useEffect(() => {
    if (tab === 'USERS' && !selectedOrganizationId && firstId) setSelectedOrganizationId(firstId);
  }, [tab, selectedOrganizationId, firstId, setSelectedOrganizationId]);
  return (
    <>
      {tab === 'USERS' && platformAdmin && (
        <section className="studio-manager-panel studio-users-panel">
          {selectedOrganization && (
            <HospitalPeople
              key={selectedOrganization.id}
              organizationId={selectedOrganization.id}
              platform
              hospitalDemo={selectedOrganization.demoEnabled}
              onChanged={() => {
                void loadCloudUsers();
                void loadCloudDepartments();
              }}
            />
          )}
        </section>
      )}
    </>
  );
}

/** Owner › Users: the hospital picker, at the top right of the page (where the data label sits on other pages). */
export function UsersHospitalSelect({s}: {s: StudioPageState}) {
  const {L, displayedOrganizations, selectedOrganizationId, setSelectedOrganizationId} = s;
  return (
    <select
      className="studio-org-select studio-head-org-select"
      aria-label={L('Νοσοκομείο', 'Hospital')}
      value={selectedOrganizationId}
      onChange={e => setSelectedOrganizationId(e.target.value)}
    >
      <option value="">{L('Επιλογή νοσοκομείου', 'Select hospital')}</option>
      {displayedOrganizations.map(o => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </select>
  );
}
