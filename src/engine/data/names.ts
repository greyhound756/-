// Name and hometown pools by nationality. All generated names are random combinations.

export interface NationPool {
  code: string;
  weight: number;
  first: string[];
  last: string[];
  /** Hometowns, also used for junior/euro team names. */
  towns: string[];
  /** 'na' nations feed the North American juniors/college pools, 'eu' the European pools. */
  region: 'na' | 'eu';
}

export const NATIONS: NationPool[] = [
  {
    code: 'CAN',
    weight: 38,
    region: 'na',
    first: ['Dane', 'Owen', 'Liam', 'Connor', 'Brady', 'Tyler', 'Cole', 'Mason', 'Logan', 'Ryan', 'Evan', 'Jack', 'Noah', 'Carter', 'Hunter', 'Nolan', 'Ethan', 'Jordan', 'Mitch', 'Brett', 'Quinn', 'Reid', 'Shane', 'Wyatt', 'Blake', 'Dylan', 'Grant', 'Kyle', 'Travis', 'Jesse'],
    last: ['Brooks', 'Pratt', 'Tremblay', 'Gagnon', 'MacLeod', 'Fraser', 'Bouchard', 'Campbell', 'Leblanc', 'Stewart', 'Mackenzie', 'Morrison', 'Pelletier', 'Dubois', 'Harper', 'Gallant', 'Kerr', 'Doucet', 'Fortier', 'McRae', 'Lachance', 'Bergeron', 'Sinclair', 'Whitfield', 'Ashby', 'Caldwell', 'Thibault', 'Graham', 'Lowe', 'Paquette', 'Hollis', 'Rourke'],
    towns: ['Kingston', 'Moose Jaw', 'Red Deer', 'Sudbury', 'Kamloops', 'Brandon', 'Peterborough', 'Sherbrooke', 'Medicine Hat', 'Prince Albert', 'Moncton', 'Kelowna', 'Barrie', 'Guelph', 'Lethbridge', 'Thunder Bay'],
  },
  {
    code: 'USA',
    weight: 26,
    region: 'na',
    first: ['Jake', 'Matt', 'Chris', 'Austin', 'Brandon', 'Trevor', 'Zach', 'Sean', 'Kevin', 'Drew', 'Cam', 'Luke', 'Max', 'Nate', 'Alex', 'Ben', 'Sam', 'Tanner', 'Colin', 'Jason'],
    last: ['Walsh', 'Sullivan', 'Hughes', 'Carlson', 'Peterson', 'Miller', 'Kowalski', 'Donovan', 'Reilly', 'Nash', 'Bishop', 'Garrison', 'Hendricks', 'Callahan', 'Dawson', 'Fitzgerald', 'Hart', 'Lindgren', 'Mercer', 'Novak', 'Ostrowski', 'Price', 'Quinlan', 'Thornton'],
    towns: ['Duluth', 'Fargo', 'Green Bay', 'Ann Arbor', 'Madison', 'Lansing', 'Burlington', 'Erie', 'Sioux City', 'Marquette', 'Bemidji', 'Worcester'],
  },
  {
    code: 'SWE',
    weight: 9,
    region: 'eu',
    first: ['Erik', 'Oscar', 'Gustav', 'Viktor', 'Linus', 'Filip', 'Anton', 'Emil', 'Isak', 'Rasmus', 'Hugo', 'Albin'],
    last: ['Lindqvist', 'Holmberg', 'Ekström', 'Sandberg', 'Nyström', 'Bergkvist', 'Forsberg', 'Wallin', 'Engström', 'Sjöberg', 'Dahlgren', 'Lundell'],
    towns: ['Luleå', 'Örebro', 'Växjö', 'Skellefteå', 'Linköping', 'Karlstad', 'Umeå', 'Jönköping'],
  },
  {
    code: 'FIN',
    weight: 7,
    region: 'eu',
    first: ['Niko', 'Mika', 'Aleksi', 'Joonas', 'Eetu', 'Kasper', 'Lauri', 'Otto', 'Teemu', 'Ville', 'Juuso', 'Arttu'],
    last: ['Valtanen', 'Salo', 'Korhonen', 'Mäkelä', 'Virtanen', 'Laine', 'Heikkinen', 'Nieminen', 'Koskinen', 'Lehtonen', 'Rantanen', 'Hirvonen'],
    towns: ['Lahti', 'Tampere', 'Oulu', 'Turku', 'Jyväskylä', 'Kuopio', 'Pori', 'Rauma'],
  },
  {
    code: 'RUS',
    weight: 8,
    region: 'eu',
    first: ['Timur', 'Ilya', 'Artem', 'Kirill', 'Nikita', 'Danil', 'Egor', 'Maxim', 'Pavel', 'Roman', 'Sergei', 'Vadim'],
    last: ['Laptev', 'Sorin', 'Volkov', 'Kuznetsov', 'Belov', 'Orlov', 'Zaitsev', 'Morozov', 'Grachev', 'Shirokov', 'Fedotov', 'Klimov'],
    towns: ['Yaroslavl', 'Kazan', 'Omsk', 'Chelyabinsk', 'Ufa', 'Magnitogorsk', 'Novosibirsk', 'Cherepovets'],
  },
  {
    code: 'CZE',
    weight: 5,
    region: 'eu',
    first: ['Jakub', 'Ondřej', 'Tomáš', 'Lukáš', 'Matěj', 'Filip', 'David', 'Radek'],
    last: ['Novotný', 'Dvořák', 'Kratochvíl', 'Procházka', 'Horák', 'Svoboda', 'Kolář', 'Beneš'],
    towns: ['Pardubice', 'Liberec', 'Třinec', 'Plzeň', 'Kladno', 'Zlín'],
  },
  {
    code: 'SVK',
    weight: 3,
    region: 'eu',
    first: ['Marek', 'Patrik', 'Samuel', 'Adam', 'Martin', 'Juraj'],
    last: ['Hudák', 'Kováč', 'Baláž', 'Mráz', 'Takáč', 'Šimko'],
    towns: ['Nitra', 'Zvolen', 'Košice', 'Trenčín'],
  },
  {
    code: 'GER',
    weight: 2,
    region: 'eu',
    first: ['Leon', 'Moritz', 'Tim', 'Jonas', 'Lukas', 'Felix'],
    last: ['Schäfer', 'Becker', 'Hoffmann', 'Krüger', 'Wagner', 'Brandt'],
    towns: ['Mannheim', 'Augsburg', 'Krefeld', 'Ingolstadt'],
  },
  {
    code: 'SUI',
    weight: 1,
    region: 'eu',
    first: ['Nico', 'Janis', 'Fabian', 'Reto'],
    last: ['Meier', 'Brunner', 'Keller', 'Gerber'],
    towns: ['Davos', 'Lugano', 'Biel', 'Zug'],
  },
  {
    code: 'LAT',
    weight: 1,
    region: 'eu',
    first: ['Kristaps', 'Rūdolfs', 'Artūrs', 'Roberts'],
    last: ['Bērziņš', 'Ozols', 'Kalniņš', 'Liepa'],
    towns: ['Riga', 'Liepāja', 'Jelgava', 'Ventspils'],
  },
];

export const STAFF_FIRST = ['Alex', 'Jamie', 'Morgan', 'Casey', 'Riley', 'Taylor', 'Jordan', 'Robin', 'Sasha', 'Dana', 'Kim', 'Lee'];
export const STAFF_LAST = ['Hale', 'Brennan', 'Ivers', 'Okafor', 'Lindahl', 'Moreau', 'Petrov', 'Yamada', 'Kessler', 'Duarte', 'Varga', 'Quist'];
