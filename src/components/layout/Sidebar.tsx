import {
  Bell,
  Briefcase,
  Compass,
  FileText,
  HelpCircle,
  Home,
  Settings,
  User,
  UsersRound,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useApp } from '../../context/AppContext';

const PRIMARY_LINKS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/discover', label: 'Discover', icon: Compass },
  { to: '/teams', label: 'Teams', icon: UsersRound },
  { to: '/opportunities', label: 'Invites & Interested', icon: Briefcase },
  { to: '/my-posts', label: 'My Posts', icon: FileText },
  { to: '/notifications', label: 'Notifications', icon: Bell, showBadge: true },
  { to: '/profile', label: 'Profile', icon: User },
];

const BOTTOM_LINKS = [
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/help', label: 'Help / Feedback', icon: HelpCircle },
];

export function Sidebar() {
  const { unreadCount, institution } = useApp();

  return (
    <aside
      aria-label="Primary sidebar navigation"
      className="hidden md:flex md:flex-col md:w-56 lg:w-60 shrink-0 border-r border-[var(--border)] bg-[var(--surface)] min-h-[calc(100dvh-3.5rem)] sticky top-14 self-start transition-colors duration-150"
    >
      <div className="flex-1 px-3 py-4 flex flex-col justify-between gap-6">
        <nav className="space-y-1">
          {PRIMARY_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[14px] font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-[var(--accent-subtle)] text-[var(--accent)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]'
                  }`
                }
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.showBadge && unreadCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[var(--accent)] text-white text-[11px] font-semibold transition-transform duration-150">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-2 pt-4 border-t border-[var(--border)]">
          <nav className="space-y-1">
            {BOTTOM_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-[14px] font-medium transition-colors duration-150 ${
                      isActive
                        ? 'bg-[var(--accent-subtle)] text-[var(--accent)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]'
                    }`
                  }
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="px-3 pt-2 text-[12px] text-[var(--text-muted)]">
            Campus: <span className="font-medium text-[var(--text-secondary)]">{institution.code}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
