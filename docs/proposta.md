# Proposta (resumo)

A proposta completa está no documento compartilhado do time. Este arquivo guarda as decisões que afetam o código.

## Decisões

- **"Oficial" só vem do registro assinado.** Heurísticas e NLP nunca promovem algo a oficial.
- **Assinatura:** Ed25519 sobre o JSON canônico do registro (chaves ordenadas, sem espaços). Registro com validade máxima de 90 dias.
- **Anti-rollback:** a extensão nunca troca o registro por um emitido antes do que ela já tem.
- **Mensagem colada nunca é "oficial":** o texto não se prova sozinho. Mostramos o resumo oficial do código para o investidor comparar.
- **Sem detecção de áudio por IA:** o código de sessão (TOTP de 6 dígitos) resolve sem ML.

## Próximos passos da extensão

- [x] Ícones e selo no ícone da extensão
- [ ] Faixa de aviso dentro da página ao abrir um domínio de perigo
- [ ] Ler mensagens abertas no WhatsApp Web e no Gmail (content script)
- [x] ~~Integrar o modelo de NLP do projeto antigo~~: analisado e descartado (dataset com moldes decorados e fora do domínio, ver [nlp/README.md](../nlp/README.md))
- [ ] Código de sessão (TOTP) validado pela API
- [x] Camada 3: interceptar `window.ethereum` e decodificar a transação
- [x] Buscar o registro publicado (`REGISTRY_URL`, hoje no GitHub Pages), conferido pela assinatura
