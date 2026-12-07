export type ActorKind = 'guest' | 'user' | 'bot';

export interface ActorRef {
  kind: ActorKind;
  id: string;
  name: string;
}

export interface Identity {
  actor: ActorRef | null;
}
