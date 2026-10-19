import React, { createContext, useContext, useState } from 'react';

type NewFeaturesState = { seen: string[]; dismiss: (id: string) => void };
const NewFeaturesContext = createContext<NewFeaturesState | null>(null);
const storageKey = (userId: string) => `flowtask:seen-features:v1:${userId}`;
function readSeen(userId: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) || '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch { return []; }
}
export function NewFeaturesProvider({ userId, children }: { userId: string; children: React.ReactNode }) {
  const [seen, setSeen] = useState(() => readSeen(userId));
  const dismiss = (id: string) => {
    const next = Array.from(new Set([...readSeen(userId), ...seen, id]));
    setSeen(next);
    try { localStorage.setItem(storageKey(userId), JSON.stringify(next)); } catch { /* Keep the dismissal for this session when storage is unavailable. */ }
  };
  return <NewFeaturesContext.Provider value={{ seen, dismiss }}>{children}</NewFeaturesContext.Provider>;
}
export function useNewFeatures() { return useContext(NewFeaturesContext); }

export function NewBadge({ feature, label, inline = false }: { feature: string; label: string; inline?: boolean }) {
  const state = useNewFeatures();
  if (!state || state.seen.includes(feature)) return null;
  const className = 'ml-2 inline-flex shrink-0 items-center rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 align-middle text-[9px] font-extrabold leading-none tracking-wide text-blue-700';
  // Inline labels live inside an existing button; its click also dismisses the feature.
  if (inline) return <span className={className} title={`Novidade: ${label}. Clique para ocultar NEW.`} onClick={() => state.dismiss(feature)}>NEW</span>;
  return <button type="button" className={`${className} cursor-pointer hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600`} title={`Novidade: ${label}. Clique para ocultar NEW.`} aria-label={`Ocultar NEW: ${label}`} onClick={event => { event.stopPropagation(); state.dismiss(feature); }}>NEW</button>;
}
