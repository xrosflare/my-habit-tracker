#!/bin/sh
# Cópia de segurança do banco: uma por dia, conferida antes de valer.
#
#   loop             fica no ar e faz a cópia do dia que faltar (padrão do container)
#   daily            faz a cópia de hoje, se ainda não houver, e apaga as antigas
#   now              faz uma cópia agora, que nunca é apagada sozinha
#   list             mostra as cópias
#   restore ARQUIVO  troca o banco pelo da cópia (pare a API antes)
#   check            a cópia está em dia? (healthcheck)
#
# Nada aqui é do Hábitos: o que muda entre os apps vem das variáveis.
#   PGHOST, PGUSER, PGPASSWORD, PGDATABASE   o banco
#   BACKUP_NAME       começo do nome dos arquivos
#   BACKUP_KEEP       quantas cópias diárias ficam; a primeira de cada mês fica sempre
#   BACKUP_SKIP_DATA  tabelas que vão vazias (sessões, tokens), separadas por espaço
#   TZ                fuso que diz quando o dia vira
set -eu
umask 077

dir=/backups
name="${BACKUP_NAME:?falta BACKUP_NAME}"
keep="${BACKUP_KEEP:-14}"
day='[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
scratch=''

log() { echo "$(date '+%d/%m/%Y %H:%M:%S') $*"; }
fail() {
  log "ERRO: $*" >&2
  exit 1
}

case "$keep" in
  '' | 0 | *[!0-9]*) fail "BACKUP_KEEP deve ser um número a partir de 1, e veio \"$keep\"" ;;
esac

# O banco de conferência some sempre, também quando algo falha no meio.
cleanup() {
  [ -n "$scratch" ] || return 0
  [ ! -f "$scratch/data/postmaster.pid" ] ||
    gosu postgres pg_ctl -D "$scratch/data" -m immediate stop > /dev/null 2>&1 || true
  rm -rf "$scratch"
  scratch=''
}
trap cleanup EXIT

# As cópias diárias, da mais antiga à mais nova. As outras têm mais alguma coisa no nome.
daily_copies() {
  for file in "$dir/$name"-$day.dump; do
    [ ! -f "$file" ] || basename "$file"
  done
}

count_tables() {
  psql -XAtq -v ON_ERROR_STOP=1 "$@" \
    -c "SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')"
}

# Abre a cópia num PostgreSQL descartável, só deste container: o banco em uso não é tocado.
verify() {
  scratch="$(mktemp -d)"
  chown postgres "$scratch"
  if ! gosu postgres initdb -D "$scratch/data" -U postgres --auth=trust --no-sync \
    > "$scratch/log" 2>&1 ||
    ! gosu postgres pg_ctl -D "$scratch/data" -w -l "$scratch/server.log" \
      -o "-c listen_addresses='' -c unix_socket_directories='$scratch' -c fsync=off" \
      start >> "$scratch/log" 2>&1; then
    cat "$scratch/log" >&2
    cleanup
    return 1
  fi
  result=0
  if ! pg_restore --exit-on-error --no-owner --no-privileges \
    -h "$scratch" -U postgres -d postgres "$1"; then
    log "ERRO: a cópia não abre" >&2
    result=1
  elif [ "$(count_tables -h "$scratch" -U postgres -d postgres)" = 0 ]; then
    log "ERRO: a cópia não tem nenhuma tabela" >&2
    result=1
  fi
  cleanup
  return "$result"
}

# Copia, confere e só então dá o nome definitivo: um arquivo com nome de cópia está inteiro.
take() {
  target="$dir/$1"
  partial="$dir/.$1.$$.parcial"
  set --
  for table in ${BACKUP_SKIP_DATA:-}; do set -- "$@" "--exclude-table-data=$table"; done
  if pg_dump --format=custom "$@" --file="$partial" && verify "$partial" &&
    mv "$partial" "$target"; then
    log "Cópia feita e conferida: $(basename "$target") ($(wc -c < "$target") bytes)"
  else
    rm -f "$partial"
    return 1
  fi
}

# Ficam as últimas BACKUP_KEEP e a primeira de cada mês. Conta cópias, não dias: com o
# computador desligado por semanas, nenhuma é apagada por ter ficado velha.
rotate() {
  left="$(daily_copies | wc -l)"
  last_month=''
  for file in $(daily_copies); do
    month="${file%-??.dump}"
    if [ "$left" -gt "$keep" ] && [ "$month" = "$last_month" ]; then
      rm -f "$dir/$file"
      log "Cópia antiga apagada: $file"
    fi
    last_month="$month"
    left=$((left - 1))
  done
}

daily() {
  today="$name-$(date +%F).dump"
  [ ! -f "$dir/$today" ] || return 0
  take "$today" || return 1
  rotate
}

restore() {
  case "$1" in
    '' | */*) fail "diga só o nome do arquivo, como aparece em: backup.sh list" ;;
  esac
  [ -f "$dir/$1" ] || fail "não achei $1 entre as cópias"
  verify "$dir/$1" || fail "a cópia está estragada, e o banco ficou como estava"

  others="$(psql -XAtq -v ON_ERROR_STOP=1 -d postgres -v db="$PGDATABASE" << 'SQL'
SELECT count(*) FROM pg_stat_activity WHERE datname = :'db';
SQL
  )"
  [ "$others" = 0 ] || fail "o banco está em uso (conexões: $others). Pare a API antes: docker compose stop backend"

  # O que está no banco agora também vira cópia. Um banco vazio não tem o que guardar.
  if [ "$(count_tables)" != 0 ]; then
    take "$name-$(date +%F-%H%M%S)-antes-de-restaurar.dump" ||
      fail "não consegui guardar o banco atual, que ficou como estava"
  fi

  # Restaura ao lado e troca os nomes no fim: se algo falhar antes, nada mudou.
  new="${PGDATABASE}_restaurando"
  old="${PGDATABASE}_anterior"
  dropdb --if-exists "$new" 2> /dev/null
  dropdb --if-exists "$old" 2> /dev/null
  createdb "$new"
  pg_restore --exit-on-error --no-owner --no-privileges -d "$new" "$dir/$1" ||
    fail "a restauração falhou, e o banco ficou como estava"
  psql -Xq -1 -v ON_ERROR_STOP=1 -d postgres \
    -v db="$PGDATABASE" -v new="$new" -v old="$old" << 'SQL' || fail "a troca falhou, e o banco ficou como estava"
ALTER DATABASE :"db" RENAME TO :"old";
ALTER DATABASE :"new" RENAME TO :"db";
SQL
  dropdb "$old"
  log "Banco restaurado de $1. Ligue a API: docker compose start backend"
}

list() {
  for file in "$dir/$name"-*.dump; do
    [ ! -f "$file" ] || printf '%s\t%s bytes\n' "$(basename "$file")" "$(wc -c < "$file")"
  done
}

# Em dia: há cópia de hoje ou de ontem.
check() {
  for date in "$(date +%F)" "$(date -d "@$(($(date +%s) - 86400))" +%F)"; do
    [ ! -f "$dir/$name-$date.dump" ] || return 0
  done
  echo "Sem cópia de hoje nem de ontem"
  return 1
}

loop() {
  # O sleep fica em segundo plano para o "docker stop" não esperar por ele.
  trap 'exit 0' TERM INT
  rm -f "$dir/.$name"-*.parcial
  log "Backup no ar: uma cópia por dia, ficam as últimas $keep e a primeira de cada mês"
  # Ao criar o banco, o servidor ainda reinicia uma vez depois de parecer pronto.
  tries=30
  until pg_isready -q || [ "$tries" = 0 ]; do
    sleep 1
    tries=$((tries - 1))
  done
  while :; do
    pause=600
    # Num processo à parte: o "set -e" não vale dentro de um "if", e um erro passaria.
    "$0" daily || {
      pause=60
      log "A cópia de hoje não saiu. Tento de novo em 1 minuto" >&2
    }
    sleep "$pause" &
    wait $!
  done
}

case "${1:-loop}" in
  loop) loop ;;
  daily) daily ;;
  now) take "$name-$(date +%F-%H%M%S)-manual.dump" ;;
  list) list ;;
  restore) restore "${2:-}" ;;
  check) check ;;
  *) fail "não conheço \"$1\". Use: loop, daily, now, list, restore ARQUIVO ou check" ;;
esac
