export interface MenuItem<T extends string = string> {
  id: T;
  labelKey: string;
  icon: string;
  hintKey?: string;
  isDanger?: boolean;
}
