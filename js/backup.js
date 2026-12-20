/*
 * backup.js — the Backup card on the Backup & settings tab.
 * "Save a backup" makes one file with every logged day plus The Cauldron (meals), The Forge (workouts), The Camp (sleep, water)
 * and every daily dashboard tab (planner, health, habits, money, goals & journal, notes).
 * "Restore from a backup" reads such a file back in. Use it to move entries between phone and computer,
 * or to keep a copy somewhere safe (your entries otherwise live only in this browser / this home-screen app).
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const say = (text, ok) => { const m = $('bk-msg'); if (!m) return; m.className = 'fx-msg' + (ok ? '' : ' bad'); m.textContent = text; };

  // the daily dashboard tabs (planner, health, habits, money, goals & journal, notes) register themselves in LK.data
  function tabsOut() { const D = (window.LK && LK.data) || {}, o = {}; Object.keys(D).forEach((k) => { o[k] = JSON.parse(JSON.stringify(D[k].export())); }); return o; }
  function build() {
    const lk = window.lighterKnight || {};
    return {
      app: 'lighter-knight',
      version: 1,
      saved: new Date().toISOString(),
      days: JSON.parse(lk.exportJSON ? lk.exportJSON() : '[]'),
      meals: lk.exportMeals ? JSON.parse(lk.exportMeals()) : null,
      forge: lk.exportForge ? JSON.parse(lk.exportForge()) : null,
      camp: lk.exportCamp ? JSON.parse(lk.exportCamp()) : null,
      tabs: tabsOut()
    };
  }

  async function save() {
    const data = build();
    const stamp = data.saved.slice(0, 10);
    const name = `lighter-knight-backup-${stamp}.json`;
    const text = JSON.stringify(data, null, 2);
    const file = new File([text], name, {type: 'application/json'});
    // On iPhone the share sheet is the reliable way out (Save to Files, AirDrop, Mail…).
    if (navigator.canShare && navigator.canShare({files: [file]})) {
      try {
        await navigator.share({files: [file], title: 'Lighter Knight backup'});
        say(`Backup ready: ${data.days.length} days saved. Keep the file somewhere safe, like Files or iCloud Drive.`, true);
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') { say('Backup cancelled.', false); return; }
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    say(`Backup downloaded: ${data.days.length} days saved as ${name}.`, true);
  }

  function restore(file) {
    const r = new FileReader();
    r.onload = () => {
      let data;
      try { data = JSON.parse(r.result); } catch (e) { say('That file isn’t a Lighter Knight backup.', false); return; }
      const days = Array.isArray(data) ? data : data && data.days; // plain day lists from the old console export work too
      if (!Array.isArray(days)) { say('That file isn’t a Lighter Knight backup.', false); return; }
      const when = data.saved ? ` from ${new Date(data.saved).toLocaleDateString()}` : '';
      if (!window.confirm(`Replace everything on this device with the backup${when}? (${days.length} days${data.tabs ? ' plus every tab: workouts, meals, planner, health, habits, money, goals, journal and notes' : data.meals || data.forge || data.camp ? ' plus your meals, workouts, sleep and water' : ''})`)) { say('Nothing was changed.', false); return; }
      try {
        window.lighterKnight.importJSON(JSON.stringify(days));
        if (data.meals && window.lighterKnight.importMeals) window.lighterKnight.importMeals(JSON.stringify(data.meals));
        if (data.forge && window.lighterKnight.importForge) window.lighterKnight.importForge(JSON.stringify(data.forge));
        if (data.camp && window.lighterKnight.importCamp) window.lighterKnight.importCamp(JSON.stringify(data.camp));
        if (data.tabs && window.LK && LK.data) Object.keys(data.tabs).forEach((k) => { if (LK.data[k]) LK.data[k].import(data.tabs[k]); });
        say(`Restored ${days.length} days${data.tabs ? ' and all your tabs' : ''}${when}.`, true);
      } catch (e) { say('That backup couldn’t be read. Nothing was changed.', false); }
    };
    r.onerror = () => say('That file couldn’t be opened.', false);
    r.readAsText(file);
  }

  function start() {
    const s = $('bk-save'), f = $('bk-file');
    if (!s || !f) return;
    s.addEventListener('click', save);
    f.addEventListener('change', () => { if (f.files && f.files[0]) restore(f.files[0]); f.value = ''; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
