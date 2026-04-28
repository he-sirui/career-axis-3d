import type { ReactNode } from 'react';
import { TopBar } from './TopBar';

export function AppShell({ children, badge }: { children: ReactNode; badge?: string }) {
  return (
    <div className="flex min-h-full flex-col">
      <TopBar badge={badge} />
      <main className="flex-1">{children}</main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 text-xs text-muted-foreground">
          <span>Career Axis 3D</span>
          <span className="tabular-nums">v0.0.1</span>
        </div>
      </footer>
    </div>
  );
}
