"use client";

import React from "react";

interface VegMarkerProps {
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly?: boolean;
  showText?: boolean;
}

/** Authentic Indian FSSAI-style square-dot veg / egg / non-veg marker + Jain pill. */
export function DietBadge({
  vegType,
  jainFriendly = false,
  showText = false,
}: VegMarkerProps) {
  const color =
    vegType === "veg"
      ? { border: "border-basil", dot: "bg-basil", label: "Veg", text: "text-basil" }
      : vegType === "egg"
        ? { border: "border-yolk", dot: "bg-yolk", label: "Egg", text: "text-yolk" }
        : {
            border: "border-crimson",
            dot: "bg-crimson",
            label: "Non-Veg",
            text: "text-crimson",
          };

  return (
    <span className="inline-flex items-center gap-1.5 shrink-0">
      <span
        className={`inline-flex h-4 w-4 items-center justify-center rounded-[3px] border-[1.5px] ${color.border}`}
        title={color.label}
        aria-label={color.label}
      >
        <span className={`h-2 w-2 rounded-full ${color.dot}`} />
      </span>
      {showText && (
        <span className={`text-[11px] font-semibold ${color.text}`}>
          {color.label}
        </span>
      )}
      {jainFriendly && (
        <span className="inline-flex items-center rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 text-[11px] font-semibold text-lotus">
          Jain
        </span>
      )}
    </span>
  );
}
