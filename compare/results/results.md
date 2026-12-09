# Benchmark results

## Run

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

## Summary

Each cell has one letter for each size (250, 500, 1000). W: chunkdown has a higher recall at the 2,000 character budget, significant after Holm's correction. L: chunkdown has a lower recall, significant. T: no significant difference. For the heading path, +, − and 0 have the same meaning for the injected arm compared with the text arm, and n means that the documents have no headings, so both arms embed the same text. On such a dataset, the text arm comparison is the injected arm comparison and is tested once.

### bge-small-en-v1.5 (fp32)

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

### bge-base-en-v1.5 (fp32)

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

### BM25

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

## Primary tables

Recall (R) is the share of evidence characters that the retrieved text covers, in percent. R@2k fills a budget of 2,000 characters, counting the heading path of each chunk; R@5 takes the top 5 chunks. Δ is a difference in percentage points, with the 95% interval of a bootstrap over clusters (documents). **✓** marks a difference that is significant after Holm's correction over the primary comparisons of the retriever. ⚠ marks a mean chunk length that is more than 10% from the target size. The oracle is the recall that a greedy selection with knowledge of the evidence reaches with the same chunks.

## bge-small-en-v1.5 (fp32)

### Chroma (5 plain-text corpora, each cut after 100,000 characters): 322 questions, 20 clusters

#### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 246 | 1587 | 79.2 | 79.2 | no heading path |  |  | 99.9 |
| langchain-markdown | 243 | 1610 | 80.7 | 80.7 | no heading path | −1.6 [−4.8, +1.6] | −1.6 [−4.8, +1.6] | 99.7 |
| llamaindex-markdown | 256 | 1528 | 79.5 | 79.5 | no heading path | −0.3 [−4.1, +3.3] | −0.3 [−4.1, +3.3] | 99.9 |
| mastra-markdown | 243 | 1608 | 80.9 | 80.9 | no heading path | −1.8 [−4.9, +1.3] | −1.8 [−4.9, +1.3] | 99.7 |
| chonkie-recursive | 249 | 1579 | 81.7 | 81.7 | no heading path | −2.6 [−5.5, +0.2] | −2.6 [−5.5, +0.2] | 99.9 |
| fixed | 250 | 1574 | 71.5 | 71.5 | no heading path | +7.7 [+4.1, +11.9] **✓** | +7.7 [+4.1, +11.9] **✓** | 100.0 |
| paragraph | 573 ⚠ | 683 | 33.9 | 33.9 | no heading path | +45.3 [+28.1, +58.9] **✓** | +45.3 [+28.1, +58.9] **✓** | 40.9 |

#### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 491 | 797 | 77.9 | 77.9 | no heading path |  |  | 99.9 |
| langchain-markdown | 492 | 796 | 78.5 | 78.5 | no heading path | −0.6 [−4.9, +3.8] | −0.6 [−4.9, +3.8] | 99.7 |
| llamaindex-markdown | 506 | 775 | 82.9 | 82.9 | no heading path | −5.0 [−9.7, +0.3] | −5.0 [−9.7, +0.3] | 99.9 |
| mastra-markdown | 493 | 795 | 78.3 | 78.3 | no heading path | −0.3 [−4.7, +4.1] | −0.3 [−4.7, +4.1] | 99.7 |
| chonkie-recursive | 499 | 788 | 79.6 | 79.6 | no heading path | −1.7 [−6.1, +2.9] | −1.7 [−6.1, +2.9] | 99.9 |
| fixed | 499 | 788 | 74.0 | 74.0 | no heading path | +3.9 [−1.0, +9.0] | +3.9 [−1.0, +9.0] | 99.9 |
| paragraph | 575 ⚠ | 681 | 33.9 | 33.9 | no heading path | +44.0 [+24.1, +59.4] **✓** | +44.0 [+24.1, +59.4] **✓** | 40.9 |

#### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 1021 | 384 | 63.6 | 63.6 | no heading path |  |  | 97.5 |
| langchain-markdown | 998 | 393 | 69.9 | 69.9 | no heading path | −6.3 [−14.0, +0.8] | −6.3 [−14.0, +0.8] | 97.9 |
| llamaindex-markdown | 1006 | 390 | 70.1 | 70.1 | no heading path | −6.5 [−14.5, +0.5] | −6.5 [−14.5, +0.5] | 98.0 |
| mastra-markdown | 998 | 393 | 69.4 | 69.4 | no heading path | −5.8 [−13.5, +1.4] | −5.8 [−13.5, +1.4] | 97.9 |
| chonkie-recursive | 1015 | 387 | 71.5 | 71.5 | no heading path | −7.9 [−15.1, −0.8] | −7.9 [−15.1, −0.8] | 97.9 |
| fixed | 992 | 396 | 65.3 | 65.3 | no heading path | −1.7 [−11.5, +6.4] | −1.7 [−11.5, +6.4] | 99.3 |
| paragraph | 1008 | 389 | 35.5 | 35.5 | no heading path | +28.1 [+0.7, +49.4] | +28.1 [+0.7, +49.4] | 40.9 |

### ConditionalQA (58 gov.uk pages, development set): 241 questions, 58 clusters

#### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 247 | 1716 | 74.1 | 77.1 | +3.0 [−0.8, +6.8] |  |  | 99.8 |
| langchain-markdown | 245 | 1728 | 74.2 | 75.2 | +0.9 [−2.6, +4.6] | +2.0 [+0.5, +3.4] | −0.1 [−1.1, +1.1] | 99.7 |
| llamaindex-markdown | 243 | 1719 | 71.5 | 74.9 | +3.4 [−1.1, +8.4] | +2.3 [−0.2, +4.8] | +2.7 [−0.2, +5.3] | 99.7 |
| mastra-markdown | 250 | 1677 | 74.3 | 77.7 | +3.5 [−0.7, +8.5] | −0.6 [−3.4, +2.1] | −0.1 [−1.4, +1.2] | 99.7 |
| chonkie-recursive | 245 | 1739 | 69.4 | 73.2 | +3.8 [−1.2, +9.3] | +3.9 [+0.9, +7.2] | +4.7 [+1.8, +7.6] | 99.6 |
| fixed | 246 | 1733 | 63.2 | 70.4 | +7.2 [+0.9, +13.5] | +6.7 [+2.4, +11.4] | +10.9 [+7.9, +14.2] **✓** | 99.5 |
| paragraph | 253 | 1670 | 67.1 | 72.2 | +5.1 [−0.5, +11.2] | +4.9 [+1.1, +8.9] | +7.0 [+3.6, +10.5] **✓** | 99.6 |

#### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 499 | 851 | 76.1 | 76.4 | +0.3 [−3.2, +4.2] |  |  | 99.2 |
| langchain-markdown | 501 | 847 | 77.1 | 76.2 | −0.9 [−4.7, +3.3] | +0.2 [−0.9, +1.3] | −1.1 [−2.7, +0.5] | 99.2 |
| llamaindex-markdown | 350 ⚠ | 1197 | 75.2 | 76.0 | +0.8 [−3.1, +4.8] | +0.4 [−2.7, +3.7] | +0.9 [−2.5, +4.1] | 99.8 |
| mastra-markdown | 491 | 859 | 73.4 | 74.8 | +1.4 [−2.1, +5.3] | +1.6 [−1.2, +4.5] | +2.6 [−0.7, +6.3] | 99.0 |
| chonkie-recursive | 503 | 846 | 69.7 | 72.9 | +3.2 [−1.0, +7.4] | +3.6 [−0.5, +8.2] | +6.4 [+2.0, +11.4] | 98.6 |
| fixed | 499 | 853 | 70.2 | 72.7 | +2.4 [−2.5, +7.7] | +3.8 [−0.4, +8.1] | +5.8 [+1.0, +11.3] | 98.3 |
| paragraph | 497 | 854 | 74.3 | 75.3 | +1.0 [−3.2, +5.2] | +1.1 [−2.5, +5.0] | +1.7 [−3.2, +6.9] | 98.7 |

#### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 979 | 435 | 74.3 | 74.8 | +0.5 [−3.0, +3.7] |  |  | 96.4 |
| langchain-markdown | 979 | 434 | 75.5 | 75.3 | −0.2 [−4.4, +3.8] | −0.5 [−2.8, +1.5] | −1.2 [−3.4, +0.5] | 96.3 |
| llamaindex-markdown | 350 ⚠ | 1197 | 75.2 | 76.0 | +0.8 [−3.1, +4.8] | −1.2 [−6.8, +4.4] | −0.9 [−6.1, +4.4] | 99.8 |
| mastra-markdown | 988 | 429 | 71.3 | 72.9 | +1.6 [−2.0, +4.8] | +1.9 [−2.3, +6.3] | +3.0 [−2.2, +8.2] | 94.7 |
| chonkie-recursive | 1004 | 424 | 71.6 | 69.8 | −1.8 [−5.7, +2.4] | +5.0 [−1.9, +11.0] | +2.8 [−2.5, +7.8] | 92.8 |
| fixed | 990 | 430 | 69.1 | 66.2 | −2.9 [−7.1, +1.1] | +8.6 [+2.7, +13.8] | +5.2 [−0.5, +10.8] | 93.0 |
| paragraph | 1003 | 424 | 71.1 | 71.3 | +0.3 [−3.3, +3.7] | +3.5 [−1.6, +8.4] | +3.2 [−2.6, +8.7] | 92.2 |

### doc2dial (105 pages, first user turns of the validation dialogues): 117 questions, 105 clusters

#### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 248 | 2004 | 74.4 | 68.8 | −5.5 [−12.4, +0.6] |  |  | 100.0 |
| langchain-markdown | 244 | 2034 | 75.0 | 67.7 | −7.3 [−14.4, −0.9] | +1.1 [−3.3, +5.2] | −0.7 [−6.1, +4.5] | 100.0 |
| llamaindex-markdown | 243 | 2033 | 76.2 | 74.2 | −1.9 [−8.1, +4.2] | −5.4 [−12.9, +1.2] | −1.8 [−6.9, +3.0] | 100.0 |
| mastra-markdown | 246 | 2011 | 75.9 | 72.3 | −3.6 [−9.2, +1.6] | −3.5 [−8.5, +1.1] | −1.5 [−6.1, +2.8] | 100.0 |
| chonkie-recursive | 247 | 2021 | 71.1 | 67.4 | −3.7 [−10.5, +2.6] | +1.5 [−3.3, +6.0] | +3.3 [−2.3, +8.9] | 100.0 |
| fixed | 244 | 2048 | 73.1 | 67.3 | −5.8 [−12.8, +0.8] | +1.5 [−3.4, +6.3] | +1.3 [−5.0, +7.0] | 100.0 |
| paragraph | 244 | 2033 | 68.9 | 69.3 | +0.4 [−8.3, +9.2] | −0.5 [−7.5, +6.0] | +5.4 [−2.6, +13.3] | 100.0 |

#### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 506 | 984 | 75.7 | 67.3 | −8.4 [−15.1, −2.3] |  |  | 100.0 |
| langchain-markdown | 496 | 1004 | 75.3 | 67.1 | −8.2 [−13.5, −3.8] | +0.2 [−5.4, +5.7] | +0.4 [−4.4, +5.6] | 100.0 |
| llamaindex-markdown | 493 | 1005 | 78.7 | 76.1 | −2.6 [−7.7, +2.4] | −8.7 [−14.9, −2.9] | −3.0 [−6.9, +0.7] | 100.0 |
| mastra-markdown | 497 | 999 | 74.3 | 70.1 | −4.2 [−9.2, +0.0] | −2.7 [−8.3, +2.4] | +1.4 [−2.5, +5.2] | 100.0 |
| chonkie-recursive | 512 | 976 | 72.4 | 66.4 | −6.0 [−12.9, +0.7] | +1.0 [−5.0, +6.9] | +3.4 [−3.1, +9.9] | 100.0 |
| fixed | 497 | 1005 | 70.6 | 61.7 | −8.9 [−15.0, −3.8] | +5.7 [−0.8, +12.3] | +5.1 [−1.3, +11.4] | 100.0 |
| paragraph | 488 | 1019 | 71.7 | 65.8 | −5.9 [−13.0, +0.5] | +1.5 [−4.6, +7.6] | +4.0 [−2.2, +10.4] | 100.0 |

#### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 984 | 507 | 77.4 | 73.1 | −4.3 [−10.5, +1.5] |  |  | 100.0 |
| langchain-markdown | 1015 | 491 | 73.9 | 63.1 | −10.8 [−16.3, −5.8] **✓** | +10.0 [+2.5, +17.7] | +3.5 [−3.4, +10.5] | 100.0 |
| llamaindex-markdown | 601 ⚠ | 824 | 75.3 | 76.1 | +0.8 [−4.2, +5.7] | −3.0 [−9.2, +3.3] | +2.2 [−2.5, +7.3] | 100.0 |
| mastra-markdown | 1028 | 484 | 75.5 | 72.7 | −2.9 [−8.0, +1.9] | +0.5 [−6.3, +6.6] | +1.9 [−3.1, +6.7] | 100.0 |
| chonkie-recursive | 1019 | 490 | 71.9 | 65.4 | −6.4 [−12.8, −1.2] | +7.7 [+0.2, +15.6] | +5.5 [−2.4, +13.1] | 100.0 |
| fixed | 999 | 500 | 69.0 | 62.6 | −6.4 [−12.2, −1.2] | +10.5 [+2.8, +18.6] | +8.4 [+1.4, +15.3] | 98.9 |
| paragraph | 999 | 499 | 73.6 | 59.6 | −14.0 [−21.1, −7.6] **✓** | +13.5 [+4.9, +21.7] | +3.9 [−3.6, +11.6] | 100.0 |

### Natural Questions (64 Wikipedia pages, development set): 65 questions, 64 clusters

#### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 244 | 2032 | 72.0 | 77.9 | +5.8 [−1.3, +13.7] |  |  | 99.9 |
| langchain-markdown | 243 | 2041 | 74.0 | 78.5 | +4.5 [−3.1, +12.4] | −0.6 [−6.2, +4.7] | −2.0 [−6.7, +2.9] | 99.9 |
| llamaindex-markdown | 247 | 2006 | 63.9 | 75.7 | +11.8 [+5.3, +18.9] | +2.2 [−1.7, +6.4] | +8.2 [+1.9, +13.5] | 99.8 |
| mastra-markdown | 244 | 2031 | 74.3 | 78.2 | +3.8 [−3.9, +11.9] | −0.3 [−5.7, +5.0] | −2.3 [−7.0, +2.7] | 99.9 |
| chonkie-recursive | 253 | 1979 | 72.0 | 74.9 | +2.9 [−3.1, +9.3] | +3.0 [−0.7, +6.6] | +0.0 [−6.2, +5.6] | 99.9 |
| fixed | 246 | 2033 | 68.0 | 74.7 | +6.8 [−0.4, +13.4] | +3.2 [−2.6, +8.8] | +4.1 [−2.3, +10.1] | 100.0 |
| paragraph | 275 | 1807 | 84.3 | 84.6 | +0.3 [−8.7, +9.2] | −6.7 [−14.9, +0.9] | −12.2 [−20.2, −4.7] | 100.0 |

#### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 504 | 989 | 88.3 | 87.5 | −0.8 [−7.8, +6.1] |  |  | 100.0 |
| langchain-markdown | 508 | 981 | 88.9 | 86.6 | −2.3 [−10.1, +5.6] | +0.9 [−1.7, +4.4] | −0.5 [−2.3, +1.3] | 100.0 |
| llamaindex-markdown | 499 | 995 | 86.0 | 90.2 | +4.2 [−0.2, +9.5] | −2.7 [−7.2, +0.9] | +2.4 [−3.1, +8.0] | 100.0 |
| mastra-markdown | 499 | 996 | 88.9 | 89.0 | +0.1 [−7.0, +7.3] | −1.5 [−4.6, +1.5] | −0.5 [−2.1, +1.0] | 100.0 |
| chonkie-recursive | 492 | 1016 | 83.6 | 84.2 | +0.6 [−6.5, +7.7] | +3.3 [−1.1, +8.5] | +4.7 [−1.3, +10.9] | 100.0 |
| fixed | 497 | 1005 | 83.6 | 86.8 | +3.3 [−2.8, +9.6] | +0.7 [−6.0, +7.3] | +4.7 [−1.0, +11.1] | 100.0 |
| paragraph | 490 | 1016 | 86.1 | 84.8 | −1.3 [−9.3, +7.0] | +2.7 [−2.1, +7.5] | +2.2 [−2.4, +7.5] | 100.0 |

#### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 1012 | 493 | 85.5 | 90.6 | +5.1 [−0.1, +11.9] |  |  | 100.0 |
| langchain-markdown | 1006 | 496 | 85.5 | 89.1 | +3.6 [−2.7, +10.7] | +1.5 [+0.0, +4.7] | +0.0 [+0.0, +0.0] | 100.0 |
| llamaindex-markdown | 859 ⚠ | 578 | 86.1 | 85.1 | −1.0 [−7.2, +5.2] | +5.6 [−0.1, +12.0] | −0.6 [−6.3, +5.0] | 97.0 |
| mastra-markdown | 1018 | 489 | 84.3 | 87.7 | +3.4 [−2.8, +10.5] | +3.0 [−0.6, +7.8] | +1.2 [−0.8, +4.3] | 100.0 |
| chonkie-recursive | 1002 | 499 | 83.9 | 84.1 | +0.2 [−6.7, +7.5] | +6.5 [−0.7, +13.6] | +1.6 [−3.5, +7.4] | 100.0 |
| fixed | 998 | 501 | 81.8 | 83.0 | +1.3 [−4.9, +7.7] | +7.6 [+0.0, +16.0] | +3.7 [−1.7, +10.2] | 98.7 |
| paragraph | 974 | 512 | 84.4 | 81.6 | −2.8 [−10.1, +4.5] | +9.0 [+2.5, +16.3] | +1.1 [−3.9, +7.0] | 100.0 |

## bge-base-en-v1.5 (fp32)

### Chroma (5 plain-text corpora, each cut after 100,000 characters): 322 questions, 20 clusters

#### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 246 | 1587 | 80.8 | 80.8 | no heading path |  |  | 99.9 |
| langchain-markdown | 243 | 1610 | 80.0 | 80.0 | no heading path | +0.8 [−2.0, +3.8] | +0.8 [−2.0, +3.8] | 99.7 |
| llamaindex-markdown | 256 | 1528 | 79.0 | 79.0 | no heading path | +1.9 [−0.8, +4.5] | +1.9 [−0.8, +4.5] | 99.9 |
| mastra-markdown | 243 | 1608 | 80.2 | 80.2 | no heading path | +0.6 [−2.2, +3.6] | +0.6 [−2.2, +3.6] | 99.7 |
| chonkie-recursive | 249 | 1579 | 83.6 | 83.6 | no heading path | −2.7 [−5.1, −0.9] | −2.7 [−5.1, −0.9] | 99.9 |
| fixed | 250 | 1574 | 71.9 | 71.9 | no heading path | +8.9 [+5.7, +12.2] **✓** | +8.9 [+5.7, +12.2] **✓** | 100.0 |
| paragraph | 573 ⚠ | 683 | 30.6 | 30.6 | no heading path | +50.3 [+29.9, +66.0] **✓** | +50.3 [+29.9, +66.0] **✓** | 40.9 |

#### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 491 | 797 | 81.6 | 81.6 | no heading path |  |  | 99.9 |
| langchain-markdown | 492 | 796 | 80.2 | 80.2 | no heading path | +1.4 [−3.0, +4.9] | +1.4 [−3.0, +4.9] | 99.7 |
| llamaindex-markdown | 506 | 775 | 83.7 | 83.7 | no heading path | −2.2 [−5.8, +1.5] | −2.2 [−5.8, +1.5] | 99.9 |
| mastra-markdown | 493 | 795 | 80.3 | 80.3 | no heading path | +1.2 [−3.0, +4.8] | +1.2 [−3.0, +4.8] | 99.7 |
| chonkie-recursive | 499 | 788 | 83.0 | 83.0 | no heading path | −1.4 [−3.7, +1.5] | −1.4 [−3.7, +1.5] | 99.9 |
| fixed | 499 | 788 | 74.5 | 74.5 | no heading path | +7.0 [+2.4, +11.7] | +7.0 [+2.4, +11.7] | 99.9 |
| paragraph | 575 ⚠ | 681 | 30.6 | 30.6 | no heading path | +51.0 [+31.1, +66.9] **✓** | +51.0 [+31.1, +66.9] **✓** | 40.9 |

#### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 1021 | 384 | 63.6 | 63.6 | no heading path |  |  | 97.5 |
| langchain-markdown | 998 | 393 | 69.5 | 69.5 | no heading path | −6.0 [−12.3, −1.1] | −6.0 [−12.3, −1.1] | 97.9 |
| llamaindex-markdown | 1006 | 390 | 69.4 | 69.4 | no heading path | −5.8 [−12.3, +0.5] | −5.8 [−12.3, +0.5] | 98.0 |
| mastra-markdown | 998 | 393 | 69.7 | 69.7 | no heading path | −6.1 [−12.5, −1.3] | −6.1 [−12.5, −1.3] | 97.9 |
| chonkie-recursive | 1015 | 387 | 68.9 | 68.9 | no heading path | −5.4 [−11.6, +0.3] | −5.4 [−11.6, +0.3] | 97.9 |
| fixed | 992 | 396 | 65.9 | 65.9 | no heading path | −2.4 [−7.3, +2.9] | −2.4 [−7.3, +2.9] | 99.3 |
| paragraph | 1008 | 389 | 31.2 | 31.2 | no heading path | +32.4 [+6.8, +52.6] | +32.4 [+6.8, +52.6] | 40.9 |

### ConditionalQA (58 gov.uk pages, development set): 241 questions, 58 clusters

#### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 247 | 1716 | 77.1 | 77.5 | +0.4 [−4.5, +5.8] |  |  | 99.8 |
| langchain-markdown | 245 | 1728 | 76.5 | 77.4 | +0.9 [−4.7, +7.0] | +0.1 [−1.3, +1.5] | +0.5 [−0.3, +1.4] | 99.7 |
| llamaindex-markdown | 243 | 1719 | 76.3 | 78.4 | +2.2 [−3.1, +8.3] | −1.0 [−3.1, +1.3] | +0.8 [−1.3, +2.9] | 99.7 |
| mastra-markdown | 250 | 1677 | 76.7 | 78.3 | +1.6 [−3.5, +7.3] | −0.8 [−2.7, +0.9] | +0.4 [−0.8, +1.6] | 99.7 |
| chonkie-recursive | 245 | 1739 | 72.0 | 74.4 | +2.4 [−2.8, +9.3] | +3.1 [+0.5, +5.6] | +5.1 [+2.0, +8.3] | 99.6 |
| fixed | 246 | 1733 | 68.4 | 72.3 | +3.9 [−2.7, +10.6] | +5.2 [+2.0, +8.8] | +8.7 [+5.8, +11.8] **✓** | 99.5 |
| paragraph | 253 | 1670 | 70.3 | 72.5 | +2.2 [−3.3, +8.7] | +5.0 [+2.4, +7.9] | +6.7 [+3.5, +10.1] **✓** | 99.6 |

#### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 499 | 851 | 78.6 | 77.2 | −1.5 [−6.1, +3.2] |  |  | 99.2 |
| langchain-markdown | 501 | 847 | 78.8 | 76.3 | −2.4 [−7.2, +2.5] | +0.9 [−0.5, +2.4] | −0.1 [−1.1, +0.7] | 99.2 |
| llamaindex-markdown | 350 ⚠ | 1197 | 79.0 | 79.9 | +0.9 [−4.1, +6.5] | −2.7 [−6.3, +0.8] | −0.3 [−3.8, +3.0] | 99.8 |
| mastra-markdown | 491 | 859 | 77.2 | 76.2 | −1.0 [−6.1, +4.7] | +1.0 [−3.0, +5.0] | +1.5 [−2.0, +4.9] | 99.0 |
| chonkie-recursive | 503 | 846 | 71.9 | 74.2 | +2.3 [−3.5, +9.0] | +3.0 [−2.0, +8.3] | +6.7 [+2.3, +11.4] | 98.6 |
| fixed | 499 | 853 | 69.2 | 72.3 | +3.2 [−2.1, +8.4] | +4.8 [+0.0, +10.0] | +9.5 [+4.3, +14.7] | 98.3 |
| paragraph | 497 | 854 | 72.5 | 74.1 | +1.7 [−2.5, +6.1] | +3.1 [−1.2, +7.9] | +6.2 [+1.5, +11.3] | 98.7 |

#### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 979 | 435 | 75.5 | 72.2 | −3.3 [−7.8, +1.0] |  |  | 96.4 |
| langchain-markdown | 979 | 434 | 75.3 | 72.2 | −3.1 [−8.7, +2.2] | −0.0 [−2.5, +2.8] | +0.1 [−1.6, +1.9] | 96.3 |
| llamaindex-markdown | 350 ⚠ | 1197 | 79.0 | 79.9 | +0.9 [−4.1, +6.5] | −7.7 [−13.6, −2.2] | −3.5 [−8.1, +1.6] | 99.8 |
| mastra-markdown | 988 | 429 | 76.5 | 73.4 | −3.1 [−8.5, +2.4] | −1.2 [−7.2, +4.5] | −1.0 [−4.7, +2.6] | 94.7 |
| chonkie-recursive | 1004 | 424 | 70.6 | 68.1 | −2.5 [−8.3, +3.2] | +4.1 [−2.5, +9.9] | +4.8 [−0.4, +10.1] | 92.8 |
| fixed | 990 | 430 | 69.1 | 66.4 | −2.7 [−8.9, +3.2] | +5.8 [−0.3, +11.9] | +6.4 [+1.1, +11.8] | 93.0 |
| paragraph | 1003 | 424 | 68.6 | 71.4 | +2.8 [−1.9, +8.0] | +0.8 [−5.3, +7.5] | +6.9 [+1.8, +12.7] | 92.2 |

### doc2dial (105 pages, first user turns of the validation dialogues): 117 questions, 105 clusters

#### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 248 | 2004 | 76.3 | 68.7 | −7.6 [−16.3, +1.0] |  |  | 100.0 |
| langchain-markdown | 244 | 2034 | 76.8 | 69.0 | −7.8 [−15.0, −0.7] | −0.3 [−5.4, +5.2] | −0.5 [−4.8, +3.8] | 100.0 |
| llamaindex-markdown | 243 | 2033 | 81.4 | 73.5 | −7.9 [−14.5, −1.5] | −4.8 [−12.2, +3.0] | −5.1 [−10.1, −0.2] | 100.0 |
| mastra-markdown | 246 | 2011 | 76.8 | 70.0 | −6.8 [−13.6, −0.6] | −1.3 [−6.6, +4.3] | −0.5 [−4.3, +3.4] | 100.0 |
| chonkie-recursive | 247 | 2021 | 72.8 | 64.3 | −8.5 [−16.5, −0.8] | +4.5 [−1.5, +10.7] | +3.5 [−1.4, +8.6] | 100.0 |
| fixed | 244 | 2048 | 72.4 | 69.7 | −2.6 [−9.7, +4.5] | −1.0 [−7.2, +5.5] | +3.9 [−2.3, +9.9] | 100.0 |
| paragraph | 244 | 2033 | 68.3 | 70.0 | +1.7 [−6.0, +9.4] | −1.3 [−7.3, +5.6] | +8.0 [+1.9, +14.6] | 100.0 |

#### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 506 | 984 | 80.7 | 71.6 | −9.1 [−16.6, −2.3] |  |  | 100.0 |
| langchain-markdown | 496 | 1004 | 77.8 | 68.3 | −9.4 [−16.5, −2.3] | +3.3 [−2.6, +9.1] | +2.9 [−1.4, +7.2] | 100.0 |
| llamaindex-markdown | 493 | 1005 | 82.1 | 77.5 | −4.5 [−9.4, −0.6] | −5.9 [−13.1, +0.8] | −1.4 [−3.6, +0.0] | 100.0 |
| mastra-markdown | 497 | 999 | 78.6 | 72.7 | −6.0 [−12.8, +0.8] | −1.1 [−7.3, +5.0] | +2.0 [−1.0, +5.5] | 100.0 |
| chonkie-recursive | 512 | 976 | 74.4 | 68.7 | −5.7 [−13.1, +1.6] | +2.8 [−3.8, +9.5] | +6.3 [+0.3, +12.4] | 100.0 |
| fixed | 497 | 1005 | 73.0 | 66.7 | −6.3 [−12.4, −1.1] | +4.9 [−1.3, +11.1] | +7.6 [+2.9, +12.4] | 100.0 |
| paragraph | 488 | 1019 | 72.6 | 71.9 | −0.7 [−9.3, +7.2] | −0.3 [−7.3, +6.7] | +8.1 [+2.4, +14.4] | 100.0 |

#### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 984 | 507 | 77.8 | 67.1 | −10.6 [−18.3, −3.7] |  |  | 100.0 |
| langchain-markdown | 1015 | 491 | 70.9 | 56.5 | −14.5 [−21.9, −7.9] **✓** | +10.7 [+2.5, +18.8] | +6.8 [−0.9, +14.9] | 100.0 |
| llamaindex-markdown | 601 ⚠ | 824 | 78.2 | 76.3 | −1.9 [−7.4, +3.2] | −9.1 [−17.8, +0.1] | −0.4 [−7.8, +7.0] | 100.0 |
| mastra-markdown | 1028 | 484 | 75.5 | 66.6 | −9.0 [−17.3, −1.1] | +0.6 [−7.7, +9.3] | +2.3 [−4.6, +8.9] | 100.0 |
| chonkie-recursive | 1019 | 490 | 73.5 | 64.2 | −9.3 [−17.5, −1.3] | +2.9 [−6.7, +12.7] | +4.3 [−4.5, +13.3] | 100.0 |
| fixed | 999 | 500 | 71.0 | 59.5 | −11.5 [−18.6, −3.9] | +7.7 [−2.4, +17.5] | +6.8 [−2.7, +15.9] | 98.9 |
| paragraph | 999 | 499 | 74.4 | 66.3 | −8.1 [−16.3, +0.0] | +0.8 [−7.7, +9.8] | +3.4 [−5.0, +12.3] | 100.0 |

### Natural Questions (64 Wikipedia pages, development set): 65 questions, 64 clusters

#### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 244 | 2032 | 74.9 | 76.6 | +1.7 [−4.3, +7.9] |  |  | 99.9 |
| langchain-markdown | 243 | 2041 | 74.9 | 82.2 | +7.3 [+2.5, +12.9] | −5.5 [−11.2, −0.8] | +0.0 [−4.6, +5.4] | 99.9 |
| llamaindex-markdown | 247 | 2006 | 70.3 | 75.8 | +5.5 [−1.8, +13.0] | +0.9 [−4.2, +5.4] | +4.6 [−2.4, +11.4] | 99.8 |
| mastra-markdown | 244 | 2031 | 74.8 | 82.2 | +7.4 [+2.8, +12.8] | −5.5 [−11.4, −0.7] | +0.1 [−4.5, +5.3] | 99.9 |
| chonkie-recursive | 253 | 1979 | 75.5 | 76.2 | +0.7 [−3.0, +4.7] | +0.4 [−3.2, +3.8] | −0.6 [−6.4, +4.2] | 99.9 |
| fixed | 246 | 2033 | 72.4 | 73.3 | +0.9 [−5.9, +7.4] | +3.4 [−3.5, +10.1] | +2.6 [−4.0, +8.9] | 100.0 |
| paragraph | 275 | 1807 | 85.3 | 89.7 | +4.4 [−3.5, +12.7] | −13.0 [−20.4, −6.1] | −10.4 [−18.9, −1.6] | 100.0 |

#### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 504 | 989 | 86.1 | 85.6 | −0.5 [−8.2, +7.6] |  |  | 100.0 |
| langchain-markdown | 508 | 981 | 86.8 | 87.6 | +0.8 [−7.0, +8.5] | −1.9 [−5.2, +1.0] | −0.7 [−3.0, +1.2] | 100.0 |
| llamaindex-markdown | 499 | 995 | 88.0 | 89.8 | +1.8 [−3.6, +7.7] | −4.2 [−10.8, +1.5] | −1.9 [−7.6, +3.1] | 100.0 |
| mastra-markdown | 499 | 996 | 88.2 | 87.7 | −0.5 [−7.8, +7.3] | −2.1 [−5.0, +0.4] | −2.1 [−4.9, −0.1] | 100.0 |
| chonkie-recursive | 492 | 1016 | 86.5 | 80.6 | −5.9 [−15.2, +3.4] | +5.0 [−1.8, +12.6] | −0.4 [−5.2, +3.9] | 100.0 |
| fixed | 497 | 1005 | 79.3 | 84.8 | +5.5 [−1.5, +12.7] | +0.8 [−6.8, +8.5] | +6.8 [+0.9, +13.1] | 100.0 |
| paragraph | 490 | 1016 | 86.8 | 89.7 | +2.9 [−4.3, +10.2] | −4.1 [−9.0, +0.1] | −0.7 [−6.5, +5.4] | 100.0 |

#### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 1012 | 493 | 83.1 | 85.9 | +2.8 [−4.5, +9.9] |  |  | 100.0 |
| langchain-markdown | 1006 | 496 | 83.1 | 87.4 | +4.3 [−2.3, +11.0] | −1.5 [−4.7, +0.0] | +0.0 [+0.0, +0.0] | 100.0 |
| llamaindex-markdown | 859 ⚠ | 578 | 84.7 | 79.7 | −5.0 [−9.4, −1.3] | +6.2 [−1.6, +14.1] | −1.6 [−10.9, +8.1] | 97.0 |
| mastra-markdown | 1018 | 489 | 85.5 | 84.8 | −0.7 [−7.7, +6.5] | +1.1 [−3.1, +5.6] | −2.4 [−8.9, +3.7] | 100.0 |
| chonkie-recursive | 1002 | 499 | 85.5 | 84.0 | −1.5 [−8.9, +6.3] | +1.8 [−7.7, +11.4] | −2.4 [−8.6, +4.3] | 100.0 |
| fixed | 998 | 501 | 83.8 | 82.9 | −0.9 [−5.8, +4.3] | +2.9 [−5.2, +11.1] | −0.8 [−9.0, +8.2] | 98.7 |
| paragraph | 974 | 512 | 88.3 | 84.8 | −3.5 [−9.7, +2.6] | +1.0 [−8.3, +10.5] | −5.3 [−11.8, +0.8] | 100.0 |

## BM25

### Chroma (5 plain-text corpora, each cut after 100,000 characters): 322 questions, 20 clusters

#### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 246 | 1587 | 75.7 | 75.7 | no heading path |  |  | 99.9 |
| langchain-markdown | 243 | 1610 | 72.4 | 72.4 | no heading path | +3.4 [+0.3, +6.2] | +3.4 [+0.3, +6.2] | 99.7 |
| llamaindex-markdown | 256 | 1528 | 73.0 | 73.0 | no heading path | +2.7 [+0.0, +5.2] | +2.7 [+0.0, +5.2] | 99.9 |
| mastra-markdown | 243 | 1608 | 72.4 | 72.4 | no heading path | +3.3 [+0.2, +6.1] | +3.3 [+0.2, +6.1] | 99.7 |
| chonkie-recursive | 249 | 1579 | 77.3 | 77.3 | no heading path | −1.6 [−3.8, +0.7] | −1.6 [−3.8, +0.7] | 99.9 |
| fixed | 250 | 1574 | 66.8 | 66.8 | no heading path | +8.9 [+5.3, +12.8] **✓** | +8.9 [+5.3, +12.8] **✓** | 100.0 |
| paragraph | 573 ⚠ | 683 | 33.5 | 33.5 | no heading path | +42.2 [+24.0, +56.6] **✓** | +42.2 [+24.0, +56.6] **✓** | 40.9 |

#### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 491 | 797 | 78.2 | 78.2 | no heading path |  |  | 99.9 |
| langchain-markdown | 492 | 796 | 79.0 | 79.0 | no heading path | −0.8 [−3.5, +1.7] | −0.8 [−3.5, +1.7] | 99.7 |
| llamaindex-markdown | 506 | 775 | 79.1 | 79.1 | no heading path | −0.9 [−3.6, +1.8] | −0.9 [−3.6, +1.8] | 99.9 |
| mastra-markdown | 493 | 795 | 78.7 | 78.7 | no heading path | −0.6 [−3.0, +1.8] | −0.6 [−3.0, +1.8] | 99.7 |
| chonkie-recursive | 499 | 788 | 81.9 | 81.9 | no heading path | −3.7 [−5.1, −1.8] **✓** | −3.7 [−5.1, −1.8] **✓** | 99.9 |
| fixed | 499 | 788 | 74.0 | 74.0 | no heading path | +4.2 [+1.0, +7.3] | +4.2 [+1.0, +7.3] | 99.9 |
| paragraph | 575 ⚠ | 681 | 33.5 | 33.5 | no heading path | +44.7 [+25.4, +59.7] **✓** | +44.7 [+25.4, +59.7] **✓** | 40.9 |

#### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 1021 | 384 | 77.4 | 77.4 | no heading path |  |  | 97.5 |
| langchain-markdown | 998 | 393 | 78.2 | 78.2 | no heading path | −0.8 [−5.1, +4.5] | −0.8 [−5.1, +4.5] | 97.9 |
| llamaindex-markdown | 1006 | 390 | 77.3 | 77.3 | no heading path | +0.1 [−4.3, +4.9] | +0.1 [−4.3, +4.9] | 98.0 |
| mastra-markdown | 998 | 393 | 78.0 | 78.0 | no heading path | −0.6 [−5.0, +4.8] | −0.6 [−5.0, +4.8] | 97.9 |
| chonkie-recursive | 1015 | 387 | 78.2 | 78.2 | no heading path | −0.8 [−5.8, +4.4] | −0.8 [−5.8, +4.4] | 97.9 |
| fixed | 992 | 396 | 76.9 | 76.9 | no heading path | +0.5 [−4.2, +6.3] | +0.5 [−4.2, +6.3] | 99.3 |
| paragraph | 1008 | 389 | 34.8 | 34.8 | no heading path | +42.6 [+20.7, +59.9] **✓** | +42.6 [+20.7, +59.9] **✓** | 40.9 |

### ConditionalQA (58 gov.uk pages, development set): 241 questions, 58 clusters

#### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 247 | 1716 | 59.2 | 58.7 | −0.5 [−4.6, +3.3] |  |  | 99.8 |
| langchain-markdown | 245 | 1728 | 58.5 | 57.8 | −0.7 [−4.9, +3.2] | +0.9 [+0.0, +2.0] | +0.6 [−0.1, +1.6] | 99.7 |
| llamaindex-markdown | 243 | 1719 | 56.9 | 59.2 | +2.3 [−1.1, +5.9] | −0.5 [−3.7, +2.4] | +2.2 [−1.1, +5.8] | 99.7 |
| mastra-markdown | 250 | 1677 | 59.2 | 58.9 | −0.4 [−4.2, +3.6] | −0.2 [−2.2, +1.9] | −0.1 [−1.4, +1.2] | 99.7 |
| chonkie-recursive | 245 | 1739 | 53.4 | 58.3 | +4.9 [+1.2, +8.9] | +0.4 [−2.0, +3.0] | +5.8 [+2.3, +9.7] | 99.6 |
| fixed | 246 | 1733 | 48.0 | 53.2 | +5.1 [+0.7, +9.5] | +5.6 [+2.7, +8.5] **✓** | +11.1 [+7.0, +15.7] **✓** | 99.5 |
| paragraph | 253 | 1670 | 51.9 | 55.8 | +4.0 [−0.4, +8.3] | +2.9 [−0.1, +5.8] | +7.3 [+3.8, +11.2] **✓** | 99.6 |

#### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 499 | 851 | 62.9 | 63.8 | +0.9 [−2.2, +3.9] |  |  | 99.2 |
| langchain-markdown | 501 | 847 | 63.0 | 63.5 | +0.5 [−2.8, +3.6] | +0.3 [−0.6, +1.1] | −0.1 [−1.1, +0.7] | 99.2 |
| llamaindex-markdown | 350 ⚠ | 1197 | 60.1 | 59.8 | −0.3 [−4.6, +3.9] | +4.0 [+0.9, +7.3] | +2.8 [−1.9, +7.4] | 99.8 |
| mastra-markdown | 491 | 859 | 62.0 | 61.4 | −0.6 [−3.4, +2.3] | +2.4 [−0.5, +5.6] | +0.9 [−2.5, +4.6] | 99.0 |
| chonkie-recursive | 503 | 846 | 58.4 | 59.8 | +1.3 [−2.0, +4.7] | +4.1 [−0.5, +8.8] | +4.4 [+0.0, +9.5] | 98.6 |
| fixed | 499 | 853 | 58.2 | 58.8 | +0.6 [−2.4, +3.6] | +5.0 [+0.8, +9.6] | +4.7 [+0.1, +9.6] | 98.3 |
| paragraph | 497 | 854 | 57.6 | 60.7 | +3.1 [−0.8, +7.1] | +3.1 [−0.0, +6.7] | +5.3 [+1.1, +9.8] | 98.7 |

#### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 979 | 435 | 60.0 | 59.4 | −0.6 [−4.1, +2.6] |  |  | 96.4 |
| langchain-markdown | 979 | 434 | 60.0 | 58.6 | −1.5 [−5.2, +1.7] | +0.8 [−0.0, +2.1] | +0.0 [−0.0, +0.0] | 96.3 |
| llamaindex-markdown | 350 ⚠ | 1197 | 60.1 | 59.8 | −0.3 [−4.6, +3.9] | −0.4 [−4.6, +4.2] | −0.1 [−6.5, +7.2] | 99.8 |
| mastra-markdown | 988 | 429 | 60.1 | 60.3 | +0.2 [−3.8, +4.1] | −0.9 [−4.9, +3.6] | −0.0 [−3.7, +4.0] | 94.7 |
| chonkie-recursive | 1004 | 424 | 56.8 | 55.2 | −1.6 [−4.8, +1.2] | +4.2 [−0.4, +8.6] | +3.3 [−2.1, +8.5] | 92.8 |
| fixed | 990 | 430 | 57.8 | 58.6 | +0.8 [−1.9, +3.3] | +0.9 [−3.5, +5.4] | +2.2 [−1.9, +6.6] | 93.0 |
| paragraph | 1003 | 424 | 57.2 | 58.6 | +1.4 [−2.3, +5.2] | +0.8 [−3.8, +5.8] | +2.9 [−1.8, +8.0] | 92.2 |

### doc2dial (105 pages, first user turns of the validation dialogues): 117 questions, 105 clusters

#### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 248 | 2004 | 69.2 | 60.3 | −8.9 [−16.6, −1.0] |  |  | 100.0 |
| langchain-markdown | 244 | 2034 | 63.2 | 56.3 | −6.9 [−15.3, +1.3] | +4.0 [+0.6, +7.8] | +6.0 [+0.0, +11.9] | 100.0 |
| llamaindex-markdown | 243 | 2033 | 71.6 | 63.4 | −8.2 [−13.9, −3.6] | −3.1 [−10.4, +4.2] | −2.4 [−7.3, +2.1] | 100.0 |
| mastra-markdown | 246 | 2011 | 68.4 | 60.4 | −8.0 [−16.2, +0.0] | −0.1 [−5.8, +5.7] | +0.8 [−4.2, +6.1] | 100.0 |
| chonkie-recursive | 247 | 2021 | 57.3 | 52.8 | −4.4 [−14.2, +5.4] | +7.5 [+2.0, +13.6] | +11.9 [+6.1, +17.9] **✓** | 100.0 |
| fixed | 244 | 2048 | 67.6 | 56.7 | −10.9 [−19.5, −2.8] | +3.6 [−2.8, +10.5] | +1.6 [−5.1, +7.9] | 100.0 |
| paragraph | 244 | 2033 | 49.0 | 59.3 | +10.2 [+0.1, +21.7] | +1.0 [−5.3, +7.6] | +20.2 [+11.0, +30.3] **✓** | 100.0 |

#### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 506 | 984 | 70.1 | 62.2 | −7.9 [−16.0, +0.0] |  |  | 100.0 |
| langchain-markdown | 496 | 1004 | 65.7 | 59.3 | −6.4 [−14.4, +1.1] | +2.9 [−3.7, +9.6] | +4.4 [−2.3, +11.0] | 100.0 |
| llamaindex-markdown | 493 | 1005 | 68.2 | 66.3 | −1.9 [−6.1, +2.1] | −4.2 [−11.1, +3.0] | +1.9 [−3.8, +7.5] | 100.0 |
| mastra-markdown | 497 | 999 | 71.6 | 60.5 | −11.1 [−18.4, −4.2] | +1.7 [−5.0, +8.5] | −1.5 [−6.8, +3.6] | 100.0 |
| chonkie-recursive | 512 | 976 | 62.5 | 62.3 | −0.1 [−8.8, +8.1] | −0.2 [−7.8, +6.9] | +7.6 [−1.8, +16.1] | 100.0 |
| fixed | 497 | 1005 | 69.5 | 56.6 | −12.8 [−19.7, −6.5] **✓** | +5.5 [−2.0, +12.8] | +0.6 [−6.5, +7.3] | 100.0 |
| paragraph | 488 | 1019 | 62.0 | 62.0 | −0.0 [−7.8, +7.4] | +0.2 [−7.8, +8.4] | +8.1 [−0.9, +16.4] | 100.0 |

#### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 984 | 507 | 57.1 | 60.6 | +3.5 [−2.7, +9.7] |  |  | 100.0 |
| langchain-markdown | 1015 | 491 | 57.5 | 48.9 | −8.7 [−14.6, −3.1] | +11.8 [+5.1, +18.7] | −0.5 [−6.5, +5.6] | 100.0 |
| llamaindex-markdown | 601 ⚠ | 824 | 65.8 | 65.0 | −0.9 [−4.5, +2.6] | −4.3 [−11.5, +2.8] | −8.7 [−15.5, −2.6] | 100.0 |
| mastra-markdown | 1028 | 484 | 61.9 | 54.5 | −7.4 [−13.0, −2.4] | +6.1 [−0.3, +13.1] | −4.8 [−11.8, +1.9] | 100.0 |
| chonkie-recursive | 1019 | 490 | 61.4 | 54.7 | −6.6 [−13.1, −0.2] | +5.9 [−1.8, +13.7] | −4.3 [−13.2, +4.8] | 100.0 |
| fixed | 999 | 500 | 60.7 | 52.1 | −8.6 [−15.7, −2.1] | +8.5 [+1.5, +15.6] | −3.6 [−12.7, +4.7] | 98.9 |
| paragraph | 999 | 499 | 62.8 | 55.5 | −7.3 [−14.5, −0.2] | +5.2 [−2.0, +12.3] | −5.7 [−14.7, +3.7] | 100.0 |

### Natural Questions (64 Wikipedia pages, development set): 65 questions, 64 clusters

#### Size 250

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 244 | 2032 | 58.5 | 61.2 | +2.7 [−3.0, +8.6] |  |  | 99.9 |
| langchain-markdown | 243 | 2041 | 59.2 | 63.8 | +4.6 [−3.1, +12.9] | −2.6 [−7.4, +1.9] | −0.7 [−6.1, +5.6] | 99.9 |
| llamaindex-markdown | 247 | 2006 | 56.6 | 62.1 | +5.5 [+0.4, +11.7] | −0.9 [−5.6, +3.8] | +1.9 [−4.3, +8.4] | 99.8 |
| mastra-markdown | 244 | 2031 | 59.1 | 64.1 | +5.0 [−2.4, +13.4] | −2.9 [−7.4, +1.3] | −0.6 [−6.1, +5.6] | 99.9 |
| chonkie-recursive | 253 | 1979 | 58.2 | 59.0 | +0.9 [−4.9, +6.7] | +2.2 [−2.6, +8.1] | +0.3 [−5.6, +6.5] | 99.9 |
| fixed | 246 | 2033 | 56.9 | 59.3 | +2.3 [−3.2, +8.4] | +1.9 [−3.3, +7.2] | +1.6 [−5.5, +7.7] | 100.0 |
| paragraph | 275 | 1807 | 66.3 | 73.4 | +7.1 [+1.2, +14.6] | −12.2 [−20.5, −4.0] | −7.8 [−16.4, +1.1] | 100.0 |

#### Size 500

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 504 | 989 | 77.5 | 71.4 | −6.1 [−14.7, +1.7] |  |  | 100.0 |
| langchain-markdown | 508 | 981 | 79.5 | 72.6 | −6.9 [−15.5, +1.2] | −1.2 [−3.6, +0.8] | −2.0 [−5.1, +0.7] | 100.0 |
| llamaindex-markdown | 499 | 995 | 71.1 | 65.4 | −5.7 [−12.8, +0.4] | +6.0 [−0.8, +13.3] | +6.4 [−0.1, +13.6] | 100.0 |
| mastra-markdown | 499 | 996 | 79.5 | 70.2 | −9.3 [−17.2, −2.1] | +1.2 [−1.8, +5.1] | −2.0 [−5.5, +0.8] | 100.0 |
| chonkie-recursive | 492 | 1016 | 74.7 | 69.4 | −5.4 [−13.7, +2.4] | +2.0 [−4.5, +8.8] | +2.8 [−3.1, +8.9] | 100.0 |
| fixed | 497 | 1005 | 69.1 | 65.4 | −3.6 [−10.5, +2.4] | +5.9 [−1.1, +12.9] | +8.4 [+2.1, +15.2] | 100.0 |
| paragraph | 490 | 1016 | 72.9 | 73.1 | +0.2 [−5.0, +6.0] | −1.7 [−10.3, +7.1] | +4.7 [−3.4, +12.7] | 100.0 |

#### Size 1000

| config | mean chars | chunks | R@2k text | R@2k injected | Δ path (injected − text) | Δ chunkdown − config, injected | Δ chunkdown − config, text | oracle R@2k injected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 1012 | 493 | 70.1 | 66.9 | −3.2 [−12.4, +5.8] |  |  | 100.0 |
| langchain-markdown | 1006 | 496 | 68.0 | 67.1 | −1.0 [−10.3, +8.2] | −0.2 [−0.5, +0.0] | +2.0 [−1.3, +6.7] | 100.0 |
| llamaindex-markdown | 859 ⚠ | 578 | 68.4 | 64.6 | −3.7 [−10.5, +2.9] | +2.3 [−7.1, +12.2] | +1.7 [−7.5, +11.2] | 97.0 |
| mastra-markdown | 1018 | 489 | 62.3 | 61.9 | −0.3 [−8.1, +7.8] | +5.0 [−0.8, +11.4] | +7.8 [+0.0, +16.5] | 100.0 |
| chonkie-recursive | 1002 | 499 | 65.6 | 65.0 | −0.5 [−8.1, +7.0] | +1.9 [−4.5, +8.5] | +4.5 [−4.9, +13.6] | 100.0 |
| fixed | 998 | 501 | 63.9 | 59.7 | −4.2 [−10.2, +0.8] | +7.2 [−2.3, +16.7] | +6.1 [−3.7, +15.7] | 98.7 |
| paragraph | 974 | 512 | 69.7 | 64.6 | −5.1 [−11.9, +1.1] | +2.3 [−6.1, +10.8] | +0.3 [−7.9, +8.8] | 100.0 |

## Secondary configurations (bge-small-en-v1.5 (fp32), injected arm)

These comparisons are exploratory: they are not in the Holm family, so their intervals are not corrected for multiple comparisons.

#### chroma

| config | mean chars @250 | R@2k @250 | Δ chunkdown − config @250 | mean chars @500 | R@2k @500 | Δ chunkdown − config @500 | mean chars @1000 | R@2k @1000 | Δ chunkdown − config @1000 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 246 | 79.2 |  | 491 | 77.9 |  | 1021 | 63.6 |  |
| chunkdown-overflow | 245 | 79.6 | −0.4 [−1.3, +0.0] | 496 | 77.4 | +0.5 [−0.0, +1.2] | 980 | 70.0 | −6.4 [−12.9, −0.7] |
| langchain-markdown | 243 | 80.7 | −1.6 [−4.8, +1.6] | 492 | 78.5 | −0.6 [−4.9, +3.8] | 998 | 69.9 | −6.3 [−14.0, +0.8] |
| langchain-markdown-overlap | 245 | 65.5 | +13.7 [+4.6, +29.5] | 500 | 68.7 | +9.3 [+1.6, +21.6] | 1018 | 61.9 | +1.7 [−7.9, +13.6] |
| langchain-recursive | 243 | 80.7 | −1.6 [−4.8, +1.6] | 492 | 78.5 | −0.6 [−4.9, +3.8] | 998 | 69.9 | −6.3 [−14.0, +0.8] |
| llamaindex-markdown | 256 | 79.5 | −0.3 [−4.1, +3.3] | 506 | 82.9 | −5.0 [−9.7, +0.3] | 1006 | 70.1 | −6.5 [−14.5, +0.5] |
| llamaindex-markdown-overlap | 257 | 72.8 | +6.4 [−0.7, +17.9] | 514 | 79.5 | −1.5 [−5.7, +3.0] | 1004 | 53.1 | +10.5 [−1.5, +25.0] |
| llamaindex-sentence | 256 | 79.5 | −0.3 [−4.1, +3.3] | 506 | 82.9 | −5.0 [−9.7, +0.3] | 1006 | 70.1 | −6.5 [−14.5, +0.5] |
| mastra-markdown | 243 | 80.9 | −1.8 [−4.9, +1.3] | 493 | 78.3 | −0.3 [−4.7, +4.1] | 998 | 69.4 | −5.8 [−13.5, +1.4] |
| mastra-markdown-overlap | 245 | 65.5 | +13.7 [+5.1, +28.8] | 499 | 68.4 | +9.6 [+1.9, +21.8] | 1018 | 63.4 | +0.2 [−8.8, +12.2] |
| chonkie-recursive | 249 | 81.7 | −2.6 [−5.5, +0.2] | 499 | 79.6 | −1.7 [−6.1, +2.9] | 1015 | 71.5 | −7.9 [−15.1, −0.8] |
| fixed | 250 | 71.5 | +7.7 [+4.1, +11.9] **✓** | 499 | 74.0 | +3.9 [−1.0, +9.0] | 992 | 65.3 | −1.7 [−11.5, +6.4] |
| fixed-overlap | 250 | 75.5 | +3.7 [+0.1, +7.2] | 499 | 76.7 | +1.3 [−2.8, +5.7] | 995 | 67.8 | −4.2 [−13.0, +3.3] |
| paragraph | 573 ⚠ | 33.9 | +45.3 [+28.1, +58.9] **✓** | 575 ⚠ | 33.9 | +44.0 [+24.1, +59.4] **✓** | 1008 | 35.5 | +28.1 [+0.7, +49.4] |

#### conditionalqa

| config | mean chars @250 | R@2k @250 | Δ chunkdown − config @250 | mean chars @500 | R@2k @500 | Δ chunkdown − config @500 | mean chars @1000 | R@2k @1000 | Δ chunkdown − config @1000 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 247 | 77.1 |  | 499 | 76.4 |  | 979 | 74.8 |  |
| chunkdown-overflow | 244 | 77.2 | −0.1 [−0.7, +0.3] | 508 | 76.7 | −0.3 [−0.8, +0.0] | 988 | 75.6 | −0.8 [−2.0, +0.0] |
| langchain-markdown | 245 | 75.2 | +2.0 [+0.5, +3.4] | 501 | 76.2 | +0.2 [−0.9, +1.3] | 979 | 75.3 | −0.5 [−2.8, +1.5] |
| langchain-markdown-overlap | 245 | 74.8 | +2.3 [+0.5, +4.4] | 496 | 76.3 | +0.1 [−0.9, +1.1] | 981 | 74.9 | −0.1 [−2.5, +2.1] |
| langchain-recursive | 250 | 73.8 | +3.3 [+0.5, +6.4] | 509 | 74.9 | +1.5 [−2.0, +4.8] | 1010 | 69.7 | +5.1 [−0.6, +10.4] |
| llamaindex-markdown | 243 | 74.9 | +2.3 [−0.2, +4.8] | 350 ⚠ | 76.0 | +0.4 [−2.7, +3.7] | 350 ⚠ | 76.0 | −1.2 [−6.8, +4.4] |
| llamaindex-markdown-overlap | 243 | 74.7 | +2.4 [−0.2, +5.3] | 350 ⚠ | 76.0 | +0.4 [−2.7, +3.7] | 350 ⚠ | 76.0 | −1.2 [−6.8, +4.4] |
| llamaindex-sentence | 251 | 71.4 | +5.7 [+3.0, +8.2] | 505 | 72.1 | +4.3 [+1.0, +7.8] | 1000 | 66.6 | +8.2 [+2.9, +13.5] |
| mastra-markdown | 250 | 77.7 | −0.6 [−3.4, +2.1] | 491 | 74.8 | +1.6 [−1.2, +4.5] | 988 | 72.9 | +1.9 [−2.3, +6.3] |
| mastra-markdown-overlap | 249 | 77.3 | −0.2 [−3.2, +2.9] | 488 | 75.8 | +0.6 [−2.4, +3.7] | 983 | 72.6 | +2.2 [−2.7, +7.5] |
| chonkie-recursive | 245 | 73.2 | +3.9 [+0.9, +7.2] | 503 | 72.9 | +3.6 [−0.5, +8.2] | 1004 | 69.8 | +5.0 [−1.9, +11.0] |
| fixed | 246 | 70.4 | +6.7 [+2.4, +11.4] | 499 | 72.7 | +3.8 [−0.4, +8.1] | 990 | 66.2 | +8.6 [+2.7, +13.8] |
| fixed-overlap | 247 | 72.2 | +4.9 [+2.4, +7.3] | 488 | 73.0 | +3.5 [+0.2, +6.9] | 1005 | 70.1 | +4.7 [−0.4, +10.0] |
| paragraph | 253 | 72.2 | +4.9 [+1.1, +8.9] | 497 | 75.3 | +1.1 [−2.5, +5.0] | 1003 | 71.3 | +3.5 [−1.6, +8.4] |

#### doc2dial

| config | mean chars @250 | R@2k @250 | Δ chunkdown − config @250 | mean chars @500 | R@2k @500 | Δ chunkdown − config @500 | mean chars @1000 | R@2k @1000 | Δ chunkdown − config @1000 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 248 | 68.8 |  | 506 | 67.3 |  | 984 | 73.1 |  |
| chunkdown-overflow | 255 | 69.0 | −0.1 [−2.7, +2.5] | 504 | 67.3 | +0.0 [+0.0, +0.0] | 988 | 73.5 | −0.4 [−3.4, +2.7] |
| langchain-markdown | 244 | 67.7 | +1.1 [−3.3, +5.2] | 496 | 67.1 | +0.2 [−5.4, +5.7] | 1015 | 63.1 | +10.0 [+2.5, +17.7] |
| langchain-markdown-overlap | 250 | 67.4 | +1.5 [−3.2, +6.3] | 493 | 68.8 | −1.5 [−7.6, +4.2] | 1015 | 68.3 | +4.8 [−1.4, +11.5] |
| langchain-recursive | 252 | 69.0 | −0.2 [−5.7, +4.8] | 514 | 67.1 | +0.2 [−6.1, +6.3] | 1015 | 65.4 | +7.7 [+0.2, +15.4] |
| llamaindex-markdown | 243 | 74.2 | −5.4 [−12.9, +1.2] | 493 | 76.1 | −8.7 [−14.9, −2.9] | 601 ⚠ | 76.1 | −3.0 [−9.2, +3.3] |
| llamaindex-markdown-overlap | 243 | 74.3 | −5.5 [−13.0, +1.1] | 492 | 76.1 | −8.7 [−14.9, −2.9] | 601 ⚠ | 76.1 | −3.0 [−9.2, +3.3] |
| llamaindex-sentence | 256 | 68.5 | +0.3 [−5.0, +5.2] | 507 | 65.8 | +1.6 [−4.7, +7.9] | 1008 | 62.8 | +10.3 [+2.7, +18.2] |
| mastra-markdown | 246 | 72.3 | −3.5 [−8.5, +1.1] | 497 | 70.1 | −2.7 [−8.3, +2.4] | 1028 | 72.7 | +0.5 [−6.3, +6.6] |
| mastra-markdown-overlap | 244 | 70.3 | −1.5 [−6.7, +3.4] | 494 | 70.8 | −3.5 [−8.7, +1.4] | 1015 | 70.8 | +2.3 [−5.2, +9.5] |
| chonkie-recursive | 247 | 67.4 | +1.5 [−3.3, +6.0] | 512 | 66.4 | +1.0 [−5.0, +6.9] | 1019 | 65.4 | +7.7 [+0.2, +15.6] |
| fixed | 244 | 67.3 | +1.5 [−3.4, +6.3] | 497 | 61.7 | +5.7 [−0.8, +12.3] | 999 | 62.6 | +10.5 [+2.8, +18.6] |
| fixed-overlap | 245 | 65.4 | +3.5 [−2.3, +9.5] | 499 | 64.0 | +3.3 [−2.3, +9.1] | 998 | 59.0 | +14.1 [+5.4, +22.6] |
| paragraph | 244 | 69.3 | −0.5 [−7.5, +6.0] | 488 | 65.8 | +1.5 [−4.6, +7.6] | 999 | 59.6 | +13.5 [+4.9, +21.7] |

#### nq

| config | mean chars @250 | R@2k @250 | Δ chunkdown − config @250 | mean chars @500 | R@2k @500 | Δ chunkdown − config @500 | mean chars @1000 | R@2k @1000 | Δ chunkdown − config @1000 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 244 | 77.9 |  | 504 | 87.5 |  | 1012 | 90.6 |  |
| chunkdown-overflow | 247 | 78.2 | −0.3 [−2.1, +1.1] | 494 | 86.6 | +0.9 [+0.0, +2.6] | 1012 | 90.6 | +0.0 [+0.0, +0.0] |
| langchain-markdown | 243 | 78.5 | −0.6 [−6.2, +4.7] | 508 | 86.6 | +0.9 [−1.7, +4.4] | 1006 | 89.1 | +1.5 [+0.0, +4.7] |
| langchain-markdown-overlap | 247 | 79.4 | −1.5 [−6.3, +3.0] | 495 | 86.5 | +1.0 [−3.8, +5.8] | 991 | 88.5 | +2.2 [+0.0, +4.9] |
| langchain-recursive | 249 | 77.9 | −0.1 [−4.0, +3.7] | 490 | 85.8 | +1.7 [−4.4, +7.7] | 1012 | 82.6 | +8.0 [+1.0, +15.0] |
| llamaindex-markdown | 247 | 75.7 | +2.2 [−1.7, +6.4] | 499 | 90.2 | −2.7 [−7.2, +0.9] | 859 ⚠ | 85.1 | +5.6 [−0.1, +12.0] |
| llamaindex-markdown-overlap | 247 | 74.7 | +3.2 [−0.7, +7.2] | 487 | 88.3 | −0.8 [−5.6, +3.1] | 862 ⚠ | 85.1 | +5.6 [−0.1, +12.0] |
| llamaindex-sentence | 248 | 72.3 | +5.6 [+0.5, +10.9] | 515 | 80.6 | +6.9 [+1.6, +12.8] | 1002 | 79.2 | +11.5 [+2.8, +20.6] |
| mastra-markdown | 244 | 78.2 | −0.3 [−5.7, +5.0] | 499 | 89.0 | −1.5 [−4.6, +1.5] | 1018 | 87.7 | +3.0 [−0.6, +7.8] |
| mastra-markdown-overlap | 247 | 79.7 | −1.8 [−6.2, +2.5] | 503 | 90.1 | −2.6 [−6.5, +0.7] | 1004 | 86.9 | +3.8 [−0.3, +9.0] |
| chonkie-recursive | 253 | 74.9 | +3.0 [−0.7, +6.6] | 492 | 84.2 | +3.3 [−1.1, +8.5] | 1002 | 84.1 | +6.5 [−0.7, +13.6] |
| fixed | 246 | 74.7 | +3.2 [−2.6, +8.8] | 497 | 86.8 | +0.7 [−6.0, +7.3] | 998 | 83.0 | +7.6 [+0.0, +16.0] |
| fixed-overlap | 247 | 72.0 | +5.9 [+0.8, +11.2] | 488 | 87.1 | +0.4 [−4.8, +5.4] | 994 | 80.4 | +10.3 [+1.2, +19.5] |
| paragraph | 275 | 84.6 | −6.7 [−14.9, +0.9] | 490 | 84.8 | +2.7 [−2.1, +7.5] | 974 | 81.6 | +9.0 [+2.5, +16.3] |

## Heading paths that the libraries report (bge-small-en-v1.5 (fp32))

| dataset, config, size | R@2k injected | R@2k native | Δ native − injected |
| --- | ---: | ---: | ---: |
| conditionalqa chunkdown @250 | 77.1 | 78.9 | +1.8 [−0.1, +3.9] |
| conditionalqa chunkdown @500 | 76.4 | 77.8 | +1.4 [−1.0, +4.0] |
| conditionalqa chunkdown @1000 | 74.8 | 75.7 | +0.9 [−1.7, +3.6] |
| conditionalqa llamaindex-markdown @250 | 74.9 | 76.8 | +1.9 [+0.5, +3.5] |
| conditionalqa llamaindex-markdown @500 | 76.0 | 77.3 | +1.3 [−0.5, +3.3] |
| conditionalqa llamaindex-markdown @1000 | 76.0 | 77.3 | +1.3 [−0.5, +3.3] |
| doc2dial chunkdown @250 | 68.8 | 69.8 | +1.0 [−3.3, +5.3] |
| doc2dial chunkdown @500 | 67.3 | 71.0 | +3.7 [−0.8, +8.4] |
| doc2dial chunkdown @1000 | 73.1 | 74.0 | +0.9 [−3.0, +5.1] |
| doc2dial llamaindex-markdown @250 | 74.2 | 67.5 | −6.8 [−11.5, −2.6] |
| doc2dial llamaindex-markdown @500 | 76.1 | 72.5 | −3.6 [−8.5, +1.4] |
| doc2dial llamaindex-markdown @1000 | 76.1 | 72.5 | −3.6 [−7.7, +0.5] |
| nq chunkdown @250 | 77.9 | 78.6 | +0.7 [−0.2, +2.3] |
| nq chunkdown @500 | 87.5 | 87.6 | +0.1 [+0.0, +0.2] |
| nq chunkdown @1000 | 90.6 | 89.9 | −0.7 [−2.5, +0.2] |
| nq llamaindex-markdown @250 | 75.7 | 72.6 | −3.1 [−6.2, −0.6] |
| nq llamaindex-markdown @500 | 90.2 | 87.8 | −2.4 [−6.3, +0.2] |
| nq llamaindex-markdown @1000 | 85.1 | 83.8 | −1.3 [−7.3, +3.5] |

## Chroma's metrics (bge-small-en-v1.5 (fp32), injected arm)

#### chroma

| config | R@5 @250 | IoU@5 @250 | R@4k @250 | R@5 @500 | IoU@5 @500 | R@4k @500 | R@5 @1000 | IoU@5 @1000 | R@4k @1000 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 73.6 | 12.7 | 88.0 | 82.9 | 8.1 | 87.9 | 82.5 | 4.4 | 77.1 |
| langchain-markdown | 76.3 | 13.4 | 88.0 | 82.6 | 7.8 | 88.4 | 90.1 | 4.4 | 84.2 |
| llamaindex-markdown | 71.8 | 12.5 | 87.3 | 85.6 | 8.5 | 90.0 | 88.4 | 4.7 | 84.8 |
| mastra-markdown | 76.7 | 13.5 | 88.0 | 82.3 | 7.8 | 88.4 | 90.5 | 4.4 | 84.9 |
| chonkie-recursive | 77.3 | 13.2 | 88.5 | 85.4 | 8.3 | 90.5 | 88.5 | 4.3 | 83.0 |
| fixed | 64.4 | 11.6 | 81.3 | 76.5 | 7.9 | 84.0 | 86.0 | 4.7 | 80.7 |
| paragraph | 61.5 | 4.9 | 42.6 | 61.5 | 4.9 | 42.6 | 64.4 | 3.6 | 44.0 |

#### conditionalqa

| config | R@5 @250 | IoU@5 @250 | R@4k @250 | R@5 @500 | IoU@5 @500 | R@4k @500 | R@5 @1000 | IoU@5 @1000 | R@4k @1000 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 74.7 | 12.2 | 87.3 | 86.2 | 8.4 | 91.1 | 93.3 | 5.6 | 87.8 |
| langchain-markdown | 71.8 | 11.8 | 86.7 | 86.7 | 8.3 | 90.9 | 93.6 | 5.6 | 88.4 |
| llamaindex-markdown | 72.2 | 11.7 | 85.9 | 80.8 | 10.1 | 89.0 | 80.8 | 10.1 | 89.0 |
| mastra-markdown | 74.6 | 11.8 | 86.4 | 83.6 | 8.5 | 88.7 | 92.6 | 5.7 | 87.8 |
| chonkie-recursive | 70.7 | 11.9 | 86.6 | 81.9 | 8.6 | 87.0 | 91.6 | 5.6 | 85.9 |
| fixed | 65.9 | 11.0 | 85.1 | 81.7 | 8.5 | 87.8 | 91.9 | 5.7 | 85.7 |
| paragraph | 69.6 | 11.4 | 84.9 | 83.9 | 8.9 | 88.8 | 93.4 | 5.6 | 87.4 |

#### doc2dial

| config | R@5 @250 | IoU@5 @250 | R@4k @250 | R@5 @500 | IoU@5 @500 | R@4k @500 | R@5 @1000 | IoU@5 @1000 | R@4k @1000 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 58.7 | 6.3 | 77.5 | 74.4 | 4.0 | 78.6 | 82.9 | 2.4 | 81.2 |
| langchain-markdown | 57.9 | 6.4 | 76.1 | 70.9 | 4.0 | 77.8 | 82.1 | 2.1 | 77.8 |
| llamaindex-markdown | 69.6 | 7.6 | 78.6 | 79.5 | 5.4 | 82.1 | 80.3 | 4.8 | 80.4 |
| mastra-markdown | 61.4 | 6.9 | 76.6 | 73.5 | 4.0 | 79.9 | 83.8 | 2.2 | 82.2 |
| chonkie-recursive | 57.6 | 5.8 | 76.1 | 70.1 | 3.7 | 73.8 | 82.9 | 2.2 | 77.8 |
| fixed | 61.9 | 6.0 | 77.5 | 67.5 | 3.5 | 74.5 | 80.5 | 2.2 | 78.2 |
| paragraph | 65.0 | 7.5 | 82.4 | 72.7 | 3.8 | 76.4 | 83.8 | 2.3 | 79.7 |

#### nq

| config | R@5 @250 | IoU@5 @250 | R@4k @250 | R@5 @500 | IoU@5 @500 | R@4k @500 | R@5 @1000 | IoU@5 @1000 | R@4k @1000 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chunkdown | 69.4 | 20.4 | 87.6 | 89.9 | 16.5 | 95.3 | 96.9 | 9.5 | 94.9 |
| langchain-markdown | 73.9 | 23.3 | 90.1 | 93.4 | 17.2 | 95.0 | 96.9 | 9.5 | 93.8 |
| llamaindex-markdown | 69.5 | 20.5 | 85.9 | 88.8 | 17.0 | 92.2 | 96.9 | 12.5 | 92.4 |
| mastra-markdown | 71.8 | 22.4 | 90.2 | 91.3 | 17.0 | 94.7 | 96.9 | 9.3 | 92.3 |
| chonkie-recursive | 69.4 | 19.2 | 86.7 | 86.1 | 15.1 | 91.8 | 96.9 | 9.2 | 93.5 |
| fixed | 68.8 | 21.9 | 85.1 | 89.6 | 16.5 | 91.5 | 95.7 | 9.3 | 92.2 |
| paragraph | 86.2 | 26.1 | 94.5 | 86.2 | 16.9 | 92.9 | 95.4 | 9.3 | 92.9 |

## Chunk sizes

The parameter is the size setting that the calibration chose for the configuration. "path chars" is the mean length of the injected heading path and its separator at size 500. "truncated" counts injected passages that are longer than the 512 tokens that the models read, over all sizes.

#### chroma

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

#### conditionalqa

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

#### doc2dial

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

#### nq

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
