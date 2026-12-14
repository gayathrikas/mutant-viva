/** Tints the background green or red for a moment. */
export const flash = (good: boolean) => dispatchEvent(new CustomEvent('mv:flash', { detail: good }));
