'use strict';

const { SlashCommandBuilder } = require('discord.js');
const store = require('../store');
const { groupPlayers } = require('../grouping');

const ROLE_SHORT = { 1: 'Safe', 2: 'Mid', 3: 'Off', 4: 'SoftSup', 5: 'HardSup' };

module.exports = {
  data: new SlashCommandBuilder()
    .setName('start')
    .setDescription('Close registration and split players into groups')
    .addStringOption(opt =>
      opt.setName('event')
        .setDescription('Event name')
        .setRequired(true)
    )
    .addIntegerOption(opt =>
      opt.setName('group_size')
        .setDescription('Players per group')
        .setRequired(true)
        .addChoices(
          { name: '2 (1 core + 1 support)', value: 2 },
          { name: '4 (2 cores + 2 supports)', value: 4 },
        )
    ),

  async execute(interaction) {
    if (!interaction.member?.permissions.has('ManageGuild')) {
      return interaction.reply({
        content: 'You need the **Manage Server** permission to start events.',
        ephemeral: true,
      });
    }

    const eventName = interaction.options.getString('event');
    const groupSize = interaction.options.getInteger('group_size');

    // Validate state before committing
    const event = store.getEvent(eventName);
    if (!event) {
      return interaction.reply({ content: `No event named **${eventName}** found.`, ephemeral: true });
    }
    if (event.status !== 'open') {
      return interaction.reply({ content: `**${eventName}** has already been started.`, ephemeral: true });
    }
    if (event.players.length < groupSize) {
      return interaction.reply({
        content: `Not enough players. Need at least **${groupSize}** registered to start.`,
        ephemeral: true,
      });
    }

    await interaction.deferReply();

    store.startEvent(eventName);

    const { groups, unplaced } = groupPlayers(event.players, groupSize);

    const formatPlayer = p =>
      `  <@${p.discordId}> · MMR: **${p.mmr}** · Roles: ${p.roles.map(r => ROLE_SHORT[r]).join('/')} · ${p.region}`;

    const lines = [`**${eventName} — Groups (size ${groupSize})**\n`];

    if (groups.length === 0) {
      lines.push('⚠️ No groups could be formed. Check that there are enough cores and supports in the same region.');
    } else {
      groups.forEach((group, i) => {
        lines.push(`**Group ${i + 1}**`);
        group.forEach(p => lines.push(formatPlayer(p)));
        lines.push('');
      });
    }

    if (unplaced.length > 0) {
      lines.push('**⚠️ Unplaced Players** (could not be balanced into a complete group)');
      unplaced.forEach(p => lines.push(formatPlayer(p)));
    }

    // Send output, splitting into multiple messages if over Discord's 2000-char limit
    const fullMessage = lines.join('\n');
    if (fullMessage.length <= 2000) {
      return interaction.editReply(fullMessage);
    }

    const chunks = [];
    let current = '';
    for (const line of lines) {
      if ((current + '\n' + line).length > 1900) {
        chunks.push(current);
        current = line;
      } else {
        current = current ? current + '\n' + line : line;
      }
    }
    if (current) chunks.push(current);

    await interaction.editReply(chunks[0]);
    for (const chunk of chunks.slice(1)) {
      await interaction.followUp(chunk);
    }
  },
};
