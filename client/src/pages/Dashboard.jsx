import { useEffect, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from 'chart.js';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/authcontext';

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const peso = (n) =>
  `₱${Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function Stat({ label, value }) {
  return (
    <div className="stat-card">
      <span className="muted">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function LowStockTable({ rows }) {
  if (rows.length === 0) {
    return <p className="muted">No parts are at or below their reorder level.</p>;
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Code</th>
            <th>Part</th>
            <th>Branch</th>
            <th>On hand</th>
            <th>Reorder at</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.part_code}-${r.branch_name}`}>
              <td>{r.part_code}</td>
              <td>{r.part_name}</td>
              <td>{r.branch_name}</td>
              <td>{r.quantity_on_hand}</td>
              <td>{r.reorder_level}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Dashboard() {
  const { user, branchId } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('dashboard.php', { params: { branch_id: branchId } })
      .then(setData)
      .catch((err) => setError(err.message));
  }, [branchId]);

  if (error) return <p className="form-error">{error}</p>;
  if (!data) return <p className="status-text">Loading...</p>;

  if (user.role === 'Sales Staff') {
    return (
      <section>
        <h1>Dashboard</h1>
        <div className="stat-cards">
          <Stat label="My receipts today" value={data.my_today.receipts} />
          <Stat label="My sales today" value={peso(data.my_today.total)} />
        </div>
        <p className="muted">Use Point of Sale to record a sale.</p>
      </section>
    );
  }

  if (user.role === 'Mechanic') {
    return (
      <section>
        <h1>Dashboard</h1>
        <div className="card">
          <h2>Low stock</h2>
          <LowStockTable rows={data.low_stock} />
        </div>
      </section>
    );
  }

  const days = [...new Set(data.sales_by_day.map((r) => r.day))].sort();
  const totals = days.map((day) =>
    data.sales_by_day
      .filter((r) => r.day === day)
      .reduce((sum, r) => sum + Number(r.total), 0)
  );

  return (
    <section>
      <h1>Dashboard</h1>

      <div className="stat-cards">
        <Stat label="Receipts today" value={data.today.receipts} />
        <Stat label="Sales today" value={peso(data.today.total)} />
        <Stat label="Stock value (at cost)" value={peso(data.stock_value)} />
        <Stat label="Low-stock items" value={data.low_stock_count} />
      </div>

      <div className="two-col">
        <div className="card">
          <h2>Sales, last 7 days</h2>
          <div className="chart-box">
            <Bar
              data={{
                labels: days,
                datasets: [{ label: 'Sales', data: totals, backgroundColor: '#1d4ed8' }],
              }}
              options={{ maintainAspectRatio: false, plugins: { legend: { display: false } } }}
            />
          </div>
        </div>

        <div className="card">
          <h2>Top parts, last 30 days</h2>
          {data.top_parts.length === 0 ? (
            <p className="muted">No sales yet.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Part</th>
                  <th>Sold</th>
                </tr>
              </thead>
              <tbody>
                {data.top_parts.map((p, i) => (
                  <tr key={`${p.part_name}-${i}`}>
                    <td>{p.part_name}</td>
                    <td>{p.sold}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Low stock</h2>
        <LowStockTable rows={data.low_stock} />
      </div>
    </section>
  );
}