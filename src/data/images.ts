import type { DisciplineId } from './units';

/** Echte foto's van hulpdienstenvoertuigennl.nl, lokaal opgeslagen. */
export const DISCIPLINE_IMAGES: Record<DisciplineId, string> = {
  ambulances: '/images/hulpdiensten/disciplines/ambulances.jpg',
  brandweer: '/images/hulpdiensten/disciplines/brandweer.jpg',
  veiligheidsregio: '/images/hulpdiensten/disciplines/veiligheidsregio.jpg',
  orgaandonatie: '/images/hulpdiensten/disciplines/orgaandonatie.jpg',
  sanquin: '/images/hulpdiensten/disciplines/sanquin.jpg',
  lifeliners: '/images/hulpdiensten/disciplines/lifeliners.jpg',
  'medic-mobility': '/images/hulpdiensten/disciplines/medic-mobility.jpg',
  evenementen: '/images/hulpdiensten/disciplines/evenementen.jpg',
  prorail: '/images/hulpdiensten/disciplines/prorail.jpg',
  reddingsbrigade: '/images/hulpdiensten/disciplines/reddingsbrigade.jpg',
};

/** Alleen foto's waarvan de bestandsnaam op de bronsite het nummer bevestigt. */
export const UNIT_IMAGES: Record<string, string> = {
  '06-185': '/images/hulpdiensten/units/06-185.jpg',
  '07-126': '/images/hulpdiensten/units/07-126.jpg',
  '01-0194': '/images/hulpdiensten/units/01-0194.jpg',
  '09-9297': '/images/hulpdiensten/units/09-9297.jpg',
  '10-6598': '/images/hulpdiensten/units/10-6598.jpg',
  '11-0205': '/images/hulpdiensten/units/11-0205.jpg',
  '13-0091': '/images/hulpdiensten/units/13-0091.jpg',
  'PH-OOP': '/images/hulpdiensten/units/PH-OOP.jpg',
};

export function imageForUnit(id: string): string | undefined {
  return UNIT_IMAGES[id];
}
