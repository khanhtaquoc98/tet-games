'use client';

import { inviteCode, inviteUrl } from '@/lib/app';
import { toast, useApp } from '@/lib/store';
import Qr from '../Qr';
import { CodeCells, Sheet } from '../ui';

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    // Clipboard needs https; on http://<LAN address> show the text to copy by hand
    window.prompt('Chép dòng này:', text);
  }
}

export default function Invite() {
  const { room, tour, user } = useApp();
  const code = inviteCode();
  if (!code) return null;
  const url = inviteUrl();
  const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  return (
    <Sheet title={tour ? 'Mời vào tour' : 'Mời vào phòng'}>
      <div style={{ display: 'grid', justifyItems: 'center', gap: 14, textAlign: 'center' }}>
        <div style={{ width: 'min(260px, 70vw)' }}><Qr url={url} /></div>
        <p>Mở camera điện thoại và quét mã, hoặc nhập mã phòng ở sảnh.</p>
        <CodeCells code={code} size={32} />
        {isLocal && <p className="error">Máy khác không mở được địa chỉ localhost. Hãy mở trang này bằng địa chỉ IP của máy.</p>}
      </div>
      <div className="row">
        <button type="button" className="btn" onClick={() => copy(code, 'Đã chép mã phòng')}>Chép mã</button>
        <button type="button" className="btn" onClick={() => copy(url, 'Đã chép link mời')}>Chép link</button>
        {typeof navigator.share === 'function' && (
          <button type="button" className="btn btn-main" onClick={() => navigator.share({ title: tour?.name ?? room!.name, text: `${user!.name} mời bạn vào ${tour ? 'tour' : 'phòng'} ${code}`, url }).catch(() => {})}>
            Chia sẻ
          </button>
        )}
      </div>
    </Sheet>
  );
}
