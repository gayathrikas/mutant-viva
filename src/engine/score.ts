export interface FnResult {
  fn: string;
  spot: boolean;
  trap: boolean;
  truth: boolean;
}

export const POINTS = { spot: 40, trap: 40, truth: 20 } as const;

export const score = (r: FnResult) =>
  (r.spot ? POINTS.spot : 0) + (r.trap ? POINTS.trap : 0) + (r.truth ? POINTS.truth : 0);

export const status = (n: number) => (n >= 80 ? 'Owned' : n >= 40 ? 'Shaky' : 'Borrowed');

export const average = (list: number[]) =>
  list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0;
