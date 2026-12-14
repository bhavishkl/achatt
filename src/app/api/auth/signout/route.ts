import { NextResponse } from 'next/server';
import { revokeAppSession } from '@/lib/appSession';

export async function POST() {
  await revokeAppSession();
  return NextResponse.json({ success: true });
}
