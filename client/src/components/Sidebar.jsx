import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/authcontext';

// Side menu: lists only the pages the signed-in role is allowed to open
export default function Sidebar({ items }) {
  const { user } = useAuth();

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="brand-mark" aria-hidden="true">B</span>
        <span>
          <strong>BaiParts</strong>
          <small>Inventory &amp; sales</small>
        </span>
      </div>
      <nav aria-label="Main navigation">
        <p className="sidebar-caption">WORKSPACE</p>
        {items
          .filter((item) => item.roles.includes(user.role))
          .map((item) => (
            <NavLink key={item.path} to={item.path} end className="nav-link">
              <span className="nav-indicator" aria-hidden="true" />
              {item.label}
            </NavLink>
          ))}
      </nav>
      <div className="sidebar-footer">
        <span className="sidebar-status-dot" />
        <span>System ready</span>
      </div>
    </aside>
  );
}