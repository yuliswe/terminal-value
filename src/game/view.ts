import type { GameState, GameView, PlayerView } from '#src/game/types';

/** What one player may see: other hands and the deck order stay hidden. */
export function toView(state: GameState, viewer: number | null): GameView {
  const { rng, deck, discard, macroDeck, players, checkpoint, ...shared } =
    state;
  void rng;
  void macroDeck;
  void checkpoint;
  const playerViews: PlayerView[] = players.map((player, index) => {
    const { botPlan, ...seat } = player;
    void botPlan;
    return {
      ...seat,
      hand: index === viewer ? seat.hand : [],
      handCount: seat.hand.length,
    };
  });
  const { stage } = shared.turn;
  const hideDrawn =
    stage.kind === 'researchKeep' && shared.turn.playerIndex !== viewer;
  return {
    ...shared,
    turn: hideDrawn
      ? { ...shared.turn, stage: { kind: 'researchKeep', cards: [] } }
      : shared.turn,
    players: playerViews,
    deckCount: deck.length,
    discardCount: discard.length,
    you: viewer,
  };
}
