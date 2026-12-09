import React from 'react';
import { MobileBottomNav } from './MobileBottomNav';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-dvh bg-[var(--background)] flex flex-col">
      <Topbar />

      <div className="flex-1 flex">
        <Sidebar />

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 md:pb-10">
          <div className="mx-auto max-w-5xl animate-view-in">{children}</div>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
