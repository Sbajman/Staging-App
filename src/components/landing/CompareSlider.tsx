"use client";

import { useState } from "react";

type Props = { before: string; after: string; alt: string; width: number; height: number };

/** Drag or use the arrow keys to compare the empty room with the staged one. */
export function CompareSlider({ before, after, alt, width, height }: Props) {
  const [split, setSplit] = useState(50);
  return (
    <figure className="lp-compare">
      <div className="lp-compare-frame" style={{ aspectRatio: `${width} / ${height}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={after} alt={`${alt}, staged`} width={width} height={height} loading="lazy" />
        <div className="lp-compare-before" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={before} alt={`${alt}, empty`} width={width} height={height} loading="lazy" />
        </div>
        <span className="lp-compare-line" style={{ left: `${split}%` }} aria-hidden="true">
          <span className="lp-compare-knob" />
        </span>
        <span className="lp-tag left" aria-hidden="true">Empty</span>
        <span className="lp-tag right" aria-hidden="true">Staged</span>
        <input
          className="lp-compare-range"
          type="range"
          min={0}
          max={100}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label="Compare empty and staged room"
        />
      </div>
    </figure>
  );
}
