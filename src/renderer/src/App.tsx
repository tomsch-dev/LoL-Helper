import { FormEvent, useMemo, useState } from 'react';
import { AlertCircle, Loader2, Search, Trophy } from 'lucide-react';
import type { RiotLookupResult } from './types';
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

function App(): JSX.Element {
  const [gameName, setGameName] = useState('');
  const [tagLine, setTagLine] = useState('');
  const [region, setRegion] = useState('europe');
  const [platform, setPlatform] = useState('euw1');
  const [result, setResult] = useState<RiotLookupResult | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const displayName = useMemo(() => {
    if (!result) {
      return 'No player loaded';
    }

    return `${result.account.gameName}#${result.account.tagLine}`;
  }, [result]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const profile = await window.lolHelper.lookupProfile({ gameName, tagLine, region, platform });
      setResult(profile);
    } catch (lookupError) {
      setResult(null);
      setError(lookupError instanceof Error ? lookupError.message : 'Lookup failed.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="workspace">
        <aside className="sidebar">
          <div>
            <p className="eyebrow">LoL Helper</p>
            <h1>Player lookup</h1>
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

            <button type="submit" disabled={isLoading}>
              {isLoading ? <Loader2 className="spin" size={18} /> : <Search size={18} />}
              Lookup
            </button>
          </form>
        </aside>

        <section className="content">
          <header className="profile-header">
            <div>
              <p className="eyebrow">Current player</p>
              <h2>{displayName}</h2>
            </div>
            {result ? <span className="level-pill">Level {result.summoner.summonerLevel}</span> : null}
          </header>

          {error ? (
            <div className="notice" role="alert">
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="stats-grid">
            <article className="panel">
              <p className="eyebrow">Account</p>
              <dl>
                <div>
                  <dt>Riot ID</dt>
                  <dd>{result ? `${result.account.gameName}#${result.account.tagLine}` : '-'}</dd>
                </div>
                <div>
                  <dt>PUUID</dt>
                  <dd className="mono">{result ? `${result.account.puuid.slice(0, 12)}...` : '-'}</dd>
                </div>
              </dl>
            </article>

            <article className="panel">
              <p className="eyebrow">Summoner</p>
              <dl>
                <div>
                  <dt>Profile icon</dt>
                  <dd>{result ? result.summoner.profileIconId : '-'}</dd>
                </div>
                <div>
                  <dt>Summoner ID</dt>
                  <dd className="mono">{result ? `${result.summoner.id.slice(0, 12)}...` : '-'}</dd>
                </div>
              </dl>
            </article>
          </div>

          <section className="ranked-section">
            <div className="section-title">
              <Trophy size={20} />
              <h3>Ranked queues</h3>
            </div>

            <div className="queue-list">
              {result?.ranked.length ? (
                result.ranked.map((queue) => (
                  <article className="queue-card" key={queue.queueType}>
                    <div>
                      <p>{formatQueue(queue.queueType)}</p>
                      <strong>
                        {queue.tier} {queue.rank}
                      </strong>
                    </div>
                    <span>{queue.leaguePoints} LP</span>
                    <span>
                      {queue.wins}W / {queue.losses}L
                    </span>
                  </article>
                ))
              ) : (
                <p className="empty-state">{result ? 'No ranked queues returned.' : 'Look up a Riot ID to load ranked data.'}</p>
              )}
            </div>
          </section>
        </section>
      </section>
    </main>
  );
}

export default App;
