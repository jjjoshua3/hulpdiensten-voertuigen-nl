export interface RDWVehicle {
  kenteken: string;
  merk?: string;
  handelsbenaming?: string;
  voertuigsoort?: string;
  inrichting?: string;
  datum_eerste_toelating?: string;
  vervaldatum_apk?: string;
  eerste_kleur?: string;
  wam_verzekerd?: string;
  massa_rijklaar?: string;
  toegestane_maximum_massa_voertuig?: string;
  aantal_cilinders?: string;
  cilinderinhoud?: string;
  vermogen_massarijklaar?: string;
  brandstof_omschrijving?: string;
  emissiecode_omschrijving?: string;
  co2_uitstoot_gecombineerd?: string;
}

const normalizeKenteken = (kenteken: string): string => {
  return kenteken.toUpperCase().replace(/[^A-Z0-9]/g, '');
};

export const fetchRDWData = async (kenteken: string): Promise<RDWVehicle | null> => {
  const normalized = normalizeKenteken(kenteken);
  if (!normalized || normalized.length < 4) return null;

  try {
    const [basicRes, fuelRes] = await Promise.all([
      fetch(`https://opendata.rdw.nl/resource/m9d7-ebf2.json?kenteken=${normalized}`),
      fetch(`https://opendata.rdw.nl/resource/8ys7-d773.json?kenteken=${normalized}`),
    ]);

    if (!basicRes.ok) throw new Error('RDW basis ophalen mislukt');

    const basic = await basicRes.json();
    if (!Array.isArray(basic) || basic.length === 0) return null;

    const vehicle = basic[0] as any;

    let fuelData: any = {};
    if (fuelRes.ok) {
      const fuel = await fuelRes.json();
      if (Array.isArray(fuel) && fuel.length > 0) {
        fuelData = fuel[0];
      }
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
      wam_verzekerd: vehicle.wam_verzekerd,
      massa_rijklaar: vehicle.massa_rijklaar,
      toegestane_maximum_massa_voertuig: vehicle.toegestane_maximum_massa_voertuig,
      aantal_cilinders: vehicle.aantal_cilinders,
      cilinderinhoud: vehicle.cilinderinhoud,
      vermogen_massarijklaar: vehicle.vermogen_massarijklaar,
      brandstof_omschrijving: fuelData.brandstof_omschrijving,
      emissiecode_omschrijving: fuelData.emissiecode_omschrijving,
      co2_uitstoot_gecombineerd: fuelData.co2_uitstoot_gecombineerd,
    };
  } catch (error) {
    console.error('RDW fetch error:', error);
    throw error;
  }
};

export const formatDate = (yyyymmdd?: string): string => {
  if (!yyyymmdd || yyyymmdd.length !== 8) return '—';
  return `${yyyymmdd.slice(6, 8)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(0, 4)}`;
};
