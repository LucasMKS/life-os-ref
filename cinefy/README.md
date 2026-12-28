# Cinefy no LifeOS

Em Jogos → Lives & DVR, cada ativação solicita uma amostra pública de 30 segundos da Yayah. A consulta se repete 2 minutos depois de detectar o canal offline ou 5 minutos após falha. Sem sessão do Cinefy. A amostra validada pausa a captura. O envio pendente bloqueia a reativação e é repetido em caso de falha. Destino privado configurado no rclone em `gdrive:CinefyLives/yayah`.

## Operação

Execute o Compose **nesta pasta**. A rede externa do LifeOS deve oferecer o serviço backend. Configure o ID do proprietário em CINEFY_OWNER no arquivo .env do servidor. Mantenha state e .env fora do Git. Crie state/control e state/out com modo 700 e state/reports com 755, todos do UID 1000. Crie state/drive com 755 e state/rclone com 700 do root. Disponibilize uma configuração independente em state/rclone/rclone.conf com modo 600 e o remoto gdrive. Não compartilhe o arquivo ativo do gravador da Twitch.

- Atualize com `docker compose up -d --build`. Publique também o frontend com a rota Nginx /cinefy-dvr. Uma instalação nova começa desativada.
- Consulte `docker compose ps`, `docker compose logs --tail 20` e `state/reports/status.json`. Preserve state entre versões para evitar regravar uma amostra já enviada.
- Para interromper todos os componentes desta integração, use `docker compose stop` nesta pasta. Para pausar apenas a captura, use o LifeOS.
