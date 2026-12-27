import type { Layer, SceneNode } from './scene.ts';

export interface Animation {
  frames: string;
  origin:
    | { type: 'figma'; variants: string[]; duration: number; loop: boolean }
    | { type: 'plugin'; name: string; custom: boolean };
  timing: string;
}

export function isComponentDefinition(node: SceneNode) {
  for (let current: SceneNode | undefined = node; current; current = current.parent) {
    if (current.source.type === 'COMPONENT' || current.source.type === 'COMPONENT_SET') return true;
  }
  return false;
}

const easing = new Map([
  ['LINEAR', 'linear'],
  ['EASE_IN', 'ease-in'],
  ['EASE_OUT', 'ease-out'],
  ['EASE_IN_AND_OUT', 'ease-in-out']
]);

interface Step {
  curve: string;
  layer: Layer;
  time: number;
}

function timeline(start: Layer, index: Map<string, Layer>) {
  const steps: Step[] = [{ layer: start, time: 0, curve: 'linear' }];
  const seen = new Set<string>();
  let current = start;
  let time = 0;
  while (!seen.has(current.id)) {
    const interaction = current.interactions?.find(
      (item) => item.trigger?.type === 'AFTER_TIMEOUT'
    );
    if (!interaction) break;
    seen.add(current.id);
    const action = interaction.actions?.find((item) => item.navigation === 'CHANGE_TO');
    const next = action?.destinationId && index.get(action.destinationId);
    const transition = action?.transition;
    if (
      !next ||
      next.type !== 'COMPONENT' ||
      !action ||
      (transition && transition.type !== 'SMART_ANIMATE')
    )
      return;
    const delay = interaction.trigger?.timeout ?? 0;
    const duration = transition?.duration ?? 0;
    if (!Number.isFinite(delay) || delay < 0 || !Number.isFinite(duration) || duration < 0) return;
    time += delay;
    if (!duration && delay) steps[steps.length - 1].curve = 'step-end';
    if (delay && duration) steps.push({ layer: current, time, curve: 'linear' });
    if (duration)
      steps[steps.length - 1].curve = easing.get(transition?.easing?.type ?? '') ?? 'linear';
    time += duration;
    steps.push({ layer: next, time, curve: 'linear' });
    current = next;
  }
  const loop = current.id === start.id;
  if (!time || !Number.isFinite(time) || (!loop && seen.has(current.id))) return;

  const variants = steps
    .filter((step, i) => step.layer.id !== steps[i - 1]?.layer.id)
    .map((step) => step.layer.name);
  return { steps, loop, time, variants };
}

export function createVariantAnimator(index: Map<string, Layer>) {
  const cache = new Map<string, ReturnType<typeof timeline>>();
  return (node: SceneNode, start: Layer) => {
    if (!cache.has(start.id)) cache.set(start.id, timeline(start, index));
    const sequence = cache.get(start.id);
    if (!sequence) return;
    const { steps, loop, time, variants } = sequence;

    function apply(target: SceneNode, path: Step[]) {
      const first = path[0].layer;
      const fade = path.some(({ layer }) => (layer.opacity ?? 1) !== (first.opacity ?? 1));
      const spin = path.some(({ layer }) => (layer.rotation ?? 0) !== (first.rotation ?? 0));
      if (!target.animation && (fade || spin)) {
        let angle = 0;
        const frames = path.map(({ layer, time: at, curve }, i) => {
          const previous = path[Math.max(0, i - 1)].layer;
          const delta = (layer.rotation ?? 0) - (previous.rotation ?? 0);
          // Unwrap radians across the last quarter turn of a looping spinner.
          angle += Math.atan2(Math.sin(delta), Math.cos(delta));
          const declarations = [
            fade && `opacity: ${Number(layer.opacity ?? 1)};`,
            spin && `rotate: ${Number(((angle * 180) / Math.PI).toFixed(5))}deg;`,
            `animation-timing-function: ${curve};`
          ].filter(Boolean);
          return `${Number(((at / time) * 100).toFixed(6))}% { ${declarations.join(' ')} }`;
        });
        target.animation = {
          origin: { type: 'figma', variants, duration: time, loop },
          frames: frames.join(' '),
          timing: `${time}ms linear ${loop ? 'infinite' : 'forwards'}`
        };
      }
      for (const child of target.children) {
        const matched: Step[] = [];
        for (const step of path) {
          const layers = step.layer.children?.filter(
            (l) => l.name === child.source.name && l.type === child.source.type
          );
          if (layers?.length !== 1) break;
          matched.push({ ...step, layer: layers[0] });
        }
        if (matched.length === path.length) apply(child, matched);
      }
    }
    apply(node, steps);
  };
}
