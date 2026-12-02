import { initials } from './initials.ts';

/**
 * The glyph families a server's tile can show when its egg has no uploaded icon. `GameIcon.tsx` maps each to a
 * FontAwesome icon (solid, the language ones from the brands set); kept as names here so this module stays free of
 * runtime imports and testable.
 */
export const GAME_GLYPHS = [
  'discord',
  'node',
  'python',
  'java',
  'code',
  'database',
  'web',
  'voice',
  'crew',
  'tree',
  'creature',
  'dino',
  'radiation',
  'zombie',
  'western',
  'military',
  'shooter',
  'lab',
  'sandbox',
  'city',
  'truck',
  'racing',
  'space',
  'jet',
  'factory',
  'train',
  'sea',
  'strategy',
  'eco',
  'music',
  'hockey',
  'medieval',
  'survival',
  'proxy',
  'bedrock',
  'modded',
  'blocks',
  'gamepad',
] as const;
export type GameGlyph = (typeof GAME_GLYPHS)[number];

/**
 * Egg name patterns, first match wins, so the specific ones come first: apps before games ("Rust generic" is a
 * language, a "Discord bot (Java)" a bot), named games before the Minecraft family (whose server names like "Paper"
 * are plain words), the Minecraft proxies, Bedrock and modded servers before the plain servers, and loose words
 * ("survival", "space", "source", "java") last.
 */
const RULES: readonly (readonly [RegExp, GameGlyph])[] = [
  [/discord/i, 'discord'],
  [/\b(node(\.?js)?|nodejs|bun|deno|javascript|typescript)\b/i, 'node'],
  [/\bpython\b|\.py\b/i, 'python'],
  [/\bjava\b.*\b(generic|bot)\b|\b(generic|bot)\b.*\bjava\b/i, 'java'],
  // the CurseForge and Modrinth modpack eggs are called "... Generic", which is Minecraft, not a language
  [/curseforge|modrinth|\bftb\b|feed the beast|atlauncher/i, 'modded'],
  [/\b(generic|golang|dotnet)\b|\.net\b/i, 'code'],
  [/maria ?db|mysql|postgre|redis|valkey|keydb|mongo|sqlite|influx|clickhouse|cockroach|couchdb|database/i, 'database'],
  [/nginx|apache|caddy|lighttpd|\bphp\b|wordpress|web ?server|website/i, 'web'],
  [/teamspeak|\bts[36]\b|mumble|murmur|ventrilo/i, 'voice'],
  [/among us|crewlink|impostor/i, 'crew'],
  [/terraria|tmodloader/i, 'tree'],
  [/palworld/i, 'creature'],
  [/\bark\b|pixark|path of titans|the isle/i, 'dino'],
  [/\brust\b/i, 'radiation'],
  [
    /7 days|seven days|zomboid|dayz|unturned|left 4 dead|\bl4d|no more room in hell|nmrih|contagion|killing floor|humanitz|zombie|undead/i,
    'zombie',
  ],
  [/fistful of frags|\bredm\b|red dead|wild west/i, 'western'],
  [
    /\barma\b|\bsquad\b|insurgency|ground branch|harsh doorstop|america'?s army|battalion|holdfast|post scriptum|hell let loose|ready or not/i,
    'military',
  ],
  [
    /counter[- ]?strike|\bcs ?:? ?(2|go|1\.6|source)\b|cs2d|team fortress|\btf2\b|open fortress|quake|xonotic|openarena|urban terror|assaultcube|soldat|zandronum|\bdoom\b|teeworlds|ddnet|\bet:? legacy|enemy territory|sauerbraten|unreal tournament|day of defeat/i,
    'shooter',
  ],
  [/half[- ]life|black mesa|sven co-?op|\bhlds\b|\bscp\b|laboratory/i, 'lab'],
  [/garry'?s ?mod|\bgmod\b|s&box|\bsbox\b|modiverse/i, 'sandbox'],
  [
    /fivem|\balt:?v\b|rage ?(mp|coop)|multi theft auto|\bmta\b|open\.mp|\bsa-?mp\b|grand theft auto|\bgta\b|los angeles crimes|nova-?life|\bonset\b/i,
    'city',
  ],
  [/truck simulator|\b(ets ?2|ats)\b|snowrunner|farming simulator/i, 'truck'],
  [/beamng|beammp|kissmp|automobilista|assetto|supertuxkart|\bkart\b|rfactor|trackmania|wreckfest|racing/i, 'racing'],
  [
    /space engineers|empyrion|avorion|starmade|space station|kerbal|\bksp\b|stationeers|starbase|archean|astroneer|no man'?s sky/i,
    'space',
  ],
  [/nuclear option|vtol|\bdcs\b|war thunder/i, 'jet'],
  [
    /factorio|clusterio|satisfactory|foundry(?! ?vtt)|mindustry|dyson sphere|captain of industry|techtonica|shapez/i,
    'factory',
  ],
  [/openttd|transport tycoon|simutrans|railroad|\btrains?\b/i, 'train'],
  [/barotrauma|windrose|voyagers of nera|\batlas\b|sunkenland|stormworks|subnautica|pirate/i, 'sea'],
  [
    /openra|rimworld|colony survival|command & conquer|warzone 2100|beyond all reason|\b0 ?a\.?d\b|\brts\b/i,
    'strategy',
  ],
  [/\beco\b/i, 'eco'],
  [/clone hero|\bosu\b|guitar|rhythm/i, 'music'],
  [/\bpuck\b|hockey|slapshot/i, 'hockey'],
  [
    /valheim|mordhau|conan|chivalry|renown|swords\W*n\W*magic|wurm|runescape|v rising|enshrouded|soulmask|romestead|bannerlord|mount ?& ?blade|myth of empires|last oasis|medieval/i,
    'medieval',
  ],
  [
    /icarus|longvinter|smalland|frozen flame|plains of pain|solace crafting|don'?t starve|rising world|\bscum\b|cryofall|core keeper|necesse|the forest|green hell|\braft\b|abiotic factor|nightingale|the front\b/i,
    'survival',
  ],
  [/bungee|waterfall|velocity|waterdog|travertine|flamecord|nanolimbo|\blimbo\b|viaaas|\bproxy\b/i, 'proxy'],
  [/bedrock|nukkit|pocketmine|\bpmmp\b|\bmcpe\b/i, 'bedrock'],
  [
    /forge|fabric|quilt|modpack|mohist|arclight|sponge|magma|catserver|\bftb\b|feed the beast|technic|modrinth|curseforge|ketting/i,
    'modded',
  ],
  [
    /minecraft|paper|purpur|spigot|bukkit|folia|pufferfish|canvas ?mc|glowstone|cuberite|classicube|mcgalaxy|luanti|minetest|vintage ?story|hytale|veloren|\bvanilla\b|\bmc\b/i,
    'blocks',
  ],
  [/\bspace\b/i, 'space'],
  [/surviv/i, 'survival'],
  [/\bsource\b|srcds|goldsrc|\bfps\b|shooter/i, 'shooter'],
  [/\bjava\b/i, 'java'],
];

/** The glyph family for an egg name, `null` when nothing matches. */
export function gameGlyph(eggName: string): GameGlyph | null {
  for (const [pattern, glyph] of RULES) if (pattern.test(eggName)) return glyph;
  return null;
}

export type ServerEmblem =
  | { kind: 'image'; src: string }
  | { kind: 'glyph'; glyph: GameGlyph }
  | { kind: 'initials'; text: string };

/**
 * What a server's tile shows: the egg's image (its uploaded icon, which the caller puts first, else the art some
 * cards use), else the glyph for the egg's name, else the server name's initials, else (a name of symbols only)
 * the gamepad.
 */
export function serverEmblem(image: string | undefined, eggName: string, serverName: string): ServerEmblem {
  if (image) return { kind: 'image', src: image };
  const glyph = gameGlyph(eggName);
  if (glyph) return { kind: 'glyph', glyph };
  const text = initials(serverName);
  return text ? { kind: 'initials', text } : { kind: 'glyph', glyph: 'gamepad' };
}
