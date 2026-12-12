export interface RDWVehicle {
  kenteken: string;
  merk?: string;
  handelsbenaming?: string;
  voertuigsoort?: string;
  inrichting?: string;
  datum_eerste_toelating?: string;
  vervaldatum_apk?: string;
  eerste_kleur?: string;
  massa_rijklaar?: string;
  toegestane_maximum_massa_voertuig?: string;
  brandstof_omschrijving?: string;
}

export function normalizeKenteken(kenteken: string): string {
  return kenteken.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function formatRdwDate(yyyymmdd?: string): string {
  if (!yyyymmdd || yyyymmdd.length < 8) return '—';
  const y = yyyymmdd.slice(0, 4);
  const m = yyyymmdd.slice(4, 6);
  const d = yyyymmdd.slice(6, 8);
  return `${d}-${m}-${y}`;
}

export function yearFromRdw(yyyymmdd?: string): string {
  if (!yyyymmdd || yyyymmdd.length < 4) return '';
  return yyyymmdd.slice(0, 4);
}

export async function fetchRDWData(kenteken: string): Promise<RDWVehicle | null> {
  const normalized = normalizeKenteken(kenteken);
  if (normalized.length < 5) return null;

  const [basicRes, fuelRes] = await Promise.all([
    fetch(`https://opendata.rdw.nl/resource/m9d7-ebf2.json?kenteken=${normalized}`),
    fetch(`https://opendata.rdw.nl/resource/8ys7-d773.json?kenteken=${normalized}`),
  ]);

  if (!basicRes.ok) throw new Error('RDW niet bereikbaar');

  const basic = (await basicRes.json()) as Record<string, string>[];
  if (!Array.isArray(basic) || basic.length === 0) return null;

  const vehicle = basic[0];
  let fuel: Record<string, string> = {};
  if (fuelRes.ok) {
    const rows = (await fuelRes.json()) as Record<string, string>[];
    if (Array.isArray(rows) && rows.length > 0) fuel = rows[0];
  }

  return {
    kenteken: vehicle.kenteken,
    merk: vehicle.merk,
    handelsbenaming: vehicle.handelsbenaming,
    voertuigsoort: vehicle.voertuigsoort,
    inrichting: vehicle.inrichting,
    datum_eerste_toelating: vehicle.datum_eerste_toelating,
    vervaldatum_apk: vehicle.vervaldatum_apk,
    eerste_kleur: vehicle.eerste_kleur,
    massa_rijklaar: vehicle.massa_rijklaar,
    toegestane_maximum_massa_voertuig: vehicle.toegestane_maximum_massa_voertuig,
    brandstof_omschrijving: fuel.brandstof_omschrijving,
  };
}
