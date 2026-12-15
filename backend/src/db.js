import fs from 'node:fs';
import path from 'node:path';
import { Sequelize } from 'sequelize';
import { config } from './config.js';

if (config.dbStorage !== ':memory:') {
  fs.mkdirSync(path.dirname(path.resolve(config.dbStorage)), { recursive: true });
}

export const sequelize = new Sequelize({
  dialect: 'sqlite', //utilizza il database SQLite
  storage: config.dbStorage, //percorso del file di database SQLite
  logging: false,
});
