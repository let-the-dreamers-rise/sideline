// Shared shapes. Prices are probabilities 0..1, money is USD (number).

export type League =
  | "nfl" | "nba" | "cfb" | "cbb" | "nhl" | "mlb"
  | "epl" | "lal" | "ucl" | "sea" | "bun" | "fl1" | "mls";

export interface Team {
  name: string;          // "Chiefs"
  abbr: string;          // "KC"
  logo?: string;
  color?: string;
  score?: string;
}

export interface GameState {
  espnId?: string;
  league: League;
  sportPath?: string;    // "football/nfl"
  name: string;          // "Chiefs at Rams"
  startsAt: number;      // unix seconds
  status: "pre" | "in" | "post";
  detail: string;        // "Q3 5:40" / "Final"
  home: Team;
  away: Team;
  possession?: string;   // abbr of team with ball (football)
  homeWinProb?: number;  // ESPN model, 0..1
}

export interface Play {
  id: string;
  t: number;             // wallclock unix seconds
  period: number;
  clock: string;
  type: string;          // "Sack", "Pass Interception Return"
  text: string;
  team?: string;         // abbr
  awayScore: number;
  homeScore: number;
  scoring: boolean;
  homeWinProb?: number;  // ESPN WP after this play
}

export interface PricePoint { t: number; p: number }

export interface Outcome {
  marketId: string;      // Jupiter "POLY-7166321-0" / "POLY-7325487"
  label: string;         // "Chiefs"
  team?: Team;
  type: string;          // moneyline / spreads / totals
  line?: number | null;
  clobYes?: string;      // Polymarket token id for YES
  clobNo?: string;
  buyYes?: number; sellYes?: number; buyNo?: number; sellNo?: number;
}

export interface Position {
  pubkey: string;        // Jupiter position account
  owner: string;
  marketId: string;
  eventId: string;
  eventTitle: string;
  label: string;         // "Arsenal FC"
  side: "YES" | "NO";
  contracts: number;
  avgPrice: number;
  markPrice: number;
  sellPrice: number;
  costUsd: number;
  valueUsd: number;
  pnlUsd: number;
  feesUsd: number;
  payoutUsd: number;
  beginAt: number;
  league?: string;
  isLive: boolean;
  status: string;
  result: string | null;
  claimable: boolean;
  teamColor?: string;
  teamLogo?: string;
  marketType?: string;
  line?: number | null;
}

export interface KalshiQuote {
  ticker: string;
  label: string;
  yesBid: number | null;
  yesAsk: number | null;
  last: number | null;
  url: string;
}

export interface Swing {
  play: Play;
  before: number;        // price of the tracked outcome before
  after: number;         // after
  delta: number;         // after - before
  usd?: number;          // effect on the position in USD
}
