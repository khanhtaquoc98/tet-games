'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef } from 'react';
import { start } from '@/lib/app';
import { useApp } from '@/lib/store';

// Each dialog is its own chunk, fetched the first time it opens
const dialogs = {
  create: dynamic(() => import('./dialogs/RoomForm')),
  settings: dynamic(() => import('./dialogs/RoomForm')),
  invite: dynamic(() => import('./dialogs/Invite')),
  profile: dynamic(() => import('./dialogs/Profile')),
  rules: dynamic(() => import('./dialogs/Rules')),
  scores: dynamic(() => import('./dialogs/Scores')),
  chat: dynamic(() => import('./dialogs/Chat')),
  results: dynamic(() => import('./dialogs/Results')),
  seat: dynamic(() => import('./tienlen/SeatDialog')),
  person: dynamic(() => import('./dialogs/Person')),
  tour: dynamic(() => import('./tour/TourForm')),
  standings: dynamic(() => import('./tour/Standings')),
  member: dynamic(() => import('./tour/Member'))
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { dialog, toast } = useApp();
  useEffect(() => { void start(); }, []);
  const Dialog = dialog && dialogs[dialog.name];
  return (
    <>
      {children}
      {Dialog && <Dialog key={dialog.name} />}
      <div role="status">{toast && <Toast key={toast.id} text={toast.text} />}</div>
    </>
  );
}

function Toast({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // A popover sits in the top layer, so it is readable above an open dialog
  useEffect(() => { ref.current?.showPopover?.(); }, []);
  return <div ref={ref} className="toast" popover="manual">{text}</div>;
}
