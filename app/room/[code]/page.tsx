import { RoomGate } from '@/components/RoomGate';

export default async function Page({ params }: PageProps<'/room/[code]'>) {
  const { code } = await params;
  return <RoomGate code={decodeURIComponent(code).toUpperCase()} />;
}
