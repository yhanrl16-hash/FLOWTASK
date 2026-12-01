import React from 'react';
import {createPortal} from 'react-dom';
import type {Season} from '../utils/seasonalThemes';

type Placement = 'top' | 'dashboard' | 'button';

const ornaments = {
  christmas: {
    top: ['red-bauble', 'gold-star', 'green-bauble', 'candy-cane', 'gold-star'],
    dashboard: ['wreath', 'gold-star', 'candy-cane'],
    button: ['red-bauble'],
  },
  newYear: {
    top: ['fireworks', 'gold-star', 'gold-confetti'],
    dashboard: ['champagne', 'gold-confetti', 'fireworks'],
    button: ['gold-star'],
  },
  carnival: {
    top: ['carnival-feathers', 'carnival-mask', 'samba-drum'],
    dashboard: ['samba-drum', 'carnival-feathers'],
    button: ['carnival-mask'],
  },
  easter: {
    top: ['easter-egg', 'easter-bunny', 'easter-basket'],
    dashboard: ['easter-basket', 'easter-egg'],
    button: ['easter-bunny'],
  },
  june: {
    top: ['pennants', 'paper-lantern', 'straw-hat'],
    dashboard: ['straw-hat', 'corn', 'pennants'],
    button: ['paper-lantern'],
  },
  internal: {
    top: ['balloons', 'gift', 'party-streamers'],
    dashboard: ['party-streamers', 'balloons', 'gift'],
    button: ['gift'],
  },
} satisfies Record<Season, Record<Placement, string[]>>;

type Props = {season: Season; placement: 'perimeter' | 'dashboard' | 'button'};

export function SeasonalOrnaments({season, placement}: Props) {
  const theme = ornaments[season];
  const renderArtwork = (items: string[]) => items.map((name, index) => (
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
  ));

  if (placement === 'perimeter') {
    if (typeof document === 'undefined') return null;
    return createPortal(
      <span className="ft-season-ornaments ft-season-perimeter" data-season={season} aria-hidden="true">
        <span className="ft-season-edge ft-season-edge--top">{renderArtwork(theme.top)}</span>
        <span className="ft-season-edge ft-season-edge--left">{renderArtwork(theme.dashboard.slice(0, 2))}</span>
        <span className="ft-season-edge ft-season-edge--right">{renderArtwork(theme.top.slice(0, 2))}</span>
        <span className="ft-season-edge ft-season-edge--bottom">{renderArtwork(theme.dashboard)}</span>
      </span>,
      document.body,
    );
  }

  return (
    <span className={`ft-season-ornaments ft-season-ornaments--${placement}`} aria-hidden="true">
      {renderArtwork(theme[placement])}
    </span>
  );
}
