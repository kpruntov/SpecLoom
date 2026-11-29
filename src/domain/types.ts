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

export interface artifact_frontmatter {
  id: string;
  type: artifact_type;
  title: string;
  status: handshake_status;
  agreed_hash?: string | null;
  operational_actors?: string[];
  operational_activities?: string[];
  realizes?: string[];
  system_actors?: string[];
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

export interface coverage_gap {
  artifact_id: string;
  artifact_type: artifact_type;
  code: string;
  message: string;
}

export interface validation_report {
  ok: boolean;
  strict: boolean;
  artifact_count: number;
  errors: validation_error[];
  coverage_gaps: coverage_gap[];
  draft_ids: string[];
  drift_ids: string[];
  phase_counts: Record<string, Record<handshake_status, number>>;
}

export interface handshake_result {
  updated_ids: string[];
  skipped_ids: string[];
  artifacts: { id: string; file: string; status: handshake_status; agreed_hash: string }[];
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

export interface context_pack {
  target: parsed_artifact;
  upstream: parsed_artifact[];
  related_components: parsed_artifact[];
  code_paths: string[];
  test_paths: string[];
  optional_code_mentions: string[];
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
}

export interface capability_readiness {
  id: string;
  title: string;
  status: handshake_status;
  chains: chain_readiness[];
  ready_chain_count: number;
  total_chain_count: number;
  mission_checks?: checklist_item[];
}

export interface readiness_rollup {
  functional_chains: chain_readiness[];
  system_capabilities: capability_readiness[];
  operational_capabilities: capability_readiness[];
}

export interface export_result {
  out_path: string;
  markdown: string;
  rollup: readiness_rollup;
}

export interface onboard_result {
  slice_name: string;
  created_files: string[];
  discovered_code_paths: string[];
  discovered_test_paths: string[];
}
