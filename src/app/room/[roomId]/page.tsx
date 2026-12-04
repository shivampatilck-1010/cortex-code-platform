'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export default function RoomAliasPage() {
  const params = useParams();
  const router = useRouter();
  const rawRoomId = (params?.roomId as string) || '';
  const roomId = rawRoomId.trim();

  useEffect(() => {
    router.replace(
      roomId ? `/classroom?classroomId=${encodeURIComponent(roomId)}` : '/classroom'
    );
  }, [roomId, router]);

  return (
    <div className="min-h-screen w-screen bg-[#070708] text-zinc-200 flex items-center justify-center">
      <div className="flex items-center space-x-2.5 text-xs text-zinc-400">
        <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
        <span>Redirecting to Classroom...</span>
      </div>
    </div>
  );
}
