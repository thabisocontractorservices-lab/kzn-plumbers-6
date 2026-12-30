"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Clock3,
  Globe2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  due,
  end,
  externalLink,
  formatDraft,
  letter,
  pdfName,
  offerCopy,
  possible,
  ready,
  template,
  topics,
  type Business,
  type Campaign,
  type Channel,
  type Topic,
} from "@/lib/marketing";
import "./marketing.css";

const endpoint = "/api/admin/marketing";
type Result = { id: string; state: string };
type PostResult = { outcomes?: Result[]; ok?: boolean };
type Preview = { rows: Business[]; enabled: boolean; post: (payload: object) => Promise<PostResult> };
const channels = { email: "Email", whatsapp: "WhatsApp", call: "Call" };
const states: Record<string, string> = {
  requested: "Check Resend",
  accepted: "Email accepted",
  unknown: "Check Resend",
  rejected: "Rejected",
  chat: "Chat requested",
  dialler: "Call requested",
  closed: "Follow-up closed",
  skipped: "Skipped",
};
const date = (value: string) =>
  new Date(value).toLocaleString("en-ZA", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Johannesburg",
  });
const phone = (b: Business) =>
  b.phone
    ? ("0" + b.phone.slice(2)).replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3")
    : b.raw_phone || "No phone";
// Contact details describe what is on file. Only ready() determines permission to send.
function directoryEmail(b: Business) {
  return b.email?.trim() || b.profile_email?.trim() || "";
}

function phoneType(b: Business) {
  const digits = (b.phone || b.raw_phone || "").replace(/[\s().-]/g, "");
  const local = digits.replace(/^(?:\+?27|0)(?=\d{9}$)/, "");
  if (/^(?:6\d|7[0-46-9]|8[1-4])\d{7}$/.test(local)) return "mobile";
  if (/^(?:[1-5]\d|8[067])\d{7}$/.test(local)) return "telephone";
  return "";
}

function contactPriority(b: Business) {
  if (directoryEmail(b)) return 0;
  const type = phoneType(b);
  return type === "mobile" ? 1 : type === "telephone" ? 2 : 3;
}

export function sortedDirectory(loaded: Business[]) {
  // Sort all pages together, before limiting what the directory renders.
  return Array.from(new Map(loaded.map((b) => [b.id, b])).values()).sort(
    (a, b) =>
      contactPriority(a) - contactPriority(b) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );
}

const contactFilters = {
  withEmail: (b: Business) => !!directoryEmail(b),
  mobile: (b: Business) => phoneType(b) === "mobile",
  telephone: (b: Business) => phoneType(b) === "telephone",
  missing: (b: Business) => !directoryEmail(b),
};

// Older installations expose ready() but do not export a batch selector.
function firstBatch(rows: Business[]) {
  const seen = new Set<string>();
  const batch: Business[] = [];
  for (const row of rows) {
    if (!ready(row, "email")) continue;
    const address = row.email.trim().toLowerCase();
    if (seen.has(address)) continue;
    seen.add(address);
    batch.push(row);
    if (batch.length === 10) break;
  }
  return batch;
}

function label(b: Business) {
  if (b.blocked) return "Opted out";
  if (due(b)) return "Follow up";
  if (b.email_state === "shared") return "Duplicate email";
  if (b.last_state) return states[b.last_state] || "Check activity";
  if (ready(b, "email")) return "Email ready";
  return b.allowed.length ? "Phone only" : "Check permission";
}
function Badge({ b }: { b: Business }) {
  return (
    <span className={"mk-tag " + (b.blocked ? "stop" : due(b) ? "due" : ready(b, "email") ? "yes" : "")}>
      {label(b)}
    </span>
  );
}
function Dialog({ title, children, close }: { title: string; children: React.ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="mk-dialog"
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="mk-line">
        <h2>{title}</h2>
        <button type="button" className="mk-icon" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Permissions({ b, onSave, busy }: { b: Business; onSave: (v: object) => void; busy: boolean }) {
  const [email, setEmail] = useState(directoryEmail(b));
  const emailNote = "Plumber agreed to receive marketing emails from KZN Plumbers.";
  const [note, setNote] = useState<string | null>(null);
  const [allowed, setAllowed] = useState<Channel[]>(b.allowed);
  const previousNote = b.evidence === emailNote ? "" : b.evidence || "";
  const evidence =
    note ?? (previousNote || (allowed.includes("email") && allowed.length === 1 ? emailNote : ""));
  const address = email.trim().toLowerCase() || b.profile_email;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          type: "save",
          id: b.id,
          email: address,
          phone: b.phone,
          revision: b.revision,
          allowed,
          evidence,
        });
      }}
    >
      <p className="mk-help">
        {b.name} · {phone(b)}
      </p>
      <label>
        Business email
        <input
          type="email"
          placeholder={b.profile_email || "Add verified address"}
          value={email}
          maxLength={254}
          onChange={(e) => {
            setEmail(e.target.value);
            setAllowed(allowed.filter((v) => v !== "email"));
          }}
        />
      </label>
      <p className="mk-small">
        Private to marketing. This does not change the public listing or sign-in address.
      </p>
      <fieldset>
        <legend>Confirmed marketing opt-ins</legend>
        {(Object.keys(channels) as Channel[]).map((c) => (
          <label key={c} className="mk-check">
            <input
              type="checkbox"
              disabled={!possible({ ...b, email: address }, c)}
              checked={allowed.includes(c)}
              onChange={() =>
                setAllowed(allowed.includes(c) ? allowed.filter((v) => v !== c) : [...allowed, c])
              }
            />
            {channels[c]}
          </label>
        ))}
      </fieldset>
      <label>
        Consent note
        <input
          maxLength={240}
          placeholder="Source and date of consent"
          value={evidence}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <p className="mk-small">
        A listing or job request alone is insufficient. Select only channels the business agreed to.
      </p>
      <button className="primary" disabled={busy || !!(allowed.length && evidence.trim().length < 5)}>
        <Check /> Save preferences
      </button>
    </form>
  );
}

export function MarketingWorkspace({ initialId, preview }: { initialId?: string; preview?: Preview }) {
  const [rows, setRows] = useState<Business[]>([]);
  const [active, setActive] = useState(initialId || "");
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [channel, setChannel] = useState<Channel>("email");
  const [draft, setDraft] = useState<Campaign>(template("audit", "email"));
  const [selected, setSelected] = useState<string[]>([]);
  const [review, setReview] = useState<Business[]>([]);
  const [index, setIndex] = useState(0);
  const [modal, setModal] = useState("");
  const [limit, setLimit] = useState(30);
  const [clock, setClock] = useState(() => Date.now());
  const [results, setResults] = useState<string[]>([]);
  const editor = useRef<HTMLElement>(null);
  const locked = useRef(false);
  const reload = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const loaded: Business[] = [];
        let canSend = false;
        if (preview) {
          loaded.push(...preview.rows.map((b) => ({ ...b })));
          canSend = preview.enabled;
        } else
          for (let page = 0; page < 100; page++) {
            const response = await fetch(endpoint + "?page=" + page, { cache: "no-store", signal });
            const data = await response.json();
            if (!response.ok) throw Error(data.error || "Could not load businesses.");
            loaded.push(...data.businesses);
            canSend = data.enabled;
            if (!data.more) break;
            if (page === 99) throw Error("Directory limit reached. No incomplete list will be used.");
          }
        if (signal?.aborted) return;
        const list = sortedDirectory(loaded);
        setRows(list);
        setEnabled(canSend);
        setClock(Date.now());
      } catch (e) {
        if (!signal?.aborted) {
          setRows([]);
          setEnabled(false);
          setError(e instanceof Error ? e.message : "Failed to load businesses.");
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [preview],
  );
  useEffect(() => {
    const ctrl = new AbortController();
    void reload(ctrl.signal);
    const timer = setInterval(() => setClock(Date.now()), 60000);
    return () => {
      ctrl.abort();
      clearInterval(timer);
    };
  }, [reload]);
  const contact = rows.filter((r) => ready(r, "email"));
  const follow = rows.filter((r) => due(r, clock));
  const groups = [
    ["all", "Businesses", rows.length],
    ["withEmail", "With email", rows.filter(contactFilters.withEmail).length],
    ["mobile", "Mobile", rows.filter(contactFilters.mobile).length],
    ["telephone", "Telephone", rows.filter(contactFilters.telephone).length],
    ["missing", "No email", rows.filter(contactFilters.missing).length],
    ["email", "Email ready", contact.length],
    ["due", "Follow-ups", follow.length],
    ["blocked", "Opted out", rows.filter((r) => r.blocked).length],
  ] as const;
  const q = query.toLowerCase().trim();
  const visible = rows.filter(
    (r) =>
      (filter === "all" ||
        (filter === "email" && ready(r, "email")) ||
        (filter === "due" && due(r, clock)) ||
        (filter === "blocked" && r.blocked) ||
        (filter === "reviews" && r.synced && r.reviews !== null && r.reviews < 30) ||
        (filter === "withEmail" && contactFilters.withEmail(r)) ||
        (filter === "mobile" && contactFilters.mobile(r)) ||
        (filter === "telephone" && contactFilters.telephone(r)) ||
        (filter === "missing" && contactFilters.missing(r)) ||
        (filter === "wa" && ready(r, "whatsapp")) ||
        (filter === "phone" && ready(r, "call"))) &&
      ([r.name, r.area, directoryEmail(r), r.phone, phone(r)].join(" ").toLowerCase().includes(q) ||
        (/^\+?[\d ()-]+$/.test(q) && phone(r).replace(/\D/g, "").includes(q.replace(/\D/g, "")))),
  );
  const b = visible.find((r) => r.id === active) || visible[0];
  const targets = selected.length ? rows.filter((r) => selected.includes(r.id)) : b ? [b] : [];
  const expired = clock >= end;
  function changeBusiness(r: Business, switchChannel?: Channel) {
    const c = switchChannel || (due(r, clock) ? (ready(r, "whatsapp") ? "whatsapp" : "call") : "email");
    setActive(r.id);
    setChannel(c);
    setSelected([]);
    setNotice("");
    setError("");
    setResults([]);
    setDraft(template(draft.topic, c, r.email_state === "accepted"));
    if (window.innerWidth < 800) editor.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function pickChannel(c: Channel) {
    if (c === channel) return;
    setChannel(c);
    setSelected([]);
    setDraft(template(draft.topic, c, b?.email_state === "accepted"));
    setNotice("");
    setError("");
  }
  function toggle(r: Business) {
    if (selected.includes(r.id)) {
      setSelected(selected.filter((v) => v !== r.id));
      return;
    }
    if (!selected.length) {
      setActive(r.id);
      if (channel !== "email") {
        setChannel("email");
        setDraft(template(draft.topic, "email"));
      }
    }
    setSelected([...selected, r.id]);
    setResults([]);
    setNotice("");
    setError("");
  }
  const batch = firstBatch(visible);
  const listRef = useRef<HTMLDivElement>(null);
  function browse(f: string, search: string) {
    setFilter(f);
    setQuery(search);
    setLimit(30);
    setSelected([]);
    setActive("");
    if (listRef.current) listRef.current.scrollTop = 0;
  }
  async function post(payload: object): Promise<PostResult> {
    if (preview) return preview.post(payload);
    const r = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await r.json();
    if (!r.ok) throw Error(result.error || "Request failed.");
    return result;
  }
  async function act(payload: object, message: string, link?: string) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setNotice("");
    setError("");
    setResults([]);
    const outgoing = !preview && link?.startsWith("https:") ? window.open("about:blank", "_blank") : null;
    if (outgoing) outgoing.opener = null;
    try {
      const res = await post(payload);
      if (res.outcomes) {
        const statuses = res.outcomes;
        setResults(
          review.map(
            (r) =>
              r.name + " · " + (states[statuses.find((x) => x.id === r.id)?.state || ""] || "Not attempted"),
          ),
        );
        const n = statuses.filter((v) => v.state === "accepted").length;
        setNotice(
          (preview ? "Simulation · " : "") +
            n +
            " of " +
            review.length +
            " accepted by Resend. Check replies and delivery before following up.",
        );
      } else setNotice((preview ? "Simulation · " : "") + message);
      if (!preview && link) {
        if (outgoing) outgoing.location.replace(link);
        else window.location.assign(link);
      }
    } catch (e) {
      outgoing?.close();
      setError(
        (e instanceof Error ? e.message : "Action unconfirmed.") +
          " Check the latest records before retrying.",
      );
    } finally {
      setModal("");
      setSelected([]);
      setReview([]);
      await reload();
      locked.current = false;
      setBusy(false);
    }
  }
  function go() {
    if (!b || busy || loading) return;
    if (channel === "email") {
      setIndex(0);
      setReview(targets);
      setModal("review");
      return;
    }
    const link = externalLink(b, channel, formatDraft(draft, b).body);
    if (link)
      void act(
        { type: "open", id: b.id, channel, phone: b.phone, topic: draft.topic },
        channel === "call"
          ? "Dialler requested. The call is not recorded as completed."
          : "WhatsApp draft requested. Send it in WhatsApp.",
        link,
      );
  }
  const hide = () => {
    if (!busy) setModal("");
  };
  const invalid =
    channel === "email"
      ? !draft.subject.trim() || !targets.length || targets.some((r) => !ready(r, "email"))
      : !b || !ready(b, channel);
  const reviewing = review[index];
  const validOffer = !draft.offer || !expired;
  const waiting = busy || loading;
  return (
    <div className="mk-wrap">
      <div className="mk-line mk-top">
        <div>
          <div className="mk-crumb">
            {preview ? (
              <span className="mk-demo">Preview · sample data only</span>
            ) : (
              <a href="/admin">
                <ArrowLeft /> Admin workspace
              </a>
            )}
          </div>
          <h1>Marketing</h1>
          <p>With email shows every address on file. Email ready shows who can receive a first email.</p>
        </div>
        <div className="mk-tools">
          <span className="mk-small">
            {preview ? "No messages or calls will go out" : enabled ? "Resend enabled" : "Resend paused"}
          </span>
          <button
            className="mk-icon"
            aria-label="Refresh contacts"
            disabled={waiting}
            onClick={() => {
              setError("");
              setSelected([]);
              void reload();
            }}
          >
            <RefreshCw />
          </button>
        </div>
      </div>
      <nav aria-label="Marketing filters" className="mk-groups">
        {groups.map(([id, name, count]) => (
          <button key={id} aria-pressed={filter === id} onClick={() => browse(id, query)}>
            {name}
            <strong>{loading ? "…" : count}</strong>
          </button>
        ))}
      </nav>
      {error && (
        <p role="alert" className="mk-warning">
          {error}
        </p>
      )}
      {notice && (
        <div className="mk-info" role="status">
          {notice}
          {results.length > 0 && (
            <details>
              <summary>Results by business</summary>
              {results.map((t, i) => (
                <div key={i}>{t}</div>
              ))}
            </details>
          )}
        </div>
      )}
      <div className="mk-grid">
        <aside className="mk-card mk-picker">
          <div className="mk-pad">
            <div className="mk-line">
              <h2>Plumber directory</h2>
              <span className="mk-small" role="status">
                {visible.length} results
              </span>
            </div>
            <div className="mk-search">
              <Search />
              <input
                aria-label="Search businesses"
                type="search"
                placeholder="Business, area, phone or email"
                value={query}
                onChange={(e) => browse(filter, e.target.value)}
              />
            </div>
            <div className="mk-search">
              <SlidersHorizontal />
              <select
                aria-label="Filter businesses"
                value={filter}
                onChange={(e) => browse(e.target.value, query)}
              >
                <option value="all">All businesses · email first</option>
                <option value="withEmail">With email address</option>
                <option value="mobile">Mobile number</option>
                <option value="telephone">Telephone · landline or business line</option>
                <option value="email">Ready for first email</option>
                <option value="due">Due after 48 hours</option>
                <option value="wa">WhatsApp permitted</option>
                <option value="phone">Calls permitted</option>
                <option value="reviews">Under 30 synced Google reviews</option>
                <option value="missing">Missing email</option>
                <option value="blocked">Opted out</option>
              </select>
            </div>
            {channel === "email" && !selected.length && (
              <button
                type="button"
                disabled={waiting || !batch.length}
                onClick={() => {
                  setActive(batch[0].id);
                  setSelected(batch.map((item) => item.id));
                  setNotice(
                    "Selected " +
                      batch.length +
                      " eligible businesses from these results. Review the recipients before sending.",
                  );
                  setError("");
                  setResults([]);
                  setDraft(template(draft.topic, "email"));
                }}
              >
                Select up to 10 eligible
              </button>
            )}
            <div className="mk-line mk-small">
              {selected.length ? (
                <>
                  <b>{selected.length} selected for email</b>
                  <button className="text" onClick={() => setSelected([])}>
                    Clear
                  </button>
                </>
              ) : (
                <span>Tick up to 10 for a personalised email batch.</span>
              )}
            </div>
          </div>
          <div ref={listRef} className="mk-list">
            {visible.slice(0, limit).map((r) => (
              <div key={r.id} className={"mk-item " + (b?.id === r.id ? "current" : "")}>
                <input
                  type="checkbox"
                  aria-label={"Select " + r.name + " for email"}
                  disabled={
                    waiting ||
                    !ready(r, "email") ||
                    (!selected.includes(r.id) &&
                      (selected.length >= 10 ||
                        targets.some((t) => selected.includes(t.id) && t.email === r.email)))
                  }
                  checked={selected.includes(r.id)}
                  onChange={() => toggle(r)}
                />
                <button
                  type="button"
                  aria-current={b?.id === r.id}
                  disabled={waiting}
                  onClick={() => changeBusiness(r)}
                >
                  <strong>{r.name}</strong>
                  {directoryEmail(r) && (
                    <span style={{ color: "var(--blue)", fontWeight: 600 }}>{directoryEmail(r)}</span>
                  )}
                  <span>
                    {r.area} · {phone(r)}
                  </span>
                  <Badge b={r} />
                </button>
              </div>
            ))}
            {!visible.length && (
              <div className="mk-pad">
                <p>{loading ? "Loading directory…" : "No matching businesses."}</p>
                {!loading && (query || filter !== "all") && (
                  <button className="text" onClick={() => browse("all", "")}>
                    Show all businesses
                  </button>
                )}
              </div>
            )}
            {visible.length > limit && (
              <button className="mk-more" onClick={() => setLimit(limit + 30)}>
                Show more <ChevronDown />
              </button>
            )}
          </div>
        </aside>
        <section ref={editor} className="mk-card mk-edit">
          {b ? (
            <>
              <div className="mk-line">
                <h2>{b.name}</h2>
                <Badge b={b} />
              </div>
              <div className="mk-data">
                <span>
                  <MapPin />
                  {b.area || "Area unknown"}
                </span>
                <span>
                  <Phone />
                  {phone(b)}
                </span>
                <span>
                  <Mail />
                  {directoryEmail(b) || "Email not on file"}
                </span>
              </div>
              <div className="mk-line mk-detail">
                <span className="mk-small">
                  {b.synced && b.reviews !== null
                    ? b.reviews + " Google reviews · synced " + date(b.synced)
                    : "Google reviews unverified"}
                  {b.last_at ? " · " + label(b) + " · " + date(b.last_at) : ""}
                </span>
                {b.slug && !preview && (
                  <a href={"/plumber/" + encodeURIComponent(b.slug)} target="_blank" rel="noreferrer">
                    <Globe2 /> Profile
                  </a>
                )}
              </div>
              {!b.blocked && (
                <div className="mk-line mk-links">
                  <button className="text" onClick={() => setModal("preferences")} disabled={waiting}>
                    <ShieldCheck />
                    Contact &amp; permissions
                  </button>
                  <button className="text mk-red" disabled={waiting} onClick={() => setModal("block")}>
                    Record opt-out
                  </button>
                </div>
              )}
              {b.blocked ? (
                <p className="mk-warning">
                  Marketing stopped. This business or its contact details have opted out.
                </p>
              ) : (
                <>
                  {b.email_state === "accepted" && (
                    <div className="mk-follow">
                      <Clock3 />
                      <span>
                        {b.last_state === "closed"
                          ? "Follow-up closed"
                          : due(b, clock)
                            ? "Check for replies before following up."
                            : "Follow-up due " +
                              date(new Date(Date.parse(b.email_at!) + 48 * 3600000).toISOString())}
                      </span>
                      {b.last_state !== "closed" && (
                        <button
                          className="text"
                          disabled={waiting}
                          onClick={() => void act({ type: "close", id: b.id }, "Follow-up closed.")}
                        >
                          Mark done
                        </button>
                      )}
                    </div>
                  )}
                  <div className="mk-tabs">
                    {(
                      [
                        ["email", Mail],
                        ["whatsapp", MessageCircle],
                        ["call", Phone],
                      ] as const
                    ).map(([id, Icon]) => (
                      <button
                        key={id}
                        aria-pressed={channel === id}
                        disabled={waiting}
                        onClick={() => pickChannel(id)}
                      >
                        <Icon />
                        {channels[id]}
                      </button>
                    ))}
                  </div>
                  <label>
                    Message template
                    <select
                      value={draft.topic}
                      onChange={(e) =>
                        setDraft({
                          ...template(e.target.value as Topic, channel, b.email_state === "accepted"),
                          offer: draft.offer,
                        })
                      }
                    >
                      {(Object.keys(topics) as Topic[]).map((k) => (
                        <option key={k} value={k}>
                          {channel === "email" && k === "audit" ? "January campaign" : topics[k]}
                        </option>
                      ))}
                    </select>
                  </label>
                  {channel === "email" && (
                    <label>
                      Subject
                      <input
                        maxLength={160}
                        value={draft.subject}
                        onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                      />
                    </label>
                  )}
                  <label>
                    {channel === "call" ? "Call guide" : "Message"}
                    <textarea
                      rows={channel === "email" ? 14 : 6}
                      maxLength={2400}
                      value={draft.message}
                      onChange={(e) => setDraft({ ...draft, message: e.target.value })}
                    />
                  </label>
                  <div className="mk-line mk-sub">
                    <small>
                      Use {"{business}"} and {"{area}"} to personalise.
                    </small>
                    <button
                      className="text"
                      onClick={() => setDraft(template(draft.topic, channel, b.email_state === "accepted"))}
                    >
                      Reset template
                    </button>
                  </div>
                  {channel !== "email" && !expired && (
                    <label className="mk-check">
                      <input
                        type="checkbox"
                        checked={draft.offer}
                        onChange={(e) => setDraft({ ...draft, offer: e.target.checked })}
                      />
                      Include R2,490 New Year Special · check availability first
                    </label>
                  )}
                  {channel !== "email" && draft.offer && (
                    <p className="mk-small">{expired ? "Offer expired. Reset the template." : offerCopy}</p>
                  )}
                  {channel !== "email" && (
                    <div className="mk-example">
                      <b>{channel === "whatsapp" ? "WhatsApp preview" : "Personalised call guide"}</b>
                      <p>
                        {formatDraft(draft, b).body}
                        {channel === "whatsapp" ? "\n\nReply STOP to opt out." : ""}
                      </p>
                    </div>
                  )}
                  {invalid && (
                    <p className="mk-warning">
                      {channel === "email" && b.email_state
                        ? "An introductory email is already on record. Review its status before follow-up."
                        : !possible(b, channel)
                          ? channel === "whatsapp"
                            ? "This listing has no valid mobile number. Use Call for landlines."
                            : channel === "email"
                              ? "Add a verified business email under Contact & permissions."
                              : "No valid phone number on this listing."
                          : "Record this plumber’s permission for " +
                            channels[channel] +
                            " in Contact & permissions first."}
                    </p>
                  )}
                  <div className="mk-line mk-actions">
                    <small>
                      {channel === "email"
                        ? selected.length
                          ? selected.length + " individual emails"
                          : "Personalised for " + b.name
                        : channel === "call"
                          ? "Opens the phone dialler"
                          : "Final send happens in WhatsApp"}
                    </small>
                    <button
                      className={"primary " + (channel === "whatsapp" ? "wa" : "")}
                      disabled={waiting || invalid || !validOffer || !draft.message.trim()}
                      onClick={go}
                    >
                      {channel === "email" ? (
                        <>
                          Review {targets.length > 1 ? targets.length + " emails" : "email"}
                          <ArrowRight />
                        </>
                      ) : channel === "whatsapp" ? (
                        <>
                          <MessageCircle />
                          Open WhatsApp
                        </>
                      ) : (
                        <>
                          <Phone />
                          Call {phone(b)}
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="mk-blank">
              <Mail />
              <h2>{loading ? "Loading contacts…" : "Select a business"}</h2>
              <p>Choose a plumber from the directory to see contact details and templates.</p>
            </div>
          )}
        </section>
      </div>
      {modal === "preferences" && b && (
        <Dialog title="Contact & permissions" close={hide}>
          <Permissions
            key={b.id}
            b={b}
            onSave={(payload) => void act(payload, "Contact preferences saved.")}
            busy={busy}
          />
        </Dialog>
      )}
      {modal === "block" && b && (
        <Dialog title="Stop marketing?" close={hide}>
          <p className="mk-help">
            Stop all marketing for {b.name} and listings sharing this phone or email. This cannot be reversed
            here. Job alerts are unaffected.
          </p>
          <button
            disabled={busy}
            className="primary mk-danger"
            onClick={() => void act({ type: "block", id: b.id }, "Opt-out recorded.")}
          >
            Confirm opt-out
          </button>
        </Dialog>
      )}
      {modal === "review" && reviewing && (
        <Dialog title={review.length > 1 ? "Review email batch" : "Review email"} close={hide}>
          <label>
            Recipients · {review.length}
            <select value={index} onChange={(e) => setIndex(Number(e.target.value))}>
              {review.map((r, i) => (
                <option key={r.id} value={i}>
                  {r.name} · {r.email}
                </option>
              ))}
            </select>
          </label>
          <p className="mk-help">
            <strong>{formatDraft(draft, reviewing).subject}</strong>
          </p>
          <iframe
            sandbox=""
            title="Email preview"
            srcDoc={letter(formatDraft(draft, reviewing).body, "#").html}
          />
          <p className="mk-small">1 attachment · {pdfName}</p>
          {expired && <p className="mk-warning">January campaign closed.</p>}
          <p className="mk-small">
            {enabled
              ? preview
                ? "This preview simulates sending. No recipients will be contacted."
                : "Each recipient gets a separate email. Keep this window open until the results appear."
              : "Sending is disabled. Configure Resend and enable marketing on the server."}
          </p>
          <div className="mk-line">
            <button disabled={busy} onClick={hide}>
              Back to edit
            </button>
            <button
              className="primary"
              disabled={!enabled || busy || expired || !validOffer}
              onClick={() =>
                void act(
                  {
                    type: "send",
                    confirmed: true,
                    draft,
                    targets: review.map(({ id, email, revision, name, area }) => ({
                      id,
                      email,
                      revision,
                      name,
                      area,
                    })),
                  },
                  "",
                )
              }
            >
              <Send />
              {busy
                ? "Sending…"
                : (preview ? "Simulate" : "Send") +
                  " " +
                  review.length +
                  " email" +
                  (review.length > 1 ? "s" : "")}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
