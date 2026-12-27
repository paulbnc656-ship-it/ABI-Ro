import {
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} from 'discord.js';

const CHANNEL_ID = '1586537443107143742';

const DISBOARD_URL =
    'https://disboard.org/server/1580586772973228127';

const BANNER_URL =
    'https://raw.githubusercontent.com/paulbnc656-ship-it/ABI-Ro/main/assets/images/disboard-vote.png';

export const data = new SlashCommandBuilder()
    .setName('disboard-vote')
    .setDescription('Publică panoul oficial de vot ABI Romania.')
    .setDefaultMemberPermissions(
        PermissionFlagsBits.ManageGuild
    );

export async function execute(interaction) {
    try {
        if (
            !interaction.memberPermissions?.has(
                PermissionFlagsBits.ManageGuild
            )
        ) {
            return interaction.reply({
                content: '❌ Nu ai permisiunea necesară.',
                ephemeral: true
            });
        }

        await interaction.deferReply({
            ephemeral: true
        });

        const channel = await interaction.guild.channels.fetch(
            CHANNEL_ID
        );

        if (!channel || !channel.isTextBased() || !channel.send) {
            return interaction.editReply(
                '❌ Canalul pentru vot nu a fost găsit.'
            );
        }

        const botMember = await interaction.guild.members.fetchMe();
        const permissions = channel.permissionsFor(botMember);

        if (
            !permissions?.has([
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.EmbedLinks
            ])
        ) {
            return interaction.editReply(
                '❌ Botul nu are toate permisiunile necesare în canal.'
            );
        }

        const embed = new EmbedBuilder()
            .setColor('#B58B45')
            .setTitle('🇷🇴 SUSȚINE ABI ROMANIA!')
            .setDescription([
                '🎮 **Comunitatea noastră crește împreună cu voi!**',
                '',
                'Dacă apreciezi comunitatea ABI Romania și experiența Arena Breakout, ajută-ne să devenim mai vizibili pe DISBOARD.',
                '',
                '### ⭐ De ce să ne susții?',
                '• Ajutăm mai mulți jucători să descopere serverul.',
                '• Dezvoltăm comunitatea Arena Breakout România.',
                '• Susținem evenimentele și giveaway-urile.',
                '• Construim împreună o comunitate activă.',
                '',
                '👇 **Apasă pe butonul de mai jos pentru a ajunge la pagina noastră DISBOARD și a ne vota!**',
                '',
                '❤️ Fiecare vot contează. Îți mulțumim pentru susținere!'
            ].join('\n'))
            .setImage(BANNER_URL)
            .setFooter({
                text: 'ABI ROMANIA • O COMUNITATE. O FAMILIE.'
            })
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel('VOTEAZĂ PE DISBOARD')
                .setEmoji('⭐')
                .setStyle(ButtonStyle.Link)
                .setURL(DISBOARD_URL)
        );

        await channel.send({
            embeds: [embed],
            components: [row],
            allowedMentions: {
                parse: []
            }
        });

        return interaction.editReply(
            '✅ Postarea DISBOARD a fost publicată cu succes în <#' +
            CHANNEL_ID + '>!'
        );

    } catch (error) {
        console.error('[DISBOARD VOTE ERROR]', error);

        if (interaction.deferred || interaction.replied) {
            return interaction.editReply(
                '❌ Nu am putut publica postarea. Verifică logurile Railway.'
            );
        }

        return interaction.reply({
            content: '❌ A apărut o eroare la publicarea postării.',
            ephemeral: true
        });
    }
}
