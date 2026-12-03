import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Careers at Maa Mahamaya Industries Limited | Mangal TMT',
  description:
    'Explore steel manufacturing, engineering, operations, maintenance, quality control, and corporate career opportunities at Maa Mahamaya Industries Limited (Mangal TMT), Vizianagaram, Andhra Pradesh.',
  openGraph: {
    title: 'Build Your Career With Mangal TMT | Maa Mahamaya Industries Limited',
    description:
      'Join Maa Mahamaya Industries Limited in Vizianagaram, Andhra Pradesh. View open positions and submit your application.',
    type: 'website',
  },
};

export default function CareersLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
