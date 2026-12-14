"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { Check, ChevronDown, ChevronRight, Copy, X } from "lucide-react";
import { A8Icon, A8Logo } from "@/components/amadeus/a8-icons";
import { amadeusConsole as data, type ConsoleSymbol } from "@/data/amadeus-console";
import { useLiteMode } from "@/lib/use-lite-mode";
import { cn } from "@/lib/utils";

// Drawn at its real size from MIN_WIDTH up: shrinking it leaves too few pixels per letter on a
// standard-density screen. Below that, `zoom` (unlike a transform) lays the text out again at its final size.
const MIN_WIDTH = 1200;
// Title, intro, console and caption fit together in the first screen of a desktop window.
const HEIGHT = "clamp(480px, calc(100svh - 292px), 760px)";
const SCALED_HEIGHT = 640;
const MOBILE_MIN_SCALE = 0.62;
const ALARM_ROWS = 6;
const ALARM_CARD = { height: 91, gap: 7 };
const ACCESS_CARD = { height: 84, gap: 8 };
const ALARM_EVERY = 7;
const ACCESS_EVERY = 4;

type Status = "active" | "acknowledged" | "closed";
type AlarmEntry = { key: number; alarm: number; status: Status; time: string };
type AccessEntry = { key: number; person: number; reader: string; time: string; denied: boolean };

const toSeconds = (time: string) => {
  const [h, m, s] = time.split(":").map(Number);
  return h * 3600 + m * 60 + s;
};
const toTime = (seconds: number) =>
  [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
const START = toSeconds(data.startTime);

const initialAlarms: AlarmEntry[] = [
  { key: 0, alarm: 0, status: "active", time: data.startTime },
  { key: 1, alarm: 1, status: "active", time: "09:38:47" },
  { key: 2, alarm: 2, status: "acknowledged", time: "09:31:05" },
  { key: 3, alarm: 6, status: "closed", time: "09:12:58" },
  { key: 4, alarm: 3, status: "closed", time: "08:54:21" },
];

const initialAccess: AccessEntry[] = [
  { key: 0, person: 0, reader: data.readers[0], time: "09:40:52", denied: false },
  { key: 1, person: 1, reader: data.readers[1], time: "09:39:30", denied: false },
  { key: 2, person: 2, reader: data.denied, time: "09:37:14", denied: true },
  { key: 3, person: 3, reader: data.readers[2], time: "09:35:02", denied: false },
  { key: 4, person: 4, reader: data.readers[0], time: "09:33:48", denied: false },
  { key: 5, person: 5, reader: data.readers[3], time: "09:30:11", denied: false },
];

function nextAlarms(list: AlarmEntry[], seq: number, time: string): AlarmEntry[] {
  const updated = [...list];
  const lastAck = updated.findLastIndex((entry) => entry.status === "acknowledged");
  if (lastAck >= 0) updated[lastAck] = { ...updated[lastAck], status: "closed" };
  const lastActive = updated.findLastIndex((entry) => entry.status === "active");
  if (lastActive >= 0) updated[lastActive] = { ...updated[lastActive], status: "acknowledged" };
  const busy = new Set(updated.filter((entry) => entry.status !== "closed").map((entry) => data.alarms[entry.alarm].symbol));
  let alarm = seq % data.alarms.length;
  for (let i = 0; i < data.alarms.length && busy.has(data.alarms[alarm].symbol); i++) alarm = (alarm + 1) % data.alarms.length;
  return [{ key: 100 + seq, alarm, status: "active" as const, time }, ...updated].slice(0, ALARM_ROWS);
}

function nextAccess(list: AccessEntry[], seq: number, time: string): AccessEntry[] {
  const denied = seq % 5 === 4;
  const entry = {
    key: 100 + seq,
    person: (seq + 1) % data.people.length,
    reader: denied ? data.denied : data.readers[seq % data.readers.length],
    time,
    denied,
  };
  return [entry, ...list].slice(0, 6);
}

function useScale(ref: React.RefObject<HTMLDivElement | null>) {
  const [scale, setScale] = useState<number | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const fit = entry.contentRect.width / MIN_WIDTH;
      setScale(Math.min(1, Math.max(fit, entry.contentRect.width < 640 ? MOBILE_MIN_SCALE : fit)));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return scale;
}

// Only whole cards: a list never ends on a card cut by the bottom edge.
function useVisibleRows({ height, gap }: { height: number; gap: number }) {
  const ref = useRef<HTMLUListElement>(null);
  const [rows, setRows] = useState(4);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setRows(Math.max(1, Math.floor((entry.contentRect.height + gap) / (height + gap)))));
    observer.observe(node);
    return () => observer.disconnect();
  }, [height, gap]);
  return [ref, rows] as const;
}

export function AmadeusConsole({ className }: { className?: string }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scale = useScale(frameRef);
  const inView = useInView(frameRef, { amount: 0.3 });
  const lite = useLiteMode();
  const [elapsed, setElapsed] = useState(0);
  const [alarms, setAlarms] = useState(initialAlarms);
  const [access, setAccess] = useState(initialAccess);

  const live = inView && !lite;
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [live]);

  const now = toTime(START + elapsed);
  useEffect(() => {
    if (elapsed === 0) return;
    if (elapsed % ALARM_EVERY === 0) setAlarms((list) => nextAlarms(list, elapsed / ALARM_EVERY + 2, toTime(START + elapsed)));
    if (elapsed % ACCESS_EVERY === 0) setAccess((list) => nextAccess(list, elapsed / ACCESS_EVERY, toTime(START + elapsed)));
  }, [elapsed]);

  // On a phone the canvas keeps a readable minimum size and scrolls sideways, starting on the plan.
  useEffect(() => {
    const node = scrollRef.current;
    if (!node || !scale) return;
    node.scrollLeft = Math.max(0, (node.scrollWidth - node.clientWidth) * 0.34);
  }, [scale]);

  const symbolState = (symbol: ConsoleSymbol) => {
    const entries = alarms.filter((entry) => data.alarms[entry.alarm].symbol === symbol.id);
    if (entries.some((entry) => entry.status === "active")) return "alarm";
    if (entries.some((entry) => entry.status === "acknowledged")) return "ack";
    return symbol.open ? "open" : "idle";
  };
  const activeCount = alarms.filter((entry) => entry.status === "active").length;
  const ackCount = alarms.filter((entry) => entry.status === "acknowledged").length;

  return (
    <figure className={className}>
      <div ref={frameRef} className="w-full">
        <div
          aria-label={data.section.caption}
          className="overflow-x-auto overflow-y-hidden rounded-xl border border-hairline bg-a8-workspace shadow-overlay [scrollbar-width:thin] sm:overflow-hidden"
          ref={scrollRef}
          role="img"
        >
          <div
            aria-hidden
            className={cn(
              "@container flex select-none flex-col text-white transition-opacity duration-300 [font-family:'Segoe_UI',var(--font-sans),sans-serif]",
              scale ? "opacity-100" : "opacity-0",
            )}
            style={{ width: scale && scale < 1 ? MIN_WIDTH : "100%", height: scale && scale < 1 ? SCALED_HEIGHT : HEIGHT, zoom: scale ?? 1 }}
          >
            <TitleBar />
            <Header activeCount={activeCount} ackCount={ackCount} />
            <Modules />
            <div className="relative flex-1 bg-[radial-gradient(ellipse_at_70%_0%,rgb(var(--a8-blue-light))_0%,rgb(var(--a8-blue))_38%,rgb(var(--a8-workspace))_80%)] px-3 pb-2.5 pt-2">
              <Tabs />
              <div className="absolute inset-x-3 bottom-2.5 top-[42px] flex flex-col border border-a8-line/30 bg-a8-frame">
                <Breadcrumb />
                <div className="grid min-h-0 flex-1 grid-cols-[208px_minmax(0,1fr)_238px] @min-[1400px]:grid-cols-[190px_208px_minmax(0,1fr)_238px]">
                  <Tree />
                  <AlarmColumn alarms={alarms} />
                  <PlanZone now={now} symbolState={symbolState} />
                  <AccessColumn access={access} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="data-label mt-3">{data.section.caption}</figcaption>
    </figure>
  );
}

function Pin({ n, className }: { n: number; className?: string }) {
  return (
    <span
      className={cn(
        "flex h-7 w-7 flex-none items-center justify-center rounded-full border-2 border-white bg-primary-strong text-[14px] font-bold shadow-overlay",
        className,
      )}
    >
      {n}
    </span>
  );
}

function TitleBar() {
  return (
    <div className="flex h-6 items-center gap-1.5 bg-white pl-2 [@media(max-height:840px)]:hidden text-[12px] text-foreground-strong">
      <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-a8-blue">
        <A8Logo className="h-2.5 w-2.5 text-white" />
      </span>
      {data.window.title}
      <span className="ml-auto flex h-full text-[12px] text-muted-strong">
        {["—", "❐", "✕"].map((glyph) => (
          <span className="flex w-10 items-center justify-center" key={glyph}>
            {glyph}
          </span>
        ))}
      </span>
    </div>
  );
}

function Header({ activeCount, ackCount }: { activeCount: number; ackCount: number }) {
  const t = data.toolbar;
  return (
    <div className="relative flex h-[50px] items-center border-b-2 border-white bg-[linear-gradient(90deg,rgb(var(--a8-blue-deep))_0%,rgb(var(--a8-blue))_45%,rgb(var(--a8-blue-light))_75%,rgb(var(--a8-blue))_100%)] pl-2.5">
      <A8Logo className="h-[38px] w-[42px] text-white" />
      <span className="ml-4 text-[22px]">{data.window.module}</span>
      <div className="ml-auto flex h-full items-center pr-3 text-[13px] [&>*+*]:border-l [&>*+*]:border-white/50 [&>*]:flex [&>*]:items-center [&>*]:gap-1.5 [&>*]:px-2.5 whitespace-nowrap">
        <span className="text-white/60">
          <A8Icon className="h-4 w-4" name="Hardware" />
        </span>
        <span className="text-white/60">{t.tasks}</span>
        <span>
          <A8Icon className="h-4 w-4" name="Refresh" />
        </span>
        <span>
          <A8Icon className="h-4 w-4" name="Pending" />
          <b className="text-[16px] font-normal">{activeCount + ackCount}</b>
          {t.pending}
        </span>
        <span>
          <A8Icon className="h-4 w-4 text-a8-red" name="Alarms" />
          <b className="text-[16px] font-normal">{activeCount}</b>
          {t.acknowledgement(ackCount)}
        </span>
        <span>
          <A8Icon className="h-4 w-4" name="CloseAll" />
          {t.closeAll}
        </span>
        <span>
          <A8Icon className="h-4 w-4" name="ArrangeAll" />
          {t.arrangeAll}
        </span>
        <span>{t.help}</span>
        <span>
          {t.user} <ChevronDown className="h-3.5 w-3.5" />
        </span>
        <span>
          <A8Icon className="h-4 w-4" name="Logout" />
          {t.logout}
        </span>
      </div>
    </div>
  );
}

function Modules() {
  return (
    <div className="flex h-7 justify-center gap-1.5 bg-a8-blue pt-0.5">
      {data.modules.map((module) => (
        <span
          className={cn(
            "flex h-6 items-center border border-t-0 px-2.5 text-[13px]",
            module === data.activeModule ? "border-2 border-t-0 border-a8-orange" : "border-white/70",
          )}
          key={module}
        >
          {module}
        </span>
      ))}
    </div>
  );
}

function Tabs() {
  return (
    <div className="flex h-[26px] gap-2 pl-2">
      {data.tabs.map((tab, index) => {
        const active = index === data.tabs.length - 1;
        return (
          <span
            className={cn(
              "flex items-center gap-3 border border-b-0 pl-3 pr-2 text-[13px]",
              active ? "border-2 border-b-0 border-a8-orange bg-a8-frame/60" : "border-white/70 bg-a8-frame/35",
            )}
            key={tab}
          >
            {tab}
            <span className="flex gap-1 text-white/80">
              <Copy className="h-3 w-3" />
              <X className="h-3 w-3" />
            </span>
          </span>
        );
      })}
    </div>
  );
}

function Breadcrumb() {
  return (
    <div className="flex h-8 flex-none items-center gap-4 border-b [@media(max-height:840px)]:hidden border-a8-line/25 bg-a8-bar pl-4 text-[13px]">
      {data.breadcrumb.map((crumb, index) => (
        <span className="flex items-center gap-4" key={crumb}>
          {index > 0 && <ChevronRight className="h-3.5 w-3.5" />}
          {crumb}
        </span>
      ))}
      <span className="h-3.5 border-l border-white" />
      {data.refreshTree}
      <span className="h-3.5 border-l border-white" />
      <span className="text-white/60">{data.sortAlarms}</span>
    </div>
  );
}

function SearchPill({ label, className }: { label: string; className?: string }) {
  return (
    <span className={cn("flex h-6 items-center gap-1.5 rounded-full bg-white px-2.5 text-[13px] text-muted-strong", className)}>
      <A8Icon className="h-3 w-3 flex-none" name="Search" />
      <span className="truncate">{label}</span>
    </span>
  );
}

function Tree() {
  return (
    <div className="hidden border-r border-a8-line/20 bg-a8-tree @min-[1400px]:block px-2 py-3 text-[13px]">
      <SearchPill className="mb-3" label={data.search} />
      {data.tree.map((node) => (
        <div
          className={cn("flex h-[26px] items-center gap-1.5 whitespace-nowrap", node.selected && "text-a8-orange")}
          key={node.label}
          style={{ paddingLeft: node.depth * 10 }}
        >
          <span className="-mr-0.5 flex-none text-white/80">
            {node.open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </span>
          {node.folder ? (
            <A8Icon className="h-3 w-3.5 flex-none" name="Folder" />
          ) : (
            <span className={cn("h-3 w-3 flex-none rounded-full border-[3px]", node.selected ? "border-a8-orange" : "border-white")} />
          )}
          {node.label}
        </div>
      ))}
    </div>
  );
}

const statusStyle: Record<Status, string> = {
  active: "bg-a8-red",
  acknowledged: "bg-a8-orange",
  closed: "bg-a8-green",
};

function ColumnTitle({ children, pin }: { children: React.ReactNode; pin: number }) {
  return (
    <div className="flex h-9 flex-none items-center justify-between bg-a8-panel-deep px-2.5 text-[13.5px]">
      {children}
      <Pin n={pin} />
    </div>
  );
}

function AlarmColumn({ alarms }: { alarms: AlarmEntry[] }) {
  const [listRef, rows] = useVisibleRows(ALARM_CARD);
  return (
    <div className="flex min-h-0 flex-col overflow-hidden border-r border-a8-line/20 bg-a8-panel">
      <ColumnTitle pin={1}>{data.alarmsTitle}</ColumnTitle>
      <ul className="mx-2 mt-1.5 flex min-h-0 flex-1 flex-col gap-[7px]" ref={listRef}>
        <AnimatePresence initial={false} mode="popLayout">
          {alarms.slice(0, rows).map((entry) => {
            const alarm = data.alarms[entry.alarm];
            return (
              <motion.li
                animate={{ opacity: 1, y: 0 }}
                className="overflow-hidden rounded-sm border border-a8-line/35 bg-a8-card"
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                initial={{ opacity: 0, y: -14 }}
                key={entry.key}
                layout
                transition={{ duration: 0.4, ease: "easeOut" }}
              >
                <div
                  className={cn(
                    "mx-1.5 mt-[5px] flex h-6 items-center justify-center rounded-[2px] text-[13px] font-semibold transition-colors duration-500",
                    statusStyle[entry.status],
                  )}
                >
                  {data.status[entry.status]}
                </div>
                <div className="px-2 pb-[5px] pt-1 text-[13px] leading-[17px]">
                  <div className="truncate">{alarm.label}</div>
                  <div className="truncate">{alarm.place}</div>
                  <div className="flex justify-between text-white/85">
                    <span>{data.date}</span>
                    <span className="text-a8-cyan">{entry.time}</span>
                  </div>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}

function AccessColumn({ access }: { access: AccessEntry[] }) {
  const [listRef, rows] = useVisibleRows(ACCESS_CARD);
  return (
    <div className="flex min-h-0 flex-col overflow-hidden border-l border-a8-line/20 bg-a8-panel">
      <ColumnTitle pin={4}>{data.accessTitle}</ColumnTitle>
      <ul className="mx-2 mt-1.5 flex min-h-0 flex-1 flex-col gap-2" ref={listRef}>
        <AnimatePresence initial={false} mode="popLayout">
          {access.slice(0, rows).map((entry) => {
            const person = data.people[entry.person];
            return (
              <motion.li
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-2 rounded-sm border border-a8-line/35 bg-a8-card p-1.5"
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                initial={{ opacity: 0, y: -14 }}
                key={entry.key}
                layout
                transition={{ duration: 0.4, ease: "easeOut" }}
              >
                <img alt="" className="h-[70px] w-[60px] flex-none rounded-[2px] object-cover" src={person.photo} />
                <div className="min-w-0">
                  <div className={cn("truncate text-[14px] font-semibold leading-[18px]", entry.denied ? "text-a8-red brightness-150" : "text-a8-cyan")}>
                    {person.name}
                  </div>
                  <div className="text-[12.5px] leading-[17px] text-white/90">
                    <div className="truncate">{entry.reader}</div>
                    <div className="text-a8-cyan">
                      {data.date} {entry.time}
                    </div>
                    <div>{person.role}</div>
                  </div>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}

function PlanToolbar() {
  const p = data.plan;
  return (
    <div className="flex h-10 flex-none items-center gap-2.5 overflow-hidden whitespace-nowrap px-3 text-[13px] [&>.sep]:h-4 [&>.sep]:border-l [&>.sep]:border-white">
      {(["Back", "Home", "Forward", "AutoFit"] as const).map((name) => (
        <A8Icon className={cn("h-[18px] w-[18px] flex-none", name === "Forward" && "opacity-50")} key={name} name={name} />
      ))}
      <span className="sep" />
      <span className="flex items-center gap-1">
        {p.show} <ChevronDown className="h-3.5 w-3.5" />
      </span>
      <span className="sep" />
      <span className="flex h-4 w-4 flex-none items-center justify-center rounded-[2px] bg-white text-a8-blue">
        <Check className="h-3.5 w-3.5" strokeWidth={3} />
      </span>
      <span>{p.autoSelect}</span>
    </div>
  );
}

const tileStyle = {
  idle: "fill-a8-tile stroke-a8-tile-line",
  open: "fill-a8-tile-open stroke-a8-green/60",
  ack: "fill-a8-tile-ack stroke-a8-orange",
  alarm: "fill-a8-tile-alarm stroke-a8-red/70",
};
const glyphStyle = { idle: "text-a8-ink", open: "text-a8-ink", ack: "text-a8-ack-ink", alarm: "text-a8-red" };

function PlanSymbol({ symbol, state }: { symbol: ConsoleSymbol; state: keyof typeof tileStyle }) {
  const size = 36;
  return (
    <g transform={`translate(${symbol.x - 3} ${symbol.y - 3})`}>
      {state === "alarm" && (
        <>
          <circle className="fill-a8-red/45 [transform-box:fill-box] origin-center motion-safe:animate-a8-halo" cx={18} cy={18} r={38} />
          <path className="fill-none stroke-a8-red/70" d="M39 -1a9 9 0 0 1 8 8M39 -7a15 15 0 0 1 14 14" strokeLinecap="round" strokeWidth={2.2} />
        </>
      )}
      <rect className={cn("transition-colors duration-500", tileStyle[state])} height={size} rx={3} strokeWidth={1.2} width={size} />
      <A8Icon className={cn("transition-colors duration-500", glyphStyle[state])} height={27} name={symbol.icon} width={27} x={4.5} y={4.5} />
    </g>
  );
}

function FloorPlan({ symbolState }: { symbolState: (symbol: ConsoleSymbol) => keyof typeof tileStyle }) {
  return (
    <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid meet" viewBox="24 20 952 600">
      <defs>
        <pattern height="6" id="a8-hatch" patternTransform="rotate(45)" patternUnits="userSpaceOnUse" width="6">
          <line className="stroke-a8-label/50" strokeWidth="1.2" x1="0" x2="0" y1="0" y2="6" />
        </pattern>
        <linearGradient id="a8-cone" x1="0" x2="1" y1="0" y2="0">
          <stop className="[stop-color:rgb(var(--a8-cone))]" offset="0" stopOpacity=".32" />
          <stop className="[stop-color:rgb(var(--a8-cone))]" offset="1" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect className="fill-a8-floor" height="560" width="920" x="40" y="40" />
      <rect className="fill-a8-furniture/50" height="62" width="920" x="40" y="292" />
      <g className="fill-a8-furniture stroke-a8-furniture-line">
        <rect height="40" width="120" x="482" y="78" /><rect height="40" width="120" x="482" y="118" />
        <rect height="40" width="120" x="636" y="78" /><rect height="40" width="120" x="636" y="118" />
        <rect height="40" width="120" x="482" y="200" /><rect height="40" width="120" x="636" y="200" />
        <ellipse cx="350" cy="165" rx="72" ry="38" />
        <rect height="46" width="110" x="80" y="110" /><rect height="30" width="60" x="72" y="230" />
        <path d="M80 420 h120 a24 24 0 0 1 24 24 v40 h-30 v-34 h-114z" />
        <circle cx="820" cy="440" r="22" /><circle cx="900" cy="440" r="22" /><circle cx="820" cy="530" r="22" /><circle cx="900" cy="530" r="22" />
      </g>
      <g className="fill-a8-furniture-line">
        {[[512, 70], [572, 70], [666, 70], [726, 70], [512, 166], [572, 166], [666, 166], [726, 166], [512, 248], [572, 248], [666, 248], [726, 248],
          [300, 118], [350, 114], [400, 118], [300, 212], [350, 216], [400, 212], [262, 165], [438, 165], [135, 170], [110, 520], [140, 520], [170, 520]].map(([cx, cy]) => (
          <circle cx={cx} cy={cy} key={`${cx}-${cy}`} r="7" />
        ))}
      </g>
      <g className="fill-a8-wall">
        <rect height="150" width="22" x="822" y="70" /><rect height="150" width="22" x="862" y="70" /><rect height="150" width="22" x="902" y="70" />
      </g>
      <g className="fill-[url(#a8-hatch)] stroke-a8-label/50">
        <rect height="170" width="16" x="612" y="392" /><rect height="170" width="16" x="660" y="392" /><rect height="170" width="16" x="708" y="392" />
      </g>
      <path className="stroke-a8-label/60" shapeRendering="crispEdges" d="M420 380h80M420 392h80M420 404h80M420 416h80M420 428h80M420 440h80M420 452h80M420 464h80M420 476h80" strokeWidth="1.2" />
      <g className="fill-none stroke-a8-label/60" strokeWidth="1.5">
        <rect height="44" width="38" x="420" y="500" /><rect height="44" width="38" x="462" y="500" />
      </g>
      <path className="fill-none stroke-a8-wall" shapeRendering="crispEdges" d="M40 40H960V600H40Z" strokeWidth="7" />
      <path
        className="fill-none stroke-a8-wall"
        shapeRendering="crispEdges"
        d="M230 40V200M230 248V292M460 40V292M790 40V292M40 292H120M168 292H300M348 292H560M608 292H830M878 292H960M40 354H170M218 354H392M392 354V600M520 354V600M520 354H560M608 354H760M760 354V600M808 354H960M230 354V600"
        strokeWidth="4"
      />
      <path
        className="fill-none stroke-a8-label/70"
        d="M120 292a48 48 0 0 1 48-48M120 292V244M300 292a48 48 0 0 1 48-48M300 292V244M560 292a48 48 0 0 0 48-48M608 292V244M830 292a48 48 0 0 1 48-48M830 292V244M170 354a48 48 0 0 0 48 48M170 354V402M560 354a48 48 0 0 0 48 48M560 354V402M760 354a48 48 0 0 0 48 48M808 354V402"
        strokeWidth="1.3"
      />
      <g className="fill-a8-label font-semibold" fontSize="16.5" textAnchor="middle">
        {data.plan.rooms.map((room) => (
          <text key={room.label} x={room.x} y={room.y}>
            {room.label}
          </text>
        ))}
      </g>
      <g fill="url(#a8-cone)">
        <path d="M940 312 L700 270 L700 340 Z" /><path d="M62 330 L300 300 L300 372 Z" /><path d="M940 60 L812 140 L852 196 Z" />
      </g>
      {data.plan.symbols.map((symbol) => (
        <PlanSymbol key={symbol.id} state={symbolState(symbol)} symbol={symbol} />
      ))}
    </svg>
  );
}

function PlanZone({ now, symbolState }: { now: string; symbolState: (symbol: ConsoleSymbol) => keyof typeof tileStyle }) {
  return (
    <div className="flex min-w-0 flex-col bg-a8-frame">
      <PlanToolbar />
      <div className="mx-3 mb-3 flex min-h-0 flex-1 gap-3 bg-white p-2">
        <div className="relative min-w-0 flex-1">
          <FloorPlan symbolState={symbolState} />
          <Pin className="absolute left-1 top-1" n={2} />
        </div>
        <div className="relative flex w-[30%] flex-none flex-col gap-2">
          <Pin className="absolute -left-4 -top-1 z-10" n={3} />
          {data.cameras.map((camera) => (
            <div className={cn("flex min-h-0 flex-1 flex-col border-2 bg-black", camera.alert ? "border-a8-red" : "border-a8-wall")} key={camera.title}>
              <div className="flex h-6 flex-none items-center gap-1.5 bg-a8-wall px-1.5 text-[12.5px] font-semibold">
                <span className="bg-a8-blue px-1.5 text-[12px]">{camera.number}</span>
                <span className="truncate">{camera.title}</span>
                <span className="ml-auto flex items-center gap-1 before:h-2.5 before:w-[3px] before:bg-a8-red">{data.live}</span>
              </div>
              <div className="relative min-h-0 flex-1">
                <img alt="" className="absolute inset-0 h-full w-full object-cover" src={camera.src} />
                <span className="absolute bottom-1.5 left-2 text-[12.5px] font-semibold tabular-nums [text-shadow:0_1px_2px_#000]">
                  {data.date.replaceAll("/", "-")} {now}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
