
import Parser from 'rss-parser';
import { EmbedBuilder } from 'discord.js';

import { logger } from '../utils/logger.js';
import {
    getGuildConfig,
    updateGuildConfig
} from './config/guildConfig.js';

const parser = new Parser({
    timeout: 15000,
    headers: {
        'User-Agent': 'TitanBot-ABI-News/1.0'
    }
});

const FEED_URL =
    'https://store.steampowered.com/feeds/news/app/2073620/?cc=us&l=en';

const CHECK_INTERVAL = 10 * 60 * 1000;

let interval = null;
let isChecking = false;

function getNewsId(item) {
    return item.guid || item.id || item.link || null;
}

function cleanDescription(item) {
    return (
        item.contentSnippet ||
        item.summary ||
        item.content ||
        'A fost publicată o nouă informație despre Arena Breakout: Infinite.'
    )
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .trim()
        .slice(0, 4000);
}

function createNewsEmbed(item) {
    const embed = new EmbedBuilder()
        .setColor('#8B1E2D')
        .setTitle(`🎮 ${item.title || 'Arena Breakout: Infinite News'}`)
        .setDescription(cleanDescription(item))
        .setFooter({
            text: 'Arena Breakout: Infinite • TitanBot'
        });

    if (item.link) {
        embed.setURL(item.link);
    }

    if (item.isoDate) {
        const date = new Date(item.isoDate);

        if (!Number.isNaN(date.getTime())) {
            embed.setTimestamp(date);
        }
    }

    return embed;
}

export async function checkAbiNews(client) {
    if (isChecking) return;

    isChecking = true;

    try {
        const feed = await parser.parseURL(FEED_URL);

        const items = (feed.items || [])
            .filter(item => getNewsId(item))
            .reverse();

        if (items.length === 0) {
            logger.warn('ABI News: RSS feed returned no news.');
            return;
        }

        for (const guild of client.guilds.cache.values()) {
            try {
                const config = await getGuildConfig(client, guild.id);

                const newsConfig = config?.abiNews;

                if (
                    !newsConfig?.enabled ||
                    !newsConfig?.channelId
                ) {
                    continue;
                }

                const channel = await guild.channels.fetch(
                    newsConfig.channelId
                );

                if (
                    !channel ||
                    !channel.isTextBased() ||
                    typeof channel.send !== 'function'
                ) {
                    logger.warn('ABI News: Invalid news channel.', {
                        guildId: guild.id,
                        channelId: newsConfig.channelId
                    });

                    continue;
                }

                const latestId = newsConfig.lastPublishedId;

                // First run: save the latest existing news without
                // publishing old announcements.
                if (!latestId) {
                    const newest = items[items.length - 1];

                    await updateGuildConfig(client, guild.id, {
                        abiNews: {
                            ...newsConfig,
                            lastPublishedId: getNewsId(newest)
                        }
                    });

                    logger.info('ABI News initialized.', {
                        guildId: guild.id
                    });

                    continue;
                }

                const lastIndex = items.findIndex(
                    item => getNewsId(item) === latestId
                );

                let newItems;

                if (lastIndex === -1) {
                    // Previous item is no longer in the feed.
                    // Process only the newest item to avoid flooding.
                    newItems = [items[items.length - 1]];
                } else {
                    newItems = items.slice(lastIndex + 1);
                }

                for (const item of newItems) {
                    const newsId = getNewsId(item);

                    if (!newsId || newsId === latestId) {
                        continue;
                    }

                    await channel.send({
                        embeds: [createNewsEmbed(item)]
                    });

                    // Save progress after each successful publication.
                    await updateGuildConfig(client, guild.id, {
                        abiNews: {
                            ...newsConfig,
                            lastPublishedId: newsId
                        }
                    });

                    newsConfig.lastPublishedId = newsId;

                    logger.info('ABI News published.', {
                        guildId: guild.id,
                        channelId: channel.id,
                        newsId,
                        title: item.title
                    });
                }

            } catch (error) {
                logger.error('ABI News guild processing failed.', {
                    guildId: guild.id,
                    error: error.message
                });
            }
        }

    } catch (error) {
        logger.error('ABI News feed check failed.', {
            error: error.message
        });
    } finally {
        isChecking = false;
    }
}

export function startAbiNews(client) {
    if (interval) {
        logger.warn('ABI News service is already running.');
        return;
    }

    logger.info('Starting ABI News service...');

    // Initial check
    checkAbiNews(client).catch(error => {
        logger.error('ABI News initial check failed.', {
            error: error.message
        });
    });

    // Automatic checks every 10 minutes
    interval = setInterval(() => {
        checkAbiNews(client).catch(error => {
            logger.error('ABI News scheduled check failed.', {
                error: error.message
            });
        });
    }, CHECK_INTERVAL);

    interval.unref?.();

    logger.info('ABI News service started. Interval: 10 minutes.');
}

export function stopAbiNews() {
    if (interval) {
        clearInterval(interval);
        interval = null;
    }

    logger.info('ABI News service stopped.');
}
