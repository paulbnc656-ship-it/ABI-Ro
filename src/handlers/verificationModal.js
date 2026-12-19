import {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    MessageFlags
} from 'discord.js';

import { logger } from '../utils/logger.js';

const STAFF_CHANNEL_ID = '1583265674489364632';
const STAFF_ROLE_ID = '1583265534139572416';

export async function handleVerificationModal(interaction) {
    try {
        const username = interaction.fields.getTextInputValue('game_username');
        const gameId = interaction.fields.getTextInputValue('game_id');

        await interaction.deferReply({
            flags: MessageFlags.Ephemeral
        });

        const staffChannel = await interaction.guild.channels.fetch(STAFF_CHANNEL_ID);

        if (!staffChannel || !staffChannel.isTextBased() || !staffChannel.threads) {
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

        // Adaugă utilizatorul care solicită verificarea.
        await thread.members.add(interaction.user.id);

        // Adaugă moderatorii care au rolul staff.
        const staffRole = await interaction.guild.roles.fetch(STAFF_ROLE_ID);

        if (staffRole) {
            const staffMembers = await interaction.guild.members.fetch();

            const moderators = staffMembers.filter(member =>
                member.roles.cache.has(STAFF_ROLE_ID)
            );

            for (const moderator of moderators.values()) {
                await thread.members.add(moderator.id).catch(error => {
                    logger.warn('Could not add moderator to verification thread', {
                        moderatorId: moderator.id,
                        error: error.message
                    });
                });
            }
        }

        const embed = new EmbedBuilder()
            .setColor(0x3498DB)
            .setTitle('New Game Account Verification')
            .addFields(
                {
                    name: 'Discord user',
                    value: `${interaction.user} (${interaction.user.id})`
                },
                {
                    name: 'Game username',
                    value: username
                },
                {
                    name: 'Game ID',
                    value: gameId
                },
                {
                    name: 'Status',
                    value: '⏳ În așteptarea verificării screenshot-ului',
                    inline: true
                }
            )
            .setTimestamp();

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`verify_approve:${interaction.user.id}`)
                .setLabel('Approve')
                .setStyle(ButtonStyle.Success),

            new ButtonBuilder()
                .setCustomId(`verify_reject:${interaction.user.id}`)
                .setLabel('Reject')
                .setStyle(ButtonStyle.Danger)
        );

        await thread.send({
            content: `${interaction.user} Te rugăm să încarci screenshot-ul profilului tău din joc aici.`,
            embeds: [embed],
            components: [buttons]
        });

        await interaction.editReply({
            content: `Cererea ta a fost creată! Încarcă screenshot-ul profilului în acest canal privat: ${thread}`
        });

        logger.info('Verification request created', {
            guildId: interaction.guildId,
            userId: interaction.user.id,
            threadId: thread.id
        });

    } catch (error) {
        logger.error('Error processing verification request:', error);

        if (interaction.deferred || interaction.replied) {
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
