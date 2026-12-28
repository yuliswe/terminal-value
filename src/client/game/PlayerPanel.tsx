import { CompanyCardView } from '#src/client/game/Cards';
import { SIDE_NAMES } from '#src/client/game/labels';
import { companyOf } from '#src/game/cards';
import { ACTION_SLOTS, SLOT_NAMES } from '#src/game/constants';
import { debtCap, totalCashFlow } from '#src/game/rules';
import type { GameView, PlayerView } from '#src/game/types';

function Philosophies({ player }: { player: PlayerView }) {
  const sides = Object.values(player.philosophies);
  if (sides.length === 0) return <span className='muted'>还没有翻定理念</span>;
  return (
    <>
      {sides.map(side => (
        <span className='chip phil' key={side}>
          {SIDE_NAMES[side]}
        </span>
      ))}
    </>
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
    <section className={acting ? 'player acting' : 'player'}>
      <header>
        <strong>{player.name}</strong>
        {isYou && <span className='chip'>你</span>}
        {player.isBot && <span className='chip'>电脑</span>}
        {game.startIndex === playerIndex && (
          <span className='chip'>起始玩家</span>
        )}
        {game.trigger === playerIndex && <span className='chip'>触发终局</span>}
        {acting && <span className='chip turn'>行动中</span>}
        <span className='stats'>
          <span title='现金'>现金 {player.cash}</span>
          <span title='所有公司的现金流合计'>
            现金流 {totalCashFlow(player)}
          </span>
          <span title='债务标记，终局每个 −10'>
            债务 {player.debt} / {debtCap(player)}
          </span>
          <span title='稀释标记，终局每个 −10'>稀释 {player.dilution}</span>
          <span>退出 {player.exits}</span>
          <span>手牌 {player.handCount}</span>
          <span>
            里程碑 {player.milestones.length} 个 · {player.milestonePoints} 分
          </span>
        </span>
      </header>
      <div className='player-line'>
        <Philosophies player={player} />
        <span className='discs'>
          {ACTION_SLOTS.map(slot => (
            <span
              key={slot}
              className={player.usedSlots.includes(slot) ? 'disc used' : 'disc'}
            >
              {SLOT_NAMES[slot]}
            </span>
          ))}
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
