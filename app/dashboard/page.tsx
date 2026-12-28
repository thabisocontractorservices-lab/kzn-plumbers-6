"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/src/supabaseClient";
import { reviewUrl } from "@/lib/google/places";
import { combinedRating } from "@/lib/utils";
import { usableProfileAbout } from "@/lib/content-quality";
import { useAuthGate } from "@/lib/useAuthGate";
import { AvailabilityToggle } from "@/components/AvailabilityToggle";
import { ReviewLinkSection } from "@/components/ReviewLinkSection";
import { DashboardLoading } from "@/components/DashboardLoading";
import { MarketingPreferences } from "@/components/MarketingPreferences";
import { DashboardNav } from "@/components/DashboardNav";

type Plumber = {
  id: string;
  trading_name: string;
  slug: string | null;
  availability_status: "available" | "busy" | "unavailable";
  accepts_new_work?: boolean;
  google_place_id: string | null;
  google_rating: number | null;
  google_review_count: number | null;
  is_emergency: boolean;
  about: string | null;
  specialties: string[];
  google_calendar_url: string | null;
  pirb_number: string | null;
  is_certified: boolean;
  is_verified: boolean;
  profile_views: number;
  whatsapp_number: string | null;
  hourly_rate: number | null;
  has_photos?: boolean;
  has_profile_photo?: boolean;
  has_certs?: boolean;
  ratings?: { internal_rating: number | null; internal_count: number };
};

type Booking = {
  id: string;
  customer_name: string;
  customer_phone: string;
  job_description: string;
  preferred_datetime: string;
  status: "pending" | "confirmed" | "cancelled";
};

type LeadCounts = {
  whatsapp_click: number | null;
  call_click: number | null;
  booking_complete: number | null;
};

const EMPTY_LEAD_COUNTS: LeadCounts = { whatsapp_click: null, call_click: null, booking_complete: null };

export default function DashboardPage() {
  const { user, authChecking } = useAuthGate();
  const [plumber, setPlumber] = useState<Plumber | null>(null);
  const [profileName, setProfileName] = useState<string>("");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPlumbers, setAdminPlumbers] = useState<Array<{ id: string; trading_name: string; slug: string | null }>>([]);
  const [previewingAs, setPreviewingAs] = useState<string | null>(null);
  const [leadCounts, setLeadCounts] = useState<LeadCounts>(EMPTY_LEAD_COUNTS);

  useEffect(() => {
    if (!user) return;
    let mounted = true;

    (async () => {
      const [plumberRes, profileRes, roleRes] = await Promise.all([
        supabase
          .from("plumbers")
          .select("*")
          .eq("profile_id", user.id)
          .maybeSingle(),
        supabase.from("profiles").select("full_name").eq("id", user.id).single(),
        supabase.from("profiles").select("role").eq("id", user.id).single(),
      ]);

      if (!mounted) return;

      const admin = (roleRes.data as { role?: string } | null)?.role === "admin";
      setIsAdmin(admin);

      let p = plumberRes.data as Plumber | null;

      // Admin without own plumber profile: load ALL verified plumbers
      // so admin can view any plumber's dashboard (read-only)
      if (!p && admin) {
        // Use the admin API route to bypass RLS and get all plumbers
        const res = await fetch("/api/admin/plumbers");
        const { plumbers: allPlumbersList } = res.ok ? await res.json() : { plumbers: [] };
        const plumberList = (allPlumbersList ?? []) as Array<{ id: string; trading_name: string; slug: string | null }>;
        if (mounted) setAdminPlumbers(plumberList);

        // Auto-load the first plumber so admin sees the dashboard immediately
        if (plumberList.length > 0) {
          const detailRes = await fetch(`/api/admin/plumber-detail?id=${plumberList[0].id}`);
          if (detailRes.ok) {
            const { plumber: pd, bookings: bk, lead_counts: leads } = await detailRes.json();
            if (pd && mounted) {
              p = pd as Plumber;
              setPreviewingAs(p.trading_name);
              if (mounted) {
                setBookings((bk ?? []) as Booking[]);
                setLeadCounts((leads ?? EMPTY_LEAD_COUNTS) as LeadCounts);
              }
            }
          }
        }
      }

      // Check photos + certs for completeness %
      if (p) {
        const [photosRes, profilePhotoRes, certsRes] = await Promise.all([
          supabase
            .from("photos")
            .select("id", { count: "exact", head: true })
            .eq("plumber_id", p.id),
          supabase
            .from("photos")
            .select("id", { count: "exact", head: true })
            .eq("plumber_id", p.id)
            .eq("is_profile_photo", true),
          supabase
            .from("certifications")
            .select("id", { count: "exact", head: true })
            .eq("plumber_id", p.id),
        ]);
        (p as Plumber).has_photos = (photosRes.count ?? 0) > 0;
        (p as Plumber).has_profile_photo = (profilePhotoRes.count ?? 0) > 0;
        (p as Plumber).has_certs = (certsRes.count ?? 0) > 0;
      }

      setPlumber(p);
      setProfileName(profileRes.data?.full_name ?? user.email ?? "there");

      if (p) {
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
        const [bookingResult, eventResult] = await Promise.all([
          supabase
            .from("bookings")
            .select("*")
            .eq("plumber_id", p.id)
            .order("created_at", { ascending: false })
            .limit(8),
          supabase
            .from("lead_events")
            .select("event_name")
            .eq("plumber_id", p.id)
            .gte("created_at", thirtyDaysAgo),
        ]);
        if (mounted) {
          setBookings((bookingResult.data as Booking[]) ?? []);
          setLeadCounts(eventResult.error || (eventResult.data?.length ?? 0) >= 1000 ? EMPTY_LEAD_COUNTS : countLeadEvents(eventResult.data ?? []));
        }
      }

      if (mounted) setLoading(false);
    })().catch(() => { if (mounted) { setLoading(false); setLeadCounts(EMPTY_LEAD_COUNTS); } });

    return () => {
      mounted = false;
    };
  }, [user]);

  if (authChecking || loading) return <DashboardLoading />;
  if (!user) return null; // redirecting

  if (!plumber) {
    return (
      <div className="max-w-3xl mx-auto p-12 text-center">
        <div className="w-20 h-20 rounded-full bg-brand-light text-brand flex items-center justify-center text-4xl mx-auto mb-6">
          🔧
        </div>
        <h1 className="font-display text-3xl mb-3">Complete your business profile</h1>
        <p className="text-gray-600 mb-6 max-w-md mx-auto">
          You&apos;re signed in but don&apos;t have a business listing yet. Set up your profile
          to appear on the KZN Plumbers directory.
        </p>
        <Link href={isAdmin ? "/admin" : "/register"} className="btn-primary">
          {isAdmin ? "Go to Admin Panel →" : "Set up my business →"}
        </Link>
      </div>
    );
  }

  // At this point plumber is guaranteed non-null (checked above)
  const p = plumber!;

  const r = combinedRating(
    p.google_rating,
    p.google_review_count,
    p.ratings?.internal_rating,
    p.ratings?.internal_count,
  );

  const completeness = computeCompleteness(p);
  const reviewLink = p.google_place_id ? reviewUrl(p.google_place_id) : null;
  const shortLink = `${typeof window !== "undefined" ? window.location.origin : ""}/review/${p.slug ?? p.id}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 grid lg:grid-cols-[240px_1fr] gap-6">
      <DashboardNav />

      <div>
        <header className="flex items-center justify-between flex-wrap gap-4 mb-8">
          <div>
            <h1 className="font-display text-3xl">
              Sawubona, {profileName?.split(" ")[0] ?? "there"} 👋
            </h1>
            <p className="text-gray-500 text-sm">
              {isAdmin && previewingAs
                ? `Admin preview: ${previewingAs}`
                : "Here’s what’s happening with your business today"}
            </p>
          </div>
          {isAdmin && previewingAs ? <Link href="/admin?view=listings" className="btn-secondary">Manage in admin workspace</Link> : <AvailabilityToggle plumberId={p.id} initial={p.availability_status} initialConfirmed={p.accepts_new_work ?? false} />}
        </header>

        {/* Admin: searchable plumber switcher */}
        {isAdmin && adminPlumbers.length > 0 && (
          <AdminPlumberSearch
            plumbers={adminPlumbers}
            currentId={p.id}
            onSelect={async (id) => {
              setLoading(true);
              const res = await fetch(`/api/admin/plumber-detail?id=${id}`);
              if (res.ok) {
                const { plumber: pd, bookings: bk, lead_counts: leads } = await res.json();
                if (pd) {
                  setPlumber(pd as Plumber);
                  setPreviewingAs(pd.trading_name);
                  setBookings((bk ?? []) as Booking[]);
                  setLeadCounts((leads ?? EMPTY_LEAD_COUNTS) as LeadCounts);
                }
              }
              setLoading(false);
            }}
          />
        )}

        {!isAdmin && <MarketingPreferences />}

        {/* WhatsApp Community banner */}
        <div className="mb-6 rounded-xl border border-green-200 bg-gradient-to-r from-green-50 to-emerald-50 p-5">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <div className="w-12 h-12 rounded-xl bg-green-100 text-green-600 flex items-center justify-center text-2xl shrink-0">
              💬
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-display text-base font-bold text-gray-900 mb-0.5">
                Join our exclusive WhatsApp community
              </h3>
              <p className="text-sm text-gray-600">
                Connect with other KZN plumbers, get tips, share leads, and stay updated on new features.
              </p>
            </div>
            <a
              href="https://whatsapp.com/channel/0029Vb8gADzG3R3pl9D5Qe1u"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-whatsapp whitespace-nowrap shrink-0 text-sm"
            >
              💬 Join community
            </a>
          </div>
        </div>

        {!p.is_verified && (
          <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-5">
            <div className="flex gap-3 items-start">
              <span className="text-2xl shrink-0">⏳</span>
              <div className="flex-1">
                <strong className="block text-amber-900 mb-1">
                  Pending verification
                </strong>
                <p className="text-sm text-amber-900/80 leading-relaxed">
                  Your application is under review. The directory will publish a
                  trust state that reflects the evidence checked. You&apos;ll receive an
                  email when the review is complete.
                </p>
                <p className="text-xs text-amber-900/70 mt-2">
                  In the meantime, complete your profile below to be ready when
                  you go live.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="panel mb-6">
          <div className="flex justify-between items-center mb-2">
            <strong>Profile completeness</strong>
            <span className="font-bold text-brand">{completeness.percent}%</span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${
                completeness.percent === 100
                  ? "bg-gradient-to-r from-green-400 to-teal"
                  : "bg-gradient-to-r from-brand to-teal"
              }`}
              style={{ width: `${completeness.percent}%` }}
            />
          </div>
          {completeness.percent === 100 ? (
            <p className="text-xs text-green-600 mt-2 font-medium">
              ✓ Your profile is 100% complete — looking great!
            </p>
          ) : (
            <>
              <p className="text-xs text-gray-500 mt-2">
                Complete details help homeowners understand your services before they contact you.
              </p>
              {completeness.missing.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {completeness.missing.slice(0, 3).map((item) => (
                    <li key={item} className="flex items-center gap-2 text-sm text-gray-600">
                      <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center text-xs shrink-0">○</span>
                      {item}
                    </li>
                  ))}
                  {completeness.missing.length > 3 && (
                    <li className="text-xs text-gray-400 pl-7">
                      +{completeness.missing.length - 3} more
                    </li>
                  )}
                </ul>
              )}
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6 lg:grid-cols-3 xl:grid-cols-6">
          <Stat icon="👁" value={p.profile_views} label="Recorded profile views" color="bg-brand-light text-brand" />
          <Stat icon="↗" value={leadCounts.whatsapp_click===null || leadCounts.call_click===null ? "Not tracked" : leadCounts.whatsapp_click + leadCounts.call_click} label="Direct contacts · 30d" color="bg-emerald-100 text-emerald-800" />
          <Stat icon="W" value={leadCounts.whatsapp_click ?? "Not tracked"} label="WhatsApp clicks · 30d" color="bg-green-100 text-green-800" />
          <Stat icon="☎" value={leadCounts.call_click ?? "Not tracked"} label="Call clicks · 30d" color="bg-blue-100 text-blue-800" />
          <Stat icon="📅" value={bookings.length} label="Recent bookings" color="bg-purple-100 text-purple-700" />
          <Stat icon="★" value={r.rating ?? "—"} label={`Average · ${r.count} reviews`} color="bg-amber-light text-amber" />
        </div>

        {reviewLink && (
          <ReviewLinkSection reviewUrl={reviewLink} shortUrl={shortLink} plumberName={p.trading_name} />
        )}

        <div className="grid lg:grid-cols-2 gap-5 mt-6">
          <BookingsTable bookings={bookings} />
        </div>
      </div>
    </div>
  );
}


function countLeadEvents(events: Array<{ event_name: string }>): LeadCounts {
  const counts: LeadCounts = { whatsapp_click: 0, call_click: 0, booking_complete: 0 };
  for (const event of events) {
    if (event.event_name in counts) counts[event.event_name as keyof LeadCounts] = (counts[event.event_name as keyof LeadCounts] ?? 0) + 1;
  }
  return counts;
}

function Stat({ icon, value, label, color }: { icon: string; value: string | number; label: string; color: string }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg mb-2 ${color}`}>{icon}</div>
      <div className="font-display text-2xl font-bold leading-none">{value}</div>
      <div className="text-xs text-gray-500 mt-1">{label}</div>
    </div>
  );
}

function BookingsTable({ bookings }: { bookings: Booking[] }) {
  return (
    <div className="panel">
      <h2 className="font-display text-xl mb-4">Recent bookings</h2>
      {bookings.length === 0 ? (
        <p className="text-sm text-gray-500">No bookings yet.</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-gray-500 border-b border-gray-200">
            <tr>
              <th className="py-2">Customer</th>
              <th className="py-2">Job</th>
              <th className="py-2">When</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((b) => (
              <tr key={b.id} className="border-b border-gray-100 last:border-0">
                <td className="py-3">
                  <strong>{b.customer_name}</strong>
                  <br />
                  <span className="text-xs text-gray-500">{b.customer_phone}</span>
                </td>
                <td className="py-3">{b.job_description.slice(0, 40)}</td>
                <td className="py-3">
                  {new Date(b.preferred_datetime).toLocaleString("en-ZA", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </td>
                <td className="py-3">
                  <span className={`badge ${statusClass(b.status)}`}>{b.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function statusClass(s: string) {
  return (
    {
      pending: "bg-amber-light text-amber",
      confirmed: "bg-green-100 text-green-800",
      cancelled: "bg-red-100 text-red-800",
    }[s] ?? "bg-gray-100"
  );
}

type CompletenessResult = { percent: number; missing: string[] };

function computeCompleteness(p: Plumber): CompletenessResult {
  const criteria: [boolean, string, string][] = [
    [!!usableProfileAbout(p.about), "Replace the generic description with real business details", "/dashboard/profile"],
    [p.specialties.length > 0, "Add at least one specialty", "/dashboard/profile"],
    [!!p.whatsapp_number, "Add a phone number", "/dashboard/profile"],
    [!!p.pirb_number, "Add your PIRB number", "/dashboard/profile"],
    [!!p.has_profile_photo, "Upload a profile photo", "/dashboard/uploads"],
    [!!p.has_photos, "Upload work photos", "/dashboard/uploads"],
    [!!p.has_certs, "Upload certifications", "/dashboard/uploads"],
    [!!p.hourly_rate, "Set your hourly rate", "/dashboard/profile"],
  ];

  const met = criteria.filter(([ok]) => ok).length;
  const missing = criteria.filter(([ok]) => !ok).map(([, label]) => label);
  return { percent: Math.round((met / criteria.length) * 100), missing };
}

function AdminPlumberSearch({
  plumbers,
  currentId,
  onSelect,
}: {
  plumbers: Array<{ id: string; trading_name: string; slug: string | null }>;
  currentId: string;
  onSelect: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const filtered = search.trim()
    ? plumbers.filter((p) =>
        p.trading_name.toLowerCase().includes(search.toLowerCase()),
      )
    : plumbers;

  const currentName =
    plumbers.find((p) => p.id === currentId)?.trading_name ?? "Select plumber";

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={ref} className="mb-6 rounded-xl border border-brand/20 bg-brand-light p-3 relative">
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold text-brand shrink-0">Viewing:</span>
        <button
          type="button"
          onClick={() => { setOpen(!open); setSearch(""); }}
          className="input text-sm flex-1 text-left flex items-center justify-between"
        >
          <span className="truncate">{currentName}</span>
          <span className="text-gray-400 text-xs ml-2">{open ? "▲" : "▼"}</span>
        </button>
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-h-80 overflow-hidden">
          <div className="p-2 border-b border-gray-100">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plumbers..."
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand"
              autoFocus
            />
          </div>
          <div className="overflow-y-auto max-h-60">
            {filtered.length === 0 && (
              <div className="px-3 py-4 text-sm text-gray-400 text-center">
                No plumbers found
              </div>
            )}
            {filtered.map((ap) => (
              <button
                key={ap.id}
                type="button"
                onClick={() => {
                  onSelect(ap.id);
                  setOpen(false);
                  setSearch("");
                }}
                className={`w-full text-left px-3 py-2.5 text-sm hover:bg-brand-light transition-colors ${
                  ap.id === currentId
                    ? "bg-brand-light font-semibold text-brand"
                    : "text-gray-700"
                }`}
              >
                {ap.trading_name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
