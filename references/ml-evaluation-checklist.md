# ML and LLM Evaluation Checklist

For any change to a model, prompt, retrieval step, dataset or judge. Copy the items that apply into the spec's success criteria; skip the rest.

## Always

- [ ] A trivial or current-production baseline is measured first, on the same data
- [ ] The metric matches the decision someone will make from it
- [ ] Results are reported per slice (language, speaker group, document type), not only as one average
- [ ] Uncertainty is shown: confidence interval, or the spread over repeated runs or seeds
- [ ] Someone read a sample of real failures, not only the score
- [ ] Cost and latency are measured alongside quality

## Data

- [ ] No leakage: no duplicate, speaker, user or source document shared across splits
- [ ] A sample of labels was checked by hand; agreement is reported if there are several annotators
- [ ] Three sets with separate jobs:
  - **Dev:** used freely while choosing between options
  - **Regression:** fixed, run on every release, never tuned against
  - **Holdout:** used rarely, to confirm a final claim

## LLM steps

- [ ] Model version, prompt version and sampling settings are pinned and recorded with each result
- [ ] Each LLM judge is checked against human labels before its scores are trusted
- [ ] The judge can't see which system produced an output; order is randomized in pairwise comparisons
- [ ] Structured outputs are validated, and there is a defined path for invalid, empty or refused responses
- [ ] Fast tests use recorded responses; live calls run in a separate evaluation, not in the unit tests

## Agents and production writes

- [ ] Tool calls are tested for wrong arguments, timeouts and repeated calls
- [ ] Writes to production need approval, are logged, and can be undone
- [ ] Text from users, documents and tools is treated as data, not as instructions

## Speech and on-device models

- [ ] Preprocessing is identical in training, evaluation and serving
- [ ] Latency and memory are measured on the target hardware
- [ ] The exported or quantized model is evaluated, not only the original checkpoint

## Sensitive data

- [ ] No raw personal data (names, transcripts, audio, support chats) in prompts to unapproved services, logs, `tasks/` files, tickets or PRs; use IDs and totals
- [ ] Failure examples are redacted before they are shared
- [ ] Where data may be sent, and how long it is kept, is written in the spec's boundaries

## Release

- [ ] The regression suite passes, with limits set before the run
- [ ] There is a rollback path to the previous model or prompt
- [ ] A quality signal is monitored after release, not only errors and latency
