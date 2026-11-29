import { useAuth } from '../context/authcontext';

// Top bar: branch selector, signed-in user, and log out
export default function Navbar() {
  const { user, branches, branchId, setBranchId, logout } = useAuth();
  const currentBranch = branches.find((b) => b.branch_id === branchId);

  return (
    <header className="navbar">
      <div className="navbar-branch">
        {user.role === 'Administrator' ? (
          <label>
            Branch{' '}
            <select value={branchId ?? ''} onChange={(e) => setBranchId(Number(e.target.value))}>
              {branches.map((b) => (
                <option key={b.branch_id} value={b.branch_id}>
                  {b.branch_name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span>
            Branch: <strong>{currentBranch ? currentBranch.branch_name : 'Not assigned'}</strong>
          </span>
        )}
      </div>

      <div className="navbar-user">
        <span>
          {user.full_name} ({user.role})
        </span>
        <button type="button" onClick={logout}>
          Log out
        </button>
      </div>
    </header>
  );
}