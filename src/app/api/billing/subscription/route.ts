import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Subscription status requires Supabase Auth.' }, { status: 503 });
  }

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Sign in to view subscription status.' }, { status: 401 });
  }

  const { data, error } = await supabase
    .from('user_subscriptions')
    .select('plan,status,current_period_end,stripe_customer_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: 'Subscription storage is unavailable. Run the billing schema in Supabase.' },
      { status: 503 }
    );
  }

  return NextResponse.json({
    plan: data?.plan ?? 'free',
    status: data?.status ?? 'active',
    currentPeriodEnd: data?.current_period_end ?? null,
    canManage: Boolean(data?.stripe_customer_id),
  });
}
