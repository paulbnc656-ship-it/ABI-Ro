import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { Collection } from 'discord.js';
import { logger } from '../../utils/logger.js';
import botConfig from '../../config/bot.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_COMMANDS = 100;
const COMMAND_COUNT_WARN_THRESHOLD = 90;

function getSubcommandInfo(commandData) {
    const subcommands = [];

    if (!commandData.options) {
        return subcommands;
    }

    for (const option of commandData.options) {
        if (option.type === 1) {
            subcommands.push(option.name);
        } else if (option.type === 2 && option.options) {
            for (const subOption of option.options) {
                if (subOption.type === 1) {
                    subcommands.push(
                        option.name + '/' + subOption.name
                    );
                }
            }
        }
    }

    return subcommands;
}

async function getAllFiles(directory, fileList = []) {
    const files = await fs.readdir(directory, {
        withFileTypes: true
    });

    for (const file of files) {
        const filePath = path.join(directory, file.name);

        if (file.isDirectory()) {
            if (file.name === 'modules') {
                continue;
            }

            await getAllFiles(filePath, fileList);
        } else if (file.name.endsWith('.js')) {
            fileList.push(filePath);
        }
    }

    return fileList;
}

export async function loadCommands(client) {
    client.commands = new Collection();

    const commandsPath = path.join(
        __dirname,
        '../../commands'
    );

    const commandFiles = await getAllFiles(commandsPath);

    logger.info(
        'Found ' + commandFiles.length + ' command files to load'
    );

    const uniqueCommandNames = new Set();

    for (const filePath of commandFiles) {
        try {
            const normalizedPath = filePath.replace(/\\/g, '/');

            const commandModule = await import(
                pathToFileURL(filePath).href
            );

            const originalCommand =
                commandModule.default || commandModule;

            const command = {
                ...originalCommand
            };

            if (!command.data || !command.execute) {
                logger.warn(
                    'Command at ' + normalizedPath +
                    ' is missing required data or execute properties.'
                );
                continue;
            }

            const primaryCommandName = command.data.name;

            if (uniqueCommandNames.has(primaryCommandName)) {
                logger.warn(
                    'Duplicate command "' + primaryCommandName +
                    '" skipped: ' + normalizedPath
                );
                continue;
            }

            const commandDir = path.dirname(filePath);
            const category = path.basename(commandDir);

            command.category = category;
            command.filePath = normalizedPath;

            uniqueCommandNames.add(primaryCommandName);

            client.commands.set(
                primaryCommandName,
                command
            );

            const subcommands = getSubcommandInfo(
                command.data.toJSON()
            );

            logger.info(
                'Loaded command: ' + primaryCommandName +
                ' from ' + normalizedPath +
                ' (category: ' + category + ')'
            );

            if (subcommands.length > 0) {
                logger.info(
                    'Subcommands: ' + subcommands.join(', ')
                );
            }

        } catch (error) {
            logger.error(
                'ERROR IN COMMAND FILE: ' + filePath +
                '\n' + (error.stack || error.message)
            );
        }
    }

    logger.info(
        'Loaded ' + client.commands.size + ' commands'
    );

    return client.commands;
}

function collectCommandPayloads(client) {
    const commands = [];
    let totalSubcommands = 0;

    const registeredNames = new Set();

    for (const command of client.commands.values()) {
        if (
            !command.data ||
            typeof command.data.toJSON !== 'function'
        ) {
            logger.warn('Command missing data or toJSON method');
            continue;
        }

        const commandName = command.data.name;

        if (registeredNames.has(commandName)) {
            logger.debug(
                'Skipping duplicate command: ' + commandName
            );
            continue;
        }

        registeredNames.add(commandName);

        const commandJson = command.data.toJSON();

        commands.push(commandJson);

        totalSubcommands += getSubcommandInfo(
            commandJson
        ).length;
    }

    return {
        commands,
        totalSubcommands
    };
}

function validateCommands(commands) {
    const validationErrors = [];

    for (const cmd of commands) {
        if (cmd.name && cmd.name.length > 32) {
            validationErrors.push(
                'Command ' + cmd.name +
                ' has a name longer than 32 characters.'
            );
        }

        if (cmd.description && cmd.description.length > 110) {
            validationErrors.push(
                'Command ' + cmd.name +
                ' has a description longer than 110 characters.'
            );
        }

        if (!cmd.options) continue;

        for (const option of cmd.options) {
            if (option.name && option.name.length > 32) {
                validationErrors.push(
                    'Option ' + option.name +
                    ' in ' + cmd.name + ' is too long.'
                );
            }

            if (
                option.description &&
                option.description.length > 110
            ) {
                validationErrors.push(
                    'Description for option ' + option.name +
                    ' in ' + cmd.name + ' is too long.'
                );
            }

            if (option.choices) {
                for (const choice of option.choices) {
                    if (choice.name && choice.name.length > 110) {
                        validationErrors.push(
                            'Choice name in ' + cmd.name +
                            ' is too long.'
                        );
                    }

                    if (
                        typeof choice.value === 'string' &&
                        choice.value.length > 100
                    ) {
                        validationErrors.push(
                            'Choice value in ' + cmd.name +
                            ' is too long.'
                        );
                    }
                }
            }

            if (!option.options) continue;

            for (const subOption of option.options) {
                if (
                    subOption.name &&
                    subOption.name.length > 32
                ) {
                    validationErrors.push(
                        'Subcommand option in ' + cmd.name +
                        ' is too long.'
                    );
                }

                if (
                    subOption.description &&
                    subOption.description.length > 110
                ) {
                    validationErrors.push(
                        'Subcommand description in ' + cmd.name +
                        ' is too long.'
                    );
                }
            }
        }
    }

    if (validationErrors.length > 0) {
        logger.error('Command validation failed:');

        validationErrors.forEach(error => {
            logger.error(error);
        });

        throw new Error(
            'Command validation failed with ' +
            validationErrors.length + ' errors'
        );
    }
}

function prepareCommandsForRegistration(commands) {
    if (commands.length >= COMMAND_COUNT_WARN_THRESHOLD) {
        logger.warn(
            'Command count (' + commands.length +
            ') is near Discord\'s ' + MAX_COMMANDS +
            ' global command limit'
        );
    }

    if (commands.length <= MAX_COMMANDS) {
        return commands;
    }

    logger.warn(
        'Command count exceeds Discord limit. Truncating to ' +
        MAX_COMMANDS + '.'
    );

    return commands.slice(0, MAX_COMMANDS);
}

async function registerGlobalCommands(
    client,
    clientId,
    commands,
    totalSubcommands
) {
    if (!clientId) {
        throw new Error(
            'CLIENT_ID is required for slash command registration'
        );
    }

    if (!client.rest) {
        throw new Error(
            'Discord REST client is not available'
        );
    }

    logger.info(
        'Preparing to register ' +
        (totalSubcommands + commands.length) +
        ' commands globally'
    );

    validateCommands(commands);

    const commandsToRegister =
        prepareCommandsForRegistration(commands);

    if (botConfig.commands?.deleteCommands) {
        logger.info('Clearing existing global commands...');

        await client.rest.put(
            '/applications/' + clientId + '/commands',
            {
                body: []
            }
        );
    }

    logger.info(
        'Registering ' + commandsToRegister.length +
        ' global commands...'
    );

    await client.rest.put(
        '/applications/' + clientId + '/commands',
        {
            body: commandsToRegister
        }
    );

    logger.info(
        'Successfully registered ' +
        commandsToRegister.length + ' global commands'
    );

    logger.info(
        'Global commands may take up to an hour to appear on first deployment.'
    );
}

export async function registerCommands(client, options = {}) {
    const {
        clientId = null
    } = options;

    try {
        const {
            commands,
            totalSubcommands
        } = collectCommandPayloads(client);

        await registerGlobalCommands(
            client,
            clientId,
            commands,
            totalSubcommands
        );

    } catch (error) {
        logger.error(
            'Error registering commands:',
            error
        );

        throw error;
    }
}

export async function reloadCommand(client, commandName) {
    const command = client.commands.get(commandName);

    if (!command) {
        return {
            success: false,
            message: 'Command "' + commandName + '" not found'
        };
    }

    try {
        const commandPath = path.resolve(
            command.filePath
        );

        const moduleUrl = pathToFileURL(commandPath);

        moduleUrl.searchParams.set(
            't',
            Date.now().toString()
        );

        const importedModule = await import(
            moduleUrl.href
        );

        const originalCommand =
            importedModule.default || importedModule;

        const newCommand = {
            ...originalCommand,
            category: command.category,
            filePath: command.filePath
        };

        client.commands.set(
            commandName,
            newCommand
        );

        logger.info(
            'Reloaded command: ' + commandName
        );

        return {
            success: true,
            message: 'Successfully reloaded command "' +
                commandName + '"'
        };

    } catch (error) {
        logger.error(
            'Error reloading command "' + commandName + '":',
            error.stack || error.message
        );

        return {
            success: false,
            message: 'Error reloading command: ' + error.message
        };
    }
}
