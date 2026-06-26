'use strict';

const { SlashCommandBuilder } = require('discord.js');
const store = require('../store');

const VALID_NAME = /^[a-zA-Z0-9_-]{1,50}$/;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('create')
    .setDescription('Create a new workshop event')
    .addStringOption(opt =>
      opt.setName('name')
        .setDescription('Event name (letters, numbers, underscores, hyphens; max 50 chars)')
        .setRequired(true)
    ),

  async execute(interaction) {
    if (!interaction.member?.permissions.has('ManageGuild')) {
      return interaction.reply({
        content: 'You need the **Manage Server** permission to create events.',
        ephemeral: true,
      });
    }

    const name = interaction.options.getString('name');

    if (!VALID_NAME.test(name)) {
      return interaction.reply({
        content: 'Invalid name. Use only letters, numbers, underscores and hyphens (max 50 chars).',
        ephemeral: true,
      });
    }

    try {
      store.createEvent(name);
    } catch (err) {
      if (err.code === 'EVENT_EXISTS') {
        return interaction.reply({
          content: `An event named **${name}** already exists.`,
          ephemeral: true,
        });
      }
      throw err;
    }

    return interaction.reply(
      `**Event created: ${name}** ✅\n\n` +
      `Join with:\n` +
      `\`/join event:${name} mmr:<your MMR> roles:<comma-separated 1-5> region:<NA|EU|ANY>\`\n\n` +
      `**Roles:** 1 = Safe Lane · 2 = Mid · 3 = Off Lane · 4 = Soft Support · 5 = Hard Support\n` +
      `**Region:** NA (North America) · EU (Europe) · ANY (no preference)\n\n` +
      `When ready: \`/start event:${name} group_size:<2 or 4>\``
    );
  },
};
