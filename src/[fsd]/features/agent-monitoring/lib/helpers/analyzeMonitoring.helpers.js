import { runUrl } from './agentMonitoring.helpers';

export const ANALYZE_STEP_KEYS = {
  findings: 'findings',
  instructions: 'instructions',
  datasetCases: 'dataset_cases',
  advisory: 'advisory',
};

// The findings step always shows (it carries the diagnosis); the others only with items
export const computeAnalyzeSteps = proposal => {
  const steps = [{ key: ANALYZE_STEP_KEYS.findings, label: 'Findings' }];
  if (proposal?.agent_fixes?.length)
    steps.push({ key: ANALYZE_STEP_KEYS.instructions, label: 'Instructions' });
  if (proposal?.dataset_cases?.length)
    steps.push({ key: ANALYZE_STEP_KEYS.datasetCases, label: 'Dataset cases' });
  if (proposal?.advisory?.length) steps.push({ key: ANALYZE_STEP_KEYS.advisory, label: 'Advice' });
  return steps;
};

// "Run 62 · case 1": the turn a finding cites. The link opens the run, whose case list shows the
// case by that number (the run page does not select a case from the URL).
export const citationLabel = ref => `Run ${ref.run_id} · case ${ref.case_id}`;

export const citationUrl = (applicationId, ref) => runUrl(applicationId, ref.run_id);

export const ADVISORY_KIND_LABELS = {
  toolkit: 'Toolkit',
  guardrail: 'Guardrail',
  hitl: 'Approval step',
  other: 'Other',
};

export const IMPACT_LABELS = { high: 'High impact', medium: 'Medium impact', low: 'Low impact' };

// Body for POST eval_dataset_cases: the proposed case's input and, when it has one, expected output
export const toDatasetCaseBody = proposal => ({
  input: proposal.input,
  ...(proposal.expected_output ? { expected_output: proposal.expected_output } : {}),
});

// What the coverage says about the evidence, as one line for the findings step
export const coverageLine = coverage => {
  if (!coverage) return '';
  const runs = `${coverage.runs ?? 0} recent ${coverage.runs === 1 ? 'result' : 'results'}`;
  const shown = coverage.weak_turns_shown ?? 0;
  const total = coverage.weak_turns_total ?? 0;
  let turns = 'no low-scoring turn';
  if (total)
    turns =
      shown < total ? `the ${shown} lowest of ${total} low-scoring turns` : `${total} low-scoring turns`;
  const hidden = coverage.hidden_private_cases
    ? ` ${coverage.hidden_private_cases} private-chat case(s) you cannot open were left out.`
    : '';
  const discarded =
    (coverage.discarded_findings ?? 0) +
    (coverage.discarded_agent_fixes ?? 0) +
    (coverage.discarded_dataset_cases ?? 0) +
    (coverage.discarded_advisory ?? 0);
  const dropped = discarded ? ` ${discarded} suggestion(s) without valid evidence were dropped.` : '';
  return `Based on ${runs} and ${turns}.${hidden}${dropped}`;
};

// The version whose results the analysis read (the one its fixes target)
export const evidenceVersionLine = proposal =>
  proposal?.evidence_version_name ? `Based on results of version "${proposal.evidence_version_name}".` : '';
