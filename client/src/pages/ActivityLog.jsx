import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

const PAGE_SIZE = 100;

const TABLES = [
  'branches',
  'categories',
  'suppliers',
  'parts',
  'stock_movements',
  'sales',
  'purchase_orders',
  'users',
];

function isoDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return isoDate(d);
}

export default function ActivityLog() {
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [filters, setFilters] = useState({
    from: daysAgo(30),
    to: isoDate(new Date()),
    user_id: '',
    table: '',
  });
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function run(start = 0) {
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('activity_logs.php', {
        params: { ...filters, limit: PAGE_SIZE, offset: start },
      });
      setLogs(data.logs);
      setOffset(start);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    apiRequest('users.php').then((d) => setUsers(d.users)).catch(() => {});
    run(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (name) => (e) => setFilters((f) => ({ ...f, [name]: e.target.value }));

  return (
    <section>
      <div className="page-header">
        <h1>Activity Log</h1>
      </div>

      <div className="filters">
        <label>
          From
          <input type="date" value={filters.from} onChange={set('from')} />
        </label>
        <label>
          To
          <input type="date" value={filters.to} onChange={set('to')} />
        </label>
        <label>
          User
          <select value={filters.user_id} onChange={set('user_id')}>
            <option value="">All users</option>
            {users.map((u) => (
              <option key={u.user_id} value={u.user_id}>
                {u.full_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Table
          <select value={filters.table} onChange={set('table')}>
            <option value="">All tables</option>
            {TABLES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => run(0)} disabled={loading}>
          {loading ? 'Loading...' : 'Apply'}
        </button>
      </div>

      {error && <p className="form-error">{error}</p>}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Time</th>
              <th>User</th>
              <th>Action</th>
              <th>Table</th>
              <th>Record</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.log_id}>
                <td>{l.created_at}</td>
                <td>{l.username}</td>
                <td>{l.action}</td>
                <td>{l.table_name}</td>
                <td>{l.record_id ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {logs.length === 0 && !error && <p className="muted">No activity for these filters.</p>}

      <div className="actions">
        <button
          type="button"
          className="secondary"
          onClick={() => run(Math.max(0, offset - PAGE_SIZE))}
          disabled={offset === 0 || loading}
        >
          Previous
        </button>
        <span className="muted">
          {logs.length > 0 ? `Rows ${offset + 1} to ${offset + logs.length}` : 'No rows'}
        </span>
        <button
          type="button"
          className="secondary"
          onClick={() => run(offset + PAGE_SIZE)}
          disabled={logs.length < PAGE_SIZE || loading}
        >
          Next
        </button>
      </div>
    </section>
  );
}