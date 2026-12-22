// The clock is injected where time matters (the `since` of a request, "hoy" and "hace 3 h"), so
// the tests set the time instead of reading the machine's.
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();
