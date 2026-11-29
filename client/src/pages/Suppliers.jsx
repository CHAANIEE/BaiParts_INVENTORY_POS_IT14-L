import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const data = await apiRequest('suppliers.php');
    setSuppliers(data.suppliers);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  function openNew() {
    setError('');
    setMessage('');
    setForm({ supplier_id: null, supplier_name: '', contact_person: '', contact_no: '' });
  }

  function openEdit(s) {
    setError('');
    setMessage('');
    setForm({
      supplier_id: s.supplier_id,
      supplier_name: s.supplier_name,
      contact_person: s.contact_person || '',
      contact_no: s.contact_no || '',
    });
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    const editing = Boolean(form.supplier_id);
    try {
      await apiRequest('suppliers.php', {
        method: 'POST',
        body: {
          action: editing ? 'update' : 'create',
          supplier_id: form.supplier_id,
          supplier_name: form.supplier_name.trim(),
          contact_person: form.contact_person.trim(),
          contact_no: form.contact_no.trim(),
        },
      });
      setForm(null);
      setMessage(editing ? 'Supplier updated.' : 'Supplier added.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(s) {
    if (!window.confirm(`Delete ${s.supplier_name}?`)) return;
    setError('');
    setMessage('');
    try {
      await apiRequest('suppliers.php', {
        method: 'POST',
        body: { action: 'delete', supplier_id: s.supplier_id },
      });
      setMessage('Supplier deleted.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Suppliers</h1>
        <button type="button" onClick={openNew}>Add supplier</button>
      </div>

      {error && <p className="form-error">{error}</p>}
      {message && <p className="form-success">{message}</p>}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Supplier</th>
              <th>Contact person</th>
              <th>Contact no.</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {suppliers.map((s) => (
              <tr key={s.supplier_id}>
                <td>{s.supplier_name}</td>
                <td>{s.contact_person}</td>
                <td>{s.contact_no}</td>
                <td className="actions">
                  <button type="button" className="secondary small" onClick={() => openEdit(s)}>
                    Edit
                  </button>
                  <button type="button" className="danger small" onClick={() => remove(s)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {suppliers.length === 0 && <p className="muted">No suppliers yet.</p>}

      {form && (
        <div className="modal-backdrop" onClick={() => setForm(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{form.supplier_id ? 'Edit supplier' : 'Add supplier'}</h2>
            <form onSubmit={save}>
              <label>
                Supplier name
                <input value={form.supplier_name} onChange={set('supplier_name')} maxLength={150} required />
              </label>
              <label>
                Contact person
                <input value={form.contact_person} onChange={set('contact_person')} maxLength={100} />
              </label>
              <label>
                Contact number
                <input value={form.contact_no} onChange={set('contact_no')} maxLength={30} />
              </label>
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