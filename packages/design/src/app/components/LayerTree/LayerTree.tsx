import { Button } from '@base-ui/react/button';
import { ChevronDown, ChevronRight, EyeOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { SceneNode } from '@/index';

import { renderLayerIcon } from '@/app/components/LayerIcon';

interface LayerTreeProps {
  flat: boolean;
  ids: string[];
  level: number;
  n: SceneNode;
  selected?: SceneNode;
  pick: (id: string, pan: boolean, add?: boolean) => void;
}
export const LayerTree = ({ n, level, selected, ids, pick, flat }: LayerTreeProps) => {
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
          {renderLayerIcon(n)}
          <span>{n.source.name}</span>
          {n.source.visible === false && <EyeOff />}
        </Button>
      </div>
      {expanded &&
        !flat &&
        n.children.map((child) => (
          <LayerTree
            key={child.id}
            n={child}
            {...{ selected, ids, pick, flat }}
            level={level + 1}
          />
        ))}
    </>
  );
};
