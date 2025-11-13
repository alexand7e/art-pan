O foco é criar o "conector" que vai deixar o bot consultar o sistema deles.  
Basicamente, tu vai precisar fazer o código que busca 3 informações de qualquer produto quando o bot pedir:
• Preço  
• Estoque (a quantidade)  
• Disponibilidade

Plano para integração com Totvs (usando variáveis de ambiente):
1. Configuração inicial  
   • Ler `User`, `Pass`, `Host`, `Port` e `Url` do `.env`.  
   • Validar que todos os valores foram carregados antes de iniciar a conexão.  

2. Autenticação e sessão  
   • Montar cliente Totvs usando `Host`+`Port`.  
   • Autenticar com `User` e `Pass`; armazenar token/sessão em cache seguro.  
   • Tratar expiração de sessão renovando o token automaticamente.  

3. Consulta de dados  
   • Criar função `getProduto(codigo)` que dispara requisições para os serviços Totvs apontados por `Url`.  
   • Normalizar resposta e extrair campos de preço, saldo de estoque e status de disponibilidade.  
   • Retornar JSON limpo para o bot consumir.  

4. Tratamento de erros e observabilidade  
   • Logar falhas de autenticação e timeouts.  
   • Implementar retentativas com backoff para erros temporários.  
   • Incluir métricas básicas (tempo de resposta, erros por tipo).  

5. Segurança  
   • Nunca expor `User`/`Pass` em logs.  
   • Garantir que `.env` não vá para o controle de versão.  
   • Avaliar uso de cofre de segredos futuramente.  