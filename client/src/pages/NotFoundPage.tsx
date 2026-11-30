import { Link } from 'react-router';
import { usePageTitle } from '../lib/usePageTitle';

export function NotFoundPage() {
  usePageTitle('Page not found');
  return (
    <div className="page-head">
      <h1 tabIndex={-1}>Off course</h1>
      <p className="page-lede">
        That page isn’t on the map. <Link to="/">Back to the training log</Link>.
      </p>
    </div>
  );
}
