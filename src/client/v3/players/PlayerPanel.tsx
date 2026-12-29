import { Help } from '#src/client/help/Help';
import { milestoneOf, milestonesToEnd } from '#src/client/v3/board/Milestones';
import { CompanyCard } from '#src/client/v3/cards/CompanyCard';
import {
  classes,
  plain,
  PLAYER_COLORS,
  SLOT_NAMES,
  SLOTS,
} from '#src/client/v3/labels';
import { Tiles } from '#src/client/v3/players/Tiles';
import { placeOf, scoreDetail } from '#src/client/v3/score/score';
import { P } from '#src/v3/data/params';
import {
  cashFlowOf,
  holdingLimit,
  interestDue,
  totalDebt,
} from '#src/v3/rules';
import { handLimit } from '#src/v3/settlement';
import type { ActionSlot } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

type PlayerProps = { game: GameView; playerIndex: number };

function MoneyStats({ game, playerIndex }: PlayerProps) {
  const player = game.players[playerIndex];
  const flow = player.holdings.reduce(
    (sum, holding) => sum + cashFlowOf(player, holding),
    0
  );
  const debt = totalDebt(player);
  return (
    <>
      <Help topic='cash' detail={[`${player.name} 有 ${player.cash} 现金。`]}>
        现金 <b>{player.cash}</b>
      </Help>
      {player.owed > 0 && (
        <Help
          topic='default'
          className='owed'
          detail={[
            `${player.name} 欠 ${player.owed}：退出时还债的钱不够，今年财年结算第 5 步要付。`,
          ]}
        >
          欠款 {player.owed}
        </Help>
      )}
      <Help
        topic='cashFlow'
        detail={[
          `${player.name} 所有公司的当前现金流合计 ${plain(flow)}，不含行业特性、宏观牌和技能当年给的加减。`,
        ]}
      >
        现金流 {plain(flow)}
      </Help>
      {debt > 0 && (
        <Help
          topic='debt'
          detail={[
            `${player.name} 的公司上一共有 ${debt} 个债务标记，今年要付利息 ${interestDue(game, player)}，终局 −${P.DEBT * debt} 分。`,
          ]}
        >
          债务 {debt}
        </Help>
      )}
    </>
  );
}

function Stats({ game, playerIndex }: PlayerProps) {
  const player = game.players[playerIndex];
  const line = game.scores[playerIndex];
  return (
    <span className='stats'>
      <Help
        topic='scoreTrack'
        className='stat-score'
        detail={scoreDetail(game, line)}
      >
        分数 {plain(line.total)} · 第 {placeOf(game.scores, playerIndex)}
      </Help>
      <MoneyStats game={game} playerIndex={playerIndex} />
      <Help
        topic='hand'
        detail={[
          `${player.name} 有 ${player.handCount} 张手牌，年末上限 ${handLimit(player)} 张。`,
        ]}
      >
        <span data-anchor={`hand-${playerIndex}`}>手牌 {player.handCount}</span>
      </Help>
      <Help
        topic='exits'
        detail={[`${player.name} 已经主动退出 ${player.exits} 次。`]}
      >
        退出 {player.exits}
      </Help>
      <Help
        topic='milestone'
        detail={[
          `${player.name} 有 ${player.milestones.length} 张里程碑，共 ${P.MSR_PTS * player.milestones.length} 分。拿到第 ${milestonesToEnd(game)} 张就触发终局。`,
          ...player.milestones.map(id => `「${milestoneOf(id).name}」`),
        ]}
      >
        里程碑 {player.milestones.length} / {milestonesToEnd(game)}
      </Help>
    </span>
  );
}

function Disc({
  name,
  slot,
  used,
}: {
  name: string;
  slot: ActionSlot;
  used: boolean;
}) {
  return (
    <Help
      topic={slot}
      className={classes('disc', used && 'used')}
      detail={[
        used
          ? `${name} 今年已经用过「${SLOT_NAMES[slot]}」。`
          : `${name} 今年还没用「${SLOT_NAMES[slot]}」。`,
      ]}
    >
      {SLOT_NAMES[slot]}
    </Help>
  );
}

function Badges({ game, playerIndex }: PlayerProps) {
  const player = game.players[playerIndex];
  return (
    <>
      {game.you === playerIndex && <span className='chip'>你</span>}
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
      {game.awaited === playerIndex && <span className='chip turn'>行动中</span>}
    </>
  );
}

function Companies({ game, playerIndex }: PlayerProps) {
  const player = game.players[playerIndex];
  return (
    <>
      <div className='small-text muted'>
        <Help
          topic='holdings'
          detail={[
            `${player.name} 有 ${player.holdings.length} 家公司，持仓上限 ${holdingLimit(player)} 家。`,
          ]}
        >
          公司 {player.holdings.length} / {holdingLimit(player)}
        </Help>
      </div>
      <div className='cards'>
        {player.holdings.map(holding => (
          <CompanyCard
            key={holding.cardId}
            game={game}
            cardId={holding.cardId}
            holding={holding}
            playerIndex={playerIndex}
          />
        ))}
      </div>
    </>
  );
}

export function PlayerPanel({ game, playerIndex }: PlayerProps) {
  const player = game.players[playerIndex];
  const acting = game.awaited === playerIndex;
  return (
    <section
      className={classes('player', acting && 'acting')}
      data-anchor={`player-${playerIndex}`}
    >
      <header>
        <span
          className='seat-dot'
          style={{ background: PLAYER_COLORS[playerIndex] }}
        />
        <strong>{player.name}</strong>
        <Badges game={game} playerIndex={playerIndex} />
        <Stats game={game} playerIndex={playerIndex} />
      </header>
      <div className='player-line'>
        <Tiles game={game} playerIndex={playerIndex} />
        <span className='discs'>
          {SLOTS.map(slot => (
            <Disc
              key={slot}
              name={player.name}
              slot={slot}
              used={player.usedSlots.includes(slot)}
            />
          ))}
        </span>
      </div>
      <Companies game={game} playerIndex={playerIndex} />
    </section>
  );
}
