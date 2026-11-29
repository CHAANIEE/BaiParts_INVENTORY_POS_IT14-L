import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/authcontext';

const peso = (n) =>
  `₱${Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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

export default function PointOfSales() {
  const { branchId } = useAuth();
  const [search, setSearch] = useState('');
  const [parts, setParts] = useState([]);
  const [refresh, setRefresh] = useState(0);
  const [cart, setCart] = useState([]);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let ignore = false;
    apiRequest('sales.php', { params: { mode: 'parts', branch_id: branchId, search } })
      .then((d) => {
        if (!ignore) setParts(d.parts);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [branchId, search, refresh]);

  const total = cart.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);

  function addToCart(p) {
    setError('');
    setReceipt(null);
    const stock = Number(p.quantity_on_hand);
    const found = cart.find((i) => i.part_id === p.part_id);

    if (stock < 1) {
      setError(`${p.part_name} is out of stock at this branch.`);
      return;
    }
    if (found && found.quantity >= stock) {
      setError(`Only ${stock} of ${p.part_name} in stock.`);
      return;
    }

    if (found) {
      setCart(cart.map((i) => (i.part_id === p.part_id ? { ...i, quantity: i.quantity + 1 } : i)));
    } else {
      setCart([
        ...cart,
        {
          part_id: p.part_id,
          part_name: p.part_name,
          unit_price: Number(p.selling_price),
          stock,
          quantity: 1,
        },
      ]);
    }
  }

  function changeQty(partId, value) {
    const item = cart.find((i) => i.part_id === partId);
    const qty = Math.floor(Number(value));
    if (!item || !Number.isFinite(qty) || qty < 1) return;
    if (qty > item.stock) {
      setError(`Only ${item.stock} of ${item.part_name} in stock.`);
      return;
    }
    setError('');
    setCart(cart.map((i) => (i.part_id === partId ? { ...i, quantity: qty } : i)));
  }

  function removeItem(partId) {
    setCart(cart.filter((i) => i.part_id !== partId));
  }

  async function checkout() {
    setError('');
    setReceipt(null);
    setSaving(true);
    try {
      const sale = await apiRequest('sales.php', {
        method: 'POST',
        body: {
          action: 'create',
          branch_id: branchId,
          items: cart.map((i) => ({ part_id: i.part_id, quantity: i.quantity })),
        },
      });
      const data = await apiRequest('receipt.php', { params: { sale_id: sale.sale_id } });
      setReceipt(data.receipt);
      setCart([]);
      setRefresh((n) => n + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Point of Sale</h1>
      </div>

      {error && <p className="form-error">{error}</p>}

      <div className="pos-grid">
        <div>
          <div className="toolbar">
            <input
              placeholder="Search code, name, or brand"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Part</th>
                  <th>Price</th>
                  <th>In stock</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {parts.map((p) => (
                  <tr key={p.part_id}>
                    <td>{p.part_code}</td>
                    <td>{p.part_name}</td>
                    <td>{peso(p.selling_price)}</td>
                    <td>{p.quantity_on_hand}</td>
                    <td>
                      <button
                        type="button"
                        className="small"
                        disabled={Number(p.quantity_on_hand) < 1}
                        onClick={() => addToCart(p)}
                      >
                        Add
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {parts.length === 0 && <p className="muted">No parts match your search.</p>}
        </div>

        <div>
          <div className="card">
            <h2>Current sale</h2>
            {cart.length === 0 ? (
              <p className="muted">Add parts from the list.</p>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Part</th>
                    <th>Qty</th>
                    <th className="right">Amount</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {cart.map((i) => (
                    <tr key={i.part_id}>
                      <td>{i.part_name}</td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          className="cart-qty"
                          value={i.quantity}
                          onChange={(e) => changeQty(i.part_id, e.target.value)}
                        />
                      </td>
                      <td className="right">{peso(i.quantity * i.unit_price)}</td>
                      <td>
                        <button type="button" className="danger small" onClick={() => removeItem(i.part_id)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <p className="receipt-total">Total: {peso(total)}</p>

            <div className="form-actions">
              <button
                type="button"
                className="secondary"
                disabled={cart.length === 0 || saving}
                onClick={() => setCart([])}
              >
                Clear
              </button>
              <button type="button" disabled={cart.length === 0 || saving} onClick={checkout}>
                {saving ? 'Saving...' : 'Checkout'}
              </button>
            </div>
          </div>

          {receipt && (
            <div className="receipt-wrap">
              <p className="form-success">Sale recorded: {receipt.receipt_no}</p>
              <Receipt r={receipt} />
              <div className="form-actions">
                <button type="button" className="secondary" onClick={() => setReceipt(null)}>
                  New sale
                </button>
                <button type="button" onClick={() => window.print()}>
                  Print receipt
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}