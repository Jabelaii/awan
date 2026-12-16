import { cookies } from 'next/headers';
import { COOKIE, readSession } from './auth';

// untuk Server Components dan Route Handlers di app/
export async function getAdmin() {
  const c = (await cookies()).get(COOKIE);
  return c ? readSession(c.value) : null;
}
