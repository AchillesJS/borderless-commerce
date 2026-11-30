import type { PrizeDraw } from '../../../../contracts/types';
export default function PrizeDrawControls({role,draw,active,error,onAction}:{role:'seller'|'viewer';draw:PrizeDraw|null;active:boolean;error:string;onAction:(action:'start'|'join'|'close')=>void}) {
  return <fieldset disabled={!active}><legend>模拟抽奖 / Simulated prize draw</legend><p>Session only · No payment, real prize or personal information</p>
    {role==='seller' ? <><button disabled={draw?.state==='open'} onClick={()=>onAction('start')}>Start draw</button><button disabled={draw?.state!=='open'} onClick={()=>onAction('close')}>Close draw</button></> : <button disabled={draw?.state!=='open'} onClick={()=>onAction('join')}>Participate in draw</button>}
    <p data-testid="draw-result">{draw ? `${draw.state} · Participants: ${draw.participant_ids.length}${draw.state==='closed' ? ' · Winner: '+(draw.winner_id || 'No participants') : ''}` : 'No draw'}</p>
    {error && <p role="alert">{error}</p>}
  </fieldset>;
}
