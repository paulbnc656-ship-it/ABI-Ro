logger.info('Announcement sent successfully', {
                userId: interaction.user.id,
                guildId: interaction.guildId,
                channelId: channel.id,
                messageId: message.id
            });

        } catch (error) {
            logger.error('Announcement command failed', {
                error: error.message,
                userId: interaction.user.id,
                guildId: interaction.guildId
            });

            await InteractionHelper.safeEditReply(interaction, {
                content: '❌ An error occurred while sending the announcement.'
            });
        }
    }
};
