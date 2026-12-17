import {check,AgentError} from './common.js';

export function stop(label,place_id,lat,lon) {
  check(typeof label==='string' && label.trim().length>0 && label.length<=250 &&
    !/[\p{Cc}\p{Cf}]|:\/\/|^www\./iu.test(label),'invalid_destination');
  check(place_id===undefined || (typeof place_id==='string' && /^[a-zA-Z0-9_-]{5,255}$/.test(place_id)),'invalid_place_id');
  if(lat!==undefined || lon!==undefined){
    check(place_id===undefined,'ambiguous_location_format');
    check(Number.isFinite(lat) && Math.abs(lat)<=90 && Number.isFinite(lon) && Math.abs(lon)<=180,'invalid_coordinates');
    return {label:label.trim(),lat,lon};
  }
  return {label:label.trim(),...(place_id?{place_id}:{})};
}
export function itinerary(stops) {
  check(Array.isArray(stops) && stops.length>=1 && stops.length<=20,'expected_1_to_20_stops');
  const route=stops.map(s=>stop(s?.label,s?.place_id,s?.lat,s?.lon));
  if(route.some(s=>s.lat!==undefined)){
    check(route.every(s=>s.lat!==undefined),'resolve_all_coordinates');
    return route;
  }
  check(route.every(s=>s.place_id),'resolve_all_google_place_ids');
  return route;
}
export function navigationBody(stops) {
  const route=itinerary(stops);
  if(route[0].lat!==undefined) return {endpoint:'navigation_gps_request',
    points:route.map(({lat,lon},i)=>({lat,lon,order:i+1}))};
  return {endpoint:'navigation_waypoints_request',body:{
    waypoints:route.map(s=>'refId:'+s.place_id).join(',')}};

}
// A draft can span multiple messages. The immutable request gets its own copy.
export function draft(agent,op,opts) {
  const {store}=agent,car=agent.vehicle(opts.vehicle);
  const key='route:'+store.vehicleCode(car.vin);
  const existing=store.demo?store.getMeta(key):store.getSecret(key);
  const stops=existing?.expires>store.now()?existing.stops:[];
  const pos=Number(opts.index)-1;
  if(op==='request'||op==='run') return agent[op]({vehicle_id:car.id,command:'navigate',stops,idempotency_key:opts.key});
  if(op==='clear') stops.length=0;
  else if(op==='add') {
    check(stops.length<20,'too_many_stops');
    const insert=opts.index===undefined?stops.length:pos;
    check(Number.isInteger(insert) && insert>=0 && insert<=stops.length,'invalid_stop_index');
    stops.splice(insert,0,stop(opts.destination,opts['place-id'],opts.lat,opts.lon));
  } else if(op==='remove' || op==='resolve') {
    check(Number.isInteger(pos) && pos>=0 && pos<stops.length,'invalid_stop_index');
    if(op==='remove') stops.splice(pos,1);
    else {
      check(opts['place-id'] || opts.lat!==undefined,'missing_location');
      stops[pos]=stop(opts.destination??stops[pos].label,opts['place-id'],opts.lat,opts.lon);
    }
  } else check(op==='show','unknown_route_action');
  const expires=op==='show'?existing?.expires:store.now()+1800000;
  if(!stops.length) store.demo?store.setMeta(key,null):store.deleteSecret(key);
  else if(op!=='show') store.demo?store.setMeta(key,{stops,expires}):store.setSecret(key,{stops,expires});
  return {vehicle_id:car.id,stops,via:stops.slice(0,-1),destination:stops.at(-1)??null,
    needs_resolution:!stops.every(s=>s.place_id) && !stops.every(s=>s.lat!==undefined),expires_at:stops.length?expires:null};
}
export async function places(query,key,request=fetch) {
  check(key,'places_connector_or_host_key_required');
  const textQuery=stop(query).label;
  let response;
  try {
    response=await request('https://places.googleapis.com/v1/places:searchText',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
      headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,
        'X-Goog-FieldMask':'places.id,places.displayName,places.formattedAddress'},
      body:JSON.stringify({textQuery,languageCode:'ko',maxResultCount:5})});
  } catch {throw new AgentError('place_search_failed');}
  check(response.ok,'place_search_failed');
  const data=await response.json();
  const candidates=[];
  for(const p of (data.places??[]).slice(0,5)){
    if(!p?.id || !p.formattedAddress || candidates.some(c=>c.place_id===p.id)) continue;
    candidates.push(stop([p.displayName?.text,p.formattedAddress].filter(Boolean).join(' · '),p.id));
  }
  return {candidates,selection_required:candidates.length>1,match_status:
    candidates.length===0?'no_match':candidates.length===1?'review_candidate':'choose_candidate'};
}

// Search a single stop. Never send the draft, vehicle identity or credentials.
export async function radarPlaces(opts,request=fetch) {
  check(opts['share-query']===true,'radar_query_consent_required');
  const {label,lat,lon}=stop(opts.destination,undefined,opts.lat,opts.lon);
  let data;
  try {
    const res=await request('https://naalab-radar.pages.dev/api/places',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
      headers:{'Content-Type':'application/json','X-NVA-Place-Consent':'1'},
      body:JSON.stringify({query:label,lat,lon})
    });
    if(res.status===429) throw new AgentError('radar_rate_limited');
    if(!res.ok) throw new Error();
    data=await res.json();
  } catch(error) {
    if(error instanceof AgentError) throw error;
    throw new AgentError('radar_search_unavailable');
  }
  const status=data?.match_status;
  if(status==='no_match'||status==='ambiguous') return {match_status:status};
  check(status==='review_candidate' && typeof data.place_id==='string','invalid_radar_response');
  return {match_status:status,place_id:stop(label,data.place_id).place_id};
}
