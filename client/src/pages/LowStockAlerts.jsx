import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/authcontext';

export default function LowStockAlerts() {
  const { branchId } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('low_stock.php', { params: { branch_id: branchId } });
      setAlerts(data.alerts);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId]);

  return (
    <section>
      <div className="page-header">
        <h1>Low-Stock Alerts</h1>
        <button type="button" className="secondary" onClick={load} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <p className="muted">
        Suggested order = reorder level + last 30 days of sales - stock on hand.
      </p>

      {error && <p className="form-error">{error}</p>}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Part</th>
              <th>Branch</th>
              <th>On hand</th>
              <th>Reorder at</th>
              <th>Suggested order</th>
            </tr>
          </thead>
          <tbody>
            {alerts.map((a) => (
              <tr key={`${a.part_id}-${a.branch_id}`}>
                <td>{a.part_code}</td>
                <td>{a.part_name}</td>
                <td>{a.branch_name}</td>
                <td>{a.quantity_on_hand}</td>
                <td>{a.reorder_level}</td>
                <td>{a.suggested_qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {alerts.length === 0 && !error && (
        <p className="muted">No parts are at or below their reorder level.</p>
      )}
    </section>
  );
}