import { NextResponse } from 'next/server';
import { loadDashboardData } from '@/lib/dashboard-data';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const payload = await loadDashboardData();
    return NextResponse.json(payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load dashboard data.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
