import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/authcontext';

const peso = (n) =>
  `₱${Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const EMPTY = {
  part_id: null,
  part_code: '',
  part_name: '',
  brand: '',
  category_id: '',
  supplier_id: '',
  unit_cost: '',
  selling_price: '',
  reorder_level: '0',
};

export default function Parts() {
  const { user, branchId } = useAuth();
  const isAdmin = user.role === 'Administrator';

  const [parts, setParts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadParts() {
    const data = await apiRequest('parts.php', { params: { branch_id: branchId } });
    setParts(data.parts);
  }

  useEffect(() => {
    loadParts().catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId]);

  useEffect(() => {
    apiRequest('categories.php').then((d) => setCategories(d.categories)).catch(() => {});
    if (isAdmin) {
      apiRequest('suppliers.php').then((d) => setSuppliers(d.suppliers)).catch(() => {});
    }
  }, [isAdmin]);

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const term = search.trim().toLowerCase();
  const shown = parts.filter(
    (p) =>
      term === '' ||
      p.part_code.toLowerCase().includes(term) ||
      p.part_name.toLowerCase().includes(term) ||
      (p.brand || '').toLowerCase().includes(term)
  );

  function openNew() {
    setError('');
    setMessage('');
    setForm({ ...EMPTY });
  }

  function openEdit(p) {
    setError('');
    setMessage('');
    setForm({
      part_id: p.part_id,
      part_code: p.part_code,
      part_name: p.part_name,
      brand: p.brand || '',
      category_id: String(p.category_id),
      supplier_id: String(p.supplier_id),
      unit_cost: String(p.unit_cost),
      selling_price: String(p.selling_price),
      reorder_level: String(p.reorder_level ?? 0),
    });
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    const editing = Boolean(form.part_id);
    try {
      await apiRequest('parts.php', {
        method: 'POST',
        body: {
          action: editing ? 'update' : 'create',
          part_id: form.part_id,
          part_code: form.part_code.trim(),
          part_name: form.part_name.trim(),
          brand: form.brand.trim(),
          category_id: Number(form.category_id),
          supplier_id: Number(form.supplier_id),
          unit_cost: form.unit_cost,
          selling_price: form.selling_price,
          reorder_level: Number(form.reorder_level),
          branch_id: branchId,
        },
      });
      setForm(null);
      setMessage(editing ? 'Part updated.' : 'Part added.');
      await loadParts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(p) {
    if (!window.confirm(`Delete ${p.part_name}? This cannot be undone.`)) return;
    setError('');
    setMessage('');
    try {
      await apiRequest('parts.php', { method: 'POST', body: { action: 'delete', part_id: p.part_id } });
      setMessage('Part deleted.');
      await loadParts();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Parts</h1>
        {isAdmin && <button type="button" onClick={openNew}>Add part</button>}
      </div>

      <div className="toolbar">
        <input
          placeholder="Search code, name, or brand"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="muted">
          Showing {shown.length} of {parts.length}
        </span>
      </div>

      {error && <p className="form-error">{error}</p>}
      {message && <p className="form-success">{message}</p>}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Part</th>
              <th>Brand</th>
              <th>Category</th>
              <th>Supplier</th>
              <th>Cost</th>
              <th>Price</th>
              <th>On hand</th>
              <th>Reorder at</th>
              <th>Status</th>
              {isAdmin && <th></th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const low =
                Number(p.reorder_level) > 0 && Number(p.quantity_on_hand) <= Number(p.reorder_level);
              return (
                <tr key={p.part_id}>
                  <td>{p.part_code}</td>
                  <td>{p.part_name}</td>
                  <td>{p.brand}</td>
                  <td>{p.category_name}</td>
                  <td>{p.supplier_name}</td>
                  <td>{peso(p.unit_cost)}</td>
                  <td>{peso(p.selling_price)}</td>
                  <td>{p.quantity_on_hand}</td>
                  <td>{p.reorder_level}</td>
                  <td>
                    <span className={`badge ${low ? 'low' : 'ok'}`}>{low ? 'Low' : 'OK'}</span>
                  </td>
                  {isAdmin && (
                    <td className="actions">
                      <button type="button" className="secondary small" onClick={() => openEdit(p)}>
                        Edit
                      </button>
                      <button type="button" className="danger small" onClick={() => remove(p)}>
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {form && (
        <div className="modal-backdrop" onClick={() => setForm(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{form.part_id ? 'Edit part' : 'Add part'}</h2>
            <form onSubmit={save}>
              <div className="form-grid">
                <label>
                  Part code
                  <input value={form.part_code} onChange={set('part_code')} maxLength={50} required />
                </label>
                <label>
                  Part name
                  <input value={form.part_name} onChange={set('part_name')} maxLength={150} required />
                </label>
                <label>
                  Brand
                  <input value={form.brand} onChange={set('brand')} maxLength={100} />
                </label>
                <label>
                  Category
                  <select value={form.category_id} onChange={set('category_id')} required>
                    <option value="">Choose...</option>
                    {categories.map((c) => (
                      <option key={c.category_id} value={c.category_id}>
                        {c.category_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Supplier
                  <select value={form.supplier_id} onChange={set('supplier_id')} required>
                    <option value="">Choose...</option>
                    {suppliers.map((s) => (
                      <option key={s.supplier_id} value={s.supplier_id}>
                        {s.supplier_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Unit cost (₱)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.unit_cost}
                    onChange={set('unit_cost')}
                    required
                  />
                </label>
                <label>
                  Selling price (₱)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.selling_price}
                    onChange={set('selling_price')}
                    required
                  />
                </label>
                <label>
                  Reorder level
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.reorder_level}
                    onChange={set('reorder_level')}
                    required
                  />
                </label>
              </div>
              <p className="muted">
                The reorder level applies to {form.part_id ? 'the selected branch' : 'every branch'}.
              </p>
              <div className="form-actions">
                <button type="button" className="secondary" onClick={() => setForm(null)}>
                  Cancel
                </button>
                <button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}