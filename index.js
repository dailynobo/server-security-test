const { Client, GatewayIntentBits, Partials, Collection, PermissionsBitField } = require("discord.js");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.MessageContent,
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction]
});

// Collections for moderation
client.commands = new Collection();
client.strikes = new Map(); // { userId: strikeCount }
client.pingCooldowns = new Map(); // { userId: { count, lastTimestamp } }

// Config
const STRIKE_LIMIT = 3; // kicks after 3 strikes
const ADMIN_IDS = ["1065969229884567622"]; // Discord admin user IDs
const MOD_IDS = [""]; // Discord mod user IDs
const MAX_PINGS = 3; // max mentions allowed
const COOLDOWN_TIME = 10000; // 10 seconds
const MOD_LOG_CHANNEL = "mod-log"; // change to your mod-log channel name

client.once("ready", () => {
    console.log(`${client.user.tag} is online!`);
});

// Anti ping spam
client.on("messageCreate", async (message) => {
    if (message.author.bot) return;

    const isAdmin = ADMIN_IDS.includes(message.author.id);
    const isMod = MOD_IDS.includes(message.author.id);

    // Check ping spam
    const mentionsCount = message.mentions.users.size + message.mentions.roles.size;
    if (!isAdmin && !isMod && mentionsCount > 0) {
        const now = Date.now();
        let data = client.pingCooldowns.get(message.author.id);

        if (!data) {
            data = { count: 1, lastTimestamp: now };
            client.pingCooldowns.set(message.author.id, data);
        } else {
            if (now - data.lastTimestamp > COOLDOWN_TIME) {
                data.count = 1;
                data.lastTimestamp = now;
            } else {
                data.count++;
            }
        }

        if (data.count > MAX_PINGS) {
            await message.delete().catch(() => {});
            message.channel.send(`${message.author}, you are pinging too many roles/people!`).then(msg => {
                setTimeout(() => msg.delete().catch(() => {}), 5000);
            });

            // Add strike
            let strikes = client.strikes.get(message.author.id) || 0;
            strikes++;
            client.strikes.set(message.author.id, strikes);

            // Mod log
            const logChannel = message.guild.channels.cache.find(c => c.name === MOD_LOG_CHANNEL);
            if (logChannel) {
                logChannel.send(`${message.author.tag} triggered ping spam. Strike ${strikes}/${STRIKE_LIMIT}`);
            }

            if (strikes >= STRIKE_LIMIT) {
                try {
                    // Check if already banned before
                    if (strikes === STRIKE_LIMIT) {
                        await message.guild.members.kick(message.author, { reason: "Exceeded strike limit" });
                        if (logChannel) logChannel.send(`${message.author.tag} was kicked for repeated ping spam.`);
                    } else {
                        // Second time -> 7 day ban
                        await message.guild.members.ban(message.author, { days: 7, reason: "Repeated ping spam" });
                        if (logChannel) logChannel.send(`${message.author.tag} was banned 7 days for repeated ping spam.`);
                    }
                    client.strikes.set(message.author.id, 0);
                } catch (err) {
                    console.log("Kick/Ban failed:", err);
                }
            }

            data.count = 0;
        }
    }
});

// Dangerous permissions detection
client.on("guildMemberUpdate", async (oldMember, newMember) => {
    const executor = newMember.guild.members.cache.get(newMember.id);
    if (!executor) return;

    const dangerousPerms = newMember.permissions.has(PermissionsBitField.Flags.Administrator) &&
                           !ADMIN_IDS.includes(executor.id);
    if (dangerousPerms) {
        try {
            await newMember.kick("Gave themselves admin without permission");
            const logChannel = newMember.guild.channels.cache.find(c => c.name === MOD_LOG_CHANNEL);
            if (logChannel) logChannel.send(`${executor.tag} tried to give themselves admin and was kicked.`);
        } catch {}
    }
});

client.login(process.env.TOKEN);