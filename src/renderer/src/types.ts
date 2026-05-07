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

export type RiotMatchSummary = {
  matchId: string;
  championId: number;
  championKey?: string;
  championName: string;
  championIconUrl?: string;
  championSplashUrl?: string;
  kills: number;
  deaths: number;
  assists: number;
  win: boolean;
  queueId: number;
  gameMode: string;
  gameCreation: number;
  gameDuration: number;
};

export type RiotAssets = {
  dataDragonVersion?: string;
  profileIconUrl?: string;
  featuredSplashUrl?: string;
};

export type LiveLobbyPlayer = {
  riotId: string;
  riotIdGameName?: string;
  riotIdTagLine?: string;
  team: string;
  championName: string;
  championId: number;
  championKey?: string;
  championIconUrl?: string;
  profileIconId?: number;
  profileIconUrl?: string;
  summonerLevel?: number;
  puuid?: string;
  kills: number;
  deaths: number;
  assists: number;
  creepScore: number;
  level: number;
  isActivePlayer: boolean;
  rankSummary?: string;
  rankedEntries?: RiotQueueEntry[];
  rankedError?: string;
};

export type LiveLobbyResult = {
  activePlayerRiotId?: string;
  gameMode: string;
  gameTime: number;
  mapName: string;
  players: LiveLobbyPlayer[];
  dataDragonVersion?: string;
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
  rankedError?: string;
  recentMatches: RiotMatchSummary[];
  matchHistoryError?: string;
  assets: RiotAssets;
  liveLobby?: LiveLobbyResult;
  liveLobbyError?: string;
};

declare global {
  interface Window {
    lolHelper: {
      lookupProfile: (input: RiotLookupInput) => Promise<RiotLookupResult>;
      refreshLiveLobby: (input: Pick<RiotLookupInput, 'region' | 'platform'>) => Promise<LiveLobbyResult>;
    };
  }
}
