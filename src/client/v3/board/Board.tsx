import { Help } from '#src/client/help/Help';
import { MacroCard } from '#src/client/v3/board/MacroCard';
import { Milestones } from '#src/client/v3/board/Milestones';
import { MultipleTrack } from '#src/client/v3/board/MultipleTrack';
import { SettlementRow } from '#src/client/v3/board/SettlementRow';
import { CompanyCard } from '#src/client/v3/cards/CompanyCard';
import { ScoreTrack } from '#src/client/v3/score/ScoreTrack';
import { P } from '#src/v3/data/params';
import type { GameView } from '#src/v3/view';

function turnText(game: GameView): string {
  if (game.phase === 'founding') return '选创始公司';
  if (game.phase === 'settlement') return '财年结算中';
  if (game.phase === 'finished') return '已结束';
  const { turn } = game;
  return turn ? `轮到 ${game.players[turn.playerIndex].name}` : '';
}

function DeckCounts({ game }: { game: GameView }) {
  return (
    <Help
      topic='deck'
      className='muted small-text'
      detail={[
        `驱动牌库还有 ${game.driverDeckCount} 张，弃牌 ${game.driverDiscard.length} 张。`,
        `公司牌库还有 ${game.companyDeckCount} 张，弃牌 ${game.companyDiscard.length} 张。`,
        `宏观牌还有 ${game.macrosLeft} 张没翻。`,
      ]}
    >
      <span data-anchor='deck'>
        驱动牌库 {game.driverDeckCount} · 公司牌库 {game.companyDeckCount}
      </span>
      <br />
      <span data-anchor='discard'>
        弃牌 {game.driverDiscard.length} · {game.companyDiscard.length}
      </span>
    </Help>
  );
}

function Year({ game }: { game: GameView }) {
  return (
    <div className='year'>
      <Help
        topic='year'
        detail={[`现在是第 ${game.year} 年，一局最多 ${P.YEARS} 年。`]}
      >
        <span className='muted'>年份</span>{' '}
        <strong>
          {game.year} / {P.YEARS}
        </strong>
      </Help>
      <Help topic='turn' className='chip turn'>
        {turnText(game)}
      </Help>
      <DeckCounts game={game} />
    </div>
  );
}

function Market({ game }: { game: GameView }) {
  const leaving = game.players.length === 2 ? P.ROT2 : P.ROT;
  return (
    <>
      <h3>
        <Help topic='market'>公开市场</Help> · 调研可以拿走，年末弃掉最左边{' '}
        {leaving} 张
      </h3>
      <div className='cards market'>
        {game.market.map((cardId, marketIndex) =>
          cardId ? (
            <CompanyCard key={cardId} game={game} cardId={cardId} />
          ) : (
            <div className='card empty' key={`empty-${marketIndex}`} />
          )
        )}
      </div>
    </>
  );
}

export function Board({ game }: { game: GameView }) {
  return (
    <section className='board'>
      <ScoreTrack game={game} />
      <div className='board-top'>
        <Year game={game} />
        <MultipleTrack game={game} />
        <MacroCard game={game} />
      </div>
      <Milestones game={game} />
      <Market game={game} />
      <SettlementRow game={game} />
    </section>
  );
}
