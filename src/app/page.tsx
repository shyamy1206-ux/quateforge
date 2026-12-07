import materialsData from '@/data/materials.json';
import sampleJobsData from '@/data/sampleJobs.json';
import { QuoteForgeWorkspace } from '@/components/QuoteForgeWorkspace';
import type { JobSpecInput, MaterialSpec } from '@/lib/validators';

export default function HomePage() {
  const materials = materialsData as MaterialSpec[];
  const sampleJobs = sampleJobsData as JobSpecInput[];

  return <QuoteForgeWorkspace materials={materials} sampleJobs={sampleJobs} />;
}
