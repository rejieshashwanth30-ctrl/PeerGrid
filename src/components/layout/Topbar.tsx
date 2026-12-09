import React, { useEffect, useRef, useState } from 'react';
import { Bell, Download, LogOut, Moon, Search, Settings, Sun, User as UserIcon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { usePwa } from '../../context/PwaContext';
import { useTheme } from '../../context/ThemeContext';
import { getInitials } from '../../utils/date';
import { NotificationPanel } from '../domain/NotificationPanel';

export function Topbar() {
  const { currentUser, institution, unreadCount, signOut } = useApp();
  const { canInstallNatively, promptInstall } = usePwa();
  const { resolvedTheme, toggleLightDark } = useTheme();
  const navigate = useNavigate();

  const [searchValue, setSearchValue] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    const handleClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClick);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClick);
    };
  }, [profileMenuOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchValue.trim();
    if (!q) {
      navigate('/discover');
      return;
    }
    navigate(`/discover?q=${encodeURIComponent(q)}`);
  };

  const displayName = currentUser?.name || 'Student';

  return (
    <header className="sticky top-0 z-30 h-14 bg-[var(--surface)] border-b border-[var(--border)] px-4 lg:px-6 flex items-center justify-between gap-3 transition-colors duration-150">
      {/* Brand */}
      <div className="flex items-center gap-2.5 min-w-0 shrink-0">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="h-8 w-8 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center font-bold text-[15px] tracking-tight shrink-0">
            P
          </div>
          <span className="text-[16px] font-semibold text-[var(--text-primary)] tracking-tight">
            PeerGrid
          </span>
        </Link>
        <span className="inline-flex items-center rounded-md bg-[var(--surface-secondary)] border border-[var(--border)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--text-secondary)]">
          {institution.code}
        </span>
      </div>

      {/* Desktop / Tablet Search */}
      <form
        onSubmit={handleSearchSubmit}
        className="hidden sm:flex items-center relative flex-1 max-w-md mx-4"
        role="search"
      >
        <Search
          className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          placeholder="Search students, skills or departments..."
          aria-label="Global search"
          className="w-full h-9 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] pl-9 pr-3 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:bg-[var(--surface)] focus:border-[var(--accent)] transition-colors duration-150"
        />
      </form>

      {/* Right actions */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {canInstallNatively && (
          <button
            type="button"
            onClick={() => promptInstall()}
            aria-label="Install PeerGrid"
            className="hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-[12.5px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Install</span>
          </button>
        )}

        <Link
          to="/discover"
          aria-label="Search students"
          className="sm:hidden p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          <Search className="h-5 w-5" />
        </Link>

        {/* Compact Theme Toggle */}
        <button
          type="button"
          onClick={toggleLightDark}
          aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}
          className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="h-4.5 w-4.5" aria-hidden="true" />
          ) : (
            <Moon className="h-4.5 w-4.5" aria-hidden="true" />
          )}
        </button>

        {/* Notification Bell */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setProfileMenuOpen(false);
            }}
            aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            aria-expanded={notifOpen}
            className="relative p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 rounded-full bg-[var(--accent)] text-white text-[10px] font-semibold flex items-center justify-center ring-2 ring-[var(--surface)] transition-transform duration-150">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <NotificationPanel open={notifOpen} onClose={() => setNotifOpen(false)} />
        </div>

        {/* Profile Menu */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileMenuOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-label="Open profile menu"
            aria-expanded={profileMenuOpen}
            className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-[var(--surface-secondary)] transition-colors cursor-pointer"
          >
            <span className="h-7.5 w-7.5 rounded-full bg-[var(--text-primary)] text-[var(--surface)] text-[12px] font-semibold flex items-center justify-center shrink-0">
              {getInitials(displayName)}
            </span>
            <span className="hidden lg:block text-[13.5px] font-medium text-[var(--text-primary)] max-w-36 truncate">
              {displayName}
            </span>
          </button>

          {profileMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-lg py-1.5 z-40 animate-view-in"
            >
              <div className="px-3.5 py-2 border-b border-[var(--border)]">
                <p className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                  {displayName}
                </p>
                {currentUser && (
                  <p className="text-[12px] text-[var(--text-muted)] truncate">
                    {currentUser.department} • {currentUser.year} Year
                  </p>
                )}
              </div>
              <Link
                to="/profile"
                onClick={() => setProfileMenuOpen(false)}
                role="menuitem"
                className="flex items-center gap-2.5 px-3.5 py-2 text-[13.5px] text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
              >
                <UserIcon className="h-4 w-4 text-[var(--text-muted)]" />
                View Profile
              </Link>
              <Link
                to="/settings"
                onClick={() => setProfileMenuOpen(false)}
                role="menuitem"
                className="flex items-center gap-2.5 px-3.5 py-2 text-[13.5px] text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
              >
                <Settings className="h-4 w-4 text-[var(--text-muted)]" />
                Settings
              </Link>
              <div className="my-1 border-t border-[var(--border)]" />
              <button
                type="button"
                role="menuitem"
                onClick={async () => {
                  setProfileMenuOpen(false);
                  await signOut();
                  navigate('/login');
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13.5px] text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] text-left cursor-pointer"
              >
                <LogOut className="h-4 w-4 text-[var(--text-muted)]" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
