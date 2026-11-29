import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/authcontext';

function isoDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return isoDate(d);
}

const TYPE_LABEL = { IN: 'Stock in', OUT: 'Stock out', ADJUST: 'Adjustment' };

function signed(m) {
  const q = Number(m.quantity);
  if (m.movement_type === 'IN') return `+${q}`;
  if (m.movement_type === 'OUT') return `-${q}`;
  return q > 0 ? `+${q}` : `${q}`;
}

export default function StockMovements() {
  const { user, branchId } = useAuth();
  const isAdmin = user.role === 'Administrator';

  const [movements, setMovements] = useState([]);
  const [parts, setParts] = useState([]);
  const [filters, setFilters] = useState({
    from: daysAgo(30),
    to: isoDate(new Date()),
    type: '',
    part_id: '',
  });
  const [record, setRecord] = useState({ movement_type: 'IN', part_id: '', quantity: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const data = await apiRequest('stock_movement.php', {
      params: {
        branch_id: branchId,
        from: filters.from,
        to: filters.to,
        part_id: filters.part_id,
        type: isAdmin ? filters.type : '',
      },
    });
    setMovements(data.movements);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
    if (isAdmin) {
      apiRequest('parts.php', { params: { branch_id: branchId } })
        .then((d) => setParts(d.parts))
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId]);

  function applyFilters() {
    setError('');
    load().catch((err) => setError(err.message));
  }

  async function recordMovement(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      await apiRequest('stock_movement.php', {
        method: 'POST',
        body: {
          action: 'record',
          branch_id: branchId,
          movement_type: record.movement_type,
          part_id: Number(record.part_id),
          quantity: Number(record.quantity),
        },
      });
      setRecord({ movement_type: 'IN', part_id: '', quantity: '' });
      setMessage('Stock updated.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Stock Movements</h1>
      </div>

      {error && <p className="form-error">{error}</p>}
      {message && <p className="form-success">{message}</p>}

      {isAdmin && (
        <div className="card">
          <h2>Record a movement</h2>
          <form className="filters" onSubmit={recordMovement}>
            <label>
              Type
              <select
                value={record.movement_type}
                onChange={(e) => setRecord({ ...record, movement_type: e.target.value })}
              >
                <option value="IN">Stock in</option>
                <option value="OUT">Stock out</option>
                <option value="ADJUST">Adjustment</option>
              </select>
            </label>
            <label>
              Part
              <select
                value={record.part_id}
                onChange={(e) => setRecord({ ...record, part_id: e.target.value })}
                required
              >
                <option value="">Choose...</option>
                {parts.map((p) => (
                  <option key={p.part_id} value={p.part_id}>
                    {p.part_code} - {p.part_name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantity
              <input
                type="number"
                step="1"
                value={record.quantity}
                onChange={(e) => setRecord({ ...record, quantity: e.target.value })}
                required
              />
            </label>
            <button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Record'}
            </button>
          </form>
          <p className="muted">
            Adjustments can be negative, such as -2 for a count shortfall. Stock in and stock out must be 1 or more.
          </p>
        </div>
      )}

      <div className="filters">
        <label>
          From
          <input
            type="date"
            value={filters.from}
            onChange={(e) => setFilters({ ...filters, from: e.target.value })}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={filters.to}
            onChange={(e) => setFilters({ ...filters, to: e.target.value })}
          />
        </label>
        {isAdmin && (
          <>
            <label>
              Type
              <select
                value={filters.type}
                onChange={(e) => setFilters({ ...filters, type: e.target.value })}
              >
                <option value="">All</option>
                <option value="IN">Stock in</option>
                <option value="OUT">Stock out</option>
                <option value="ADJUST">Adjustment</option>
              </select>
            </label>
            <label>
              Part
              <select
                value={filters.part_id}
                onChange={(e) => setFilters({ ...filters, part_id: e.target.value })}
              >
                <option value="">All parts</option>
                {parts.map((p) => (
                  <option key={p.part_id} value={p.part_id}>
                    {p.part_code} - {p.part_name}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <button type="button" onClick={applyFilters}>Apply</button>
      </div>

      {!isAdmin && <p className="muted">Showing stock out (sales) for your branch.</p>}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Type</th>
              <th>Code</th>
              <th>Part</th>
              <th>Quantity</th>
              <th>Branch</th>
              <th>By</th>
              <th>Reference</th>
            </tr>
          </thead>
          <tbody>
            {movements.map((m) => (
              <tr key={m.movement_id}>
                <td>{m.moved_at}</td>
                <td>{TYPE_LABEL[m.movement_type]}</td>
                <td>{m.part_code}</td>
                <td>{m.part_name}</td>
                <td>{signed(m)}</td>
                <td>{m.branch_name}</td>
                <td>{m.moved_by_name}</td>
                <td>
                  {m.sale_id ? `Sale #${m.sale_id}` : m.po_id ? `PO #${m.po_id}` : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {movements.length === 0 && <p className="muted">No movements for these filters.</p>}
    </section>
  );
}