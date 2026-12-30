export type FlowTopic =
  | 'overview'
  | 'founder'
  | 'year'
  | 'turn'
  | 'confirm'
  | 'startPlayer'
  | 'settlement'
  | 'default'
  | 'endgame'
  | 'scoring'
  | 'scoreTrack';

export type ActionTopic =
  | 'research'
  | 'bid'
  | 'report'
  | 'acquire'
  | 'directBuy'
  | 'hostile'
  | 'operate'
  | 'accelerate'
  | 'finance'
  | 'buyback'
  | 'exit'
  | 'saleAsk'
  | 'reorg'
  | 'swap'
  | 'order';

export type CardTopic =
  | 'industry'
  | 'stage'
  | 'unicorn'
  | 'flagship'
  | 'supply'
  | 'cashFlow'
  | 'price'
  | 'priceBase'
  | 'risk'
  | 'growth'
  | 'reinvest'
  | 'liquidation'
  | 'acquireEffect'
  | 'skill'
  | 'driver'
  | 'driverCost';

export type MarkerTopic =
  | 'efficiency'
  | 'impairment'
  | 'debt'
  | 'dilution'
  | 'pill'
  | 'patent'
  | 'moat'
  | 'restructured'
  | 'lockup'
  | 'age';

export type TableTopic =
  | 'multiple'
  | 'trait'
  | 'macro'
  | 'appetite'
  | 'rate'
  | 'market'
  | 'deck'
  | 'milestone'
  | 'philosophy'
  | 'cash'
  | 'hand'
  | 'holdings'
  | 'exits';

export type HelpTopicId =
  | FlowTopic
  | ActionTopic
  | CardTopic
  | MarkerTopic
  | TableTopic;

export type HelpTopic = {
  title: string;
  english?: string;
  body: string[];
  related?: HelpTopicId[];
};
