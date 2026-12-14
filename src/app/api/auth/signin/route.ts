import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { createAppSession } from '@/lib/appSession';
import { NextResponse } from 'next/server';
import bcrypt from 'bcrypt';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';\n    const rememberMe = body.rememberMe === true;

    if (!email || !password || email.length > 254 || password.length > 256) {
      return NextResponse.json({ message: 'Email and password are required' }, { status: 400 });
    }

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .select('id,email,password')
      .eq('email', email)
      .maybeSingle();

    if (error) {
      console.error('Sign-in lookup failed:', error);
      return NextResponse.json({ message: 'Unable to sign in right now' }, { status: 500 });
    }

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return NextResponse.json({ message: 'Invalid email or password' }, { status: 401 });
    }

    await createAppSession(user.id, rememberMe);
    return NextResponse.json({ message: 'Sign in successful', userId: user.id, email: user.email });
  } catch (error) {
    console.error('Sign-in error:', error);
    return NextResponse.json({ message: 'Unable to sign in right now' }, { status: 500 });
  }
}
