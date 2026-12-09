// Fictional clubs. Real cities, invented club names. Conference 0 = East, 1 = West.

export interface ClubSeed {
  city: string;
  name: string;
  abbr: string;
  conference: 0 | 1;
  division: 0 | 1 | 2 | 3;
  colors: [string, string];
  market: number;
}

export const CLUB_SEEDS: ClubSeed[] = [
  { city: 'Hartford', name: 'Foundry', abbr: 'HAR', conference: 0, division: 0, colors: ['#1F3A93', '#C0C7D6'], market: 0.5 },
  { city: 'Quebec City', name: 'Voyageurs', abbr: 'QUE', conference: 0, division: 0, colors: ['#1D4ED8', '#F5F5F5'], market: 0.55 },
  { city: 'Halifax', name: 'Gales', abbr: 'HFX', conference: 0, division: 0, colors: ['#0E7490', '#E2E8F0'], market: 0.35 },
  { city: 'Providence', name: 'Anchors', abbr: 'PRO', conference: 0, division: 0, colors: ['#334155', '#F59E0B'], market: 0.4 },
  { city: 'Rochester', name: 'Lynx', abbr: 'ROC', conference: 0, division: 0, colors: ['#7C3AED', '#E5E7EB'], market: 0.4 },
  { city: 'Hamilton', name: 'Steelhawks', abbr: 'HAM', conference: 0, division: 0, colors: ['#111827', '#FBBF24'], market: 0.55 },
  { city: 'Cleveland', name: 'Smokestacks', abbr: 'CLE', conference: 0, division: 0, colors: ['#991B1B', '#F3F4F6'], market: 0.6 },
  { city: 'Milwaukee', name: 'Brewmasters', abbr: 'MIL', conference: 0, division: 0, colors: ['#92400E', '#FDE68A'], market: 0.55 },
  { city: 'Baltimore', name: 'Harbormen', abbr: 'BAL', conference: 0, division: 1, colors: ['#1E3A8A', '#F97316'], market: 0.65 },
  { city: 'Richmond', name: 'Ironclads', abbr: 'RIC', conference: 0, division: 1, colors: ['#374151', '#DC2626'], market: 0.45 },
  { city: 'Charlotte', name: 'Vipers', abbr: 'CHA', conference: 0, division: 1, colors: ['#065F46', '#A3E635'], market: 0.6 },
  { city: 'Cincinnati', name: 'Riverhawks', abbr: 'CIN', conference: 0, division: 1, colors: ['#B91C1C', '#111827'], market: 0.55 },
  { city: 'Louisville', name: 'Thoroughbreds', abbr: 'LOU', conference: 0, division: 1, colors: ['#4C1D95', '#FCD34D'], market: 0.45 },
  { city: 'Indianapolis', name: 'Speedsters', abbr: 'IND', conference: 0, division: 1, colors: ['#0F172A', '#38BDF8'], market: 0.55 },
  { city: 'Atlanta', name: 'Firebirds', abbr: 'ATL', conference: 0, division: 1, colors: ['#C2410C', '#1F2937'], market: 0.75 },
  { city: 'Memphis', name: 'Sound', abbr: 'MEM', conference: 0, division: 1, colors: ['#1D4ED8', '#94A3B8'], market: 0.45 },
  { city: 'Portland', name: 'Lumberjacks', abbr: 'POR', conference: 1, division: 2, colors: ['#14532D', '#D97706'], market: 0.6 },
  { city: 'Victoria', name: 'Orcas', abbr: 'VIC', conference: 1, division: 2, colors: ['#0F172A', '#0EA5E9'], market: 0.4 },
  { city: 'Anchorage', name: 'Aurora', abbr: 'ANC', conference: 1, division: 2, colors: ['#047857', '#A78BFA'], market: 0.3 },
  { city: 'Spokane', name: 'Pioneers', abbr: 'SPO', conference: 1, division: 2, colors: ['#78350F', '#E5E7EB'], market: 0.35 },
  { city: 'Boise', name: 'Wranglers', abbr: 'BOI', conference: 1, division: 2, colors: ['#1E40AF', '#F97316'], market: 0.35 },
  { city: 'Salt Lake City', name: 'Summit', abbr: 'SLC', conference: 1, division: 2, colors: ['#0C4A6E', '#F1F5F9'], market: 0.55 },
  { city: 'Sacramento', name: 'Gold Rush', abbr: 'SAC', conference: 1, division: 2, colors: ['#713F12', '#FACC15'], market: 0.6 },
  { city: 'Saskatoon', name: 'Prairie Kings', abbr: 'SAS', conference: 1, division: 2, colors: ['#166534', '#FDE047'], market: 0.3 },
  { city: 'Kansas City', name: 'Blizzard', abbr: 'KCB', conference: 1, division: 3, colors: ['#1E3A8A', '#BFDBFE'], market: 0.6 },
  { city: 'Omaha', name: 'Stampede', abbr: 'OMA', conference: 1, division: 3, colors: ['#7F1D1D', '#FCA5A5'], market: 0.4 },
  { city: 'Des Moines', name: 'Twisters', abbr: 'DSM', conference: 1, division: 3, colors: ['#4B5563', '#22D3EE'], market: 0.35 },
  { city: 'Oklahoma City', name: 'Thunderbirds', abbr: 'OKC', conference: 1, division: 3, colors: ['#0369A1', '#F59E0B'], market: 0.5 },
  { city: 'Albuquerque', name: 'Sunhawks', abbr: 'ABQ', conference: 1, division: 3, colors: ['#B45309', '#0F766E'], market: 0.4 },
  { city: 'Austin', name: 'Armadillos', abbr: 'AUS', conference: 1, division: 3, colors: ['#9A3412', '#E7E5E4'], market: 0.7 },
  { city: 'Houston', name: 'Launch', abbr: 'HOU', conference: 1, division: 3, colors: ['#1E293B', '#EF4444'], market: 0.85 },
  { city: 'San Antonio', name: 'Outlaws', abbr: 'SAT', conference: 1, division: 3, colors: ['#18181B', '#A1A1AA'], market: 0.6 },
];

export const AGENCY_NAMES = [
  'Blueline Management',
  'Crease & Co.',
  'Iceberg Sports Group',
  'Overtime Partners',
  'Faceoff Talent',
  'Hat Trick Agency',
  'North Star Athletes',
  'Slapshot Representation',
  'Top Shelf Sports',
  'Glacier Pro Management',
  'Breakaway Group',
  'Powerplay Partners',
  'Frozen Pond Agency',
  'Goal Line Athletes',
  'Red Line Sports',
  'Twine Talent',
];

export const COLLEGES = [
  'Northfield College',
  'Lakeview University',
  'Granite State Univ.',
  'Pine Ridge College',
  'Riverside Tech',
  'St. Ambrose Univ.',
  'Eastbrook College',
  'Westmont State',
  'Clearwater Univ.',
  'Harbor Point College',
  'Cedar Falls Univ.',
  'Mount Calder College',
];
