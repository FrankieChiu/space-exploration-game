// End-of-run debrief for Starforge Drift: turns the logbook and the final
// ship state into a grade and a credits breakdown, then paints the panel
// the win and game-over screens show. Grading is deliberately simple and
// visible: survey everything, bring the relics home, and bring the ship
// home in one piece.
//
// Authored in this session (2026-12-05) with write/edit calls. The grade
// depends only on the final state and the logbook, never on wall time, so
// the same run always grades the same way.
import { FIELD } from './config.js';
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

export function debriefLines(state, book, elapsed) {
  const g = gradeRun(state, book);
  const rows = creditsBreakdown(state, book);
  const lines = [];
  lines.push(`GRADE ${g.grade} — ${g.score} pts`);
  lines.push(`Time ${formatTime(elapsed)} · Hull ${Math.round(state.ship.hull)}% · Fuel ${Math.round(state.ship.fuel)}%`);
  lines.push(`Sites surveyed ${g.surveys} · Salvage ${g.salvages} · Anomalies ${g.anomalies} · Relics ${state.resources.relic}/3`);
  for (const r of rows) lines.push(`${r.label}: ${r.amount} cr`);
  const s = book.summary();
  if (s.firstSurveyAt) lines.push(`First survey ${s.firstSurveyAt} · last ${s.lastSurveyAt}`);
  return lines;
}

// Paint the debrief as a centred panel. The caller passes the canvas
// context already set to the view transform, so the panel is placed in
// the 1280x720 logical field, not in device pixels.
export function paintDebrief(ctx, state, book, elapsed) {
  const lines = debriefLines(state, book, elapsed);
  const panelW = 520;
  const panelH = 44 + lines.length * 24;
  const x = (FIELD.width - panelW) / 2;
  const y = (FIELD.height - panelH) / 2 + 40;
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,20,0.88)';
  ctx.strokeStyle = 'rgba(140,170,220,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(x, y, panelW, panelH);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.won ? 'MISSION DEBRIEF — SUCCESS' : 'MISSION DEBRIEF — SHIP LOST', FIELD.width / 2, y + 32);
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#dbe7f5';
  for (let i = 0; i < lines.length; i += 1) {
    ctx.fillText(lines[i], FIELD.width / 2, y + 60 + i * 24);
  }
  ctx.restore();
}
