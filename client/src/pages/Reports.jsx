import { useEffect, useState } from 'react';
import { API_BASE, apiRequest } from '../api/client';

function isoDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return isoDate(d);
}

export default function Reports() {
  const [branches, setBranches] = useState([]);
  const [categories, setCategories] = useState([]);
  const [type, setType] = useState('sales');
  const [branchFilter, setBranchFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [from, setFrom] = useState(daysAgo(30));
  const [to, setTo] = useState(isoDate(new Date()));
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiRequest('branches.php').then((d) => setBranches(d.branches)).catch(() => {});
    apiRequest('categories.php').then((d) => setCategories(d.categories)).catch(() => {});
  }, []);

  function reportParams(extra = {}) {
    return {
      type,
      branch_id: branchFilter,
      category_id: categoryFilter,
      from,
      to,
      ...extra,
    };
  }

  async function run() {
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('reports.php', { params: reportParams() });
      setRows(data.rows);
    } catch (err) {
      setError(err.message);
      setRows(null);
    } finally {
      setLoading(false);
    }
  }

  async function exportCsv() {
    setError('');
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(reportParams({ format: 'csv' }))) {
      if (value !== '' && value !== null && value !== undefined) {
        query.append(key, value);
      }
    }

    try {
      const res = await fetch(`${API_BASE}/reports.php?${query.toString()}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Could not export the report.');
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `baiparts-${type}-report.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  const columns = rows && rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <section>
      <div className="page-header">
        <h1>Reports</h1>
      </div>

      <div className="card">
        <div className="filters">
          <label>
            Report
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="sales">Sales</option>
              <option value="stock">Stock on hand</option>
            </select>
          </label>
          <label>
            Branch
            <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
              <option value="">All branches</option>
              {branches.map((b) => (
                <option key={b.branch_id} value={b.branch_id}>
                  {b.branch_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Category
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.category_name}
                </option>
              ))}
            </select>
          </label>
          {type === 'sales' && (
            <>
              <label>
                From
                <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label>
                To
                <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </label>
            </>
          )}
        </div>

        <div className="actions">
          <button type="button" onClick={run} disabled={loading}>
            {loading ? 'Running...' : 'Run report'}
          </button>
          <button type="button" className="secondary" onClick={exportCsv} disabled={!rows}>
            Export CSV
          </button>
        </div>
        {type === 'stock' && (
          <p className="muted">The stock report shows current quantities, so the dates do not apply.</p>
        )}
      </div>

      {error && <p className="form-error">{error}</p>}

      {rows && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th key={col}>{col.replace(/_/g, ' ')}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {columns.map((col) => (
                    <td key={col}>{row[col]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rows && rows.length === 0 && <p className="muted">No rows for these filters.</p>}
    </section>
  );
}