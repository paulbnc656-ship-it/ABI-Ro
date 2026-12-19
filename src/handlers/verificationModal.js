
import {
    EmbedBuilder,
    ChannelType,
    MessageFlags,
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} from 'discord.js';

import { logger } from '../utils/logger.js';

const CATEGORY_ID = '1583354960060354651';
const STAFF_ROLE_ID = '1583265534139572416';

export async function handleVerificationModal(interaction) {
    try {
        const username = interaction.fields.getTextInputValue('game_username').trim();
        const gameId = interaction.fields.getTextInputValue('game_id').trim();

        const uploadedFiles = interaction.fields.getUploadedFiles(
            'verification_screenshot'
        );

        const screenshot = uploadedFiles?.first() ?? null;

        await interaction.deferReply({
            flags: MessageFlags.Ephemeral
        });

        const guild = interaction.guild;

        if (!guild) {
            return interaction.editReply({
                content: 'Această cerere trebuie trimisă din server.'
            });
        }

        if (screenshot && !screenshot.contentType?.startsWith('image/')) {
            return interaction.editReply({
                content: 'Te rugăm să încarci doar o imagine pentru screenshot.'
            });
        }

        const category = await guild.channels.fetch(CATEGORY_ID);

        if (!category || category.type !== ChannelType.GuildCategory) {
            return interaction.editReply({
                content: 'Nu am putut găsi categoria ABI-VERIFY-ACC.'
            });
        }

        const staffRole = await guild.roles.fetch(STAFF_ROLE_ID);

        if (!staffRole) {
            return interaction.editReply({
                content: 'Nu am putut găsi rolul Staff.'
            });
        }

        const botMember = guild.members.me;

        if (!botMember) {
            return interaction.editReply({
                content: 'Nu am putut identifica botul în server.'
            });
        }

        let screenshotBuffer = null;

        if (screenshot) {
            const response = await fetch(screenshot.url);

            if (!response.ok) {
                return interaction.editReply({
                    content: 'Nu am putut prelua screenshot-ul. Încearcă din nou.'
                });
            }

            screenshotBuffer = Buffer.from(
                await response.arrayBuffer()
            );
        }

        const safeUsername = interaction.user.username
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, '-')
            .replace(/-+/g, '-')
            .slice(0, 70);

        const channel = await guild.channels.create({
            name: `verify-${safeUsername}`,
            type: ChannelType.GuildText,
            parent: CATEGORY_ID,
            topic: `Verification request for Discord user ${interaction.user.id}`,
            permissionOverwrites: [
                {
                    id: guild.roles.everyone.id,
                    deny: [PermissionFlagsBits.ViewChannel]
                },
                {
                    id: interaction.user.id,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory,
                        PermissionFlagsBits.AttachFiles,
                        PermissionFlagsBits.EmbedLinks
                    ]
                },
                {
                    id: STAFF_ROLE_ID,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory,
                        PermissionFlagsBits.AttachFiles
                    ]
                },
                {
                    id: botMember.id,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory,
                        PermissionFlagsBits.ManageChannels,
                        PermissionFlagsBits.EmbedLinks,
                        PermissionFlagsBits.AttachFiles
                    ]
                }
            ],
            reason: 'Game account verification request'
        });

        const embed = new EmbedBuilder()
            .setColor(0x8B1E2D)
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
                    value: '⏳ În așteptarea verificării Staff.',
                    inline: true
                }
            )
            .setTimestamp();

        if (screenshotBuffer) {
            embed.setImage(`attachment://${screenshot.name}`);
        }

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

        await channel.send({
            content:
                `${interaction.user}\n\n` +
                `<@&${STAFF_ROLE_ID}> Cerere nouă de verificare.`,
            embeds: [embed],
            components: [buttons],
            files: screenshotBuffer
                ? [{
                    attachment: screenshotBuffer,
                    name: screenshot.name
                }]
                : []
        });

        await interaction.editReply({
            content:
                `Cererea ta a fost trimisă cu succes!\n` +
                `Echipa Staff o va verifica aici: ${channel}`
        });

        logger.info('Verification request created', {
            guildId: guild.id,
            userId: interaction.user.id,
            channelId: channel.id,
            hasScreenshot: Boolean(screenshot)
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
