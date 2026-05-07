import 'dotenv/config';
import { app, BrowserWindow, ipcMain } from 'electron';
import https from 'node:https';
import { join } from 'node:path';

type RiotLookupInput = {
  gameName: string;
  tagLine: string;
  region?: string;
  platform?: string;
};

type RiotQueueEntry = {
  queueType: string;
  tier: string;
  rank: string;
  leaguePoints: number;
  wins: number;
  losses: number;
};

type RiotMatchSummary = {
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

type RiotPlayerCore = {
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
};

type RiotAssets = {
  dataDragonVersion?: string;
  profileIconUrl?: string;
  featuredSplashUrl?: string;
};

type LiveLobbyPlayer = {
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

type LiveLobbyResult = {
  activePlayerRiotId?: string;
  gameMode: string;
  gameTime: number;
  mapName: string;
  players: LiveLobbyPlayer[];
  dataDragonVersion?: string;
};

type RiotLookupResult = {
  account: RiotPlayerCore['account'];
  summoner: RiotPlayerCore['summoner'];
  ranked: RiotQueueEntry[];
  rankedError?: string;
  recentMatches: RiotMatchSummary[];
  matchHistoryError?: string;
  assets: RiotAssets;
  liveLobby?: LiveLobbyResult;
  liveLobbyError?: string;
};

const DEFAULT_REGION = process.env.RIOT_DEFAULT_REGION ?? 'europe';
const DEFAULT_PLATFORM = process.env.RIOT_DEFAULT_PLATFORM ?? 'euw1';
let dataDragonVersionPromise: Promise<string> | null = null;
let championKeyMapPromise: Promise<Map<number, string>> | null = null;
let championNameMapPromise: Promise<Map<string, string>> | null = null;
const playerLookupCache = new Map<string, Promise<RiotPlayerCore>>();

function getRiotErrorMessage(status: number, detail: string, label: string): string {
  if (status === 401 || status === 403) {
    return `${label}: Riot returned ${status}. The key is valid for at least some Riot endpoints, so this may be an unsupported endpoint for this key, a stale app process, or a mismatched route. Fully stop npm run dev, restart it, then try again.`;
  }

  if (status === 404) {
    return `${label}: Riot could not find that player for the selected region/platform. Check the Riot ID, tag, region, and platform.`;
  }

  if (status === 429) {
    return `${label}: Riot rate limited this API key. Wait a moment and try again.`;
  }

  return `${label}: Riot API ${status}: ${detail}`;
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 920,
    minHeight: 620,
    backgroundColor: '#101416',
    title: 'LoL Helper',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

async function riotRequest<T>(label: string, host: string, path: string): Promise<T> {
  const apiKey = process.env.RIOT_API_KEY;

  if (!apiKey) {
    throw new Error('Missing RIOT_API_KEY. Create .env from .env.example and add your Riot developer key.');
  }

  const response = await fetch(`https://${host}${path}`, {
    headers: {
      'X-Riot-Token': apiKey,
    },
  });

  if (!response.ok) {
    let detail = response.statusText;

    try {
      const body = await response.json();
      detail = body?.status?.message ?? detail;
    } catch {
      // Riot does not guarantee JSON response bodies for non-200 responses.
    }

    throw new Error(getRiotErrorMessage(response.status, detail, label));
  }

  return response.json() as Promise<T>;
}

async function localClientRequest<T>(path: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const request = https.request(
      {
        hostname: '127.0.0.1',
        port: 2999,
        path,
        method: 'GET',
        rejectUnauthorized: false,
      },
      (response) => {
        const chunks: Buffer[] = [];

        response.on('data', (chunk) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });

        response.on('end', () => {
          const body = Buffer.concat(chunks).toString('utf8');

          if ((response.statusCode ?? 500) >= 400) {
            reject(new Error(`Local client API ${response.statusCode}: ${response.statusMessage ?? 'Unknown error'}`));
            return;
          }

          try {
            resolve(JSON.parse(body) as T);
          } catch (error) {
            reject(error);
          }
        });
      },
    );

    request.on('error', reject);
    request.end();
  });
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Asset request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

async function getDataDragonVersion(): Promise<string> {
  dataDragonVersionPromise ??= fetchJson<string[]>('https://ddragon.leagueoflegends.com/api/versions.json').then(
    (versions) => versions[0],
  );

  return dataDragonVersionPromise;
}

async function getChampionKeyMap(version: string): Promise<Map<number, string>> {
  const championDataPromise = fetchJson<{
    data: Record<string, { id: string; key: string }>;
  }>(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion.json`);

  championKeyMapPromise ??= championDataPromise.then((payload) => {
    const entries = Object.values(payload.data).map((champion) => [Number(champion.key), champion.id] as const);
    return new Map<number, string>(entries);
  });

  return championKeyMapPromise;
}

async function getChampionNameMap(version: string): Promise<Map<string, string>> {
  const championDataPromise = fetchJson<{
    data: Record<string, { id: string; name: string }>;
  }>(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion.json`);

  championNameMapPromise ??= championDataPromise.then((payload) => {
    const entries = Object.values(payload.data).flatMap((champion) => [
      [champion.id.toLowerCase(), champion.id] as const,
      [champion.name.toLowerCase(), champion.id] as const,
    ]);
    return new Map<string, string>(entries);
  });

  return championNameMapPromise;
}

function buildProfileIconUrl(version: string, profileIconId: number | undefined): string | undefined {
  if (!profileIconId) {
    return undefined;
  }

  return `https://ddragon.leagueoflegends.com/cdn/${version}/img/profileicon/${profileIconId}.png`;
}

function buildChampionAssetUrls(version: string, championKeyMap: Map<number, string>, championId: number): {
  championKey?: string;
  championIconUrl?: string;
  championSplashUrl?: string;
} {
  const championKey = championKeyMap.get(championId);

  if (!championKey) {
    return {};
  }

  return {
    championKey,
    championIconUrl: `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${championKey}.png`,
    championSplashUrl: `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${championKey}_0.jpg`,
  };
}

async function fetchRecentMatches(region: string, puuid: string): Promise<RiotMatchSummary[]> {
  const matchIds = await riotRequest<string[]>(
    'Match history lookup',
    `${region}.api.riotgames.com`,
    `/lol/match/v5/matches/by-puuid/${puuid}/ids?start=0&count=10`,
  );

  type MatchResponse = {
    metadata?: {
      matchId?: string;
    };
    info?: {
      gameCreation?: number;
      gameDuration?: number;
      gameMode?: string;
      queueId?: number;
      participants?: Array<{
        puuid?: string;
        championId?: number;
        championName?: string;
        kills?: number;
        deaths?: number;
        assists?: number;
        win?: boolean;
      }>;
    };
  };

  const matches = await Promise.all(
    matchIds.map((matchId) =>
      riotRequest<MatchResponse>(
        `Match details ${matchId}`,
        `${region}.api.riotgames.com`,
        `/lol/match/v5/matches/${matchId}`,
      ),
    ),
  );

  return matches.flatMap((match) => {
    const participant = match.info?.participants?.find((entry) => entry.puuid === puuid);

    if (!participant) {
      return [];
    }

    return [
      {
        matchId: match.metadata?.matchId ?? 'Unknown',
        championId: participant.championId ?? 0,
        championName: participant.championName ?? 'Unknown',
        kills: participant.kills ?? 0,
        deaths: participant.deaths ?? 0,
        assists: participant.assists ?? 0,
        win: participant.win ?? false,
        queueId: match.info?.queueId ?? 0,
        gameMode: match.info?.gameMode ?? 'Unknown',
        gameCreation: match.info?.gameCreation ?? 0,
        gameDuration: match.info?.gameDuration ?? 0,
      },
    ];
  });
}

async function buildAssets(profileIconId: number, recentMatches: RiotMatchSummary[]): Promise<RiotAssets> {
  try {
    const version = await getDataDragonVersion();
    const championKeyMap = await getChampionKeyMap(version);

    for (const match of recentMatches) {
      Object.assign(match, buildChampionAssetUrls(version, championKeyMap, match.championId));
    }

    return {
      dataDragonVersion: version,
      profileIconUrl: buildProfileIconUrl(version, profileIconId),
      featuredSplashUrl: recentMatches[0]?.championSplashUrl,
    };
  } catch {
    return {};
  }
}

async function fetchPlayerCore(
  region: string,
  platform: string,
  gameName: string,
  tagLine: string,
): Promise<RiotPlayerCore> {
  const cacheKey = `${region}:${platform}:${gameName.toLowerCase()}#${tagLine.toLowerCase()}`;
  const cached = playerLookupCache.get(cacheKey);

  if (cached) {
    return cached;
  }

  const lookupPromise = (async () => {
    const encodedGameName = encodeURIComponent(gameName);
    const encodedTagLine = encodeURIComponent(tagLine);

    const account = await riotRequest<RiotPlayerCore['account']>(
      'Account lookup',
      `${region}.api.riotgames.com`,
      `/riot/account/v1/accounts/by-riot-id/${encodedGameName}/${encodedTagLine}`,
    );

    const summoner = await riotRequest<RiotPlayerCore['summoner']>(
      'Summoner lookup',
      `${platform}.api.riotgames.com`,
      `/lol/summoner/v4/summoners/by-puuid/${account.puuid}`,
    );

    let ranked: RiotQueueEntry[] = [];
    let rankedError: string | undefined;

    try {
      ranked = await riotRequest<RiotQueueEntry[]>(
        'Ranked lookup',
        `${platform}.api.riotgames.com`,
        `/lol/league/v4/entries/by-summoner/${summoner.id}`,
      );
    } catch (error) {
      rankedError = error instanceof Error ? error.message : 'Ranked lookup failed.';
    }

    return { account, summoner, ranked, rankedError };
  })();

  playerLookupCache.set(cacheKey, lookupPromise);

  try {
    return await lookupPromise;
  } catch (error) {
    playerLookupCache.delete(cacheKey);
    throw error;
  }
}

function buildRankSummary(ranked: RiotQueueEntry[]): string | undefined {
  if (!ranked.length) {
    return undefined;
  }

  const preferredQueues = ['RANKED_SOLO_5x5', 'RANKED_FLEX_SR'];
  const selected =
    ranked.find((entry) => preferredQueues.includes(entry.queueType)) ??
    ranked[0];

  return `${selected.tier} ${selected.rank} ${selected.leaguePoints} LP`;
}

type LocalAllGameData = {
  activePlayer?: {
    riotId?: string;
  };
  allPlayers?: Array<{
    riotId?: string;
    riotIdGameName?: string;
    riotIdTagLine?: string;
    team?: string;
    championName?: string;
    championStats?: {
      level?: number;
    };
    level?: number;
    scores?: {
      kills?: number;
      deaths?: number;
      assists?: number;
      creepScore?: number;
    };
  }>;
  gameData?: {
    gameMode?: string;
    gameTime?: number;
    mapName?: string;
  };
};

function splitRiotId(riotId: string | undefined): { gameName?: string; tagLine?: string } {
  if (!riotId || !riotId.includes('#')) {
    return {};
  }

  const [gameName, tagLine] = riotId.split('#');
  return { gameName, tagLine };
}

async function fetchLiveLobby(region: string, platform: string): Promise<LiveLobbyResult> {
  const [liveData, activePlayerRiotId, version, championNameMap] = await Promise.all([
    localClientRequest<LocalAllGameData>('/liveclientdata/allgamedata'),
    localClientRequest<string>('/liveclientdata/activeplayername'),
    getDataDragonVersion(),
    getDataDragonVersion().then((resolvedVersion) => getChampionNameMap(resolvedVersion)),
  ]);

  const players = await Promise.all(
    (liveData.allPlayers ?? []).map(async (player) => {
      const normalizedRiotId = player.riotId ?? ([player.riotIdGameName, player.riotIdTagLine].filter(Boolean).join('#') || 'Unknown');
      const { gameName, tagLine } = player.riotIdGameName && player.riotIdTagLine
        ? { gameName: player.riotIdGameName, tagLine: player.riotIdTagLine }
        : splitRiotId(normalizedRiotId);

      let rankSummary: string | undefined;
      let rankedEntries: RiotQueueEntry[] | undefined;
      let rankedError: string | undefined;
      let profileIconId: number | undefined;
      let profileIconUrl: string | undefined;
      let summonerLevel: number | undefined;
      let puuid: string | undefined;
      const championKey = championNameMap.get((player.championName ?? '').toLowerCase());

      if (gameName && tagLine) {
        try {
          const core = await fetchPlayerCore(region, platform, gameName, tagLine);
          rankSummary = buildRankSummary(core.ranked);
          rankedEntries = core.ranked;
          rankedError = core.rankedError;
          profileIconId = core.summoner.profileIconId;
          profileIconUrl = buildProfileIconUrl(version, core.summoner.profileIconId);
          summonerLevel = core.summoner.summonerLevel;
          puuid = core.account.puuid;
        } catch (error) {
          rankedError = error instanceof Error ? error.message : 'Player lookup failed.';
        }
      }

      return {
        riotId: normalizedRiotId,
        riotIdGameName: gameName,
        riotIdTagLine: tagLine,
        team: player.team ?? 'UNKNOWN',
        championName: player.championName ?? 'Unknown',
        championId: 0,
        championKey,
        championIconUrl: championKey
          ? `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${championKey}.png`
          : undefined,
        kills: player.scores?.kills ?? 0,
        deaths: player.scores?.deaths ?? 0,
        assists: player.scores?.assists ?? 0,
        creepScore: player.scores?.creepScore ?? 0,
        level: player.level ?? player.championStats?.level ?? 0,
        isActivePlayer: normalizedRiotId === activePlayerRiotId,
        rankSummary,
        rankedEntries,
        rankedError,
        profileIconId,
        profileIconUrl,
        summonerLevel,
        puuid,
      } satisfies LiveLobbyPlayer;
    }),
  );

  return {
    activePlayerRiotId,
    gameMode: liveData.gameData?.gameMode ?? 'Unknown',
    gameTime: liveData.gameData?.gameTime ?? 0,
    mapName: liveData.gameData?.mapName ?? 'Unknown',
    players,
    dataDragonVersion: version,
  };
}

async function lookupProfile(input: RiotLookupInput): Promise<RiotLookupResult> {
  const gameName = input.gameName.trim();
  const tagLine = input.tagLine.trim();
  const region = (input.region?.trim() || DEFAULT_REGION).toLowerCase();
  const platform = (input.platform?.trim() || DEFAULT_PLATFORM).toLowerCase();

  if (!gameName || !tagLine) {
    throw new Error('Enter both Riot ID and tag.');
  }

  const { account, summoner, ranked, rankedError } = await fetchPlayerCore(region, platform, gameName, tagLine);

  let recentMatches: RiotMatchSummary[] = [];
  let matchHistoryError: string | undefined;
  let assets: RiotAssets = {};
  let liveLobby: LiveLobbyResult | undefined;
  let liveLobbyError: string | undefined;

  try {
    recentMatches = await fetchRecentMatches(region, account.puuid);
  } catch (error) {
    matchHistoryError = error instanceof Error ? error.message : 'Match history lookup failed.';
  }

  assets = await buildAssets(summoner.profileIconId, recentMatches);

  try {
    liveLobby = await fetchLiveLobby(region, platform);
  } catch (error) {
    liveLobbyError =
      error instanceof Error
        ? `Live lobby: ${error.message}. Start a match and keep the League game client running to load current players.`
        : 'Live lobby lookup failed.';
  }

  return { account, summoner, ranked, rankedError, recentMatches, matchHistoryError, assets, liveLobby, liveLobbyError };
}

async function refreshLiveLobby(input: Pick<RiotLookupInput, 'region' | 'platform'>): Promise<LiveLobbyResult> {
  const region = (input.region?.trim() || DEFAULT_REGION).toLowerCase();
  const platform = (input.platform?.trim() || DEFAULT_PLATFORM).toLowerCase();
  return fetchLiveLobby(region, platform);
}

ipcMain.handle('riot:lookup-profile', async (_event, input: RiotLookupInput) => {
  return lookupProfile(input);
});

ipcMain.handle('riot:refresh-live-lobby', async (_event, input: Pick<RiotLookupInput, 'region' | 'platform'>) => {
  return refreshLiveLobby(input);
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
