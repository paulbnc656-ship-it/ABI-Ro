
import {
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    LabelBuilder,
    TextDisplayBuilder,
    FileUploadBuilder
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
            .setTitle('Arena Breakout Verification');

        const notice = new TextDisplayBuilder()
            .setContent(
                'Introdu numele și ID-ul din joc. Nu trimite niciodată parola sau codul de autentificare.'
            );

        const gameId = new TextInputBuilder()
            .setCustomId('game_id')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Enter your game ID')
            .setMaxLength(100)
            .setRequired(true);

        const username = new TextInputBuilder()
            .setCustomId('game_username')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Enter your game username')
            .setMaxLength(100)
            .setRequired(true);

        const screenshot = new FileUploadBuilder()
            .setCustomId('verification_screenshot')
            .setMinValues(0)
            .setMaxValues(1)
            .setRequired(false);

        modal.addTextDisplayComponents(notice);

        modal.addLabelComponents(
            new LabelBuilder()
                .setLabel('ID de jucător Arena Breakout')
                .setTextInputComponent(gameId),

            new LabelBuilder()
                .setLabel('Numele din joc')
                .setTextInputComponent(username),

            new LabelBuilder()
                .setLabel('Captură de ecran din joc (opțională)')
                .setDescription('Încarcă o imagine cu profilul tău.')
                .setFileUploadComponent(screenshot)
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
