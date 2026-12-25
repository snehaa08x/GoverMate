import {formatDateTime, formatCoords, formatDuration} from "./config.js";
const mode=r=>r.route_name==="Live Device GPS"?"GPS • unverified observations":"DEMO • simulated route";
export function buildClaimSummaryText(r,events,c){
  return ["GoverMate • "+mode(r),c.claim_id+" • "+formatDateTime(r.ended_at),
    r.city+" • "+r.route_name+" • "+r.vehicle_type,
    r.distance_km+" km • "+formatDuration(r.duration_sec),
    events.length+" observations • "+r.total_fine+" impact points",
    "Independent personal log. No official submission, payment or refund.",
    "Intended recipient: "+c.authority_name,c.notes||"",
    ...events.map(p=>[formatDateTime(p.reported_at),p.severity,p.source,formatCoords(p.lat,p.lng),p.fine_amount+" pts"].join(" • "))
  ].join("\n");
}
export function buildReceiptHTML(...args){
  const paper=document.createElement("article");
  paper.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.8;padding:1rem";
  paper.textContent=buildClaimSummaryText(...args);
  return paper.outerHTML;
}
export function buildMailtoHref(r,events,c,code){
  return "mailto:?subject="+encodeURIComponent("Road observations for "+code)+"&body="+
    encodeURIComponent(buildClaimSummaryText(r,events,{...c,authority_name:code}));
}
function download(name,text,type){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([text],{type}));
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
export function exportReceiptJSON(r,events,c){
  download(c.claim_id+".json",JSON.stringify({mode:mode(r),report:c.claim_id,
    vehicle:r.vehicle_type,ended:r.ended_at,points:r.total_fine,recipient:c.authority_name,
    notes:c.notes,events:events.map(({lat,lng,severity,reported_at,source,fine_amount})=>
    ({lat,lng,severity,reported_at,source,points:fine_amount}))},null,2),"application/json");
}
export function exportReceiptCSV(r,events,c){
  const rows=[["Mode","Time","Severity","Source","Latitude","Longitude","Points"],
    ...events.map(p=>[mode(r),p.reported_at,p.severity,p.source,p.lat,p.lng,p.fine_amount])];
  download(c.claim_id+".csv",rows.map(row=>row.map(x=>JSON.stringify(String(x))).join(",")).join("\r\n"),"text/csv");
}
