import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/authcontext';

const peso = (n) =>
  `₱${Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function isoDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function Receipt({ r }) {
  return (
    <div className="receipt">
      <h3>BaiParts</h3>
      <p>
        {r.branch_name}
        <br />
        {r.address}
      </p>
      <p>
        Receipt {r.receipt_no}
        <br />
        {r.sale_date}
        <br />
        Cashier: {r.cashier_name}
      </p>
      <table className="receipt-table">
        <tbody>
          {r.items.map((item, i) => (
            <tr key={i}>
              <td>{item.part_name}</td>
              <td>
                {item.quantity} x {peso(item.unit_price)}
              </td>
              <td className="right">{peso(item.line_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="receipt-total">Total: {peso(r.total_amount)}</p>
    </div>
  );
}

export default function SalesHistory() {
  const { branchId } = useAuth();
  const [from, setFrom] = useState(isoDate(new Date()));
  const [to, setTo] = useState(isoDate(new Date()));
  const [sales, setSales] = useState([]);
  const [viewing, setViewing] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('sales.php', { params: { branch_id: branchId, from, to } });
      setSales(data.sales);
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

  async function view(sale) {
    setError('');
    try {
      const data = await apiRequest('receipt.php', { params: { sale_id: sale.sale_id } });
      setViewing(data.receipt);
    } catch (err) {
      setError(err.message);
    }
  }

  const total = sales.reduce((sum, s) => sum + Number(s.total_amount), 0);

  return (
    <section>
      <div className="page-header">
        <h1>Sales History</h1>
      </div>

      <div className="filters">
        <label>
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button type="button" onClick={load} disabled={loading}>
          {loading ? 'Loading...' : 'Apply'}
        </button>
      </div>

      {error && <p className="form-error">{error}</p>}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Receipt</th>
              <th>Date and time</th>
              <th>Branch</th>
              <th>Cashier</th>
              <th className="right">Total</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {sales.map((s) => (
              <tr key={s.sale_id}>
                <td>{s.receipt_no}</td>
                <td>{s.sale_date}</td>
                <td>{s.branch_name}</td>
                <td>{s.cashier_name}</td>
                <td className="right">{peso(s.total_amount)}</td>
                <td>
                  <button type="button" className="secondary small" onClick={() => view(s)}>
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sales.length === 0 && <p className="muted">No sales for these dates.</p>}
      {sales.length > 0 && <p className="receipt-total">Total for these sales: {peso(total)}</p>}

      {viewing && (
        <div className="modal-backdrop" onClick={() => setViewing(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <Receipt r={viewing} />
            <div className="form-actions">
              <button type="button" className="secondary" onClick={() => setViewing(null)}>
                Close
              </button>
              <button type="button" onClick={() => window.print()}>
                Print
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}