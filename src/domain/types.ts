export type artifact_type =
  | 'operational_capability'
  | 'system_capability'
  | 'logical_component'
  | 'physical_component'
  | 'functional_chain';

export type handshake_status = 'draft' | 'agreed' | 'modified';

export type component_role_type = 'interface' | 'controller' | 'storage' | 'deployment';

export type refinement_stage_type = 'logical_draft' | 'physical_refined' | 'verified';

export const phase_directory_map: Record<artifact_type, string> = {
  operational_capability: '01_operational_capabilities',
  system_capability: '02_system_capabilities',
  logical_component: '03_logical_architecture',
  physical_component: '04_physical_architecture',
  functional_chain: '05_functional_chains',
};

export const phase_alias_map: Record<string, artifact_type> = {
  oc: 'operational_capability',
  sc: 'system_capability',
  lcomp: 'logical_component',
  pcomp: 'physical_component',
  fchain: 'functional_chain',
};

export const schema_filename_map: Record<artifact_type, string> = {
  operational_capability: 'operational_capability.schema.json',
  system_capability: 'system_capability.schema.json',
  logical_component: 'logical_component.schema.json',
  physical_component: 'physical_component.schema.json',
  functional_chain: 'functional_chain.schema.json',
};

export const required_headings_map: Record<artifact_type, string[]> = {
  operational_capability: [
    '## Mission & Context',
    '## Operational Outcome',
    '## Operational Scenarios',
    '## Mission Acceptance Checks',
    '## Operational Constraints & Risks',
  ],
  system_capability: [
    '## System Purpose & Boundary',
    '## External Interactions',
    '## Business Rules & Constraints',
    '## System Acceptance Criteria',
  ],
  logical_component: [
    '## Logical Responsibility & Boundary',
    '## Allocated Logical Functions',
    '## Logical Exchanges & Domain Concepts',
    '## Design Rationale & Cohesion',
  ],
  physical_component: [
    '## Physical Boundary & Runtime',
    '## Concrete Interfaces & Contracts',
    '## Key Technical Decisions',
    '## Deployment & Code Mapping',
  ],
  functional_chain: [
    '## Flow Objective & Trigger',
    '## End-to-End Sequence',
    '## Verification Criteria',
  ],
};

export interface raw_spec_file {
  file_path: string;
  relative_path: string;
  phase_dir: string;
  content: string;
}

export interface checklist_item {
  text: string;
  checked: boolean;
}

export interface open_decision_item {
  id: string;
  owner: string;
  text: string;
  resolution?: string;
  resolved_at?: string;
}

export interface open_decision_record {
  artifact_id: string;
  artifact_type: artifact_type;
  artifact_title: string;
  id: string;
  owner: string;
  text: string;
  resolution?: string;
  resolved_at?: string;
}

export interface external_realization_item {
  activity: string;
  actor: string;
}

export interface artifact_frontmatter {
  id: string;
  type: artifact_type;
  title: string;
  status: handshake_status;
  agreed_hash?: string | null;
  operational_actors?: string[];
  operational_activities?: string[];
  external_realizations?: external_realization_item[];
  realizes?: string[];
  system_actors?: string[];
  external_systems?: string[];
  system_functions?: string[];
  quality_attributes?: string[];
  constraints?: string[];
  component_role?: component_role_type;
  logical_functions?: string[];
  logical_interfaces?: string[];
  exchanges_with?: string[];
  pcomp_type?: 'behavioral' | 'node';
  hosts?: string[];
  runtime_stack?: string[];
  code_paths?: string[];
  interfaces?: string[];
  depends_on?: string[];
  refinement_stage?: refinement_stage_type;
  logical_components?: string[];
  physical_components?: string[];
  test_paths?: string[];
  open_decisions?: open_decision_item[];
  tags?: string[];
}

export interface parsed_artifact {
  id: string;
  type: artifact_type;
  title: string;
  file_path: string;
  relative_path: string;
  phase_dir: string;
  raw_content: string;
  frontmatter_raw: string;
  body: string;
  frontmatter: artifact_frontmatter;
  headings: string[];
  sections: Record<string, string>;
  checklists: Record<string, checklist_item[]>;
  computed_hash: string;
  effective_status: handshake_status;
  parse_error?: string;
}

export interface validation_error {
  file: string;
  artifact_id?: string;
  code: string;
  message: string;
}

export interface validation_advisory {
  file: string;
  artifact_id?: string;
  code: string;
  message: string;
}

export interface coverage_gap {
  artifact_id: string;
  artifact_type: artifact_type;
  code: string;
  message: string;
}

export type harness_target = 'claude' | 'cursor' | 'copilot' | 'all';

export interface validation_report {
  ok: boolean;
  strict: boolean;
  artifact_count: number;
  errors: validation_error[];
  advisories: validation_advisory[];
  lint_warnings: validation_advisory[];
  coverage_gaps: coverage_gap[];
  draft_ids: string[];
  drift_ids: string[];
  phase_counts: Record<string, Record<handshake_status, number>>;
  junit_summary?: junit_summary;
  junit_results?: junit_chain_result[];
}

export interface handshake_result {
  dry_run: boolean;
  updated_ids: string[];
  skipped_ids: string[];
  artifacts: { id: string; file: string; status: handshake_status; agreed_hash: string }[];
}

export interface stale_child_entry {
  id: string;
  type: artifact_type;
  title: string;
  modified_parents: string[];
}

export interface init_result {
  workspace_root: string;
  created_dirs: string[];
  copied_files: string[];
  skipped_files: string[];
}

export interface upgrade_result {
  workspace_root: string;
  updated_files: string[];
}

export interface trace_graph {
  artifact_by_id: Record<string, parsed_artifact>;
  parents_of: Record<string, string[]>;
  children_of: Record<string, string[]>;
  code_paths_by_id: Record<string, string[]>;
  test_paths_by_id: Record<string, string[]>;
  optional_mentions_by_id: Record<string, string[]>;
}

export interface impact_report {
  target_id: string;
  target_type: artifact_type;
  upstream: string[];
  downstream: string[];
  code_paths: string[];
  test_paths: string[];
  optional_code_mentions: string[];
}

export interface file_impact_report {
  changed_files: string[];
  unmapped_files: string[];
  owning_pcomps: string[];
  touched_specs: string[];
  affected_fchains: string[];
  upstream_contracts: string[];
  recommended_test_paths: string[];
  optional_code_mentions: string[];
}

export type junit_chain_status = 'passed' | 'failed' | 'skipped' | 'not_run';

export interface junit_chain_result {
  fchain_id: string;
  status: junit_chain_status;
  total: number;
  passed: number;
  failed: number;
  skipped: number;
}

export interface junit_summary {
  file: string;
  total_chains: number;
  passed_chains: number;
  failed_chains: number;
  skipped_chains: number;
  not_run_chains: number;
  total_cases: number;
  passed_cases: number;
  failed_cases: number;
  skipped_cases: number;
}

export interface referencing_chain_context {
  id: string;
  title: string;
  refinement_stage: refinement_stage_type;
  test_paths: string[];
  verification_criteria: checklist_item[];
}

export interface project_overview {
  name: string;
  tagline?: string;
  body: string;
  file: string;
}

export interface context_pack {
  target: parsed_artifact;
  overview?: project_overview;
  upstream: parsed_artifact[];
  related_components: parsed_artifact[];
  referencing_chains: referencing_chain_context[];
  progress: Record<string, progress_entry>;
  code_paths: string[];
  test_paths: string[];
  optional_code_mentions: string[];
  estimated_tokens: number;
}

export type pcomp_delivery_state = 'not_started' | 'in_progress' | 'implemented';
export type fchain_delivery_state = 'not_started' | 'in_progress' | 'verified';
export type delivery_state = pcomp_delivery_state | fchain_delivery_state;

export interface progress_entry {
  state: delivery_state;
  note?: string;
}

export interface progress_load_result {
  exists: boolean;
  file: string;
  entries: Record<string, progress_entry>;
  raw_data?: unknown;
  parse_error?: string;
}

export interface dependency_wave {
  wave: number;
  pcomp_ids: string[];
}

export interface pcomp_delivery_status {
  id: string;
  title: string;
  wave: number;
  state: pcomp_delivery_state;
  note?: string;
  code_paths: string[];
  missing_code_paths: string[];
  depends_on: string[];
  blocked_by: string[];
}

export interface fchain_delivery_status {
  id: string;
  title: string;
  refinement_stage: refinement_stage_type;
  state: fchain_delivery_state;
  note?: string;
  test_paths: string[];
  missing_test_paths: string[];
  physical_components: string[];
  blocked_by: string[];
  junit_result?: junit_chain_result;
}

export interface delivery_progress_summary {
  has_progress_file: boolean;
  waves: dependency_wave[];
  ready_parallel_pcomps: string[];
  physical_components: pcomp_delivery_status[];
  functional_chains: fchain_delivery_status[];
  pcomp_counts: Record<pcomp_delivery_state, number>;
  fchain_counts: Record<fchain_delivery_state, number>;
  junit_summary?: junit_summary;
}

export interface chain_readiness {
  id: string;
  title: string;
  refinement_stage: refinement_stage_type;
  status: handshake_status;
  realizes: string[];
  test_paths: string[];
  missing_test_paths: string[];
  ready: boolean;
  junit_result?: junit_chain_result;
}

export interface capability_readiness {
  id: string;
  title: string;
  status: handshake_status;
  chains: chain_readiness[];
  ready_chain_count: number;
  total_chain_count: number;
  mission_checks?: checklist_item[];
  external_only?: boolean;
  external_realizations?: external_realization_item[];
}

export interface readiness_rollup {
  functional_chains: chain_readiness[];
  system_capabilities: capability_readiness[];
  operational_capabilities: capability_readiness[];
  junit_summary?: junit_summary;
}

export type export_format = 'md' | 'html' | 'json' | 'all';

export interface export_options {
  format?: export_format;
  out?: string;
  json_out?: string;
  split_vendor?: boolean;
  junit_path?: string;
}

export interface viz_graph_stats {
  artifacts: number;
  agreed: number;
  draft: number;
  modified: number;
  errors: number;
  warnings: number;
  gaps: number;
}

export interface viz_graph_phase {
  key: string;
  type: artifact_type;
  label: string;
  count: number;
}

export interface viz_graph_node {
  id: string;
  type: artifact_type;
  phase: string;
  phaseIndex: number;
  title: string;
  status: handshake_status;
  declaredStatus: handshake_status;
  drifted: boolean;
  file: string;
  tags: string[];
  actors: string[];
  externalSystems?: string[];
  facets: { label: string; items: string[] }[];
  summary: string;
  body: string;
  diagrams: number;
  checks: { done: boolean; text: string }[];
  openDecisions: { section: string | null; text: string }[];
  upstream: string[];
  downstream: string[];
  gaps: string[];
  missingTests: string[];
  deliveryState?: delivery_state;
  deliveryNote?: string;
  junitResult?: junit_chain_result;
}

export interface viz_graph_edge {
  from: string;
  to: string;
  kind: string;
  snippet?: string;
}

export interface viz_graph_issue {
  severity: 'error' | 'warning' | 'gap';
  code: string;
  id: string | null;
  message: string;
}

export interface viz_graph_payload {
  project: string;
  overview?: project_overview;
  generatedAt: string;
  phases: viz_graph_phase[];
  nodes: viz_graph_node[];
  edges: viz_graph_edge[];
  issues: viz_graph_issue[];
  openDecisions: { id: string; section: string | null; text: string }[];
  resolvedDecisions?: {
    id: string;
    decisionId: string;
    owner: string;
    text: string;
    resolution: string;
    resolvedAt?: string;
  }[];
  staleChildren: stale_child_entry[];
  deliveryProgress: delivery_progress_summary;
  junitSummary?: junit_summary;
  stats: viz_graph_stats;
}

export interface export_result {
  format: export_format;
  out_path: string;
  html_path?: string;
  json_path?: string;
  vendor_path?: string;
  standalone?: boolean;
  markdown?: string;
  rollup: readiness_rollup;
  stats?: viz_graph_stats;
}

export interface onboard_result {
  slice_name: string;
  created_files: string[];
  discovered_code_paths: string[];
  discovered_test_paths: string[];
  detected_runtime_stack?: string[];
  inferred_role?: component_role_type;
}
