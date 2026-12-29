import { useAskTwice } from '#src/client/v3/actions/useAskTwice';
import { AnswerBid, Bid } from '#src/client/v3/decisions/Bidding';
import { Founder } from '#src/client/v3/decisions/Founder';
import { Discard, Keep, PickMarket } from '#src/client/v3/decisions/PickCards';
import { Default, Lender, Spinout } from '#src/client/v3/decisions/PickCompany';
import { Reinvest } from '#src/client/v3/decisions/Reinvest';
import { Takeover } from '#src/client/v3/decisions/Takeover';
import { Tile } from '#src/client/v3/decisions/Tile';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import type { OnAction } from '#src/client/v3/options';
import type { Decision, DecisionKind } from '#src/v3/state';
import type { GameView } from '#src/v3/view';

type AnyDecision = Omit<DecisionProps<DecisionKind>, 'decision'> & {
  decision: Decision;
};

function DecisionForm({ decision, ...rest }: AnyDecision) {
  switch (decision.kind) {
    case 'founder':
      return <Founder {...rest} decision={decision} />;
    case 'bid':
      return <Bid {...rest} decision={decision} />;
    case 'answerBid':
      return <AnswerBid {...rest} decision={decision} />;
    case 'keep':
      return <Keep {...rest} decision={decision} />;
    case 'pickMarket':
      return <PickMarket {...rest} decision={decision} />;
    case 'lender':
      return <Lender {...rest} decision={decision} />;
    case 'takeover':
      return <Takeover {...rest} decision={decision} />;
    case 'spinout':
      return <Spinout {...rest} decision={decision} />;
    case 'reinvest':
      return <Reinvest {...rest} decision={decision} />;
    case 'default':
      return <Default {...rest} decision={decision} />;
    case 'tile':
      return <Tile {...rest} decision={decision} />;
    case 'discard':
      return <Discard {...rest} decision={decision} />;
  }
}

/** The choice the game is waiting for the viewer to make. */
export function DecisionPanel({
  game,
  me,
  decision,
  onAction,
}: {
  game: GameView;
  me: number;
  decision: Decision;
  onAction: OnAction;
}) {
  const { send, ask, question } = useAskTwice(game, onAction);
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
    </>
  );
}
