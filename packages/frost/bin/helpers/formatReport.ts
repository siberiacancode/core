import process from 'node:process';

import type { AnalysisReport } from '../../src';

import { severities } from '../../src';
import { color, highlightVersion, severityColor, updateColor } from './colors';

const formatUpdates = (freshness: AnalysisReport['freshness']) => {
  const groups = new Map<string, string[][]>();
  const header = [
    'Package',
    'Current',
    '',
    'Latest',
    'Type',
    'Age',
    'Recommended',
    'Range',
    'Patch',
    'Minor',
    'Wanted'
  ];

  const widths = header.map((label) => label.length);

  for (const item of freshness) {
    if (item.drift === 'none' && !item.deprecated && item.latestCompatible) continue;

    const highlight = updateColor[item.drift];
    const isUpdate = item.drift !== 'none' && item.drift !== 'other';

    for (const entry of item.declarations) {
      const row = [
        color.bold(item.name),
        color.dim(item.current),
        isUpdate ? highlight('→') : '',
        isUpdate ? highlightVersion(item.current, item.latest) : color.dim(item.latest),
        highlight(item.drift),
        color.dim(item.ageDays === null ? '-' : `${item.ageDays}d`),
        highlightVersion(item.current, entry.recommended),
        color.dim(entry.range ?? '-'),
        highlightVersion(item.current, item.patch),
        highlightVersion(item.current, item.minor),
        highlightVersion(item.current, entry.wanted)
      ];

      row.forEach((cell, index) => {
        widths[index] = Math.max(widths[index], color.strip(cell).length);
      });

      const rows = groups.get(entry.workspace) ?? [];
      rows.push(row);
      groups.set(entry.workspace, rows);
    }
  }

  if (!groups.size) return [];

  const columns = process.stdout.columns ?? Infinity;
  let visible = 0;
  let width = 0;

  for (const size of widths) {
    width += size + 2;

    // Keep the version transition together even on a narrow terminal.
    if (visible >= 4 && width > columns) break;

    visible++;
  }

  const formatRow = (row: string[]) =>
    `  ${row
      .slice(0, visible)
      .map((cell, index) => {
        const padding = ' '.repeat(widths[index] - color.strip(cell).length);

        return header[index] === 'Current' ? padding + cell : cell + padding;
      })
      .join('  ')
      .trimEnd()}`;

  const lines = [formatRow(header.map((label) => color.bold(label)))];

  for (const [workspace, rows] of groups) {
    const path = workspace === '.' ? 'package.json' : `${workspace}/package.json`;

    lines.push(`${color.cyan('❯')} ${color.dim(path)}`, ...rows.map(formatRow));
  }

  return lines;
};

export const formatReport = (report: AnalysisReport) => {
  const { project, summary, errors } = report;
  const { dependencies, freshness, vulnerabilities } = summary;

  const recommendations = {
    'update-direct': 'Update the direct dependency',
    'review-parent': 'Check for an update to the parent package',
    'review-or-replace': 'Review usage or replace this dependency'
  };

  const heading = (text: string) => `\n${color.cyan.bold(text)}`;

  const lines = [
    `${color.cyan.bold('❄ Frost')}   ${project.name}   ${color.dim(`${project.packageManager}   Node ${project.nodeVersion}`)}`,
    heading('Dependencies'),
    [
      `${dependencies.total} packages`,
      `${dependencies.direct} direct`,
      `${dependencies.transitive} transitive`,
      `${dependencies.duplicates} multiple versions`,
      `${dependencies.workspaces} workspaces`
    ].join('   '),
    heading(`Security · ${vulnerabilities.scanned}/${dependencies.total} scanned`),
    `${vulnerabilities.total} matches · ${vulnerabilities.uniqueAdvisories} unique advisories`,
    severities
      .map((level) => severityColor[level](`${vulnerabilities.severities[level]} ${level}`))
      .join('   '),
    heading(`Freshness · ${freshness.scanned}/${dependencies.direct} direct scanned`),
    [
      updateColor.major(`${freshness.major} major`),
      updateColor.minor(`${freshness.minor} minor`),
      updateColor.patch(`${freshness.patch} patch`),
      `${freshness.none} current`,
      `${freshness.other} other`,
      `${freshness.deprecated} deprecated`,
      `${freshness.libYear} libyears`
    ].join('   ')
  ];

  if (errors.length) lines.unshift(color.red.bold(`Incomplete report · ${errors.length} errors`));
  if (vulnerabilities.total) lines.push(heading('Advisories'));

  for (const item of report.vulnerabilities) {
    const identifiers = [item.id, ...item.aliases].join('  ');
    const severity = severityColor[item.severity](item.severity.toUpperCase());
    const fix = item.fixedVersion
      ? `${color.dim(item.version)} ${color.green('→')} ${color.green(item.fixedVersion)}`
      : color.yellow('no known fix');

    lines.push(
      '',
      `${severity}  ${color.bold(item.name)}@${item.version}  ${color.dim(identifiers)}`,
      `  ${item.summary ?? item.url}`,
      `  ${color.dim(item.path.join(' → '))}`,
      `  ${recommendations[item.recommendation]} · ${fix}`
    );
  }

  const updates = formatUpdates(report.freshness);
  if (updates.length) lines.push(heading('Updates'), ...updates);

  for (const item of report.freshness) {
    if (item.deprecated) lines.push(`${item.name} deprecated · ${item.deprecated}`);

    if (!item.latestCompatible)
      lines.push(`${item.name}@${item.latest} requires Node ${item.latestNode}`);
  }

  if (report.dependencies.duplicates.length) {
    lines.push(
      heading('Multiple versions'),
      ...report.dependencies.duplicates.map(
        (dep) => `${color.bold(dep.name)}  ${dep.versions.join(', ')}`
      )
    );
  }

  if (errors.length)
    lines.push(
      heading('Incomplete report'),
      ...errors.map((e) => `${e.source} · ${e.target} · ${e.message}`)
    );

  return lines.join('\n');
};
