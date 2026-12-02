import assert from "node:assert/strict";
import { test } from "node:test";
import {
  GAME_GLYPHS,
  type GameGlyph,
  gameGlyph,
  serverEmblem,
} from "../frontend/src/lib/gameIcons.ts";

// game-eggs names (caloptreyx/game-eggs) and stock Pterodactyl / Calagopus ones
const CASES: [string, GameGlyph][] = [
  ["Minecraft: Java Edition (Paper)", "blocks"],
  ["Paper", "blocks"],
  ["Minecraft: Java Edition (Purpur + Geyser + Floodgate)", "blocks"],
  ["Vanilla Minecraft", "blocks"],
  ["Minecraft: Java Edition (Vanilla)", "blocks"],
  ["Minecraft: Java Edition (Spigot)", "blocks"],
  ["Forge Minecraft", "modded"],
  ["Minecraft: Java Edition (Fabric)", "modded"],
  ["Minecraft: Java Edition (NeoForge)", "modded"],
  ["Minecraft: Java Edition (FTB modpack)", "modded"],
  ["Sponge (SpongeVanilla)", "modded"],
  ["Bungeecord", "proxy"],
  ["Minecraft: Java Edition (BungeeCord / Waterfall proxy)", "proxy"],
  ["Minecraft: Java Edition (Velocity proxy)", "proxy"],
  ["Minecraft: Bedrock Edition (WaterdogPE proxy)", "proxy"],
  ["Minecraft: Bedrock Edition", "bedrock"],
  ["Minecraft: Bedrock Edition (PowerNukkitX)", "bedrock"],
  ["PocketMine-MP", "bedrock"],
  ["Rust", "radiation"],
  ["Rust (Autowipe)", "radiation"],
  ["ARK: Survival Ascended", "dino"],
  ["Ark: Survival Evolved", "dino"],
  ["Counter-Strike 2", "shooter"],
  ["Counter-Strike: Global Offensive", "shooter"],
  ["CS:GO", "shooter"],
  ["Custom Source Engine Game", "shooter"],
  ["Team Fortress 2", "shooter"],
  ["Garry's Mod", "sandbox"],
  ["Garrys Mod", "sandbox"],
  ["Valheim", "medieval"],
  ["Valheim (BepInEx)", "medieval"],
  ["Terraria", "tree"],
  ["Terraria: tModLoader", "tree"],
  ["Factorio", "factory"],
  ["Satisfactory", "factory"],
  ["Foundry", "factory"],
  ["CurseForge Generic", "modded"],
  ["Modrinth Generic", "modded"],
  ["Palworld (Proton)", "creature"],
  ["7 Days To Die", "zombie"],
  ["Project Zomboid", "zombie"],
  ["DayZ", "zombie"],
  ["Unturned", "zombie"],
  ["FiveM", "city"],
  ["RedM", "western"],
  ["Arma 3", "military"],
  ["Arma Reforger", "military"],
  ["Space Engineers", "space"],
  ["Teamspeak3 Server", "voice"],
  ["Mumble Server", "voice"],
  ["Discord.js generic", "discord"],
  ["discord.py", "discord"],
  ["Node.js Generic", "node"],
  ["Python Generic", "python"],
  ["Java Generic", "java"],
  ["Java", "java"],
  ["Rust Generic", "code"],
  ["MariaDB", "database"],
  ["PostgreSQL 16", "database"],
  ["Redis", "database"],
  ["MongoDB", "database"],
  ["Nginx", "web"],
  ["Hytale", "blocks"],
  ["Enshrouded", "medieval"],
  ["Vintage Story", "blocks"],
  ["Among Us (Impostor)", "crew"],
  ["Half-Life 2: Deathmatch", "lab"],
  ["Counter-Strike 1.6 - ReHLDS", "shooter"],
  ["Euro Truck Simulator 2", "truck"],
  ["BeamNG.drive: KissMP", "racing"],
  ["Nuclear Option", "jet"],
  ["OpenTTD", "train"],
  ["Barotrauma", "sea"],
  ["RimWorld Together", "strategy"],
  ["Colony Survival", "strategy"],
  ["Eco", "eco"],
  ["Clone Hero", "music"],
  ["Puck", "hockey"],
  ["Swords 'n Magic and Stuff", "medieval"],
  ["Icarus", "survival"],
  ["Rising World (Java Legacy)", "survival"],
  ["Minecraft Survival", "blocks"],
  ["Empyrion: Galactic Survival", "space"],
];

test("egg names map to their game family, specific patterns before generic ones", () => {
  for (const [name, glyph] of CASES) assert.equal(gameGlyph(name), glyph, name);
});

test("every glyph family is reachable from an egg name", () => {
  const mapped = new Set(CASES.map(([, glyph]) => glyph));
  assert.deepEqual(
    GAME_GLYPHS.filter((glyph) => glyph !== "gamepad" && !mapped.has(glyph)),
    [],
  );
});

test("names of no known game match nothing", () => {
  for (const name of [
    "Sonic Robo Blast 2",
    "Tower Unite",
    "Foundry VTT",
    "My custom egg",
    "",
    "Darkness",
    "Minecart",
    "Bunker",
  ])
    assert.equal(gameGlyph(name), null, name);
});

test("the uploaded icon wins over the glyph and the initials", () => {
  assert.deepEqual(serverEmblem("https://cdn.example/rust.png", "Rust", "Main"), {
    kind: "image",
    src: "https://cdn.example/rust.png",
  });
  assert.deepEqual(serverEmblem("https://cdn.example/x.png", "Unknown", "Main"), {
    kind: "image",
    src: "https://cdn.example/x.png",
  });
});

test("without an image: the glyph, else the server initials, else the gamepad", () => {
  assert.deepEqual(serverEmblem(undefined, "Minecraft: Java Edition (Paper)", "My Craft"), {
    kind: "glyph",
    glyph: "blocks",
  });
  assert.deepEqual(serverEmblem("", "Sonic Robo Blast 2", "my craft"), {
    kind: "initials",
    text: "MC",
  });
  assert.deepEqual(serverEmblem(undefined, "Tower Unite", "Lobby"), {
    kind: "initials",
    text: "LO",
  });
  assert.deepEqual(serverEmblem(undefined, "Tower Unite", "🔥 ✨"), {
    kind: "glyph",
    glyph: "gamepad",
  });
});
