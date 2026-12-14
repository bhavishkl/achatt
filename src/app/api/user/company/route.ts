import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { getAppSession } from '@/lib/appSession';
import { NextResponse } from 'next/server';

function mapCompany(company: any) {
  return {
    id: company.id,
    name: company.name,
    address: company.address,
    emailId: company.email_id,
    mobileNumber1: company.mobile_number_1,
    mobileNumber2: company.mobile_number_2,
    ownerName: company.owner_name,
    createdAt: company.created_at,
    updatedAt: company.updated_at,
  };
}

export async function GET() {
  const session = await getAppSession();
  if (!session) return NextResponse.json({ message: 'Authentication required' }, { status: 401 });
  if (!session.companyId) return NextResponse.json({ company: null });

  try {
    const { data: company, error } = await supabaseAdmin
      .from('companies')
      .select('*')
      .eq('id', session.companyId)
      .maybeSingle();

    if (error) {
      console.error("Error fetching company:", error);
      return NextResponse.json({ message: 'Unable to fetch company' }, { status: 500 });
    }
    return NextResponse.json({ company: company ? mapCompany(company) : null }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error("Internal Server Error:", error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}
