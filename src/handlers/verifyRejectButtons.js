
import {
    EmbedBuilder,
    ActionRowBuilder,
    MessageFlags,
    PermissionFlagsBits
} from 'discord.js';

import { InteractionHelper } from '../utils/interactionHelper.js';
import { handleInteractionError } from '../utils/errorHandler.js';
import { logger } from '../utils/logger.js';

export default {
    customId: 'verify_reject',

    async execute(interaction, client, args = []) {
        try {
            const targetUserId = args?.[0];

            const staffRoleId = process.env.VERIFY_STAFF_ROLE_ID;

            const isStaff =
                interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles) ||
                (staffRoleId && interaction.member?.roles?.cache?.has(staffRoleId));

            if (!isStaff) {
                return InteractionHelper.safeReply(interaction, {
                    content: 'Nu ai permisiunea să respingi cereri de verificare.',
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

            const updatedEmbed = EmbedBuilder.from(oldEmbed)
                .setColor(0xef4444)
                .spliceFields(-1, 1, {
                    name: 'Status',
                    value: `❌ Respins de ${interaction.user}`,
                    inline: true
                });

            const disabledRows = interaction.message.components.map((row) => {
                const newRow = ActionRowBuilder.from(row);
                newRow.components.forEach((btn) => btn.setDisabled(true));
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
                    `Cererea ta de verificare pe **${interaction.guild.name}** a fost respinsă.`
                ).catch(() => {});
            }

            logger.info('Verification request rejected', {
                userId: targetUserId,
                moderatorId: interaction.user.id
            });

        } catch (error) {
            logger.error('Error in verify_reject button handler', {
                error: error.message,
                guildId: interaction.guild?.id,
                userId: interaction.user.id
            });

            await handleInteractionError(interaction, error, {
                command: 'verify_reject',
                action: 'verification'
            });
        }
    }
};
