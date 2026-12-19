import type { Metadata } from 'next';
import { getEvCatalog } from '@/lib/search/ev';
import { EvHub } from '@/components/ev-hub';

export const metadata: Metadata = {
  title: 'Egypt EV, PHEV & Hybrid Hub (Batteries, Adapters, Filters & Service) | CarzBot',
  description:
    'Find verified AC/DC charging cables, CCS2 to GB/T & V2L adapters, HV & 12V/16V auxiliary batteries, cabin & HV cooling filters, dielectric coolants, and PHEV petrol engine service parts for 48 electric & hybrid cars in Egypt.',
};

export default function EvPage() {
  return <EvHub catalog={getEvCatalog()} />;
}
