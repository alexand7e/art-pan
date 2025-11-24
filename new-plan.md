Aqui está seu **Plano de Ação** para conectar agora:

### 📋 Fase 1: Reconhecimento (Onde estão os endpoints?)

Como o WinThor é modular, os endpoints exatos dependem de quais **serviços** estão ativos no seu servidor WTA (WinThor Anywhere). Você precisa descobrir o "Mapa" da sua instalação.

1.  **Acesse o Swagger (Documentação Automática):**
    Tente acessar estas URLs no seu navegador para ver a lista de endpoints disponíveis. Substitua pelos seus dados:

      * `http://[SEU_IP]:[SUA_PORTA]/winthor/api/v1/swagger-ui.html`
      * `http://[SEU_IP]:[SUA_PORTA]/winthor/vendas/v1/swagger-ui.html`
      * `http://[SEU_IP]:[SUA_PORTA]/api/docs`

    *Se abrir uma tela verde/azul com listas de "GET", "POST", você encontrou o ouro. Lá estão todos os endpoints ativos.*

### 🔓 Fase 2: Autenticação (O "Handshake")

A maioria das APIs modernas do WinThor usa **Bearer Token** (JWT). Você não envia usuário e senha em toda requisição, você os troca por um token.

**Teste no Postman:**

1.  Crie uma requisição `POST`.
2.  **URL Provável:** `http://[SEU_IP]:[SUA_PORTA]/winthor/autenticacao/v1/login` (ou `/oauth/token` dependendo da versão).
3.  **Body (JSON):**
    ```json
    {
      "username": "SEU_USUARIO",
      "password": "SUA_SENHA"
    }
    ```
4.  **Resposta esperada:** Um JSON com um campo `access_token`.
5.  *Guarde esse token. Você vai precisar enviá-lo no Header `Authorization: Bearer [TOKEN]` de todas as próximas chamadas.*

#### Regras de Senha (MD5)
- A senha deve ser a mesma do WTA, porém: primeiro converter a senha para maiúscula; depois gerar o MD5; por fim converter o MD5 para maiúscula.
- Exemplo: senha `Totvs@123` → `TOTVS@123` → MD5 `29f7f1e7df1c2500c86561185392f280` → MD5 maiúsculo `29F7F1E7DF1C2500C86561185392F280`.
- Exemplo JSON: `{ "login": "USUARIO", "senha": "29F7F1E7DF1C2500C86561185392F280" }`.
- No conector, habilite essa regra definindo `UseMD5=true` no `.env`. O cliente converte a senha para maiúscula, calcula MD5 e envia o hash em maiúscula automaticamente.

### 🗺️ Fase 3: Mapeamento dos Endpoints (O que você pediu)

No WinThor, as APIs refletem as **Rotinas** do sistema. Aqui estão os caminhos mais comuns que você deve procurar no Swagger ou tentar acessar:

| Ação de Negócio | Rotina WinThor (Legado) | Endpoint Provável (API) | Método |
| :--- | :--- | :--- | :--- |
| **Consultar Clientes** | Rotina 302 | `/winthor/vendas/v1/clientes` | `GET` |
| **Consultar Estoque** | Rotina 105 / 1195 | `/winthor/estoque/v1/produtos` ou `/api/ecommerce/v1/stockproducts` | `GET` |
| **Inserir Pedido** | Rotina 316 / 336 | `/winthor/vendas/v1/pedidos` | `POST` |
| **Status do Pedido** | Rotina 336 | `/winthor/vendas/v1/pedidos/{id}/status` | `GET` |
| **Consultar Produtos** | Rotina 203 | `/winthor/produtos/v1/produtos` | `GET` |

> **Dica de Ouro:** Se você for cadastrar pedidos, o JSON de envio costuma ser complexo e exige códigos internos (Código da Filial, Código do Cobrador, Código do Plano de Pagamento). Use os `GETs` auxiliares antes para descobrir esses códigos (ex: `GET /filiais`).

### 🚀 Fase 4: Plano de Teste (Smoke Test)

Para validar se a integração está saudável antes de escrever código complexo:

1.  **Ping:** Tente um endpoint público ou simples, como listar filiais (`/winthor/base/v1/filiais`). Se retornar 200 OK, a rede está aberta.
2.  **Auth:** Gere o token. Se der erro 401/403, verifique se seu usuário tem permissão na **Rotina 530** dentro do WinThor Desktop para acessar a API.
3.  **Leitura:** Consulte um produto (SKU) que você sabe que existe.
4.  **Escrita:** Tente inserir um pedido em ambiente de teste (Homologação). **NUNCA** teste `POST` (escrita) na base de produção sem certeza absoluta, pois o WinThor dispara processos logísticos (separação, baixa de estoque) automaticamente.

### Resumo do Código (Exemplo cURL)

```bash
# 1. Autenticar
curl -X POST "http://SEU_IP:PORTA/winthor/autenticacao/v1/login" \
     -H "Content-Type: application/json" \
     -d '{"usuario":"SEU_USER", "senha":"SUA_SENHA"}'

# 2. Consultar Estoque (usando o token recebido)
curl -X GET "http://SEU_IP:PORTA/winthor/estoque/v1/produtos?codigoproduto=1234" \
     -H "Authorization: Bearer SEU_TOKEN_AQUI"
```

... [Swagger no contexto Spring Boot](https://www.youtube.com/watch?v=kp1HkUHQvwQ) ...

Este vídeo é relevante pois a maioria dos microsserviços modernos da TOTVS (incluindo WinThor Anywhere) são construídos em Java/Spring Boot e utilizam exatamente este padrão de documentação (Swagger) que você precisará acessar para ver seus endpoints.
http://googleusercontent.com/youtube_content/0