export type StepStatus = 'active' | 'done' | 'error';

export type AgentEvent =
  | { type: 'message'; delta: string }
  | { type: 'plan'; steps: string[] }
  | { type: 'step'; index: number; status: StepStatus; text?: string }
  | { type: 'file'; action: 'start'; path: string }
  | { type: 'file'; action: 'chunk'; path: string; content: string }
  | { type: 'file'; action: 'end'; path: string; content: string }
  | { type: 'file'; action: 'delete'; path: string }
  | { type: 'edit'; path: string; old: string; new: string }
  | { type: 'command'; command: string }
  | { type: 'done' }
  | { type: 'error'; message: string };
