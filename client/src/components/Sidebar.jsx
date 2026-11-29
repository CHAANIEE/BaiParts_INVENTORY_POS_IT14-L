import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/authcontext';

// Side menu: lists only the pages the signed-in role is allowed to open
export default function Sidebar({ items }) {
  const { user } = useAuth();

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">BaiParts</div>
      <nav>
        {items
          .filter((item) => item.roles.includes(user.role))
          .map((item) => (
            <NavLink key={item.path} to={item.path} end className="nav-link">
              {item.label}
            </NavLink>
          ))}
      </nav>
    </aside>
  );
}