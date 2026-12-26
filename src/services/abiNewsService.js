
import { EmbedBuilder } from 'discord.js';
import { logger } from '../utils/logger.js';
import {
    getGuildConfig,
    updateGuildConfig
} from './config/guildConfig.js';

const FEED_URL =
    'https://store.steampowered.com/feeds/news/app/2073620/?cc=us&l=en';

const CHECK_INTERVAL = 10 * 60 * 1000;

let interval = null;
let isChecking = false;

function decodeXml(value = '') {
    return value
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&#39;/g, "'")
        .replace(/&#(\d+);/g, (_, code) =>
            String.fromCodePoint(Number(code))
        )
        .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
            String.fromCodePoint(parseInt(code, 16))
        )
        .trim();
}

function getTagValue(xml, tagName) {
    const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const regex = new RegExp(
        `<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`,
        'i'
    );

    const match = xml.match(regex);

    return match ? decodeXml(match[1]) : '';
}

function getAttributeValue(xml, tagName, attribute) {
    const escapedTag = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escapedAttribute = attribute.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const regex = new RegExp(
        `<${escapedTag}\\b[^>]*\\b${escapedAttribute}=["']([^"']+)["'][^>]*\\/?>`,
        'i'
    );

    const match = xml.match(regex);

    return match ? decodeXml(match[1]) : '';
}

function parseFeed(xml) {
    const itemMatches = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];

    return itemMatches.map(itemXml => {
        const description = getTagValue(itemXml, 'description');
        const content = getTagValue(itemXml, 'content:encoded');

        const imageMatch =
            (content || description).match(/<img[^>]+src=["']([^"']+)["']/i);

        const enclosureImage = getAttributeValue(
            itemXml,
            'enclosure',
            'url'
        );

        const mediaImage = getAttributeValue(
            itemXml,
            'media:content',
            'url'
        );

        return {
            id:
                getTagValue(itemXml, 'guid') ||
                getTagValue(itemXml, 'link'),
            title: getTagValue(itemXml, 'title'),
            link: getTagValue(itemXml, 'link'),
            date: getTagValue(itemXml, 'pubDate'),
            description: content || description,
            image:
                enclosureImage ||
                mediaImage ||
                (imageMatch ? imageMatch[1] : null)
        };
    }).filter(item => item.id);
}

function cleanDescription(description = '') {
    return description
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 4000) ||
        'A fost publicată o nouă informație despre Arena Breakout: Infinite.';
}

function createNewsEmbed(item) {
    const embed = new EmbedBuilder()
        .setColor('#8B1E2D')
        .setTitle(`🎮 ${item.title || 'Arena Breakout: Infinite News'}`)
        .setDescription(cleanDescription(item.description))
        .setFooter({
            text: 'Arena Breakout: Infinite • TitanBot'
        });

    if (item.link) {
        embed.setURL(item.link);
    }

    if (item.image && /^https?:\/\//i.test(item.image)) {
        embed.setImage(item.image);
    }

    if (item.date) {
        const date = new Date(item.date);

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
        const response = await fetch(FEED_URL, {
            headers: {
                'User-Agent': 'TitanBot-ABI-News/1.0'
            },
            signal: AbortSignal.timeout(15000)
        });

        if (!response.ok) {
            throw new Error(`Steam RSS returned HTTP ${response.status}`);
        }

        const xml = await response.text();
        const items = parseFeed(xml).reverse();

        if (items.length === 0) {
            logger.warn('ABI News: RSS feed returned no news.');
            return;
        }

        for (const guild of client.guilds.cache.values()) {
            try {
                const config = await getGuildConfig(client, guild.id);
                const newsConfig = config?.abiNews;

                if (!newsConfig?.enabled || !newsConfig?.channelId) {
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
                    logger.warn('ABI News: invalid channel.', {
                        guildId: guild.id
                    });
                    continue;
                }

                const latestId = newsConfig.lastPublishedId;

                // Prima verificare: memorăm ultima știre,
                // fără să publicăm toate știrile vechi.
                if (!latestId) {
                    const newest = items[items.length - 1];

                    await updateGuildConfig(client, guild.id, {
                        abiNews: {
                            ...newsConfig,
                            lastPublishedId: newest.id
                        }
                    });

                    logger.info('ABI News initialized.', {
                        guildId: guild.id,
                        latestId: newest.id
                    });

                    continue;
                }

                const lastIndex = items.findIndex(
                    item => item.id === latestId
                );

                // Dacă știrea veche nu mai este în RSS,
                // publicăm doar cea mai recentă.
                const newItems = lastIndex === -1
                    ? [items[items.length - 1]]
                    : items.slice(lastIndex + 1);

                for (const item of newItems) {
                    if (!item.id || item.id === latestId) {
                        continue;
                    }

                    await channel.send({
                        embeds: [createNewsEmbed(item)]
                    });

                    await updateGuildConfig(client, guild.id, {
                        abiNews: {
                            ...newsConfig,
                            lastPublishedId: item.id
                        }
                    });

                    newsConfig.lastPublishedId = item.id;

                    logger.info('ABI News published.', {
                        guildId: guild.id,
                        channelId: channel.id,
                        newsId: item.id,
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

    checkAbiNews(client).catch(error => {
        logger.error('ABI News initial check failed.', {
            error: error.message
        });
    });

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
