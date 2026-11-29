import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

const ROLES = ['Administrator', 'Sales Staff', 'Mechanic'];

export default function Users() {
  const [users, setUsers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const data = await apiRequest('users.php');
    setUsers(data.users);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
    apiRequest('branches.php').then((d) => setBranches(d.branches)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  function openNew() {
    setError('');
    setMessage('');
    setForm({
      user_id: null,
      username: '',
      full_name: '',
      role: 'Sales Staff',
      branch_id: '',
      password: '',
    });
  }

  function openEdit(u) {
    setError('');
    setMessage('');
    setForm({
      user_id: u.user_id,
      username: u.username,
      full_name: u.full_name,
      role: u.role,
      branch_id: u.branch_id ? String(u.branch_id) : '',
      password: '',
    });
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    const editing = Boolean(form.user_id);
    try {
      await apiRequest('users.php', {
        method: 'POST',
        body: {
          action: editing ? 'update' : 'create',
          user_id: form.user_id,
          username: form.username.trim(),
          full_name: form.full_name.trim(),
          role: form.role,
          branch_id: form.role === 'Administrator' ? null : Number(form.branch_id),
          password: form.password,
        },
      });
      setForm(null);
      setMessage(editing ? 'User updated.' : 'User added.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(u) {
    if (!window.confirm(`Delete the account for ${u.full_name}?`)) return;
    setError('');
    setMessage('');
    try {
      await apiRequest('users.php', { method: 'POST', body: { action: 'delete', user_id: u.user_id } });
      setMessage('User deleted.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Users</h1>
        <button type="button" onClick={openNew}>Add user</button>
      </div>

      {error && <p className="form-error">{error}</p>}
      {message && <p className="form-success">{message}</p>}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Username</th>
              <th>Role</th>
              <th>Branch</th>
              <th>Created</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.user_id}>
                <td>{u.full_name}</td>
                <td>{u.username}</td>
                <td>{u.role}</td>
                <td>{u.branch_name || 'All branches'}</td>
                <td>{u.created_at}</td>
                <td className="actions">
                  <button type="button" className="secondary small" onClick={() => openEdit(u)}>
                    Edit
                  </button>
                  <button type="button" className="danger small" onClick={() => remove(u)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {form && (
        <div className="modal-backdrop" onClick={() => setForm(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{form.user_id ? 'Edit user' : 'Add user'}</h2>
            <form onSubmit={save}>
              <div className="form-grid">
                <label>
                  Full name
                  <input value={form.full_name} onChange={set('full_name')} maxLength={150} required />
                </label>
                <label>
                  Username
                  <input value={form.username} onChange={set('username')} maxLength={50} required />
                </label>
                <label>
                  Role
                  <select value={form.role} onChange={set('role')} required>
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Branch
                  <select
                    value={form.branch_id}
                    onChange={set('branch_id')}
                    disabled={form.role === 'Administrator'}
                    required={form.role !== 'Administrator'}
                  >
                    <option value="">
                      {form.role === 'Administrator' ? 'All branches' : 'Choose...'}
                    </option>
                    {branches.map((b) => (
                      <option key={b.branch_id} value={b.branch_id}>
                        {b.branch_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {form.user_id ? 'New password (optional)' : 'Password'}
                  <input
                    type="password"
                    value={form.password}
                    onChange={set('password')}
                    minLength={form.user_id ? 0 : 8}
                    required={!form.user_id}
                    autoComplete="new-password"
                  />
                </label>
              </div>
              <p className="muted">Passwords must be at least 8 characters.</p>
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