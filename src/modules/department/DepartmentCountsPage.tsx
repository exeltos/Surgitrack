import ReportsPage from '../reports/ReportsPage';
import {useSurgi} from '../../store/SurgiStore';

/** The department's own signed instrument counts: the «Καταμετρήσεις» report, for its department only. */
export default function DepartmentCountsPage() {
  const {currentUser} = useSurgi();
  return <ReportsPage only="counts" department={currentUser.department} />;
}
