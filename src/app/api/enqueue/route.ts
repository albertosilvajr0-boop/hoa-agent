import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { DateTime } from "luxon";
import { z } from "zod";

const supaService = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false }
  });

const Payload = z.object({
  campaign: z.object({
    name: z.string(),
    email_subject: z.string().optional(),
    email_body: z.string().optional(),
    sms_body: z.string().optional(),
    channel_email: z.boolean(),
    channel_sms: z.boolean(),
    send_window_start: z.number().min(0).max(23),
    send_window_end: z.number().min(0).max(23),
  }),
  contacts: z.array(z.object({
    org: z.string(),
    city: z.string().optional(),
    contact: z.string().optional(),
    email: z.string().optional(),
    phone: z.string().optional(),
    tz: z.string().optional().default("America/Denver"),
    country: z.string().optional(),
  }))
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { campaign, contacts } = Payload.parse(body);

  const supa = supaService();

  // create campaign
  const { data: camp, error: campErr } = await supa.from("campaigns").insert({
    name: campaign.name,
    email_subject: campaign.email_subject,
    email_body: campaign.email_body,
    sms_body: campaign.sms_body,
    channel_email: campaign.channel_email,
    channel_sms: campaign.channel_sms,
    send_window_start: campaign.send_window_start,
    send_window_end: campaign.send_window_end
  }).select().single();

  if (campErr) return new Response(campErr.message, { status: 500 });

  // insert contacts
  const { data: inserted, error: insErr } = await supa.from("contacts")
    .insert(contacts.map(c => ({
      org: c.org,
      city: c.city,
      contact: c.contact,
      email: c.email,
      phone: c.phone,
      tz: c.tz,
      country: c.country
    })))
    .select();

  if (insErr) return new Response(insErr.message, { status: 500 });

  // schedule jobs based on local time window
  const jobs = inserted.map(c => {
    const now = DateTime.utc();
    const local = now.setZone(c.tz || "America/Denver");
    const start = campaign.send_window_start;
    const end = campaign.send_window_end;

    let scheduledLocal = local;
    if (local.hour < start) {
      scheduledLocal = local.set({ hour: start, minute: 0, second: 0 });
    } else if (local.hour >= end) {
      scheduledLocal = local.plus({ days: 1 }).set({ hour: start, minute: 0, second: 0 });
    }

    return {
      campaign_id: camp.id,
      contact_id: c.id,
      scheduled_at: scheduledLocal.toUTC().toISO()
    };
  });

  const { error: jobsErr } = await supa.from("jobs").insert(jobs);
  if (jobsErr) return new Response(jobsErr.message, { status: 500 });

  return new Response(JSON.stringify({
    ok: true,
    campaign_id: camp.id,
    jobs: jobs.length
  }), { status: 200 });
}
