export type Category = 'voertuig' | 'vaartuig' | 'luchtvaartuig';

export type DisciplineId =
  | 'ambulances'
  | 'brandweer'
  | 'veiligheidsregio'
  | 'orgaandonatie'
  | 'sanquin'
  | 'lifeliners'
  | 'medic-mobility'
  | 'evenementen'
  | 'prorail'
  | 'reddingsbrigade';

export type UnitStatus = 'actief' | 'gearchiveerd';

export interface Unit {
  id: string;
  callNumber: string;
  category: Category;
  discipline: DisciplineId;
  region?: string;
  regionName?: string;
  station?: string;
  plate?: string;
  registration?: string;
  brand?: string;
  type?: string;
  build?: string;
  year?: string;
  status: UnitStatus;
  addedDate?: string;
  note?: string;
  role?: string;
  title?: string;
  built?: string;
  builder?: string;
  period?: string;
  image?: string;
  imageFull?: string;
}

export const DISCIPLINES: { id: DisciplineId; name: string }[] = [
  { id: 'ambulances', name: 'Ambulances' },
  { id: 'brandweer', name: 'Brandweer' },
  { id: 'veiligheidsregio', name: 'Veiligheidsregio' },
  { id: 'orgaandonatie', name: 'Orgaandonatie voertuigen' },
  { id: 'sanquin', name: 'Sanquin Bloedvoorziening' },
  { id: 'lifeliners', name: 'Lifeliners - MMT' },
  { id: 'medic-mobility', name: 'Medic Mobility Service' },
  { id: 'evenementen', name: 'Evenementen Ambulance' },
  { id: 'prorail', name: 'ProRail Incidentenbestrijding' },
  { id: 'reddingsbrigade', name: 'Reddingsbrigade Nederland' },
];

export const REGIONS: { code: string; name: string }[] = [
  { code: '01', name: 'Groningen' },
  { code: '02', name: 'Fryslân' },
  { code: '03', name: 'Drenthe' },
  { code: '04', name: 'IJsselland' },
  { code: '05', name: 'Twente' },
  { code: '06', name: 'Noord- en Oost-Gelderland' },
  { code: '07', name: 'Gelderland-Midden' },
  { code: '08', name: 'Gelderland-Zuid' },
  { code: '09', name: 'Utrecht' },
  { code: '10', name: 'Noord-Holland Noord' },
  { code: '11', name: 'Zaanstreek-Waterland' },
  { code: '12', name: 'Kennemerland' },
  { code: '13', name: 'Amsterdam-Amstelland' },
  { code: '14', name: 'Gooi en Vechtstreek' },
  { code: '15', name: 'Haaglanden' },
  { code: '16', name: 'Hollands Midden' },
  { code: '17', name: 'Rotterdam-Rijnmond' },
  { code: '18', name: 'Zuid-Holland Zuid' },
  { code: '19', name: 'Zeeland' },
  { code: '20', name: 'Midden- en West-Brabant' },
  { code: '21', name: 'Brabant-Noord' },
  { code: '22', name: 'Brabant-Zuidoost' },
  { code: '23', name: 'Limburg-Noord' },
  { code: '24', name: 'Zuid-Limburg' },
  { code: '25', name: 'Flevoland' },
];

export function regionName(code?: string): string | undefined {
  return REGIONS.find((r) => r.code === code)?.name;
}

export function disciplineName(id: DisciplineId): string {
  return DISCIPLINES.find((d) => d.id === id)?.name ?? id;
}

const FRYSLAN = [
  '02-107', '02-114', '02-117', '02-119', '02-121', '02-127', '02-129', '02-131',
  '02-133', '02-138', '02-139', '02-141', '02-142', '02-143', '02-144', '02-145',
  '02-201', '02-205', '02-220', '02-223', '02-225',
];

function ambulance(call: string, region: string, added: string, extra: Partial<Unit> = {}): Unit {
  return {
    id: call,
    callNumber: call,
    category: 'voertuig',
    discipline: 'ambulances',
    region,
    regionName: regionName(region),
    status: 'actief',
    addedDate: added,
    ...extra,
  };
}

export const SEED_UNITS: Unit[] = [
  ambulance('04-174', '04', '2026-12-04', { station: 'IJsselland' }),
  ambulance('04-201', '04', '2026-12-04', { station: 'IJsselland' }),
  ambulance('10-340', '10', '2026-11-27'),
  ambulance('10-595', '10', '2026-11-27'),
  ambulance('10-815', '10', '2026-11-27'),
  ...FRYSLAN.map((call) => ambulance(call, '02', '2026-11-23')),

  ambulance('13-101', '13', '2026-01-12', {
    station: 'Van der Madeweg (Amsterdam)',
    plate: 'N-549-SL',
    build: 'Visser Leeuwarden',
    year: '2021',
  }),
  ambulance('15-101', '15', '2026-06-24', {
    station: 'Waldorpstraat (Den Haag)',
    plate: 'HTV-54-K',
    build: 'Wietmarscher',
    year: '2025',
  }),
  ambulance('21-101', '21', '2026-05-29', {
    station: "'s-Hertogenbosch",
    plate: 'Z-688-RH',
    build: 'Wietmarscher',
    year: '2024',
  }),
  ambulance('22-101', '22', '2026-01-11', {
    station: 'Eindhoven-Noord',
    plate: 'N-313-XS',
    build: 'Visser Leeuwarden',
    year: '2022',
  }),
  ambulance('06-185', '06', '2025-09-01', { note: 'Foto van hulpdienstenvoertuigennl.nl' }),
  ambulance('07-126', '07', '2025-08-14', { note: 'Foto van hulpdienstenvoertuigennl.nl' }),

  {
    id: '06-8331',
    callNumber: '06-8331',
    category: 'voertuig',
    discipline: 'brandweer',
    region: '06',
    regionName: 'Noord- en Oost-Gelderland',
    station: 'Dinxperlo',
    note: 'Tankautospuit',
    status: 'actief',
    addedDate: '2026-10-26',
  },
  {
    id: '06-8431',
    callNumber: '06-8431',
    category: 'voertuig',
    discipline: 'brandweer',
    region: '06',
    regionName: 'Noord- en Oost-Gelderland',
    station: 'Gendringen',
    note: 'Tankautospuit / hulpverlening',
    status: 'actief',
    addedDate: '2026-10-26',
  },
  {
    id: '17-0131',
    callNumber: '17-0131',
    category: 'voertuig',
    discipline: 'brandweer',
    region: '17',
    regionName: 'Rotterdam-Rijnmond',
    station: 'Rotterdam',
    note: 'Tankautospuit',
    status: 'actief',
    addedDate: '2026-09-15',
  },

  {
    id: '01-0194',
    callNumber: '01-0194',
    category: 'voertuig',
    discipline: 'veiligheidsregio',
    region: '01',
    regionName: 'Groningen',
    status: 'actief',
    addedDate: '2025-11-02',
  },
  {
    id: '09-9297',
    callNumber: '09-9297',
    category: 'voertuig',
    discipline: 'veiligheidsregio',
    region: '09',
    regionName: 'Utrecht',
    status: 'actief',
    addedDate: '2025-10-18',
  },
  {
    id: '10-6598',
    callNumber: '10-6598',
    category: 'voertuig',
    discipline: 'veiligheidsregio',
    region: '10',
    regionName: 'Noord-Holland Noord',
    status: 'actief',
    addedDate: '2025-10-04',
  },
  {
    id: '11-0205',
    callNumber: '11-0205',
    category: 'voertuig',
    discipline: 'veiligheidsregio',
    region: '11',
    regionName: 'Zaanstreek-Waterland',
    status: 'actief',
    addedDate: '2025-09-22',
  },
  {
    id: '13-0091',
    callNumber: '13-0091',
    category: 'voertuig',
    discipline: 'veiligheidsregio',
    region: '13',
    regionName: 'Amsterdam-Amstelland',
    status: 'actief',
    addedDate: '2025-09-09',
  },
  {
    id: '04-801',
    callNumber: '04-801',
    category: 'voertuig',
    discipline: 'veiligheidsregio',
    region: '04',
    regionName: 'IJsselland',
    station: 'Zwolle',
    note: 'OVD-G',
    status: 'actief',
    addedDate: '2026-06-10',
  },

  {
    id: 'NTS-01',
    callNumber: 'NTS-01',
    category: 'voertuig',
    discipline: 'orgaandonatie',
    station: 'Landelijk',
    note: 'Orgaantransport',
    status: 'actief',
    addedDate: '2026-02-10',
  },
  {
    id: 'NTS-02',
    callNumber: 'NTS-02',
    category: 'voertuig',
    discipline: 'orgaandonatie',
    station: 'Landelijk',
    note: 'Orgaantransport',
    status: 'actief',
    addedDate: '2026-02-10',
  },

  {
    id: 'SAN-01',
    callNumber: 'SAN-01',
    category: 'voertuig',
    discipline: 'sanquin',
    station: 'Amsterdam',
    note: 'Spoeddistributie',
    status: 'actief',
    addedDate: '2026-04-05',
  },
  {
    id: 'SAN-02',
    callNumber: 'SAN-02',
    category: 'voertuig',
    discipline: 'sanquin',
    station: 'Nijmegen',
    note: 'Spoeddistributie',
    status: 'actief',
    addedDate: '2026-04-05',
  },

  {
    id: 'PH-TTR',
    callNumber: 'Lifeliner 1',
    category: 'luchtvaartuig',
    discipline: 'lifeliners',
    registration: 'PH-TTR',
    station: 'Amsterdam VUmc',
    brand: 'Airbus',
    type: 'H135',
    year: '2019',
    note: 'ANWB Medical Air Assistance',
    status: 'actief',
    addedDate: '2026-01-15',
  },
  {
    id: 'PH-DOC',
    callNumber: 'Lifeliner 3',
    category: 'luchtvaartuig',
    discipline: 'lifeliners',
    registration: 'PH-DOC',
    station: 'Volkel',
    brand: 'Airbus',
    type: 'H135',
    year: '2019',
    note: 'ANWB Medical Air Assistance',
    status: 'actief',
    addedDate: '2026-01-15',
  },
  {
    id: 'PH-LLN',
    callNumber: 'Lifeliner',
    category: 'luchtvaartuig',
    discipline: 'lifeliners',
    registration: 'PH-LLN',
    brand: 'Airbus',
    type: 'H135',
    year: '2020',
    note: 'ANWB Medical Air Assistance',
    status: 'actief',
    addedDate: '2026-01-15',
  },
  {
    id: 'PH-UMC',
    callNumber: 'Lifeliner',
    category: 'luchtvaartuig',
    discipline: 'lifeliners',
    registration: 'PH-UMC',
    brand: 'Airbus',
    type: 'H135',
    year: '2020',
    note: 'ANWB Medical Air Assistance',
    status: 'actief',
    addedDate: '2026-01-15',
  },
  {
    id: 'PH-OOP',
    callNumber: 'Medic 01',
    category: 'luchtvaartuig',
    discipline: 'lifeliners',
    registration: 'PH-OOP',
    station: 'Waddeneilanden',
    year: '2015',
    note: 'Waddenhelikopter, ANWB Medical Air Assistance',
    status: 'actief',
    addedDate: '2026-02-11',
  },

  {
    id: 'MM-01',
    callNumber: 'MM-01',
    category: 'voertuig',
    discipline: 'medic-mobility',
    station: 'Landelijk',
    status: 'actief',
    addedDate: '2026-08-12',
  },
  {
    id: 'MM-02',
    callNumber: 'MM-02',
    category: 'voertuig',
    discipline: 'medic-mobility',
    station: 'Landelijk',
    status: 'actief',
    addedDate: '2026-08-12',
  },

  {
    id: 'EMS-01',
    callNumber: 'EMS-01',
    category: 'voertuig',
    discipline: 'evenementen',
    station: 'Evenementen',
    status: 'actief',
    addedDate: '2026-09-01',
  },
  {
    id: 'EMS-02',
    callNumber: 'EMS-02',
    category: 'voertuig',
    discipline: 'evenementen',
    station: 'Evenementen',
    status: 'actief',
    addedDate: '2026-09-01',
  },

  {
    id: 'PR-01',
    callNumber: 'PR-01',
    category: 'voertuig',
    discipline: 'prorail',
    station: 'Utrecht',
    brand: 'Mercedes-Benz',
    type: 'Unimog',
    note: 'Rail-wegvoertuig',
    status: 'actief',
    addedDate: '2026-03-01',
  },
  {
    id: 'OVD-S',
    callNumber: 'OVD-S',
    category: 'voertuig',
    discipline: 'prorail',
    station: 'Amersfoort',
    note: 'Officier van dienst spoor',
    status: 'actief',
    addedDate: '2026-03-01',
  },

  {
    id: 'NRV-431',
    callNumber: 'NRV-431',
    category: 'vaartuig',
    discipline: 'reddingsbrigade',
    registration: 'NRV-431',
    brand: 'Tinn-Silver',
    type: '550',
    note: 'Reddingsboot',
    status: 'actief',
    addedDate: '2026-07-01',
  },
  {
    id: 'RB-15-01',
    callNumber: 'RB-15-01',
    category: 'vaartuig',
    discipline: 'reddingsbrigade',
    registration: 'RB-15-01',
    station: 'Scheveningen',
    type: 'RIB',
    status: 'actief',
    addedDate: '2026-06-15',
  },
  {
    id: 'RB-19-14',
    callNumber: 'RB-19-14',
    category: 'voertuig',
    discipline: 'reddingsbrigade',
    region: '19',
    regionName: 'Zeeland',
    station: 'Zeeland',
    note: 'Kusthulpverleningsvoertuig',
    status: 'actief',
    addedDate: '2026-05-20',
  },
];

export interface UpdateLine {
  date: string;
  label: string;
  calls: string[];
  region?: string;
}

export const UPDATES: UpdateLine[] = [
  {
    date: '04-12-2026',
    label: 'Ambulance',
    calls: ['04-174', '04-201'],
    region: '04',
  },
  {
    date: '27-11-2026',
    label: 'Ambulance',
    calls: ['10-340', '10-595', '10-815'],
    region: '10',
  },
  {
    date: '23-11-2026',
    label: 'Ambulance Regio 02 Fryslân',
    calls: FRYSLAN,
    region: '02',
  },
  {
    date: '26-10-2026',
    label: 'Brandweer 06 Dinxperlo en Gendringen',
    calls: ['06-8331', '06-8431'],
    region: '06',
  },
];
