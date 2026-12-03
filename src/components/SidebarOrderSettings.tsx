import React from 'react';
import {ArrowDown, ArrowUp} from 'lucide-react';
import {getPrimaryNavigationItems} from './Sidebar';
import {primaryNavigationOrder} from '../utils/navigationStudio';
import {type SidebarOrder} from '../utils/sidebarOrder';
import type {Stage} from '../types';

interface Props {
  stages: Stage[];
  order: SidebarOrder;
  onChange: (order: SidebarOrder) => boolean;
}

export function SidebarOrderSettings({stages, order, onChange}: Props) {
  const [notice, setNotice] = React.useState('');
  const apply = (next: SidebarOrder) => {
    setNotice(onChange(next) ? 'Ordem do menu atualizada.' : 'Não foi possível salvar a ordem neste navegador.');
  };
  const catalog=getPrimaryNavigationItems();
  const groups = [{key:'main',label:'Abas principais',items:primaryNavigationOrder(order.main).map(id=>catalog.find(item=>item.id===id)!)}] as const;

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="text-lg font-bold">Ordem do menu lateral</h2>
        <p className="text-sm text-slate-600">Use as setas para mover as guias. A ordem é salva automaticamente para sua conta neste navegador.</p>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {groups.map(({key, label, items}) => (
          <div key={key}>
            <h3 className="mb-2 font-semibold">{label}</h3>
            <ol className="divide-y rounded-lg border">
              {items.map((item, index) => {
                const move = (direction: number) => {
                  const ids = items.map(entry => entry.id);
                  const destination = index + direction;
                  [ids[index], ids[destination]] = [ids[destination], ids[index]];
                  apply({...order, [key]: ids});
                };
                return (
                  <li key={item.id} className="flex items-center justify-between gap-2 px-3 py-1">
                    <span className="min-w-0 break-words text-sm">{item.label}</span>
                    <div className="flex shrink-0 gap-1">
                      <button type="button" aria-label={`Subir ${item.label}`} disabled={index <= 1}
                        onClick={() => move(-1)} className="rounded border p-2 disabled:opacity-30">
                        <ArrowUp className="size-4" aria-hidden="true" />
                      </button>
                      <button type="button" aria-label={`Descer ${item.label}`} disabled={index === 0 || index === items.length - 1}
                        onClick={() => move(1)} className="rounded border p-2 disabled:opacity-30">
                        <ArrowDown className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="rounded-lg border px-3 py-2 text-sm font-semibold" onClick={() => apply({})}>
          Restaurar ordem padrão
        </button>
        <span role="status" className="text-sm">{notice}</span>
      </div>
    </section>
  );
}
