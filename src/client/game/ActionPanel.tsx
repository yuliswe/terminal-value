import { type ComponentType, useState } from 'react';
import { CardView } from '#src/client/game/Cards';
import { OperatePanel } from '#src/client/game/OperatePanel';
import { settledValue, valueRowName } from '#src/client/game/ScoreTrack';
import { TurnDelta } from '#src/client/game/TurnDelta';
import { Help, HelpMark } from '#src/client/help/Help';
import { cardName, companyOf, driverTypeOf, isCompany } from '#src/game/cards';
import {
  ACTION_SLOTS,
  DEBT_CASH,
  DEBT_PENALTY,
  DILUTION_PENALTY,
  MILESTONES_TO_END,
  SLOT_NAMES,
} from '#src/game/constants';
import { MILESTONES } from '#src/game/data/milestones';
import { claimableMilestones } from '#src/game/milestones';
import {
  acquireBlock,
  acquirePrice,
  canUseControlPremium,
  debtCap,
  debtProceeds,
  equityProceeds,
  liquidationValue,
  reinvestCost,
  saleBase,
  salePrice,
} from '#src/game/rules';
import { newHolding } from '#src/game/draft';
import type { Action, ActionSlot, GameView } from '#src/game/types';

type PanelProps = {
  game: GameView;
  me: number;
  onAction: (action: Action) => void;
};

function hasDriver(game: GameView, me: number, type: string): boolean {
  return game.players[me].hand.some(cardId => driverTypeOf(cardId) === type);
}

type ResearchChoice = Extract<Action, { type: 'research' }>;

/** Drawing shows new cards, so it is asked for twice: pick, then confirm. */
function ConfirmDraw({
  what,
  onConfirm,
  onCancel,
}: {
  what: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className='notice confirm-draw'>
      <div>
        你选了：<strong>{what}</strong>
      </div>
      <div>
        确认后会立即抽牌。看到新牌之后，这一步不能撤销。{' '}
        <HelpMark topic='confirm' />
      </div>
      <div className='row'>
        <button className='primary' onClick={onConfirm}>
          确认，抽牌
        </button>
        <button onClick={onCancel}>再想想</button>
      </div>
    </div>
  );
}

function ResearchForm({ game, onAction }: PanelProps) {
  const [choice, setChoice] = useState<ResearchChoice | null>(null);
  const picked = choice?.source === 'market' ? choice.marketIndex : null;
  const pickedCard = picked === null ? null : game.market[picked];
  const what = pickedCard
    ? `从公开市场拿走「${cardName(pickedCard)}」，再从牌库抽 1 张`
    : '从牌库抽 3 张，留 2 张弃 1 张';

  return (
    <div className='form'>
      <h4>
        调研：二选一 <HelpMark topic='research' />
      </h4>
      {game.market.map((cardId, marketIndex) =>
        cardId ? (
          <div className='form-row' key={cardId}>
            <span className='row-name'>
              <strong>{cardName(cardId)}</strong>
            </span>
            <button
              className={picked === marketIndex ? 'chosen' : ''}
              onClick={() =>
                setChoice({ type: 'research', source: 'market', marketIndex })
              }
            >
              拿走这张，再从牌库抽 1 张
            </button>
          </div>
        ) : null
      )}
      <div className='row'>
        <button
          className={choice?.source === 'deck' ? 'chosen' : ''}
          onClick={() => setChoice({ type: 'research', source: 'deck' })}
        >
          从牌库抽 3 张，留 2 张弃 1 张
        </button>
      </div>
      {choice && (
        <ConfirmDraw
          what={what}
          onConfirm={() => onAction(choice)}
          onCancel={() => setChoice(null)}
        />
      )}
    </div>
  );
}

function AcquireForm({ game, me, onAction }: PanelProps) {
  const player = game.players[me];
  const canDiscount = hasDriver(game, me, 'illiquidity');
  const [illiquidity, setIlliquidity] = useState(false);
  const [firstMover, setFirstMover] = useState(true);
  const companies = player.hand.filter(isCompany).map(companyOf);

  return (
    <div className='form'>
      <h4>
        收购：打出手牌里的一家公司，付价格，该行业倍数 +1{' '}
        <HelpMark topic='acquire' />
      </h4>
      {companies.length === 0 && (
        <p className='muted'>手里没有公司牌。先用调研拿牌。</p>
      )}
      {canDiscount && (
        <label className='check'>
          <input
            type='checkbox'
            checked={illiquidity}
            onChange={event => setIlliquidity(event.target.checked)}
          />
          同时打出「流动性折价」：价格减去定价基数
        </label>
      )}
      {companies.map(card => {
        const price = acquirePrice({
          card,
          multiples: game.multiples,
          philosophies: player.philosophies,
          illiquidity: canDiscount && illiquidity,
        });
        const blocked = acquireBlock(player, card, price);
        const later = settledValue({
          holding: newHolding(card.id, price),
          seat: player,
          multiples: game.multiples,
        });
        const extra =
          card.skill === 'firstMover'
            ? reinvestCost(newHolding(card.id, 0), player, 0)
            : 0;
        // The server takes the price first; the marker needs cash left over.
        const canAffordExtra = player.cash - price >= extra;
        return (
          <div className='form-row' key={card.id}>
            <span className='row-name'>
              <strong>{card.name}</strong>
              <span className='muted'> {blocked ?? ''}</span>
              <span className='row-note'>
                过了今年的结算按{valueRowName(player)}算 {later.value} 分
                {later.cashFlow > 0
                  ? `（现金流 ${later.cashFlow} × ${later.multiple}）`
                  : `（现金流 ${later.cashFlow}，要先养大）`}
                {card.stage === 'decline' && '。衰退期：每年结算现金流再 −1'}
              </span>
            </span>
            {card.skill === 'firstMover' && (
              <label className='check'>
                <input
                  type='checkbox'
                  checked={firstMover && canAffordExtra}
                  disabled={!canAffordExtra}
                  onChange={event => setFirstMover(event.target.checked)}
                />
                先发优势：再付 {extra} 放 1 个增长标记
                {!canAffordExtra && '（买完现金不够）'}
              </label>
            )}
            <button
              disabled={blocked !== null}
              onClick={() =>
                onAction({
                  type: 'acquire',
                  cardId: card.id,
                  illiquidity: canDiscount && illiquidity,
                  firstMover:
                    card.skill === 'firstMover' && firstMover && canAffordExtra,
                })
              }
            >
              付 {price} 收购
            </button>
          </div>
        );
      })}
    </div>
  );
}

function FinanceForm({ game, me, onAction }: PanelProps) {
  const player = game.players[me];
  const [raise, setRaise] = useState<'debt' | 'equity' | null>(null);
  const [repay, setRepay] = useState(0);
  const { financing } = player.philosophies;
  const debtOpen =
    financing !== 'equity' && player.debt - repay < debtCap(player);
  const equityOpen = financing !== 'leverage';
  const proceeds =
    raise === 'debt'
      ? debtProceeds(player)
      : raise === 'equity'
        ? equityProceeds(player)
        : 0;
  const cashAfter = player.cash + proceeds - repay * DEBT_CASH;

  return (
    <div className='form'>
      <h4>
        融资：发债或增发二选一，同时可以还债 <HelpMark topic='finance' />
      </h4>
      <div className='row'>
        <button
          className={raise === 'debt' ? 'chosen' : ''}
          disabled={!debtOpen}
          onClick={() => setRaise(raise === 'debt' ? null : 'debt')}
        >
          发债：得 {debtProceeds(player)}，拿 1 个债务标记
        </button>
        <button
          className={raise === 'equity' ? 'chosen' : ''}
          disabled={!equityOpen}
          onClick={() => setRaise(raise === 'equity' ? null : 'equity')}
        >
          增发：得 {equityProceeds(player)}，拿 1 个稀释标记
        </button>
      </div>
      <p className='muted'>
        债务上限 {debtCap(player)}（成熟期与衰退期公司数）。每个
        <Help topic='debt'>债务标记</Help>每年付 1 利息，终局 −{DEBT_PENALTY}
        ；每个<Help topic='dilution'>稀释标记</Help>终局 −{DILUTION_PENALTY}。
      </p>
      {player.debt > 0 && (
        <div className='form-row'>
          <span className='row-name'>还债：每付 10 现金弃 1 个债务标记</span>
          <button disabled={repay <= 0} onClick={() => setRepay(repay - 1)}>
            −
          </button>
          <strong>{repay}</strong>
          <button
            disabled={repay >= player.debt}
            onClick={() => setRepay(repay + 1)}
          >
            +
          </button>
        </div>
      )}
      <div className='row'>
        <button
          className='primary'
          disabled={cashAfter < 0 || (raise === null && repay === 0)}
          onClick={() => onAction({ type: 'finance', raise, repay })}
        >
          确认（之后现金 {cashAfter}）
        </button>
      </div>
    </div>
  );
}

function ExitForm({ game, me, onAction }: PanelProps) {
  const player = game.players[me];
  const hasPremium = hasDriver(game, me, 'controlPremium');
  const [premium, setPremium] = useState(false);

  return (
    <div className='form'>
      <h4>
        退出：出售或清算一家公司。出售后该行业倍数 −1 <HelpMark topic='exit' />
      </h4>
      {player.holdings.length === 0 && <p className='muted'>你还没有公司。</p>}
      {hasPremium && (
        <label className='check'>
          <input
            type='checkbox'
            checked={premium}
            onChange={event => setPremium(event.target.checked)}
          />
          出售时打出「控制权溢价」：按高一档的倍数读价
        </label>
      )}
      {player.holdings.map(holding => {
        const card = companyOf(holding.cardId);
        const controlPremium =
          hasPremium && premium && canUseControlPremium(card, game.multiples);
        const price = salePrice({
          holding,
          seat: player,
          multiples: game.multiples,
          controlPremium,
        });
        const sellable = saleBase(holding, player) > 0;
        return (
          <div className='form-row' key={holding.cardId}>
            <span className='row-name'>
              <strong>{card.name}</strong>
              {holding.isNew && (
                <>
                  {' '}
                  <Help topic='lockup' className='muted'>
                    今年新购，不能退出
                  </Help>
                </>
              )}
            </span>
            <button
              disabled={holding.isNew || !sellable}
              onClick={() =>
                onAction({
                  type: 'exit',
                  cardId: holding.cardId,
                  mode: 'sell',
                  controlPremium,
                })
              }
            >
              {sellable ? `出售得 ${price}` : '基数为 0，不能出售'}
            </button>
            <button
              disabled={holding.isNew}
              onClick={() =>
                onAction({
                  type: 'exit',
                  cardId: holding.cardId,
                  mode: 'liquidate',
                })
              }
            >
              清算得 {liquidationValue(holding)}
            </button>
          </div>
        );
      })}
    </div>
  );
}

function OperateStart({ onAction }: PanelProps) {
  return (
    <div className='form'>
      <h4>
        经营：至多打 2 张驱动牌，并可给公司再投资 <HelpMark topic='operate' />
      </h4>
      <div className='row'>
        <button
          className='primary'
          onClick={() => onAction({ type: 'operate' })}
        >
          开始经营
        </button>
      </div>
    </div>
  );
}

const FORMS: Record<ActionSlot, ComponentType<PanelProps>> = {
  research: ResearchForm,
  acquire: AcquireForm,
  operate: OperateStart,
  finance: FinanceForm,
  exit: ExitForm,
};

function ChooseAction(props: PanelProps) {
  const { game, me, onAction } = props;
  const [slot, setSlot] = useState<ActionSlot | null>(null);
  const player = game.players[me];
  const Form = slot ? FORMS[slot] : null;

  return (
    <>
      <div className='tabs'>
        {ACTION_SLOTS.map(candidate => {
          const used = !game.turn.final && player.usedSlots.includes(candidate);
          return (
            <button
              key={candidate}
              className={slot === candidate ? 'tab chosen' : 'tab'}
              disabled={used}
              onClick={() => setSlot(candidate)}
            >
              {SLOT_NAMES[candidate]}
              {used && '（已用）'}
            </button>
          );
        })}
      </div>
      {game.turn.final && (
        <p className='notice'>
          这是你的最后一个行动，五个行动任选。行业倍数已经冻结。{' '}
          <HelpMark topic='endgame' />
        </p>
      )}
      {Form && slot ? (
        <>
          <Form {...props} />
          <button
            className='link'
            onClick={() => onAction({ type: 'pass', slot })}
          >
            空过：只把圆片放在「{SLOT_NAMES[slot]}」，什么都不做
          </button>
        </>
      ) : (
        <p className='muted'>
          选一个行动。每个行动每年只能用一次。{' '}
          <Help topic='turn'>行动怎么做</Help>
        </p>
      )}
    </>
  );
}

function KeepCards({
  game,
  cards,
  onAction,
}: PanelProps & { cards: string[] }) {
  return (
    <div className='form'>
      <h4>
        你抽到了这 3 张，弃掉 1 张，另外 2 张进手牌{' '}
        <HelpMark topic='research' />
      </h4>
      <div className='cards'>
        {cards.map(cardId => (
          <CardView key={cardId} cardId={cardId} multiples={game.multiples}>
            <button
              className='discard-pick'
              onClick={() =>
                onAction({ type: 'researchKeep', discard: cardId })
              }
            >
              弃掉这张
            </button>
          </CardView>
        ))}
      </div>
    </div>
  );
}

function ConfirmTurn({ game, me, onAction }: PanelProps) {
  const open = game.turn.claimed ? [] : claimableMilestones(game, me);
  const count = game.players[me].milestones.length;
  return (
    <div className='form'>
      <h4>
        行动做完了。确认后轮到下一位，之后就不能再撤销。{' '}
        <HelpMark topic='confirm' />
      </h4>
      {open.length > 0 && (
        <>
          <p className='muted'>
            你满足<Help topic='milestone'>里程碑</Help>
            的条件，可以先放 1 个标记，也可以不放。
          </p>
          {count === MILESTONES_TO_END - 1 && (
            <p className='notice'>
              这会是你的第 {MILESTONES_TO_END} 个标记：放下就
              <Help topic='endgame'>触发终局</Help>，你不再行动。
            </p>
          )}
          <div className='row'>
            {open.map(id => (
              <button
                key={id}
                onClick={() => onAction({ type: 'claim', milestone: id })}
              >
                放「{MILESTONES[id].name}」
              </button>
            ))}
          </div>
        </>
      )}
      {!game.turn.canUndo && (
        <p className='muted'>
          这回合没有可以撤销的行动。看到新牌之后，不能撤回到抽牌之前。
        </p>
      )}
      <div className='row'>
        <button
          className='primary'
          onClick={() => onAction({ type: 'endTurn' })}
        >
          确认，结束回合
        </button>
      </div>
    </div>
  );
}

function StagePanel(props: PanelProps) {
  const { game, onAction } = props;
  const { stage } = game.turn;
  switch (stage.kind) {
    case 'choose':
      return <ChooseAction {...props} />;
    case 'researchKeep':
      return <KeepCards {...props} cards={stage.cards} />;
    case 'operate':
      return <OperatePanel {...props} progress={stage.progress} />;
    case 'swap':
      return (
        <>
          <p className='notice'>
            你腾出了位置，可以立即从手牌收购一家公司。 <HelpMark topic='swap' />
          </p>
          <AcquireForm {...props} />
          <button onClick={() => onAction({ type: 'skipSwap' })}>不换仓</button>
        </>
      );
    case 'confirm':
      return <ConfirmTurn {...props} />;
  }
}

/** What the player whose turn it is can do right now. */
export function ActionPanel(props: PanelProps) {
  const { game, me, onAction } = props;
  return (
    <>
      {game.turn.stage.kind !== 'choose' && <TurnDelta game={game} me={me} />}
      <StagePanel {...props} />
      {game.turn.canUndo && (
        <div className='row'>
          <button className='undo' onClick={() => onAction({ type: 'undo' })}>
            ↩ 撤销，重新来
          </button>
        </div>
      )}
    </>
  );
}
