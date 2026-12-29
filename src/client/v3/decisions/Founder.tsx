import { HelpMark } from '#src/client/help/Help';
import { CardView } from '#src/client/v3/cards/CardView';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import { optionsOf } from '#src/client/v3/options';
import { companyOf } from '#src/v3/cards';
import { founderPrice } from '#src/v3/setup';

/** Setup: buy one of two companies. With too little cash for either, the cheaper takes it all. */
export function Founder({ game, me, decision, ask }: DecisionProps<'founder'>) {
  const { cash } = game.players[me];
  const options = optionsOf(game, 'founder');
  return (
    <div className='form'>
      <h4>
        选一家创始公司，按当前价格买下，另一张弃掉。你有 {cash} 现金。{' '}
        <HelpMark topic='founder' />
      </h4>
      <div className='cards'>
        {decision.options.map(cardId => {
          const option = options.find(candidate => candidate.cardId === cardId);
          const paid = Math.min(founderPrice(game, cardId), cash);
          const { name } = companyOf(cardId);
          return (
            <CardView key={cardId} game={game} cardId={cardId}>
              <button
                className='primary card-pick'
                disabled={!option}
                onClick={() =>
                  option &&
                  ask(option, `付 ${paid} 买下「${name}」`, '另一张会弃掉')
                }
              >
                {option ? `付 ${paid} 买下` : '买不起'}
              </button>
            </CardView>
          );
        })}
      </div>
    </div>
  );
}
