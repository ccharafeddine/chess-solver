export type MoveNavAction = 'start' | 'back' | 'forward' | 'end';

/** What the key press landed on, so typing and open dialogs keep their own keys. */
export interface KeyTarget {
  tagName: string;
  isContentEditable: boolean;
  /** Inside the Settings dialog, a tour card, or a confirmation card. */
  inOverlay: boolean;
  /** Inside the Chess / Checkers / Tamerlane tab row. */
  inTabList: boolean;
  modifier: boolean;
}

const ACTIONS: Record<string, MoveNavAction> = {
  ArrowLeft: 'back',
  ArrowRight: 'forward',
  Home: 'start',
  End: 'end',
};

/**
 * Maps a key press to a move-list step: Left/Right go back/forward one move,
 * Home/End jump to the start/end. Returns null when the key should keep its
 * normal job (typing in a field, a dialog or tour is open, the tab row has focus).
 */
export function moveNavAction(key: string, target: KeyTarget): MoveNavAction | null {
  const action = ACTIONS[key];
  if (!action || target.modifier) return null;
  const tag = target.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return null;
  if (target.inOverlay || target.inTabList) return null;
  return action;
}

/** The cursor after a move-list step, kept inside the game. */
export function cursorAfter(action: MoveNavAction, cursor: number, length: number): number {
  switch (action) {
    case 'start':
      return 0;
    case 'end':
      return length;
    case 'back':
      return Math.max(0, cursor - 1);
    case 'forward':
      return Math.min(length, cursor + 1);
  }
}

/** True for the keys that press a focused button-like element. */
export function isActivateKey(key: string): boolean {
  return key === 'Enter' || key === ' ';
}
