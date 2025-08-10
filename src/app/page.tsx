"use client";

import React, { useEffect, useState } from "react";
import { Bot, Gauge, Upload, Download, PlayCircle, Square, Shield } from "lucide-react";

/** -------------------------------------------------------------------
 * Minimal UI helpers (local components)
 * ------------------------------------------------------------------- */
const Card = ({ className = "", children }: { className?: string; children: React.ReactNode }) => (
  <div className={`rounded-2xl shadow-lg border border-gray-200 bg-white ${className}`}>{children}</div>
);
const CardHeader = ({ className = "", children }: { className?: string; children: React.ReactNode }) => (
  <div className={`p-5 border-b border-gray-100 ${className}`}>{children}</div>
);
const CardContent = ({ className = "", children }: { className?: string; children: React.ReactNode }) => (
  <div className={`p-5 ${className}`}>{children}</div>
);
const Button = ({ className = "", children, ...props }: any) => (
  <button
    className={`px-4 py-2 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md transition ${className}`}
    {...props}
  >
    {children}
  </button>
);
const Input = ({ className = "", ...props }: any) => (
  <input
    className={`w-full px-3 py-2 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-300 ${className}`}
    {...props}
  />
);
const Textarea = ({ className = "", ...props }: any) => (
  <textarea
    className={`w-full px-3 py-2 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-300 ${className}`}
    {...props}
  />
);
const Toggle = ({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="inline-flex items-center cursor-pointer select-none">
    <span className={`mr-2 text-sm ${checked ? "text-green-700" : "text-gray-500"}`}>{checked ? "On" : "Off"}</span>
    <span className="relative">
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <div className={`block w-12 h-7 rounded-full ${checked ? "bg-green-500" : "bg-gray-300"}`} />
      <div className={`dot absolute left-1 top-1 bg-white w-5 h-5 rounded-full transition ${checked ? "translate-x-5" : ""}`} />
    </span>
  </label>
);

/** -------------------------------------------------------------------
 * Hooks & helpers
 * ------------------------------------------------------------------- */
const useLocalStorage = <T,>(key: string, initial: T) => {
  const [val, setVal] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }, [key, val]);
  return [val, setVal] as const;
};

const defaultPitch = (name?: string, city?: string) => `Subject: From lawns to larders—an HOA model that pays for itself

Hi ${name || "there"},

Quick idea for ${city ? `${city} ` : "your"}HOA: replace water-hungry lawns with expert-guided edible landscapes. A community gardener coaches residents; households keep what they grow; surplus is sold or donated. Sales fund the gardener and can reduce HOA costs.

Why HOAs adopt it:
• Higher curb appeal (designed gardens)
• Lower water + landscape spend
• Local food security; great PR
• Donation credits + potential tax benefits

Happy to share a 3-minute model and a projected P&L. Want me to send a one-pager and a sample covenant update?

Best,
Your Community Garden Partner`;

const defaultSms = () =>
  `Quick idea for your HOA: replace lawns with expert-guided edible gardens. Residents keep food; surplus sold/donated to fund the gardener. 3-min model?`;

/** -------------------------------------------------------------------
 * Main page
 * ------------------------------------------------------------------- */
export default function App() {
  const [orgs, setOrgs] = useLocalStorage("hoa_orgs", [
    { org: "Willow Creek HOA", city: "Littleton, CO", contact: "Board", email: "you+test1@example.com", phone: "", tz: "America/Denver" },
    { org: "Cedar Ridge Community", city: "Austin, TX", contact: "President", email: "you+test2@example.com", phone: "", tz: "America/Chicago" },
  ]);
  const [channels, setChannels] = useLocalStorage("hoa_channels", { email: true, sms: false });
  const [pitch, setPitch] = useLocalStorage("hoa_pitch", defaultPitch("", ""));
  const [sms, setSms] = useLocalStorage("hoa_sms", defaultSms());
  const [fromName, setFromName] = useLocalStorage("hoa_from_name", "Alberto from Edible HOA Network");
  const [fromEmail, setFromEmail] = useLocalStorage("hoa_from_email", "alberto@example.com");
  const [rate, setRate] = useLocalStorage<number>("hoa_rate", 50);
  const [compliance, setCompliance] = useLocalStorage("hoa_compliance", { canspam: true, gdpr: true, doNotContact: true });
  const [geo, setGeo] = useLocalStorage("hoa_geo", { countries: "US, CA, UK, AU", timeWindowLocal: { start: 9, end: 17 } });

  const [log, setLog] = useState<{ ts: string; msg: string }[]>([]);
  const [running, setRunning] = useState(false);

  const exampleCsv =
    `org,city,contact,email,phone,tz\n` +
    `Maple Grove HOA,Denver CO,Treasurer,treasurer@maplegrove.example,,America/Denver\n` +
    `Pacific Shores Community,San Diego CA,Manager,hello@pacificshores.example,,America/Los_Angeles\n`;

  /** CSV upload */
  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || "");
        const rows = text.split(/\r?\n/).filter(Boolean);
        const hdr = (rows.shift() || "").split(",").map((s) => s.trim().toLowerCase());
        const idx = (k: string) => hdr.findIndex((h) => h === k);
        const parsed = rows
          .map((r) => {
            const c = r.split(",");
            return {
              org: c[idx("org")] || "",
              city: c[idx("city")] || "",
              contact: c[idx("contact")] || "",
              email: c[idx("email")] || "",
              phone: c[idx("phone")] || "",
              tz: c[idx("tz")] || "America/Denver",
            };
          })
          .filter((r) => r.org);
        setOrgs(parsed as any);
      } catch {
        alert("Failed to parse CSV. Ensure headers: org,city,contact,email,phone,tz");
      }
    };
    reader.readAsText(f);
  };

  /** Export activity log */
  const exportLog = () => {
    const header = "ts,msg\n";
    const csv = header + log.map((l) => `${l.ts},"${l.msg.replace(/\"/g, '""')}"`).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "hoa-agent-log.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  /** Start = enqueue campaign */
  const handleStart = async () => {
    if (!channels.email && !channels.sms) {
      alert("Enable at least one channel (Email or SMS).");
      return;
    }
    if (channels.email && !fromEmail) {
      alert("Set a From email address.");
      return;
    }

    setRunning(true);
    const payload = {
      campaign: {
        name: `HOA Pilot ${new Date().toISOString()}`,
        email_subject: "From lawns to larders—an HOA model that pays for itself",
        email_body: pitch,
        sms_body: sms,
        channel_email: channels.email,
        channel_sms: channels.sms,
        send_window_start: geo.timeWindowLocal.start,
        send_window_end: geo.timeWindowLocal.end,
      },
      contacts: orgs,
    };

    try {
      const res = await fetch("/api/enqueue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setLog((l) => [{ ts: new Date().toISOString(), msg: `Enqueued campaign ${data.campaign_id} with ${data.jobs} jobs.` }, ...l]);
      alert("Enqueued! Use /api/drain or deploy a cron to send during local windows.");
    } catch (e: any) {
      alert(`Enqueue failed: ${e?.message || e}`);
    } finally {
      setRunning(false);
    }
  };

  const stop = () => setRunning(false);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 text-gray-900">
      {/* Header */}
      <header className="max-w-7xl mx-auto px-6 pt-10 pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-gray-900 text-white shadow-md">
              <Bot size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-bold">HOA Outreach Agent</h1>
              <p className="text-sm text-gray-600">From lawns to larders: automated, compliant outreach at scale</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={exportLog} className="bg-white">
              <Download className="inline mr-2" size={16} /> Export Log
            </Button>
            {running ? (
              <Button onClick={stop} className="bg-white text-red-600 border-red-300">
                <Square className="inline mr-2" size={16} /> Stop
              </Button>
            ) : (
              <Button onClick={handleStart} className="bg-gray-900 text-white">
                <PlayCircle className="inline mr-2" size={16} /> Start
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-7xl mx-auto px-6 grid lg:grid-cols-3 gap-6 pb-16">
        {/* Targets */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Targets</h2>
              <div className="flex items-center gap-2">
                <a
                  className="text-xs underline text-gray-600"
                  href={"data:text/csv;charset=utf-8," + encodeURIComponent(exampleCsv)}
                  download="example-hoas.csv"
                >
                  Download CSV template
                </a>
                <label className="text-sm px-3 py-2 rounded-xl bg-white border border-gray-200 cursor-pointer">
                  <Upload className="inline mr-2" size={14} /> Upload CSV
                  <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
                </label>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto max-h-80 border rounded-xl">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    <th className="text-left p-3">Organization</th>
                    <th className="text-left p-3">City</th>
                    <th className="text-left p-3">Contact</th>
                    <th className="text-left p-3">Email</th>
                    <th className="text-left p-3">Phone</th>
                    <th className="text-left p-3">TZ</th>
                  </tr>
                </thead>
                <tbody>
                  {orgs.map((o: any, i: number) => (
                    <tr key={i} className="odd:bg-white even:bg-gray-50">
                      <td className="p-3">{o.org}</td>
                      <td className="p-3">{o.city}</td>
                      <td className="p-3">{o.contact}</td>
                      <td className="p-3">{o.email}</td>
                      <td className="p-3">{o.phone}</td>
                      <td className="p-3">{o.tz || ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Pacing & Compliance */}
        <Card>
          <CardHeader>
            <h2 className="font-semibold">Pacing & Compliance</h2>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Target pace (contacts/hr)</label>
                <Input
                  type="number"
                  value={rate}
                  onChange={(e: any) => setRate(parseInt(e.target.value || "0", 10))}
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Countries</label>
                <Input
                  value={geo.countries}
                  onChange={(e: any) => setGeo({ ...geo, countries: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Local send window start (h)</label>
                  <Input
                    type="number"
                    value={geo.timeWindowLocal.start}
                    onChange={(e: any) =>
                      setGeo({
                        ...geo,
                        timeWindowLocal: {
                          ...geo.timeWindowLocal,
                          start: parseInt(e.target.value || "0", 10),
                        },
                      })
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Local send window end (h)</label>
                  <Input
                    type="number"
                    value={geo.timeWindowLocal.end}
                    onChange={(e: any) =>
                      setGeo({
                        ...geo,
                        timeWindowLocal: {
                          ...geo.timeWindowLocal,
                          end: parseInt(e.target.value || "0", 10),
                        },
                      })
                    }
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-700 flex items-center gap-2">
                  <Shield size={16} /> CAN-SPAM
                </span>
                <Toggle
                  checked={compliance.canspam}
                  onChange={(v) => setCompliance({ ...compliance, canspam: v })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-700 flex items-center gap-2">
                  <Shield size={16} /> GDPR / opt-in
                </span>
                <Toggle
                  checked={compliance.gdpr}
                  onChange={(v) => setCompliance({ ...compliance, gdpr: v })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-700 flex items-center gap-2">
                  <Shield size={16} /> Honor DNC / opt-out
                </span>
                <Toggle
                  checked={compliance.doNotContact}
                  onChange={(v) => setCompliance({ ...compliance, doNotContact: v })}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Composer */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <h2 className="font-semibold">Composer</h2>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs text-gray-500 mb-1">From name</label>
                <Input value={fromName} onChange={(e: any) => setFromName(e.target.value)} />
                <label className="block text-xs text-gray-500 mt-3 mb-1">From email</label>
                <Input value={fromEmail} onChange={(e: any) => setFromEmail(e.target.value)} />
                <label className="block text-xs text-gray-500 mt-3 mb-1">Email body</label>
                <Textarea rows={10} value={pitch} onChange={(e: any) => setPitch(e.target.value)} />
                <div className="mt-2 text-xs text-gray-500">Variables: {"{contact}"}, {"{city}"}, {"{org}"}</div>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">SMS body</label>
                <Textarea rows={6} value={sms} onChange={(e: any) => setSms(e.target.value)} />
                <div className="mt-3 flex items-center gap-3">
                  <span className="text-sm">Email</span>
                  <Toggle checked={channels.email} onChange={(v) => setChannels({ ...channels, email: v })} />
                  <span className="text-sm ml-4">SMS</span>
                  <Toggle checked={channels.sms} onChange={(v) => setChannels({ ...channels, sms: v })} />
                </div>
                <div className="mt-4 text-xs text-gray-600 space-y-2">
                  <p>• This queues jobs to your backend. Use /api/drain to send, or deploy a cron.</p>
                  <p>• Respect local send windows, consent, and opt-outs. Keep a suppression list.</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Activity */}
        <Card>
          <CardHeader>
            <h2 className="font-semibold flex items-center gap-2">
              <Gauge size={18} /> Activity
            </h2>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-96 overflow-auto">
              {log.length === 0 && <div className="text-sm text-gray-500">No activity yet. Click Start to enqueue.</div>}
              {log.map((l, i) => (
                <div key={i} className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <div className="text-xs text-gray-500">{new Date(l.ts).toLocaleString()}</div>
                  <div className="text-sm">{l.msg}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </main>

      <footer className="max-w-7xl mx-auto px-6 pb-10 text-xs text-gray-500">
        <p>Next step: connect providers and add a background cron to /api/drain.</p>
      </footer>
    </div>
  );
}
