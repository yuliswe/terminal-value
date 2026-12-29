import { Help, HelpMark } from '#src/client/help/Help';
import type { FormProps } from '#src/client/v3/actions/form';
import { type OptionOf, optionsOf } from '#src/client/v3/options';
import { cardOf, companyOf, driverSpecOf } from '#src/v3/cards';
import { INDUSTRY_NAME } from '#src/v3/data/names';
import { accelerateCost } from '#src/v3/operate';
import { driverCost, efficiencyCost, findHolding } from '#src/v3/rules';

function nameOf(cardId: string): string {
  return companyOf(cardId).name;
}

/** Groups options by the card they use, keeping their order. */
function byCard<T extends { cardId: string }>(options: T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const option of options)
    groups.set(option.cardId, [...(groups.get(option.cardId) ?? []), option]);
  return [...groups.values()];
}

function driverChoice(option: OptionOf<'playDriver'>): string {
  if (!option.target) return '打出';
  return option.customer
    ? `用在 ${nameOf(option.target)} 和 ${nameOf(option.customer)}`
    : `用在 ${nameOf(option.target)}`;
}

function DriverRow({
  game,
  me,
  send,
  options,
}: FormProps & { options: OptionOf<'playDriver'>[] }) {
  const card = cardOf(options[0].cardId);
  if (card.kind !== 'driver') return null;
  const spec = driverSpecOf(card.type);
  const cost = driverCost(game.players[me], spec.cost);
  return (
    <div className='form-row'>
      <span className='row-name'>
        <strong>「{spec.name}」</strong> <b>{cost ? `付 ${cost}` : '免费'}</b>
        <span className='row-note'>{spec.text}</span>
      </span>
      {options.map(option => {
        const choice = driverChoice(option);
        return (
          <button
            key={choice}
            onClick={() => send(option, `付 ${cost} 打出「${spec.name}」，${choice}`)}
          >
            {choice}
          </button>
        );
      })}
    </div>
  );
}

function skillChoice(option: OptionOf<'useSkill'>): string {
  if (option.industry)
    return `${INDUSTRY_NAME[option.industry]} ${option.up ? '+1' : '−1'} 格`;
  if (!option.target) return '发动';
  const side =
    option.pillSide === undefined ? '' : option.pillSide ? '，拿掉 1 个毒丸' : '，拿掉稀释';
  return `用在 ${nameOf(option.target)}${side}`;
}

function SkillRow({
  send,
  options,
}: FormProps & { options: OptionOf<'useSkill'>[] }) {
  const card = companyOf(options[0].cardId);
  return (
    <div className='form-row'>
      <span className='row-name'>
        <strong>{card.name}</strong> 的「{card.skillName}」
        <span className='row-note'>{card.skillText}</span>
      </span>
      {options.map(option => {
        const choice = skillChoice(option);
        return (
          <button
            key={choice}
            onClick={() => send(option, `${card.name}「${card.skillName}」：${choice}`)}
          >
            {choice}
          </button>
        );
      })}
    </div>
  );
}

function EfficiencyRow({ game, me, send }: FormProps) {
  const options = optionsOf(game, 'buyEfficiency');
  if (options.length === 0) return null;
  const cost = efficiencyCost(game.players[me]);
  return (
    <div className='form-row'>
      <span className='row-name'>
        <Help topic='efficiency'>买 1 个效率标记</Help> <b>付 {cost}</b>
        <span className='row-note'>这家公司现金流 +2，每家整局最多买 2 个</span>
      </span>
      {options.map(option => (
        <button
          key={option.cardId}
          onClick={() =>
            send(option, `付 ${cost} 给「${nameOf(option.cardId)}」买效率标记`)
          }
        >
          给 {nameOf(option.cardId)}
        </button>
      ))}
    </div>
  );
}

function AccelerateRow({ game, me, send }: FormProps) {
  const options = optionsOf(game, 'accelerate');
  if (options.length === 0) return null;
  const player = game.players[me];
  return (
    <div className='form-row'>
      <span className='row-name'>
        <Help topic='accelerate'>加速：现在就走一格</Help>
        <span className='row-note'>年末还可以照常再投资，一年最多走两格</span>
      </span>
      {options.map(option => {
        const holding = findHolding(player, option.cardId);
        if (!holding) return null;
        const cost = accelerateCost(game, player, holding);
        return (
          <button
            key={option.cardId}
            onClick={() =>
              send(option, `付 ${cost} 加速「${nameOf(option.cardId)}」`)
            }
          >
            {nameOf(option.cardId)}：付 {cost}
          </button>
        );
      })}
    </div>
  );
}

export function OperateForm(props: FormProps) {
  const { game } = props;
  return (
    <div className='form'>
      <h4>
        经营：打驱动牌、发动主动技能、买效率标记、加速，可以都做{' '}
        <HelpMark topic='operate' />
      </h4>
      {byCard(optionsOf(game, 'playDriver')).map(options => (
        <DriverRow key={options[0].cardId} {...props} options={options} />
      ))}
      {byCard(optionsOf(game, 'useSkill')).map(options => (
        <SkillRow key={options[0].cardId} {...props} options={options} />
      ))}
      <EfficiencyRow {...props} />
      <AccelerateRow {...props} />
    </div>
  );
}
