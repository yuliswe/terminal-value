import { Help } from '#src/client/help/Help';
import { SETTLEMENT_STEPS } from '#src/client/help/settlementSteps';
import { classes } from '#src/client/v3/labels';
import type { GameView } from '#src/v3/view';

/** The ten settlement step cards in their row, with the one being carried out lit. */
export function SettlementRow({ game }: { game: GameView }) {
  const current = game.settlement?.step ?? 0;
  return (
    <div className='settlement-row'>
      <Help topic='settlement' className='muted'>
        财年结算
      </Help>
      {SETTLEMENT_STEPS.map((step, index) => (
        <Help
          key={step.name}
          topic='settlement'
          className={classes('step-card', index + 1 === current && 'now')}
          detail={[
            `第 ${index + 1} 步 · ${step.name}（${step.english}）：${step.text}`,
          ]}
        >
          {index + 1} {step.name}
        </Help>
      ))}
    </div>
  );
}
