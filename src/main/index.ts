import 'dotenv/config';
import { app, BrowserWindow, ipcMain } from 'electron';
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

type RiotLookupResult = {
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

const DEFAULT_REGION = process.env.RIOT_DEFAULT_REGION ?? 'europe';
const DEFAULT_PLATFORM = process.env.RIOT_DEFAULT_PLATFORM ?? 'euw1';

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

async function riotRequest<T>(host: string, path: string): Promise<T> {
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

    throw new Error(`Riot API ${response.status}: ${detail}`);
  }

  return response.json() as Promise<T>;
}

async function lookupProfile(input: RiotLookupInput): Promise<RiotLookupResult> {
  const gameName = input.gameName.trim();
  const tagLine = input.tagLine.trim();
  const region = (input.region?.trim() || DEFAULT_REGION).toLowerCase();
  const platform = (input.platform?.trim() || DEFAULT_PLATFORM).toLowerCase();

  if (!gameName || !tagLine) {
    throw new Error('Enter both Riot ID and tag.');
  }

  const encodedGameName = encodeURIComponent(gameName);
  const encodedTagLine = encodeURIComponent(tagLine);

  const account = await riotRequest<RiotLookupResult['account']>(
    `${region}.api.riotgames.com`,
    `/riot/account/v1/accounts/by-riot-id/${encodedGameName}/${encodedTagLine}`,
  );

  const summoner = await riotRequest<RiotLookupResult['summoner']>(
    `${platform}.api.riotgames.com`,
    `/lol/summoner/v4/summoners/by-puuid/${account.puuid}`,
  );

  const ranked = await riotRequest<RiotQueueEntry[]>(
    `${platform}.api.riotgames.com`,
    `/lol/league/v4/entries/by-summoner/${summoner.id}`,
  );

  return { account, summoner, ranked };
}

ipcMain.handle('riot:lookup-profile', async (_event, input: RiotLookupInput) => {
  return lookupProfile(input);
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
