import {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType
} from 'discord.js';

import { logger } from '../utils/logger.js';

const STAFF_CHANNEL_ID = '1583265674489364632';

export async function handleVerificationModal(interaction) {
    try {
        const username = interaction.fields.getTextInputValue('game_username');
        const gameId = interaction.fields.getTextInputValue('game_id');

        await interaction.deferReply({ ephemeral: true });

        const staffChannel = await interaction.guild.channels.fetch(STAFF_CHANNEL_ID);

        if (!staffChannel || !staffChannel.isTextBased()) {
            return interaction.editReply({
                content: 'Nu am putut găsi canalul staff-chat.'
            });
        }

        const thread = await staffChannel.threads.create({
            name: `verification-${interaction.user.username}`.slice(0, 100),
            type: ChannelType.PrivateThread,
            invitable: false,
            reason: 'Game account verification request'
        });

        await thread.members.add(interaction.user.id);

        const embed = new EmbedBuilder()
            .setColor(0x3498DB)
            .setTitle('New Game Account Verification')
            .addFields(
                { name: 'Discord user', value: `${interaction.user} (${interaction.user.id})` },
                { name: 'Game username', value: username },
                { name: 'Game ID', value: gameId },
                { name: 'Screenshot', value: 'Waiting for user upload' }
            )
            .setTimestamp();

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`verification_approve:${interaction.user.id}`)
                .setLabel('Approve')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId(`verification_reject:${interaction.user.id}`)
                .setLabel('Reject')
                .setStyle(ButtonStyle.Danger)
        );

        await thread.send({
            content: `${interaction.user} Te rugăm să încarci aici screenshot-ul profilului tău din joc.`,
            embeds: [embed],
            components: [buttons]
        });

        await interaction.editReply({
            content: `Cererea ta a fost trimisă! Încarcă screenshot-ul profilului în acest canal privat: ${thread}`
        });

        logger.info('Verification request created', {
            guildId: interaction.guildId,
            userId: interaction.user.id,
            threadId: thread.id
        });

    } catch (error) {
        logger.error('Error processing verification request:', error);

        if (interaction.deferred) {
            await interaction.editReply({
                content: 'A apărut o eroare la trimiterea cererii. Încearcă din nou.'
            }).catch(() => {});
        }
    }
}

export default {
    customId: 'verification_request_modal',
    execute: handleVerificationModal
};
