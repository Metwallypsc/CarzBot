import type { Metadata } from 'next';
import { getEvCatalog } from '@/lib/search/ev';
import { EvHub } from '@/components/ev-hub';

export const metadata: Metadata = {
  title: 'Egypt Electric & Hybrid Hub (EV Cables, AC/DC Adapters & Filters) | CarzBot',
  description:
    'Find the exact AC/DC charging cables, CCS2 to GB/T adapters, home chargers, cabin filters, and HV battery cooling filters for electric and hybrid cars in Egypt.',
};

export default function EvPage() {
  return <EvHub catalog={getEvCatalog()} />;
}
