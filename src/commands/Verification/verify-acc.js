import {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} from 'discord.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

export default {
    data: new SlashCommandBuilder()
        .setName('verify-acc')
        .setDescription('Trimite o cerere manuala de verificare a contului')
        .addStringOption((opt) =>
            opt.setName('nume')
                .setDescription('Numele din joc')
                .setRequired(true)
                .setMaxLength(64)
        )
        .addStringOption((opt) =>
            opt.setName('id')
                .setDescription('UID-ul contului din joc')
                .setRequired(true)
                .setMaxLength(64)
        )
        .addAttachmentOption((opt) =>
            opt.setName('poza')
                .setDescription('Poza directa cu profilul din joc')
                .setRequired(true)
        ),

    async execute(interaction) {
        const nume = interaction.options.getString('nume', true).trim();
        const uid = interaction.options.getString('id', true).trim();
        const poza = interaction.options.getAttachment('poza', true);

        if (!poza.contentType || !poza.contentType.startsWith('image/')) {
            return await InteractionHelper.safeReply(interaction, {
                content: 'Te rog ataseaza o imagine valida cu profilul din joc.',
                flags: MessageFlags.Ephemeral
            });
        }

        const staffChannelId = process.env.VERIFY_STAFF_CHANNEL_ID;
        const staffChannel = staffChannelId
            ? await interaction.guild.channels.fetch(staffChannelId).catch(() => null)
            : null;

        if (!staffChannel || !staffChannel.isTextBased()) {
            return await InteractionHelper.safeReply(interaction, {
                content: 'Canalul de verificare pentru staff nu este configurat corect.',
                flags: MessageFlags.Ephemeral
            });
        }

        const embed = new EmbedBuilder()
            .setTitle('Cerere verificare cont (manual)')
            .setColor(0xf59e0b)
            .addFields(
                { name: 'Utilizator Discord', value: `${interaction.user} (\`${interaction.user.id}\`)`, inline: false },
                { name: 'Nume in joc', value: `\`${nume}\``, inline: true },
                { name: 'UID', value: `\`${uid}\``, inline: true },
                { name: 'Status', value: 'In asteptare', inline: true }
            )
            .setImage(poza.url)
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`verify_approve:${interaction.user.id}`)
                .setLabel('Aproba')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId(`verify_reject:${interaction.user.id}`)
                .setLabel('Respinge')
                .setStyle(ButtonStyle.Danger)
        );

        await staffChannel.send({ embeds: [embed], components: [row] });

        return await InteractionHelper.safeReply(interaction, {
            content: 'Cererea ta a fost trimisa catre staff.',
            flags: MessageFlags.Ephemeral
        });
    }
};
