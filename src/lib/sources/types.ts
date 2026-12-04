export type Signal = {
  title: string;
  detail?: string;
  date?: string;
};

export interface Source {
  id: string;
  label: string;
  /** Env vars needed — shown in the admin when missing. */
  needs: string[];
  configured(): boolean;
  fetch(days: number): Promise<Signal[]>;
}

export const clip = (s: string | undefined, n = 280) =>
  !s ? undefined : s.replace(/\s+/g, " ").trim().slice(0, n) || undefined;

export const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
