// What the card's dialogs share: the part of the screen they may use. Home Assistant's app draws
// its page under the phone's status and navigation bar and tells the page their size in
// `--safe-area-inset-*`; a dialog in the browser's top layer has to keep clear of them itself.

/**
 * Declarations for a `dialog` rule: they place the dialog within the free part of the screen,
 * whose size is in `--room-width` and `--room-height`.
 */
export const CLEAR_OF_BARS = `
    --bar-top: var(--safe-area-inset-top, env(safe-area-inset-top, 0px));
    --bar-right: var(--safe-area-inset-right, env(safe-area-inset-right, 0px));
    --bar-bottom: var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px));
    --bar-left: var(--safe-area-inset-left, env(safe-area-inset-left, 0px));
    --room-width: calc(100vw - var(--bar-left) - var(--bar-right));
    --room-height: calc(100dvh - var(--bar-top) - var(--bar-bottom));
    inset: var(--bar-top) var(--bar-right) var(--bar-bottom) var(--bar-left);
`;
