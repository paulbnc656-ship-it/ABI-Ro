import { EmbedBuilder, ActionRowBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

export default {
    customId: 'verify_reject',

    async execute(interaction, client, args) {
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

        const oldEmbed = interaction.message.embeds[0];
        const updatedEmbed = EmbedBuilder.from(oldEmbed)
            .setColor(0xef4444)
            .spliceFields(-1, 1, {
                name: 'Status',
                value: ❌ Respins de ${interaction.user},
                inline: true
            });

        const disabledRows = interaction.message.components.map((row) => {
            const newRow = ActionRowBuilder.from(row);
            newRow.components.forEach((btn) => btn.setDisabled(true));
            return newRow;
        });

        await interaction.update({ embeds: [updatedEmbed], components: disabledRows });

        if (targetUserId) {
            const member = await interaction.guild.members.fetch(targetUserId).catch(() => null);
            if (member) {
                await member
                    .send(Cererea ta de verificare pe **${interaction.guild.name}** a fost respinsă.)
                    .catch(() => {});
            }
        }
    }
};
