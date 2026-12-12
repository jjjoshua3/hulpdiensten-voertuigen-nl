import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { DISCIPLINE_IMAGES } from './data/images';
import {
  DISCIPLINES,
  REGIONS,
  disciplineName,
  regionName,
  type Category,
  type DisciplineId,
  type Unit,
  type UnitStatus,
} from './data/units';
import {
  fetchRDWData,
  formatRdwDate,
  yearFromRdw,
  type RDWVehicle,
} from './services/rdwService';

const STORE_KEY = 'hdvn-archief';

interface Store {
  extra: Unit[];
  status: Record<string, UnitStatus>;
}

function loadStore(): Store {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { extra: [], status: {} };
    const parsed = JSON.parse(raw) as Partial<Store>;
    return {
      extra: Array.isArray(parsed.extra) ? parsed.extra : [],
      status: parsed.status && typeof parsed.status === 'object' ? parsed.status : {},
    };
  } catch {
    return { extra: [], status: {} };
  }
}

function fold(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function looksLikePlate(value: string): boolean {
  const n = fold(value).toUpperCase();
  if (n.startsWith('PH') || n.startsWith('NRV') || n.startsWith('RB')) return false;
  if (/^\d+$/.test(n)) return false;
  return n.length === 6 && /[A-Z]/.test(n) && /\d/.test(n);
}

function categoryLabel(category: Category): string {
  if (category === 'voertuig') return 'Voertuig';
  if (category === 'vaartuig') return 'Vaartuig';
  return 'Luchtvaartuig';
}

export default function App() {
  const [href, setHref] = useState(() => window.location.search);
  const [store, setStore] = useState<Store>(() => loadStore());
  const [archive, setArchive] = useState<Unit[] | null>(null);
  const [archiveError, setArchiveError] = useState(false);
  const params = useMemo(() => new URLSearchParams(href), [href]);
  const qParam = params.get('q') ?? '';
  const [draft, setDraft] = useState(qParam);

  useEffect(() => {
    const sync = () => setHref(window.location.search);
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  useEffect(() => {
    setDraft(qParam);
  }, [qParam]);

  useEffect(() => {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  }, [store]);

  useEffect(() => {
    let cancel = false;
    fetch('/data/archive.json')
      .then((res) => {
        if (!res.ok) throw new Error('archief');
        return res.json() as Promise<Unit[]>;
      })
      .then((data) => {
        if (!cancel) setArchive(data);
      })
      .catch(() => {
        if (!cancel) setArchiveError(true);
      });
    return () => {
      cancel = true;
    };
  }, []);

  const go = useCallback((next: Record<string, string | null>, mode: 'push' | 'replace' = 'push') => {
    const p = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(next)) {
      if (value == null || value === '' || value === 'alles') p.delete(key);
      else p.set(key, value);
    }
    const qs = p.toString();
    const url = qs ? `/?${qs}` : '/';
    if (mode === 'push') window.history.pushState({}, '', url);
    else window.history.replaceState({}, '', url);
    setHref(window.location.search);
  }, []);

  const units = useMemo(() => {
    const map = new Map<string, Unit>();
    for (const unit of archive ?? []) map.set(unit.id, unit);
    for (const unit of store.extra) map.set(unit.id, unit);
    return [...map.values()].map((unit) => ({
      ...unit,
      status: store.status[unit.id] ?? unit.status,
    }));
  }, [archive, store]);

  const cat = params.get('cat');
  const discipline = params.get('discipline');
  const regio = params.get('regio');
  const post = params.get('post');
  const view = params.get('view');
  const showArchived = params.get('archief') === '1';
  const unitParam = params.get('unit');

  const selected = useMemo(() => {
    if (!unitParam) return undefined;
    const needle = fold(unitParam);
    const matches = units.filter(
      (unit) =>
        unit.id === unitParam ||
        fold(unit.callNumber) === needle ||
        fold(unit.plate ?? '') === needle ||
        fold(unit.registration ?? '') === needle,
    );
    return matches.find((unit) => unit.status === 'actief') ?? matches[0];
  }, [unitParam, units]);

  const mode: 'home' | 'archive' | 'detail' | 'beheer' | 'regios' = selected
    ? 'detail'
    : view === 'beheer'
      ? 'beheer'
      : view === 'regios'
        ? 'regios'
        : draft.trim() || cat || discipline || regio || showArchived
          ? 'archive'
          : 'home';

  const [rdw, setRdw] = useState<RDWVehicle | null>(null);
  const [rdwState, setRdwState] = useState<'idle' | 'loading' | 'empty' | 'error'>('idle');

  const plateQuery = mode === 'detail' && selected?.plate ? selected.plate : looksLikePlate(draft) ? draft : '';

  useEffect(() => {
    if (!plateQuery || mode === 'beheer' || mode === 'regios' || mode === 'home') {
      setRdw(null);
      setRdwState('idle');
      return;
    }
    let cancel = false;
    setRdwState('loading');
    const timer = window.setTimeout(() => {
      fetchRDWData(plateQuery)
        .then((data) => {
          if (cancel) return;
          setRdw(data);
          setRdwState(data ? 'idle' : 'empty');
        })
        .catch(() => {
          if (cancel) return;
          setRdw(null);
          setRdwState('error');
        });
    }, mode === 'detail' ? 0 : 300);
    return () => {
      cancel = true;
      window.clearTimeout(timer);
    };
  }, [plateQuery, mode]);

  const filtered = useMemo(() => {
    const needle = fold(draft);
    return units.filter((unit) => {
      if (needle) {
        /* zoeken ziet actief én gearchiveerd */
      } else if (showArchived) {
        if (unit.status !== 'gearchiveerd') return false;
      } else if (unit.status !== 'actief') {
        return false;
      }
      if (cat === 'voertuig' || cat === 'vaartuig' || cat === 'luchtvaartuig') {
        if (unit.category !== cat) return false;
      }
      if (discipline && DISCIPLINES.some((item) => item.id === discipline)) {
        if (unit.discipline !== discipline) return false;
      }
      if (regio && unit.region !== regio) return false;
      if (post) {
        const station = fold(unit.station ?? '');
        const wanted = fold(post);
        if (!station.includes(wanted)) return false;
      }
      if (!needle) return true;
      const hay = fold(
        [
          unit.callNumber,
          unit.title,
          unit.role,
          unit.plate,
          unit.registration,
          unit.station,
          unit.region,
          unit.regionName,
          unit.brand,
          unit.type,
          unit.build,
          unit.built,
          unit.builder,
          unit.period,
          unit.note,
          unit.year,
          disciplineName(unit.discipline),
        ]
          .filter(Boolean)
          .join(' '),
      );
      return hay.includes(needle);
    });
  }, [units, draft, cat, discipline, regio, post, showArchived]);

  const home = () =>
    go({
      q: null,
      cat: null,
      discipline: null,
      regio: null,
      post: null,
      unit: null,
      view: null,
      archief: null,
    });

  const onSearch = (value: string) => {
    setDraft(value);
    if (!value.trim()) {
      go({ q: null, unit: null, view: null }, 'replace');
      return;
    }
    go({ q: value, unit: null, view: null, discipline: null, regio: null, post: null }, 'replace');
  };

  const activeCount = (id: DisciplineId) =>
    units.filter((unit) => unit.discipline === id && unit.status === 'actief').length;

  const regionCount = (id: DisciplineId) =>
    new Set(
      units
        .filter((unit) => unit.discipline === id && unit.status === 'actief' && unit.region)
        .map((unit) => unit.region),
    ).size;

  const linkClass = (active: boolean) =>
    `text-[13px] sm:text-sm ${active ? 'text-[#111317]' : 'text-[#555B66] hover:text-[#111317]'}`;

  const regional = discipline === 'ambulances' || discipline === 'brandweer' || discipline === 'veiligheidsregio';
  const showRegions = regional && !regio && !draft.trim() && !post;
  const showStations = discipline === 'brandweer' && Boolean(regio) && !post && !draft.trim();
  const showPicker = !draft.trim() && !discipline && !regio && !post;
  const showListing = !showRegions && !showStations && !showPicker;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 bg-white">
        <div className="flex h-1" aria-hidden="true">
          <div className="flex-1 bg-[#D92D20]" />
          <div className="flex-1 bg-[#FACC15]" />
          <div className="flex-1 bg-[#1D4ED8]" />
        </div>
        <div className="border-b border-[#E3E5E8]">
          <div className="mx-auto hidden h-16 max-w-[1400px] items-center gap-8 px-6 md:flex">
            <button type="button" onClick={home} className="shrink-0 text-left text-[15px] font-medium tracking-tight">
              Hulpdiensten Voertuigen NL
            </button>
            <form className="min-w-0 flex-1" onSubmit={(event) => event.preventDefault()}>
              <SearchField value={draft} onChange={onSearch} />
            </form>
            <NavLinks mode={mode} linkClass={linkClass} onHome={home} onRegios={() => go({ view: 'regios', unit: null })} onBeheer={() => go({ view: 'beheer', unit: null })} />
          </div>
          <div className="mx-auto max-w-[1400px] px-4 md:hidden">
            <div className="flex h-12 items-center">
              <button type="button" onClick={home} className="text-left text-[15px] font-medium tracking-tight">
                Hulpdiensten Voertuigen NL
              </button>
            </div>
            <NavLinks mode={mode} linkClass={linkClass} onHome={home} onRegios={() => go({ view: 'regios', unit: null })} onBeheer={() => go({ view: 'beheer', unit: null })} />
            <div className="pb-3 pt-2">
              <SearchField value={draft} onChange={onSearch} />
            </div>
          </div>
        </div>
      </header>

      <div className="border-b border-[#E3E5E8]">
        <div className="mx-auto flex max-w-[1400px] gap-6 px-4 py-3 sm:px-6">
          {(
            [
              ['alles', 'Alles'],
              ['voertuig', 'Voertuigen'],
              ['vaartuig', 'Vaartuigen'],
              ['luchtvaartuig', 'Luchtvaartuigen'],
            ] as const
          ).map(([id, label]) => {
            const active = (cat ?? 'alles') === id && mode !== 'beheer' && mode !== 'regios';
            return (
              <button
                key={id}
                type="button"
                onClick={() => go({ cat: id, unit: null, view: null }, 'push')}
                className={`border-b pb-0.5 text-sm ${
                  active ? 'border-[#111317] text-[#111317]' : 'border-transparent text-[#555B66]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 sm:py-10">
        {mode === 'home' && (
          <Home
            activeCount={activeCount}
            regionCount={regionCount}
            onDiscipline={(id) => go({ discipline: id, unit: null, view: null, q: null, cat: null })}
            onUnit={(id) => go({ unit: id })}
            onRegion={(code) => go({ regio: code, unit: null, view: null, discipline: null })}
            onBrandweer={() => go({ discipline: 'brandweer', regio: '06', unit: null, view: null, q: null, cat: null, post: null })}
            onStation={(name) =>
              go({ discipline: 'brandweer', regio: '06', post: name, unit: null, view: null, q: null, cat: null })
            }
          />
        )}

        {mode === 'archive' && archive === null && !archiveError && (
          <p className="text-sm text-[#555B66]">Archief laden…</p>
        )}
        {archiveError && <p className="text-sm text-[#555B66]">Het fotoarchief kon niet geladen worden.</p>}

        {mode === 'archive' && archive && showRegions && (
          <RegionIndex
            discipline={discipline as DisciplineId}
            units={units}
            archived={showArchived}
            onOpen={(code) => go({ regio: code, post: null, unit: null })}
          />
        )}

        {mode === 'archive' && archive && showStations && (
          <StationIndex
            regionCode={regio ?? ''}
            units={filtered}
            onOpen={(station) => go({ post: station, unit: null })}
          />
        )}

        {mode === 'archive' && archive && showPicker && (
          <DisciplinePicker
            units={units}
            category={cat}
            archived={showArchived}
            onOpen={(id) => go({ discipline: id, unit: null, post: null, regio: null })}
          />
        )}

        {mode === 'archive' && archive && showListing && (
          <Archive
            units={filtered}
            total={units.length}
            query={draft.trim()}
            discipline={discipline}
            regio={regio}
            post={post}
            showArchived={showArchived}
            plate={looksLikePlate(draft)}
            rdw={rdw}
            rdwState={rdwState}
            onToggleArchived={() => go({ archief: showArchived ? null : '1' }, 'replace')}
            onClear={home}
            onOpen={(id) => go({ unit: id })}
          />
        )}

        {mode === 'detail' && selected && (
          <Detail
            unit={selected}
            rdw={rdw}
            rdwState={rdwState}
            onBack={() => {
              if (window.history.length > 1) window.history.back();
              else go({ unit: null });
            }}
          />
        )}

        {mode === 'detail' && !selected && (
          <p className="text-sm text-[#555B66]">Deze eenheid staat niet in het archief.</p>
        )}

        {mode === 'regios' && (
          <section>
            <h2 className="text-lg font-semibold">25 veiligheidsregio's</h2>
            <ul className="mt-4 border border-[#E3E5E8] bg-white">
              {REGIONS.map((region) => (
                <li key={region.code} className="border-b border-[#E3E5E8] last:border-b-0">
                  <button
                    type="button"
                    onClick={() => go({ regio: region.code, view: null, unit: null, discipline: null })}
                    className="flex w-full items-baseline gap-4 px-4 py-2.5 text-left text-sm hover:bg-[#F6F6F4]"
                  >
                    <span className="num w-8 text-[#555B66]">{region.code}</span>
                    <span>{region.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {mode === 'beheer' && (
          <Beheer
            units={units}
            onAdd={(unit) => {
              setStore((current) => ({
                ...current,
                extra: [unit, ...current.extra.filter((item) => item.id !== unit.id)],
              }));
            }}
            onStatus={(id, status) => {
              setStore((current) => ({
                ...current,
                status: { ...current.status, [id]: status },
              }));
            }}
            exists={(id) => units.some((unit) => unit.id === id || fold(unit.callNumber) === fold(id))}
          />
        )}
      </main>
    </div>
  );
}

function NavLinks({
  mode,
  linkClass,
  onHome,
  onRegios,
  onBeheer,
}: {
  mode: string;
  linkClass: (active: boolean) => string;
  onHome: () => void;
  onRegios: () => void;
  onBeheer: () => void;
}) {
  return (
    <nav className="flex items-center gap-4 pb-1 text-sm md:pb-0 md:gap-5">
      <button type="button" onClick={onHome} className={linkClass(mode === 'home')}>
        Disciplines
      </button>
      <button type="button" onClick={onRegios} className={linkClass(mode === 'regios')}>
        25 Regio's
      </button>
      <button type="button" onClick={onBeheer} className={linkClass(mode === 'beheer')}>
        Beheer
      </button>
    </nav>
  );
}

function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder="Zoek op kenteken, roepnummer, vaartuig of luchttuig..."
      className="h-10 w-full border border-[#E3E5E8] bg-white px-3 text-sm outline-none placeholder:text-[#555B66] focus:border-[#111317]"
      aria-label="Zoeken in het archief"
    />
  );
}

function Home({
  activeCount,
  regionCount,
  onDiscipline,
  onUnit,
  onRegion,
  onBrandweer,
  onStation,
}: {
  activeCount: (id: DisciplineId) => number;
  regionCount: (id: DisciplineId) => number;
  onDiscipline: (id: DisciplineId) => void;
  onUnit: (id: string) => void;
  onRegion: (code: string) => void;
  onBrandweer: () => void;
  onStation: (name: string) => void;
}) {
  return (
    <div className="space-y-12">
      <section>
        <h2 className="mb-3 text-sm text-[#555B66]">Laatst toegevoegd</h2>
        <ul className="border border-[#E3E5E8] bg-white">
          <UpdateRow date="04-12-2026">
            Ambulance <CallLink id="04-174" onOpen={onUnit} /> en <CallLink id="04-201" onOpen={onUnit} /> (
            <button type="button" onClick={() => onRegion('04')} className="hover:underline">
              Regio 04 IJsselland
            </button>
            )
          </UpdateRow>
          <UpdateRow date="27-11-2026">
            Ambulance <CallLink id="10-340" onOpen={onUnit} />, <CallLink id="10-595" onOpen={onUnit} /> en{' '}
            <CallLink id="10-815" onOpen={onUnit} /> (
            <button type="button" onClick={() => onRegion('10')} className="hover:underline">
              Regio 10 Noord-Holland Noord
            </button>
            )
          </UpdateRow>
          <UpdateRow date="23-11-2026">
            <button type="button" onClick={() => onRegion('02')} className="text-left hover:underline">
              Ambulance Regio 02 Fryslân
            </button>{' '}
            <CallLink id="02-107" onOpen={onUnit} /> t/m <CallLink id="02-225" onOpen={onUnit} />, 21 eenheden
          </UpdateRow>
          <UpdateRow date="26-10-2026">
            Brandweer{' '}
            <button type="button" onClick={onBrandweer} className="num hover:underline">
              06
            </button>{' '}
            <button type="button" onClick={() => onStation('Dinxperlo')} className="hover:underline">
              Dinxperlo
            </button>{' '}
            en{' '}
            <button type="button" onClick={() => onStation('Gendringen')} className="hover:underline">
              Gendringen
            </button>
          </UpdateRow>
        </ul>
      </section>

      <section id="disciplines">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-5">
          {DISCIPLINES.map((item) => {
            const count = activeCount(item.id);
            const regions = regionCount(item.id);
            const meta = regions > 1 ? `${count} eenheden, ${regions} regio's` : `${count} eenheden`;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onDiscipline(item.id)}
                className="border border-[#E3E5E8] bg-white text-left"
              >
                <Photo src={DISCIPLINE_IMAGES[item.id]} label={item.name} />
                <div className="px-3 py-3">
                  <div className="text-[15px] leading-snug">{item.name}</div>
                  <div className="mt-1 text-[13px] text-[#555B66]">{meta}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function UpdateRow({ date, children }: { date: string; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-1 border-b border-[#E3E5E8] px-4 py-3 text-sm last:border-b-0 sm:flex-row sm:gap-4 sm:py-2.5">
      <span className="num shrink-0 text-[#555B66] sm:w-28">{date}</span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}

function CallLink({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  return (
    <button type="button" onClick={() => onOpen(id)} className="num font-medium hover:underline">
      {id}
    </button>
  );
}

function Archive({
  units,
  total,
  query,
  discipline,
  regio,
  post,
  showArchived,
  plate,
  rdw,
  rdwState,
  onToggleArchived,
  onClear,
  onOpen,
}: {
  units: Unit[];
  total: number;
  query: string;
  discipline: string | null;
  regio: string | null;
  post: string | null;
  showArchived: boolean;
  plate: boolean;
  rdw: RDWVehicle | null;
  rdwState: 'idle' | 'loading' | 'empty' | 'error';
  onToggleArchived: () => void;
  onClear: () => void;
  onOpen: (id: string) => void;
}) {
  const [limit, setLimit] = useState(40);
  useEffect(() => {
    setLimit(40);
  }, [query, discipline, regio, post, showArchived]);

  const title = query
    ? `Zoeken op “${query}”`
    : post
      ? post
      : discipline && regio
        ? `${disciplineName(discipline as DisciplineId)} · ${regio} ${regionName(regio) ?? ''}`
        : discipline
          ? disciplineName(discipline as DisciplineId)
          : regio
            ? `Regio ${regio} ${regionName(regio) ?? ''}`
            : showArchived
              ? 'Gearchiveerd'
              : 'Archief';

  const shown = units.slice(0, limit);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-[#555B66]">
            {units.length} {units.length === 1 ? 'eenheid' : 'eenheden'}
            {query ? ` van ${total}` : ''}
          </p>
        </div>
        <div className="flex gap-4 text-sm text-[#555B66]">
          <button type="button" onClick={onToggleArchived} className="hover:text-[#111317] hover:underline">
            {showArchived ? 'Toon actief' : 'Toon gearchiveerd'}
          </button>
          <button type="button" onClick={onClear} className="hover:text-[#111317] hover:underline">
            Wis filter
          </button>
        </div>
      </div>

      {plate && (
        <div className="mb-6">
          <RdwBlock data={rdw} state={rdwState} />
          {units.length === 0 && rdwState !== 'loading' && (
            <p className="mt-3 text-sm text-[#555B66]">Dit kenteken staat niet in het fotoarchief.</p>
          )}
        </div>
      )}

      {units.length === 0 && !plate ? (
        <p className="text-sm text-[#555B66]">Geen eenheden voor deze selectie.</p>
      ) : (
        <div className="border border-[#E3E5E8] bg-white">
          {shown.map((unit) => (
            <VehicleRow key={unit.id} unit={unit} onOpen={onOpen} />
          ))}
        </div>
      )}
      {units.length > shown.length && (
        <button
          type="button"
          onClick={() => setLimit((value) => value + 40)}
          className="mt-4 border border-[#E3E5E8] bg-white px-4 py-2 text-sm"
        >
          Toon meer ({units.length - shown.length} resterend)
        </button>
      )}
    </section>
  );
}

function VehicleRow({ unit, onOpen }: { unit: Unit; onOpen: (id: string) => void }) {
  const heading = unit.title || [unit.role, unit.callNumber].filter(Boolean).join(' ');
  const dienst = unit.regionName || (unit.region ? regionName(unit.region) : undefined);
  return (
    <button
      type="button"
      onClick={() => onOpen(unit.id)}
      className="grid w-full border-b border-[#E3E5E8] text-left last:border-b-0 md:grid-cols-2"
    >
      <div className="order-2 px-4 py-4 text-sm leading-6 md:order-1 md:px-5 md:py-5">
        <div className="text-[15px] font-semibold">{heading}</div>
        {unit.period && <p className="text-[#555B66]">{unit.period}</p>}
        {dienst && (
          <p>
            <span className="text-[#555B66]">Dienst: </span>
            {unit.region ? `${unit.region} ` : ''}
            {dienst}
          </p>
        )}
        {unit.station && (
          <p>
            <span className="text-[#555B66]">Standplaats: </span>
            {unit.station}
          </p>
        )}
        {(unit.plate || unit.registration) && (
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-[#555B66]">Kenteken: </span>
            {unit.plate ? <Kenteken plate={unit.plate} /> : <span className="num">{unit.registration}</span>}
          </p>
        )}
        {(unit.built || unit.year) && (
          <p>
            <span className="text-[#555B66]">Bouwjaar: </span>
            <span className="num">{unit.built || unit.year}</span>
          </p>
        )}
        {unit.builder && (
          <p>
            <span className="text-[#555B66]">Opbouwer: </span>
            {unit.builder}
          </p>
        )}
        {unit.note && <p className="mt-1 text-[#555B66]">{unit.note}</p>}
        {unit.status === 'gearchiveerd' && <p className="text-xs text-[#555B66]">Gearchiveerd</p>}
      </div>
      <div className="order-1 bg-[#ECEEF0] md:order-2">
        <Photo src={unit.image} fallback={unit.imageFull} label={unit.callNumber} natural />
      </div>
    </button>
  );
}

function RegionIndex({
  discipline,
  units,
  archived,
  onOpen,
}: {
  discipline: DisciplineId;
  units: Unit[];
  archived: boolean;
  onOpen: (code: string) => void;
}) {
  const counts = new Map<string, number>();
  for (const unit of units) {
    if (unit.discipline !== discipline || !unit.region) continue;
    if (archived ? unit.status !== 'gearchiveerd' : unit.status !== 'actief') continue;
    counts.set(unit.region, (counts.get(unit.region) ?? 0) + 1);
  }
  return (
    <section>
      <h2 className="text-lg font-semibold">{disciplineName(discipline)}</h2>
      <p className="mt-2 max-w-2xl text-sm text-[#555B66]">
        Klik op een veiligheidsregio om de voertuigen en foto's te zien, zoals op hulpdienstenvoertuigennl.nl.
      </p>
      <ul className="mt-4 border border-[#E3E5E8] bg-white">
        {REGIONS.map((region) => {
          const count = counts.get(region.code) ?? 0;
          if (!count) return null;
          return (
            <li key={region.code} className="border-b border-[#E3E5E8] last:border-b-0">
              <button
                type="button"
                onClick={() => onOpen(region.code)}
                className="flex w-full items-baseline justify-between gap-4 px-4 py-2.5 text-left text-sm hover:bg-[#F6F6F4]"
              >
                <span>
                  <span className="num mr-3 text-[#555B66]">{region.code}</span>
                  {region.name}
                </span>
                <span className="num text-[#555B66]">{count}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function StationIndex({
  regionCode,
  units,
  onOpen,
}: {
  regionCode: string;
  units: Unit[];
  onOpen: (station: string) => void;
}) {
  const counts = new Map<string, number>();
  for (const unit of units) {
    const name = unit.station || 'Overig';
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const stations = [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], 'nl'));
  return (
    <section>
      <h2 className="text-lg font-semibold">
        Brandweer {regionCode} {regionName(regionCode) ?? ''}
      </h2>
      <p className="mt-2 text-sm text-[#555B66]">Kies een kazerne.</p>
      <ul className="mt-4 border border-[#E3E5E8] bg-white">
        {stations.map(([name, count]) => (
          <li key={name} className="border-b border-[#E3E5E8] last:border-b-0">
            <button
              type="button"
              onClick={() => onOpen(name)}
              className="flex w-full items-baseline justify-between gap-4 px-4 py-2.5 text-left text-sm hover:bg-[#F6F6F4]"
            >
              <span>{name}</span>
              <span className="num text-[#555B66]">{count}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DisciplinePicker({
  units,
  category,
  archived,
  onOpen,
}: {
  units: Unit[];
  category: string | null;
  archived: boolean;
  onOpen: (id: DisciplineId) => void;
}) {
  return (
    <section>
      <h2 className="text-lg font-semibold">{archived ? 'Gearchiveerd' : 'Archief'}</h2>
      <p className="mt-2 text-sm text-[#555B66]">
        {units.length} eenheden. Kies een discipline, of zoek op roepnummer of kenteken.
      </p>
      <ul className="mt-4 border border-[#E3E5E8] bg-white">
        {DISCIPLINES.map((item) => {
          const count = units.filter((unit) => {
            if (unit.discipline !== item.id) return false;
            if (category === 'voertuig' || category === 'vaartuig' || category === 'luchtvaartuig') {
              if (unit.category !== category) return false;
            }
            if (archived ? unit.status !== 'gearchiveerd' : unit.status !== 'actief') return false;
            return true;
          }).length;
          if (!count) return null;
          return (
            <li key={item.id} className="border-b border-[#E3E5E8] last:border-b-0">
              <button
                type="button"
                onClick={() => onOpen(item.id)}
                className="flex w-full items-baseline justify-between gap-4 px-4 py-2.5 text-left text-sm hover:bg-[#F6F6F4]"
              >
                <span>{item.name}</span>
                <span className="num text-[#555B66]">{count}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Detail({
  unit,
  rdw,
  rdwState,
  onBack,
}: {
  unit: Unit;
  rdw: RDWVehicle | null;
  rdwState: 'idle' | 'loading' | 'empty' | 'error';
  onBack: () => void;
}) {
  const rows: [string, string][] = [
    ['Roepnummer', unit.callNumber],
    ['Categorie', categoryLabel(unit.category)],
    ['Discipline', disciplineName(unit.discipline)],
    ['Veiligheidsregio', unit.region ? `${unit.region} ${unit.regionName ?? regionName(unit.region) ?? ''}`.trim() : '—'],
    ['Standplaats', unit.station || '—'],
    ['Kenteken', unit.plate || unit.registration || '—'],
    ['Status', unit.status === 'actief' ? 'Actief' : 'Gearchiveerd'],
  ];
  if (unit.built || unit.year) rows.splice(6, 0, ['Bouwjaar', unit.built || unit.year || '']);
  if (unit.builder) rows.push(['Opbouwer', unit.builder]);
  if (unit.period) rows.push(['Periode', unit.period]);
  if (unit.addedDate) rows.push(['Datum toegevoegd', formatAdded(unit.addedDate)]);
  if (unit.brand || unit.type) rows.push(['Merk / type', [unit.brand, unit.type].filter(Boolean).join(' ')]);
  if (unit.build) rows.push(['Opbouw', unit.build]);
  if (unit.note) rows.push(['Informatie', unit.note]);

  return (
    <section>
      <button type="button" onClick={onBack} className="mb-4 text-sm text-[#555B66] hover:text-[#111317] hover:underline">
        Terug
      </button>
      <div className="grid border border-[#E3E5E8] bg-white lg:grid-cols-2">
        <div className="order-2 p-5 lg:order-1 lg:p-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold">{unit.title || unit.callNumber}</h2>
            {unit.plate ? <Kenteken plate={unit.plate} /> : unit.registration ? <RegLabel value={unit.registration} /> : null}
          </div>
          <dl className="text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[9.5rem_1fr] gap-3 border-t border-[#E3E5E8] py-2">
                <dt className="text-[#555B66]">{label}</dt>
                <dd className={label === 'Roepnummer' || label === 'Kenteken' || label === 'Bouwjaar' ? 'num' : ''}>{value}</dd>
              </div>
            ))}
          </dl>
          {unit.plate && (
            <div className="mt-6">
              <RdwBlock data={rdw} state={rdwState} />
            </div>
          )}
        </div>
        <div className="order-1 bg-[#ECEEF0] lg:order-2">
          <Photo src={unit.image} fallback={unit.imageFull} label={unit.callNumber} natural />
        </div>
      </div>
    </section>
  );
}

function RdwBlock({
  data,
  state,
}: {
  data: RDWVehicle | null;
  state: 'idle' | 'loading' | 'empty' | 'error';
}) {
  return (
    <div className="border border-[#E3E5E8] bg-white p-4">
      <h3 className="text-sm font-semibold">RDW</h3>
      {state === 'loading' && <p className="mt-2 text-sm text-[#555B66]">Gegevens ophalen bij RDW…</p>}
      {state === 'empty' && <p className="mt-2 text-sm text-[#555B66]">Dit kenteken staat niet in het RDW-register.</p>}
      {state === 'error' && <p className="mt-2 text-sm text-[#555B66]">RDW is nu niet bereikbaar.</p>}
      {data && state !== 'loading' && (
        <dl className="mt-2 text-sm">
          <RdwRow label="Merk" value={data.merk} />
          <RdwRow label="Handelsbenaming" value={data.handelsbenaming} />
          <RdwRow label="Inrichting" value={data.inrichting || data.voertuigsoort} />
          <RdwRow label="Bouwjaar" value={yearFromRdw(data.datum_eerste_toelating)} />
          <RdwRow label="APK vervaldatum" value={formatRdwDate(data.vervaldatum_apk)} />
          <RdwRow label="Brandstof" value={data.brandstof_omschrijving} />
          <RdwRow label="Massa rijklaar" value={data.massa_rijklaar ? `${data.massa_rijklaar} kg` : undefined} />
        </dl>
      )}
    </div>
  );
}

function RdwRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="grid grid-cols-[9.5rem_1fr] gap-3 border-t border-[#E3E5E8] py-2">
      <dt className="text-[#555B66]">{label}</dt>
      <dd>{value || '—'}</dd>
    </div>
  );
}

function Beheer({
  units,
  onAdd,
  onStatus,
  exists,
}: {
  units: Unit[];
  onAdd: (unit: Unit) => void;
  onStatus: (id: string, status: UnitStatus) => void;
  exists: (id: string) => boolean;
}) {
  const [callNumber, setCallNumber] = useState('');
  const [category, setCategory] = useState<Category>('voertuig');
  const [discipline, setDiscipline] = useState<DisciplineId>('ambulances');
  const [region, setRegion] = useState('');
  const [station, setStation] = useState('');
  const [plate, setPlate] = useState('');
  const [registration, setRegistration] = useState('');
  const [brand, setBrand] = useState('');
  const [typeName, setTypeName] = useState('');
  const [year, setYear] = useState('');
  const [message, setMessage] = useState('');
  const [rdwState, setRdwState] = useState<'idle' | 'loading' | 'empty' | 'error'>('idle');

  const pullRdw = async () => {
    if (!looksLikePlate(plate) && fold(plate).length < 5) {
      setMessage('Vul eerst een kenteken in.');
      return;
    }
    setRdwState('loading');
    setMessage('');
    try {
      const data = await fetchRDWData(plate);
      if (!data) {
        setRdwState('empty');
        setMessage('Dit kenteken staat niet in het RDW-register.');
        return;
      }
      setBrand(data.merk ?? '');
      setTypeName(data.handelsbenaming ?? '');
      setYear(yearFromRdw(data.datum_eerste_toelating));
      setRdwState('idle');
      setMessage('Merk, type en bouwjaar ingevuld vanuit RDW.');
    } catch {
      setRdwState('error');
      setMessage('RDW is nu niet bereikbaar.');
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const call = callNumber.trim();
    if (!call) {
      setMessage('Roepnummer of registratie is verplicht.');
      return;
    }
    const id = fold(call).toUpperCase();
    if (exists(id) || exists(call)) {
      setMessage('Dit nummer staat al in het archief.');
      return;
    }
    const today = new Date();
    const added = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    onAdd({
      id,
      callNumber: call,
      category,
      discipline,
      region: region || undefined,
      regionName: regionName(region),
      station: station.trim() || undefined,
      plate: plate.trim() || undefined,
      registration: registration.trim() || undefined,
      brand: brand.trim() || undefined,
      type: typeName.trim() || undefined,
      year: year.trim() || undefined,
      status: 'actief',
      addedDate: added,
    });
    setCallNumber('');
    setStation('');
    setPlate('');
    setRegistration('');
    setBrand('');
    setTypeName('');
    setYear('');
    setMessage('Toegevoegd aan het archief.');
  };

  const [lookup, setLookup] = useState('');
  const needle = fold(lookup);
  const sorted = [...units]
    .filter((unit) => {
      if (!needle) return false;
      return fold(
        [unit.callNumber, unit.plate, unit.station, unit.title, unit.regionName, unit.registration].filter(Boolean).join(' '),
      ).includes(needle);
    })
    .sort((a, b) => a.callNumber.localeCompare(b.callNumber, 'nl'))
    .slice(0, 40);

  return (
    <section className="grid gap-10 lg:grid-cols-[22rem_1fr]">
      <form onSubmit={submit} className="border border-[#E3E5E8] bg-white p-4">
        <h2 className="text-lg font-semibold">Toevoegen</h2>
        <div className="mt-4 space-y-3">
          <Field label="Roepnummer of registratie">
            <input value={callNumber} onChange={(e) => setCallNumber(e.target.value)} className={fieldClass} required />
          </Field>
          <Field label="Categorie">
            <select value={category} onChange={(e) => setCategory(e.target.value as Category)} className={fieldClass}>
              <option value="voertuig">Voertuig</option>
              <option value="vaartuig">Vaartuig</option>
              <option value="luchtvaartuig">Luchtvaartuig</option>
            </select>
          </Field>
          <Field label="Discipline">
            <select value={discipline} onChange={(e) => setDiscipline(e.target.value as DisciplineId)} className={fieldClass}>
              {DISCIPLINES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Veiligheidsregio">
            <select value={region} onChange={(e) => setRegion(e.target.value)} className={fieldClass}>
              <option value="">Geen</option>
              {REGIONS.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.code} {item.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Post / standplaats">
            <input value={station} onChange={(e) => setStation(e.target.value)} className={fieldClass} />
          </Field>
          <Field label="Kenteken">
            <input value={plate} onChange={(e) => setPlate(e.target.value)} className={`${fieldClass} num`} />
          </Field>
          <button type="button" onClick={pullRdw} className="text-sm underline underline-offset-4">
            {rdwState === 'loading' ? 'Ophalen…' : 'Haal gegevens op bij RDW'}
          </button>
          <Field label="Registratie">
            <input value={registration} onChange={(e) => setRegistration(e.target.value)} className={`${fieldClass} num`} />
          </Field>
          <Field label="Merk">
            <input value={brand} onChange={(e) => setBrand(e.target.value)} className={fieldClass} />
          </Field>
          <Field label="Type">
            <input value={typeName} onChange={(e) => setTypeName(e.target.value)} className={fieldClass} />
          </Field>
          <Field label="Bouwjaar">
            <input value={year} onChange={(e) => setYear(e.target.value)} className={`${fieldClass} num`} />
          </Field>
          <button type="submit" className="bg-[#111317] px-4 py-2 text-sm text-white">
            Opslaan
          </button>
          {message && <p className="text-sm text-[#555B66]">{message}</p>}
        </div>
      </form>

      <div>
        <h2 className="text-lg font-semibold">Archief</h2>
        <input
          value={lookup}
          onChange={(e) => setLookup(e.target.value)}
          placeholder="Zoek een roepnummer om te archiveren"
          className={`${fieldClass} mt-4`}
        />
        {!needle && <p className="mt-3 text-sm text-[#555B66]">Zoek eerst een eenheid. Het archief is te groot om in één lijst te zetten.</p>}
        <ul className="mt-4 border border-[#E3E5E8] bg-white">
          {sorted.map((unit) => (
            <li key={unit.id} className="flex items-center justify-between gap-3 border-b border-[#E3E5E8] px-4 py-2.5 text-sm last:border-b-0">
              <span className="min-w-0">
                <span className="num font-medium">{unit.callNumber}</span>
                <span className="text-[#555B66]"> · {disciplineName(unit.discipline)}</span>
              </span>
              <span className="inline-flex shrink-0 border border-[#E3E5E8] text-xs">
                <button
                  type="button"
                  onClick={() => onStatus(unit.id, 'actief')}
                  className={`px-2 py-1 ${unit.status === 'actief' ? 'bg-[#111317] text-white' : 'text-[#555B66]'}`}
                >
                  Actief
                </button>
                <button
                  type="button"
                  onClick={() => onStatus(unit.id, 'gearchiveerd')}
                  className={`px-2 py-1 ${unit.status === 'gearchiveerd' ? 'bg-[#111317] text-white' : 'text-[#555B66]'}`}
                >
                  Gearchiveerd
                </button>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const fieldClass = 'w-full border border-[#E3E5E8] bg-white px-3 py-2 text-sm outline-none focus:border-[#111317]';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-[#555B66]">{label}</span>
      {children}
    </label>
  );
}

function Photo({
  src,
  fallback,
  label,
  natural,
}: {
  src?: string;
  fallback?: string;
  label: string;
  natural?: boolean;
}) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0);
  }, [src, fallback]);
  const url = step === 0 ? src : step === 1 ? fallback : undefined;
  if (!url) {
    return (
      <div className={`flex items-center justify-center bg-[#ECEEF0] ${natural ? 'aspect-video min-h-32' : 'aspect-[16/10]'}`}>
        <span className="num text-sm">{label}</span>
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={label}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setStep((value) => value + 1)}
      className={natural ? 'h-auto w-full bg-[#ECEEF0] object-contain' : 'aspect-[16/10] w-full object-cover'}
    />
  );
}

function Kenteken({ plate }: { plate: string }) {
  return (
    <span className="inline-flex h-6 overflow-hidden border border-black/20 bg-[#F4C419] text-[11px] font-semibold text-black">
      <span className="num flex w-5 items-center justify-center bg-[#1D4ED8] text-[8px] font-bold text-white">NL</span>
      <span className="num px-1.5 leading-6">{plate}</span>
    </span>
  );
}

function RegLabel({ value }: { value: string }) {
  return <span className="num border border-[#E3E5E8] px-1.5 py-0.5 text-xs">{value}</span>;
}

function formatAdded(iso?: string): string {
  if (!iso) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  return `${match[3]}-${match[2]}-${match[1]}`;
}
