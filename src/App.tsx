import { useEffect, useState, useMemo, useCallback } from 'react';
import { Search, Moon, Sun, Star, Plus, X, Share2, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { UNITS, DISCIPLINES, REGIONS, type Unit, type Discipline, type UnitCategory } from './data/units';
import { fetchRDWData, formatDate, type RDWVehicle } from './services/rdwService';

type Theme = 'dark' | 'light';

function App() {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('theme') as Theme) || 'dark');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<UnitCategory | 'alles'>('alles');
  const [selectedDiscipline, setSelectedDiscipline] = useState<Discipline | 'alles'>('alles');
  const [selectedRegion, setSelectedRegion] = useState<string | 'alles'>('alles');
  const [selectedStatus] = useState<string | 'alles'>('alles');
  const [sortBy, setSortBy] = useState<'newest' | 'call' | 'region'>('newest');
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('favorites') || '[]'); } catch { return []; }
  });
  const [submitOpen, setSubmitOpen] = useState(false);
  const [rdwData, setRdwData] = useState<RDWVehicle | null>(null);
  const [rdwLoading, setRdwLoading] = useState(false);
  const [rdwError, setRdwError] = useState<string | null>(null);
  const [detection, setDetection] = useState<string>('');

  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('favorites', JSON.stringify(favorites));
  }, [favorites]);

  // URL deeplinking
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const unitId = params.get('unit');
    const regio = params.get('regio');
    const discipline = params.get('discipline');
    const kenteken = params.get('kenteken');

    if (unitId) {
      const unit = UNITS.find(u => u.id === unitId || u.callNumber === unitId || u.registration === unitId);
      if (unit) setSelectedUnit(unit);
    }
    if (regio) setSelectedRegion(regio);
    if (discipline && Object.keys(DISCIPLINES).includes(discipline)) {
      setSelectedDiscipline(discipline as Discipline);
    }
    if (kenteken) {
      setSearchQuery(kenteken);
      setSearchOpen(true);
    }
  }, []);

  const updateURL = useCallback((updates: Record<string, string | null>) => {
    const params = new URLSearchParams(window.location.search);
    Object.entries(updates).forEach(([k, v]) => {
      if (v) params.set(k, v);
      else params.delete(k);
    });
    const newUrl = `${window.location.pathname}${params.toString() ? '?' + params.toString() : ''}`;
    window.history.replaceState({}, '', newUrl);
  }, []);

  // Detection logic
  useEffect(() => {
    const q = searchQuery.trim().toUpperCase();
    if (!q) { setDetection(''); return; }

    const cleaned = q.replace(/[^A-Z0-9]/g, '');
    if (/^[A-Z]{1,3}\d{1,3}[A-Z]{1,3}$/.test(cleaned) || cleaned.length >= 4 && cleaned.length <= 8) {
      setDetection('Kenteken');
    } else if (/^\d{2}[- ]?\d{2,4}$/.test(q) || q.includes('OVD') || q.includes('TS')) {
      setDetection('Roepnummer');
    } else if (q.startsWith('PH-') || q.includes('LIFELINER') || q.includes('H135')) {
      setDetection('Luchtvaart');
    } else if (q.startsWith('NRV') || q.startsWith('RB-') || q.includes('RIB')) {
      setDetection('Vaartuig');
    } else {
      setDetection('Vrije zoek');
    }
  }, [searchQuery]);

  const filteredUnits = useMemo(() => {
    let result = [...UNITS];

    if (selectedCategory !== 'alles') {
      result = result.filter(u => u.category === selectedCategory);
    }
    if (selectedDiscipline !== 'alles') {
      result = result.filter(u => u.discipline === selectedDiscipline);
    }
    if (selectedRegion !== 'alles') {
      result = result.filter(u => u.region === selectedRegion);
    }
    if (selectedStatus !== 'alles') {
      result = result.filter(u => u.status === selectedStatus);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().replace(/[^a-z0-9]/g, '');
      result = result.filter(u => {
        const fields = [
          u.callNumber,
          u.plate,
          u.registration,
          u.callsign,
          u.station,
          u.brand,
          u.type,
          u.build,
          u.regionName,
          u.description,
        ].filter(Boolean).map(f => f!.toLowerCase().replace(/[^a-z0-9]/g, ''));
        return fields.some(f => f.includes(q));
      });
    }

    result.sort((a, b) => {
      if (sortBy === 'newest') return b.addedDate.localeCompare(a.addedDate);
      if (sortBy === 'call') return a.callNumber.localeCompare(b.callNumber);
      if (sortBy === 'region') return (a.region || '99').localeCompare(b.region || '99');
      return 0;
    });

    return result;
  }, [searchQuery, selectedCategory, selectedDiscipline, selectedRegion, selectedStatus, sortBy]);

  const handleSearchSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;

    const cleaned = q.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (detection === 'Kenteken' && cleaned.length >= 4) {
      setRdwLoading(true);
      setRdwError(null);
      setRdwData(null);
      try {
        const data = await fetchRDWData(cleaned);
        setRdwData(data);
        if (!data) setRdwError('Kenteken niet gevonden in RDW-database');
      } catch {
        setRdwError('Fout bij ophalen RDW-gegevens');
      } finally {
        setRdwLoading(false);
      }
    }
  };

  const openUnit = (unit: Unit) => {
    setSelectedUnit(unit);
    updateURL({ unit: unit.id });
  };

  const closeUnit = () => {
    setSelectedUnit(null);
    updateURL({ unit: null });
  };

  const toggleFavorite = (id: string) => {
    setFavorites(prev => prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id]);
  };

  const recentUpdates = [
    { date: '04-12-2026', text: 'Ambulance 04-174 en 04-201 (Regio 04 – IJsselland)', units: ['04-174', '04-201'] },
    { date: '27-11-2026', text: 'Ambulance 10-340, 10-595 en 10-815 (Regio 10 – Noord-Holland Noord)', units: ['10-340', '10-595', '10-815'] },
    { date: '23-11-2026', text: 'Grote update Regio 02 Fryslân: meerdere ambulances', units: ['02-107', '02-114', '02-133', '02-201', '02-225'] },
    { date: '26-10-2026', text: 'Brandweer (06) Dinxperlo en Gendringen (Regio 06)', units: ['06-8331', '06-8431'] },
  ];

  const stats = {
    disciplines: Object.keys(DISCIPLINES).length,
    regions: REGIONS.length,
    units: UNITS.length,
    lastUpdate: '04-12-2026',
  };

  return (
    <div className={`min-h-screen ${theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-slate-950/80 backdrop-blur-md dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brandweer text-white font-bold">HV</div>
            <div>
              <h1 className="font-bold text-lg leading-tight">Hulpdiensten Voertuigen NL</h1>
              <p className="text-xs text-slate-400">Control Room Editorial</p>
            </div>
          </div>

          <nav className="hidden items-center gap-6 md:flex text-sm">
            <a href="#overzicht" className="hover:text-signal-yellow transition">Overzicht</a>
            <a href="#disciplines" className="hover:text-signal-yellow transition">Disciplines</a>
            <a href="#regios" className="hover:text-signal-yellow transition">25 Veiligheidsregio's</a>
            <a href="#archief" className="hover:text-signal-yellow transition">Archief</a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm hover:bg-white/10"
            >
              <Search className="h-4 w-4" />
              <span className="hidden sm:inline">Zoek kenteken / nummer...</span>
              <kbd className="hidden sm:inline rounded bg-white/10 px-1.5 text-xs">⌘K</kbd>
            </button>
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="rounded-lg p-2 hover:bg-white/10"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <button
              onClick={() => setSubmitOpen(true)}
              className="flex items-center gap-1 rounded-lg bg-signal-yellow px-3 py-1.5 text-sm font-medium text-slate-950 hover:bg-yellow-400"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Spot insturen</span>
            </button>
            <div className="flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-sm">
              <Star className="h-4 w-4 text-signal-yellow" />
              <span>{favorites.length}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section id="overzicht" className="relative overflow-hidden border-b border-white/10 bg-gradient-to-b from-slate-900 to-slate-950 px-4 py-16 md:py-24">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="font-bold text-4xl md:text-5xl tracking-tight">
            Het Nederlandse <span className="text-signal-yellow">Hulpdiensten</span> Archief
          </h2>
          <p className="mt-4 text-lg text-slate-400">
            Zoek in voertuigen, vaartuigen en luchtvaartuigen van Nederlandse hulpdiensten — op roepnummer, kenteken of registratie.
          </p>

          {/* Omnisearch */}
          <form onSubmit={handleSearchSubmit} className="mt-8 relative">
            <div className="relative mx-auto max-w-2xl">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Kenteken, roepnummer, PH-registratie, NRV..."
                className="w-full rounded-2xl border border-white/10 bg-slate-900/80 py-4 pl-12 pr-32 text-lg shadow-2xl backdrop-blur focus:border-signal-yellow focus:outline-none"
              />
              {detection && (
                <span className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-signal-yellow/20 px-3 py-1 text-xs font-medium text-signal-yellow">
                  {detection}
                </span>
              )}
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {['Alles', 'Voertuigen', 'Vaartuigen', 'Luchtvaartuigen', 'Live RDW-check'].map(tab => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    if (tab === 'Voertuigen') setSelectedCategory('voertuig');
                    else if (tab === 'Vaartuigen') setSelectedCategory('vaartuig');
                    else if (tab === 'Luchtvaartuigen') setSelectedCategory('luchtvaartuig');
                    else if (tab === 'Live RDW-check') { setSearchQuery('AB-123-C'); handleSearchSubmit(); }
                    else setSelectedCategory('alles');
                  }}
                  className="rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-sm hover:bg-white/10"
                >
                  {tab}
                </button>
              ))}
            </div>
          </form>

          {/* Quick examples */}
          <div className="mt-6 flex flex-wrap justify-center gap-2 text-sm">
            {['04-174', 'PH-DOC', 'NRV-431', 'AB-123-C'].map(ex => (
              <button
                key={ex}
                onClick={() => { setSearchQuery(ex); setSearchOpen(true); }}
                className="rounded-lg bg-white/5 px-3 py-1 hover:bg-white/10"
              >
                {ex}
              </button>
            ))}
          </div>

          {/* Stats */}
          <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">
            <Stat label="Disciplines" value={stats.disciplines} />
            <Stat label="Veiligheidsregio's" value={stats.regions} />
            <Stat label="Gearchiveerde eenheden" value={stats.units} />
            <Stat label="Laatste update" value={stats.lastUpdate} />
          </div>
        </div>
      </section>

      {/* Recent Feed */}
      <section className="border-b border-white/10 bg-slate-900/50 px-4 py-6">
        <div className="mx-auto max-w-7xl">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">Recent toegevoegd</h3>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {recentUpdates.map((update, i) => (
              <button
                key={i}
                onClick={() => {
                  setSearchQuery(update.units[0]);
                  setSelectedCategory('alles');
                  setSelectedDiscipline('alles');
                  setSelectedRegion('alles');
                }}
                className="min-w-[280px] rounded-xl border border-white/10 bg-slate-900 p-4 text-left hover:border-signal-yellow/50 transition"
              >
                <div className="text-xs font-mono text-signal-yellow">{update.date}</div>
                <div className="mt-1 text-sm">{update.text}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Disciplines */}
      <section id="disciplines" className="px-4 py-12">
        <div className="mx-auto max-w-7xl">
          <h3 className="mb-6 text-2xl font-bold">Alle 10 Disciplines</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Object.entries(DISCIPLINES).map(([key, d]) => {
              const count = UNITS.filter(u => u.discipline === key).length;
              return (
                <button
                  key={key}
                  onClick={() => {
                    setSelectedDiscipline(key as Discipline);
                    setSelectedCategory('alles');
                    document.getElementById('archief')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="group rounded-2xl border border-white/10 bg-slate-900 p-5 text-left hover:border-white/20 transition"
                  style={{ borderTopColor: d.color, borderTopWidth: 3 }}
                >
                  <div className="text-lg font-semibold">{d.name}</div>
                  <div className="mt-1 text-sm text-slate-400">{d.description}</div>
                  <div className="mt-3 font-mono text-2xl" style={{ color: d.color }}>{count}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Regions */}
      <section id="regios" className="border-t border-white/10 bg-slate-900/30 px-4 py-12">
        <div className="mx-auto max-w-7xl">
          <h3 className="mb-6 text-2xl font-bold">25 Veiligheidsregio's</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
            {REGIONS.map(r => (
              <button
                key={r.code}
                onClick={() => {
                  setSelectedRegion(r.code);
                  document.getElementById('archief')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`rounded-lg border px-3 py-2 text-left text-sm transition ${
                  selectedRegion === r.code
                    ? 'border-signal-yellow bg-signal-yellow/10'
                    : 'border-white/10 hover:border-white/20'
                }`}
              >
                <span className="font-mono text-signal-yellow">{r.code}</span> {r.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Archive */}
      <section id="archief" className="px-4 py-12">
        <div className="mx-auto max-w-7xl">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-2xl font-bold">Archief & Spottersgalerij</h3>
            <div className="text-sm text-slate-400">{filteredUnits.length} eenheden</div>
          </div>

          {/* Filters */}
          <div className="mb-6 flex flex-wrap gap-2">
            <select
              value={selectedCategory}
              onChange={e => setSelectedCategory(e.target.value as any)}
              className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="alles">Alle categorieën</option>
              <option value="voertuig">Voertuigen</option>
              <option value="vaartuig">Vaartuigen</option>
              <option value="luchtvaartuig">Luchtvaartuigen</option>
            </select>
            <select
              value={selectedDiscipline}
              onChange={e => setSelectedDiscipline(e.target.value as any)}
              className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="alles">Alle disciplines</option>
              {Object.entries(DISCIPLINES).map(([k, d]) => (
                <option key={k} value={k}>{d.name}</option>
              ))}
            </select>
            <select
              value={selectedRegion}
              onChange={e => setSelectedRegion(e.target.value)}
              className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="alles">Alle regio's</option>
              {REGIONS.map(r => (
                <option key={r.code} value={r.code}>{r.code} {r.name}</option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="newest">Nieuwst toegevoegd</option>
              <option value="call">Roepnummer A-Z</option>
              <option value="region">Regio 01-25</option>
            </select>
          </div>

          {/* Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredUnits.map(unit => (
              <UnitCard
                key={unit.id}
                unit={unit}
                isFavorite={favorites.includes(unit.id)}
                onToggleFavorite={() => toggleFavorite(unit.id)}
                onClick={() => openUnit(unit)}
              />
            ))}
          </div>

          {filteredUnits.length === 0 && (
            <div className="py-20 text-center text-slate-400">Geen eenheden gevonden voor deze filters.</div>
          )}
        </div>
      </section>

      {/* Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/60 p-4 pt-20 backdrop-blur-sm" onClick={() => setSearchOpen(false)}>
          <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Universele Zoekmachine</h3>
              <button onClick={() => setSearchOpen(false)}><X /></button>
            </div>
            <form onSubmit={handleSearchSubmit}>
              <input
                autoFocus
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Typ kenteken, roepnummer, PH-..., NRV..."
                className="w-full rounded-xl border border-white/10 bg-slate-800 px-4 py-3 text-lg focus:border-signal-yellow focus:outline-none"
              />
              {detection && <div className="mt-2 text-sm text-signal-yellow">Gedetecteerd: {detection}</div>}
            </form>

            {/* RDW Result */}
            {rdwLoading && (
              <div className="mt-6 flex items-center gap-2 text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin" /> Laden van RDW-gegevens...
              </div>
            )}
            {rdwError && (
              <div className="mt-6 flex items-center gap-2 rounded-lg bg-red-500/10 p-4 text-red-400">
                <AlertCircle className="h-5 w-5" /> {rdwError}
              </div>
            )}
            {rdwData && (
              <div className="mt-6 rounded-xl border border-white/10 bg-slate-800 p-5">
                <h4 className="mb-4 flex items-center gap-2 font-semibold text-signal-yellow">
                  <CheckCircle className="h-5 w-5" /> Live RDW Technische Kaart
                </h4>
                <div className="grid gap-3 text-sm md:grid-cols-2">
                  <Info label="Merk & Type" value={`${rdwData.merk || '—'} ${rdwData.handelsbenaming || ''}`} />
                  <Info label="Voertuigsoort" value={rdwData.voertuigsoort || '—'} />
                  <Info label="Inrichting" value={rdwData.inrichting || '—'} />
                  <Info label="Eerste toelating" value={formatDate(rdwData.datum_eerste_toelating)} />
                  <Info label="APK-verval" value={formatDate(rdwData.vervaldatum_apk)} />
                  <Info label="Kleur" value={rdwData.eerste_kleur || '—'} />
                  <Info label="Brandstof" value={rdwData.brandstof_omschrijving || '—'} />
                  <Info label="Vermogen" value={rdwData.vermogen_massarijklaar ? `${rdwData.vermogen_massarijklaar} kW` : '—'} />
                </div>
              </div>
            )}

            {/* Search results preview */}
            {searchQuery && filteredUnits.length > 0 && (
              <div className="mt-6 max-h-64 overflow-y-auto">
                <div className="text-xs uppercase text-slate-500 mb-2">Archief resultaten</div>
                {filteredUnits.slice(0, 5).map(u => (
                  <button
                    key={u.id}
                    onClick={() => { openUnit(u); setSearchOpen(false); }}
                    className="flex w-full items-center justify-between rounded-lg p-2 text-left hover:bg-white/5"
                  >
                    <span className="font-mono">{u.callNumber}</span>
                    <span className="text-sm text-slate-400">{DISCIPLINES[u.discipline].name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Unit Modal */}
      {selectedUnit && (
        <UnitModal
          unit={selectedUnit}
          isFavorite={favorites.includes(selectedUnit.id)}
          onToggleFavorite={() => toggleFavorite(selectedUnit.id)}
          onClose={closeUnit}
          onShare={() => {
            const url = `${window.location.origin}?unit=${selectedUnit.id}`;
            navigator.clipboard.writeText(url);
            alert('Link gekopieerd!');
          }}
        />
      )}

      {/* Submit Modal */}
      {submitOpen && (
        <SubmitModal onClose={() => setSubmitOpen(false)} />
      )}

      <footer className="border-t border-white/10 py-8 text-center text-sm text-slate-500">
        Hulpdiensten Voertuigen NL — Moderne upgrade 2027 • Data gebaseerd op openbare bronnen en community-bijdragen
      </footer>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/50 p-4">
      <div className="font-mono text-2xl font-semibold text-signal-yellow">{value}</div>
      <div className="text-xs text-slate-400">{label}</div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}

function UnitCard({ unit, isFavorite, onToggleFavorite, onClick }: {
  unit: Unit;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onClick: () => void;
}) {
  const d = DISCIPLINES[unit.discipline];
  return (
    <div className="group overflow-hidden rounded-2xl border border-white/10 bg-slate-900 transition hover:border-white/20">
      <div className="relative aspect-[16/10] bg-slate-800" onClick={onClick}>
        <FallbackVisual unit={unit} />
        <button
          onClick={(e) => { e.stopPropagation(); onToggleFavorite(); }}
          className="absolute right-3 top-3 rounded-full bg-black/50 p-1.5 backdrop-blur hover:bg-black/70"
        >
          <Star className={`h-4 w-4 ${isFavorite ? 'fill-signal-yellow text-signal-yellow' : 'text-white'}`} />
        </button>
      </div>
      <div className="p-4" onClick={onClick}>
        <div className="flex items-center justify-between">
          <span className="font-mono text-lg font-semibold">{unit.callNumber}</span>
          {unit.plate && <PlateBadge plate={unit.plate} />}
          {unit.registration && <span className="rounded bg-slate-800 px-2 py-0.5 text-xs font-mono">{unit.registration}</span>}
        </div>
        <div className="mt-1 text-sm text-slate-400">{d.name}{unit.station ? ` • ${unit.station}` : ''}</div>
        <div className="mt-2 text-xs text-slate-500">{unit.brand} {unit.type}</div>
      </div>
    </div>
  );
}

function PlateBadge({ plate }: { plate: string }) {
  return (
    <div className="flex h-6 items-center overflow-hidden rounded border border-black/20 bg-plate text-[11px] font-mono font-bold text-black">
      <div className="flex h-full w-4 items-center justify-center bg-blue-700 text-[8px] font-bold text-white">NL</div>
      <div className="px-1.5">{plate}</div>
    </div>
  );
}

function FallbackVisual({ unit }: { unit: Unit }) {
  const color = DISCIPLINES[unit.discipline].color;
  return (
    <div className="flex h-full w-full items-center justify-center" style={{ background: `linear-gradient(135deg, ${color}15, transparent)` }}>
      <div className="text-center">
        <div className="font-mono text-3xl font-bold" style={{ color }}>{unit.callNumber}</div>
        <div className="mt-1 text-xs uppercase tracking-widest text-slate-500">{unit.category}</div>
      </div>
    </div>
  );
}

function UnitModal({ unit, isFavorite, onToggleFavorite, onClose, onShare }: {
  unit: Unit;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onClose: () => void;
  onShare: () => void;
}) {
  const d = DISCIPLINES[unit.discipline];
  const [rdw, setRdw] = useState<RDWVehicle | null>(null);
  const [loading, setLoading] = useState(false);

  const loadRDW = async () => {
    if (!unit.plate) return;
    setLoading(true);
    try {
      const data = await fetchRDWData(unit.plate);
      setRdw(data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/10 bg-slate-900 shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="relative aspect-[16/10] bg-slate-800">
          <FallbackVisual unit={unit} />
          <button onClick={onClose} className="absolute right-4 top-4 rounded-full bg-black/50 p-2"><X /></button>
        </div>
        <div className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="font-mono text-3xl font-bold">{unit.callNumber}</div>
              <div className="mt-1 text-signal-yellow">{d.name}</div>
            </div>
            <div className="flex gap-2">
              <button onClick={onToggleFavorite} className="rounded-lg border border-white/10 p-2 hover:bg-white/5">
                <Star className={`h-5 w-5 ${isFavorite ? 'fill-signal-yellow text-signal-yellow' : ''}`} />
              </button>
              <button onClick={onShare} className="rounded-lg border border-white/10 p-2 hover:bg-white/5">
                <Share2 className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="mt-6 grid gap-4 text-sm md:grid-cols-2">
            <Info label="Categorie" value={unit.category} />
            <Info label="Status" value={unit.status} />
            {unit.region && <Info label="Regio" value={`${unit.region} ${unit.regionName}`} />}
            {unit.station && <Info label="Standplaats" value={unit.station} />}
            {unit.brand && <Info label="Merk & Type" value={`${unit.brand} ${unit.type || ''}`} />}
            {unit.build && <Info label="Opbouw" value={unit.build} />}
            {unit.plate && <Info label="Kenteken" value={unit.plate} />}
            {unit.registration && <Info label="Registratie" value={unit.registration} />}
            {unit.callsign && <Info label="Callsign" value={unit.callsign} />}
            <Info label="Toegevoegd" value={unit.addedDate} />
          </div>

          {unit.plate && (
            <div className="mt-6">
              <button
                onClick={loadRDW}
                disabled={loading}
                className="rounded-lg bg-signal-yellow px-4 py-2 text-sm font-medium text-slate-950 hover:bg-yellow-400 disabled:opacity-50"
              >
                {loading ? 'Laden...' : 'Live RDW ophalen'}
              </button>
              {rdw && (
                <div className="mt-4 rounded-xl border border-white/10 bg-slate-800 p-4">
                  <div className="grid gap-2 text-sm md:grid-cols-2">
                    <Info label="Merk" value={rdw.merk || '—'} />
                    <Info label="Handelsbenaming" value={rdw.handelsbenaming || '—'} />
                    <Info label="Eerste toelating" value={formatDate(rdw.datum_eerste_toelating)} />
                    <Info label="APK" value={formatDate(rdw.vervaldatum_apk)} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SubmitModal({ onClose }: { onClose: () => void }) {
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setTimeout(onClose, 2000);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6" onClick={e => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">Spot of wijziging insturen</h3>
          <button onClick={onClose}><X /></button>
        </div>
        {submitted ? (
          <div className="py-8 text-center">
            <CheckCircle className="mx-auto h-12 w-12 text-green-500" />
            <p className="mt-4">Bedankt! Je inzending is ontvangen.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <input required placeholder="Roepnummer / Registratie" className="w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-sm" />
            <input placeholder="Kenteken (indien van toepassing)" className="w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-sm" />
            <select className="w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-sm">
              {Object.values(DISCIPLINES).map(d => <option key={d.name}>{d.name}</option>)}
            </select>
            <select className="w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-sm">
              {REGIONS.map(r => <option key={r.code}>{r.code} {r.name}</option>)}
            </select>
            <textarea placeholder="Extra informatie" rows={3} className="w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-sm" />
            <button type="submit" className="w-full rounded-lg bg-signal-yellow py-2.5 font-medium text-slate-950 hover:bg-yellow-400">
              Insturen
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default App;
