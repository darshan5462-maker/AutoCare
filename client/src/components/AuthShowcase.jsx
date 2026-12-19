import { Wrench, ShieldCheck, BellRing, FileCheck2 } from 'lucide-react';

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: 'Live Service Tracking',
    desc: 'Follow every inspection & repair step in real time.',
  },
  {
    icon: BellRing,
    title: 'Smart Service Alerts',
    desc: 'Timely reminders based on dates & odometer.',
  },
  {
    icon: FileCheck2,
    title: 'Digital Invoices',
    desc: 'Itemized GST bills & complete history anytime.',
  },
];

export default function AuthShowcase({ badge = 'Trusted Automotive Care Platform' }) {
  return (
    <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#0B0F19] p-11 text-white">
      {/* Studio automotive hero background */}
      <img
        src="/autocare-hero.jpg"
        alt="AutoCare modern service studio"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
      />
      {/* Rich atmospheric gradient overlay for crisp text legibility */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0F19] via-[#0B0F19]/65 to-[#1E1B4B]/70" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F19]/85 via-transparent to-[#0B0F19]/40" />

      {/* Top Brand */}
      <div className="relative z-10 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#6D28D9] text-white shadow-lg shadow-violet-900/40 ring-1 ring-white/20">
          <Wrench className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xl font-extrabold tracking-tight text-white">AutoCare</p>
          <p className="text-xs text-violet-200/80">Smart Vehicle Care. Simplified Maintenance.</p>
        </div>
      </div>

      {/* Main Hero Copy */}
      <div className="relative z-10 max-w-lg space-y-6">
        <span className="inline-flex items-center gap-2 rounded-full border border-violet-300/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-violet-100 backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          {badge}
        </span>

        <h2 className="text-4xl font-extrabold leading-[1.15] tracking-tight text-white">
          Effortless Care for Every Mile You Drive.
        </h2>

        <p className="text-[15px] leading-relaxed text-slate-200/90">
          Book workshop slots in seconds, track live repair progress from bay check-in to delivery,
          and keep every vehicle&rsquo;s maintenance schedule and invoice history in one place.
        </p>

        {/* Glassmorphic Feature Cards */}
        <div className="grid grid-cols-1 gap-3 pt-1">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-center gap-3.5 rounded-2xl border border-white/12 bg-white/8 px-4 py-3 backdrop-blur-md"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6D28D9]/80 text-white">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white">{item.title}</p>
                  <p className="text-xs text-slate-300">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Trust Line */}
      <div className="relative z-10 flex items-center justify-between text-xs text-slate-300/80">
        <span>AutoCare Service Centre &bull; Pune</span>
        <span>Mon–Sat &bull; 9:00 AM – 7:00 PM</span>
      </div>
    </div>
  );
}
