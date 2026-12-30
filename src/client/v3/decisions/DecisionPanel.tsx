import { HelpMark } from '#src/client/help/Help';
import { BackButtons } from '#src/client/v3/actions/BackButtons';
import { useQuestion } from '#src/client/v3/actions/useQuestion';
import { AnswerBid, Bid } from '#src/client/v3/decisions/Bidding';
import { CardView } from '#src/client/v3/cards/CardView';
import { CompanyCard } from '#src/client/v3/cards/CompanyCard';
import { ChooseCards } from '#src/client/v3/decisions/ChooseCards';
import { AnswerRaise, Raise } from '#src/client/v3/decisions/Raising';
import { Follow } from '#src/client/v3/decisions/Follow';
import { Reinvest } from '#src/client/v3/decisions/Reinvest';
import { Offer, PickOffer } from '#src/client/v3/decisions/SaleInquiry';
import { Takeover } from '#src/client/v3/decisions/Takeover';
import { Tile } from '#src/client/v3/decisions/Tile';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import type { OnAction } from '#src/client/v3/options';
import type { Decision, DecisionKind } from '#src/v3/state';
import type { GameView } from '#src/v3/view';

type PanelProps = {
  game: GameView;
  me: number;
  decision: Decision;
  onAction: OnAction;
};

type AnyDecision = Omit<DecisionProps<DecisionKind>, 'decision'> & {
  decision: Decision;
};

function DecisionForm({ decision, ...rest }: AnyDecision) {
  switch (decision.kind) {
    case 'bid':
      return <Bid {...rest} decision={decision} />;
    case 'answerBid':
      return <AnswerBid {...rest} decision={decision} />;
    case 'raise':
      return <Raise {...rest} decision={decision} />;
    case 'answerRaise':
      return <AnswerRaise {...rest} decision={decision} />;
    case 'takeover':
      return <Takeover {...rest} decision={decision} />;
    case 'reinvest':
      return <Reinvest {...rest} decision={decision} />;
    case 'follow':
      return <Follow {...rest} decision={decision} />;
    case 'offer':
      return <Offer {...rest} decision={decision} />;
    case 'pickOffer':
      return <PickOffer {...rest} decision={decision} />;
    // The others are answered by choosing cards.
    default:
      return null;
  }
}

/** Cards the viewer has just been dealt and has to choose among. */
function DealtCards({
  game,
  me,
  decision,
  onAction,
}: PanelProps & { decision: Extract<Decision, { kind: 'founder' | 'keep' }> }) {
  const founder = decision.kind === 'founder';
  return (
    <ChooseCards
      game={game}
      me={me}
      kind={decision.kind}
      onAction={onAction}
      title={
        <>
          {founder
            ? `选一家创始公司，按当前价格买下，另一张弃掉。你有 ${game.players[me].cash} 现金。`
            : `你抽到了 ${decision.options.length} 张驱动牌，留 ${decision.kind === 'keep' ? decision.keep : 0} 张，其余弃掉`}{' '}
          <HelpMark topic={founder ? 'founder' : 'research'} />
        </>
      }
    >
      {decision.options.map(cardId => (
        <CardView key={cardId} game={game} cardId={cardId} />
      ))}
    </ChooseCards>
  );
}

/** The companies turned up in a bankruptcy reorganization, at their listed price. */
function ReorgCards({
  game,
  me,
  decision,
  onAction,
}: PanelProps & { decision: Extract<Decision, { kind: 'reorgBuy' }> }) {
  return (
    <ChooseCards
      game={game}
      me={me}
      kind='reorgBuy'
      onAction={onAction}
      title={
        <>
          破产重组：买下其中一家 <HelpMark topic='reorg' />
        </>
      }
    >
      {decision.options.map(cardId => (
        <CompanyCard key={cardId} game={game} cardId={cardId} listed />
      ))}
    </ChooseCards>
  );
}

/** The choice the game is waiting for the viewer to make, when it needs a form. */
export function DecisionPanel(props: PanelProps) {
  const { decision } = props;
  if (decision.kind === 'tile') return <Tile {...props} />;
  if (decision.kind === 'reorgBuy')
    return <ReorgCards {...props} decision={decision} />;
  return decision.kind === 'founder' || decision.kind === 'keep' ? (
    <DealtCards {...props} decision={decision} />
  ) : (
    <AskedForm {...props} />
  );
}

/** A decision in words or numbers; a final one is asked about once before it is sent. */
function AskedForm({
  game,
  me,
  decision,
  onAction,
}: PanelProps) {
  const { send, ask, question, cancel } = useQuestion(game, onAction);
  return (
    <>
      {question}
      <div hidden={question !== null}>
        <DecisionForm
          game={game}
          me={me}
          decision={decision}
          send={send}
          ask={ask}
        />
      </div>
      <div className='row form-end'>
        <BackButtons onStep={question ? cancel : undefined} />
      </div>
    </>
  );
}
