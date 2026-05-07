import { FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  Clock3,
  Crosshair,
  Loader2,
  RefreshCcw,
  Search,
  Shield,
  Sword,
  Trophy,
  Users,
} from 'lucide-react';
import type { LiveLobbyResult, RiotLookupResult } from './types';
import './styles.css';

const regions = ['europe', 'americas', 'asia', 'sea'];
const platforms = ['euw1', 'eun1', 'na1', 'kr', 'br1', 'jp1', 'la1', 'la2', 'tr1', 'oc1'];

function formatQueue(queueType: string): string {
  return queueType
    .replace('RANKED_', '')
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function shorten(value: string | undefined, length = 12): string {
  if (!value) {
    return '-';
  }

  return value.length > length ? `${value.slice(0, length)}...` : value;
}

function formatQueueLabel(queueId: number, gameMode: string): string {
  const queueNames: Record<number, string> = {
    400: 'Normal Draft',
    420: 'Ranked Solo',
    430: 'Normal Blind',
    440: 'Ranked Flex',
    450: 'ARAM',
    700: 'Clash',
    1700: 'Arena',
  };

  return queueNames[queueId] ?? gameMode;
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
}

function formatDate(timestamp: number): string {
  if (!timestamp) {
    return 'Unknown time';
  }

  return new Date(timestamp).toLocaleString();
}

function getWinRate(wins: number, losses: number): string {
  const totalGames = wins + losses;

  if (!totalGames) {
    return '0% WR';
  }

  return `${Math.round((wins / totalGames) * 100)}% WR`;
}

function getTeamLabel(team: string): string {
  return team === 'ORDER' ? 'Blue side' : team === 'CHAOS' ? 'Red side' : team;
}

function App() {
  const [gameName, setGameName] = useState('');
  const [tagLine, setTagLine] = useState('');
  const [region, setRegion] = useState('europe');
  const [platform, setPlatform] = useState('euw1');
  const [result, setResult] = useState<RiotLookupResult | null>(null);
  const [liveLobby, setLiveLobby] = useState<LiveLobbyResult | null>(null);
  const [activeView, setActiveView] = useState<'scout' | 'live'>('scout');
  const [error, setError] = useState('');
  const [liveError, setLiveError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshingLive, setIsRefreshingLive] = useState(false);

  const displayName = useMemo(() => {
    if (!result?.account) {
      return 'No player loaded';
    }

    const gameNameValue = result.account.gameName || 'Unknown';
    const tagLineValue = result.account.tagLine || '----';
    return `${gameNameValue}#${tagLineValue}`;
  }, [result]);

  const rankedQueues = Array.isArray(result?.ranked) ? result.ranked : [];
  const recentMatches = Array.isArray(result?.recentMatches) ? result.recentMatches : [];
  const primaryRank = rankedQueues[0];
  const heroStyle = result?.assets.featuredSplashUrl
    ? {
        backgroundImage: `linear-gradient(96deg, rgba(9, 14, 20, 0.94), rgba(9, 14, 20, 0.62)), url(${result.assets.featuredSplashUrl})`,
      }
    : undefined;
  const blueTeam = liveLobby?.players.filter((player) => player.team === 'ORDER') ?? [];
  const redTeam = liveLobby?.players.filter((player) => player.team === 'CHAOS') ?? [];

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError('');
    setLiveError('');
    setIsLoading(true);

    try {
      const profile = await window.lolHelper.lookupProfile({ gameName, tagLine, region, platform });
      setResult(profile);
      setLiveLobby(profile.liveLobby ?? null);
      setLiveError(profile.liveLobbyError ?? '');
      setActiveView('scout');
    } catch (lookupError) {
      setResult(null);
      setLiveLobby(null);
      setError(lookupError instanceof Error ? lookupError.message : 'Lookup failed.');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRefreshLiveLobby(): Promise<void> {
    setLiveError('');
    setIsRefreshingLive(true);

    try {
      const lobby = await window.lolHelper.refreshLiveLobby({ region, platform });
      setLiveLobby(lobby);
      setActiveView('live');
    } catch (refreshError) {
      setLiveError(refreshError instanceof Error ? refreshError.message : 'Live lobby refresh failed.');
    } finally {
      setIsRefreshingLive(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="workspace">
        <aside className="command-sidebar">
          <div className="brand-block">
            <p className="eyebrow">LoL Helper</p>
            <h1>Scout players and read the current lobby.</h1>
            <p className="sidebar-copy">
              Riot ID lookup, recent matches, and live-game scouting in one desktop view.
            </p>
          </div>

          <form className="lookup-form" onSubmit={handleSubmit}>
            <label>
              Riot ID
              <input
                value={gameName}
                onChange={(event) => setGameName(event.target.value)}
                placeholder="Faker"
                autoComplete="off"
              />
            </label>

            <label>
              Tag
              <input
                value={tagLine}
                onChange={(event) => setTagLine(event.target.value)}
                placeholder="KR1"
                autoComplete="off"
              />
            </label>

            <div className="field-row">
              <label>
                Region
                <select value={region} onChange={(event) => setRegion(event.target.value)}>
                  {regions.map((value) => (
                    <option key={value} value={value}>
                      {value.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Platform
                <select value={platform} onChange={(event) => setPlatform(event.target.value)}>
                  {platforms.map((value) => (
                    <option key={value} value={value}>
                      {value.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="action-stack">
              <button type="submit" disabled={isLoading}>
                {isLoading ? <Loader2 className="spin" size={18} /> : <Search size={18} />}
                Scout player
              </button>

              <button type="button" className="secondary-button" onClick={handleRefreshLiveLobby} disabled={isRefreshingLive}>
                {isRefreshingLive ? <Loader2 className="spin" size={18} /> : <RefreshCcw size={18} />}
                Refresh live lobby
              </button>
            </div>
          </form>

          <div className="sidebar-status">
            <div className="sidebar-stat">
              <span>Loaded player</span>
              <strong>{result ? displayName : 'None'}</strong>
            </div>
            <div className="sidebar-stat">
              <span>Live players</span>
              <strong>{liveLobby?.players.length ?? 0}</strong>
            </div>
            <div className="sidebar-stat">
              <span>Current map</span>
              <strong>{liveLobby?.mapName ?? 'Waiting'}</strong>
            </div>
          </div>
        </aside>

        <section className="main-stage">
          <header className="topbar">
            <div className="tab-strip" role="tablist" aria-label="Views">
              <button
                type="button"
                className={activeView === 'scout' ? 'tab-button active' : 'tab-button'}
                onClick={() => setActiveView('scout')}
              >
                <Search size={16} />
                Scout
              </button>
              <button
                type="button"
                className={activeView === 'live' ? 'tab-button active' : 'tab-button'}
                onClick={() => setActiveView('live')}
              >
                <Crosshair size={16} />
                Live lobby
              </button>
            </div>

            <div className="topbar-note">
              <span>Riot key</span>
              <strong>{result?.assets.dataDragonVersion ? `Assets ${result.assets.dataDragonVersion}` : 'Ready'}</strong>
            </div>
          </header>

          {error ? (
            <div className="notice" role="alert">
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          ) : null}

          {activeView === 'scout' ? (
            <section className="view-grid">
              <header className="profile-hero" style={heroStyle}>
                <div className="profile-identity">
                  <div className="profile-avatar-frame">
                    {result?.assets.profileIconUrl ? (
                      <img
                        className="profile-avatar"
                        src={result.assets.profileIconUrl}
                        alt={`${displayName} profile icon`}
                      />
                    ) : (
                      <div className="profile-avatar profile-avatar-fallback" aria-hidden="true">
                        {displayName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div className="profile-copy">
                    <p className="eyebrow">Scouting target</p>
                    <h2>{displayName}</h2>
                    <div className="profile-meta">
                      {result ? <span className="level-pill">Level {result.summoner.summonerLevel}</span> : null}
                      {primaryRank ? (
                        <span className="hero-pill">
                          <Shield size={14} />
                          {primaryRank.tier} {primaryRank.rank} / {primaryRank.leaguePoints} LP
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="hero-side">
                  <div className="hero-stat">
                    <span>Recent games</span>
                    <strong>{recentMatches.length}</strong>
                  </div>
                  <div className="hero-stat">
                    <span>Best queue</span>
                    <strong>{primaryRank ? formatQueue(primaryRank.queueType || 'RANKED_SOLO_5x5') : 'Unavailable'}</strong>
                  </div>
                </div>
              </header>

              {result?.rankedError ? (
                <div className="notice" role="status">
                  <AlertCircle size={20} />
                  <span>{result.rankedError}</span>
                </div>
              ) : null}

              {result?.matchHistoryError ? (
                <div className="notice" role="status">
                  <AlertCircle size={20} />
                  <span>{result.matchHistoryError}</span>
                </div>
              ) : null}

              <div className="stats-grid">
                <article className="panel overview-panel">
                  <p className="eyebrow">Identity</p>
                  <dl>
                    <div>
                      <dt>Riot ID</dt>
                      <dd>{result ? `${result.account.gameName}#${result.account.tagLine}` : '-'}</dd>
                    </div>
                    <div>
                      <dt>PUUID</dt>
                      <dd className="mono">{result ? shorten(result.account.puuid) : '-'}</dd>
                    </div>
                  </dl>
                </article>

                <article className="panel overview-panel">
                  <p className="eyebrow">Snapshot</p>
                  <div className="snapshot-grid">
                    <div className="snapshot-item">
                      <span>Profile icon</span>
                      <strong>{result ? (result.summoner.profileIconId ?? '-') : '-'}</strong>
                    </div>
                    <div className="snapshot-item">
                      <span>Summoner ID</span>
                      <strong className="mono">{result ? shorten(result.summoner.id) : '-'}</strong>
                    </div>
                    <div className="snapshot-item">
                      <span>Last 10 results</span>
                      <strong>
                        {recentMatches.length
                          ? `${recentMatches.filter((match) => match.win).length}W / ${recentMatches.filter((match) => !match.win).length}L`
                          : '-'}
                      </strong>
                    </div>
                    <div className="snapshot-item">
                      <span>Active lobby</span>
                      <strong>{liveLobby?.players.length ? 'Detected' : 'Not detected'}</strong>
                    </div>
                  </div>
                </article>
              </div>

              <section className="data-section">
                <div className="section-title">
                  <Trophy size={18} />
                  <h3>Ranked queues</h3>
                </div>

                <div className="queue-list">
                  {rankedQueues.length ? (
                    rankedQueues.map((queue, index) => (
                      <article className="queue-card" key={queue.queueType}>
                        <div>
                          <p>{formatQueue(queue.queueType || `QUEUE_${index + 1}`)}</p>
                          <strong>
                            {(queue.tier || 'Unranked').toUpperCase()} {queue.rank || ''}
                          </strong>
                        </div>
                        <span>{queue.leaguePoints ?? 0} LP</span>
                        <span>{queue.wins ?? 0}W / {queue.losses ?? 0}L</span>
                        <span>{getWinRate(queue.wins ?? 0, queue.losses ?? 0)}</span>
                      </article>
                    ))
                  ) : (
                    <p className="empty-state">
                      {result
                        ? result.rankedError
                          ? 'Ranked data is unavailable for this key right now.'
                          : 'No ranked queues returned.'
                        : 'Look up a Riot ID to load ranked data.'}
                    </p>
                  )}
                </div>
              </section>

              <section className="data-section">
                <div className="section-title">
                  <Sword size={18} />
                  <h3>Recent matches</h3>
                </div>

                <div className="match-grid">
                  {recentMatches.length ? (
                    recentMatches.map((match) => (
                      <article className="match-card" key={match.matchId}>
                        <div className="match-card-main">
                          <div className="match-card-identity">
                            {match.championIconUrl ? (
                              <img className="champion-icon" src={match.championIconUrl} alt={match.championName} />
                            ) : (
                              <div className="champion-icon champion-icon-fallback" aria-hidden="true">
                                {match.championName.slice(0, 1).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <p>{formatQueueLabel(match.queueId, match.gameMode)}</p>
                              <strong>{match.championName}</strong>
                            </div>
                          </div>
                          <span className={match.win ? 'result-badge result-win' : 'result-badge result-loss'}>
                            {match.win ? 'Win' : 'Loss'}
                          </span>
                        </div>
                        <div className="match-card-meta">
                          <span>{match.kills}/{match.deaths}/{match.assists}</span>
                          <span>{formatDuration(match.gameDuration)}</span>
                          <span className="match-time">
                            <Clock3 size={14} />
                            {formatDate(match.gameCreation)}
                          </span>
                        </div>
                      </article>
                    ))
                  ) : (
                    <p className="empty-state">
                      {result
                        ? result.matchHistoryError
                          ? 'Match history is unavailable for this key right now.'
                          : 'No recent matches returned.'
                        : 'Look up a Riot ID to load recent matches.'}
                    </p>
                  )}
                </div>
              </section>
            </section>
          ) : (
            <section className="view-grid">
              <header className="live-hero">
                <div>
                  <p className="eyebrow">Current lobby</p>
                  <h2>{liveLobby ? `${liveLobby.gameMode} on ${liveLobby.mapName}` : 'Waiting for an active game'}</h2>
                </div>

                <div className="live-meta">
                  <span className="hero-pill">
                    <Users size={14} />
                    {liveLobby?.players.length ?? 0} players
                  </span>
                  <span className="hero-pill">
                    <Clock3 size={14} />
                    {formatDuration(Math.floor(liveLobby?.gameTime ?? 0))}
                  </span>
                </div>
              </header>

              {liveError ? (
                <div className="notice" role="alert">
                  <AlertCircle size={20} />
                  <span>{liveError}</span>
                </div>
              ) : null}

              <div className="live-grid">
                {[{ label: getTeamLabel('ORDER'), players: blueTeam }, { label: getTeamLabel('CHAOS'), players: redTeam }].map(
                  (team) => (
                    <section className="team-panel" key={team.label}>
                      <div className="section-title">
                        <Crosshair size={18} />
                        <h3>{team.label}</h3>
                      </div>

                      <div className="lobby-list">
                        {team.players.length ? (
                          team.players.map((player) => (
                            <article className={player.isActivePlayer ? 'lobby-card active' : 'lobby-card'} key={player.riotId}>
                              <div className="lobby-identity">
                                {player.profileIconUrl ? (
                                  <img className="lobby-avatar" src={player.profileIconUrl} alt={player.riotId} />
                                ) : (
                                  <div className="lobby-avatar lobby-avatar-fallback" aria-hidden="true">
                                    {player.riotId.slice(0, 1).toUpperCase()}
                                  </div>
                                )}

                                <div className="lobby-player-copy">
                                  <div className="lobby-headline">
                                    <strong>{player.riotId}</strong>
                                    {player.isActivePlayer ? <span className="active-chip">You</span> : null}
                                  </div>
                                  <p>{player.championName}</p>
                                </div>
                              </div>

                              <div className="lobby-stats">
                                <span>{player.kills}/{player.deaths}/{player.assists} KDA</span>
                                <span>{player.creepScore} CS</span>
                                <span>Lvl {player.level || player.summonerLevel || 0}</span>
                              </div>

                              <div className="lobby-rank-row">
                                <span>{player.rankSummary ?? 'Rank unavailable'}</span>
                                {player.rankedError ? <span className="rank-warning">Rank lookup blocked</span> : null}
                              </div>
                            </article>
                          ))
                        ) : (
                          <p className="empty-state">Start a live game to load the current lobby.</p>
                        )}
                      </div>
                    </section>
                  ),
                )}
              </div>
            </section>
          )}
        </section>
      </section>
    </main>
  );
}

export default App;
