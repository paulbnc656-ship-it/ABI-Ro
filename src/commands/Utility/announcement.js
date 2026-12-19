
import {
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder
} from 'discord.js';

import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('announcement')
        .setDescription('Send an announcement to a selected channel.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addChannelOption(option =>
            option
                .setName('channel')
                .setDescription('Channel where the announcement will be sent')
                .setRequired(true)
        )
        .addStringOption(option =>
            option
                .setName('message')
                .setDescription('Announcement message')
                .setRequired(true)
                .setMaxLength(4000)
        ),

    category: 'Utility',

    async execute(interaction) {
        try {
            await InteractionHelper.safeDefer(interaction, {
                ephemeral: true
            });

            const channel = interaction.options.getChannel('channel');
            const announcement = interaction.options.getString('message');

            if (!channel || !channel.isTextBased() || !channel.send) {
                return InteractionHelper.safeEditReply(interaction, {
                    content: '❌ Please select a valid text channel.'
                });
            }

            const embed = new EmbedBuilder()
                .setColor(0x3498DB)
                .setDescription(announcement)
                .setFooter({
                    text: `Announcement by ${interaction.user.username}`
                })
                .setTimestamp();

            const message = await channel.send({
                embeds: [embed]
            });

            logger.info('Announcement sent successfully', {
                userId: interaction.user.id,
                guildId: interaction.guildId,
                channelId: channel.id,
                messageId: message.id
            });

            await InteractionHelper.safeEditReply(interaction, {
                content: `✅ Announcement sent successfully to ${channel}.`
            });

        } catch (error) {
            logger.error('Announcement command failed', {
                error: error.message,
                userId: interaction.user.id,
                guildId: interaction.guildId
            });

            await InteractionHelper.safeEditReply(interaction, {
                content: '❌ An error occurred while sending the announcement.'
            });
        }
    }
};
