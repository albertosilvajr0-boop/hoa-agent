import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import sg from "@sendgrid/mail";
import twilio from "twilio";

sg.setApiKey(process.env.SENDGRID_API_KEY!);
const tw = twilio(process.env.TWILIO_ACCOUNT_SID!, process.env.TWILIO_AUTH_TOKEN!);

const supaService = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false }
  });

export async function POST(_req: NextRequest) {
  const supa = supaService();
  const now = new Date().toISOString();

  // fetch pending jobs due now
  const { data: due, error } = await supa
    .from("jobs")
    .select("id, campaign_id, contact_id, scheduled_at, status, attempts, campaigns(*), contacts(*)")
    .eq("status", "pending")
    .lte("scheduled_at", now)
    .order("scheduled_at", { ascending: true })
    .limit(20);

  if (error) return new Response(error.message, { status: 500 });
  if (!due || due.length === 0) {
    return new Response(JSON.stringify({ ok: true, sent: 0 }), { status: 200 });
  }

  let sent = 0;

  for (const j of due) {
    // suppression check
    const { data: sup } = await supa
      .from("suppression")
      .select("*")
      .or(`email.eq.${j.contacts.email || "x"},phone.eq.${j.contacts.phone || "x"}`)
      .limit(1);
    if (sup && sup.length > 0) {
      await supa.from("jobs").update({ status: "skipped", last_error: "suppressed" }).eq("id", j.id);
      continue;
    }

    try {
      // send email
      if (j.campaigns.channel_email && j.contacts.email && process.env.FROM_EMAIL) {
        const subject = j.campaigns.email_subject || "From lawns to larders—an HOA model that pays for itself";
        const body =
          (j.campaigns.email_body || "")
            .replaceAll("{org}", j.contacts.org || "")
            .replaceAll("{city}", j.contacts.city || "")
            .replaceAll("{contact}", j.contacts.contact || "there") +
          `\n\n—\nUnsubscribe: reply STOP or email remove@yourdomain.tld\nAddress: Your Company, City, ST`;

        await sg.send({ to: j.contacts.email, from: process.env.FROM_EMAIL, subject, text: body });
      }

      // send sms
      if (j.campaigns.channel_sms && j.contacts.phone) {
        const body = (j.campaigns.sms_body || "").replaceAll("{org}", j.contacts.org || "");
        await tw.messages.create({ to: j.contacts.phone, from: process.env.TWILIO_FROM!, body });
      }

      await supa.from("jobs").update({ status: "sent", sent_at: new Date().toISOString() }).eq("id", j.id);
      await supa.from("send_logs").insert({ job_id: j.id, event: "sent", detail: "ok" });
      sent++;
    } catch (e: any) {
      await supa
        .from("jobs")
        .update({
          status: j.attempts + 1 >= 5 ? "failed" : "pending",
          attempts: j.attempts + 1,
          last_error: String(e?.message || e),
        })
        .eq("id", j.id);
      await supa.from("send_logs").insert({ job_id: j.id, event: "error", detail: String(e?.message || e) });
    }
  }

  return new Response(JSON.stringify({ ok: true, sent }), { status: 200 });
}
