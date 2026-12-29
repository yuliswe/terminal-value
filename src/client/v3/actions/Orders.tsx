import { Help } from '#src/client/help/Help';
import type { FormProps } from '#src/client/v3/actions/form';
import { type OptionOf, optionsOf } from '#src/client/v3/options';
import { companyOf } from '#src/v3/cards';
import { ELEMENT_NAME } from '#src/v3/data/names';
import { orderFee } from '#src/v3/rules';

function nameOf(cardId: string): string {
  return companyOf(cardId).name;
}

function PlaceOrder({ game, send, option }: FormProps & { option: OptionOf<'order'> }) {
  const owner = game.players[option.supplier].name;
  const what = `向${owner}的${nameOf(option.supplierCardId)}外购${ELEMENT_NAME[option.need]}`;
  return (
    <button onClick={() => send(option, `${nameOf(option.cardId)}${what}`)}>
      {nameOf(option.cardId)}：{what}
    </button>
  );
}

/** Outsourcing takes no action, so it is offered during the whole turn. */
export function Orders(props: FormProps) {
  const { game, me, send } = props;
  const orders = optionsOf(game, 'order');
  const cancels = optionsOf(game, 'cancelOrder');
  if (orders.length === 0 && cancels.length === 0) return null;
  return (
    <div className='orders'>
      <div className='small-text'>
        <Help topic='order'>外购</Help>（不占行动）：每个订单每年付{' '}
        {orderFee(game, game.players[me])}
      </div>
      <div className='row'>
        {orders.map(option => (
          <PlaceOrder
            key={`${option.cardId}-${option.need}-${option.supplierCardId}`}
            {...props}
            option={option}
          />
        ))}
        {cancels.map(option => (
          <button
            key={`${option.cardId}-${option.need}`}
            onClick={() => send(option, '取消外购订单')}
          >
            取消 {nameOf(option.cardId)} 外购的{ELEMENT_NAME[option.need]}
          </button>
        ))}
      </div>
    </div>
  );
}
