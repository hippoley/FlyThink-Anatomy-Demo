# Probity physical-completion/v1 consumer result appraisal

Requested by [agent-evidence-vectors #80](https://github.com/probityai/agent-evidence-vectors/issues/80#issuecomment-7969600166).

* Corpus: v0.41.0, commit `8089b1e6b0206152ed2cacd9cc17bb10807a588d`.
* Recomputed corpus digest: `09939a5bf7c2752538c0452769c2135972dc3ab658e018f2b4fb1f2bc82876c2`.
* Local run: 48/48 case decision, reason and exit-status agreement; 17 conformant,
  17 nonconformant and 14 ambiguous. Every record SHA-256 was checked against the
  release manifest. The report is an observed local replay, not an Action report.
* The adapter reads the published presentation/result contract, not the
  manifest, case IDs or expected verdicts. The manifest is used by the replay
  harness only for comparison and digest verification. This is an
  implementation authored with the corpus rules and cases visible, not a
  blind independent holdout or a production-verifier certification.
* The 14 ambiguous cases preserve the corpus's proposed artifact rules as
  proposals, not normative nonconformance under NOA -01.

Run a single case:

```sh
node scripts/verify_probity_physical_completion.cjs record.json --json
```

Use the pinned upstream Action in the workflow for the external harness run.
The adapter does not authenticate a witness or controller, observe physical
state, or translate a native FlyThink proof into the NOA wire format. Native
FlyThink appraisal remains unchanged. A conformant result here means only
that the supplied synthetic reported result follows the declared presentation
and the corpus contract. All counts must be read with that claim ceiling.

See `v0.41.0-local-replay.json` for the raw per-case decisions and hashes.
