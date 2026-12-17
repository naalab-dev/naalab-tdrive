import { commands } from './commands.js';
import { check } from './common.js';
const object = (properties = {}, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const id = { type: 'string', minLength: 1, maxLength: 100, pattern: '^[A-Za-z0-9_-]+$' };
const refresh = { type: 'boolean' };
const tools = [
  { name: 'list_vehicles', title: '내 차량 목록', description: '동기화된 차량 목록. refresh=true는 Tesla에 조회 요청을 보냅니다. 자동 wake 없음.', inputSchema: object({ refresh }, []), handler: 'vehicles', readOnly: true },
  { name: 'get_vehicle', title: '차량 상태', description: '마지막 수집 상태와 시각. refresh=true일 때 오프라인 차량은 Tesla의 마지막 보고 상태를 조회합니다. 항목별 시각을 확인하세요. 변경분만 기록하며 위치는 응답에서 제외합니다.', inputSchema: object({ vehicle_id: id, refresh }, ['vehicle_id']), handler: 'snapshot', readOnly: true },
  { name: 'get_logs', title: '저장 로그', description: '이 설치 환경에서 수집한 차량 상태 기록을 조회합니다.', inputSchema: object({ vehicle_id: id, limit: { type: 'integer', minimum: 1, maximum: 1000 } }, ['vehicle_id']), handler: 'logs', readOnly: true },
  { name: 'request_command', title: '제어 요청 작성', description: '미리보기 전용. 실제 사용자 명령에는 run_command 사용. 5분 만료.', inputSchema: object({ vehicle_id: id, command: { type: 'string', enum: Object.keys(commands) }, stops:{type:'array',minItems:1,maxItems:20,description:'navigate only. Ordered stops, final item is destination. Default to ONE ordered array of verified lat/lon pairs for all stops, omitting the origin. Only when the owner selects Google place IDs, use place_id for every stop instead. Never infer coordinates or automatically switch methods. GPS replaces then appends, one Tesla call per stop, partial application possible. Do not mix, retry or split into tool calls. Include the place and address when available. Ask the owner to select ambiguous matches before requesting approval.',items:object({label:{type:'string',minLength:1,maxLength:250},place_id:{type:'string',minLength:5,maxLength:255,pattern:'^[a-zA-Z0-9_-]+$'} ,lat:{type:'number',minimum:-90,maximum:90},lon:{type:'number',minimum:-180,maximum:180}},['label'])}, value:{type:'number',description:'set_temps 15–28 °C (0.5), set_charge_limit 50–100 % (integer). Omit otherwise.'}, idempotency_key: id },['vehicle_id','command','idempotency_key']), handler: 'request', readOnly: false },
  { name: 'get_command', title: '제어 요청 상태', description: '요청의 상태·내용·만료·실행 결과 조회. unknown/executing은 자동 재시도 금지.', inputSchema: object({ request_id: id }), handler: 'getRequest', readOnly: true },
  { name: 'cancel_command', title: '대기 요청 취소', description: '아직 실행되지 않은 pending 제어 요청을 취소합니다.', inputSchema: object({ request_id: id }), handler: 'cancel', readOnly: false }
];
const run = {name:'run_command',title:'사용자가 요청한 즉시 제어',handler:'run',readOnly:false,
  description:'사용자의 명확한 현재 요청만 실행. 잠금 해제, 트렁크·프렁크 열기, 창문 환기는 pending에서 멈춤. 이때만 추가 확인 후 execute_command 사용. 예약·자율 실행 금지.',
  inputSchema:tools.find(t=>t.name==='request_command').inputSchema};
const execute = { name: 'execute_command', title: '확인한 제어 실행', description: '실제 차량에 명령을 전송합니다. 호스트의 사용자 확인을 반드시 거친 뒤 user_confirmed=true와 요청 confirmation을 전달하세요. 확인 값은 인간 승인 증명이 아닙니다. 자율·예약 실행 금지.', inputSchema: object({ request_id: id, confirmation: { type: 'string', pattern: '^[a-f0-9]{24}$', minLength: 24, maxLength: 24 }, user_confirmed: { type: 'boolean', const: true } }), handler: 'execute', readOnly: false };
export function availableTools(env) { return env.NVA_EXPOSE_EXECUTE_TOOL === '1' ? [...tools, run, execute] : tools; }
export function validate(schema, input) {
  check(input && typeof input === 'object' && !Array.isArray(input), 'invalid_arguments');
  check(Object.keys(input).every(k => Object.hasOwn(schema.properties, k)), 'unknown_argument');
  check(schema.required.every(k => Object.hasOwn(input, k)), 'missing_argument');
  for (const [key, value] of Object.entries(input)) {
    const s = schema.properties[key];
    if (s.type === 'string') check(typeof value === 'string' && value.length >= (s.minLength || 0) && value.length <= (s.maxLength || 100) && (!s.pattern || new RegExp(s.pattern).test(value)), 'invalid_argument');
    if (s.type==='array') {
      check(Array.isArray(value) && value.length>=s.minItems && value.length<=s.maxItems,'invalid_argument');
      for(const item of value) validate(s.items,item);
      if(key==='stops') check(value.every(v=>v.place_id && v.lat===undefined && v.lon===undefined) ||
        value.every(v=>v.place_id===undefined && Number.isFinite(v.lat) && Number.isFinite(v.lon)),'invalid_navigation_stops');
    }
    if (s.type === 'number') check(Number.isFinite(value) && value>=(s.minimum??-Infinity) && value<=(s.maximum??Infinity),'invalid_argument');
    if (s.type === 'integer') check(Number.isInteger(value) && value >= s.minimum && value <= s.maximum, 'invalid_argument');
    if (s.type === 'boolean') check(typeof value === 'boolean', 'invalid_argument');
    if (Object.hasOwn(s, 'const')) check(value === s.const, 'confirmation_required');
    if (s.enum) check(s.enum.includes(value), 'unsupported_command');
  }
}
export function catalog(env) { return availableTools(env).map(({ handler, readOnly, ...tool }) => ({ ...tool, annotations: { readOnlyHint: readOnly, destructiveHint: tool.name === 'run_command' || tool.name === 'execute_command' || tool.name === 'cancel_command', idempotentHint: true, openWorldHint: true } })); }
