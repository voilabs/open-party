import { useLayoutEffect } from 'react';
import { applyTheme } from '@/lib/utils';

/** The app's one look, the room's: always dark, colours in index.css under html[data-room-theme], so dialogs and menus follow.
 *  Counted, because a room (kept alive in the mini player) and a page can both want it at once: the last one out restores
 *  the plain theme (used by the landing and sign-in pages). */
let users = 0;
export function useRoomLook(on = true) {
  useLayoutEffect(() => { if (!on) return;  // before paint, so the first frame already has the colours
    const html = document.documentElement; users++;
    html.dataset.roomTheme = ''; html.classList.add('dark'); localStorage.removeItem('ow:layout'); localStorage.removeItem('ow:room-theme');  // left over from the old design picker
    return () => { if (--users > 0) return; delete html.dataset.roomTheme; applyTheme(); };
  }, [on]);
}
