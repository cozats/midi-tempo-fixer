import { useState, useCallback } from 'react';

const API = '';

function StatusBadge({ status }) {
  const map = {
    ready: { label: 'Needs Fix', cls: 'badge-ready' },
    has_tempo: { label: 'Has Tempo', cls: 'badge-has-tempo' },
    no_bpm: { label: 'No BPM', cls: 'badge-no-bpm' },
    error: { label: 'Error', cls: 'badge-error' },
  };
  const info = map[status] || { label: status, cls: '' };
  return <span className={`badge ${info.cls}`}>{info.label}</span>;
}

function ResultBadge({ success }) {
  return success
    ? <span className="badge badge-fixed">Fixed</span>
    : <span className="badge badge-failed">Failed</span>;
}

export default function App() {
  const [folder, setFolder] = useState('');
  const [files, setFiles] = useState([]);
  const [summary, setSummary] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [results, setResults] = useState(null);
  const [phase, setPhase] = useState('idle'); // idle | scanning | scanned | fixing | done
  const [error, setError] = useState(null);

  const fixableFiles = files.filter(f => f.status === 'ready');

  const scan = useCallback(async () => {
    if (!folder.trim()) return;
    setError(null);
    setPhase('scanning');
    setResults(null);

    try {
      const res = await fetch(`${API}/api/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folder: folder.trim() }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Scan failed');
      }
      const data = await res.json();
      setFiles(data.files);
      setSummary(data.summary);
      setSelected(new Set(data.files.filter(f => f.status === 'ready').map(f => f.filename)));
      setPhase('scanned');
    } catch (e) {
      setError(e.message);
      setPhase('idle');
    }
  }, [folder]);

  const fix = useCallback(async () => {
    if (selected.size === 0) return;
    setPhase('fixing');
    setError(null);

    try {
      const res = await fetch(`${API}/api/fix`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folder: folder.trim(), filenames: [...selected] }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Fix failed');
      }
      const data = await res.json();
      setResults(data);
      setPhase('done');
    } catch (e) {
      setError(e.message);
      setPhase('scanned');
    }
  }, [folder, selected]);

  const reset = () => {
    setFiles([]);
    setSummary(null);
    setSelected(new Set());
    setResults(null);
    setPhase('idle');
    setError(null);
  };

  const toggleFile = (filename) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(filename) ? next.delete(filename) : next.add(filename);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === fixableFiles.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(fixableFiles.map(f => f.filename)));
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') scan();
  };

  // Build a result lookup map
  const resultMap = {};
  if (results) {
    for (const r of results.results) {
      resultMap[r.filename] = r;
    }
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">midi-tempo-fixer</h1>
        <p className="app-subtitle">
          Detect and inject missing tempo events from filename BPM patterns
        </p>
      </header>

      {/* Input */}
      <div className="input-row">
        <input
          type="text"
          className="folder-input"
          placeholder="/path/to/midi/folder"
          value={folder}
          onChange={e => setFolder(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={phase === 'scanning' || phase === 'fixing'}
        />
        {phase === 'idle' || phase === 'scanned' ? (
          <button
            className="btn btn-primary"
            onClick={scan}
            disabled={!folder.trim() || phase === 'scanning'}
          >
            Scan
          </button>
        ) : null}
        {(phase === 'scanned' || phase === 'done') && (
          <button className="btn btn-reset" onClick={reset}>
            Reset
          </button>
        )}
      </div>

      {error && <p className="error-text">{error}</p>}

      {/* Loading */}
      {phase === 'scanning' && (
        <p className="loading-text">
          <span className="spinner">●</span> Scanning folder…
        </p>
      )}
      {phase === 'fixing' && (
        <p className="loading-text">
          <span className="spinner">●</span> Applying tempo fixes…
        </p>
      )}

      {/* Results Banner */}
      {phase === 'done' && results && (
        <div className={`results-banner ${results.summary.failed > 0 ? 'has-errors' : ''}`}>
          <span className="results-text">
            <strong>{results.summary.fixed}</strong> file{results.summary.fixed !== 1 ? 's' : ''} fixed
            {results.summary.failed > 0 && (
              <>, <strong>{results.summary.failed}</strong> failed</>
            )}
          </span>
          <button className="btn btn-primary" onClick={scan}>
            Re-scan
          </button>
        </div>
      )}

      {/* Summary */}
      {summary && phase !== 'idle' && (
        <div className="summary-bar">
          <div className="summary-item">
            <span className="summary-count total">{summary.total}</span> files
          </div>
          <div className="summary-item">
            <span className="summary-count ready">{summary.ready}</span> fixable
          </div>
          <div className="summary-item">
            <span className="summary-count has-tempo">{summary.has_tempo}</span> have tempo
          </div>
          {summary.no_bpm > 0 && (
            <div className="summary-item">
              <span className="summary-count no-bpm">{summary.no_bpm}</span> no BPM
            </div>
          )}
          {summary.error > 0 && (
            <div className="summary-item">
              <span className="summary-count error">{summary.error}</span> errors
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      {phase === 'scanned' && fixableFiles.length > 0 && (
        <div className="actions-bar">
          <div className="actions-left">
            <button
              className="btn btn-fix"
              onClick={fix}
              disabled={selected.size === 0}
            >
              Fix {selected.size} file{selected.size !== 1 ? 's' : ''}
            </button>
            <span className="fixable-count">
              {selected.size} of {fixableFiles.length} selected
            </span>
          </div>
        </div>
      )}

      {/* File Table */}
      {files.length > 0 && phase !== 'idle' && (
        <table className="file-table">
          <thead>
            <tr>
              {phase === 'scanned' && fixableFiles.length > 0 && (
                <th className="checkbox-cell">
                  <input
                    type="checkbox"
                    checked={selected.size === fixableFiles.length && fixableFiles.length > 0}
                    onChange={toggleAll}
                  />
                </th>
              )}
              <th>File</th>
              <th>Status</th>
              <th>BPM</th>
              {phase === 'done' && <th>Result</th>}
            </tr>
          </thead>
          <tbody>
            {files.map(f => (
              <tr key={f.filename}>
                {phase === 'scanned' && fixableFiles.length > 0 && (
                  <td className="checkbox-cell">
                    {f.status === 'ready' && (
                      <input
                        type="checkbox"
                        checked={selected.has(f.filename)}
                        onChange={() => toggleFile(f.filename)}
                      />
                    )}
                  </td>
                )}
                <td className="file-name">{f.filename}</td>
                <td><StatusBadge status={f.status} /></td>
                <td className="bpm-value" style={{
                  color: f.detected_bpm || f.existing_bpm
                    ? 'var(--text-primary)'
                    : 'var(--text-tertiary)'
                }}>
                  {f.existing_bpm
                    ? `${f.existing_bpm}`
                    : f.detected_bpm
                      ? `${f.detected_bpm}`
                      : '—'}
                </td>
                {phase === 'done' && (
                  <td>
                    {resultMap[f.filename]
                      ? <ResultBadge success={resultMap[f.filename].success} />
                      : <span style={{ color: 'var(--text-tertiary)' }}>—</span>}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Empty state after scan */}
      {phase === 'scanned' && files.length === 0 && (
        <div className="empty-state">No MIDI files found in this folder.</div>
      )}
    </div>
  );
}
