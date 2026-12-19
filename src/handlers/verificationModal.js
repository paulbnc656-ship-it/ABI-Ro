
import {
    EmbedBuilder,
    MessageFlags,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} from 'discord.js';

import { logger } from '../utils/logger.js';

const STAFF_CHANNEL_ID = '1583875646663434291';
const STAFF_ROLE_ID = '1583265534139572416';

export async function handleVerificationModal(interaction) {
    try {
        const username = interaction.fields
            .getTextInputValue('game_username')
            .trim();

        const gameId = interaction.fields
            .getTextInputValue('game_id')
            .trim();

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

        const staffChannel = await guild.channels.fetch(STAFF_CHANNEL_ID);

        if (!staffChannel || !staffChannel.isTextBased() || !staffChannel.send) {
            return interaction.editReply({
                content: 'Nu am putut găsi canalul Staff configurat.'
            });
        }

        const staffRole = await guild.roles.fetch(STAFF_ROLE_ID);

        if (!staffRole) {
            return interaction.editReply({
                content: 'Nu am putut găsi rolul Staff.'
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

        const message = await staffChannel.send({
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
                'Cererea ta a fost trimisă cu succes! Echipa Staff o va verifica.'
        });

        logger.info('Verification request created', {
            guildId: guild.id,
            userId: interaction.user.id,
            channelId: staffChannel.id,
            messageId: message.id,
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
