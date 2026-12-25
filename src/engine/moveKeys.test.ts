import { describe, expect, it } from 'vitest';
import { cursorAfter, isActivateKey, moveNavAction, type KeyTarget } from './moveKeys';

const page: KeyTarget = { tagName: 'BODY', isContentEditable: false, inOverlay: false, inTabList: false, modifier: false };

describe('moveNavAction', () => {
  it('maps the arrow, Home and End keys to move-list steps', () => {
    expect(moveNavAction('ArrowLeft', page)).toBe('back');
    expect(moveNavAction('ArrowRight', page)).toBe('forward');
    expect(moveNavAction('Home', page)).toBe('start');
    expect(moveNavAction('End', page)).toBe('end');
  });

  it('ignores other keys', () => {
    expect(moveNavAction('ArrowUp', page)).toBeNull();
    expect(moveNavAction('a', page)).toBeNull();
    expect(moveNavAction('Enter', page)).toBeNull();
  });

  it('leaves keys alone while typing in a field', () => {
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT', 'input']) {
      expect(moveNavAction('ArrowLeft', { ...page, tagName })).toBeNull();
    }
    expect(moveNavAction('Home', { ...page, isContentEditable: true })).toBeNull();
  });

  it('leaves keys alone in dialogs, tours and the tab row', () => {
    expect(moveNavAction('ArrowRight', { ...page, inOverlay: true })).toBeNull();
    expect(moveNavAction('ArrowRight', { ...page, inTabList: true })).toBeNull();
  });

  it('leaves shortcuts with Ctrl, Alt, Shift or Meta alone', () => {
    expect(moveNavAction('ArrowLeft', { ...page, modifier: true })).toBeNull();
  });

  it('works when a plain button has focus', () => {
    expect(moveNavAction('ArrowRight', { ...page, tagName: 'BUTTON' })).toBe('forward');
  });
});

describe('cursorAfter', () => {
  it('steps one move and stops at the ends', () => {
    expect(cursorAfter('back', 2, 5)).toBe(1);
    expect(cursorAfter('forward', 2, 5)).toBe(3);
    expect(cursorAfter('back', 0, 5)).toBe(0);
    expect(cursorAfter('forward', 5, 5)).toBe(5);
  });

  it('jumps to the start and the end', () => {
    expect(cursorAfter('start', 3, 5)).toBe(0);
    expect(cursorAfter('end', 1, 5)).toBe(5);
    expect(cursorAfter('end', 0, 0)).toBe(0);
  });
});

describe('isActivateKey', () => {
  it('accepts Enter and Space only', () => {
    expect(isActivateKey('Enter')).toBe(true);
    expect(isActivateKey(' ')).toBe(true);
    expect(isActivateKey('ArrowRight')).toBe(false);
  });
});
