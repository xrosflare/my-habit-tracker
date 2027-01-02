---
data: 2027-01-01
area: banco
arquivos: [database/Dockerfile, database/backup/backup.sh, database/backup/test.sh]
status: ativa
---

# O banco recém-criado parece pronto, e logo recusa a conexão

**Sintoma:** na primeira subida, com o volume vazio, o serviço `backup` começou com o banco
`healthy` e recebeu "Connection refused". Um minuto depois, na nova tentativa, deu certo.

**Causa:** ao criar o banco, a imagem do PostgreSQL liga um servidor provisório, que só atende
por dentro do container, roda os scripts de `init/` e o reinicia. O `pg_isready` do
healthcheck usa esse caminho de dentro e responde "pronto" antes da hora. E o
`pg_isready -t 30` não ajuda: é o limite de uma tentativa, não uma espera.

**Correção:** o `backup.sh` repete o `pg_isready` pela rede, por até 30 s, antes da primeira
cópia. O teste espera com `pg_isready -h 127.0.0.1`.

**Como evitar:** quem depende do banco tenta de novo quando a conexão é recusada, mesmo com
`condition: service_healthy`. Teste também com o volume vazio, não só com o que já existe.

**Ocorrências:** 2027-01-01 (cópia de segurança).
