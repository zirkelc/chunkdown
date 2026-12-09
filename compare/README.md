# Retrieval benchmark

This folder measures how well the chunks of different Markdown splitters can be retrieved: for each question of a public dataset, the chunks are ranked by a retriever, and the evidence that annotators marked in the source is compared with the source text of the retrieved chunks. It compares [chunkdown](https://github.com/zirkelc/chunkdown) with the splitters of LangChain, LlamaIndex, Mastra and Chonkie, and with simple baselines.

The method follows Chroma's [Evaluating Chunking Strategies for Retrieval](https://research.trychroma.com/evaluating-chunking) (Smith and Troynikov, 2024), measured in characters instead of tokens.

All results come from one run of one command (`pnpm bench`) with the published chunkdown release and pinned versions of every library, model and dataset. The results section of this file is written by that command.

## Protocol

This section was written before the run whose results are shown below. The run does not change it.

### Question

Does chunkdown give chunks that a retriever finds better than the chunks of other splitters, when all chunks have the same mean length? And how much of a difference comes from the heading path (breadcrumbs) that is embedded with each chunk, and not from the splitting itself?

### Primary configuration

- chunkdown: the published release `chunkdown@3.6.2` with its default options. Only `chunkSize` is set, by the calibration below. Other chunkdown settings are secondary and are not in the headline.
- Each other library: one primary configuration, its Markdown splitter without overlap: LangChain `MarkdownTextSplitter`, LlamaIndex `MarkdownNodeParser` followed by `SentenceSplitter`, Mastra `MDocument` with the `markdown` strategy, and Chonkie `RecursiveChunker` (Chonkie for JavaScript has no Markdown recipe and no overlap).
- Baselines: fixed windows of characters, and paragraphs (text between blank lines) merged up to the size.

### Arms (what is embedded)

The heading path is the list of headings above a chunk. It is embedded in front of the chunk text as `#` lines and a blank line. Each configuration is run in these arms:

- `text`: the chunk text only.
- `injected`: the same heading path for every splitter, from one Markdown parser (`headings.ts`): the headings that start before the source offset of the chunk. This removes the advantage of a library that reports a path, so the comparison measures the splitting.
- `native`: the heading path that the library reports itself (chunkdown and LlamaIndex `MarkdownNodeParser`). This is secondary.

### Size calibration

Libraries count size in different units: chunkdown counts visible text without Markdown syntax, LangChain and Mastra count characters, Chonkie counts characters, LlamaIndex counts tokens (here: characters, with a character tokenizer). The same size setting gives chunks of different length, and longer chunks have an advantage in recall. So for each dataset, configuration and target size (250, 500 and 1,000 characters), the benchmark searches the size parameter until the mean length of the chunk text is within 10% of the target. The parameter and the mean are in the results. A configuration that cannot reach the target (for example because it never merges sections) is marked with ⚠ and uses the closest parameter.

### Primary metric

Recall at a budget of 2,000 characters: the chunks are taken in ranked order until 2,000 characters are filled, and recall is the share of evidence characters that these chunks cover in the source. The budget counts the embedded text, so a heading path takes space in the budget, and the last chunk is cut to fit. A budget, not a fixed number of chunks, makes splitters with small and large chunks comparable at the same cost for the reader.

### Primary comparisons

For each retriever, on each dataset and at each size:

1. The effect of the heading path: `injected` minus `text`, for each primary configuration.
2. chunkdown minus each other primary configuration, in the `injected` arm (the splitting with equal paths) and in the `text` arm.

These comparisons are one family per retriever. Each is a paired difference of per-question recall. Its 95% interval comes from a bootstrap that resamples documents (clusters), not questions, with 2,000 resamples and a fixed seed, because questions about the same document are not independent. The p-value is a normal test with the bootstrap standard error. Holm's correction controls the family-wise error rate at 0.05 over the whole family. A result is a win or a loss only when it passes this correction.

### Retrievers

- `bge-small-en-v1.5` (fp32, pinned revision), the main retriever: all configurations.
- `bge-base-en-v1.5` (fp32, pinned revision), a larger model: the primary configurations in the `text` and `injected` arms.
- BM25 (k1 = 1.2, b = 0.75, no stemming), a lexical retriever: all configurations.

### Secondary metrics

Recall at a budget of 4,000 characters, Chroma's metrics (recall and IoU of the top 5 chunks), the secondary configurations (chunkdown with `maxOverflowRatio` 1.5, 15% overlap for LangChain, LlamaIndex, Mastra and the fixed windows, LangChain `RecursiveCharacterTextSplitter`, LlamaIndex `SentenceSplitter`), the native heading paths, and an oracle (the recall of a greedy selection that knows the evidence, an upper estimate for each chunking). These have intervals but are not in the Holm family.

### Claims

The results can support two kinds of statement, and this README makes no other claim:

- "With the same heading path, chunkdown's splitting retrieves better, the same or worse than X": from comparison 2 in the `injected` arm.
- "Embedding the heading path helps or hurts": from comparison 1.

## Datasets

All datasets are external. Each one is a seeded sample. `datasets/checksums.json` holds a SHA-256 checksum of every downloaded file and of the documents and questions of every sample. A build stops when a downloaded file does not match, and every run stops when a sample does not match.

### chroma: Chroma's general evaluation data (plain text control)

The five corpora and the questions of Chroma's study, from [brandonstarxel/chunking_evaluation](https://github.com/brandonstarxel/chunking_evaluation/tree/e708410d1c61cb76a85cd9d433630ef89b9c6b85/chunking_evaluation/evaluation_framework/general_evaluation_data) at commit `e708410d` (MIT license, `datasets/chroma/LICENSE`). The corpora are plain text without Markdown headings, so the heading path is empty and the `injected` arm is the `text` arm. This dataset shows how the splitters do without structure.

- Each corpus is cut after 100,000 characters (at the next line break), to keep the run short. Only questions whose references are inside the kept text are used: 322 of 472.
- All corpora are one pool, as in Chroma's code. The questions were written by a language model in Chroma's study.
- Clusters: corpus and region of 20,000 characters, because each corpus joins many separate texts.

### conditionalqa: ConditionalQA development set

[ConditionalQA](https://github.com/haitian-sun/ConditionalQA) (Sun et al. 2022, [paper](https://arxiv.org/abs/2110.06884)) has questions about UK government guidance pages from gov.uk, each with a user scenario. Annotators marked the evidence as HTML elements of the page.

- `datasets/conditionalqa.ts` downloads `documents.json` and `dev.json` at commit `77bd2959` into `.cache/conditionalqa/` and converts each page to Markdown: `#` page title, `h1` to `h4` one level deeper, `p` a paragraph, `li` a list item, `tr` a table row. Element text is copied with whitespace collapsed.
- The query is the scenario and the question, as the dataset asks them.
- All answerable development questions with evidence are used, except 30 of 271 whose evidence element occurs more than once on the page: 241 questions on 58 pages (425,880 characters). All pages are one pool.

### doc2dial: first turns of doc2dial dialogues

[doc2dial](https://doc2dial.github.io) (Feng et al. 2020, [paper](https://aclanthology.org/2020.emnlp-main.652), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)) has dialogues between a user and an agent about pages of US government sites. Each turn references the spans of the page that it is based on.

- `datasets/doc2dial.ts build` downloads `doc2dial_v1.0.1.zip` and writes the pages as Markdown to `datasets/doc2dial/documents/` and the questions to `datasets/doc2dial/questions.json` (committed). A span with a heading tag becomes a Markdown heading; the spans of one source section form one paragraph.
- Only the first user turn of each validation dialogue is used, when the agent answers it directly (363 of 661); the spans of the answer are the evidence.
- Many dialogues start on the same page with the same evidence. Such questions are not independent, so one question is kept for each page and evidence: 187 of 363.
- A seeded sample of pages up to 500,000 characters is used: 117 questions on 105 pages. All pages are one pool.
- Many headings of these pages are questions ("Can I get benefits?"), which makes the heading path look like a question too.

### nq: a sample of Natural Questions

[Natural Questions](https://ai.google.com/research/NaturalQuestions) (Kwiatkowski et al. 2019, [paper](https://aclanthology.org/Q19-1026), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)) has real questions from Google search with the Wikipedia page that answers them, and a long answer that annotators marked.

- `datasets/nq.ts` downloads one shard of the development set from the [Hugging Face copy](https://huggingface.co/datasets/google-research-datasets/natural_questions) at revision `e8103d56` (193 MB) and converts each page to Markdown: `#` title, `##` to `######` for `<H2>` to `<H6>`, paragraphs and list items. Tables, infoboxes, navigation boxes, reference marks and everything from the "References" or "External links" section on are left out.
- A question is used when its long answer is a paragraph and its page has at most 20,000 characters after conversion: 184 questions on 183 pages (1,500,187 characters).
- A seeded sample of pages up to 500,000 characters is used: 65 questions on 64 pages. All pages are one pool.

### Datasets that are not in the published run

- `qasper` ([QASPER](https://allenai.org/data/qasper), CC BY 4.0) and `own` (questions written for the fixtures of this repository) can be run with `--dataset`, but they are not published. QASPER retrieves within one long paper per question and is the most expensive dataset per question; `own` was written by the authors of chunkdown.
- CUAD and a WikiText copy with Markdown headings were left out, because their headings were made by a conversion that this benchmark wrote.
- TechQA (license not clear, 2.96 GB), FinanceBench (PDF filings without Markdown structure, CC BY-NC), HotpotQA and SQuAD (no document structure) were checked and not used.

## Method details

- Chunk location: chunkdown and the baselines report source offsets. For the other libraries, `locate.ts` finds each chunk in the source, first as a whole, then by probes of its start and end. The number of chunks that could not be located is in the results; such a chunk counts in the budget but covers no evidence.
- Ranking: the cosine similarity of normalized embeddings, or the BM25 score. Ties keep the chunk order. The query of the bge models has the prefix that the model card gives.
- Precision and IoU count the embedded size of the retrieved chunks, including the heading path.
- Oracle: for each question, a greedy selection of the chunks with the most new evidence characters per embedded character, until the budget is full. Greedy selection is not always optimal, so the value is an estimate of the upper bound.
- Truncation: the models read at most 512 tokens. The results count the passages that are longer.
- Run time: about 70 minutes on an Apple M5 with 10 cores without cached embeddings. The embeddings are cached in `.cache/`, so a second run with the same chunks is faster.

## How to run

```sh
pnpm install
cd compare
pnpm bench                       # the published run: writes results/results.json, results/results.md and the section below
pnpm bench --dataset qasper      # a development run: writes results/dev-*.{json,md}
pnpm bench --report              # rebuilds results/results.md and the section below from results/results.json
pnpm test                        # tests of the metrics, BM25, the bootstrap and the baselines
pnpm typecheck
```

The scripts download the datasets on the first run. `UPDATE_CHECKSUMS=1` records the checksums of new downloads and samples; use it only after a deliberate change of a dataset.

## Limitations

- English only, and only four datasets with 117 to 322 questions each. Small effects are not detectable.
- The samples were made smaller to keep the run time near one hour: Chroma corpora are cut after 100,000 characters, doc2dial and Natural Questions are seeded samples of 500,000 characters. Natural Questions uses only paragraph answers on pages of at most 20,000 characters. ConditionalQA skips 30 of 271 questions with ambiguous evidence. doc2dial keeps one question per page and evidence.
- Three of four datasets were converted from HTML or spans to Markdown by scripts in this folder. The conversions keep the heading structure of the source and do not add headings.
- The Chroma questions were generated by a language model. Only the marked evidence counts as relevant; other text that answers a question counts as not relevant.
- Two embedding models of one family and BM25. No reranker, no hybrid retrieval, and no measurement of answer quality.
- The bge models read 512 tokens; longer passages are cut, and the count of such passages is in the results.
- When a configuration cannot reach the target size, the calibration keeps the parameter with the closest mean, also when that parameter is very large. LlamaIndex `MarkdownNodeParser` never merges sections, so at size 1,000 it gets a parameter of several thousand characters on some datasets: its mean stays below the target, but a few long sections become very long chunks (see the chunk size tables).
- chunkdown has no overlap by design (a chunk is a unit of the document structure). The overlap of the other libraries is a secondary configuration.
- ConditionalQA has no license for its questions and asks for research use only. It is downloaded at run time and is not distributed here.

## Results

<!-- results:start -->

### Run

| item | value |
| --- | ---: |
| date | 2026-12-08T13:51:58.861Z |
| run time | 52.0 min (chroma 10.3, conditionalqa 0.6, doc2dial 19.5, nq 21.7) |
| machine | Apple M5 (10 cores), 32 GB, darwin 25.6.0 arm64, Node v24.22.3 |
| libraries | chunkdown 3.6.2, @langchain/textsplitters 1.0.1, @llamaindex/core 0.6.23, @mastra/rag 2.8.3, @chonkiejs/core 0.0.12, @huggingface/transformers 4.3.2 |
| models | Xenova/bge-small-en-v1.5@ea104dac (fp32, cls pooling), Xenova/bge-base-en-v1.5@4d6cd88e (fp32, cls pooling) |
| statistics | cluster bootstrap, 2,000 resamples, seed 20261208, Holm at α = 0.05 per retriever |

| dataset | documents | characters | questions | clusters | sample checksum |
| --- | ---: | ---: | ---: | ---: | ---: |
| chroma | 5 | 392,986 | 322 | 20 | `1e8a4d83c32b` |
| conditionalqa | 58 | 425,880 | 241 | 58 | `9d2850ad23bd` |
| doc2dial | 105 | 499,441 | 117 | 105 | `b1787b086104` |
| nq | 64 | 499,755 | 65 | 64 | `eac272eae042` |

### Summary

Each cell has one letter for each size (250, 500, 1000). W: chunkdown has a higher recall at the 2,000 character budget, significant after Holm's correction. L: chunkdown has a lower recall, significant. T: no significant difference. For the heading path, +, − and 0 have the same meaning for the injected arm compared with the text arm, and n means that the documents have no headings, so both arms embed the same text. On such a dataset, the text arm comparison is the injected arm comparison and is tested once.

#### bge-small-en-v1.5 (fp32)

| chunkdown vs (injected arm) | chroma | conditionalqa | doc2dial | nq | total W / T / L |
| --- | ---: | ---: | ---: | ---: | ---: |
| langchain-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| llamaindex-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| mastra-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| chonkie-recursive | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| fixed | W T T | T T T | T T T | T T T | 1 / 11 / 0 |
| paragraph | W W T | T T T | T T T | T T T | 2 / 10 / 0 |

| chunkdown vs (text arm) | chroma | conditionalqa | doc2dial | nq | total W / T / L |
| --- | ---: | ---: | ---: | ---: | ---: |
| langchain-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| llamaindex-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| mastra-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| chonkie-recursive | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| fixed | W T T | W T T | T T T | T T T | 2 / 10 / 0 |
| paragraph | W W T | W T T | T T T | T T T | 3 / 9 / 0 |

| heading path effect (injected − text) | chroma | conditionalqa | doc2dial | nq | total + / 0 / − |
| --- | ---: | ---: | ---: | ---: | ---: |
| chunkdown | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| langchain-markdown | n n n | 0 0 0 | 0 0 − | 0 0 0 | 0 / 8 / 1 |
| llamaindex-markdown | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| mastra-markdown | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| chonkie-recursive | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| fixed | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| paragraph | n n n | 0 0 0 | 0 0 − | 0 0 0 | 0 / 8 / 1 |

#### bge-base-en-v1.5 (fp32)

| chunkdown vs (injected arm) | chroma | conditionalqa | doc2dial | nq | total W / T / L |
| --- | ---: | ---: | ---: | ---: | ---: |
| langchain-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| llamaindex-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| mastra-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| chonkie-recursive | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| fixed | W T T | T T T | T T T | T T T | 1 / 11 / 0 |
| paragraph | W W T | T T T | T T T | T T T | 2 / 10 / 0 |

| chunkdown vs (text arm) | chroma | conditionalqa | doc2dial | nq | total W / T / L |
| --- | ---: | ---: | ---: | ---: | ---: |
| langchain-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| llamaindex-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| mastra-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| chonkie-recursive | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| fixed | W T T | W T T | T T T | T T T | 2 / 10 / 0 |
| paragraph | W W T | W T T | T T T | T T T | 3 / 9 / 0 |

| heading path effect (injected − text) | chroma | conditionalqa | doc2dial | nq | total + / 0 / − |
| --- | ---: | ---: | ---: | ---: | ---: |
| chunkdown | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| langchain-markdown | n n n | 0 0 0 | 0 0 − | 0 0 0 | 0 / 8 / 1 |
| llamaindex-markdown | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| mastra-markdown | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| chonkie-recursive | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| fixed | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| paragraph | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |

#### BM25

| chunkdown vs (injected arm) | chroma | conditionalqa | doc2dial | nq | total W / T / L |
| --- | ---: | ---: | ---: | ---: | ---: |
| langchain-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| llamaindex-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| mastra-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| chonkie-recursive | T L T | T T T | T T T | T T T | 0 / 11 / 1 |
| fixed | W T T | W T T | T T T | T T T | 2 / 10 / 0 |
| paragraph | W W W | T T T | T T T | T T T | 3 / 9 / 0 |

| chunkdown vs (text arm) | chroma | conditionalqa | doc2dial | nq | total W / T / L |
| --- | ---: | ---: | ---: | ---: | ---: |
| langchain-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| llamaindex-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| mastra-markdown | T T T | T T T | T T T | T T T | 0 / 12 / 0 |
| chonkie-recursive | T L T | T T T | W T T | T T T | 1 / 10 / 1 |
| fixed | W T T | W T T | T T T | T T T | 2 / 10 / 0 |
| paragraph | W W W | W T T | W T T | T T T | 5 / 7 / 0 |

| heading path effect (injected − text) | chroma | conditionalqa | doc2dial | nq | total + / 0 / − |
| --- | ---: | ---: | ---: | ---: | ---: |
| chunkdown | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| langchain-markdown | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| llamaindex-markdown | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| mastra-markdown | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| chonkie-recursive | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |
| fixed | n n n | 0 0 0 | 0 − 0 | 0 0 0 | 0 / 8 / 1 |
| paragraph | n n n | 0 0 0 | 0 0 0 | 0 0 0 | 0 / 9 / 0 |

### Primary tables (bge-small-en-v1.5 (fp32))

Recall (R) is the share of evidence characters that the retrieved text covers, in percent. R@2k fills a budget of 2,000 characters, counting the heading path of each chunk; R@5 takes the top 5 chunks. Δ is a difference in percentage points, with the 95% interval of a bootstrap over clusters (documents). **✓** marks a difference that is significant after Holm's correction over the primary comparisons of the retriever. ⚠ marks a mean chunk length that is more than 10% from the target size. The oracle is the recall that a greedy selection with knowledge of the evidence reaches with the same chunks.

#### Chroma (5 plain-text corpora, each cut after 100,000 characters): 322 questions, 20 clusters

##### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 246 | 1587 | 79.2 | 79.2 | no heading path |  |  | 99.9 |
| langchain-markdown | 243 | 1610 | 80.7 | 80.7 | no heading path | −1.6 [−4.8, +1.6] | −1.6 [−4.8, +1.6] | 99.7 |
| llamaindex-markdown | 256 | 1528 | 79.5 | 79.5 | no heading path | −0.3 [−4.1, +3.3] | −0.3 [−4.1, +3.3] | 99.9 |
| mastra-markdown | 243 | 1608 | 80.9 | 80.9 | no heading path | −1.8 [−4.9, +1.3] | −1.8 [−4.9, +1.3] | 99.7 |
| chonkie-recursive | 249 | 1579 | 81.7 | 81.7 | no heading path | −2.6 [−5.5, +0.2] | −2.6 [−5.5, +0.2] | 99.9 |
| fixed | 250 | 1574 | 71.5 | 71.5 | no heading path | +7.7 [+4.1, +11.9] **✓** | +7.7 [+4.1, +11.9] **✓** | 100.0 |
| paragraph | 573 ⚠ | 683 | 33.9 | 33.9 | no heading path | +45.3 [+28.1, +58.9] **✓** | +45.3 [+28.1, +58.9] **✓** | 40.9 |

##### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 491 | 797 | 77.9 | 77.9 | no heading path |  |  | 99.9 |
| langchain-markdown | 492 | 796 | 78.5 | 78.5 | no heading path | −0.6 [−4.9, +3.8] | −0.6 [−4.9, +3.8] | 99.7 |
| llamaindex-markdown | 506 | 775 | 82.9 | 82.9 | no heading path | −5.0 [−9.7, +0.3] | −5.0 [−9.7, +0.3] | 99.9 |
| mastra-markdown | 493 | 795 | 78.3 | 78.3 | no heading path | −0.3 [−4.7, +4.1] | −0.3 [−4.7, +4.1] | 99.7 |
| chonkie-recursive | 499 | 788 | 79.6 | 79.6 | no heading path | −1.7 [−6.1, +2.9] | −1.7 [−6.1, +2.9] | 99.9 |
| fixed | 499 | 788 | 74.0 | 74.0 | no heading path | +3.9 [−1.0, +9.0] | +3.9 [−1.0, +9.0] | 99.9 |
| paragraph | 575 ⚠ | 681 | 33.9 | 33.9 | no heading path | +44.0 [+24.1, +59.4] **✓** | +44.0 [+24.1, +59.4] **✓** | 40.9 |

##### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 1021 | 384 | 63.6 | 63.6 | no heading path |  |  | 97.5 |
| langchain-markdown | 998 | 393 | 69.9 | 69.9 | no heading path | −6.3 [−14.0, +0.8] | −6.3 [−14.0, +0.8] | 97.9 |
| llamaindex-markdown | 1006 | 390 | 70.1 | 70.1 | no heading path | −6.5 [−14.5, +0.5] | −6.5 [−14.5, +0.5] | 98.0 |
| mastra-markdown | 998 | 393 | 69.4 | 69.4 | no heading path | −5.8 [−13.5, +1.4] | −5.8 [−13.5, +1.4] | 97.9 |
| chonkie-recursive | 1015 | 387 | 71.5 | 71.5 | no heading path | −7.9 [−15.1, −0.8] | −7.9 [−15.1, −0.8] | 97.9 |
| fixed | 992 | 396 | 65.3 | 65.3 | no heading path | −1.7 [−11.5, +6.4] | −1.7 [−11.5, +6.4] | 99.3 |
| paragraph | 1008 | 389 | 35.5 | 35.5 | no heading path | +28.1 [+0.7, +49.4] | +28.1 [+0.7, +49.4] | 40.9 |

#### ConditionalQA (58 gov.uk pages, development set): 241 questions, 58 clusters

##### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 247 | 1716 | 74.1 | 77.1 | +3.0 [−0.8, +6.8] |  |  | 99.8 |
| langchain-markdown | 245 | 1728 | 74.2 | 75.2 | +0.9 [−2.6, +4.6] | +2.0 [+0.5, +3.4] | −0.1 [−1.1, +1.1] | 99.7 |
| llamaindex-markdown | 243 | 1719 | 71.5 | 74.9 | +3.4 [−1.1, +8.4] | +2.3 [−0.2, +4.8] | +2.7 [−0.2, +5.3] | 99.7 |
| mastra-markdown | 250 | 1677 | 74.3 | 77.7 | +3.5 [−0.7, +8.5] | −0.6 [−3.4, +2.1] | −0.1 [−1.4, +1.2] | 99.7 |
| chonkie-recursive | 245 | 1739 | 69.4 | 73.2 | +3.8 [−1.2, +9.3] | +3.9 [+0.9, +7.2] | +4.7 [+1.8, +7.6] | 99.6 |
| fixed | 246 | 1733 | 63.2 | 70.4 | +7.2 [+0.9, +13.5] | +6.7 [+2.4, +11.4] | +10.9 [+7.9, +14.2] **✓** | 99.5 |
| paragraph | 253 | 1670 | 67.1 | 72.2 | +5.1 [−0.5, +11.2] | +4.9 [+1.1, +8.9] | +7.0 [+3.6, +10.5] **✓** | 99.6 |

##### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 499 | 851 | 76.1 | 76.4 | +0.3 [−3.2, +4.2] |  |  | 99.2 |
| langchain-markdown | 501 | 847 | 77.1 | 76.2 | −0.9 [−4.7, +3.3] | +0.2 [−0.9, +1.3] | −1.1 [−2.7, +0.5] | 99.2 |
| llamaindex-markdown | 350 ⚠ | 1197 | 75.2 | 76.0 | +0.8 [−3.1, +4.8] | +0.4 [−2.7, +3.7] | +0.9 [−2.5, +4.1] | 99.8 |
| mastra-markdown | 491 | 859 | 73.4 | 74.8 | +1.4 [−2.1, +5.3] | +1.6 [−1.2, +4.5] | +2.6 [−0.7, +6.3] | 99.0 |
| chonkie-recursive | 503 | 846 | 69.7 | 72.9 | +3.2 [−1.0, +7.4] | +3.6 [−0.5, +8.2] | +6.4 [+2.0, +11.4] | 98.6 |
| fixed | 499 | 853 | 70.2 | 72.7 | +2.4 [−2.5, +7.7] | +3.8 [−0.4, +8.1] | +5.8 [+1.0, +11.3] | 98.3 |
| paragraph | 497 | 854 | 74.3 | 75.3 | +1.0 [−3.2, +5.2] | +1.1 [−2.5, +5.0] | +1.7 [−3.2, +6.9] | 98.7 |

##### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 979 | 435 | 74.3 | 74.8 | +0.5 [−3.0, +3.7] |  |  | 96.4 |
| langchain-markdown | 979 | 434 | 75.5 | 75.3 | −0.2 [−4.4, +3.8] | −0.5 [−2.8, +1.5] | −1.2 [−3.4, +0.5] | 96.3 |
| llamaindex-markdown | 350 ⚠ | 1197 | 75.2 | 76.0 | +0.8 [−3.1, +4.8] | −1.2 [−6.8, +4.4] | −0.9 [−6.1, +4.4] | 99.8 |
| mastra-markdown | 988 | 429 | 71.3 | 72.9 | +1.6 [−2.0, +4.8] | +1.9 [−2.3, +6.3] | +3.0 [−2.2, +8.2] | 94.7 |
| chonkie-recursive | 1004 | 424 | 71.6 | 69.8 | −1.8 [−5.7, +2.4] | +5.0 [−1.9, +11.0] | +2.8 [−2.5, +7.8] | 92.8 |
| fixed | 990 | 430 | 69.1 | 66.2 | −2.9 [−7.1, +1.1] | +8.6 [+2.7, +13.8] | +5.2 [−0.5, +10.8] | 93.0 |
| paragraph | 1003 | 424 | 71.1 | 71.3 | +0.3 [−3.3, +3.7] | +3.5 [−1.6, +8.4] | +3.2 [−2.6, +8.7] | 92.2 |

#### doc2dial (105 pages, first user turns of the validation dialogues): 117 questions, 105 clusters

##### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 248 | 2004 | 74.4 | 68.8 | −5.5 [−12.4, +0.6] |  |  | 100.0 |
| langchain-markdown | 244 | 2034 | 75.0 | 67.7 | −7.3 [−14.4, −0.9] | +1.1 [−3.3, +5.2] | −0.7 [−6.1, +4.5] | 100.0 |
| llamaindex-markdown | 243 | 2033 | 76.2 | 74.2 | −1.9 [−8.1, +4.2] | −5.4 [−12.9, +1.2] | −1.8 [−6.9, +3.0] | 100.0 |
| mastra-markdown | 246 | 2011 | 75.9 | 72.3 | −3.6 [−9.2, +1.6] | −3.5 [−8.5, +1.1] | −1.5 [−6.1, +2.8] | 100.0 |
| chonkie-recursive | 247 | 2021 | 71.1 | 67.4 | −3.7 [−10.5, +2.6] | +1.5 [−3.3, +6.0] | +3.3 [−2.3, +8.9] | 100.0 |
| fixed | 244 | 2048 | 73.1 | 67.3 | −5.8 [−12.8, +0.8] | +1.5 [−3.4, +6.3] | +1.3 [−5.0, +7.0] | 100.0 |
| paragraph | 244 | 2033 | 68.9 | 69.3 | +0.4 [−8.3, +9.2] | −0.5 [−7.5, +6.0] | +5.4 [−2.6, +13.3] | 100.0 |

##### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 506 | 984 | 75.7 | 67.3 | −8.4 [−15.1, −2.3] |  |  | 100.0 |
| langchain-markdown | 496 | 1004 | 75.3 | 67.1 | −8.2 [−13.5, −3.8] | +0.2 [−5.4, +5.7] | +0.4 [−4.4, +5.6] | 100.0 |
| llamaindex-markdown | 493 | 1005 | 78.7 | 76.1 | −2.6 [−7.7, +2.4] | −8.7 [−14.9, −2.9] | −3.0 [−6.9, +0.7] | 100.0 |
| mastra-markdown | 497 | 999 | 74.3 | 70.1 | −4.2 [−9.2, +0.0] | −2.7 [−8.3, +2.4] | +1.4 [−2.5, +5.2] | 100.0 |
| chonkie-recursive | 512 | 976 | 72.4 | 66.4 | −6.0 [−12.9, +0.7] | +1.0 [−5.0, +6.9] | +3.4 [−3.1, +9.9] | 100.0 |
| fixed | 497 | 1005 | 70.6 | 61.7 | −8.9 [−15.0, −3.8] | +5.7 [−0.8, +12.3] | +5.1 [−1.3, +11.4] | 100.0 |
| paragraph | 488 | 1019 | 71.7 | 65.8 | −5.9 [−13.0, +0.5] | +1.5 [−4.6, +7.6] | +4.0 [−2.2, +10.4] | 100.0 |

##### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 984 | 507 | 77.4 | 73.1 | −4.3 [−10.5, +1.5] |  |  | 100.0 |
| langchain-markdown | 1015 | 491 | 73.9 | 63.1 | −10.8 [−16.3, −5.8] **✓** | +10.0 [+2.5, +17.7] | +3.5 [−3.4, +10.5] | 100.0 |
| llamaindex-markdown | 601 ⚠ | 824 | 75.3 | 76.1 | +0.8 [−4.2, +5.7] | −3.0 [−9.2, +3.3] | +2.2 [−2.5, +7.3] | 100.0 |
| mastra-markdown | 1028 | 484 | 75.5 | 72.7 | −2.9 [−8.0, +1.9] | +0.5 [−6.3, +6.6] | +1.9 [−3.1, +6.7] | 100.0 |
| chonkie-recursive | 1019 | 490 | 71.9 | 65.4 | −6.4 [−12.8, −1.2] | +7.7 [+0.2, +15.6] | +5.5 [−2.4, +13.1] | 100.0 |
| fixed | 999 | 500 | 69.0 | 62.6 | −6.4 [−12.2, −1.2] | +10.5 [+2.8, +18.6] | +8.4 [+1.4, +15.3] | 98.9 |
| paragraph | 999 | 499 | 73.6 | 59.6 | −14.0 [−21.1, −7.6] **✓** | +13.5 [+4.9, +21.7] | +3.9 [−3.6, +11.6] | 100.0 |

#### Natural Questions (64 Wikipedia pages, development set): 65 questions, 64 clusters

##### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 244 | 2032 | 72.0 | 77.9 | +5.8 [−1.3, +13.7] |  |  | 99.9 |
| langchain-markdown | 243 | 2041 | 74.0 | 78.5 | +4.5 [−3.1, +12.4] | −0.6 [−6.2, +4.7] | −2.0 [−6.7, +2.9] | 99.9 |
| llamaindex-markdown | 247 | 2006 | 63.9 | 75.7 | +11.8 [+5.3, +18.9] | +2.2 [−1.7, +6.4] | +8.2 [+1.9, +13.5] | 99.8 |
| mastra-markdown | 244 | 2031 | 74.3 | 78.2 | +3.8 [−3.9, +11.9] | −0.3 [−5.7, +5.0] | −2.3 [−7.0, +2.7] | 99.9 |
| chonkie-recursive | 253 | 1979 | 72.0 | 74.9 | +2.9 [−3.1, +9.3] | +3.0 [−0.7, +6.6] | +0.0 [−6.2, +5.6] | 99.9 |
| fixed | 246 | 2033 | 68.0 | 74.7 | +6.8 [−0.4, +13.4] | +3.2 [−2.6, +8.8] | +4.1 [−2.3, +10.1] | 100.0 |
| paragraph | 275 | 1807 | 84.3 | 84.6 | +0.3 [−8.7, +9.2] | −6.7 [−14.9, +0.9] | −12.2 [−20.2, −4.7] | 100.0 |

##### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 504 | 989 | 88.3 | 87.5 | −0.8 [−7.8, +6.1] |  |  | 100.0 |
| langchain-markdown | 508 | 981 | 88.9 | 86.6 | −2.3 [−10.1, +5.6] | +0.9 [−1.7, +4.4] | −0.5 [−2.3, +1.3] | 100.0 |
| llamaindex-markdown | 499 | 995 | 86.0 | 90.2 | +4.2 [−0.2, +9.5] | −2.7 [−7.2, +0.9] | +2.4 [−3.1, +8.0] | 100.0 |
| mastra-markdown | 499 | 996 | 88.9 | 89.0 | +0.1 [−7.0, +7.3] | −1.5 [−4.6, +1.5] | −0.5 [−2.1, +1.0] | 100.0 |
| chonkie-recursive | 492 | 1016 | 83.6 | 84.2 | +0.6 [−6.5, +7.7] | +3.3 [−1.1, +8.5] | +4.7 [−1.3, +10.9] | 100.0 |
| fixed | 497 | 1005 | 83.6 | 86.8 | +3.3 [−2.8, +9.6] | +0.7 [−6.0, +7.3] | +4.7 [−1.0, +11.1] | 100.0 |
| paragraph | 490 | 1016 | 86.1 | 84.8 | −1.3 [−9.3, +7.0] | +2.7 [−2.1, +7.5] | +2.2 [−2.4, +7.5] | 100.0 |

##### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 1012 | 493 | 85.5 | 90.6 | +5.1 [−0.1, +11.9] |  |  | 100.0 |
| langchain-markdown | 1006 | 496 | 85.5 | 89.1 | +3.6 [−2.7, +10.7] | +1.5 [+0.0, +4.7] | +0.0 [+0.0, +0.0] | 100.0 |
| llamaindex-markdown | 859 ⚠ | 578 | 86.1 | 85.1 | −1.0 [−7.2, +5.2] | +5.6 [−0.1, +12.0] | −0.6 [−6.3, +5.0] | 97.0 |
| mastra-markdown | 1018 | 489 | 84.3 | 87.7 | +3.4 [−2.8, +10.5] | +3.0 [−0.6, +7.8] | +1.2 [−0.8, +4.3] | 100.0 |
| chonkie-recursive | 1002 | 499 | 83.9 | 84.1 | +0.2 [−6.7, +7.5] | +6.5 [−0.7, +13.6] | +1.6 [−3.5, +7.4] | 100.0 |
| fixed | 998 | 501 | 81.8 | 83.0 | +1.3 [−4.9, +7.7] | +7.6 [+0.0, +16.0] | +3.7 [−1.7, +10.2] | 98.7 |
| paragraph | 974 | 512 | 84.4 | 81.6 | −2.8 [−10.1, +4.5] | +9.0 [+2.5, +16.3] | +1.1 [−3.9, +7.0] | 100.0 |

### Chunk sizes

#### Sizes: chroma

| config | @250: parameter → mean chars | @500: parameter → mean chars | @1000: parameter → mean chars | path chars @500 | not located | truncated |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 377 → 246 | 741 → 491 | 1539 → 1021 | 0 | 0 | 0 |
| chunkdown-overflow | 250 → 245 | 500 → 496 | 1000 → 980 | 0 | 0 | 0 |
| langchain-markdown | 308 → 243 | 650 → 492 | 1383 → 998 | 0 | 0 | 0 |
| langchain-markdown-overlap | 301 → 245 | 631 → 500 | 1328 → 1018 | 0 | 1126 | 0 |
| langchain-recursive | 308 → 243 | 650 → 492 | 1383 → 998 | 0 | 0 | 0 |
| llamaindex-markdown | 330 → 256 | 597 → 506 | 1111 → 1006 | 0 | 0 | 0 |
| llamaindex-markdown-overlap | 328 → 257 | 600 → 514 | 1105 → 1004 | 0 | 511 | 0 |
| llamaindex-sentence | 330 → 256 | 597 → 506 | 1111 → 1006 | 0 | 0 | 0 |
| mastra-markdown | 307 → 243 | 649 → 493 | 1383 → 998 | 0 | 0 | 0 |
| mastra-markdown-overlap | 300 → 245 | 629 → 499 | 1325 → 1018 | 0 | 1107 | 0 |
| chonkie-recursive | 361 → 249 | 685 → 499 | 1392 → 1015 | 0 | 0 | 0 |
| fixed | 250 → 250 | 500 → 499 | 1000 → 992 | 0 | 0 | 0 |
| fixed-overlap | 250 → 250 | 500 → 499 | 1000 → 995 | 0 | 0 | 0 |
| paragraph | 16 → 573 ⚠ | 34 → 575 ⚠ | 369 → 1008 | 0 | 0 | 63 |

#### Sizes: conditionalqa

| config | @250: parameter → mean chars | @500: parameter → mean chars | @1000: parameter → mean chars | path chars @500 | not located | truncated |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 379 → 247 | 778 → 499 | 1547 → 979 | 81 | 0 | 2 |
| chunkdown-overflow | 250 → 244 | 524 → 508 | 1045 → 988 | 81 | 0 | 2 |
| langchain-markdown | 395 → 245 | 818 → 501 | 1625 → 979 | 81 | 0 | 0 |
| langchain-markdown-overlap | 392 → 245 | 813 → 496 | 1622 → 981 | 81 | 35 | 0 |
| langchain-recursive | 328 → 250 | 610 → 509 | 1160 → 1010 | 82 | 0 | 0 |
| llamaindex-markdown | 399 → 243 | 2721 → 350 ⚠ | 2919 → 350 ⚠ | 86 | 0 | 0 |
| llamaindex-markdown-overlap | 393 → 243 | 2682 → 350 ⚠ | 2909 → 350 ⚠ | 86 | 15 | 0 |
| llamaindex-sentence | 313 → 251 | 627 → 505 | 1205 → 1000 | 81 | 0 | 0 |
| mastra-markdown | 392 → 250 | 723 → 491 | 1290 → 988 | 83 | 0 | 0 |
| mastra-markdown-overlap | 389 → 249 | 716 → 488 | 1281 → 983 | 82 | 39 | 0 |
| chonkie-recursive | 305 → 245 | 577 → 503 | 1129 → 1004 | 82 | 0 | 0 |
| fixed | 250 → 246 | 517 → 499 | 1066 → 990 | 82 | 0 | 0 |
| fixed-overlap | 250 → 247 | 500 → 488 | 1055 → 1005 | 83 | 0 | 0 |
| paragraph | 310 → 253 | 587 → 497 | 1144 → 1003 | 81 | 0 | 0 |

#### Sizes: doc2dial

| config | @250: parameter → mean chars | @500: parameter → mean chars | @1000: parameter → mean chars | path chars @500 | not located | truncated |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 407 → 248 | 823 → 506 | 1786 → 984 | 81 | 0 | 0 |
| chunkdown-overflow | 276 → 255 | 547 → 504 | 1203 → 988 | 81 | 0 | 0 |
| langchain-markdown | 382 → 244 | 770 → 496 | 1538 → 1015 | 84 | 0 | 0 |
| langchain-markdown-overlap | 379 → 250 | 754 → 493 | 1513 → 1015 | 84 | 17 | 0 |
| langchain-recursive | 365 → 252 | 679 → 514 | 1286 → 1015 | 86 | 0 | 0 |
| llamaindex-markdown | 355 → 243 | 1010 → 493 | 9925 → 601 ⚠ | 90 | 0 | 19 |
| llamaindex-markdown-overlap | 352 → 243 | 975 → 492 | 5742 → 601 ⚠ | 90 | 11 | 19 |
| llamaindex-sentence | 327 → 256 | 619 → 507 | 1213 → 1008 | 85 | 0 | 0 |
| mastra-markdown | 387 → 246 | 776 → 497 | 1540 → 1028 | 86 | 0 | 0 |
| mastra-markdown-overlap | 372 → 244 | 761 → 494 | 1473 → 1015 | 86 | 18 | 0 |
| chonkie-recursive | 368 → 247 | 686 → 512 | 1293 → 1019 | 86 | 0 | 0 |
| fixed | 250 → 244 | 525 → 497 | 1105 → 999 | 86 | 0 | 0 |
| fixed-overlap | 250 → 245 | 519 → 499 | 1081 → 998 | 87 | 0 | 0 |
| paragraph | 250 → 244 | 602 → 488 | 1244 → 999 | 85 | 0 | 0 |

#### Sizes: nq

| config | @250: parameter → mean chars | @500: parameter → mean chars | @1000: parameter → mean chars | path chars @500 | not located | truncated |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 423 → 244 | 829 → 504 | 1664 → 1012 | 47 | 0 | 1 |
| chunkdown-overflow | 285 → 247 | 542 → 494 | 1109 → 1012 | 47 | 0 | 1 |
| langchain-markdown | 396 → 243 | 834 → 508 | 1672 → 1006 | 47 | 0 | 0 |
| langchain-markdown-overlap | 377 → 247 | 793 → 495 | 1637 → 991 | 47 | 0 | 0 |
| langchain-recursive | 372 → 249 | 718 → 490 | 1370 → 1012 | 48 | 0 | 0 |
| llamaindex-markdown | 356 → 247 | 824 → 499 | 8466 → 859 ⚠ | 50 | 0 | 49 |
| llamaindex-markdown-overlap | 354 → 247 | 780 → 487 | 7614 → 862 ⚠ | 51 | 1 | 50 |
| llamaindex-sentence | 322 → 248 | 613 → 515 | 1154 → 1002 | 48 | 0 | 0 |
| mastra-markdown | 394 → 244 | 801 → 499 | 1627 → 1018 | 48 | 0 | 0 |
| mastra-markdown-overlap | 374 → 247 | 786 → 503 | 1593 → 1004 | 48 | 0 | 0 |
| chonkie-recursive | 398 → 253 | 714 → 492 | 1341 → 1002 | 48 | 0 | 0 |
| fixed | 250 → 246 | 516 → 497 | 1065 → 998 | 48 | 0 | 0 |
| fixed-overlap | 250 → 247 | 500 → 488 | 1050 → 994 | 48 | 0 | 0 |
| paragraph | 39 → 275 | 520 → 490 | 1260 → 974 | 47 | 0 | 21 |

The tables for the other retrievers, the secondary configurations, the heading paths that the libraries report and Chroma's metrics are in [results/results.md](results/results.md).

<!-- results:end -->

## Findings

These statements come from the results above, with the primary configuration, metric and comparisons of the protocol.

- **Splitting.** With the same heading path for every splitter (`injected` arm), chunkdown is not significantly better or worse than LangChain, LlamaIndex, Mastra or Chonkie in any of the 12 cells (4 datasets, 3 sizes) with either bge model. With BM25, it is worse than Chonkie in one cell (Chroma at 500). The `text` arm gives the same result, except one BM25 cell in which chunkdown is better than Chonkie (doc2dial at 250). chunkdown is better than the two baselines in some cells, mostly on the plain text of Chroma.
- **Heading path.** When the budget counts the characters of the heading path, embedding the path gives no significant gain in any cell, for any configuration and retriever. On doc2dial, whose headings are often questions, it is significantly worse in some cells. Without correction, the path adds 3.0 points (ConditionalQA) and 5.9 points (Natural Questions) to chunkdown at size 250 with bge-small, but these differences do not pass Holm's correction with these sample sizes.
- **Plain text at size 1,000.** On Chroma at size 1,000, chunkdown has a recall of 63.6 against 69 to 72 for the other libraries with bge-small (and similar with bge-base). The difference is not significant after correction, but its direction is the same for both models.
- **What the data supports.** chunkdown retrieves as well as the established Markdown splitters at the same chunk length. This benchmark does not show that it retrieves better, and it does not show that embedding the heading path improves recall at a fixed budget.

## Licenses and attribution

- Chroma corpora and questions: Copyright (c) 2024 Brandon Smith, MIT license, `datasets/chroma/LICENSE`. Source: [brandonstarxel/chunking_evaluation](https://github.com/brandonstarxel/chunking_evaluation) at commit `e708410d1c61cb76a85cd9d433630ef89b9c6b85`. Change: each corpus is cut after 100,000 characters at run time.
- doc2dial: Feng, Wan, Gunasekara, Patel, Joshi and Lastras, [doc2dial: A Goal-Oriented Document-Grounded Dialogue Dataset](https://aclanthology.org/2020.emnlp-main.652), EMNLP 2020, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Changes: the pages of the validation dialogues converted to Markdown, and only the first user turn of each dialogue with the spans of the agent's answer (`datasets/doc2dial.ts`).
- QASPER (development runs only): Dasigi, Lo, Beltagy, Cohan, Smith and Gardner, [A Dataset of Information-Seeking Questions and Answers Anchored in Research Papers](https://arxiv.org/abs/2105.03011), NAACL 2021, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes: a sample of 50 development papers, converted to Markdown without figures and tables, with the evidence of one annotator (`datasets/qasper.ts`).
- ConditionalQA and Natural Questions are not part of this repository. The scripts download them at run time into `.cache/`. ConditionalQA: Sun, Cohen and Salakhutdinov, [ConditionalQA: A Complex Reading Comprehension Dataset with Conditional Answers](https://arxiv.org/abs/2110.06884), ACL 2022; no license stated for the questions, use for NLP research only; page content from gov.uk under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Natural Questions: Kwiatkowski et al., [Natural Questions: a Benchmark for Question Answering Research](https://aclanthology.org/Q19-1026), TACL 2019, CC BY-SA 3.0, with Wikipedia content under CC BY-SA.
- Models: [BAAI/bge-small-en-v1.5](https://huggingface.co/BAAI/bge-small-en-v1.5) and [BAAI/bge-base-en-v1.5](https://huggingface.co/BAAI/bge-base-en-v1.5) (MIT), in the ONNX conversions of [Xenova](https://huggingface.co/Xenova).
