import { ActorRef } from './actor';
import { Message, UnparsedMessage } from './message';

export interface ReportDraft {
  reason: string;
}

export interface ReportEntry {
  reporter: ActorRef;
  reason: string;
}

export interface Report<T extends UnparsedMessage = Message> {
  id: string;
  message: T;
  entries: ReportEntry[];
}

export interface ReportCount {
  count: number;
}

export const REPORT_LIMITS = {
  REASON_LENGTH: 200,
} as const;
