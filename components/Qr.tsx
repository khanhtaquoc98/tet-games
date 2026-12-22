'use client';

import qrcode from 'qrcode-generator';
import { useMemo } from 'react';

export default function Qr({ url }: { url: string }) {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const size = qr.getModuleCount();
    let path = '';
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (qr.isDark(y, x)) path += `M${x + 3} ${y + 3}h1v1h-1z`;
    return { size: size + 6, path };
  }, [url]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Mã QR để vào phòng" shapeRendering="crispEdges" style={{ display: 'block', width: '100%', height: 'auto', background: '#fff' }}>
      <path d={path} fill="#1d1a17" />
    </svg>
  );
}
