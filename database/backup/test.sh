#!/usr/bin/env bash
# Testes da rotina de backup, com um PostgreSQL só deles: bash database/backup/test.sh
# Não usa o banco, os containers nem as cópias do app. Precisa só do Docker.
set -euo pipefail
# No Git Bash, os caminhos de dentro do container não viram caminhos do Windows.
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")"

id="backup-test-$$"
image="$id"
failures=0

cleanup() {
  docker rm --force --volumes "$id-db" "$id-job" "$id-loop" > /dev/null 2>&1 || true
  docker network rm "$id" > /dev/null 2>&1 || true
  docker image rm "$image" > /dev/null 2>&1 || true
}
trap cleanup EXIT

docker build --quiet --tag "$image" . > /dev/null
docker network create "$id" > /dev/null
docker run --detach --name "$id-db" --network "$id" --network-alias db --tmpfs /var/lib/postgresql/data \
  --env POSTGRES_USER=app --env POSTGRES_PASSWORD=app --env POSTGRES_DB=app postgres:17-alpine > /dev/null

# O mesmo ambiente do Compose. As cópias ficam dentro do container.
settings=(--network "$id" --tmpfs /var/lib/postgresql/data --env PGHOST=db --env PGUSER=app
  --env PGPASSWORD=app --env PGDATABASE=app --env BACKUP_NAME=app --env BACKUP_KEEP=3
  --env "BACKUP_SKIP_DATA=sessions tokens" --env TZ=America/Sao_Paulo)
docker run --detach --name "$id-job" "${settings[@]}" --entrypoint sh "$image" \
  -c 'mkdir -p /backups; trap "exit 0" TERM; sleep 3600 & wait' > /dev/null

sql() { docker exec "$id-db" psql -XAtq -v ON_ERROR_STOP=1 -U app -d app -c "$1"; }
job() { docker exec "$id-job" "$@"; }
backup() { job backup.sh "$@" > /dev/null 2>&1; }
files() { job sh -c 'cd /backups && ls -A' | tr '\n' ' '; }
clean() { job sh -c 'rm -rf /backups/* /backups/.[!.]*'; }
today="$(job date +%F)"

check() {
  if [ "$2" = "$3" ]; then
    echo "ok     $1"
  else
    echo "FALHOU $1"
    echo "       esperava: $2"
    echo "       veio:     $3"
    failures=$((failures + 1))
  fi
}
result() { if "$@"; then echo passou; else echo recusou; fi; }

for _ in $(seq 60); do
  # Pela rede: durante a criação, o servidor provisório só atende por dentro.
  docker exec "$id-db" pg_isready -q -h 127.0.0.1 -U app -d app && break
  sleep 0.5
done

check 'banco ainda sem tabelas não vira cópia' recusou "$(result backup daily)"
check 'uma cópia recusada não deixa nada para trás' '' "$(files)"

sql "CREATE TABLE habits (id int PRIMARY KEY, name text NOT NULL);
     INSERT INTO habits VALUES (1, 'Leitura'), (2, 'Muay thai');
     CREATE TABLE sessions (id text); INSERT INTO sessions VALUES ('segredo-da-sessao');
     CREATE TABLE tokens (id text); INSERT INTO tokens VALUES ('segredo-do-token')"

check 'faz a cópia de hoje' passou "$(result backup daily)"
check 'o nome traz o dia' "app-$today.dump " "$(files)"
check 'só o dono lê o arquivo' 600 "$(job stat -c %a "/backups/app-$today.dump")"
content="$(job pg_restore -f - "/backups/app-$today.dump")"
check 'leva os dados do app' 2 "$(grep -c 'Leitura\|Muay thai' <<< "$content")"
check 'não leva sessões nem tokens, só as tabelas vazias' '0 2' \
  "$(grep -c 'segredo' <<< "$content" || true) $(grep -c 'CREATE TABLE public.\(sessions\|tokens\)' <<< "$content")"

before="$(job stat -c '%i %Y' "/backups/app-$today.dump")"
backup daily
check 'no mesmo dia, não faz outra' "$before" "$(job stat -c '%i %Y' "/backups/app-$today.dump")"

backup now
check 'a cópia pedida na hora fica ao lado da diária' 1 "$(files | grep -c "app-$today-[0-9]\{6\}-manual.dump app-$today.dump")"
check 'a lista mostra as duas' 2 "$(job backup.sh list | grep -c bytes)"

# Ficam as 3 últimas e a primeira de cada mês; o que não é cópia diária não se toca.
clean
job sh -c 'cd /backups && touch app-2025-11-20.dump app-2025-11-21.dump app-2025-12-01.dump app-2025-12-02.dump \
  app-2025-12-30.dump app-2025-12-31.dump app-2025-12-02-101010-manual.dump outro-2025-12-02.dump foto.jpg'
backup daily
check 'apaga só as diárias antigas, e guarda a primeira de cada mês' \
  "app-2025-11-20.dump app-2025-12-01.dump app-2025-12-02-101010-manual.dump app-2025-12-30.dump app-2025-12-31.dump app-$today.dump foto.jpg outro-2025-12-02.dump " "$(files)"

clean
job touch /backups/app-2025-12-31.dump
check 'cópia velha: fora do dia' recusou "$(result backup check)"
job sh -c 'touch "/backups/app-$(date -d "@$(($(date +%s) - 86400))" +%F).dump"'
check 'cópia de ontem: em dia' passou "$(result backup check)"

# Restaurar: o banco volta ao da cópia, e o de antes também fica guardado.
clean
backup daily
sql "DELETE FROM habits; INSERT INTO habits VALUES (3, 'Depois'); CREATE TABLE later (id int)"
check 'restaurar devolve o que foi apagado' passou "$(result backup restore "app-$today.dump")"
check 'os dados voltam iguais, sem o que veio depois' 'Leitura,Muay thai' "$(sql "SELECT string_agg(name, ',' ORDER BY id) FROM habits")"
check 'tabela criada depois da cópia some' 'habits,sessions,tokens' \
  "$(sql "SELECT string_agg(tablename, ',' ORDER BY tablename) FROM pg_tables WHERE schemaname = 'public'")"
check 'não sobra banco provisório' 'app,postgres' "$(sql "SELECT string_agg(datname, ',' ORDER BY datname) FROM pg_database WHERE NOT datistemplate")"
undo="$(job sh -c 'cd /backups && ls *-antes-de-restaurar.dump')"
check 'dá para desfazer com a cópia de antes' passou "$(result backup restore "$undo")"
check 'desfeito' Depois "$(sql 'SELECT name FROM habits')"

# O que não pode mudar o banco.
job sh -c "head -c 900 /backups/app-$today.dump > /backups/app-2020-01-01.dump"
check 'cópia estragada é recusada' recusou "$(result backup restore app-2020-01-01.dump)"
check 'arquivo que não existe é recusado' recusou "$(result backup restore app-1999-01-01.dump)"
check 'caminho no lugar do nome é recusado' recusou "$(result backup restore ../etc/passwd)"
docker exec --detach "$id-db" psql -U app -d app -c 'SELECT pg_sleep(60)'
for _ in $(seq 20); do
  [ "$(sql "SELECT count(*) FROM pg_stat_activity WHERE query LIKE 'SELECT pg_sleep%'")" = 0 ] || break
  sleep 0.2
done
check 'com a API ligada ao banco, não restaura' recusou "$(result backup restore "app-$today.dump")"
sql "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE query LIKE 'SELECT pg_sleep%'" > /dev/null
check 'depois das recusas, o banco está como estava' Depois "$(sql 'SELECT name FROM habits')"

keep_nothing() { job env BACKUP_KEEP=0 backup.sh daily > /dev/null 2>&1; }
clean
check 'BACKUP_KEEP inválido é recusado, e nada é feito' 'recusou ' "$(result keep_nothing) $(files)"

# Como no Compose: sozinho, faz a cópia, fica saudável e para logo.
docker run --detach --name "$id-loop" "${settings[@]}" --volume /backups "$image" > /dev/null
for _ in $(seq 60); do
  state="$(docker inspect --format '{{.State.Health.Status}}' "$id-loop")"
  [ "$state" != healthy ] || break
  sleep 0.5
done
check 'sozinho, faz a cópia do dia e fica saudável' "healthy app-$today.dump" "$state $(docker exec "$id-loop" ls /backups)"
start="$(date +%s)"
docker stop "$id-loop" > /dev/null
check 'para sem esperar o intervalo' sim "$([ $(($(date +%s) - start)) -lt 6 ] && echo sim || echo não)"

# Banco fora do ar: falha, sem apagar nem sujar o que já havia.
clean
job touch /backups/app-2025-12-31.dump
docker stop "$id-db" > /dev/null
check 'com o banco fora do ar, avisa que falhou' recusou "$(result backup daily)"
check 'e as cópias de antes ficam' 'app-2025-12-31.dump ' "$(files)"

[ "$failures" = 0 ] || { echo "$failures falharam"; exit 1; }
echo 'Todos passaram'
