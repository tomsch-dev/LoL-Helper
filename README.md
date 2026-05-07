# LoL Helper

Desktop League of Legends helper built with Electron, React, and TypeScript.

## Requirements

- Node.js 22 LTS recommended, or Node.js 20.19+
- npm 10+
- A Riot Games developer API key from <https://developer.riotgames.com/>

Development Riot API keys expire every 24 hours, so update `.env` whenever Riot rotates your key.

## Setup

```powershell
npm install
Copy-Item .env.example .env
```

Then edit `.env` and set:

```env
RIOT_API_KEY=RGAPI-your-development-key-here
RIOT_DEFAULT_REGION=europe
RIOT_DEFAULT_PLATFORM=euw1
```

For EUW, keep `RIOT_DEFAULT_REGION=europe` and `RIOT_DEFAULT_PLATFORM=euw1`.

This repository was initially bootstrapped on Node 20.11.0, which can build the app, but npm warns because the current Electron/Vite packages officially target newer Node versions.

## Run

```powershell
npm run dev
```

## First Feature

The app can look up a player by Riot ID and tag, then fetch:

- Riot account identity
- Summoner profile level
- Ranked queue entries

The renderer never receives the API key. Riot requests are made in Electron's main process.
