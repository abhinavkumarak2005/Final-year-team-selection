import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { sessionId?: string };
    const sessionId = body.sessionId?.trim();
    if (!sessionId) {
      return NextResponse.json({ error: 'Session ID is required.' }, { status: 400 });
    }

    const supabase = createSupabaseAdmin();
    await supabase
      .from('team_otp_sessions')
      .update({ status: 'cancelled' })
      .eq('id', sessionId)
      .eq('status', 'pending');

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to cancel OTP session.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
