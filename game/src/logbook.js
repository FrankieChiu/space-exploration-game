// Discovery logbook for Starforge Drift: a running record of everything the
// crew actually found out there — surveys, salvages, decoded anomalies,
// dockings, flares and how the run ended. The renderer shows the last few
// entries in the side panel; the debrief reads the whole book at the end.
//
// Authored in this session (2026-12-05) with write/edit calls. Every entry
// carries the game clock at the moment it happened, so two runs that take
// the same path write the same book.
import { formatTime } from './random.js';

const BOOK_MAX = 40;

export const LOG_SURVEY = 'survey';
export const LOG_SALVAGE = 'salvage';
export const LOG_ANOMALY = 'anomaly';
export const LOG_DOCK = 'dock';
export const LOG_FLARE = 'flare';
export const LOG_END = 'end';

export function createLogbook() {
  const entries = [];

  function record(kind, text, clock) {
    entries.push({ kind, text, clock: Math.round(clock * 10) / 10, at: formatTime(clock) });
    if (entries.length > BOOK_MAX) entries.shift();
  }

  function survey(siteName, credits, clock) {
    record(LOG_SURVEY, `Surveyed ${siteName} — ${credits} cr mapped`, clock);
  }

  function salvage(relics, clock) {
    record(LOG_SALVAGE, `Salvaged SS Meridian — relic ${relics} of 3 recovered`, clock);
  }

  function anomaly(decoded, clock) {
    record(LOG_ANOMALY, `Decoded anomaly ${decoded} — signal pattern logged`, clock);
  }

  function dock(stationName, clock) {
    record(LOG_DOCK, `Docked at ${stationName} — crew rest, hull patched`, clock);
  }

  function flare(clock) {
    record(LOG_FLARE, 'Solar flare warning — Sol Prime corona unstable', clock);
  }

  function end(won, clock) {
    record(LOG_END, won ? 'Run complete — all sites worked, home safe' : 'Run ended — ship lost', clock);
  }

  function list() { return entries.slice(); }

  function recent(n) { return entries.slice(-n); }

  function countOf(kind) {
    let n = 0;
    for (const e of entries) if (e.kind === kind) n += 1;
    return n;
  }

  function firstAt(kind) {
    for (const e of entries) if (e.kind === kind) return e.at;
    return null;
  }

  function lastAt(kind) {
    for (let i = entries.length - 1; i >= 0; i -= 1) {
      if (entries[i].kind === kind) return entries[i].at;
    }
    return null;
  }

  function creditsFromSurveys() {
    let total = 0;
    for (const e of entries) {
      if (e.kind !== LOG_SURVEY) continue;
      const m = /(\d+) cr/.exec(e.text);
      if (m) total += Number(m[1]);
    }
    return total;
  }

  function earliest() { return entries.length ? entries[0] : null; }

  function latest() { return entries.length ? entries[entries.length - 1] : null; }

  // Render the whole book as plain text, one line per entry, for the
  // dossier or for a player who wants the run's story after the fact.
  function toText() {
    if (!entries.length) return 'Logbook empty — nothing found yet.';
    const out = [`Starforge Drift — logbook, ${entries.length} entries`];
    for (const e of entries) out.push(`[${e.at}] ${e.text}`);
    return out.join('\n');
  }

  // Entries of one kind, in the order they happened.
  function filterByKind(kind) {
    const out = [];
    for (const e of entries) if (e.kind === kind) out.push(e);
    return out;
  }

  // How many entries happened at or after a game-clock moment.
  function countSince(clock) {
    let n = 0;
    for (const e of entries) if (e.clock >= clock) n += 1;
    return n;
  }

  // The kinds that appear in the book, in first-seen order.
  function kinds() {
    const seenKinds = [];
    for (const e of entries) {
      if (!seenKinds.includes(e.kind)) seenKinds.push(e.kind);
    }
    return seenKinds;
  }

  // Entries of one kind at or after a game-clock moment, for a debrief
  // that wants only what happened late in the run.
  function entriesAfter(kind, clock) {
    const out = [];
    for (const e of entries) {
      if (e.kind === kind && e.clock >= clock) out.push(e);
    }
    return out;
  }

  // Entries grouped by kind, for a debrief that wants one section per find.
  function timeline() {
    const groups = {};
    for (const e of entries) {
      if (!groups[e.kind]) groups[e.kind] = [];
      groups[e.kind].push(e);
    }
    return groups;
  }

  // The whole book as JSON, for the dossier or for a later tool to read.
  function toJson() {
    return JSON.stringify({ entries: entries.slice(), total: entries.length }, null, 2);
  }

  function summary() {
    return {
      surveys: countOf(LOG_SURVEY),
      salvages: countOf(LOG_SALVAGE),
      anomalies: countOf(LOG_ANOMALY),
      dockings: countOf(LOG_DOCK),
      flares: countOf(LOG_FLARE),
      surveyCredits: creditsFromSurveys(),
      firstSurveyAt: firstAt(LOG_SURVEY),
      lastSurveyAt: lastAt(LOG_SURVEY),
      total: entries.length,
    };
  }

  function clear() { entries.length = 0; }

  return {
    record, survey, salvage, anomaly, dock, flare, end,
    list, recent, countOf, firstAt, lastAt, creditsFromSurveys, summary, clear,
    earliest, latest, toText, filterByKind, countSince, toJson, kinds, timeline,
    entriesAfter,
  };
}
