import { Compass } from 'lucide-react';
import { Link } from 'react-router';
import { buttonClass } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/Feedback.jsx';

export default function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      message="That address does not exist in the admin panel."
      action={
        <Link to="/" className={buttonClass()}>
          Back to dashboard
        </Link>
      }
    />
  );
}
