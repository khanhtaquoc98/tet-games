'use client';

import { ChatPanel } from '../ChatPanel';
import css from '../chat.module.css';
import { Sheet } from '../ui';

export default function Chat() {
  return <Sheet title="Chat" className={css.glass}><ChatPanel /></Sheet>;
}
