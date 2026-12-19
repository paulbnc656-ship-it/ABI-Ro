import { MessageFlags } from 'discord.js';
import { verifyUser } from '../services/verificationService.js';
import { logger } from '../utils/logger.js';

export async function handleVerificationReview(interaction, client) {
    try {
        if (!interaction.inGuild()) {
            return interaction.reply({
                content: 'Această acțiune poate fi folosită doar pe server.',
                flags: MessageFlags.Ephemeral
            });
        }

        if (!interaction.memberPermissions?.has('ManageRoles')) {
            return interaction.reply({
                content: 'Nu ai permisiunea necesară pentru această acțiune.',
                flags: MessageFlags.Ephemeral
            });
        }

        const [action, userId] = interaction.customId.split(':');

        if (!userId || !['verification_approve', 'verification_reject'].includes(action)) {
            return interaction.reply({
                content: 'Cerere de verificare invalidă.',
                flags: MessageFlags.Ephemeral
            });
        }

        if (action === 'verification_approve') {
            const result = await verifyUser(
                client,
                interaction.guildId,
                userId,
                {
                    source: 'manual_approval',
                    moderatorId: interaction.user.id
                }
            );

            if (!result?.success) {
                return interaction.reply({
                    content: 'Nu am putut acorda rolul. Verifică logurile botului.',
                    flags: MessageFlags.Ephemeral
                });
            }

            await interaction.update({
                content: `Cerere aprobată de ${interaction.user}.`,
                embeds: interaction.message.embeds,
                components: []
            });

            logger.info('Verification request approved', {
                userId,
                moderatorId: interaction.user.id
            });

        } else {
            await interaction.update({
                content: `Cerere respinsă de ${interaction.user}.`,
                embeds: interaction.message.embeds,
                components: []
            });

            logger.info('Verification request rejected', {
                userId,
                moderatorId: interaction.user.id
            });
        }

    } catch (error) {
        logger.error('Error reviewing verification request:', error);

        if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({
                content: 'A apărut o eroare la procesarea cererii.',
                flags: MessageFlags.Ephemeral
            }).catch(() => {});
        }
    }
}

export default [
    {
        name: 'verification_approve',
        execute: handleVerificationReview
    },
    {
        name: 'verification_reject',
        execute: handleVerificationReview
    }
];
