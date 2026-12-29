import { useState } from 'react';
import { Help, HelpMark } from '#src/client/help/Help';
import type { DecisionProps } from '#src/client/v3/decisions/form';
import { type OptionOf, optionsOf } from '#src/client/v3/options';
import { companyOf } from '#src/v3/cards';
import { P } from '#src/v3/data/params';
import { stepBlock } from '#src/v3/growth';
import { interestDue, trackLength, upgradesOf } from '#src/v3/rules';
import { reinvestPrice } from '#src/v3/settlement';
import type { Holding, Seat } from '#src/v3/types';

type Discounts = { compound: boolean; spill: boolean };

const BLOCKS = {
  full: '格子已经走完',
  cap: '今年已经走了两格',
  needs: '下一格是升级格，要素没有配齐，走不了',
} as const;

/** What the next cell brings, read off the card. */
function gainNote(holding: Holding): string {
  const card = companyOf(holding.cardId);
  const next = holding.growth + 1;
  const gain = card.gains[next] - card.gains[holding.growth];
  const upgrades =
    upgradesOf({ ...holding, growth: next }) > upgradesOf(holding);
  return `走到第 ${next} 格，现金流 +${gain}${upgrades ? '，并且升级' : ''}`;
}

function blockNote(seat: Seat, holding: Holding): string {
  const block = stepBlock(seat, holding);
  return block ? BLOCKS[block] : '今年不能再付再投资';
}

function DiscountToggle({
  topic,
  label,
  checked,
  onChange,
}: {
  topic: 'philosophy' | 'skill';
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className='check'>
      <input
        type='checkbox'
        checked={checked}
        onChange={event => onChange(event.target.checked)}
      />
      {label} <HelpMark topic={topic} />
    </label>
  );
}

function PayButton({
  game,
  me,
  ask,
  option,
}: Pick<DecisionProps<'reinvest'>, 'game' | 'me' | 'ask'> & {
  option: OptionOf<'reinvest'>;
}) {
  const price = reinvestPrice(game, me, option);
  const { name } = companyOf(option.cardId);
  return (
    <button
      onClick={() =>
        ask(option, `付 ${price} 给「${name}」再投资`, '付出去的钱拿不回来')
      }
    >
      {price === 0 ? '免费走一格' : `付 ${price} 走一格`}
    </button>
  );
}

function CompanyRow(
  props: DecisionProps<'reinvest'> & { holding: Holding; discounts: Discounts }
) {
  const { game, me, holding, discounts } = props;
  const player = game.players[me];
  const mine = optionsOf(game, 'reinvest').filter(
    option => option.cardId === holding.cardId
  );
  const wanted = mine.find(
    option =>
      Boolean(option.compound) === discounts.compound &&
      Boolean(option.spill) === discounts.spill
  );
  return (
    <div className='form-row'>
      <span className='row-name'>
        <strong>{companyOf(holding.cardId).name}</strong>{' '}
        <span className='muted'>
          {holding.growth} / {trackLength(player, holding)} 格
        </span>
        <span className='row-note'>
          {mine.length > 0 ? gainNote(holding) : blockNote(player, holding)}
        </span>
      </span>
      {wanted ? (
        <PayButton {...props} option={wanted} />
      ) : (
        <span className='muted'>
          {mine.length > 0 ? '勾选的减免用不了，或者现金不够' : '今年不投'}
        </span>
      )}
    </div>
  );
}

/** Step 4 of the settlement: pay for as many cells as the rules and the cash allow. */
export function Reinvest(props: DecisionProps<'reinvest'>) {
  const { game, me, ask } = props;
  const player = game.players[me];
  const options = optionsOf(game, 'reinvest');
  const [discounts, setDiscounts] = useState<Discounts>({
    compound: false,
    spill: false,
  });
  // A discount that has been spent is no longer offered, so its switch goes off by itself.
  const offered: Discounts = {
    compound: options.some(option => option.compound),
    spill: options.some(option => option.spill),
  };
  const used: Discounts = {
    compound: offered.compound && discounts.compound,
    spill: offered.spill && discounts.spill,
  };
  const rows = player.holdings.filter(
    holding => holding.growth < trackLength(player, holding)
  );
  return (
    <div className='form'>
      <h4>
        再投资：付钱让公司走一格，也可以不付 <HelpMark topic='reinvest' />
      </h4>
      <p>
        你有 <b>{player.cash}</b> 现金。下一步要付{' '}
        <Help topic='debt'>利息</Help>和欠款{' '}
        {interestDue(game, player) + player.owed}。
      </p>
      {offered.compound && (
        <DiscountToggle
          topic='philosophy'
          label={`用掉今年「复利派」的减免（−${P.CMP_DISC}）`}
          checked={used.compound}
          onChange={compound => setDiscounts({ ...discounts, compound })}
        />
      )}
      {offered.spill && (
        <DiscountToggle
          topic='skill'
          label='用掉今年「技术外溢」的减免'
          checked={used.spill}
          onChange={spill => setDiscounts({ ...discounts, spill })}
        />
      )}
      {rows.map(holding => (
        <CompanyRow
          key={holding.cardId}
          {...props}
          holding={holding}
          discounts={used}
        />
      ))}
      <div className='row form-end'>
        <button
          className='primary'
          onClick={() =>
            ask({ kind: 'finishReinvest' }, '结束再投资', '今年不能再付再投资')
          }
        >
          结束再投资
        </button>
      </div>
    </div>
  );
}
