import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ChallengeSolverClient from '@/components/challenges/ChallengeSolverClient';
import { CHALLENGES, stripHiddenTests } from '@/lib/challenges/challenges-data';
import { buildBreadcrumbSchema, buildRouteMetadata, getSiteUrl } from '@/config/seo';

interface ChallengePageProps {
  params: Promise<{ id: string }>;
}

function findChallengeByParam(idOrSlug: string) {
  return CHALLENGES.find((c) => c.id === idOrSlug || c.slug === idOrSlug);
}

export async function generateMetadata({ params }: ChallengePageProps): Promise<Metadata> {
  const { id } = await params;
  const challenge = findChallengeByParam(id);
  if (!challenge) {
    notFound();
  }

  const cleanDesc = challenge.description.replace(/\s+/g, ' ').trim();
  const description =
    cleanDesc.length > 152 ? `${cleanDesc.slice(0, 149)}...` : cleanDesc;

  return buildRouteMetadata({
    title: `${challenge.title} (${challenge.difficulty} ${challenge.track})`,
    description,
    path: `/challenges/${challenge.id}`,
    keywords: [challenge.title, challenge.category, ...challenge.tags, 'coding challenge'],
  });
}

export default async function ChallengePage({ params }: ChallengePageProps) {
  const { id } = await params;
  const challenge = findChallengeByParam(id);
  if (!challenge) {
    notFound();
  }

  const baseUrl = getSiteUrl();
  const canonicalPath = `/challenges/${challenge.id}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: 'Challenges', path: '/challenges' },
          { name: challenge.title, path: canonicalPath },
        ],
        baseUrl
      ),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ChallengeSolverClient ssrChallenge={stripHiddenTests(challenge)} />
    </>
  );
}
