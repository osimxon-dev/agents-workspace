import type { AgentCommandOutput } from '@teamhouse/shared';
export type ChangeInfoT = AgentCommandOutput<'change.list'>['changes'][number];
export type DoctorCheckT = AgentCommandOutput<'doctor.run'>['checks'][number];
