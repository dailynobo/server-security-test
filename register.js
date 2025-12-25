const { REST, Routes, SlashCommandBuilder } = require("discord.js");

const commands = [
    new SlashCommandBuilder()
        .setName("raidstatus")
        .setDescription("Check anti-raid bot status")
        .toJSON(),

    new SlashCommandBuilder()
        .setName("lock")
        .setDescription("Lock the server (mods only)")
        .toJSON(),

    new SlashCommandBuilder()
        .setName("unlock")
        .setDescription("Unlock the server (mods only)")
        .toJSON(),

    new SlashCommandBuilder()
        .setName("clears")
        .setDescription("Clear user strikes (admins only)")
        .addUserOption(option =>
            option.setName("target")
                .setDescription("User to clear strikes")
                .setRequired(true)
        ).toJSON()
];

const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);

(async () => {
    try {
        console.log("Registering slash commands...");
        await rest.put(
            Routes.applicationCommands(process.env.CLIENT_ID),
            { body: commands }
        );
        console.log("Commands registered!");
    } catch (err) {
        console.error(err);
    }
})();