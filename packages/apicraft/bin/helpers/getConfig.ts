import { cosmiconfig } from 'cosmiconfig';
import process from 'node:process';

export const getConfig = async (path?: string): Promise<unknown> => {
  const explorer = cosmiconfig('apicraft', {
    searchPlaces: ['apicraft.config.js', 'apicraft.config.ts']
  });

  try {
    const result = await (path ? explorer.load(path) : explorer.search());
    if (!result) throw new Error('ApiCraft configuration file not found');
    return result.config;
  } catch (error) {
    throw new Error(`Error loading configuration file in ${process.cwd()}. Error - ${error}`);
  }
};
