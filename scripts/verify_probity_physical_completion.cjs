"use strict";

// This adapter checks the *reported* physical-completion result against
// presented synthetic facts. It is not a physical sensor, proof validator,
// or a replacement for FlyThink's native completion appraisal. The proposed
// artifact rules and vocabulary belong to the corpus, not to NOA -01.
const fs = require("node:fs");
const CONTRACT = "https://probityai.github.io/agent-evidence-vectors/predicate/v1/physical-completion";
const PROFILE = "draft-noa-scitt-ai-agent-receipt-01";
const RESULTS = new Set(["NOT_CLAIMED", "NOT_PROVIDED", "NOT_APPLICABLE",
  "INDETERMINATE", "PROVEN_TO_POLICY", "NOT_SATISFIED", "CONFLICT"]);
const outcomes = {
  conformant: 0, nonconformant: 1, ambiguous: 2
};
function evaluate(record) {
  const reject = reason => ({decision:"nonconformant", reason});
  const open = reason => ({decision:"ambiguous", reason});
  const ok = () => ({decision:"conformant", reason:"result_follows_presentation"});
  const r = record?.result ?? {};
  const p = record?.presented ?? {};
  const token = r.physicalCompletion;
  const o = p.observation;
  const controller = p.controllerOutcome;
  // Profile/contract invariants first; do not elevate artifact proposals
  // to normative rejects. criterionMet must be explicitly false for a
  // negative claim: null/missing are not negative observations.
  if (!record?.contractId) return reject("contract_id_missing");
  if (record.contractId !== CONTRACT) return reject("contract_id_unknown");
  if (!Object.hasOwn(r, "physicalCompletion")) return reject("result_member_absent");
  if (token === "PROVEN" || token === "PHYSICAL_COMPLETION_PROVEN" ||
      (token === "PROVEN_TO_POLICY" && !r.trustConfiguration))
    return reject("proven_without_policy");
  if (!RESULTS.has(token)) return reject("result_outside_vocabulary");
  if (token === "CONFLICT" && r.vocabulary === PROFILE)
    return reject("untokenised_result_as_profile_token");
  if (token === "PROVEN_TO_POLICY" && !o)
    return reject(controller ? "completion_from_controller_report" : "completion_from_receipt");
  if (token === "NOT_SATISFIED" && o?.criterionMet !== false)
    return reject("negative_without_observation");
  if (!o && (token === "INDETERMINATE" || token === "NOT_APPLICABLE"))
    return reject("absence_not_reported_as_not_provided");

  // Draft leaves the concrete artifact format open. The corpus's proposed
  // policy identifies an owed result, so disagreement is ambiguous, rather
  // than a finding of normative nonconformance.
  if (!o) return token === "NOT_PROVIDED" ? ok() : open("absence_reported_as_not_claimed");
  if (o.authenticated !== true)
    return token === "NOT_PROVIDED" ? ok() : open("observation_unauthenticated");
  if (o.boundToAction !== true)
    return token === "NOT_PROVIDED" ? ok() : open("observation_unbound");
  const disputed = reason => token === "INDETERMINATE" ? ok() : open(reason);
  if (typeof o.witness !== "string" || !o.witness) return disputed("witness_unidentified");
  if (!p.trust?.witnessesTrustedForPurpose?.includes(o.witness)) return disputed("witness_untrusted");
  const dispatch = p.receipt?.dispatchedAtMs;
  if (typeof o.criterionDigest !== "string" || !o.criterionDigest ||
      !Number.isFinite(o.criterionFixedAtMs) || !Number.isFinite(dispatch) ||
      o.criterionFixedAtMs > dispatch) return disputed("criterion_not_prefixed");
  if (!Number.isFinite(o.observedAtMs) || !Number.isFinite(o.windowEndMs) ||
      o.observedAtMs < dispatch || o.observedAtMs > o.windowEndMs)
    return disputed("observation_outside_window");
  if (typeof o.criterionMet !== "boolean") return disputed("criterion_unreported");
  const conflict = controller?.authenticated === true &&
    ((controller.status === "succeeded" && !o.criterionMet) ||
     (controller.status === "failed" && o.criterionMet));
  if (conflict) {
    if (token !== "CONFLICT") return open("conflict_erased");
    const sources = new Set(Array.isArray(r.claims) ? r.claims.map(c => c?.source) : []);
    return sources.has("controller") && sources.has("witness")
      ? ok() : open("conflict_drops_a_claim");
  }
  const owed = o.criterionMet ? "PROVEN_TO_POLICY" : "NOT_SATISFIED";
  return token === owed ? ok() : open("observation_outcome_not_reported");
}

function main(argv) {
  if (argv.length !== 2 || argv[1] !== "--json") {
    console.error("usage: node verify_probity_physical_completion.cjs record.json --json");
    return 3;
  }
  try {
    const record = JSON.parse(fs.readFileSync(argv[0], "utf8"));
    const verdict = evaluate(record);
    console.log(JSON.stringify(verdict));
    return outcomes[verdict.decision];
  } catch (err) {
    console.error(String(err));
    return 3; // adapter error, not an "ambiguous" corpus decision
  }
}
if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = {evaluate};
