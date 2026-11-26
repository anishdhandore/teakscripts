/** Which column of the two-column layout a section is placed in. */
export type Column = 'main' | 'side';

/** One item in a section: a job, a degree, a project, or a skill group. */
export interface Entry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly meta: string;
  readonly bullets: readonly string[];
}

export interface Section {
  readonly id: string;
  readonly heading: string;
  readonly column: Column;
  readonly entries: readonly Entry[];
}

export interface Resume {
  readonly id: string;
  readonly name: string;
  readonly contact: readonly string[];
  readonly sections: readonly Section[];
}

/** Fields of an entry that are edited as plain text. */
export type EntryTextField = 'title' | 'subtitle' | 'meta';
