/*
 * habits.js — the old habit check-list (vitamins, read 10 minutes…). Replaced in Dec 2026 by the timed daily list
 * on Workout & Health → Habits (js/routine.js) and the Supplements page (js/supps.js).
 * Nothing shows it any more; it stays registered so its saved history (localStorage lk.habits.v1) is kept in backups.
 */
(function () {
  const fresh = () => ({habits: [], done: {}});
  const st = LK.store('lk.habits.v1', fresh);
  LK.register('habits', st, fresh, () => {});
})();
