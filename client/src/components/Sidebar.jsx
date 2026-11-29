import { NavLink } from 'react-router-dom';
import { Boxes } from 'lucide-react';
import { useAuth } from '../context/authcontext';

// Side menu: lists only the pages the signed-in role is allowed to open
export default function Sidebar({ items }) {
  const { user } = useAuth();

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="brand-mark" aria-hidden="true">
          <Boxes size={21} strokeWidth={2} />
        </span>
        <span>
          <strong>BaiParts</strong>
          <small>Inventory &amp; sales</small>
        </span>
      </div>
      <nav aria-label="Main navigation">
        <p className="sidebar-caption">WORKSPACE</p>
        {items
          .filter((item) => item.roles.includes(user.role))
          .map((item) => {
            const Icon = item.Icon;
            return (
              <NavLink key={item.path} to={item.path} end className="nav-link">
                <Icon className="nav-icon" size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
      </nav>
      <div className="sidebar-footer">
        <span className="sidebar-status-dot" />
        <span>System ready</span>
      </div>
    </aside>
  );
}