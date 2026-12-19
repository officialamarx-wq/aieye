#!/bin/bash
# RLS tests for AI EYE schema
P="psql -h /tmp -p 5433 -U postgres -d t -qtAX"
pass=0; fail=0
as() { # as <uuid> <email> <sql>
  $P -c "set role authenticated; set request.jwt.claim.sub='$1'; set request.jwt.claims='{\"email\":\"$2\"}'; $3" 2>&1 | grep -v '^SET$' | awk '/ERROR/{e=1} {l=$0} END{if(e) print "ERROR"; else print l}'
}
check() { # check <name> <expected> <actual>
  if [ "$2" == "$3" ]; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL: $1 expected [$2] got [$3]"; fi
}
F=00000000-0000-0000-0000-00000000000f; A1=00000000-0000-0000-0000-0000000000a1; E1=00000000-0000-0000-0000-0000000000e1
E2=00000000-0000-0000-0000-0000000000e2; A2=00000000-0000-0000-0000-0000000000a2; E3=00000000-0000-0000-0000-0000000000e3
X=00000000-0000-0000-0000-0000000000ff
$P -c "grant all on all tables in schema public, storage to authenticated, service_role; grant select on all tables in schema public to anon;
insert into auth.users values ('$F','f@x.com'),('$A1','a1@x.com'),('$E1','e1@x.com'),('$E2','e2@x.com'),('$A2','a2@x.com'),('$E3','e3@x.com'),('$X','x@x.com');
insert into invites(email, role) values ('f@x.com','founder');" >/dev/null

check "uninvited claim" "" "$(as $X x@x.com "select id from claim_invite();")"
check "founder claim" "founder" "$(as $F f@x.com "select role from claim_invite();")"
C1=$(as $F f@x.com "insert into companies(name) values ('Co1') returning id;")
C2=$(as $F f@x.com "insert into companies(name) values ('Co2') returning id;")
check "scorecard seeded" "7" "$($P -c "select count(*) from scorecard_parameters where company_id='$C1'")"
as $F f@x.com "insert into invites(email,role,company_id) values ('a1@x.com','admin','$C1'),('a2@x.com','admin','$C2');" >/dev/null
check "a1 claim" "admin" "$(as $A1 a1@x.com "select role from claim_invite();")"
check "a2 claim" "admin" "$(as $A2 a2@x.com "select role from claim_invite();")"
# admin invites execs
as $A1 a1@x.com "insert into invites(email,role,company_id) values ('e1@x.com','executive','$C1'),('e2@x.com','executive','$C1');" >/dev/null
check "admin cannot invite founder" "ERROR" "$(as $A1 a1@x.com "insert into invites(email,role,company_id) values ('z@x.com','founder','$C1');" | cut -c1-5)"
check "admin cannot invite to other company" "ERROR" "$(as $A1 a1@x.com "insert into invites(email,role,company_id) values ('z@x.com','executive','$C2');" | cut -c1-5)"
as $A2 a2@x.com "insert into invites(email,role,company_id) values ('e3@x.com','executive','$C2');" >/dev/null
for u in "$E1 e1@x.com" "$E2 e2@x.com" "$E3 e3@x.com"; do set -- $u; as $1 $2 "select claim_invite();" >/dev/null; done
check "e1 role" "executive" "$(as $E1 e1@x.com "select auth_role();")"
# calls
CALL1=$(as $A1 a1@x.com "insert into calls(company_id, executive_id, customer_name) values ('$C1','$E1','Cust A') returning id;")
CALL2=$(as $A1 a1@x.com "insert into calls(company_id, executive_id, customer_name) values ('$C1','$E2','Cust B') returning id;")
CALL3=$(as $A2 a2@x.com "insert into calls(company_id, executive_id, customer_name) values ('$C2','$E3','Cust C') returning id;")
check "admin cannot assign other co exec" "ERROR" "$(as $A1 a1@x.com "insert into calls(company_id, executive_id) values ('$C1','$E3');" | cut -c1-5)"
check "admin cannot insert into other co" "ERROR" "$(as $A1 a1@x.com "insert into calls(company_id) values ('$C2');" | cut -c1-5)"
check "founder sees all calls" "3" "$(as $F f@x.com "select count(*) from calls;")"
check "a1 sees own co calls" "2" "$(as $A1 a1@x.com "select count(*) from calls;")"
check "a2 sees own co calls" "1" "$(as $A2 a2@x.com "select count(*) from calls;")"
check "e1 sees only own calls" "1" "$(as $E1 e1@x.com "select count(*) from calls;")"
check "e1 sees right call" "Cust A" "$(as $E1 e1@x.com "select customer_name from calls;")"
check "uninvited sees nothing" "0" "$(as $X x@x.com "select count(*) from calls;")"
check "anon sees nothing" "0" "$($P -c "set role anon; select count(*) from calls;" | tail -1)"
check "e1 cannot update call" "0" "$(as $E1 e1@x.com "with u as (update calls set overall_score=100 returning 1) select count(*) from u;")"
check "a2 cannot update co1 call" "0" "$(as $A2 a2@x.com "with u as (update calls set overall_score=100 where id='$CALL1' returning 1) select count(*) from u;")"
check "a1 cannot move call to co2" "ERROR" "$(as $A1 a1@x.com "update calls set company_id='$C2' where id='$CALL1';" | cut -c1-5)"
# scores (service role writes)
P1=$($P -c "select id from scorecard_parameters where company_id='$C1' order by position limit 1")
S1=$($P -c "insert into call_scores(call_id,company_id,parameter_id,parameter_name,score,max_score) values ('$CALL1','$C1','$P1','Opening',4,10) returning id")
S2=$($P -c "insert into call_scores(call_id,company_id,parameter_id,parameter_name,score,max_score) values ('$CALL2','$C1','$P1','Opening',6,10) returning id")
$P -c "update calls set overall_score=40 where id='$CALL1'" >/dev/null
check "e1 sees own scores" "1" "$(as $E1 e1@x.com "select count(*) from call_scores;")"
check "e2 sees own scores" "1" "$(as $E2 e2@x.com "select count(*) from call_scores;")"
check "a2 sees no co1 scores" "0" "$(as $A2 a2@x.com "select count(*) from call_scores;")"
check "e1 cannot edit score" "0" "$(as $E1 e1@x.com "with u as (update call_scores set score=10 returning 1) select count(*) from u;")"
# disputes
D1=$(as $E1 e1@x.com "insert into disputes(call_id,call_score_id,company_id,executive_id,reason) values ('$CALL1','$S1','$C1','$E1','I did introduce myself at 0:05') returning id;")
check "dispute created" "36" "${#D1}"
check "e1 cannot dispute e2 score" "ERROR" "$(as $E1 e1@x.com "insert into disputes(call_id,call_score_id,company_id,executive_id,reason) values ('$CALL2','$S2','$C1','$E1','not mine but trying');" | cut -c1-5)"
check "e1 cannot dispute as e2" "ERROR" "$(as $E1 e1@x.com "insert into disputes(call_id,call_score_id,company_id,executive_id,reason) values ('$CALL2','$S2','$C1','$E2','spoofing');" | cut -c1-5)"
check "e2 cannot see e1 dispute" "0" "$(as $E2 e2@x.com "select count(*) from disputes;")"
check "a2 cannot resolve co1 dispute" "ERROR" "$(as $A2 a2@x.com "select resolve_dispute('$D1', true, 9, 'x', 'y');" | cut -c1-5)"
check "e1 cannot resolve own dispute" "ERROR" "$(as $E1 e1@x.com "select resolve_dispute('$D1', true, 10, 'x', 'y');" | cut -c1-5)"
as $A1 a1@x.com "select resolve_dispute('$D1', true, 9, 'Agreed', 'An introduction in the first 10 seconds counts as a full opening.');" >/dev/null
check "score updated" "9.0|4.0" "$(as $E1 e1@x.com "select score||'|'||original_score from call_scores;")"
check "overall recomputed" "90.0" "$(as $E1 e1@x.com "select overall_score from calls;")"
check "rule saved" "1" "$(as $A1 a1@x.com "select count(*) from learned_rules;")"
check "exec cannot see rules" "0" "$(as $E1 e1@x.com "select count(*) from learned_rules;")"
check "a2 cannot see co1 rules" "0" "$(as $A2 a2@x.com "select count(*) from learned_rules;")"
check "cannot resolve twice" "ERROR" "$(as $A1 a1@x.com "select resolve_dispute('$D1', false, null, 'x', null);" | cut -c1-5)"
# profiles
check "a1 sees co1 team" "3" "$(as $A1 a1@x.com "select count(*) from profiles;")"
check "e1 sees only self" "1" "$(as $E1 e1@x.com "select count(*) from profiles;")"
check "a1 cannot promote to founder" "ERROR" "$(as $A1 a1@x.com "update profiles set role='founder' where id='$E1';" | cut -c1-5)"
check "e1 cannot promote self" "0" "$(as $E1 e1@x.com "with u as (update profiles set role='admin' where id='$E1' returning 1) select count(*) from u;")"
check "a1 can deactivate exec" "1" "$(as $A1 a1@x.com "with u as (update profiles set active=false where id='$E2' returning 1) select count(*) from u;")"
check "deactivated exec sees nothing" "0" "$(as $E2 e2@x.com "select count(*) from calls;")"
check "a1 cannot touch co2 profiles" "0" "$(as $A1 a1@x.com "with u as (update profiles set active=false where id='$E3' returning 1) select count(*) from u;")"
check "a1 sees only own company" "Co1" "$(as $A1 a1@x.com "select string_agg(name,',') from companies;")"
check "a1 cannot create company" "ERROR" "$(as $A1 a1@x.com "insert into companies(name) values ('Hack');" | cut -c1-5)"
check "a2 sees own scorecard" "7" "$(as $A2 a2@x.com "select count(*) from scorecard_parameters;")"
check "a2 cannot edit co1 scorecard" "0" "$(as $A2 a2@x.com "with u as (update scorecard_parameters set name='x' where company_id='$C1' returning 1) select count(*) from u;")"
# storage
$P -c "insert into storage.objects(bucket_id,name) values ('recordings','$C1/$CALL1/a.mp3'),('recordings','$C1/$CALL2/b.mp3'),('recordings','$C2/$CALL3/c.mp3');
update calls set recording_path='$C1/$CALL1/a.mp3' where id='$CALL1'; update calls set recording_path='$C2/$CALL3/c.mp3' where id='$CALL3';" >/dev/null
check "founder sees all files" "3" "$(as $F f@x.com "select count(*) from storage.objects;")"
check "a1 sees co1 files" "2" "$(as $A1 a1@x.com "select count(*) from storage.objects;")"
check "e1 sees own file" "1" "$(as $E1 e1@x.com "select count(*) from storage.objects;")"
check "a2 sees co2 file" "1" "$(as $A2 a2@x.com "select count(*) from storage.objects;")"
check "e1 cannot upload" "ERROR" "$(as $E1 e1@x.com "insert into storage.objects(bucket_id,name) values ('recordings','$C1/x/y.mp3');" | cut -c1-5)"
check "a1 cannot upload to co2" "ERROR" "$(as $A1 a1@x.com "insert into storage.objects(bucket_id,name) values ('recordings','$C2/x/y.mp3');" | cut -c1-5)"
check "a1 can upload to co1" "1" "$(as $A1 a1@x.com "with i as (insert into storage.objects(bucket_id,name) values ('recordings','$C1/x/y.mp3') returning 1) select count(*) from i;")"
echo "PASSED $pass FAILED $fail"
