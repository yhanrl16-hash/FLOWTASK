import type { ProcessTask } from '../types';

const MIN_SAMPLE = 5;
const HOUR_MS = 3_600_000;
const time = (value?: string) => Date.parse(value ?? '');

function openPending(task: ProcessTask, stageId: string, at: number) {
  return (task.pendings ?? []).some(pending => {
    if (pending.stageId && pending.stageId !== stageId) return false;
    if (!(time(pending.createdAt) <= at) || pending.status === 'cancelada') return false;
    const completed = time(pending.completedAt);
    return Number.isFinite(completed) ? completed > at : pending.status !== 'concluida';
  });
}

function milestone(task: ProcessTask, start: number, end: number, analysisCommentId: string) {
  const candidates = [
    { label: 'Aprovação efetiva', at: time(task.approvalEffectiveRegistration?.approvedAt) },
    { label: 'Encaminhamento para aprovação', at: time(task.approvalForwardedAt) },
    { label: 'Início da conferência', at: time(task.comments?.find(c => c.id === analysisCommentId)?.createdAt) },
  ];
  return candidates.filter(m => m.at >= start && m.at <= end).sort((a, b) => b.at - a.at)[0];
}

export function forecastProcessCompletion(
  task: ProcessTask,
  history: readonly ProcessTask[] | undefined,
  now: Date,
  analysisCommentId: string,
) {
  const at = now.getTime();
  const registered = time(task.completionRegistration?.registeredAt);
  if (registered <= at) return { status: 'completed' as const, at: registered };
  if (task.archivedAt) return { status: 'archived' as const };

  if (!history) return { status: 'unavailable' as const };

  const opened = time(task.openedAt);
  const started = time(task.currentStageStartedAt);
  if (!(opened <= started && started <= at)) return { status: 'missing-stage' as const };
  const current = milestone(task, started, at, analysisCommentId);
  const pending = openPending(task, task.currentStageId, at);
  const stageAge = at - started;
  const phaseAge = at - (current?.at ?? started);

  const samples = history.flatMap(peer => {
    if (peer.id === task.id || peer.category !== task.category) return [];
    const peerOpened = time(peer.openedAt);
    const end = time(peer.completionRegistration?.registeredAt);
    if (!(peerOpened < end && end <= at)) return [];

    const visits = (peer.timers ?? []).flatMap(timer => {
      if (timer.stageId !== task.currentStageId || timer.status === 'cancelado') return [];
      const entry = time(timer.startedAt);
      const recordedExit = time(timer.endedAt);
      const exit = Number.isFinite(recordedExit) ? Math.min(recordedExit, end) : end;
      if (!(peerOpened <= entry && entry < exit)) return [];

      const stageCheckpoint = entry + stageAge;
      const phase = milestone(peer, entry, exit, analysisCommentId);
      const phaseCheckpoint = phase && phase.label === current?.label ? phase.at + phaseAge : stageCheckpoint;
      const matchingMilestone = phaseCheckpoint < exit &&
        milestone(peer, entry, phaseCheckpoint, analysisCommentId)?.label === current?.label;
      const checkpoint = matchingMilestone ? phaseCheckpoint : stageCheckpoint;
      if (!(checkpoint < exit)) return [];
      return [{
        entry,
        remaining: end - checkpoint,
        matchingMilestone,
        matchingPending: openPending(peer, task.currentStageId, checkpoint) === pending,
        matchingPriority: peer.priority === task.priority,
        ageDifference: Math.abs((checkpoint - peerOpened) - (at - opened)),
      }];
    });
    // Uma passagem por processo, priorizando o mesmo marco e idade semelhante.
    return visits.sort((a, b) =>
      Number(b.matchingMilestone) - Number(a.matchingMilestone) ||
      a.ageDifference - b.ageDifference || b.entry - a.entry
    ).slice(0, 1);
  });

  const bands = [
    { label: 'Etapa, marco, pendências e prioridade', rows: samples.filter(s => s.matchingMilestone && s.matchingPending && s.matchingPriority) },
    { label: 'Etapa, marco e pendências', rows: samples.filter(s => s.matchingMilestone && s.matchingPending) },
    { label: 'Etapa e marco', rows: samples.filter(s => s.matchingMilestone) },
    { label: 'Etapa e tempo decorrido', rows: samples },
  ];
  const band = bands.find(b => b.rows.length >= MIN_SAMPLE);
  if (!band) return { status: 'insufficient' as const, count: samples.length, minimum: MIN_SAMPLE };

  // Prioriza os casos mais próximos da idade atual sem duplicar processos.
  const remaining = band.rows.sort((a, b) => a.ageDifference - b.ageDifference)
    .slice(0, 30).map(row => row.remaining).sort((a, b) => a - b);
  const percentile = (p: number) => {
    const index = (remaining.length - 1) * p;
    const lower = Math.floor(index);
    const duration = remaining[lower] + (remaining[Math.ceil(index)] - remaining[lower]) * (index - lower);
    return at + Math.ceil(duration / HOUR_MS) * HOUR_MS;
  };
  return {
    status: 'forecast' as const,
    optimisticAt: percentile(0.25),
    medianAt: percentile(0.50),
    conservativeAt: percentile(0.80),
    count: remaining.length,
    criteria: band.label,
    milestone: current?.label,
    openedAt: opened,
    stageAge,
    pending,
  };
}
