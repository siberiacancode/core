import type { Issue } from '@/index';

interface ValidationReportProps {
  issues: Issue[];
}
export const ValidationReport = ({ issues }: ValidationReportProps) => (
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
