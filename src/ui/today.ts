import { makeDay, sendDay, type Day } from '../engine/index.ts'
export const localToday = (): Day => {
  const d = new Date()
  return makeDay(d.getFullYear(), d.getMonth() + 1, d.getDate())
}
/** The demo opens on a working day, so there is always something to look at, even on a Sunday. */
export const demoToday = (): Day => sendDay(localToday(), { days: [1, 2, 3, 4, 5] })
