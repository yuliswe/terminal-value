import { useState } from 'react';
import { Help, HelpMark } from '#src/client/help/Help';
import { cardOf, companyOf } from '#src/game/cards';
import {
  INDUSTRIES,
  INDUSTRY_NAMES,
  MAX_DRIVERS_PER_OPERATE,
  RISK_MAX,
  TURNAROUND_COST,
} from '#src/game/constants';
import { DRIVERS } from '#src/game/data/drivers';
import { SKILLS } from '#src/game/data/skills';
import {
  growthRoom,
  reinvestCost,
  reinvestLimit,
  riskOf,
  skillOf,
} from '#src/game/rules';
import type {
  Action,
  DriverCard,
  DriverType,
  GameView,
  Holding,
  Industry,
  OperateProgress,
  Stage,
} from '#src/game/types';

type TargetKind = 'none' | 'own' | 'ownPair' | 'industry' | 'rival';
type TargetRule = {
  kind: TargetKind;
  stages?: Stage[];
  /** Leaves out companies the card would have no effect on. */
  useful?: (holding: Holding) => boolean;
};

const EARLY: Stage[] = ['startup', 'growth'];
const LATE: Stage[] = ['mature', 'decline'];

const TARGET_RULES: Record<DriverType, TargetRule> = {
  margin: { kind: 'own', stages: LATE },
  scale: { kind: 'own', stages: EARLY },
  wacc: { kind: 'own', useful: holding => riskOf(holding) > 0 },
  moat: {
    kind: 'own',
    useful: holding => !holding.moat || riskOf(holding) > 0,
  },
  rnd: {
    kind: 'own',
    stages: EARLY,
    useful: holding => growthRoom(holding) > 0,
  },
  synergy: { kind: 'ownPair' },
  restructure: {
    kind: 'own',
    stages: ['decline'],
    useful: holding => !holding.restructured,
  },
  normalize: { kind: 'own', useful: holding => holding.impairment > 0 },
  workingCapital: { kind: 'none' },
  dividend: { kind: 'own', stages: LATE },
  dueDiligence: { kind: 'none' },
  upgrade: { kind: 'industry' },
  downgrade: { kind: 'industry' },
  short: {
    kind: 'rival',
    useful: holding => !holding.moat && riskOf(holding) < RISK_MAX,
  },
  controlPremium: { kind: 'none' },
  illiquidity: { kind: 'none' },
};

type Option = { value: string; label: string };

function Select({
  value,
  options,
  placeholder,
  onChange,
}: {
  value: string;
  options: Option[];
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <select value={value} onChange={event => onChange(event.target.value)}>
      <option value=''>{placeholder}</option>
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

function targetOptions(game: GameView, me: number, rule: TargetRule): Option[] {
  const useful = rule.useful ?? (() => true);
  if (rule.kind === 'industry')
    return INDUSTRIES.map(industry => ({
      value: industry,
      label: `${INDUSTRY_NAMES[industry]}（现在 ${game.multiples[industry]}）`,
    }));
  if (rule.kind === 'rival')
    return game.players.flatMap((player, index) =>
      index === me
        ? []
        : player.holdings.filter(useful).map(holding => ({
            value: holding.cardId,
            label: `${player.name} 的 ${companyOf(holding.cardId).name}`,
          }))
    );
  return game.players[me].holdings
    .filter(
      holding =>
        (!rule.stages ||
          rule.stages.includes(companyOf(holding.cardId).stage)) &&
        useful(holding)
    )
    .map(holding => ({
      value: holding.cardId,
      label: companyOf(holding.cardId).name,
    }));
}

function DriverRow({
  game,
  me,
  card,
  disabled,
  onAction,
}: {
  game: GameView;
  me: number;
  card: DriverCard;
  disabled: boolean;
  onAction: (action: Action) => void;
}) {
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [asking, setAsking] = useState(false);
  const spec = DRIVERS[card.type];
  // This card draws: what was done earlier in the turn can no longer be undone.
  const draws = card.type === 'dueDiligence';
  const rule = TARGET_RULES[card.type];
  const options = targetOptions(game, me, rule);
  const ready =
    rule.kind === 'none' ||
    (first !== '' && (rule.kind !== 'ownPair' || second !== ''));

  const play = () =>
    onAction({
      type: 'playDriver',
      cardId: card.id,
      target: rule.kind === 'industry' ? undefined : first || undefined,
      target2: second || undefined,
      industry: rule.kind === 'industry' ? (first as Industry) : undefined,
    });

  return (
    <div className='form-row'>
      <span className='row-name'>
        <Help topic='driver' detail={[spec.text, spec.term]}>
          <strong>{spec.name}</strong>
        </Help>
        <span className='muted'> 费用 {spec.cost}</span>
      </span>
      {rule.kind !== 'none' && (
        <Select
          value={first}
          options={options}
          placeholder={rule.kind === 'industry' ? '选行业' : '选公司'}
          onChange={setFirst}
        />
      )}
      {rule.kind === 'ownPair' && (
        <Select
          value={second}
          options={options.filter(
            option =>
              option.value !== first &&
              (first === '' ||
                companyOf(option.value).industry === companyOf(first).industry)
          )}
          placeholder='选同行业的另一家'
          onChange={setSecond}
        />
      )}
      <button
        className={asking ? 'chosen' : ''}
        onClick={draws ? () => setAsking(true) : play}
        disabled={disabled || !ready}
      >
        打出
      </button>
      {asking && (
        <div className='notice confirm-draw'>
          <div>
            确认后会立即抽 2
            张牌。看到新牌之后，这张牌和这回合在它之前做的事都不能再撤销。
          </div>
          <div className='row'>
            <button className='primary' onClick={play}>
              确认，抽牌
            </button>
            <button onClick={() => setAsking(false)}>再想想</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Why a company's operate-time skill cannot be used now, or null if it can. */
function skillBlock(holding: Holding, cash: number): string | null {
  if (skillOf(holding) === 'managementChange')
    return riskOf(holding) === 0 ? '风险已经是 0，不能再降' : null;
  if (holding.restructured) return '它已经停止衰退';
  return cash < TURNAROUND_COST ? `现金不够付 ${TURNAROUND_COST}` : null;
}

export function OperatePanel({
  game,
  me,
  progress,
  onAction,
}: {
  game: GameView;
  me: number;
  progress: OperateProgress;
  onAction: (action: Action) => void;
}) {
  const player = game.players[me];
  const drivers = player.hand
    .map(cardOf)
    .filter(
      (card): card is DriverCard =>
        card.kind === 'driver' && DRIVERS[card.type].timing === 'operate'
    );
  const driversLeft = MAX_DRIVERS_PER_OPERATE - progress.driversPlayed;
  const growable = player.holdings.filter(holding => growthRoom(holding) > 0);
  const skilled = player.holdings.filter(holding => {
    const skill = skillOf(holding);
    return skill === 'managementChange' || skill === 'turnaround';
  });

  return (
    <div className='form'>
      <h4>
        经营：打驱动牌（还能打 {driversLeft} 张），再投资，顺序随意{' '}
        <HelpMark topic='operate' />
      </h4>
      {drivers.length === 0 && (
        <p className='muted'>手里没有可以在经营时打出的驱动牌。</p>
      )}
      {drivers.map(card => (
        <DriverRow
          key={card.id}
          game={game}
          me={me}
          card={card}
          disabled={driversLeft <= 0 || player.cash < DRIVERS[card.type].cost}
          onAction={onAction}
        />
      ))}
      {growable.map(holding => {
        const placed = progress.reinvested[holding.cardId] ?? 0;
        const limit = reinvestLimit(holding, player);
        const cost = reinvestCost(holding, player, placed);
        return (
          <div className='form-row' key={holding.cardId}>
            <span className='row-name'>
              <strong>{companyOf(holding.cardId).name}</strong>
              <span className='muted'>
                {' '}
                <Help
                  topic='reinvest'
                  detail={[
                    `这次经营已经给它放了 ${placed} 个，最多 ${limit} 个。下一个要付 ${cost}。`,
                  ]}
                >
                  增长 {holding.growth} / {companyOf(holding.cardId).growthCap}
                </Help>
                ，这次已放 {placed} / {limit}
              </span>
            </span>
            <button
              disabled={placed >= limit || player.cash < cost}
              onClick={() =>
                onAction({ type: 'reinvest', cardId: holding.cardId })
              }
            >
              再投资 +1（付 {cost}）
            </button>
          </div>
        );
      })}
      {skilled.map(holding => {
        const skill = skillOf(holding)!;
        const used = progress.skillsUsed.includes(holding.cardId);
        const blocked = skillBlock(holding, player.cash);
        return (
          <div className='form-row' key={holding.cardId}>
            <span className='row-name'>
              <strong>{companyOf(holding.cardId).name}</strong>
              <span className='muted'> {SKILLS[skill].text}</span>
              {blocked && <span className='row-note'>{blocked}</span>}
            </span>
            <button
              disabled={used || blocked !== null}
              onClick={() =>
                onAction({ type: 'useSkill', cardId: holding.cardId })
              }
            >
              用「{SKILLS[skill].name}」
            </button>
          </div>
        );
      })}
      <div className='row'>
        <button
          className='primary'
          onClick={() => onAction({ type: 'endOperate' })}
        >
          结束经营
        </button>
      </div>
    </div>
  );
}
