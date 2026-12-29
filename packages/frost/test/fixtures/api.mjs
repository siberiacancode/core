import { once } from 'node:events';
import { createServer } from 'node:http';

export const createTestApi = async () => {
  const server = createServer(async (req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.url === '/lib') {
      res.end(
        JSON.stringify({
          'dist-tags': { latest: '2.0.0' },
          versions: {
            '1.0.0': {},
            '1.0.1': {},
            '1.1.0': {},
            '2.0.0': { engines: { node: '>=30' } }
          },
          time: {
            '1.0.0': '2020-01-01',
            '1.0.1': '2021-01-01',
            '1.1.0': new Date(Date.now() - 86400000).toISOString(),
            '2.0.0': '2024-01-01'
          }
        })
      );
    } else if (req.url === '/v1/querybatch') {
      let body = '';
      for await (const part of req) body += part;
      const { queries } = JSON.parse(body);
      const results = queries.map((q) => {
        if (q.package.name !== 'helper') return {};
        return q.page_token ? { vulns: [{ id: 'GHSA-test' }] } : { next_page_token: 'more' };
      });
      res.end(JSON.stringify({ results }));
    } else if (req.url === '/v1/vulns/GHSA-test') {
      res.end(
        JSON.stringify({
          id: 'GHSA-test',
          aliases: ['CVE-test'],
          database_specific: { severity: 'HIGH' },
          affected: [
            {
              package: { ecosystem: 'npm', name: 'helper' },
              ranges: [{ events: [{ fixed: '1.0.2' }] }]
            }
          ]
        })
      );
    } else {
      res.statusCode = 404;
      res.end('{}');
    }
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing port');
  const baseURL = `http://127.0.0.1:${address.port}`;
  return {
    registry: baseURL,
    osvUrl: baseURL,
    close: () => new Promise((resolve) => server.close(() => resolve()))
  };
};
