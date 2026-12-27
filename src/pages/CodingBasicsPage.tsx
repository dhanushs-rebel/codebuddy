import { useMemo, useState } from 'react';
import { BookOpen, Code2, Copy, Search, Terminal } from 'lucide-react';
import { CATEGORY_NAMES, LANGUAGES, type LanguageId, type MethodReference } from '../lib/codingBasics';
import { Badge, Button, Modal, SectionTitle, Sheet, SketchDivider, TextInput } from '../components/ui';

export function CodingBasicsPage() {
  const [languageId, setLanguageId] = useState<LanguageId>('python');
  const [category, setCategory] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<MethodReference | null>(null);
  const [copied, setCopied] = useState(false);

  const lang = LANGUAGES.find((l) => l.id === languageId) ?? LANGUAGES[0];

  const methods = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lang.methods.filter((m) =>
      (category === 'All' || m.category === category) &&
      (!q || m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q))
    );
  }, [lang, category, query]);

  const topics = useMemo(() =>
    lang.topics.filter((t) => category === 'All' || t.category === category),
  [lang, category]);

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* clipboard unavailable */ }
  };

  return (
    <div className="space-y-6 animate-floatIn">
      <SectionTitle title="Coding Basics" subtitle="A clean notebook reference for syntax, concepts and everyday methods — no compiler or challenges, just clear answers." />

      {/* Language notebook tabs */}
      <div className="flex flex-wrap gap-2">
        {LANGUAGES.map((l) => {
          const active = l.id === languageId;
          return (
            <button
              key={l.id}
              onClick={() => { setLanguageId(l.id); setCategory('All'); setQuery(''); setSelected(null); }}
              className={`notebook-tab px-4 py-2.5 text-sm font-bold flex items-center gap-2 ${active ? 'bg-pencil-yellow/55 dark:bg-pencil-yellow/20 text-ink dark:text-night-ink' : 'bg-[var(--paper-sheet)] text-ink-soft dark:text-night-ink/70'}`}
              style={active ? { borderTopColor: l.accent, borderLeftColor: l.accent, borderRightColor: l.accent } : undefined}
              aria-selected={active}
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: l.accent }} />
              {l.name}
            </button>
          );
        })}
      </div>

      <Sheet>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-hand text-4xl leading-none" style={{ color: lang.accent }}>{lang.name}</h2>
            <p className="text-xs text-ink-faint mt-1">{lang.tagline}</p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-1 top-3 text-ink-faint" />
            <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search methods…" className="!pl-8" />
          </div>
        </div>

        {/* Category chips */}
        <div className="flex flex-wrap gap-1.5 mt-4">
          <button onClick={() => setCategory('All')} className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${category === 'All' ? 'bg-pencil-blue text-white border-pencil-blue' : 'border-ink/15 dark:border-night-ink/15 hover:border-pencil-blue/50'}`}>All topics</button>
          {CATEGORY_NAMES.map((c) => (
            <button key={c} onClick={() => setCategory(c)} className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${category === c ? 'bg-pencil-blue text-white border-pencil-blue' : 'border-ink/15 dark:border-night-ink/15 hover:border-pencil-blue/50'}`}>{c}</button>
          ))}
        </div>
        <SketchDivider className="my-4" />

        {/* Concept notes */}
        <h3 className="font-hand text-2xl mb-3 flex items-center gap-2"><BookOpen className="w-4 h-4" /> Notes & Syntax</h3>
        <div className="grid md:grid-cols-2 gap-3">
          {topics.map((t) => (
            <article key={t.category} className="rounded-xl border border-ink/12 dark:border-night-ink/12 p-4 bg-black/[0.015] dark:bg-white/[0.02]">
              <h4 className="text-sm font-bold mb-1.5 flex items-center gap-2"><span className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-mono" style={{ backgroundColor: `${lang.accent}22`, color: lang.accent }}>{CATEGORY_NAMES.indexOf(t.category) + 1}</span>{t.category}</h4>
              <p className="text-xs text-ink-soft dark:text-night-ink/75 leading-relaxed">{t.summary}</p>
              {t.snippet && (
                <pre className="mt-3 rounded-lg bg-[#22252e] text-[#e9e5d8] p-3 text-[11px] leading-relaxed overflow-x-auto font-mono"><code>{t.snippet}</code></pre>
              )}
            </article>
          ))}
        </div>

        <SketchDivider className="my-5" />

        {/* Method reference cards */}
        <h3 className="font-hand text-2xl mb-1 flex items-center gap-2"><Code2 className="w-4 h-4" /> Interactive method reference</h3>
        <p className="text-xs text-ink-faint mb-4">Tap any method card for syntax, parameters, return value, example and expected output.</p>
        {methods.length === 0 ? (
          <p className="text-sm text-ink-faint py-6 text-center">No methods match your search in this category.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {methods.map((m) => (
              <button key={m.name} onClick={() => { setSelected(m); setCopied(false); }}
                className="group rounded-xl border border-ink/12 dark:border-night-ink/12 p-4 text-left hover:border-pencil-purple/60 hover:shadow-sheet transition-all">
                <div className="flex items-center justify-between gap-2">
                  <code className="font-mono text-sm font-semibold" style={{ color: lang.accent }}>{m.name}</code>
                  <Badge color="purple">{m.category === 'Built-in Methods' ? 'method' : m.category.split(' ')[0]}</Badge>
                </div>
                <p className="text-xs text-ink-soft dark:text-night-ink/70 mt-2 line-clamp-2 leading-relaxed">{m.description}</p>
                <p className="text-[11px] text-pencil-blue font-semibold mt-3 group-hover:underline">View details →</p>
              </button>
            ))}
          </div>
        )}
      </Sheet>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.name ?? 'Method'} wide>
        {selected && (
          <div className="space-y-4 text-sm">
            <p className="text-ink-soft dark:text-night-ink/80 leading-relaxed">{selected.description}</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-ink/12 dark:border-night-ink/12 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint mb-1">Syntax</p>
                <code className="font-mono text-xs break-words">{selected.syntax}</code>
              </div>
              <div className="rounded-xl border border-ink/12 dark:border-night-ink/12 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint mb-1">Return value</p>
                <p className="text-xs">{selected.returnValue}</p>
              </div>
            </div>
            <div className="rounded-xl border border-ink/12 dark:border-night-ink/12 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint mb-1">Parameters</p>
              <p className="text-xs">{selected.parameters}</p>
            </div>
            <div className="rounded-xl border border-ink/12 dark:border-night-ink/12 p-3.5">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint flex items-center gap-1.5"><Terminal className="w-3.5 h-3.5" /> Example</p>
                <Button variant="ghost" className="text-xs px-2 py-1" onClick={() => void copy(selected.example)}><Copy className="w-3.5 h-3.5" /> {copied ? 'Copied' : 'Copy'}</Button>
              </div>
              <pre className="rounded-lg bg-[#22252e] text-[#e9e5d8] p-3.5 text-xs font-mono overflow-x-auto leading-relaxed"><code>{selected.example}</code></pre>
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint mt-3 mb-1">Expected output</p>
              <pre className="rounded-lg bg-pencil-green/10 border border-pencil-green/25 p-3 text-xs font-mono overflow-x-auto">{selected.output}</pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
