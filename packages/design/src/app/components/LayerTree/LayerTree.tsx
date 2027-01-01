import { Button } from '@base-ui/react/button';
import { ChevronDown, ChevronRight, Eye, EyeOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { SceneNode } from '@/index';

import { LayerIcon } from '@/app/components/LayerIcon';

interface LayerTreeProps {
  flat: boolean;
  ids: string[];
  level: number;
  n: SceneNode;
  selected?: SceneNode;
  pick: (id: string, pan: boolean, add?: boolean) => void;
  toggleVisibility: (id: string) => void;
}
export const LayerTree = ({
  n,
  level,
  selected,
  ids,
  pick,
  flat,
  toggleVisibility
}: LayerTreeProps) => {
  const hidden = n.source.visible === false;
  const visibilityLabel = `${hidden ? 'Show' : 'Hide'} ${n.source.name}`;
  const [expanded, setExpanded] = useState(level === 0 && selected === n);
  const ref = useRef<HTMLDivElement>(null);
  const [previousSelection, setPreviousSelection] = useState<SceneNode>();
  if (previousSelection !== selected) {
    setPreviousSelection(selected);
    for (let parent = selected?.parent; parent; parent = parent.parent)
      if (parent === n) setExpanded(true);
  }
  useEffect(() => {
    if (n === selected) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [selected, n]);
  return (
    <>
      <div
        ref={ref}
        className={`row layer ${ids.includes(n.id) ? 'chosen' : ''}`}
        data-hidden={hidden || undefined}
        data-layer-id={n.id}
        style={{ paddingLeft: level * 14 }}
      >
        {!flat && n.children.length ? (
          <Button aria-label={`Expand ${n.source.name}`} onClick={() => setExpanded(!expanded)}>
            {expanded ? <ChevronDown /> : <ChevronRight />}
          </Button>
        ) : (
          <span className='indent' />
        )}
        <Button className='name' onClick={(e) => pick(n.id, true, e.shiftKey)}>
          <LayerIcon node={n} />
          <span>{n.source.name}</span>
        </Button>
        <Button
          aria-label={visibilityLabel}
          className='visibility'
          title={visibilityLabel}
          onClick={() => toggleVisibility(n.id)}
        >
          {hidden ? <EyeOff /> : <Eye />}
        </Button>
      </div>
      {expanded &&
        !flat &&
        n.children.map((child) => (
          <LayerTree
            key={child.id}
            n={child}
            {...{ selected, ids, pick, flat, toggleVisibility }}
            level={level + 1}
          />
        ))}
    </>
  );
};
