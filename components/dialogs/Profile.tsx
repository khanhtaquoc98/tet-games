'use client';

import { useState } from 'react';
import { toggleMute, updateProfile } from '@/lib/app';
import { closeDialog, toast, useApp } from '@/lib/store';
import { NameField, Sheet } from '../ui';

export default function Profile() {
  const { user, muted } = useApp();
  const [error, setError] = useState('');
  return (
    <Sheet title="Đổi tên">
      <form
        style={{ display: 'grid', gap: 18 }}
        onSubmit={e => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          try {
            updateProfile(String(form.get('username')));
            closeDialog();
            toast('Đã lưu tên');
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      >
        <NameField name={user!.name} />
        <label className="check"><input type="checkbox" checked={!muted} onChange={toggleMute} /><span>Bật âm thanh</span></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-main btn-big">Lưu tên</button>
      </form>
    </Sheet>
  );
}
