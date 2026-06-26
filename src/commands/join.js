'use strict';

const { SlashCommandBuilder } = require('discord.js');
const store = require('../store');

const ROLE_NAMES = { 1: 'Safe Lane', 2: 'Mid', 3: 'Off Lane', 4: 'Soft Support', 5: 'Hard Support' };

module.exports = {
  data: new SlashCommandBuilder()
    .setName('join')
    .setDescription('Register for a workshop event')
    .addStringOption(opt =>
      opt.setName('event')
        .setDescription('Event name')
        .setRequired(true)
    )
    .addIntegerOption(opt =>
      opt.setName('mmr')
        .setDescription('Your current MMR')
        .setRequired(true)
        .setMinValue(0)
        .setMaxValue(20000)
    )
    .addStringOption(opt =>
      opt.setName('roles')
        .setDescription('Preferred roles, comma-separated (e.g. 4,5 or 1,2,3)')
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName('region')
        .setDescription('Your region')
        .setRequired(true)
        .addChoices(
          { name: 'NA – North America', value: 'NA' },
          { name: 'EU – Europe', value: 'EU' },
          { name: 'ANY – No preference', value: 'ANY' },
        )
    ),

  async execute(interaction) {
    const eventName = interaction.options.getString('event');
    const mmr = interaction.options.getInteger('mmr');
    const rolesStr = interaction.options.getString('roles');
    const region = interaction.options.getString('region');

    const roles = rolesStr.split(',').map(s => parseInt(s.trim(), 10));

    if (roles.some(r => isNaN(r) || r < 1 || r > 5)) {
      return interaction.reply({
        content: 'Invalid roles. Provide comma-separated numbers from 1–5 (e.g. `4,5` or `1,2,3`).',
        ephemeral: true,
      });
    }

    if (new Set(roles).size !== roles.length) {
      return interaction.reply({
        content: 'Duplicate role numbers detected. Each role should appear only once.',
        ephemeral: true,
      });
    }

    const player = {
      discordId: interaction.user.id,
      username: interaction.user.username,
      mmr,
      roles,
      region,
    };

    let event;
    try {
      event = store.addPlayer(eventName, player);
    } catch (err) {
      const msg = {
        EVENT_NOT_FOUND: `No open event named **${eventName}** found.`,
        EVENT_CLOSED: `**${eventName}** is no longer accepting registrations.`,
        ALREADY_JOINED: `You're already registered for **${eventName}**.`,
      }[err.code];
      return interaction.reply({ content: msg ?? err.message, ephemeral: true });
    }

    const roleDisplay = roles.map(r => `${r} (${ROLE_NAMES[r]})`).join(', ');

    return interaction.reply(
      `**Registered for ${eventName}!** 🎮\n` +
      `MMR: **${mmr}** · Roles: **${roleDisplay}** · Region: **${region}**\n` +
      `Players registered: **${event.players.length}**`
    );
  },
};
