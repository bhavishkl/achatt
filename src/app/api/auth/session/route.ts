import { NextResponse } from 'next/server';
import { getAppSession } from '@/lib/appSession';

export async function GET() {
  const session = await getAppSession();
  if (!session) return NextResponse.json({ authenticated: false }, { status: 401 });
  return NextResponse.json({
    authenticated: true,
    user: { id: session.userId, email: session.email, companyId: session.companyId },
  }, { headers: { 'Cache-Control': 'no-store' } });
}
