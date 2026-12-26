
import {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelType
} from 'discord.js';

import { withErrorHandling, createError, ErrorTypes } from '../../utils/errorHandler.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { getGuildConfig, updateGuildConfig } from '../../services/config/guildConfig.js';

export default {
    data: new SlashCommandBuilder()
        .setName('abinews')
        .setDescription('Configure Arena Breakout: Infinite news')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand(subcommand =>
            subcommand
                .setName('channel')
                .setDescription('Set the channel for automatic ABI news')
                .addChannelOption(option =>
                    option
                        .setName('channel')
                        .setDescription('Channel where ABI news will be published')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true)
                )
        ),

    execute: withErrorHandling(async (interaction, config, client) => {
        const deferred = await InteractionHelper.safeDefer(interaction);
        if (!deferred) return;

        if (!interaction.guildId) {
            throw createError(
                'Guild required',
                ErrorTypes.VALIDATION,
                'Această comandă poate fi folosită doar pe un server.'
            );
        }

        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
            throw createError(
                'Permission denied',
                ErrorTypes.PERMISSION,
                'Nu ai permisiunea Manage Server pentru această comandă.'
            );
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand !== 'channel') return;

        const channel = interaction.options.getChannel('channel', true);

        if (channel.type !== ChannelType.GuildText) {
            throw createError(
                'Invalid channel',
                ErrorTypes.VALIDATION,
                'Alege un canal text obișnuit.'
            );
        }

        const botPermissions = channel.permissionsFor(client.user);

        if (
            !botPermissions?.has(PermissionFlagsBits.ViewChannel) ||
            !botPermissions?.has(PermissionFlagsBits.SendMessages) ||
            !botPermissions?.has(PermissionFlagsBits.EmbedLinks)
        ) {
            throw createError(
                'Missing channel permissions',
                ErrorTypes.PERMISSION,
                'TitanBot are nevoie de View Channel, Send Messages și Embed Links în canalul ales.'
            );
        }

        const currentConfig = await getGuildConfig(client, interaction.guildId);
        const currentNews = currentConfig?.abiNews || {};

        await updateGuildConfig(client, interaction.guildId, {
            abiNews: {
                ...currentNews,
                enabled: true,
                channelId: channel.id,
                lastPublishedId: currentNews.lastPublishedId ?? null
            }
        });

        logger.info('ABI News channel configured.', {
            guildId: interaction.guildId,
            channelId: channel.id,
            configuredBy: interaction.user.id
        });

        await InteractionHelper.safeEditReply(interaction, {
            content:
                `✅ **ABI News a fost activat!**\n\n` +
                `📢 Canal: ${channel}\n` +
                `⏱️ Verificare automată: la fiecare 10 minute.\n\n` +
                `Știrile noi vor fi publicate automat aici.`
        });
    }, { command: 'abinews' })
};
