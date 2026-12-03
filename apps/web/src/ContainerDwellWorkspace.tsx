import {useEffect,useState} from 'react';
import {apiRequest,type OrganizationSummary} from './lib/api';

type DwellReport={
 asOf:string;
 thresholds:{warningHours:number;criticalHours:number};
 summary:{insideCount:number;averageDwellHours:number|null;maximumDwellHours:number|null;under24Hours:number;between24And72Hours:number;over72Hours:number};
 byZone:{terminalName:string;terminalCode:string;zone:string;containerCount:number;averageDwellHours:number;over72Hours:number}[];
 oldest:{containerId:string;number:string;isoType:string;containerStatus:string;terminalName:string;terminalCode:string;zone:string;slotCode:string;lastGateInAt:string;dwellHours:number}[];
 limit:number;terminalId:string|null;
};
const hours=(value:number|null)=>value===null?'—':value.toLocaleString(undefined,{maximumFractionDigits:1})+'h';
export function ContainerDwellWorkspace({organization,token,onBack}:{organization:OrganizationSummary;token:string;onBack:()=>void}){
 const [report,setReport]=useState<DwellReport|null>(null);
 const [message,setMessage]=useState('');
 const [loading,setLoading]=useState(true);
 async function refresh(){setLoading(true);setMessage('');try{const data=await apiRequest<DwellReport>('/performance/'+organization.id+'/container-dwell?limit=50',{},token);setReport(data);}catch(error){setMessage(error instanceof Error?error.message:'Could not load container dwell report');}finally{setLoading(false);}}
 useEffect(()=>{void refresh();},[organization.id,token]);
 return <main className="workspace-shell operations-shell">
  <nav className="topbar"><a className="brand" href="/">PORT<span className="brand-accent">IQ</span></a><button className="secondary-button" onClick={onBack}>Back to operations</button></nav>
  <section className="workspace-hero"><p className="eyebrow">MILESTONE 10 · CONTAINER DWELL INTELLIGENCE</p><h1>See what stays.<br/><em>Act before it ages.</em></h1><p className="auth-copy">A current-yard view derived from the latest recorded gate event for each container. Aging bands highlight containers that may need operational review.</p><div className="call-actions"><button className="secondary-button" onClick={()=>void refresh()} disabled={loading}>{loading?'Refreshing…':'Refresh report'}</button><span className="field-hint">As of {report?new Date(report.asOf).toLocaleString():'—'}</span></div></section>
  {message&&<p className="form-message" role="alert">{message}</p>}
  {loading&&!report?<p className="empty-state">Loading dwell report…</p>:report&&<>
   <section className="metrics"><div><strong>{report.summary.insideCount}</strong><span>Containers inside terminal</span></div><div><strong>{hours(report.summary.averageDwellHours)}</strong><span>Average current dwell</span></div><div><strong>{report.summary.between24And72Hours}</strong><span>Warning · 24–72 hours</span></div><div><strong>{report.summary.over72Hours}</strong><span>Critical · over 72 hours</span></div></section>
   <section className="operations-grid">
    <div className="workspace-panel"><p className="eyebrow">DWELL AGING DISTRIBUTION</p><h2>Current yard exposure</h2><div className="compact-list"><div className="organization-row"><strong>Under 24 hours</strong><span>{report.summary.under24Hours}</span></div><div className="organization-row"><strong>24 to under 72 hours</strong><span>{report.summary.between24And72Hours}</span></div><div className="organization-row"><strong>72 hours or more</strong><span>{report.summary.over72Hours}</span></div><div className="organization-row"><strong>Longest current dwell</strong><span>{hours(report.summary.maximumDwellHours)}</span></div></div></div>
    <div className="workspace-panel"><p className="eyebrow">TERMINAL & ZONE BREAKDOWN</p><h2>Where containers are aging</h2>{report.byZone.length===0?<p className="empty-state">No current in-terminal containers found.</p>:report.byZone.map((zone,index)=><div className="organization-row" key={zone.terminalCode+'-'+zone.zone+'-'+index}><div><strong>{zone.terminalName} · {zone.zone}</strong><span>{zone.containerCount} containers · {zone.over72Hours} over 72 hours</span></div><span>{hours(zone.averageDwellHours)}</span></div>)}</div>
   </section>
   <section className="workspace-panel"><p className="eyebrow">OLDEST CONTAINERS · TOP {report.limit}</p><h2>Review queue</h2>{report.oldest.length===0?<p className="empty-state">No containers are currently inside the terminal.</p>:<div className="dwell-table-wrap"><table className="dwell-table"><thead><tr><th>Container</th><th>Terminal / zone</th><th>Yard slot</th><th>Last gate-in</th><th>Current dwell</th><th>Inventory status</th></tr></thead><tbody>{report.oldest.map(item=><tr key={item.containerId}><td><strong>{item.number}</strong><small>{item.isoType}</small></td><td>{item.terminalName}<small>{item.zone}</small></td><td>{item.slotCode}</td><td>{new Date(item.lastGateInAt).toLocaleString()}</td><td><strong>{hours(item.dwellHours)}</strong></td><td>{item.containerStatus}</td></tr>)}</tbody></table></div>}</section>
  </>}
  <p className="field-hint">Method: latest append-only gate event per container; only records whose latest direction is “in” are counted. Warning starts at 24 hours and critical at 72 hours. This is a decision-support report, not a demurrage invoice, customs hold, live location feed or automated terminal instruction.</p>
  <footer><span>PORT<span className="brand-accent">IQ</span></span><span>Operational data only · No external terminal integration</span><span>© 2026 PORTIQ</span></footer>
 </main>;
}
