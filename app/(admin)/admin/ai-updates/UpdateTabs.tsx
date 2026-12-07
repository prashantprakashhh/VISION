"use client";

import { useState, type ReactNode } from "react";

interface Tab {
  id: string;
  label: string;
  count: number;
  panel: ReactNode;
}

export function UpdateTabs({ tabs }: { tabs: Tab[] }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const current = tabs.find((tab) => tab.id === active) ?? tabs[0];

  return (
    <div className="space-y-4">
      <div className="max-w-full overflow-x-auto">
        <div className="segmented" role="tablist" aria-label="Update status">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={tab.id === current?.id}
              aria-controls={`panel-${tab.id}`}
              data-active={tab.id === current?.id}
              onClick={() => setActive(tab.id)}
              className="whitespace-nowrap"
            >
              {tab.label} <span className="tabular text-white/40">{tab.count}</span>
            </button>
          ))}
        </div>
      </div>
      {current ? (
        <div role="tabpanel" id={`panel-${current.id}`} aria-labelledby={`tab-${current.id}`}>
          {current.panel}
        </div>
      ) : null}
    </div>
  );
}
