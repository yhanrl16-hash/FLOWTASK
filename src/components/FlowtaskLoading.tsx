import React from 'react';
import {SeasonalOrnaments} from './SeasonalOrnaments';
import {useSeasonalAppearance} from './SeasonalAppearance';
import {activeSeason} from '../utils/seasonalThemes';
import {FlowtaskBrandMark} from './FlowtaskBrandMark';
import {HoloGlobe} from './holograms/HoloGlobe';

/** Shared holographic identity used whenever FLOWTASK is validating or loading. */
export function FlowtaskLoading({uid}: {uid?: string}) {
 const {hidden, settings} = useSeasonalAppearance(uid);
 const season = hidden ? undefined : activeSeason(new Date(), settings);
 return <div data-season={season} className="ft-loading-cube flex flex-col items-center justify-center gap-2" aria-label="FLOWTASK — carregando" role="status">
  <div className="flex w-full min-w-0 flex-col items-center gap-2" aria-hidden="true">
   <FlowtaskBrandMark size="lg" animated={false}/>
   <span className="ft-brand-wordmark text-[clamp(2rem,9vw,2.75rem)] [mask-position:center]"/>
  </div>
  {season && <div className="ft-season-lights" aria-hidden="true" />}
  {season && <SeasonalOrnaments season={season} placement="header" />}
  <div className="w-56 max-w-full aspect-square" aria-hidden="true">
   <HoloGlobe size={224} className="h-full w-full"/>
  </div>
 </div>;
}
