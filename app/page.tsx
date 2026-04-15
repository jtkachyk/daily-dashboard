"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckSquare, Square, Droplets, Download, RotateCcw, Target, TrendingUp } from "lucide-react";

const STORAGE_KEY = "daily-dashboard-mobile-v2";
const todayKey = () => new Date().toISOString().split("T")[0];

type WeightEntry = { date: string; weight: number };

type DayData = {
  date: string;
  intentions: {
    work: string;
    training: string;
    personal: string;
  };
  top4: {
    work1: { text: string; done: boolean };
    work2: { text: string; done: boolean };
    personal1: { text: string; done: boolean };
    personal2: { text: string; done: boolean };
  };
  nonNegotiables: {
    morningRoutine: boolean;
    training: boolean;
    protein: boolean;
    water5x: boolean;
    eveningRoutine: boolean;
  };
  water: boolean[];
  supplements: {
    morning: boolean;
    evening: boolean;
  };
  extras: {
    read: boolean;
    french: boolean;
  };
  discipline: {
    pmoAvoided: boolean;
    sobriety: boolean;
  };
  progress: {
    coaching: boolean;
    career: boolean;
  };
  weight?: number | null;
};

type Store = {
  days: Record<string, DayData>;
  weights: WeightEntry[];
};

const blankDay = (date: string): DayData => ({
  date,
  intentions: { work: "", training: "", personal: "" },
  top4: {
    work1: { text: "", done: false },
    work2: { text: "", done: false },
    personal1: { text: "", done: false },
    personal2: { text: "", done: false },
  },
  nonNegotiables: {
    morningRoutine: false,
    training: false,
    protein: false,
    water5x: false,
    eveningRoutine: false,
  },
  water: [false, false, false, false, false],
  supplements: { morning: false, evening: false },
  extras: { read: false, french: false },
  discipline: { pmoAvoided: false, sobriety: false },
  progress: { coaching: false, career: false },
  weight: null,
});

function loadStore(): Store {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { days: {}, weights: [] };
  } catch {
    return { days: {}, weights: [] };
  }
}

function buildSummary(day: DayData) {
  const top4 = [
    ["Work 1", day.top4.work1],
    ["Work 2", day.top4.work2],
    ["Personal 1", day.top4.personal1],
    ["Personal 2", day.top4.personal2],
  ]
.map(([label, item]) => `- ${label}: ${item.done ? "[x]" : "[ ]"} ${item.text || "(blank)"}`)
.join("\n");

  const waterCount = day.water.filter(Boolean).length;

  return `DAY: ${day.date}

INTENTIONS
- Work: ${day.intentions.work || "—"}
- Training: ${day.intentions.training || "—"}
- Personal: ${day.intentions.personal || "—"}

TOP 4
${top4}

NON-NEGOTIABLES
- Morning routine: ${day.nonNegotiables.morningRoutine ? "Yes" : "No"}
- Training: ${day.nonNegotiables.training ? "Yes" : "No"}
- Protein: ${day.nonNegotiables.protein ? "Yes" : "No"}
- Water 5x: ${day.nonNegotiables.water5x ? "Yes" : "No"}
- Evening routine: ${day.nonNegotiables.eveningRoutine ? "Yes" : "No"}

WATER
- Bottles: ${waterCount}/5

SUPPLEMENTS
- Morning sups: ${day.supplements.morning ? "Yes" : "No"}
- Evening sups: ${day.supplements.evening ? "Yes" : "No"}

EXTRAS
- Read: ${day.extras.read ? "Yes" : "No"}
- French: ${day.extras.french ? "Yes" : "No"}

DISCIPLINE
- PMO avoided: ${day.discipline.pmoAvoided ? "Yes" : "No"}
- Sobriety: ${day.discipline.sobriety ? "Yes" : "No"}

PROGRESS
- Coaching work: ${day.progress.coaching ? "Yes" : "No"}
- PM / Career work: ${day.progress.career ? "Yes" : "No"}

WEIGHT
- ${day.weight ?? "—"}`;
}

function calculateTrend(weights: WeightEntry[]) {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const last7 = sorted.slice(-7);
  if (last7.length === 0) return { latest: null as number | null, avg7: null as number | null, change: null as number | null };
  const latest = last7[last7.length - 1].weight;
  const avg7 = Number((last7.reduce((s, x) => s + x.weight, 0) / last7.length).toFixed(1));
  const change = last7.length >= 2 ? Number((latest - last7[0].weight).toFixed(1)) : 0;
  return { latest, avg7, change };
}

export default function Page() {
  const today = todayKey();
  const [store, setStore] = useState<Store>({ days: {}, weights: [] });
  const [selectedDate, setSelectedDate] = useState(today);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const loaded = loadStore();
    if (!loaded.days[today]) loaded.days[today] = blankDay(today);
    setStore(loaded);
  }, [today]);

  useEffect(() => {
    if (Object.keys(store.days).length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    }
  }, [store]);

  const day = store.days[selectedDate] || blankDay(selectedDate);
  const weightTrend = useMemo(() => calculateTrend(store.weights), [store.weights]);
  const summary = useMemo(() => buildSummary(day), [day]);

  const patchDay = (updater: (current: DayData) => DayData) => {
    setStore((prev) => {
      const current = prev.days[selectedDate] || blankDay(selectedDate);
      return { ...prev, days: { ...prev.days, [selectedDate]: updater(current) } };
    });
  };

  const setNested = (path: string, value: boolean | string | number | null) => {
    patchDay((current) => {
      const next = structuredClone(current);
      const keys = path.split(".");
      let obj: any = next;
      for (let i = 0; i < keys.length - 1; i++) obj = obj[keys[i]];
      obj[keys[keys.length - 1]] = value;
      if (path === "water") next.nonNegotiables.water5x = next.water.every(Boolean);
      return next;
    });
  };

  const toggleBool = (path: string) => {
    patchDay((current) => {
      const next = structuredClone(current);
      const keys = path.split(".");
      let obj: any = next;
      for (let i = 0; i < keys.length - 1; i++) obj = obj[keys[i]];
      obj[keys[keys.length - 1]] = !obj[keys[keys.length - 1]];
      return next;
    });
  };

  const toggleWater = (index: number) => {
    patchDay((current) => {
      const next = structuredClone(current);
      next.water[index] = !next.water[index];
      next.nonNegotiables.water5x = next.water.every(Boolean);
      return next;
    });
  };

  const setWeight = (value: string) => {
    const parsed = Number(value);
    patchDay((current) => ({ ...current, weight: Number.isFinite(parsed) ? parsed : null }));
    if (!Number.isFinite(parsed)) return;
    setStore((prev) => {
      const filtered = prev.weights.filter((w) => w.date !== selectedDate);
      return {
        ...prev,
        days: { ...prev.days, [selectedDate]: { ...(prev.days[selectedDate] || blankDay(selectedDate)), weight: parsed } },
        weights: [...filtered, { date: selectedDate, weight: parsed }],
      };
    });
  };

  const copySummary = async () => {
    await navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const resetDay = () => {
    setStore((prev) => ({ ...prev, days: { ...prev.days, [selectedDate]: blankDay(selectedDate) } }));
  };

  const topDone = Object.values(day.top4).filter((x) => x.done).length;

  return (
    <div className="min-h-screen bg-slate-50 p-4 text-slate-900">
      <div className="mx-auto max-w-md space-y-4 pb-8">
        <div className="rounded-3xl bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm text-slate-500">Daily Dashboard</div>
              <h1 className="text-2xl font-bold">Non-negotiables + Top 4</h1>
            </div>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <Metric label="Top 4" value={`${topDone}/4`} />
            <Metric label="Water" value={`${day.water.filter(Boolean).length}/5`} />
            <Metric label="Latest wt" value={weightTrend.latest ? `${weightTrend.latest}` : "—"} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Metric label="7-day avg" value={weightTrend.avg7 ? `${weightTrend.avg7}` : "—"} />
            <Metric label="Trend" value={weightTrend.change === null ? "—" : `${weightTrend.change > 0 ? "+" : ""}${weightTrend.change}`} icon={<TrendingUp className="h-4 w-4" />} />
          </div>
        </div>

        <Section title="Intentions">
          <InputRow label="Work" value={day.intentions.work} onChange={(v) => setNested("intentions.work", v)} />
          <InputRow label="Training" value={day.intentions.training} onChange={(v) => setNested("intentions.training", v)} />
          <InputRow label="Personal" value={day.intentions.personal} onChange={(v) => setNested("intentions.personal", v)} />
        </Section>

        <Section title="Top 4" icon={<Target className="h-4 w-4" />}>
          <TopTask label="Work 1" text={day.top4.work1.text} done={day.top4.work1.done} onText={(v) => setNested("top4.work1.text", v)} onDone={() => toggleBool("top4.work1.done")} />
          <TopTask label="Work 2" text={day.top4.work2.text} done={day.top4.work2.done} onText={(v) => setNested("top4.work2.text", v)} onDone={() => toggleBool("top4.work2.done")} />
          <TopTask label="Personal 1" text={day.top4.personal1.text} done={day.top4.personal1.done} onText={(v) => setNested("top4.personal1.text", v)} onDone={() => toggleBool("top4.personal1.done")} />
          <TopTask label="Personal 2" text={day.top4.personal2.text} done={day.top4.personal2.done} onText={(v) => setNested("top4.personal2.text", v)} onDone={() => toggleBool("top4.personal2.done")} />
        </Section>

        <Section title="Non-negotiables">
          <TapRow label="Morning routine" checked={day.nonNegotiables.morningRoutine} onClick={() => toggleBool("nonNegotiables.morningRoutine")} />
          <TapRow label="Lift / Training" checked={day.nonNegotiables.training} onClick={() => toggleBool("nonNegotiables.training")} />
          <TapRow label="Protein target" checked={day.nonNegotiables.protein} onClick={() => toggleBool("nonNegotiables.protein")} />
          <TapRow label="Water 5x" checked={day.nonNegotiables.water5x} onClick={() => setNested("water", !day.nonNegotiables.water5x)} />
          <TapRow label="Evening routine" checked={day.nonNegotiables.eveningRoutine} onClick={() => toggleBool("nonNegotiables.eveningRoutine")} />
        </Section>

        <Section title="Water" icon={<Droplets className="h-4 w-4" />}>
          <div className="grid grid-cols-5 gap-2">
            {day.water.map((filled, idx) => (
              <button key={idx} onClick={() => toggleWater(idx)} className={`rounded-2xl py-4 text-center text-lg font-semibold ${filled ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-500"}`}>
                {idx + 1}
              </button>
            ))}
          </div>
        </Section>

        <Section title="Supplements">
          <TapRow label="Morning sups" checked={day.supplements.morning} onClick={() => toggleBool("supplements.morning")} />
          <TapRow label="Evening sups" checked={day.supplements.evening} onClick={() => toggleBool("supplements.evening")} />
        </Section>

        <Section title="Extras">
          <TapRow label="Read" checked={day.extras.read} onClick={() => toggleBool("extras.read")} />
          <TapRow label="French" checked={day.extras.french} onClick={() => toggleBool("extras.french")} />
        </Section>

        <Section title="Discipline + Progress">
          <TapRow label="PMO avoided" checked={day.discipline.pmoAvoided} onClick={() => toggleBool("discipline.pmoAvoided")} />
          <TapRow label="Sobriety" checked={day.discipline.sobriety} onClick={() => toggleBool("discipline.sobriety")} />
          <TapRow label="Coaching work" checked={day.progress.coaching} onClick={() => toggleBool("progress.coaching")} />
          <TapRow label="PM / Career work" checked={day.progress.career} onClick={() => toggleBool("progress.career")} />
        </Section>

        <Section title="Weight">
          <input type="number" step="0.1" value={day.weight ?? ""} onChange={(e) => setWeight(e.target.value)} placeholder="171.4" className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none" />
        </Section>

        <div className="grid grid-cols-2 gap-3">
          <button onClick={copySummary} className="flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-4 font-medium text-white">
            <Download className="h-4 w-4" /> {copied ? "Copied" : "Copy summary"}
          </button>
          <button onClick={resetDay} className="flex items-center justify-center gap-2 rounded-2xl bg-slate-200 px-4 py-4 font-medium text-slate-700">
            <RotateCcw className="h-4 w-4" /> Reset day
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children, icon }: { title: string; children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2 text-lg font-semibold">{icon}{title}</div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function TapRow({ label, checked, onClick }: { label: string; checked: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center justify-between rounded-2xl px-4 py-4 text-left ${checked ? "bg-emerald-50 text-emerald-700" : "bg-slate-50 text-slate-800"}`}>
      <span className="font-medium">{label}</span>
      {checked ? <CheckSquare className="h-5 w-5" /> : <Square className="h-5 w-5 text-slate-400" />}
    </button>
  );
}

function TopTask({ label, text, done, onText, onDone }: { label: string; text: string; done: boolean; onText: (v: string) => void; onDone: () => void }) {
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-slate-50 p-3">
      <button onClick={onDone} className="shrink-0">{done ? <CheckSquare className="h-5 w-5" /> : <Square className="h-5 w-5 text-slate-400" />}</button>
      <div className="w-20 shrink-0 text-sm font-medium text-slate-500">{label}</div>
      <input value={text} onChange={(e) => onText(e.target.value)} placeholder={label} className="w-full bg-transparent outline-none" />
    </div>
  );
}

function InputRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-4 py-3">
      <div className="mb-1 text-sm font-medium text-slate-500">{label}</div>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={`Set ${label.toLowerCase()} intention`} className="w-full bg-transparent outline-none" />
    </div>
  );
}

function Metric({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-4 py-3">
      <div className="mb-1 flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-slate-500">{icon}{label}</div>
      <div className="text-xl font-bold text-slate-900">{value}</div>
    </div>
  );
}
