
import Parser from 'rss-parser';
import {
    EmbedBuilder
} from 'discord.js';

import { logger } from '../utils/logger.js';

const parser = new Parser();

const FEED_URL =
    'https://store.steampowered.com/feeds/news/app/2073620/?cc=us&l=en';

const CHECK_INTERVAL = 10 * 60 * 1000;

const newsChannels = new Map();
const publishedNews = new Set();

let interval = null;
let isChecking = false;

export function setAbiNewsChannel(guildId, channelId) {
    newsChannels.set(guildId, channelId);
}

export function startAbiNews(client) {
    if (interval) {
        logger.warn('ABI News is already running.');
        return;
    }

    logger.info('Starting ABI News service...');

    checkAbiNews(client).catch(error => {
        logger.error('ABI News initial check failed:', {
            error: error.message
        });
    });

    interval = setInterval(() => {
        checkAbiNews(client).catch(error => {
            logger.error('ABI News scheduled check failed:', {
                error: error.message
            });
        });
    }, CHECK_INTERVAL);
}

async function checkAbiNews(client) {
    if (isChecking) return;

    isChecking = true;

    try {
        const feed = await parser.parseURL(FEED_URL);

        for (const item of [...feed.items].reverse()) {
            const id = item.guid || item.link;

            if (!id || publishedNews.has(id)) continue;

            if (publishedNews.size === 0) {
                publishedNews.add(id);
                continue;
            }

            const embed = new EmbedBuilder()
                .setColor('#8B1E2D')
                .setTitle(`🎮 ${item.title || 'ABI News'}`)
                .setURL(item.link)
                .setDescription(
                    (item.contentSnippet || item.content || 'A apărut o noutate nouă în Arena Breakout: Infinite.')
                    .replace(/<[^>]*>/g, '')
                    .slice(0, 4000)
                )
                .setFooter({
                    text: 'Arena Breakout: Infinite • TitanBot'
                })
                .setTimestamp(
                    item.isoDate ? new Date(item.isoDate) : new Date()
                );

            for (const [guildId, channelId] of newsChannels) {
                try {
                    const guild = client.guilds.cache.get(guildId);
                    if (!guild) continue;

                    const channel = await guild.channels.fetch(channelId);
                    if (!channel || !channel.isTextBased()) continue;

                    await channel.send({
                        embeds: [embed]
                    });
                } catch (error) {
                    logger.error('Could not publish ABI news:', {
                        guildId,
                        error: error.message
                    });
                }
            }

            publishedNews.add(id);
        }

        if (publishedNews.size > 500) {
            const recent = [...publishedNews].slice(-250);
            publishedNews.clear();
            recent.forEach(id => publishedNews.add(id));
        }

    } catch (error) {
        logger.error('ABI News check failed:', {
            error: error.message
        });
    } finally {
        isChecking = false;
    }
}

