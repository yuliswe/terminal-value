import { Help } from '#src/client/help/Help';
import { plain } from '#src/client/v3/labels';
import {
  incomeAbout,
  incomeFigure,
  INCOME_LABEL,
  INCOME_TOPIC,
} from '#src/client/v3/players/incomeAbout';
import { yearlyIncome } from '#src/v3/income';
import type { GameView } from '#src/v3/view';

/**
 * What the player's cash changes by at a fiscal settlement, and in brackets the parts that
 * add up to it. The cash flow always stands there; the other parts only while they are not 0.
 */
export function Income({
  game,
  playerIndex,
}: {
  game: GameView;
  playerIndex: number;
}) {
  const { total, parts } = yearlyIncome(game, playerIndex);
  const shown = parts.filter(part => part.kind === 'cashFlow' || part.amount !== 0);
  return (
    <span className='stat income'>
      收入 <b>{plain(total)}</b>（
      {shown.map(part => (
        <Help
          key={part.kind}
          topic={INCOME_TOPIC[part.kind]}
          className='income-part'
          about={incomeAbout(game, playerIndex, part)}
        >
          {INCOME_LABEL[part.kind]} <b>{incomeFigure(part)}</b>
        </Help>
      ))}
      ）
    </span>
  );
}
