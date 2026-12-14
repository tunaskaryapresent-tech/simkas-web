import { getSessionUser } from '@/lib/auth';
import { SimkasApp } from '@/components/SimkasApp';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getSessionUser();
  return <SimkasApp initialUser={user} />;
}
