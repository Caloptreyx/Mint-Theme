import { faDiscord, faJava, faNodeJs, faPython } from '@fortawesome/free-brands-svg-icons';
import {
  faAnchor,
  faBiohazard,
  faCampground,
  faChessRook,
  faCity,
  faCode,
  faCrosshairs,
  faCube,
  faCubes,
  faCubesStacked,
  faDatabase,
  faDragon,
  faFlagCheckered,
  faFlask,
  faGamepad,
  faGlobe,
  faGuitar,
  faHatCowboy,
  faHeadset,
  faHockeyPuck,
  faIndustry,
  faJetFighter,
  faLeaf,
  faNetworkWired,
  faPaw,
  faPersonRifle,
  faRadiation,
  faRocket,
  faShieldHalved,
  faTrain,
  faTree,
  faTruck,
  faUserAstronaut,
  faWrench,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { type GameGlyph, serverEmblem } from '../../lib/gameIcons.ts';

const GLYPH_ICONS: Record<GameGlyph, IconDefinition> = {
  discord: faDiscord,
  node: faNodeJs,
  python: faPython,
  java: faJava,
  code: faCode,
  database: faDatabase,
  web: faGlobe,
  voice: faHeadset,
  crew: faUserAstronaut,
  tree: faTree,
  creature: faPaw,
  dino: faDragon,
  radiation: faRadiation,
  zombie: faBiohazard,
  western: faHatCowboy,
  military: faPersonRifle,
  shooter: faCrosshairs,
  lab: faFlask,
  sandbox: faWrench,
  city: faCity,
  truck: faTruck,
  racing: faFlagCheckered,
  space: faRocket,
  jet: faJetFighter,
  factory: faIndustry,
  train: faTrain,
  sea: faAnchor,
  strategy: faChessRook,
  eco: faLeaf,
  music: faGuitar,
  hockey: faHockeyPuck,
  medieval: faShieldHalved,
  survival: faCampground,
  proxy: faNetworkWired,
  bedrock: faCubesStacked,
  modded: faCubes,
  blocks: faCube,
  gamepad: faGamepad,
};

interface Props {
  server: { name: string; egg: { name: string } };
  /** The egg's uploaded icon (a sanitised URL, see normalizeTheme); always wins. */
  icon?: string;
  /** The egg's art, the next choice where a card used it as its emblem. */
  art?: string;
  /** Size and shape of the picture and the initials tile (and the tile glyph), e.g. `size-9 rounded-md`. */
  className: string;
  /** 'tile' puts the glyph on a tinted tile of `className`; 'bare' draws the glyph alone in `glyphClassName`. */
  glyph?: 'tile' | 'bare';
  glyphClassName?: string;
  /** Letters on the initials tile; 1 for the tiny tiles. */
  letters?: 1 | 2;
}

/**
 * A server's game emblem: the egg's icon, else the glyph for its egg's name (`lib/gameIcons.ts`), else the server's
 * initials on an accent tile. Decorative: the server and egg names are always written beside it.
 */
export default function GameIcon({ server, icon, art, className, glyph = 'tile', glyphClassName, letters = 2 }: Props) {
  const emblem = serverEmblem(icon || art, server.egg.name, server.name);

  if (emblem.kind === 'image') return <img src={emblem.src} alt='' className={`${className} shrink-0 object-cover`} />;

  if (emblem.kind === 'initials') {
    return (
      <span
        aria-hidden
        className={`${className} flex shrink-0 items-center justify-center bg-(--mantine-color-blue-filled) font-semibold leading-none text-(--mantine-primary-color-contrast) select-none`}
      >
        {[...emblem.text].slice(0, letters).join('')}
      </span>
    );
  }

  const glyphIcon = <FontAwesomeIcon icon={GLYPH_ICONS[emblem.glyph]} className={glyphClassName} />;
  return glyph === 'bare' ? (
    glyphIcon
  ) : (
    <span
      aria-hidden
      className={`${className} flex shrink-0 items-center justify-center bg-(--mantine-color-blue-light) text-(--mantine-color-blue-light-color)`}
    >
      {glyphIcon}
    </span>
  );
}
