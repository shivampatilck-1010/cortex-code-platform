'use client';

import { useEffect } from 'react';
import { Manrope } from 'next/font/google';
import { useParams, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['500', '600'],
});

export default function ClassroomRoomRedirectPage() {
  const params = useParams();
  const router = useRouter();
  const rawRoomId = (params?.roomId as string) || '';
  const roomId = rawRoomId.trim();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const search = new URLSearchParams(window.location.search);
    const qExamId = search.get('examId');
    const qAssignmentId = search.get('assignmentId') || search.get('asgId');
    const qToken = search.get('launchToken') || search.get('sebToken') || search.get('token');

    if (qAssignmentId && roomId) {
      const tokenQuery = qToken ? `?sebToken=${encodeURIComponent(qToken)}` : '';
      router.replace(`/classroom/${encodeURIComponent(roomId)}/assignments/${encodeURIComponent(qAssignmentId)}/solve${tokenQuery}`);
      return;
    }

    if (qExamId && roomId) {
      const tokenQuery = qToken ? `&launchToken=${encodeURIComponent(qToken)}` : '';
      router.replace(`/classroom?classroomId=${encodeURIComponent(roomId)}&examId=${encodeURIComponent(qExamId)}${tokenQuery}`);
      return;
    }

    if (roomId.toLowerCase() === 'teams') {
      router.replace('/classroom?tab=teams');
      return;
    }

    router.replace(
      roomId ? `/classroom?classroomId=${encodeURIComponent(roomId)}` : '/classroom'
    );
  }, [roomId, router]);

  return (
    <div className={`${manrope.className} min-h-screen w-screen bg-[#070708] text-zinc-200 flex items-center justify-center`}>
      <div className="flex items-center space-x-2.5 text-xs text-zinc-400">
        <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
        <span>Opening Classroom...</span>
      </div>
    </div>
  );
}
