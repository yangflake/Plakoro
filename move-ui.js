/* Shared move-card renderer used by VS AI and online PvP. */
(function(root){
 'use strict';
 function esc(value){return String(value==null?'':value).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
 var iconFiles={풀:'kusa',불꽃:'hono',물:'mizu',번개:'kami',에스퍼:'chou',초능력:'chou',격투:'tou',악:'aku',강철:'haga',드래곤:'dora',비행:'sora',무색:'mu'};
 function costIcons(cost){return Object.keys(cost||{}).filter(function(type){return Number(cost[type])>0}).map(function(type){var count=Number(cost[type])||0,file=iconFiles[type]||'mu';return '<span class="move-cost-type"><img class="move-type-icon" src="https://kyoganken.sakura.ne.jp/plakoro/img0/'+file+'.jpg" alt="'+esc(type)+'" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true"><small>×'+count+'</small></span>'}).join('')}
 function render(rootEl,moves,selected,options){
  if(!rootEl)return;
  options=options||{};
  var selectedSet=new Set((selected||[]).map(String));
  var key=options.keyAttribute||'data-move-key';
  rootEl.innerHTML=(moves||[]).map(function(m){
   var id=String(options.getId?options.getId(m):(m.id==null?m.name:m.id));
   var on=selectedSet.has(id),reason=options.getDisabledReason?options.getDisabledReason(m):'';
   var disabled=!!reason||!!options.disabled;
   var cls='move-choice'+(on?' selected':'')+(disabled?' blocked':'');
   var mark=reason?(options.disabledMark||'봉쇄'):(on?'✓':'');
   var detail=options.getDetail?options.getDetail(m,reason):'기본 피해 '+Number(m.damage||0)+' · '+(options.costText?options.costText(m.cost):'');
   if(reason&&options.reasonInDetail!==false&&detail.indexOf(reason)<0)detail+=(detail?' · ':'')+reason;
   return '<button type="button" class="'+cls+'" data-move-id="'+esc(id)+'" '+key+'="'+esc(id)+'" aria-pressed="'+on+'" '+(disabled?'disabled':'')+'><span class="pick-mark">'+esc(mark)+'</span><b>'+esc(m.name)+'</b><span class="move-cost-icons">'+costIcons(m.cost)+'</span><small>'+esc(detail)+'</small></button>';
  }).join('');
 }
 root.PlakoroMoveUI={renderCards:render};
})(window);
