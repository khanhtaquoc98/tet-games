import type { Metadata, ResolvingMetadata } from 'next';
import { RoomGate } from '@/components/RoomGate';
import { GAMES, typeOfCode } from '@/lib/catalog';

const read = (code: string) => decodeURIComponent(code).toUpperCase();

/** What a chat app shows when someone sends the invite link. Rooms are short-lived, so search engines skip them. */
export async function generateMetadata({ params }: PageProps<'/room/[code]'>, parent: ResolvingMetadata): Promise<Metadata> {
  const code = read((await params).code);
  const { name, blurb } = GAMES[typeOfCode(code)];
  const isTour = code.startsWith('TOUR-');
  const title = isTour ? `Vào tour ${code}` : `Vào bàn ${name.toLowerCase()} ${code}`;
  const description = `${isTour ? 'Đấu nhiều game, cộng điểm tới người thắng cuối cùng' : blurb}. Bấm vào link, nhập tên là chơi.`;
  return { title, description, robots: { index: false }, openGraph: { title, description, type: 'website', locale: 'vi_VN', images: (await parent).openGraph?.images } };
}

export default async function Page({ params }: PageProps<'/room/[code]'>) {
  const { code } = await params;
  return <RoomGate code={read(code)} />;
}
