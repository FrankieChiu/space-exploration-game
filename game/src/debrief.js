// End-of-run debrief for Starforge Drift: turns the logbook and the final
// ship state into a grade and a credits breakdown, then paints the panel
// the win and game-over screens show. Grading is deliberately simple and
// visible: survey everything, bring the relics home, and bring the ship
// home in one piece.
//
// Authored in this session (2026-12-05) with write/edit calls. The grade
// depends only on the final state and the logbook, never on wall time, so
// the same run always grades the same way.
import { DERELICT, FIELD } from './config.js';
import { formatTime } from './random.js';

const GRADE_S = 'S';
const GRADE_A = 'A';
const GRADE_B = 'B';
const GRADE_C = 'C';

export function gradeRun(state, book) {
  const s = book.summary();
  let score = 0;
  score += s.surveys * 20;
  score += s.salvages * 15;
  score += s.anomalies * 10;
  score += state.resources.relic * 10;
  if (state.ship.hull >= 80) score += 10;
  else if (state.ship.hull >= 50) score += 5;
  if (state.ship.fuel >= 40) score += 5;
  if (state.won) score += 15;
  let grade = GRADE_C;
  if (score >= 130) grade = GRADE_S;
  else if (score >= 100) grade = GRADE_A;
  else if (score >= 70) grade = GRADE_B;
  return { score, grade, surveys: s.surveys, salvages: s.salvages, anomalies: s.anomalies };
}

export function creditsBreakdown(state, book) {
  const s = book.summary();
  const survey = s.surveyCredits;
  const relic = state.resources.relic * 120;
  const salvage = s.salvages * 60;
  const anomaly = s.anomalies * 45;
  const dockBonus = s.dockings > 0 && state.won ? 25 : 0;
  return [
    { label: 'Survey mapping', amount: survey },
    { label: 'Relics recovered', amount: relic },
    { label: 'Salvage work', amount: salvage },
    { label: 'Anomaly decoding', amount: anomaly },
    { label: 'Safe return bonus', amount: dockBonus },
    { label: 'Total', amount: survey + relic + salvage + anomaly + dockBonus },
  ];
}

// One line per world: surveyed or still out there, and what it paid.
export function planetBreakdown(state) {
  const out = [];
  for (const p of state.planets) {
    const mark = p.surveyed ? '✓' : '·';
    const paid = p.surveyed ? `${p.amount} ${p.kind}` : 'unvisited';
    out.push(`${mark} ${p.name} — ${paid}`);
  }
  const dl = state.derelict;
  out.push(`${dl.salvaged ? '✓' : '·'} ${DERELICT.name} — ${dl.salvaged ? 'relic tech aboard' : 'still drifting'}`);
  return out;
}

// The score a run needs for each grade, in one place so the panel and
// the text agree with each other.
export function gradeThresholds() {
  return [
    { grade: GRADE_S, min: 130 },
    { grade: GRADE_A, min: 100 },
    { grade: GRADE_B, min: 70 },
    { grade: GRADE_C, min: 0 },
  ];
}

// The score broken down by category, so the debrief can show where the
// points came from instead of only the total.
export function scoreBreakdown(state, book) {
  const s = book.summary();
  const parts = [
    { label: 'Surveys', points: s.surveys * 20, detail: `${s.surveys} worlds mapped` },
    { label: 'Salvage', points: s.salvages * 15, detail: `${s.salvages} derelict worked` },
    { label: 'Anomalies', points: s.anomalies * 10, detail: `${s.anomalies} signals decoded` },
    { label: 'Relics', points: state.resources.relic * 10, detail: `${state.resources.relic} of 3 aboard` },
  ];
  if (state.ship.hull >= 80) parts.push({ label: 'Ship care', points: 10, detail: 'hull above 80%' });
  else if (state.ship.hull >= 50) parts.push({ label: 'Ship care', points: 5, detail: 'hull above 50%' });
  if (state.ship.fuel >= 40) parts.push({ label: 'Fuel reserve', points: 5, detail: 'fuel above 40%' });
  if (state.won) parts.push({ label: 'Safe return', points: 15, detail: 'docked at Haven' });
  let total = 0;
  for (const p of parts) total += p.points;
  return { parts, total };
}

// One line of crew commentary per grade, for the debrief text.
export function gradeBlurb(grade) {
  if (grade === GRADE_S) return 'Flawless run — the finest survey Haven Station has ever logged.';
  if (grade === GRADE_A) return 'Excellent run — every world mapped, ship home in one piece.';
  if (grade === GRADE_B) return 'Solid run — most of the system mapped, room to do better.';
  return 'Rough run — the drift was kinder than the survey was thorough.';
}

export function debriefLines(state, book, elapsed) {
  const g = gradeRun(state, book);
  const rows = creditsBreakdown(state, book);
  const lines = [];
  lines.push(`GRADE ${g.grade} — ${g.score} pts`);
  lines.push(gradeBlurb(g.grade));
  lines.push(`Time ${formatTime(elapsed)} · Hull ${Math.round(state.ship.hull)}% · Fuel ${Math.round(state.ship.fuel)}%`);
  lines.push(`Sites surveyed ${g.surveys} · Salvage ${g.salvages} · Anomalies ${g.anomalies} · Relics ${state.resources.relic}/3`);
  for (const r of rows) lines.push(`${r.label}: ${r.amount} cr`);
  for (const p of planetBreakdown(state)) lines.push(p);
  const s = book.summary();
  if (s.firstSurveyAt) lines.push(`First survey ${s.firstSurveyAt} · last ${s.lastSurveyAt}`);
  return lines;
}

// Compact lines for the on-screen panel: grade, clock and hull, the site
// count and one line per world. The full breakdown stays in debriefLines.
export function debriefPanelLines(state, book, elapsed) {
  const g = gradeRun(state, book);
  const lines = [];
  lines.push(`GRADE ${g.grade} — ${g.score} pts`);
  lines.push(gradeBlurb(g.grade));
  lines.push(`Time ${formatTime(elapsed)} · Hull ${Math.round(state.ship.hull)}% · Fuel ${Math.round(state.ship.fuel)}%`);
  lines.push(`Sites ${g.surveys}/5 · Salvage ${g.salvages} · Anomalies ${g.anomalies} · Relics ${state.resources.relic}/3`);
  for (const p of planetBreakdown(state)) lines.push(p);
  return lines;
}

// Paint the debrief as a narrow panel in the lower-left corner, clear of
// the centred win / game-over panel. The caller passes the canvas context
// already set to the view transform, so the panel is placed in the
// 1280x720 logical field, not in device pixels.
export function paintDebrief(ctx, state, book, elapsed) {
  const lines = debriefPanelLines(state, book, elapsed);
  const panelW = 300;
  const panelH = 40 + lines.length * 22;
  const x = 16;
  const y = FIELD.height - panelH - 16;
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,20,0.88)';
  ctx.strokeStyle = 'rgba(140,170,220,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(x, y, panelW, panelH);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(state.won ? 'DEBRIEF — SUCCESS' : 'DEBRIEF — SHIP LOST', x + 12, y + 26);
  ctx.font = '14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#dbe7f5';
  for (let i = 0; i < lines.length; i += 1) {
    ctx.fillText(lines[i], x + 12, y + 50 + i * 22);
  }
  ctx.restore();
}
