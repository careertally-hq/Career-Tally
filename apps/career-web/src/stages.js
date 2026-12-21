export const PIPELINE_STAGES = [
  { key: 'saved', label: 'Saved', states: ['discovered', 'audited'], defaultTarget: 'discovered' },
  { key: 'preparing', label: 'Preparing', states: ['queued_for_apply', 'target_company_learning'], defaultTarget: 'queued_for_apply' },
  { key: 'ready', label: 'Ready to Apply', states: ['apply_prepped'], defaultTarget: 'apply_prepped' },
  { key: 'applied', label: 'Applied', states: ['submitted'], defaultTarget: 'submitted', requiresHumanConfirm: true },
  { key: 'interview', label: 'Interview', states: ['interview'], defaultTarget: 'interview' },
  { key: 'skipped', label: 'Skipped', states: ['skipped'], defaultTarget: 'skipped' }
];

export function stageForQueueState(queueState) {
  return PIPELINE_STAGES.find((stage) => stage.states.includes(queueState)) ?? PIPELINE_STAGES[0];
}

export function stageLabel(queueState) {
  return stageForQueueState(queueState).label;
}