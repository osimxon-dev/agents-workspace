import type { AgentCommandOutput } from '@agentlounge/shared';
export type ChangeInfoT = AgentCommandOutput<'change.list'>['changes'][number];
export type DoctorCheckT = AgentCommandOutput<'doctor.run'>['checks'][number];
