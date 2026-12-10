import json, random, statistics
from pathlib import Path
from datetime import date,timedelta
from collections import Counter
R=random.Random(78)
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'data/seed'; OUT.mkdir(parents=True,exist_ok=True)
start=date(2026,11,10); end=start+timedelta(days=29)
def day(i): return str(start+timedelta(days=i))
def save(name,x): (OUT/(name+'.json')).write_text(json.dumps(x,indent=2)+'\n')
def dept(i): return f'D{i:03}'
def rec(**kw): return dict(kw,synthetic=True)
# All baseline demand counters refer to D001; other departments provide comparison, not additive mental health totals.
refs=[]; bookings=[]; feedback=[]; surveys=[]; workload=[]; capacity=[]; events=[]
for period,n in [('previous',500),('current',700)]:
 for i in range(n): refs.append(rec(referral_id=f'R-{period}-{i+1:04}',department_id='D001',date=day(R.randrange(30)-(30 if period=='previous' else 0)),period=period))
# Exact 240 abandoned attempts, 420 completed bookings, 40 pending. Median booked wait 21.
statuses=['abandoned']*240+['booked']*420+['pending']*40; R.shuffle(statuses)
waits=[14]*105+[21]*210+[28]*105; R.shuffle(waits)
for i,s in enumerate(statuses): bookings.append(rec(booking_id=f'B{i+1:04}',department_id='D001',date=day(R.randrange(30)),status=s,wait_days=waits.pop() if s=='booked' else None,barrier=R.choice(['no_slots','long_wait','unclear_process',None]) if s=='abandoned' else None))
messages={'access_barrier':['No appointment slots were available.','The wait was too long.','I could not find the right service.'],'privacy':['I was unsure who could see my request.','I preferred not to share my details.'],'schedule':['Available sessions clashed with classes.','I could not attend during opening hours.']}
for i in range(180):
 c=R.choice(list(messages)); feedback.append(rec(feedback_id=f'FB{i+1:04}',department_id='D001',date=day(R.randrange(30)),category=c,message=R.choice(messages[c]),unmet_need=True,source='anonymous_voluntary'))
for d in range(1,13):
 invited=400 if d==1 else 200; responses=72 if d==1 else (10 if d==9 else R.randint(35,100)); unmet=49 if d==1 else R.randint(0,responses//2)
 surveys.append(rec(survey_id=f'SV{d:03}',department_id=dept(d),period_start=day(0),period_end=day(29),invited=invited,responses=responses,reported_unmet_need=unmet))
 for w in range(4):
  for j in range(5 if d==1 else 2):
   # D001: 5 staff x (10 service + 8 admin + 12 other + 10 unavailable) = 50 service hours = 100 half-hour slots.
   workload.append(rec(workload_id=f'W-{d:02}-{w}-{j}',department_id=dept(d),week_start=day(w*7),staff_role='counsellor' if d==1 else 'support_worker',scheduled_hours=40,productive_hours=10 if d==1 else 16,administrative_hours=8,other_hours=12 if d==1 else 10,unavailable_hours=10 if d==1 else 6,appointment_minutes=30))
  capacity.append(rec(department_id=dept(d),week_start=day(w*7),weekly_capacity=100 if d==1 else 64,productive_hours=50 if d==1 else 32,administrative_hours=40 if d==1 else 16,current_wait_days=21 if d==1 else R.randint(3,14),backlog_requests=300 if d==1 else R.randint(10,50),appointment_minutes=30))
 events.append(rec(event_id=f'EV{d:03}',department_id=dept(d),date='2026-12-14',event_type='exam_period' if d in (1,2) else 'routine_deadline',description='Academic pressure context; not evidence of individual mental health.'))
for name,rows in [('referrals',refs),('booking_records',bookings),('student_feedback',feedback),('survey_aggregates',surveys),('staff_workload',workload),('service_capacity',capacity),('academic_events',events)]: save(name,rows)
# Aggregate independent operational evidence with an intentional duplicate and a conflict.
evidence=[rec(evidence_id='E001',department_id='D001',source='booking_records',metric='abandoned_attempts',value=240,unit='attempts',period_start=day(0),period_end=day(29),source_record_key='booking-current'),rec(evidence_id='E002',department_id='D001',source='student_feedback',metric='anonymous_reports',value=180,unit='reports',period_start=day(0),period_end=day(29),source_record_key='feedback-current'),rec(evidence_id='E003',department_id='D001',source='booking_export_copy',metric='abandoned_attempts',value=240,unit='attempts',period_start=day(0),period_end=day(29),source_record_key='booking-current'),rec(evidence_id='E004',department_id='D001',source='manual_summary',metric='abandoned_attempts',value=190,unit='attempts',period_start=day(0),period_end=day(29),source_record_key='manual-current'),rec(evidence_id='E005',department_id='D009',source='survey_aggregates',metric='reported_unmet_need',value=surveys[8]['reported_unmet_need'],unit='responses',period_start=day(0),period_end=day(29),source_record_key='survey-D009')]
save('evidence_inputs',evidence)
# Strategy inputs, not predictions. 20 admin hours recovered -> 40 slots; backlog / capacity illustrative proxy.
save('intervention_options',[rec(strategy='redistribute_workload',department_id='D001',recover_admin_hours=20,extra_staff_hours=0,weekly_cost_inr=0,budget_inr=10000,max_recoverable_admin_hours=20),rec(strategy='hire_additional_staff',department_id='D001',recover_admin_hours=0,extra_staff_hours=30,weekly_cost_inr=18000,budget_inr=10000,max_recoverable_admin_hours=20),rec(strategy='reduce_paperwork',department_id='D001',recover_admin_hours=10,extra_staff_hours=0,weekly_cost_inr=3000,budget_inr=10000,max_recoverable_admin_hours=20)])
# Contract-shaped fixtures for independent development, isolated from live runtime.
fix=OUT/'fixtures';fix.mkdir(exist_ok=True)
scenarios=[]
for i,(wait,ab,status) in enumerate([(12,100,'improved'),(21,240,'no_improvement'),(28,300,'worsened'),(None,None,'pending')],1):
 f=f'F{i:03}';s=f'S{i:03}';iv=f'I{i:03}';t=f'T{i:03}'
 scenarios.append(dict(scenario_id=f'CASE{i:02}',synthetic=True, finding=rec(finding_id=f,department_id='D001',title='Counselling access gap',visible_referrals=700,abandoned_attempts=240,anonymous_reports=180,unknown_demand=None,confidence='moderate',evidence_ids=['E001','E002']),simulation=rec(simulation_id=s,finding_id=f,department_id='D001',strategy='redistribute_workload',projected_weekly_capacity=140,projected_wait_days=15,estimated_cost='low',feasible=True,assumptions=['20 admin hours recovered','30-minute slots','backlog/capacity proxy; not a validated forecast']),intervention=dict(intervention_id=iv,simulation_id=s,finding_id=f,department_id='D001',task_id=t,status='approved'),task=dict(task_id=t,intervention_id=iv,department_id='D001',title='Redistribute counselling workload',status='completed' if i<4 else 'pending',due_date='2026-12-17'),recovery_measurement=rec(outcome_id=f'O{i:03}',intervention_id=iv,finding_id=f,before_wait_days=21,after_wait_days=wait,before_abandoned_attempts=240,after_abandoned_attempts=ab,before_period_start=day(0),before_period_end=day(29),after_period_start='2026-12-18',after_period_end='2027-01-16',before_booking_attempts=700,after_booking_attempts=700 if ab is not None else None),expected_verification_status=status))
(fix/'workflow_scenarios.json').write_text(json.dumps(scenarios,indent=2)+'\n')
# Baseline university.json deliberately not overwritten.
assert len([r for r in refs if r['period']=='current'])==700
assert len([r for r in refs if r['period']=='previous'])==500
assert Counter(r['status'] for r in bookings)=={'abandoned':240,'booked':420,'pending':40}
assert statistics.median(r['wait_days'] for r in bookings if r['status']=='booked')==21
assert len(feedback)==180
assert all(sum(r[k] for k in ['productive_hours','administrative_hours','other_hours','unavailable_hours'])==r['scheduled_hours'] for r in workload)
for c in capacity:
 rows=[r for r in workload if (r['department_id'],r['week_start'])==(c['department_id'],c['week_start'])]; assert sum(r['productive_hours'] for r in rows)*2==c['weekly_capacity']
assert all(0<=r['reported_unmet_need']<=r['responses']<=r['invited'] for r in surveys)
print('PASS: baseline counts, median wait, workload reconciliation, survey bounds.'); print('Raw and aggregate records:',sum(map(len,[refs,bookings,feedback,surveys,workload,capacity,events,evidence]))+3)
