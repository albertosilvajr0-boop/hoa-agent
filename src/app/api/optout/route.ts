import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supaService = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false }
  });

export async function POST(req: NextRequest) {
  const { email, phone, reason } = await req.json();
  const supa = supaService();
  await supa.from("suppression").insert({
    email: email || null,
    phone: phone || null,
    reason: reason || "opt-out"
  });
  return new Response(JSON.stringify({ ok: true }), { status: 200 });
}
