import { Help } from '#src/client/help/Help';
import { CardRow, Section } from '#src/client/v3/board/Section';
import { CompanyCard } from '#src/client/v3/cards/CompanyCard';
import { classes, PLAYER_COLORS } from '#src/client/v3/labels';
import { calledName, ownerText, seatOrder } from '#src/client/v3/players/seats';
import { holdingLimit } from '#src/v3/rules';
import type { GameView } from '#src/v3/view';

type CompaniesProps = {
  game: GameView;
  viewed: number;
  onView: (playerIndex: number) => void;
  /** Players with cards that can be chosen now, other than the one on show. */
  calling: number[];
};

function HoldingCount({ game, viewed }: Pick<CompaniesProps, 'game' | 'viewed'>) {
  const player = game.players[viewed];
  const count = player.holdings.length;
  const limit = holdingLimit(player);
  return (
    <Help
      topic='holdings'
      className='plain'
      detail={[`${player.name} 有 ${count} 家公司，持仓上限 ${limit} 家。`]}
    >
      {count} / {limit} 家
    </Help>
  );
}

/** One chip per player; the filled one is the player the table is showing. */
function PlayerChips({ game, viewed, onView, calling }: CompaniesProps) {
  return (
    <div className='player-chips'>
      {seatOrder(game).map(playerIndex => (
        <button
          key={playerIndex}
          className={classes(
            'player-chip',
            playerIndex === viewed && 'viewed',
            calling.includes(playerIndex) && 'pick-open'
          )}
          aria-pressed={playerIndex === viewed}
          onClick={() => onView(playerIndex)}
        >
          <span style={{ color: PLAYER_COLORS[playerIndex] }}>●</span>{' '}
          {calledName(game, playerIndex)}
        </button>
      ))}
    </div>
  );
}

/** The companies of the player being looked at. */
export function Companies(props: CompaniesProps) {
  const { game, viewed } = props;
  const { holdings } = game.players[viewed];
  return (
    <Section
      name='companies'
      title={`${ownerText(game, viewed)}公司`}
      topic='holdings'
      note={
        <>
          <HoldingCount game={game} viewed={viewed} />
          <PlayerChips {...props} />
        </>
      }
    >
      <CardRow>
        {holdings.length === 0 && <p className='row-empty'>还没有公司</p>}
        {holdings.map(holding => (
          <CompanyCard
            key={holding.cardId}
            game={game}
            cardId={holding.cardId}
            holding={holding}
            playerIndex={viewed}
          />
        ))}
      </CardRow>
    </Section>
  );
}
