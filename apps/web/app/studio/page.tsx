import type { Metadata } from 'next';
import Workspace from '../../components/workspace';

export const metadata: Metadata = {
  title: 'Studio',
  description:
    'OpenForge Studio — chat with AI, edit code, and preview your app live in the browser.',
  alternates: { canonical: '/studio' },
  robots: { index: false, follow: false },
};

export default function StudioPage() {
  return <Workspace />;
}
