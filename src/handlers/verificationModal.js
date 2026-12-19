import {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    MessageFlags,
    PermissionFlagsBits
} from 'discord.js';

import { logger } from '../utils/logger.js';

const CATEGORY_ID = '1583354960060354651';
const STAFF_ROLE_ID = '1583265534139572416';

export async function handleVerificationModal(interaction) {
    try {
        const username = interaction.fields.getTextInputValue('game_username');
        const gameId = interaction.fields.getTextInputValue('game_id');

        await interaction.deferReply({
            flags: MessageFlags.Ephemeral
        });

        const guild = interaction.guild;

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

        await channel.send({
            content: `${interaction.user} Te rugăm să încarci screenshot-ul profilului tău din joc aici.`,
            embeds: [embed],
            components: [buttons]
        });

        await interaction.editReply({
            content: `Cererea ta a fost creată cu succes! Încarcă screenshot-ul profilului în canalul privat: ${channel}`
        });

        logger.info('Verification request created', {
            guildId: guild.id,
            userId: interaction.user.id,
            channelId: channel.id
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
