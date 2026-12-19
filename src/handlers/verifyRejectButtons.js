import { EmbedBuilder, ActionRowBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { InteractionHelper } from '../utils/interactionHelper.js';
import { handleInteractionError } from '../utils/errorHandler.js';
import { logger } from '../utils/logger.js';

export default {
    customId: 'verify_approve',

    async execute(interaction, client, args = []) {
        try {
            const targetUserId = args?.[0];

            const staffRoleId = process.env.VERIFY_STAFF_ROLE_ID;
            const isStaff =
                interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles) ||
                (staffRoleId && interaction.member?.roles?.cache?.has(staffRoleId));

            if (!isStaff) {
                return await InteractionHelper.safeReply(interaction, {
                    content: 'Nu ai permisiunea să procesezi cereri de verificare.',
                    flags: MessageFlags.Ephemeral
                });
            }

            const member = targetUserId
                ? await interaction.guild.members.fetch(targetUserId).catch(() => null)
                : null;

            let roleNote = '';
            const approvedRoleId = process.env.VERIFY_APPROVED_ROLE_ID;
            if (member && approvedRoleId) {
                const added = await member.roles.add(approvedRoleId).then(() => true).catch(() => false);
                if (!added) {
                    roleNote = ' (nu am putut adăuga rolul — verifică ierarhia botului)';
                }
            }

            const oldEmbed = interaction.message.embeds[0];
            const updatedEmbed = EmbedBuilder.from(oldEmbed)
                .setColor(0x22c55e)
                .spliceFields(-1, 1, {
                    name: 'Status',
                    value: `✅ Aprobat de ${interaction.user}${roleNote}`,
                    inline: true
                });

            const disabledRows = interaction.message.components.map((row) => {
                const newRow = ActionRowBuilder.from(row);
                newRow.components.forEach((btn) => btn.setDisabled(true));
                return newRow;
            });

            await interaction.update({ embeds: [updatedEmbed], components: disabledRows });

            if (member) {
                await member
                    .send(`Cererea ta de verificare pe **${interaction.guild.name}** a fost aprobată.`)
                    .catch(() => {});
            }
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
