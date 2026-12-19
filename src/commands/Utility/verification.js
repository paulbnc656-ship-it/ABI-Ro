
import {
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} from 'discord.js';

import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';
import { patchGuildConfig } from '../../services/config/guildConfig.js';
import { fileURLToPath } from 'node:url';

const VERIFIED_ROLE_ID = '1583355208111493121';

const BANNER_PATH = fileURLToPath(
    new URL('../../../verification-banner.png', import.meta.url)
);

export default {
    data: new SlashCommandBuilder()
        .setName('verification')
        .setDescription('Publish the game account verification panel.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    category: 'Utility',

    async execute(interaction, config, client) {
        try {
            await InteractionHelper.safeDefer(interaction, {
                ephemeral: true
            });

            const verifiedRole = await interaction.guild.roles.fetch(
                VERIFIED_ROLE_ID
            );

            if (!verifiedRole) {
                return InteractionHelper.safeEditReply(interaction, {
                    content: 'Nu am găsit rolul ABI Verified. Verifică ID-ul rolului.'
                });
            }

            const botMember = interaction.guild.members.me;

            if (
                !botMember ||
                !botMember.permissions.has(PermissionFlagsBits.ManageRoles) ||
                verifiedRole.position >= botMember.roles.highest.position
            ) {
                return InteractionHelper.safeEditReply(interaction, {
                    content: 'Botul nu poate acorda rolul ABI Verified. Verifică permisiunea Manage Roles și poziția rolului botului.'
                });
            }

            await patchGuildConfig(client, interaction.guildId, {
                verification: {
                    enabled: true,
                    roleId: VERIFIED_ROLE_ID
                }
            });

            const embed = new EmbedBuilder()
                .setColor(0x3498DB)
                .setTitle('ABI-Ro | Account Verification')
                .setDescription(
                    'To receive access to the server, link your game account using the button below.\n\n' +
                    'Our staff team will manually review your verification request.'
                )
                .setImage('attachment://verification-banner.png')
                .setFooter({
                    text: 'ABI-Ro Verification System'
                });

            const button = new ButtonBuilder()
                .setCustomId('verification_request')
                .setLabel('Link game account')
                .setStyle(ButtonStyle.Primary);

            const row = new ActionRowBuilder()
                .addComponents(button);

            await interaction.channel.send({
                embeds: [embed],
                components: [row],
                files: [
                    {
                        attachment: BANNER_PATH,
                        name: 'verification-banner.png'
                    }
                ]
            });

            await InteractionHelper.safeEditReply(interaction, {
                content: 'Verification panel published successfully with the image!'
            });

            logger.info('Verification panel published', {
                guildId: interaction.guildId,
                channelId: interaction.channelId,
                verifiedRoleId: VERIFIED_ROLE_ID
            });

        } catch (error) {
            logger.error('Error publishing verification panel:', error);

            await InteractionHelper.safeEditReply(interaction, {
                content: 'Could not publish the verification panel. Check the bot logs.'
            });
        }
    }
};

