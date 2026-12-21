import { describe, expect, it } from 'vitest';

import {
  ANALYZE_STEP_KEYS,
  citationLabel,
  citationUrl,
  computeAnalyzeSteps,
  coverageLine,
  evidenceVersionLine,
  toDatasetCaseBody,
} from '../analyzeMonitoring.helpers';

// Coverage as a local POST analyze_monitoring answered it for H-Broken (project 4, 2026-12-08)
const COVERAGE = {
  runs: 3,
  run_ids: [83, 78, 74],
  weak_turns_total: 12,
  weak_turns_shown: 6,
  hidden_private_cases: 0,
  discarded_findings: 0,
  discarded_agent_fixes: 0,
  discarded_dataset_cases: 0,
  discarded_advisory: 0,
};

describe('analyzeMonitoring.helpers', () => {
  it('always shows the findings step and the others only with items', () => {
    expect(computeAnalyzeSteps({}).map(step => step.key)).toEqual([ANALYZE_STEP_KEYS.findings]);
    expect(
      computeAnalyzeSteps({ agent_fixes: [{}], dataset_cases: [{}], advisory: [{}] }).map(step => step.key),
    ).toEqual(['findings', 'instructions', 'dataset_cases', 'advisory']);
    expect(computeAnalyzeSteps({ advisory: [{}] }).map(step => step.key)).toEqual(['findings', 'advisory']);
  });

  it('names a cited turn and links to its run', () => {
    const ref = { run_id: 62, case_id: 1, conversation_id: 3 };
    expect(citationLabel(ref)).toBe('Run 62 · case 1');
    expect(citationUrl(5, ref)).toBe('/agents/all/5/evaluate/history?run=62&viewMode=owner');
  });

  it('sends a proposed case without an empty expected output', () => {
    expect(toDatasetCaseBody({ input: 'q', expected_output: null, rationale: 'r' })).toEqual({ input: 'q' });
    expect(toDatasetCaseBody({ input: 'q', expected_output: 'a' })).toEqual({
      input: 'q',
      expected_output: 'a',
    });
  });

  it('says what the evidence was, and what was left out or dropped', () => {
    expect(coverageLine(COVERAGE)).toBe(
      'Based on 3 recent results and the 6 lowest of 12 low-scoring turns.',
    );
    expect(coverageLine({ ...COVERAGE, weak_turns_shown: 12 })).toBe(
      'Based on 3 recent results and 12 low-scoring turns.',
    );
    expect(coverageLine({ runs: 1, weak_turns_total: 0 })).toBe(
      'Based on 1 recent result and no low-scoring turn.',
    );
    expect(coverageLine({ ...COVERAGE, hidden_private_cases: 2, discarded_findings: 1 })).toBe(
      'Based on 3 recent results and the 6 lowest of 12 low-scoring turns. 2 private-chat case(s) you ' +
        'cannot open were left out. 1 suggestion(s) without valid evidence were dropped.',
    );
    expect(coverageLine(undefined)).toBe('');
  });

  it('names the version whose results were read', () => {
    expect(evidenceVersionLine({ evidence_version_name: 'base' })).toBe(
      'Based on results of version "base".',
    );
    expect(evidenceVersionLine({})).toBe('');
  });
});
