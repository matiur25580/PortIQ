import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { apiRequest, type OrganizationSummary } from './lib/api';
import { CargoWorkspace } from './CargoWorkspace';
import { CargoExceptionWorkspace } from './CargoExceptionWorkspace';
import { CargoDeliveryWorkspace } from './CargoDeliveryWorkspace';
import { MarineServicesWorkspace } from './MarineServicesWorkspace';
import { PortPerformanceWorkspace } from './PortPerformanceWorkspace';
import { ContainerDwellWorkspace } from './ContainerDwellWorkspace';
import { OrganizationMembersWorkspace } from './OrganizationMembersWorkspace';

type Item = { _id:string; id?:string; name?:string; code?:string; number?:string; reference?:string; status?:string; role?:string; isoType?:string; imo?:string; portId?:string; terminalId?:string; capacity?:number; zone?:string; yardSlotId?:string; eta?:string; vesselId?:string };
type PageData = { items:Item[]; pagination?:{total:number} };
const stamp=(value:Date)=>new Date(value.getTime()-value.getTimezoneOffset()*60000).toISOString().slice(0,16);

export function OperationsWorkspace({organization,token,onBack}:{organization:OrganizationSummary;token:string;onBack:()=>void}) {
 const [showCargo,setShowCargo]=useState(false);
 const [showExceptions,setShowExceptions]=useState(false);
 const [showDeliveries,setShowDeliveries]=useState(false);
 const [showMarineServices,setShowMarineServices]=useState(false);
 const [showPerformance,setShowPerformance]=useState(false);
 const [showDwell,setShowDwell]=useState(false);
 const [showMembers,setShowMembers]=useState(false);
 const base=`/operations/${organization.id}`;
 const registry=`/registry/${organization.id}`;
 const [vessels,setVessels]=useState<Item[]>([]),[ports,setPorts]=useState<Item[]>([]),[terminals,setTerminals]=useState<Item[]>([]),[berths,setBerths]=useState<Item[]>([]);
 const [calls,setCalls]=useState<Item[]>([]),[containers,setContainers]=useState<Item[]>([]),[slots,setSlots]=useState<Item[]>([]);
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [call,setCall]=useState({vesselId:'',portId:'',terminalId:'',berthId:'',reference:'',eta:stamp(new Date()),etd:stamp(new Date(Date.now()+6*3600000))});
 const [container,setContainer]=useState({number:'',isoType:'22G1',owner:'',grossWeightKg:'0'});
 const [slot,setSlot]=useState({portId:'',terminalId:'',code:'',zone:'',capacity:'1'});
 const load=useCallback(async()=>{
  const [v,p,t,b,callsData,containersData,slotsData]=await Promise.all([
   apiRequest<PageData>(registry+'/vessels?limit=100',{},token),apiRequest<PageData>(registry+'/ports?limit=100',{},token),
   apiRequest<PageData>(registry+'/terminals?limit=100',{},token),apiRequest<PageData>(registry+'/berths?limit=100',{},token),
   apiRequest<PageData>(base+'/vessel-calls?limit=100',{},token),apiRequest<PageData>(base+'/containers?limit=100',{},token),apiRequest<PageData>(base+'/yard-slots?limit=100',{},token)
  ]);
  setVessels(v.items);setPorts(p.items);setTerminals(t.items);setBerths(b.items);setCalls(callsData.items);setContainers(containersData.items);setSlots(slotsData.items);
 },[base,registry,token]);
 useEffect(()=>{load().catch(e=>setMessage(e instanceof Error?e.message:'Could not load operations'));},[load]);
 async function submit(path:string,body:unknown){setBusy(true);setMessage('');try{await apiRequest(path,{method:'POST',body:JSON.stringify(body)},token);await load();setMessage('Saved successfully.');}catch(e){setMessage(e instanceof Error?e.message:'Operation failed');}finally{setBusy(false);}}
 function createCall(e:FormEvent){e.preventDefault();void submit(base+'/vessel-calls',{...call,eta:new Date(call.eta).toISOString(),etd:new Date(call.etd).toISOString()});}
 function createContainer(e:FormEvent){e.preventDefault();void submit(base+'/containers',{...container,grossWeightKg:Number(container.grossWeightKg)});}
 function createSlot(e:FormEvent){e.preventDefault();void submit(base+'/yard-slots',{...slot,capacity:Number(slot.capacity)});}
 async function gate(containerId:string,direction:'in'|'out'){await submit(base+`/containers/${containerId}/gate-events`,{direction,occurredAt:new Date().toISOString()});}
 async function assign(containerId:string,yardSlotId:string){await submit(base+`/containers/${containerId}/yard-assignment`,{yardSlotId});}
 async function transitionCall(callId:string,status:'arrived'|'berthed'|'departed'|'cancelled'){setBusy(true);setMessage('');try{await apiRequest(base+`/vessel-calls/${callId}/status`,{method:'PATCH',body:JSON.stringify({status})},token);await load();setMessage('Vessel call status updated.');}catch(e){setMessage(e instanceof Error?e.message:'Could not update vessel call');}finally{setBusy(false);}}
 if(showCargo) return <CargoWorkspace organization={organization} token={token} onBack={()=>setShowCargo(false)}/>;
 if(showExceptions) return <CargoExceptionWorkspace organization={organization} token={token} onBack={()=>setShowExceptions(false)}/>;
 if(showDeliveries) return <CargoDeliveryWorkspace organization={organization} token={token} onBack={()=>setShowDeliveries(false)}/>;
 if(showMarineServices) return <MarineServicesWorkspace organization={organization} token={token} onBack={()=>setShowMarineServices(false)}/>;
 if(showPerformance) return <PortPerformanceWorkspace organization={organization} token={token} onBack={()=>setShowPerformance(false)}/>;
 if(showDwell) return <ContainerDwellWorkspace organization={organization} token={token} onBack={()=>setShowDwell(false)}/>;
 if(showMembers) return <OrganizationMembersWorkspace organization={organization} token={token} onBack={()=>setShowMembers(false)}/>;
 return <main className="workspace-shell operations-shell">
  <nav className="topbar"><a className="brand" href="/"><span className="brand-mark">P</span><span>PORT<span className="brand-accent">IQ</span></span></a><div className="user-menu"><button className="secondary-button" onClick={onBack}>Organizations</button><span>{organization.name}</span></div></nav>
  <section className="workspace-hero"><div className="call-actions"><button className="secondary-button" onClick={()=>setShowCargo(true)}>Cargo & intelligence</button><button className="secondary-button" onClick={()=>setShowExceptions(true)}>Cargo exceptions</button><button className="secondary-button" onClick={()=>setShowDeliveries(true)}>Delivery reconciliation</button><button className="secondary-button" onClick={()=>setShowMarineServices(true)}>Marine services</button><button className="secondary-button" onClick={()=>setShowPerformance(true)}>Port performance</button><button className="secondary-button" onClick={()=>setShowDwell(true)}>Container dwell</button>{["owner","admin","operations_manager"].includes(organization.role)&&<button className="secondary-button" onClick={()=>setShowMembers(true)}>Organization access</button>}</div><p className="eyebrow">MILESTONE 4 · VESSEL CALLS & YARD</p><h1>Port operations,<br/><em>in motion.</em></h1><p className="auth-copy">Coordinate berth windows, container inventory, yard capacity and auditable gate movements for this organization.</p></section>
  {message&&<p className="form-message" role="status">{message}</p>}
  <section className="metrics"><div><strong>{calls.length}</strong><span>Vessel calls</span></div><div><strong>{containers.length}</strong><span>Containers</span></div><div><strong>{slots.length}</strong><span>Yard slots</span></div><div><strong>{calls.filter(x=>x.status==='berthed').length}</strong><span>Currently berthed</span></div></section>
  <section className="operations-grid">
   <div className="workspace-panel"><p className="eyebrow">BERTH PLANNING</p><h2>Schedule a vessel call</h2><form onSubmit={createCall}>
    <label>Vessel<select required value={call.vesselId} onChange={e=>setCall({...call,vesselId:e.target.value})}><option value="">Select vessel</option>{vessels.map(x=><option key={x._id} value={x._id}>{x.name} · {String(x.imo??'')}</option>)}</select></label>
    <label>Port<select required value={call.portId} onChange={e=>setCall({...call,portId:e.target.value,terminalId:'',berthId:''})}><option value="">Select port</option>{ports.map(x=><option key={x._id} value={x._id}>{x.name} · {x.code}</option>)}</select></label>
    <label>Terminal<select required value={call.terminalId} onChange={e=>setCall({...call,terminalId:e.target.value,berthId:''})}><option value="">Select terminal</option>{terminals.filter(x=>String(x.portId)===call.portId).map(x=><option key={x._id} value={x._id}>{x.name}</option>)}</select></label>
    <label>Berth<select required value={call.berthId} onChange={e=>setCall({...call,berthId:e.target.value})}><option value="">Select berth</option>{berths.filter(x=>String(x.portId)===call.portId&&String(x.terminalId)===call.terminalId).map(x=><option key={x._id} value={x._id}>{x.name} · {x.code}</option>)}</select></label>
    <label>Call reference<input required minLength={3} maxLength={32} value={call.reference} onChange={e=>setCall({...call,reference:e.target.value.toUpperCase()})}/></label>
    <label>ETA<input type="datetime-local" required value={call.eta} onChange={e=>setCall({...call,eta:e.target.value})}/></label>
    <label>ETD<input type="datetime-local" required value={call.etd} onChange={e=>setCall({...call,etd:e.target.value})}/></label>
    <button disabled={busy||!vessels.length||!berths.length}>Schedule call</button></form></div>
   <div className="workspace-panel"><p className="eyebrow">YARD CAPACITY</p><h2>Register a yard slot</h2><form onSubmit={createSlot}>
    <label>Port<select required value={slot.portId} onChange={e=>setSlot({...slot,portId:e.target.value,terminalId:''})}><option value="">Select port</option>{ports.map(x=><option key={x._id} value={x._id}>{x.name}</option>)}</select></label>
    <label>Terminal<select required value={slot.terminalId} onChange={e=>setSlot({...slot,terminalId:e.target.value})}><option value="">Select terminal</option>{terminals.filter(x=>String(x.portId)===slot.portId).map(x=><option key={x._id} value={x._id}>{x.name}</option>)}</select></label>
    <label>Slot code<input required value={slot.code} onChange={e=>setSlot({...slot,code:e.target.value.toUpperCase()})}/></label>
    <label>Zone<input required value={slot.zone} onChange={e=>setSlot({...slot,zone:e.target.value})}/></label>
    <label>Capacity (containers)<input type="number" min="1" max="100" required value={slot.capacity} onChange={e=>setSlot({...slot,capacity:e.target.value})}/></label><button disabled={busy}>Create yard slot</button></form>
    <div className="compact-list">{slots.map(x=><div className="organization-row" key={x._id}><div><strong>{x.code}</strong><span>{String(x.zone)} · capacity {String(x.capacity)}</span></div><span className="role-pill">{String(x.status??'active')}</span></div>)}</div>
   </div>
   <div className="workspace-panel"><p className="eyebrow">CONTAINER INVENTORY</p><h2>Register container</h2><form onSubmit={createContainer}>
    <label>Container number<input required pattern="[A-Za-z]{4}[0-9]{7}" maxLength={11} value={container.number} onChange={e=>setContainer({...container,number:e.target.value.toUpperCase()})}/></label>
    <label>ISO size/type code<input required pattern="[0-9]{2}[A-Za-z0-9]{2}" maxLength={4} value={container.isoType} onChange={e=>setContainer({...container,isoType:e.target.value.toUpperCase()})}/></label>
    <label>Owner / operator<input maxLength={120} value={container.owner} onChange={e=>setContainer({...container,owner:e.target.value})}/></label>
    <label>Gross weight (kg)<input type="number" min="0" max="100000" required value={container.grossWeightKg} onChange={e=>setContainer({...container,grossWeightKg:e.target.value})}/></label><button disabled={busy}>Add container</button></form>
   </div>
   <div className="workspace-panel"><p className="eyebrow">VESSEL CALL QUEUE</p><h2>Call schedule</h2>{calls.length===0?<p className="empty-state">No vessel calls recorded.</p>:calls.map(x=><div className="organization-row" key={x._id}><div><strong>{x.reference}</strong><span>{new Date(String(x.eta)).toLocaleString()} · vessel {String(x.vesselId)}</span></div><div className="call-actions"><span className="role-pill">{x.status}</span>{x.status==='scheduled'&&<><button className="secondary-button" disabled={busy} onClick={()=>void transitionCall(x._id,'arrived')}>Mark arrived</button><button className="secondary-button" disabled={busy} onClick={()=>void transitionCall(x._id,'cancelled')}>Cancel</button></>}{x.status==='arrived'&&<button className="secondary-button" disabled={busy} onClick={()=>void transitionCall(x._id,'berthed')}>Mark berthed</button>}{x.status==='berthed'&&<button className="secondary-button" disabled={busy} onClick={()=>void transitionCall(x._id,'departed')}>Mark departed</button>}</div></div>)}</div>
   <div className="workspace-panel inventory-panel"><p className="eyebrow">GATE CONTROL & LOCATION</p><h2>Container movements</h2>{containers.length===0?<p className="empty-state">No containers registered.</p>:containers.map(x=><div className="organization-row" key={x._id}><div><strong>{x.number}</strong><span>{String(x.isoType)} · {x.status} · slot {String(x.yardSlotId??'Unassigned')}</span><select aria-label={`Assign yard slot for ${x.number}`} defaultValue="" onChange={e=>{if(e.target.value)void assign(x._id,e.target.value);}}><option value="">Assign yard slot</option>{slots.map(s=><option key={s._id} value={s._id}>{s.code} ({s.zone})</option>)}</select></div><div className="gate-actions"><button className="secondary-button" onClick={()=>void gate(x._id,'in')}>Gate in</button><button className="secondary-button" onClick={()=>void gate(x._id,'out')}>Gate out</button></div></div>)}</div>
  </section>
  <footer><span>PORT<span className="brand-accent">IQ</span></span><span>Operational events are organization-scoped and recorded with an actor.</span><span>© 2026 PORTIQ</span></footer>
 </main>;
}
