import { ACTIVITY_LABEL, type Stats } from '../types';
import { formatNumber } from '../lib/format';

interface ScoreboardProps {
  stats: Stats;
  who: string;
}

function Readout({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <div className="readout">
      <dt className="readout-label">{label}</dt>
      <dd className="readout-value">
        <span className="digits">{formatNumber(value)}</span> <span className="readout-unit">{unit}</span>
      </dd>
    </div>
  );
}

/** Stadium-scoreboard summary: last 7 days and all-time, plus a per-activity split. */
export function Scoreboard({ stats, who }: ScoreboardProps) {
  const top = stats.byActivity[0]?.minutes ?? 0;
  return (
    <section className="scoreboard" aria-labelledby="scoreboard-title">
      <h2 id="scoreboard-title" className="scoreboard-title">
        Scoreboard <span className="scoreboard-who">· {who}</span>
      </h2>
      <div className="scoreboard-panels">
        <div className="scoreboard-panel">
          <h3 className="panel-title">Last 7 days</h3>
          <dl className="readouts">
            <Readout label="Minutes" value={stats.week.minutes} unit="min" />
            <Readout label="Sessions" value={stats.week.sessions} unit="sessions" />
          </dl>
        </div>
        <div className="scoreboard-panel">
          <h3 className="panel-title">All time</h3>
          <dl className="readouts">
            <Readout label="Minutes" value={stats.allTime.minutes} unit="min" />
            <Readout label="Sessions" value={stats.allTime.sessions} unit="sessions" />
          </dl>
        </div>
        <div className="scoreboard-panel scoreboard-split">
          <h3 className="panel-title">Minutes by activity</h3>
          {stats.byActivity.length ? (
            <ul className="split-list">
              {stats.byActivity.map((a) => (
                <li key={a.activity} className="split-row">
                  <span className="split-name">{ACTIVITY_LABEL[a.activity]}</span>
                  <span className="split-track" aria-hidden="true">
                    <span
                      className={`split-bar bar-${a.activity}`}
                      style={{ inlineSize: `${top ? Math.max(4, (a.minutes / top) * 100) : 0}%` }}
                    />
                  </span>
                  <span className="split-value">{formatNumber(a.minutes)} min</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="panel-empty">No sessions yet.</p>
          )}
        </div>
      </div>
    </section>
  );
}
