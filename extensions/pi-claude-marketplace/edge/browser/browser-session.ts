/** @fileoverview What the browsers of one extension load share, also after one of them closes. */

export interface BrowserSession {
  /** Whether a change waits for a reload of Pi. */
  readonly reloadDue: boolean;
  changed(): void;
}

/**
 * PBO-06: nothing clears a due reload. Pi reports neither a refused nor a
 * failed reload, and one that succeeds loads the extension again, which makes
 * a new session.
 */
export function createBrowserSession(): BrowserSession {
  let reloadDue = false;
  return {
    get reloadDue() {
      return reloadDue;
    },
    changed() {
      reloadDue = true;
    },
  };
}
