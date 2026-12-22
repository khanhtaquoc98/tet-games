'use client';

import { useState } from 'react';
import { login } from '@/lib/app';
import { CodeCells, NameField } from './ui';
import css from './home.module.css';

/** Username only. With an invite, submitting goes straight into the room. */
export function Gate({ code }: { code?: string }) {
  const [error, setError] = useState('');
  return (
    <main className={css.gate}>
      <div>
        {code
          ? <><h1>Bạn được mời vào phòng</h1><p className={css.gateCode}><CodeCells code={code} size={34} /></p></>
          
          : <>
            <div className={css.strip} aria-hidden>
              {[8, 0, 26, 0, 47, 90].map((n, i) => n ? <span key={i} className="cell"><span>{n}</span></span> : <i key={i} />)}
            </div>
            <h1>Lô tô và tiến lên cho cả nhà</h1><p>Nhập tên là chơi được, không cần mật khẩu. Máy này sẽ nhớ tên bạn.</p>
          </>}
      </div>
      <form
        className={`paper ${css.gateForm}`}
        onSubmit={e => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          try {
            login(String(form.get('username')));
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      >
        <NameField />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-main btn-big">{code ? 'Vào phòng' : 'Vào chơi'}</button>
      </form>
    </main>
  );
}
