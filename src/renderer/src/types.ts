export type RiotLookupInput = {
  gameName: string;
  tagLine: string;
  region?: string;
  platform?: string;
};

export type RiotQueueEntry = {
  queueType: string;
  tier: string;
  rank: string;
  leaguePoints: number;
  wins: number;
  losses: number;
};

export type RiotLookupResult = {
  account: {
    gameName: string;
    tagLine: string;
    puuid: string;
  };
  summoner: {
    id: string;
    accountId: string;
    profileIconId: number;
    summonerLevel: number;
  };
  ranked: RiotQueueEntry[];
};

declare global {
  interface Window {
    lolHelper: {
      lookupProfile: (input: RiotLookupInput) => Promise<RiotLookupResult>;
    };
  }
}
