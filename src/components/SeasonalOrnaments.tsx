import React from 'react';
import type {Season} from '../utils/seasonalThemes';

type Placement = 'header' | 'dashboard' | 'button';

const ornaments = {
  christmas: {
    header: ['red-bauble', 'gold-star', 'green-bauble', 'candy-cane', 'gold-star'],
    dashboard: ['wreath', 'gold-star', 'candy-cane'],
    button: ['red-bauble'],
  },
  newYear: {
    header: ['fireworks', 'gold-star', 'gold-confetti'],
    dashboard: ['champagne', 'gold-confetti', 'fireworks'],
    button: ['gold-star'],
  },
  carnival: {
    header: ['carnival-feathers', 'carnival-mask', 'samba-drum'],
    dashboard: ['samba-drum', 'carnival-feathers'],
    button: ['carnival-mask'],
  },
  easter: {
    header: ['easter-egg', 'easter-bunny', 'easter-basket'],
    dashboard: ['easter-basket', 'easter-egg'],
    button: ['easter-bunny'],
  },
  june: {
    header: ['pennants', 'paper-lantern', 'straw-hat'],
    dashboard: ['straw-hat', 'corn', 'pennants'],
    button: ['paper-lantern'],
  },
  internal: {
    header: ['balloons', 'gift', 'party-streamers'],
    dashboard: ['party-streamers', 'balloons', 'gift'],
    button: ['gift'],
  },
} satisfies Record<Season, Record<Placement, string[]>>;

type Props = {season: Season; placement: Placement};

export function SeasonalOrnaments({season, placement}: Props) {
  const items = ornaments[season][placement];
  return (
    <span className={`ft-season-ornaments ft-season-ornaments--${placement}`} aria-hidden="true">
      {items.map((name, index) => (
        <span className="ft-season-ornament" key={index}>
          <img
            className={`ft-season-art ft-season-art--${name}`}
            src={`${import.meta.env.BASE_URL}seasonal/ornaments/${name}.webp`}
            alt=""
            width="48"
            height="48"
            draggable={false}
          />
        </span>
      ))}
    </span>
  );
}
