import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/authcontext';

const peso = (n) =>
  `₱${Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const NEXT_STEPS = {
  Pending: [
    ['Approved', 'Approve'],
    ['Cancelled', 'Cancel'],
  ],
  Approved: [
    ['Ordered', 'Mark ordered'],
    ['Cancelled', 'Cancel'],
  ],
  Ordered: [
    ['Received', 'Mark received'],
    ['Cancelled', 'Cancel'],
  ],
};

export default function PurchaseOrders() {
  const { branchId } = useAuth();
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [parts, setParts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [draft, setDraft] = useState(null);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadOrders() {
    const data = await apiRequest('purchase_orders.php', {
      params: { branch_id: branchId, status: statusFilter },
    });
    setOrders(data.purchase_orders);
  }

  useEffect(() => {
    loadOrders().catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId, statusFilter]);

  useEffect(() => {
    apiRequest('suppliers.php').then((d) => setSuppliers(d.suppliers)).catch(() => {});
  }, []);

  useEffect(() => {
    apiRequest('parts.php', { params: { branch_id: branchId } })
      .then((d) => setParts(d.parts))
      .catch(() => {});
  }, [branchId]);

  function openNew() {
    setError('');
    setMessage('');
    setDraft({ supplier_id: '', lines: [{ part_id: '', quantity: '1' }] });
  }

  function pickSupplier(value) {
    setDraft({ supplier_id: value, lines: [{ part_id: '', quantity: '1' }] });
  }

  function editLine(index, name, value) {
    setDraft((d) => ({
      ...d,
      lines: d.lines.map((line, i) => (i === index ? { ...line, [name]: value } : line)),
    }));
  }

  function addLine() {
    setDraft((d) => ({ ...d, lines: [...d.lines, { part_id: '', quantity: '1' }] }));
  }

  function removeLine(index) {
    setDraft((d) => ({ ...d, lines: d.lines.filter((_, i) => i !== index) }));
  }

  const supplierParts = draft ? parts.filter((p) => String(p.supplier_id) === draft.supplier_id) : [];

  async function createOrder(event) {
    event.preventDefault();
    setError('');
    const items = draft.lines
      .filter((l) => l.part_id !== '')
      .map((l) => ({ part_id: Number(l.part_id), quantity: Number(l.quantity) }));

    if (items.length === 0) {
      setError('Add at least one part to the order.');
      return;
    }

    setSaving(true);
    try {
      await apiRequest('purchase_orders.php', {
        method: 'POST',
        body: {
          action: 'create',
          supplier_id: Number(draft.supplier_id),
          branch_id: branchId,
          items,
        },
      });
      setDraft(null);
      setMessage('Purchase order created.');
      await loadOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(po, status) {
    let question = null;
    if (status === 'Received') {
      question = 'Mark as received? The items will be added to stock at this branch.';
    } else if (status === 'Cancelled') {
      question = 'Cancel this purchase order?';
    }
    if (question && !window.confirm(question)) return;

    setError('');
    setMessage('');
    try {
      await apiRequest('purchase_orders.php', {
        method: 'POST',
        body: { action: 'status', po_id: po.po_id, status },
      });
      setMessage(`Purchase order #${po.po_id} updated to ${status}.`);
      await loadOrders();
    } catch (err) {
      setError(err.message);
    }
  }

  async function openDetail(po) {
    setError('');
    try {
      const data = await apiRequest('purchase_orders.php', { params: { po_id: po.po_id } });
      setDetail(data.purchase_order);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Purchase Orders</h1>
        <button type="button" onClick={openNew}>New purchase order</button>
      </div>

      <div className="filters">
        <label>
          Status
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Ordered">Ordered</option>
            <option value="Received">Received</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </label>
      </div>

      {error && <p className="form-error">{error}</p>}
      {message && <p className="form-success">{message}</p>}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>PO #</th>
              <th>Date</th>
              <th>Supplier</th>
              <th>Branch</th>
              <th>Items</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((po) => (
              <tr key={po.po_id}>
                <td>{po.po_id}</td>
                <td>{po.order_date}</td>
                <td>{po.supplier_name}</td>
                <td>{po.branch_name}</td>
                <td>{po.item_count}</td>
                <td>{po.status}</td>
                <td className="actions">
                  <button type="button" className="secondary small" onClick={() => openDetail(po)}>
                    View
                  </button>
                  {(NEXT_STEPS[po.status] || []).map(([next, label]) => (
                    <button
                      key={next}
                      type="button"
                      className={next === 'Cancelled' ? 'danger small' : 'small'}
                      onClick={() => changeStatus(po, next)}
                    >
                      {label}
                    </button>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {orders.length === 0 && <p className="muted">No purchase orders for these filters.</p>}

      {draft && (
        <div className="modal-backdrop" onClick={() => setDraft(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>New purchase order</h2>
            <form onSubmit={createOrder}>
              <label>
                Supplier
                <select
                  value={draft.supplier_id}
                  onChange={(e) => pickSupplier(e.target.value)}
                  required
                >
                  <option value="">Choose...</option>
                  {suppliers.map((s) => (
                    <option key={s.supplier_id} value={s.supplier_id}>
                      {s.supplier_name}
                    </option>
                  ))}
                </select>
              </label>

              {draft.supplier_id && supplierParts.length === 0 && (
                <p className="muted">This supplier has no parts yet. Add parts with this supplier first.</p>
              )}

              {draft.supplier_id &&
                draft.lines.map((line, index) => (
                  <div className="filters" key={index}>
                    <label>
                      Part
                      <select
                        value={line.part_id}
                        onChange={(e) => editLine(index, 'part_id', e.target.value)}
                      >
                        <option value="">Choose...</option>
                        {supplierParts.map((p) => (
                          <option key={p.part_id} value={p.part_id}>
                            {p.part_code} - {p.part_name} ({peso(p.unit_cost)})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Quantity
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={line.quantity}
                        onChange={(e) => editLine(index, 'quantity', e.target.value)}
                        style={{ width: 90 }}
                      />
                    </label>
                    {draft.lines.length > 1 && (
                      <button type="button" className="danger small" onClick={() => removeLine(index)}>
                        Remove
                      </button>
                    )}
                  </div>
                ))}

              {draft.supplier_id && (
                <button type="button" className="secondary small" onClick={addLine}>
                  Add another part
                </button>
              )}

              <div className="form-actions">
                <button type="button" className="secondary" onClick={() => setDraft(null)}>
                  Cancel
                </button>
                <button type="submit" disabled={saving || !draft.supplier_id}>
                  {saving ? 'Saving...' : 'Create order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detail && (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Purchase order #{detail.po_id}</h2>
            <p className="muted">
              {detail.supplier_name} - {detail.branch_name}
              <br />
              Date {detail.order_date} - Status {detail.status} - Created by {detail.created_by_name}
            </p>
            <table className="table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Part</th>
                  <th>Quantity</th>
                  <th className="right">Unit cost</th>
                  <th className="right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {detail.items.map((i) => (
                  <tr key={i.part_id}>
                    <td>{i.part_code}</td>
                    <td>{i.part_name}</td>
                    <td>{i.quantity}</td>
                    <td className="right">{peso(i.unit_cost)}</td>
                    <td className="right">{peso(i.quantity * i.unit_cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="form-actions">
              <button type="button" className="secondary" onClick={() => setDetail(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}