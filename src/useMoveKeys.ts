import { useEffect, useRef } from 'react';
import { moveNavAction, type MoveNavAction } from './engine/moveKeys';

/**
 * Lets Left/Right (and Home/End) step through the move list of the game on
 * screen, like the arrow buttons under the move list.
 */
export function useMoveKeys(onNav: (action: MoveNavAction) => void, enabled = true): void {
  const handler = useRef(onNav);
  useEffect(() => {
    handler.current = onNav;
  }, [onNav]);

  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      const el = event.target instanceof Element ? event.target : null;
      const action = moveNavAction(event.key, {
        tagName: el?.tagName ?? 'BODY',
        isContentEditable: el instanceof HTMLElement && el.isContentEditable,
        inOverlay: Boolean(el?.closest('dialog, .tour-card')),
        inTabList: Boolean(el?.closest('[role="tablist"]')),
        modifier: event.ctrlKey || event.altKey || event.metaKey || event.shiftKey,
      });
      if (!action) return;
      event.preventDefault();
      handler.current(action);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
