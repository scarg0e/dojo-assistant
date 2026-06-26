'use strict';

require('dotenv').config();
const { REST, Routes } = require('discord.js');

const create = require('./src/commands/create');
const join = require('./src/commands/join');
const start = require('./src/commands/start');

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;

if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error('ERROR: Missing DISCORD_TOKEN, CLIENT_ID, or GUILD_ID in your .env file');
  process.exit(1);
}

const rest = new REST().setToken(DISCORD_TOKEN);

(async () => {
  try {
    console.log('Deploying slash commands to guild...');
    const data = await rest.put(
      Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
      { body: [create.data.toJSON(), join.data.toJSON(), start.data.toJSON()] }
    );
    console.log(`Done! Registered ${data.length} command(s).`);
  } catch (err) {
    console.error(err);
  }
})();
