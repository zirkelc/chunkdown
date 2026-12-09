import type { Question } from '../questions';

export type Document = {
  /** Unique name inside its dataset */
  name: string;
  text: string;
};

/**
 * One retrieval dataset: all documents are chunked, and every question is
 * ranked against the chunks that `retrieveFrom` allows.
 */
export type Dataset = {
  id: string;
  label: string;
  documents: Array<Document>;
  /** `fixture` of a question is the name of its document */
  questions: Array<Question>;
  /**
   * When true, an exact copy of an excerpt in another document also counts as
   * relevant text. Use it only when documents share text on purpose.
   */
  matchSharedText: boolean;
  /**
   * `pool`: each question is ranked against the chunks of all documents.
   * `document`: each question is ranked only against the chunks of its own
   * document, for datasets whose questions are asked about one given document
   * and do not name it.
   */
  retrieveFrom: 'pool' | 'document';
  /**
   * The unit that the bootstrap resamples. Questions about the same unit are
   * not independent, so they are resampled together.
   */
  cluster: (question: Question) => string;
};
