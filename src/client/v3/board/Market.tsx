import { Help } from '#src/client/help/Help';
import { Section } from '#src/client/v3/board/Section';
import { CompanyCard } from '#src/client/v3/cards/CompanyCard';
import type { GameView } from '#src/v3/view';

function DeckCounts({ game }: { game: GameView }) {
  const drivers = game.driverDiscard.length;
  const companies = game.companyDiscard.length;
  return (
    <Help
      topic='deck'
      className='plain'
      detail={[
        `公司牌库还有 ${game.companyDeckCount} 张，弃牌 ${companies} 张。`,
        `驱动牌库还有 ${game.driverDeckCount} 张，弃牌 ${drivers} 张。`,
        `宏观牌还有 ${game.macrosLeft} 张没翻。`,
      ]}
    >
      <span data-anchor='deck'>
        公司牌库 {game.companyDeckCount} · 驱动牌库 {game.driverDeckCount}
      </span>{' '}
      · <span data-anchor='discard'>弃牌 {companies + drivers}</span>
    </Help>
  );
}

/** The public market, priced for the player being looked at. */
export function Market({ game, viewed }: { game: GameView; viewed: number }) {
  return (
    <Section
      name='market'
      title='公开市场'
      topic='market'
      note={<DeckCounts game={game} />}
    >
      {game.market.map((cardId, marketIndex) =>
        cardId ? (
          <CompanyCard key={cardId} game={game} cardId={cardId} buyer={viewed} />
        ) : (
          <div className='card empty' key={`empty-${marketIndex}`} />
        )
      )}
    </Section>
  );
}
