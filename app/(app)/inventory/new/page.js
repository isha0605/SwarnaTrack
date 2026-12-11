'use client';
import { useRouter } from 'next/navigation';
import { Gem } from 'lucide-react';
import { PageHeader } from '@/components/ui';
import OrnamentForm from '@/components/OrnamentForm';

export default function NewOrnament() {
  const router = useRouter();
  return (
    <>
      <PageHeader title="Add ornament" subtitle="Tag number and HUID are unique per shop" icon={Gem} />
      <div className="card"><div className="card-body"><OrnamentForm onSaved={(o) => router.push(`/inventory/${o.id}`)} /></div></div>
    </>
  );
}
