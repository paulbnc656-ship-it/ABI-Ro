import {
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} from 'discord.js';

import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('verification')
        .setDescription('Publish the game account verification panel.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addStringOption(option =>
            option
                .setName('image')
                .setDescription('Optional image URL for the verification panel')
                .setRequired(false)
        ),

    category: 'Utility',

    async execute(interaction, config, client) {
        try {
            const image = interaction.options.getString('image');

            const embed = new EmbedBuilder()
                .setColor(0x3498DB)
                .setTitle('ABI-Ro | Account Verification')
                .setDescription(
                    'To receive access to the server, link your game account using the button below.\n\n' +
                    'Our staff team will manually review your verification request.'
                )
                .setFooter({
                    text: 'ABI-Ro Verification System'
                });

            if (image) {
                embed.setImage(image);
            }

            const button = new ButtonBuilder()
                .setCustomId('verification_request')
                .setLabel('Link game account')
                .setStyle(ButtonStyle.Primary);

            const row = new ActionRowBuilder()
                .addComponents(button);

            await InteractionHelper.safeDefer(interaction, {
                ephemeral: true
            });

            await interaction.channel.send({
                embeds: [embed],
                components: [row]
            });

            await InteractionHelper.safeEditReply(interaction, {
                content: 'Verification panel published successfully!'
            });

            logger.info('Verification panel published', {
                guildId: interaction.guildId,
                channelId: interaction.channelId
            });

        } catch (error) {
            logger.error('Error publishing verification panel:', error);

            await InteractionHelper.safeEditReply(interaction, {
                content: 'Could not publish the verification panel.'
            });
        }
    }
};
