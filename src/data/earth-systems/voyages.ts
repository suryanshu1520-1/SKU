/**
 * "Sail it yourself" voyages. Dates and history are from pages opened on 18 Dec 2026
 * (sources.ts). Coordinates are standard geographic values, set a little offshore so the
 * ship starts and ends at sea. The winds are real monthly means; the boat is a game rule.
 */

export interface VoyagePoint {
  name: string;
  lat: number;
  lon: number;
}

export interface VoyageMission {
  id: string;
  title: string;
  question: string;
  start: VoyagePoint;
  target: VoyagePoint & { radiusKm: number };
  startMonth: number;
  startHeading: number;
  /** Where the camera looks when the voyage begins. */
  view: { lat: number; lon: number };
  /** Wind arrows are drawn over this box: [latMin, latMax, lonMin, lonMax]. */
  windBox: [number, number, number, number];
  brief: string;
  hintAfterDays: number;
  hint: string;
  revealTitle: string;
  /**
   * The open-ocean loop the lesson is about: did the wake pass through this box?
   * [latMin, latMax, lonMin, lonMax]. Missions without one are about the season, not the route.
   */
  loopBox?: [number, number, number, number];
  /** Shown instead of revealTitle when the ship arrived without making the loop. */
  hardWayTitle?: string;
  hardWay?: string;
  reveal: string[];
  sources: string[];
}

export const VOYAGES: VoyageMission[] = [
  {
    id: 'home_from_mina',
    title: 'Home from the Gold Coast',
    question: 'Lisbon is due north. Why won’t the ship go there?',
    start: { name: 'Elmina', lat: 4.0, lon: -1.5 },
    target: { name: 'Lisbon', lat: 38.6, lon: -9.8, radiusKm: 150 },
    startMonth: 7,
    startHeading: 270,
    view: { lat: 18, lon: -18 },
    windBox: [-5, 50, -45, 10],
    brief:
      'In 1482 the Portuguese built the fort of São Jorge da Mina on the Gold Coast to guard the gold trade. Your caravel is loaded and Lisbon is waiting. Point the ship with the compass and set sail.',
    hintAfterDays: 25,
    hint:
      'Stop fighting the north-east wind along the African coast. Sail west, far out into the open Atlantic, then north until the wind comes from the west, and let it blow you home.',
    revealTitle: 'You found the volta do mar',
    loopBox: [20, 45, -60, -24],
    hardWayTitle: 'You made it the hard way',
    hardWay: 'You fought the wind and the current up the African coast. Start again and look for a faster way home: Portuguese sailors found one.',
    reveal: [
      'Portuguese sailors called it the volta do mar, “the turn of the sea”: rather than fighting the wind and the current along the African coast, they went west into the open Atlantic to reach winds that would carry them back to Europe.',
      'Why it works: near 30° N sits a belt of high pressure, the horse latitudes. Air spreading out of it blows towards the equator as the trade winds and towards the pole as the westerlies. Over the North Atlantic the air turns clockwise round the Azores high.',
      'The ship mattered too. The caravel was prized for sailing to windward: its lateen sails could take the wind on either side, so it could tack.',
      'Vasco da Gama’s own homecoming in 1499 called at Terceira in the Azores before reaching Lisbon. Try leaving in January: over the North Atlantic the westerlies are about twice as strong in winter as in summer.',
    ],
    sources: ['src_brit_caravel', 'src_noaa_horse_latitudes', 'src_brit_atlantic_climate', 'src_brit_elmina', 'src_brit_gama', 'src_ncep_winds_ltm'],
  },
  {
    id: 'gama_to_cape',
    title: 'Round Africa, 1497',
    question: 'Why did da Gama’s fleet vanish into the open ocean for three months?',
    start: { name: 'Lisbon', lat: 38.6, lon: -9.8 },
    target: { name: 'the Cape of Good Hope', lat: -35.0, lon: 18.6, radiusKm: 220 },
    startMonth: 7,
    startHeading: 210,
    view: { lat: 2, lon: -12 },
    windBox: [-45, 42, -45, 25],
    brief:
      'On 8 July 1497 Vasco da Gama leaves Lisbon with four ships, bound for India. First the fleet must get round the southern tip of Africa. Set your course.',
    hintAfterDays: 40,
    hint:
      'South of the equator the wind blows from the south-east, straight up the African coast. Swing far out to the south-west, towards Brazil, then run south until the wind comes from the west, and ride it east round the Cape.',
    revealTitle: 'Da Gama’s great swing',
    loopBox: [-40, -10, -45, -18],
    hardWayTitle: 'You made it the hard way',
    hardWay: 'You crept down the African coast against the wind. Start again and see what happens if you swing far out into the South Atlantic.',
    reveal: [
      'Da Gama left Santiago in the Cape Verde islands on 3 August 1497 and did not sight land again until 4 November: 93 days at sea, on a long detour through the South Atlantic to avoid the currents of the Gulf of Guinea.',
      'The winds explain the shape. A high-pressure cell near 30° S drives the south-east trades on its northern side, and the westerlies blow from about 40° S southward.',
      'He rounded the Cape on 22 November 1497. Nine years earlier Bartolomeu Dias, blown south out of sight of land by storms, had rounded it without seeing it and sighted it only on the way home in May 1488.',
      'In 1500 Pedro Álvares Cabral, on da Gama’s advice, steered south-west to avoid the calms of the Guinea coast, and reached Brazil.',
    ],
    sources: ['src_gama_journal_1898', 'src_brit_gama', 'src_brit_atlantic_climate', 'src_brit_dias', 'src_brit_age_discovery', 'src_ncep_winds_ltm'],
  },
  {
    id: 'malindi_to_calicut',
    title: 'Across to India, 1498',
    question: 'How did a fleet lost off Africa reach India in 23 days?',
    start: { name: 'Malindi', lat: -3.3, lon: 40.4 },
    target: { name: 'Calicut', lat: 11.3, lon: 75.6, radiusKm: 150 },
    startMonth: 4,
    startHeading: 60,
    view: { lat: 5, lon: 58 },
    windBox: [-15, 25, 38, 80],
    brief:
      'On 24 April 1498 da Gama leaves Malindi. A local pilot, described in Portuguese sources as Gujarati, now guides the fleet. Steer for Calicut.',
    hintAfterDays: 30,
    hint: 'Watch the arrows as the months turn: from May the wind over the Arabian Sea swings round to blow from the south-west, straight towards India. Keep it behind you.',
    revealTitle: 'Riding the monsoon',
    reveal: [
      'Da Gama’s journal records 23 days without sight of land, from 24 April to 18 May 1498, with the wind behind them all the way. The fleet anchored off Calicut on 20 May.',
      'The journal never names the pilot. Britannica calls him Gujarati. A 1920s claim that he was the navigator Ibn Mājid was rejected by the Portuguese historian David Lopes, so the game does not name him.',
      'Sailors had used these seasonal winds for many centuries. The Periplus of the Erythraean Sea, from the 1st century CE, credits Hippalus with the open-sea route to India.',
    ],
    sources: ['src_gama_journal_1898', 'src_brit_gama', 'src_dichp_lopes', 'src_whe_periplus', 'src_ncep_winds_ltm'],
  },
  {
    id: 'calicut_to_malindi',
    title: 'The wrong season, 1498',
    question: 'Same sea, same ships. Why did the way back take four times as long?',
    start: { name: 'Calicut', lat: 11.3, lon: 75.6 },
    target: { name: 'Malindi', lat: -3.3, lon: 40.4, radiusKm: 150 },
    startMonth: 8,
    startHeading: 240,
    view: { lat: 5, lon: 58 },
    windBox: [-15, 25, 38, 80],
    brief: 'At the end of August 1498 da Gama sails for home from Calicut. Malindi lies to the west-south-west. Set sail.',
    hintAfterDays: 30,
    hint: 'In August the wind over the Arabian Sea blows from the south-west, right in your face. Local sailors waited for the winter wind, which blows from the north-east. Try heaving to, or tacking, and see how long it takes.',
    revealTitle: 'Against the monsoon',
    reveal: [
      'Da Gama sailed at the end of August 1498, against the monsoon. The crossing to Malindi took nearly three months and many of his men died of scurvy; Britannica blames ignorance of, and indifference to, local knowledge.',
      'Of the roughly 170 men who left Lisbon, 55 came home in 1499. The same winds that had carried the fleet to India in May now blew against it.',
    ],
    sources: ['src_brit_gama', 'src_ncep_winds_ltm'],
  },
];
