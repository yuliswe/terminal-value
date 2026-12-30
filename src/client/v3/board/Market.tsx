import type { ReactNode } from 'react';
import { Help } from '#src/client/help/Help';
import type { HelpTopicId } from '#src/client/help/topics';
import { CardRow, Section } from '#src/client/v3/board/Section';
import { CompanyCard } from '#src/client/v3/cards/CompanyCard';
import { CardView } from '#src/client/v3/cards/CardView';
import { written } from '#src/client/v3/unwritten';
import { sectionOf } from '#src/v3/effects';
import type { MarketSection } from '#src/v3/types';
import type { GameView } from '#src/v3/view';

function DeckCounts({ game }: { game: GameView }) {
  const drivers = game.driverDiscardCount;
  const companies = game.companyDiscard.length;
  return (
    <Help
      topic='deck'
      className='plain'
      detail={[
        `公司牌库还有 ${game.companyDeckCount} 张，弃牌 ${companies} 张。`,
        `驱动牌库还有 ${game.driverDeckCount} 张，弃牌 ${drivers} 张。`,
        ...written('flagshipPile', game.flagshipDeckCount),
        `宏观牌还有 ${game.macrosLeft} 张没翻。`,
      ]}
    >
      <span data-anchor='deck'>
        公司牌库 {game.companyDeckCount} · 驱动牌库 {game.driverDeckCount}
      </span>{' '}
      · <span data-anchor='discard'>弃牌 {companies + drivers}</span> · 龙头牌叠{' '}
      {game.flagshipDeckCount}
    </Help>
  );
}

const HEADINGS: Record<MarketSection, { title: string; topic: HelpTopicId }> = {
  companies: { title: '公司', topic: 'market' },
  drivers: { title: '驱动牌', topic: 'driver' },
  flagships: { title: '龙头', topic: 'flagship' },
};

/** One of the three sections: its small heading over its cards. An empty slot keeps its place. */
function Group({
  game,
  section,
  empty,
  cardOf,
}: {
  game: GameView;
  section: MarketSection;
  /** What an empty slot says. */
  empty?: string;
  cardOf: (cardId: string) => ReactNode;
}) {
  const { title, topic } = HEADINGS[section];
  return (
    <div className={`market-group market-${section}`}>
      <h4>
        <Help topic={topic}>{title}</Help>
      </h4>
      <CardRow>
        {sectionOf(game, section).map((cardId, marketIndex) =>
          cardId ? (
            cardOf(cardId)
          ) : (
            <div className='card empty' key={`empty-${marketIndex}`}>
              {empty}
            </div>
          )
        )}
      </CardRow>
    </div>
  );
}

/** The public market in its three sections, priced for the player being looked at. */
export function Market({ game, viewed }: { game: GameView; viewed: number }) {
  const company = (cardId: string): ReactNode => (
    <CompanyCard key={cardId} game={game} cardId={cardId} buyer={viewed} />
  );
  return (
    <Section
      name='market'
      title='公开市场'
      topic='market'
      note={<DeckCounts game={game} />}
    >
      <Group game={game} section='companies' cardOf={company} />
      <div className='market-pair'>
        <Group
          game={game}
          section='drivers'
          cardOf={cardId => <CardView key={cardId} game={game} cardId={cardId} />}
        />
        <Group
          game={game}
          section='flagships'
          empty='没有龙头了'
          cardOf={company}
        />
      </div>
    </Section>
  );
}
