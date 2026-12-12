#!/bin/bash
# Isolated proof that local login/signup/reset and self/admin rename are refused.
# Runs ONLY against the bench forum (127.0.0.1:18871, pod osai-bench, its own DB
# restored from a dump). Run as osaiforum. Prints no secrets; the session
# tokens it creates exist only in the bench DB.
set -uo pipefail
export XDG_RUNTIME_DIR=/run/user/$(id -u)
cd /var/lib/osaiforum
B=http://127.0.0.1:18871/graphql
sql() { echo "$1" | podman exec -i osai-bench-db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tA'; }
token_for() { # make a bench-only session for a user id
  local t; t=$(openssl rand -hex 32)
  local h; h=$(printf %s "$t" | openssl dgst -sha256 -binary | base64)
  sql "insert into \"LoginTokens\" (_id, \"createdAt\", \"userId\", \"hashedToken\", \"loggedOutAt\") values (substr(md5(random()::text),1,17), now(), '$1', '$h', null);" >/dev/null
  echo "$t"
}
gql() { # $1 cookie token or "", $2 query
  local c=(); [[ -n $1 ]] && c=(-H "Cookie: loginToken=$1")
  curl -s "${c[@]}" -H 'Content-Type: application/json' -d "$(python3 -c 'import json,sys;print(json.dumps({"query":sys.argv[1]}))' "$2")" $B \
    | python3 -c 'import json,sys
d=json.load(sys.stdin)
e=d.get("errors")
print(("REFUSED: "+e[0]["message"][:110]) if e else ("ACCEPTED: "+json.dumps(d.get("data"))[:110]))'
}
before=$(sql "select count(*)||' users; '||string_agg(username||'/'||\"displayName\",', ' order by _id) from \"Users\"")
member=$(sql "select _id from \"Users\" where username='osai-test'")
admin=$(sql "select _id from \"Users\" where \"isAdmin\" and services->'osai'->>'id' is not null limit 1")
tm=$(token_for "$member"); ta=$(token_for "$admin")
echo "== who: $(gql "$tm" '{ currentUser { username isAdmin } }') | $(gql "$ta" '{ currentUser { username isAdmin } }')"
echo "== anonymous"
echo "login:          $(gql '' 'mutation { login(username:"claudiu", password:"x") { token } }')"
echo "signup:         $(gql '' 'mutation { signup(username:"probe1", email:"p1@example.invalid", password:"Xx12345678!") { token } }')"
echo "resetPassword:  $(gql '' 'mutation { resetPassword(email:"p1@example.invalid") }')"
echo "createUser d:   $(gql '' 'mutation { createUser(data:{displayName:"Probe 1"}) { data { _id } } }')"
echo "createUser u:   $(gql '' 'mutation { createUser(data:{username:"probe2", displayName:"Probe 2"}) { data { _id } } }')"
echo "== signed-in member (osai-test), own account"
echo "rename user:    $(gql "$tm" "mutation { updateUser(selector:{_id:\"$member\"}, data:{username:\"probe-renamed\"}) { data { _id } } }")"
echo "rename display: $(gql "$tm" "mutation { updateUser(selector:{_id:\"$member\"}, data:{displayName:\"Probe Renamed\"}) { data { _id } } }")"
echo "completeProfile:$(gql "$tm" 'mutation { NewUserCompleteProfile(username:"probe-new", subscribeToDigest:false) { username } }')"
echo "createUser:     $(gql "$tm" 'mutation { createUser(data:{username:"probe3", displayName:"Probe 3"}) { data { _id } } }')"
echo "== signed-in admin (claudiu)"
echo "rename own:     $(gql "$ta" "mutation { updateUser(selector:{_id:\"$admin\"}, data:{username:\"probe-admin\"}) { data { _id } } }")"
echo "rename other:   $(gql "$ta" "mutation { updateUser(selector:{_id:\"$member\"}, data:{displayName:\"Admin Set\"}) { data { _id } } }")"
echo "createUser:     $(gql "$ta" 'mutation { createUser(data:{username:"probe4", displayName:"Probe 4"}) { data { _id } } }')"
echo "control (allowed field, own bio): $(gql "$tm" "mutation { updateUser(selector:{_id:\"$member\"}, data:{hideIntercom:true}) { data { _id } } }")"
after=$(sql "select count(*)||' users; '||string_agg(username||'/'||\"displayName\",', ' order by _id) from \"Users\"")
echo "== bench DB users unchanged: $([[ $before == "$after" ]] && echo yes || echo "NO: before [$before] after [$after]")"
for p in /login /signup /resetPassword/x /auth/google /auth/github /auth/auth0 /auth/facebook; do
  body=$(curl -s -w '\n%{http_code} %{redirect_url}' "http://127.0.0.1:18871$p")
  printf '%s -> %s password-field:%s not-found:%s sso-panel:%s\n' "$p" "$(tail -1 <<<"$body")" \
    "$(grep -c 'type="password"' <<<"$body")" "$(grep -ci 'not found\|404' <<<"$body")" "$(grep -c 'One OSAI Defense account' <<<"$body")"
done
echo "unused reset/verify email tokens in DB: $(sql "select count(*) from \"EmailTokens\" where \"usedAt\" is null and \"tokenType\"='resetPassword'")"
sql "update \"LoginTokens\" set \"loggedOutAt\"=now() where \"userId\" in ('$member','$admin') and \"loggedOutAt\" is null;" >/dev/null
