import { useAuth } from '../context/authcontext';
import { LogOut, MapPin } from 'lucide-react';

// Top bar: branch selector, signed-in user, and log out
export default function Navbar() {
  const { user, branches, branchId, setBranchId, logout } = useAuth();
  const currentBranch = branches.find((b) => b.branch_id === branchId);
  const initials = user.full_name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((name) => name[0])
    .join('')
    .toUpperCase();

  return (
    <header className="navbar">
      <div className="navbar-branch">
        {user.role === 'Administrator' ? (
          <label>
            <MapPin className="navbar-branch-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
            <span className="navbar-label">Viewing branch</span>
            <select
              value={branchId ?? ''}
              onChange={(e) => setBranchId(Number(e.target.value))}
              disabled={branches.length === 0}
            >
              {branches.length === 0 && <option value="">No branches available</option>}
              {branches.map((b) => (
                <option key={b.branch_id} value={b.branch_id}>
                  {b.branch_name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div className="navbar-branch-info">
            <MapPin className="navbar-branch-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
            <span className="navbar-label">Your branch</span>
            <strong>{currentBranch ? currentBranch.branch_name : 'Not assigned'}</strong>
          </div>
        )}
      </div>

      <div className="navbar-user">
        <span className="user-avatar" aria-hidden="true">{initials}</span>
        <span className="user-details">
          <strong>{user.full_name}</strong>
          <small>{user.role}</small>
        </span>
        <button type="button" className="navbar-logout" onClick={logout}>
          <LogOut size={15} strokeWidth={1.9} aria-hidden="true" />
          Sign out
        </button>
      </div>
    </header>
  );
}