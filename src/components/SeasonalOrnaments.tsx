import React from 'react';
import type {Season} from '../utils/seasonalThemes';

const ornaments = {
  christmas: ['red-bauble', 'gold-star', 'green-bauble', 'gold-star', 'red-bauble'],
  newYear: ['fireworks', 'gold-star', 'fireworks'],
  carnival: ['carnival-mask', 'carnival-mask', 'carnival-mask'],
  easter: ['easter-egg', 'easter-egg', 'easter-egg'],
  june: ['pennants', 'paper-lantern', 'pennants'],
  internal: ['balloons', 'gold-star', 'balloons'],
} satisfies Record<Season, string[]>;

type Props = {season: Season; placement: 'header' | 'dashboard' | 'button'};

export function SeasonalOrnaments({season, placement}: Props) {
  const artwork = ornaments[season];
  const items = placement === 'button' ? artwork.slice(0, 1) : artwork;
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
