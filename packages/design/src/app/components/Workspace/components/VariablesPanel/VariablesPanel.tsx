import { Button } from '@base-ui/react/button';
import { Tabs } from '@base-ui/react/tabs';
import { SlidersHorizontal } from 'lucide-react';

import type { Variables } from '@/index';

import { EmptyState } from '@/app/components/EmptyState';
import { hex, resolveVariable } from '@/index';

interface VariablesPanelProps {
  meta: Variables;
  copy: (value: string) => void;
}

export const VariablesPanel = ({ meta, copy }: VariablesPanelProps) => {
  const collections = Object.values(meta.variableCollections);
  const variables = Object.values(meta.variables);
  return (
    <Tabs.Panel value='Variables'>
      {collections.map((collection) => {
        const rows = variables.filter((v) => v.variableCollectionId === collection.id);
        return (
          <section key={collection.id}>
            {!rows.length ? (
              <EmptyState
                hint='Add variables to this collection to see their values.'
                title={collection.name}
              />
            ) : (
              <div className='overflow-x-auto'>
                <table className='w-full text-left'>
                  <thead>
                    <tr>
                      <th className='pr-2 pb-2 font-semibold' scope='col'>
                        {collection.name}
                      </th>
                      {collection.modes.map((mode) => (
                        <th
                          key={mode.modeId}
                          className='px-1 pb-2 text-right font-medium'
                          scope='col'
                        >
                          {mode.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((variable) => (
                      <tr key={variable.id}>
                        <th
                          className='max-w-28 pr-2 font-normal wrap-anywhere text-(--muted)'
                          scope='row'
                        >
                          {variable.name}
                        </th>
                        {collection.modes.map((mode) => {
                          try {
                            const value = resolveVariable(meta, variable.id, {
                              [collection.id]: mode.modeId
                            });
                            const color = typeof value === 'object' ? hex(value) : undefined;
                            const text = color ?? String(value);
                            return (
                              <td key={mode.modeId} className='text-right'>
                                <Button
                                  aria-label={`Copy ${variable.name}, ${mode.name}: ${text}`}
                                  className='rounded-md px-1 py-2 hover:bg-(--soft)'
                                  title={text}
                                  onClick={() => copy(text)}
                                >
                                  <code className='whitespace-nowrap'>
                                    {color && <em style={{ background: color }} />}
                                    {text}
                                  </code>
                                </Button>
                              </td>
                            );
                          } catch (error) {
                            return (
                              <td key={mode.modeId} className='text-right' title={String(error)}>
                                —
                              </td>
                            );
                          }
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
      {!collections.length && (
        <EmptyState
          hint='Add a collection to variables.json to inspect its values.'
          icon={<SlidersHorizontal />}
          title='No variables yet'
        />
      )}
    </Tabs.Panel>
  );
};
