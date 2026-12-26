import type { Issue } from '../index.ts';

export const Report = ({ issues }: { issues: Issue[] }) => (
  <ul className='issues'>
    {issues.map((i) => (
      <li key={JSON.stringify(i)}>
        <strong>
          {i.severity === 'error' ? 'Error' : 'Warning'} {i.nodeId}
        </strong>{' '}
        {i.message}
        <code>{i.path}</code>
      </li>
    ))}
  </ul>
);
