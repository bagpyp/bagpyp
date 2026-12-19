'use client';

import React from 'react';

export interface VoicingSlot {
  stringGroup: number;
  position: number;
}

interface VoicingPositionSelectorProps {
  selected: VoicingSlot;
  onChange: (slot: VoicingSlot) => void;
}

export default function VoicingPositionSelector({
  selected,
  onChange,
}: VoicingPositionSelectorProps) {
  function move(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let { stringGroup, position } = selected;
    switch (event.key) {
      case 'ArrowUp': stringGroup--; break;
      case 'ArrowDown': stringGroup++; break;
      case 'ArrowLeft': position--; break;
      case 'ArrowRight': position++; break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (stringGroup < 0 || stringGroup > 3 || position < 0 || position > 3) return;
    onChange({ stringGroup, position });
    event.currentTarget.querySelectorAll('button')[stringGroup * 4 + position].focus();
  }

  return (
    <div role="group" aria-label="Voicing position" onKeyDown={move}
      className="inline-grid shrink-0 grid-cols-4 gap-1 min-[380px]:gap-1.5 lg:gap-1 p-1 rounded-md border border-slate-700 bg-slate-800">
      {[0, 1, 2, 3].map(stringGroup =>
        [0, 1, 2, 3].map(position => {
          const isSelected =
            selected.stringGroup === stringGroup &&
            selected.position === position;
          return (
            <button
              key={`${stringGroup}-${position}`}
              type="button"
              onClick={() => onChange({ stringGroup, position })}
              aria-label={`String group ${stringGroup + 1}, Position ${position + 1}`}
              aria-pressed={isSelected}
              tabIndex={isSelected ? 0 : -1}
              className={`h-6 w-6 min-[380px]:h-8 min-[380px]:w-8 lg:h-6 lg:w-6 rounded-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${
                isSelected
                  ? 'bg-primary-500 ring-1 ring-primary-300'
                  : 'bg-slate-900 hover:bg-slate-700'
              }`}
            />
          );
        }),
      )}
    </div>
  );
}
