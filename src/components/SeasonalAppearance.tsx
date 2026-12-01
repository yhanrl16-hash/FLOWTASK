import React, {useEffect, useState} from 'react';
import {saveSeasonSettings, watchSeasonSettings} from '../services/seasonalThemes';
import {SEASONS, SEASON_IDS, validSeasonPeriod, type Season, type SeasonSettings} from '../utils/seasonalThemes';

const preferenceKey = (uid: string) => 'flowtask_hide_seasonal_decorations_' + uid;

const emptySettings: SeasonSettings = {};

function readHidden(uid?: string) {
  try { return Boolean(uid && localStorage.getItem(preferenceKey(uid)) === '1'); }
  catch { return false; }
}

export function useSeasonalAppearance(uid?: string, listen = true) {
  const [shared, setShared] = useState<{
    uid: string;
    settings: SeasonSettings;
    connection: 'ready' | 'error';
  }>();
  const [preference, setPreference] = useState<{uid?: string; hidden: boolean}>();
  const hidden = preference?.uid === uid && preference ? preference.hidden : readHidden(uid);

  useEffect(() => {
    if (!uid || !listen) return;
    return watchSeasonSettings(settings => {
      setShared({uid, settings, connection: 'ready'});
    }, () => setShared({uid, settings: emptySettings, connection: 'error'}));
  }, [uid, listen]);

  function updateHidden(value: boolean) {
    setPreference({uid, hidden: value});
    if (!uid) return;
    try { localStorage.setItem(preferenceKey(uid), value ? '1' : '0'); }
    catch { /* The preference still applies for this session. */ }
  }

  const current = shared?.uid === uid ? shared : undefined;
  return {
    settings: current?.settings ?? emptySettings,
    connection: current?.connection ?? 'loading',
    hidden,
    updateHidden,
  };
}

type Props = {
  uid: string;
  isAdmin: boolean;
  active?: Season;
  appearance: ReturnType<typeof useSeasonalAppearance>;
};

export function SeasonalAppearance({uid, isAdmin, active, appearance}: Props) {
  const {settings, connection, hidden, updateHidden} = appearance;
  const [draft, setDraft] = useState<SeasonSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const values = draft ?? settings;
  const invalid = SEASON_IDS.some(id => values[id] && !validSeasonPeriod(values[id]));

  function update(id: Season, value: SeasonSettings[Season]) {
    setFeedback('');
    setDraft(previous => {
      const next = {...(previous ?? settings)};
      if (value === undefined) delete next[id];
      else next[id] = value;
      return next;
    });
  }

  async function save() {
    if (!isAdmin || !draft || invalid || saving || connection !== 'ready') return;
    setSaving(true);
    setFeedback('');
    try {
      await saveSeasonSettings(draft, uid);
      setDraft(null);
      setFeedback('Calendário sazonal salvo.');
    } catch {
      setFeedback('Não foi possível salvar o calendário sazonal. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl border bg-white p-5 space-y-4" aria-label="Temas sazonais">
      <h2 className="text-lg font-semibold">Temas sazonais</h2>
      <p className="text-sm">{active ? 'Tema do período: ' + SEASONS[active].label : 'Visual padrão'} · Horário de Brasília</p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={hidden} onChange={event => updateHidden(event.target.checked)} />
        Ocultar imagens de fundo sazonais neste navegador
      </label>
      {isAdmin && <>
        {connection === 'loading' && <p role="status" className="text-sm">Carregando calendário compartilhado…</p>}
        {connection === 'error' && <p role="status" className="text-sm">O calendário compartilhado está indisponível. Recarregue o FLOWTASK para tentar novamente.</p>}
        <form className="space-y-3" onSubmit={event => {event.preventDefault(); void save();}}>
          <fieldset className="space-y-3" disabled={saving || connection !== 'ready'}>
            <legend className="font-semibold">Calendário compartilhado</legend>
            <p className="text-sm">Datas personalizadas substituem o período padrão do tema e incluem o primeiro e o último dia.</p>
            {SEASON_IDS.map(id => {
              const value = values[id];
              return (
                <div key={id} className="flex flex-wrap items-end gap-2">
                  <label className="grid gap-1 text-sm">
                    {SEASONS[id].label}
                    <select className="rounded border px-2 py-1" value={value === false ? 'off' : value ? 'custom' : 'default'}
                      onChange={event => update(id, event.target.value === 'off' ? false : event.target.value === 'custom' ? {start: '', end: ''} : undefined)}>
                      <option value="default">{id === 'internal' ? 'Sem período' : 'Calendário automático'}</option>
                      <option value="custom">Datas personalizadas</option>
                      <option value="off">Desativado</option>
                    </select>
                  </label>
                  {value && <>
                    <label className="grid gap-1 text-sm">Início
                      <input className="rounded border px-2 py-1" type="date" value={value.start} required
                        onChange={event => update(id, {...value, start: event.target.value})} />
                    </label>
                    <label className="grid gap-1 text-sm">Fim
                      <input className="rounded border px-2 py-1" type="date" value={value.end} min={value.start || undefined} required
                        onChange={event => update(id, {...value, end: event.target.value})} />
                    </label>
                  </>}
                </div>
              );
            })}
            <button type="submit" disabled={!draft || invalid} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? 'Salvando…' : 'Salvar calendário'}
            </button>
          </fieldset>
          {feedback && <p role="status" className="text-sm">{feedback}</p>}
        </form>
      </>}
    </section>
  );
}
