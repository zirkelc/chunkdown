import { loadFixtures } from '../../benchmarks/dataset';
import { loadQuestions } from '../questions';
import { sha256, verifyChecksum } from './build';
import { loadChroma } from './chroma';
import { loadConditionalQa } from './conditionalqa';
import { loadDoc2dial } from './doc2dial';
import { loadNq } from './nq';
import { loadQasper } from './qasper';
import type { Dataset } from './types';

export type { Dataset, Document } from './types';

/** The questions written for the fixtures of this repository; for development only, never published */
const loadOwn = (): Dataset => ({
  id: 'own',
  label: 'Own questions over the benchmark fixtures',
  documents: loadFixtures().map((fixture) => ({ name: fixture.name, text: fixture.text })),
  questions: loadQuestions(),
  // The two spec fixtures and the two photosynthesis fixtures share large parts of their text.
  matchSharedText: true,
  retrieveFrom: 'pool',
  cluster: (question) => question.fixture,
});

/** The external datasets of the published run */
export const PUBLISHED = {
  chroma: loadChroma,
  conditionalqa: loadConditionalQa,
  doc2dial: loadDoc2dial,
  nq: loadNq,
} as const satisfies Record<string, () => Dataset | Promise<Dataset>>;

/** Datasets that can be run with `--dataset`, but are not part of the published run */
export const DEVELOPMENT = {
  own: loadOwn,
  qasper: loadQasper,
} as const satisfies Record<string, () => Dataset | Promise<Dataset>>;

export type DatasetId = keyof typeof PUBLISHED | keyof typeof DEVELOPMENT;

export const PUBLISHED_IDS = Object.keys(PUBLISHED) as Array<keyof typeof PUBLISHED>;
export const DATASET_IDS = [...PUBLISHED_IDS, ...(Object.keys(DEVELOPMENT) as Array<keyof typeof DEVELOPMENT>)];

/** The checksum of the documents and questions that a run uses */
export const sampleChecksum = (dataset: Dataset): string =>
  sha256(JSON.stringify({ documents: dataset.documents, questions: dataset.questions }));

/** Loads a dataset and checks the checksum of its sample */
export const loadDataset = async (id: DatasetId): Promise<{ dataset: Dataset; checksum: string }> => {
  const loader =
    id in PUBLISHED ? PUBLISHED[id as keyof typeof PUBLISHED] : DEVELOPMENT[id as keyof typeof DEVELOPMENT];
  const dataset = await loader();
  const checksum = sampleChecksum(dataset);
  verifyChecksum({ kind: 'samples', key: id, sha: checksum });
  return { dataset, checksum };
};
