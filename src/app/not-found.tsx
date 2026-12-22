import { Redirect } from '@/lib/nav';

/** Unknown console addresses go to the right home for whoever is signed in. */
export default function NotFound() {
  return <Redirect to="/" />;
}
