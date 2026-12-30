'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { loadCourseByIdOrSlug } from '@/data/courses/loader';
import { CoursePlayerShell } from '@/components/learn/CoursePlayerShell';
import type { Course, CourseSummary } from '@/types/learn';

function CourseLoadingShell({ ssrCourse }: { ssrCourse?: CourseSummary }) {
  if (ssrCourse) {
    return (
      <main className="min-h-screen bg-[#15181E] text-zinc-100 px-6 py-12">
        <div className="max-w-3xl mx-auto space-y-6">
          <nav className="flex items-center gap-2 text-xs text-zinc-400">
            <Link href="/" className="hover:text-white transition-colors">
              Home
            </Link>
            <span>/</span>
            <Link href="/learn" className="hover:text-white transition-colors">
              Courses
            </Link>
            <span>/</span>
            <span className="text-[#F3912E] font-medium">{ssrCourse.title}</span>
          </nav>
          <header className="space-y-3 border-b border-white/[0.08] pb-6">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-0.5 rounded bg-[#F3912E]/15 text-[#F3912E] font-semibold">
                {ssrCourse.category}
              </span>
              <span className="px-2.5 py-0.5 rounded bg-[#22252C] text-zinc-300">
                {ssrCourse.level}
              </span>
              <span className="text-zinc-400 font-mono">
                {ssrCourse.stats.moduleCount} modules · {ssrCourse.stats.totalItems} lessons · {ssrCourse.estimatedHours} hours
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {ssrCourse.title}
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed">{ssrCourse.description}</p>
            <p className="text-xs text-zinc-400">Instructor: {ssrCourse.instructor}</p>
          </header>
          <div className="text-[13px] font-mono text-zinc-400">
            Loading course curriculum...
          </div>
        </div>
      </main>
    );
  }
  return (
    <div className="min-h-screen bg-[#15181E] text-zinc-400 flex items-center justify-center text-[13px] font-mono">
      Loading course curriculum...
    </div>
  );
}

function CoursePlayerRouteInner({ ssrCourse }: { ssrCourse?: CourseSummary }) {
  const params = useParams<{ courseId: string }>();
  const searchParams = useSearchParams();

  const courseId = typeof params?.courseId === 'string' ? params.courseId : '';
  const lessonId = searchParams?.get('lesson');

  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadCourseByIdOrSlug(courseId)
      .then((loaded) => {
        if (!active) return;
        setCourse(loaded ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setCourse(null);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [courseId]);

  if (loading) {
    return <CourseLoadingShell ssrCourse={ssrCourse} />;
  }

  if (!course) {
    return (
      <div className="min-h-screen bg-[#15181E] text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-white/[0.07] bg-[#22252C] p-6 space-y-4 text-center">
          <h1 className="text-[18px] font-bold">Course not found</h1>
          <p className="text-[13.5px] text-zinc-400">
            The requested course could not be located in the CortexLearn catalog.
          </p>
          <Link
            href="/learn"
            className="h-9 px-4 rounded-lg text-[13px] font-semibold bg-[#F3912E] hover:bg-[#E07D19] text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Courses</span>
          </Link>
        </div>
      </div>
    );
  }

  return <CoursePlayerShell course={course} initialLessonId={lessonId} />;
}

export default function CoursePlayerPage({ ssrCourse }: { ssrCourse?: CourseSummary }) {
  return (
    <Suspense fallback={<CourseLoadingShell ssrCourse={ssrCourse} />}>
      <CoursePlayerRouteInner ssrCourse={ssrCourse} />
    </Suspense>
  );
}
