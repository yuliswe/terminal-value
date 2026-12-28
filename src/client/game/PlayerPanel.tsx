import { CompanyCardView } from '#src/client/game/Cards';
import { PLAYER_COLORS, SIDE_NAMES } from '#src/client/game/labels';
import { liveScores, placeOf, scoreDetail } from '#src/client/game/ScoreTrack';
import { Help } from '#src/client/help/Help';
import { companyOf } from '#src/game/cards';
import {
  ACTION_SLOTS,
  DEBT_PENALTY,
  DEPOSIT_STEP,
  DILUTION_PENALTY,
  HAND_LIMIT,
  MILESTONES_TO_END,
  PHILOSOPHY_YEARS,
  SLOT_NAMES,
} from '#src/game/constants';
import { PHILOSOPHIES } from '#src/game/data/philosophies';
import { debtCap, totalCashFlow } from '#src/game/rules';
import type { GameView, PhilosophySide, PlayerView } from '#src/game/types';

/** What one chosen side of a philosophy tile gives and forbids. */
function sideDetail(side: PhilosophySide): string[] {
  const tile = PHILOSOPHIES.find(spec =>
    spec.sides.some(option => option.id === side)
  );
  const chosen = tile?.sides.find(option => option.id === side);
  if (!tile || !chosen) return [];
  return [
    `${tile.name}：${chosen.name}（${chosen.english}）`,
    ...chosen.lines.map(line => `${line.label}：${line.text}`),
  ];
}

function Philosophies({ player }: { player: PlayerView }) {
  const sides = Object.values(player.philosophies);
  if (sides.length === 0)
    return (
      <Help
        topic='philosophy'
        className='muted'
        detail={[
          `第 ${PHILOSOPHY_YEARS.join('、')} 年的年末各翻定一块，${player.name} 还一块都没翻。`,
        ]}
      >
        还没有翻定理念
      </Help>
    );
  return (
    <>
      {sides.map(side => (
        <Help
          topic='philosophy'
          className='chip phil'
          key={side}
          detail={sideDetail(side)}
        >
          {SIDE_NAMES[side]}
        </Help>
      ))}
    </>
  );
}

function Stats({ game, playerIndex }: { game: GameView; playerIndex: number }) {
  const player = game.players[playerIndex];
  const scores = liveScores(game);
  const flow = totalCashFlow(player);
  const cap = debtCap(player);
  const interest = Math.floor(Math.max(player.cash, 0) / DEPOSIT_STEP);
  return (
    <span className='stats'>
      <Help
        topic='scoreTrack'
        className='stat-score'
        detail={scoreDetail(game, scores[playerIndex])}
      >
        分数 {scores[playerIndex].total} · 第 {placeOf(scores, playerIndex)}
      </Help>
      <Help
        topic='cash'
        detail={[
          `${player.name} 有 ${player.cash} 现金。按现在的数，年末存款利息是 ${interest}。`,
        ]}
      >
        现金 {player.cash}
      </Help>
      <Help
        topic='cashFlow'
        detail={[
          `${player.name} 所有公司的当前现金流合计 ${flow}。宏观牌和公司技能可能让年末实际收到的数不一样。`,
        ]}
      >
        现金流 {flow}
      </Help>
      <Help
        topic='debt'
        detail={[
          `${player.name} 有 ${player.debt} 个债务标记，上限 ${cap} 个。`,
          `按现在的数，终局 −${player.debt * DEBT_PENALTY} 分。`,
        ]}
      >
        债务 {player.debt} / {cap}
      </Help>
      <Help
        topic='dilution'
        detail={[
          `${player.name} 有 ${player.dilution} 个稀释标记，终局 −${player.dilution * DILUTION_PENALTY} 分。`,
        ]}
      >
        稀释 {player.dilution}
      </Help>
      <Help
        topic='exits'
        detail={[`${player.name} 已经主动退出 ${player.exits} 次。`]}
      >
        退出 {player.exits}
      </Help>
      <Help
        topic='hand'
        detail={[
          `${player.name} 有 ${player.handCount} 张手牌，年末上限 ${HAND_LIMIT} 张。`,
        ]}
      >
        <span data-anchor={`hand-${playerIndex}`}>手牌 {player.handCount}</span>
      </Help>
      <Help
        topic='milestone'
        detail={[
          `${player.name} 放了 ${player.milestones.length} 个里程碑标记，共 ${player.milestonePoints} 分。放到第 ${MILESTONES_TO_END} 个就触发终局。`,
        ]}
      >
        里程碑 {player.milestones.length} 个 · {player.milestonePoints} 分
      </Help>
    </span>
  );
}

export function PlayerPanel({
  game,
  playerIndex,
  acting,
}: {
  game: GameView;
  playerIndex: number;
  acting: boolean;
}) {
  const player = game.players[playerIndex];
  const isYou = game.you === playerIndex;
  return (
    <section
      className={acting ? 'player acting' : 'player'}
      data-anchor={`player-${playerIndex}`}
    >
      <header>
        <span
          className='seat-dot'
          style={{ background: PLAYER_COLORS[playerIndex] }}
        />
        <strong>{player.name}</strong>
        {isYou && <span className='chip'>你</span>}
        {player.isBot && <span className='chip'>电脑</span>}
        {game.startIndex === playerIndex && (
          <Help topic='startPlayer' className='chip'>
            起始玩家
          </Help>
        )}
        {game.trigger === playerIndex && (
          <Help topic='endgame' className='chip'>
            触发终局
          </Help>
        )}
        {acting && <span className='chip turn'>行动中</span>}
        <Stats game={game} playerIndex={playerIndex} />
      </header>
      <div className='player-line'>
        <Philosophies player={player} />
        <span className='discs'>
          {ACTION_SLOTS.map(slot => {
            const used = player.usedSlots.includes(slot);
            return (
              <Help
                key={slot}
                topic={slot}
                className={used ? 'disc used' : 'disc'}
                detail={[
                  used
                    ? `${player.name} 今年已经用过「${SLOT_NAMES[slot]}」。`
                    : `${player.name} 今年还没用「${SLOT_NAMES[slot]}」。`,
                ]}
              >
                {SLOT_NAMES[slot]}
              </Help>
            );
          })}
        </span>
      </div>
      <div className='cards'>
        {player.holdings.length === 0 && (
          <span className='muted'>还没有公司</span>
        )}
        {player.holdings.map(holding => (
          <CompanyCardView
            key={holding.cardId}
            card={companyOf(holding.cardId)}
            multiples={game.multiples}
            holding={holding}
            seat={player}
          />
        ))}
      </div>
    </section>
  );
}
