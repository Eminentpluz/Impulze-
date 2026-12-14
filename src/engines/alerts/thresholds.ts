export type AlertDirection="above"|"below";
export function isAlertTriggered(observedChange:number,direction:AlertDirection,threshold:number):boolean{
  if(!Number.isFinite(observedChange)||!Number.isFinite(threshold))return false;
  return direction==="above"?observedChange>=threshold:observedChange<=threshold;
}
export function selectObservedChange(changes:number[],direction:AlertDirection):number|null{
  const valid=changes.filter(Number.isFinite);
  if(!valid.length)return null;
  return direction==="above"?Math.max(...valid):Math.min(...valid);
}
