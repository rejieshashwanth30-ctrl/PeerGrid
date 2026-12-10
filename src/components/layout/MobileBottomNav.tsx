import { useState } from 'react';
import { Bell, Compass, Home, PlusCircle, User } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { CreatePostSheet } from '../domain/CreatePostSheet';

const LEFT_NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/discover', label: 'Discover', icon: Compass },
];

const RIGHT_NAV_ITEMS = [
  { to: '/notifications', label: 'Notifications', icon: Bell, showBadge: true },
  { to: '/profile', label: 'Profile', icon: User },
];

export function MobileBottomNav() {
  const { unreadCount } = useApp();
  const [postSheetOpen, setPostSheetOpen] = useState(false);

  return (
    <>
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--surface)] border-t border-[var(--border)] pb-safe transition-colors duration-150"
      >
        <div className="grid grid-cols-5 h-16">
          {LEFT_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'text-[var(--accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`
                }
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="truncate max-w-full">{item.label}</span>
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setPostSheetOpen(true)}
            aria-label="Create Invite or Interested post"
            className="flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors cursor-pointer"
          >
            <PlusCircle className="h-5.5 w-5.5" aria-hidden="true" />
            <span>Create</span>
          </button>

          {RIGHT_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'text-[var(--accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`
                }
              >
                <span className="relative inline-flex">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {item.showBadge && unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-[var(--accent)] text-white text-[10px] font-semibold flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </span>
                <span className="truncate max-w-full">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      <CreatePostSheet open={postSheetOpen} onClose={() => setPostSheetOpen(false)} />
    </>
  );
}
