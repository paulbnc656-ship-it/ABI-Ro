import {
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ActionRowBuilder
} from 'discord.js';

import { logger } from '../utils/logger.js';

export async function handleVerificationButton(interaction) {
    try {
        if (!interaction.inGuild()) {
            return interaction.reply({
                content: 'This button can only be used in a server.',
                ephemeral: true
            });
        }

        const modal = new ModalBuilder()
            .setCustomId('verification_request_modal')
            .setTitle('Link Game Account');

        const username = new TextInputBuilder()
            .setCustomId('game_username')
            .setLabel('Your in-game username')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Enter your game username')
            .setRequired(true)
            .setMaxLength(100);

        const gameId = new TextInputBuilder()
            .setCustomId('game_id')
            .setLabel('Your in-game ID')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Enter your game ID')
            .setRequired(true)
            .setMaxLength(100);

        modal.addComponents(
            new ActionRowBuilder().addComponents(username),
            new ActionRowBuilder().addComponents(gameId)
        );

        await interaction.showModal(modal);

    } catch (error) {
        logger.error('Error opening verification modal:', error);
    }
}

export default {
    customId: 'verification_request',
    execute: handleVerificationButton
};
