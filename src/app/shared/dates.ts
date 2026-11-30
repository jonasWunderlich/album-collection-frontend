/** The year the app was opened in; the default view and the year navigation end here. */
export const CURRENT_YEAR = new Date().getFullYear();

/** First year of the current decade, e.g. 2020. */
export const CURRENT_DECADE = Math.floor(CURRENT_YEAR / 10) * 10;
