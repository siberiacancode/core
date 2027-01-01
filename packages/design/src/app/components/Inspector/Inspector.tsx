import { Button } from '@base-ui/react/button';
import { Copy, Frame, MessageSquare, Scan, Type } from 'lucide-react';

import type { Project, SceneNode } from '@/index';

import { LayerIcon } from '@/app/components/LayerIcon';
import { features } from '@/app/features';
import { IconButton } from '@/components/ui/icon-button';
import { isComponentDefinition } from '@/engine/animations';
import { gradient } from '@/engine/paints';

import { formatKeyframes } from './helpers';

interface InspectorProps {
  n: SceneNode;
  p: Project;
  comment: () => void;
  copy: (s: string) => void;
}
export const Inspector = ({ n, copy, p, comment }: InspectorProps) => {
  const s = n.source;
  const textStyleId = s.styles?.text;
  const textStyle = textStyleId && p.file.styles?.[textStyleId];
  const styleName = textStyle && typeof textStyle.name === 'string' && textStyle.name;
  const animation = n.animation;
  const origin = animation?.origin;
  const animationName = origin?.type === 'plugin' ? origin.name : 'motion';
  const keyframes = animation && formatKeyframes(animationName, animation.frames);
  const b = n.box;
  const fill = n.fill ?? gradient(s, b);
  const weights = s.individualStrokeWeights;
  const fmt = (n: number) => String(Math.round(n * 100) / 100);
  const row = (name: string, value?: number | string) =>
    value != null && (
      <Button className='prop' onClick={() => copy(String(value))}>
        <span>{name}</span>
        <code>{value}</code>
      </Button>
    );
  return (
    <>
      <section>
        <h3 className='name'>
          <LayerIcon node={n} />
          <span>{s.name}</span>
          {features.comments && (
            <IconButton title='Comment on layer' onClick={comment}>
              <MessageSquare />
            </IconButton>
          )}
        </h3>
        <small>
          {s.type} · {n.id}
        </small>
      </section>
      <section>
        <h3>
          Position <Scan />
        </h3>
        <div className='grid grid-cols-2 gap-2'>
          {row('X', fmt(b.x - (n.parent?.box.x ?? 0)))}
          {row('Y', fmt(b.y - (n.parent?.box.y ?? 0)))}
        </div>
      </section>
      <section>
        <h3>
          Layout <Frame />
        </h3>
        <div className='grid grid-cols-2 gap-2'>
          {row('W', fmt(b.width) + (s.layoutSizingHorizontal === 'HUG' ? ' Hug' : ''))}
          {row('H', fmt(b.height) + (s.layoutSizingVertical === 'HUG' ? ' Hug' : ''))}
        </div>
        {row('Direction', s.layoutMode)}
        {row('Gap', s.itemSpacing)}
        {s.paddingTop != null &&
          row('Padding', [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].join(' '))}
      </section>
      <section>
        <h3>Appearance</h3>
        {row('Opacity', `${fmt((s.opacity ?? 1) * 100)}%`)}
        {row('Radius', s.cornerRadius ?? 0)}
      </section>
      {animation && origin && keyframes && (
        <section>
          <h3>Animation</h3>
          {origin.type === 'figma' ? (
            <>
              {row('Source', 'Figma')}
              {row('Variants', origin.variants.join(' → '))}
              {row(origin.loop ? 'Cycle' : 'Duration', `${origin.duration} ms`)}
              {row('Repeat', origin.loop ? 'Infinite' : 'Once')}
            </>
          ) : (
            <>
              {row('Source', 'design-animations')}
              {row(origin.custom ? 'Custom' : 'Preset', origin.name)}
              <Button className='prop' onClick={() => copy(animation.timing)}>
                <span className='shrink-0'>Timing</span>
                <code className='block! min-w-0 truncate' title={animation.timing}>
                  {animation.timing}
                </code>
              </Button>
            </>
          )}
          {isComponentDefinition(n) && <small>Static here. Plays on instances.</small>}
          <details className='animation-frames'>
            <summary>CSS keyframes</summary>
            <Button
              aria-label='Copy CSS keyframes'
              className='prop'
              onClick={() => copy(keyframes)}
            >
              <code>{keyframes}</code>
              <Copy />
            </Button>
          </details>
        </section>
      )}
      {(s.style || textStyleId) && (
        <section>
          <h3>Typography</h3>
          {textStyleId ? (
            <Button
              className='prop fill'
              title={styleName ? `Copy text style · ${styleName}` : 'Copy text style ID'}
              onClick={() => copy(styleName || textStyleId)}
            >
              <Type className='shrink-0' />
              <strong className='mx-1 flex-1 text-left font-medium wrap-anywhere'>
                {styleName || `Missing style · ${textStyleId}`}
              </strong>
              <Copy className='shrink-0' />
            </Button>
          ) : (
            <p>No text style</p>
          )}
          {row('Font', s.style?.fontFamily)}
          {row('Size', s.style?.fontSize)}
          {row('Weight', s.style?.fontWeight)}
          {row('Line height', s.style?.lineHeightPx)}
          {s.style?.letterSpacing != null &&
            row('Letter spacing', `${fmt(s.style.letterSpacing)} px`)}
        </section>
      )}
      {fill && (
        <section>
          <h3>Fill</h3>
          <Button className='prop fill' onClick={() => copy(fill)}>
            <code>
              <em style={{ background: fill }} />
              {n.fill ?? 'Gradient'}
            </code>
            <Copy />
          </Button>
        </section>
      )}
      {n.stroke && (
        <section>
          <h3>Stroke</h3>
          {row('Color', n.stroke)}
          {weights
            ? row(
                'Top / Right / Bottom / Left',
                [weights.top, weights.right, weights.bottom, weights.left].join(' ')
              )
            : row('Width', s.strokeWeight)}
        </section>
      )}
      {!!Object.keys(n.bindings).length && (
        <section>
          <h3>Variables</h3>
          {Object.entries(n.bindings).map(([k, id]) => (
            <div key={k}>{row(k, p.meta.variables[id]?.name ?? id)}</div>
          ))}
        </section>
      )}
      {s.componentId && (
        <section>
          <h3>Instance</h3>
          {row('Component', s.componentId)}
          {Object.entries(s.componentProperties ?? {}).map(([k, v]) => (
            <div key={k}>{row(k, String(v.value))}</div>
          ))}
        </section>
      )}
    </>
  );
};
