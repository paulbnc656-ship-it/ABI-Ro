
import {
    EmbedBuilder,
    ActionRowBuilder,
    MessageFlags
} from 'discord.js';

import { InteractionHelper } from '../utils/interactionHelper.js';
import { handleInteractionError } from '../utils/errorHandler.js';
import { logger } from '../utils/logger.js';
import { verifyUser } from '../services/verificationService.js';

const STAFF_ROLE_ID = '1583265534139572416';

export default {
    customId: 'verify_approve',

    async execute(interaction, client, args = []) {
        try {
            const targetUserId = args?.[0];

            const isStaff =
                interaction.member?.roles?.cache?.has(STAFF_ROLE_ID);

            if (!isStaff) {
                return InteractionHelper.safeReply(interaction, {
                    content: 'Nu ai permisiunea să aprobi cereri de verificare.',
                    flags: MessageFlags.Ephemeral
                });
            }

            if (!targetUserId) {
                return InteractionHelper.safeReply(interaction, {
                    content: 'Nu am găsit ID-ul utilizatorului.',
                    flags: MessageFlags.Ephemeral
                });
            }

            const oldEmbed = interaction.message.embeds[0];

            if (!oldEmbed) {
                return InteractionHelper.safeReply(interaction, {
                    content: 'Nu am găsit detaliile cererii.',
                    flags: MessageFlags.Ephemeral
                });
            }

            const statusField = oldEmbed.fields?.find(
                field => field.name === 'Status'
            );

            const statusText = statusField?.value?.toLowerCase() || '';

            if (!statusText.includes('așteptarea verificării staff')) {
                return InteractionHelper.safeReply(interaction, {
                    content: 'Această cerere a fost deja procesată sau nu este pregătită pentru aprobare.',
                    flags: MessageFlags.Ephemeral
                });
            }

            const result = await verifyUser(
                client,
                interaction.guildId,
                targetUserId,
                {
                    source: 'manual_approval',
                    moderatorId: interaction.user.id
                }
            );

            if (!['verified', 'already_verified'].includes(result?.status)) {
                return InteractionHelper.safeReply(interaction, {
                    content: 'Nu am putut acorda rolul. Verifică logurile botului.',
                    flags: MessageFlags.Ephemeral
                });
            }

            const updatedEmbed = EmbedBuilder.from(oldEmbed)
                .setColor(0x22c55e)
                .spliceFields(-1, 1, {
                    name: 'Status',
                    value: `✅ Aprobat de ${interaction.user}`,
                    inline: true
                });

            const disabledRows = interaction.message.components.map(row => {
                const newRow = ActionRowBuilder.from(row);
                newRow.components.forEach(button => button.setDisabled(true));
                return newRow;
            });

            await interaction.update({
                embeds: [updatedEmbed],
                components: disabledRows
            });

            const member = await interaction.guild.members
                .fetch(targetUserId)
                .catch(() => null);

            if (member) {
                await member.send(
                    `Cererea ta de verificare pe **${interaction.guild.name}** a fost aprobată.`
                ).catch(() => {});
            }

            logger.info('Verification request approved', {
                userId: targetUserId,
                moderatorId: interaction.user.id
            });

        } catch (error) {
            logger.error('Error in verify_approve button handler', {
                error: error.message,
                guildId: interaction.guild?.id,
                userId: interaction.user.id
            });

            await handleInteractionError(interaction, error, {
                command: 'verify_approve',
                action: 'verification'
            });
        }
    }
};
